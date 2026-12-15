package main

import (
	"bytes"
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"
)

func TestDuosDoNotMerge(t *testing.T) {
	now := map[string]string{"a": "red", "b": "red", "c": "red", "d": "red", "me": "blue", "friend": "blue"}
	hints := stackHints(now, [][]string{{"a", "b"}, {"c", "d"}, {"a", "b", "c", "d"}, {"me", "friend"}})
	if hints["a"].id == "" || hints["a"].id != hints["b"].id {
		t.Fatalf("first duo: %+v", hints)
	}
	if hints["c"].id == "" || hints["c"].id != hints["d"].id || hints["c"].id == hints["a"].id {
		t.Fatalf("second duo merged: %+v", hints)
	}
	if hints["me"].id == "" || hints["me"].id != hints["friend"].id || hints["me"].id == hints["a"].id {
		t.Fatalf("own duo: %+v", hints)
	}
}

func TestStacksStaySeparate(t *testing.T) {
	me := "11111111-1111-1111-1111-111111111111"
	friend := "22222222-2222-2222-2222-222222222222"
	a := "44444444-4444-4444-4444-444444444444"
	b := "55555555-5555-5555-5555-555555555555"
	hints := map[string]partyHint{}
	fillGroups(hints, map[string]partyHint{
		a: {id: "q"}, b: {id: "q"},
		me: {id: "p"}, friend: {id: "p"},
	})
	if hints[a].id != "q" || hints[b].id != "q" {
		t.Fatalf("other stack lost: %+v", hints)
	}

	if hints[me].id != "p" || hints[friend].id != "p" {
		t.Fatalf("own stack: %+v", hints)
	}
	big := map[string]partyHint{}
	for i := 0; i < 6; i++ {
		big[string(rune('a'+i))] = partyHint{id: "all"}
	}
	if len(groupsOf(big)) != 0 {
		t.Fatal("lobby-wide party kept")
	}
}

func TestPartyKeyRequiresExplicitPartyIDField(t *testing.T) {
	const id = "11111111-1111-1111-1111-111111111111"
	for _, field := range []string{"PartyID", "PartyId", "partyID", "partyId", "CurrentPartyID", "CurrentPartyId", "currentPartyID", "currentPartyId"} {
		if got := partyKey(map[string]any{field: id}); got != id {
			t.Errorf("explicit %s = %q, want %q", field, got, id)
		}
	}
	if got := partyKey(map[string]any{"Party": map[string]any{"ID": id}}); got != id {
		t.Fatalf("explicit Party.ID = %q, want %q", got, id)
	}
	for _, field := range []string{"PartyOwnerSessionID", "PartyOwnerMatchID", "partyOwnerSessionLoopState"} {
		if got := partyKey(map[string]any{field: id}); got != "" {
			t.Errorf("%s was incorrectly treated as a party ID: %q", field, got)
		}
	}
	if got := partyKey(map[string]any{"CurrentPartyID": "00000000-0000-0000-0000-000000000000"}); got != "" {
		t.Errorf("empty party sentinel was treated as party ID: %q", got)
	}
}

func TestLivePresencePartyIDsReachOnlyCurrentMatchRows(t *testing.T) {
	const (
		ally1  = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		ally2  = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		enemy1 = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		enemy2 = "dddddddd-dddd-dddd-dddd-dddddddddddd"
		other  = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee"
	)
	const (
		allyParty  = "11111111-1111-1111-1111-111111111111"
		enemyParty = "22222222-2222-2222-2222-222222222222"
	)
	presence := func(id, product, state, party string) map[string]any {
		return map[string]any{
			"puuid":   id,
			"product": product,
			"state":   state,
			"private": `{"partyId":"` + party + `"}`,
		}
	}
	presences := []map[string]any{
		presence(ally1, "valorant", "chat", allyParty),
		presence(ally2, "valorant", "chat", allyParty),
		presence(enemy1, "valorant", "chat", enemyParty),
		presence(enemy2, "valorant", "chat", enemyParty),
		presence(other, "valorant", "offline", allyParty),
	}
	grouped := map[string][]map[string]any{}
	for _, row := range presences {
		id := strings.ToLower(str(pick(row, "puuid")))
		grouped[id] = append(grouped[id], row)
	}
	liveIDs := livePresencePartyIDs(grouped)
	if _, ok := liveIDs[other]; ok {
		t.Fatal("offline presence was retained as live party evidence")
	}
	players := []player{
		{PUUID: ally1, Team: "Blue", You: true},
		{PUUID: ally2, Team: "Blue"},
		{PUUID: enemy1, Team: "Red"},
		{PUUID: enemy2, Team: "Red"},
		{PUUID: other, Team: "Red"},
	}
	hints := activePresencePartyHints(players, liveIDs)
	markActiveParties(players, hints)
	got := map[string]string{}
	for _, row := range players {
		got[row.PUUID] = row.Party
	}
	if got[ally1] == "" || got[ally1] != got[ally2] {
		t.Fatalf("presence-based ally group missing: %+v", got)
	}
	if got[enemy1] == "" || got[enemy1] != got[enemy2] || got[enemy1] == got[ally1] {
		t.Fatalf("presence-based enemy group missing or merged: %+v", got)
	}
	if got[other] != "?" {
		t.Fatalf("non-roster party evidence leaked into live labels: %+v", got)
	}
}

func TestCurrentPartyRosterAddsMembershipForActiveMatchFiltering(t *testing.T) {
	const (
		ally1 = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		ally2 = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		party = "11111111-1111-1111-1111-111111111111"
	)
	ids := map[string]string{}
	addCurrentPartyIDs(ids, []friend{{PUUID: ally1}, {PUUID: ally2}, {PUUID: "not-a-puuid"}}, party)
	players := []player{{PUUID: ally1, Team: "Blue"}, {PUUID: ally2, Team: "Blue"}}
	hints := activePresencePartyHints(players, ids)
	if len(hints) != 2 || hints[ally1].id != hints[ally2].id {
		t.Fatalf("current party roster did not group active match members: %+v", hints)
	}
}

func TestActiveMatchHintsCoverBothSidesWithoutInference(t *testing.T) {
	const (
		ally1  = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		ally2  = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		enemy1 = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		enemy2 = "dddddddd-dddd-dddd-dddd-dddddddddddd"
		solo   = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee"
	)
	match := map[string]any{
		"Players": []any{
			map[string]any{"Subject": ally1, "PartyID": "11111111-1111-1111-1111-111111111111"},
			map[string]any{"Subject": ally2, "PartyID": "11111111-1111-1111-1111-111111111111"},
			map[string]any{"Subject": enemy1, "PartyID": "22222222-2222-2222-2222-222222222222"},
			map[string]any{"Subject": enemy2, "PartyID": "22222222-2222-2222-2222-222222222222"},
		},
	}
	players := []player{
		{PUUID: ally1, Team: "Blue", You: true},
		{PUUID: ally2, Team: "Blue"},
		{PUUID: enemy1, Team: "Red", PartyID: "22222222-2222-2222-2222-222222222222"},
		{PUUID: enemy2, Team: "Red", PartyID: "22222222-2222-2222-2222-222222222222"},
		{PUUID: solo, Team: "Red"},
	}
	hints := activeMatchHints(match, players)
	markActiveParties(players, hints)
	got := map[string]string{}
	for _, row := range players {
		got[row.PUUID] = row.Party
	}
	if got[ally1] == "" || got[ally1] != got[ally2] {
		t.Fatalf("current ally group missing: %+v", got)
	}
	if got[enemy1] == "" || got[enemy1] != got[enemy2] || got[enemy1] == got[ally1] {
		t.Fatalf("current enemy group missing or merged: %+v", got)
	}
	if got[solo] != "?" {
		t.Fatalf("group without live evidence was not marked unknown: %q", got[solo])
	}
	unknownPlayers := []player{{PUUID: solo, Team: "Red"}}
	markActiveParties(unknownPlayers, activeMatchHints(nil, unknownPlayers))
	if unknownPlayers[0].Party != "?" {
		t.Fatalf("missing live match evidence was not marked unknown: %q", unknownPlayers[0].Party)
	}
}

func TestActiveMatchRosterPartyIDsReachLivePartyLabels(t *testing.T) {
	const (
		ally1  = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		ally2  = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		enemy1 = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		enemy2 = "dddddddd-dddd-dddd-dddd-dddddddddddd"
	)
	match := map[string]any{
		"Players": []any{
			map[string]any{"PlayerIdentity": map[string]any{"Subject": ally1}, "TeamID": "Blue", "CharacterID": "agent", "PartyID": "11111111-1111-1111-1111-111111111111"},
			map[string]any{"PlayerIdentity": map[string]any{"Subject": ally2}, "TeamID": "Blue", "CharacterID": "agent", "PartyID": "11111111-1111-1111-1111-111111111111"},
			map[string]any{"PlayerIdentity": map[string]any{"Subject": enemy1}, "TeamID": "Red", "CharacterID": "agent", "PartyID": "22222222-2222-2222-2222-222222222222"},
			map[string]any{"PlayerIdentity": map[string]any{"Subject": enemy2}, "TeamID": "Red", "CharacterID": "agent", "PartyID": "22222222-2222-2222-2222-222222222222"},
		},
	}
	players := namedPlayers(match, nil)
	if len(players) != 4 {
		t.Fatalf("active match players = %d, want 4: %+v", len(players), players)
	}
	markActiveParties(players, activeMatchHints(match, players))
	byID := make(map[string]string, len(players))
	for _, row := range players {
		byID[row.PUUID] = row.Party
	}
	if byID[ally1] == "" || byID[ally1] != byID[ally2] {
		t.Fatalf("active ally party labels missing: %+v", byID)
	}
	if byID[enemy1] == "" || byID[enemy1] != byID[enemy2] || byID[enemy1] == byID[ally1] {
		t.Fatalf("active enemy party labels missing or merged: %+v", byID)
	}
}

func TestTeamMatchTokenPartyIDsReachLivePartyLabels(t *testing.T) {
	const (
		ally1  = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		ally2  = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		enemy1 = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		enemy2 = "dddddddd-dddd-dddd-dddd-dddddddddddd"
	)
	payload := `{"teams":[` +
		`{"teamId":"Blue","players":[` +
		`{"subject":"` + ally1 + `","partyId":"11111111-1111-1111-1111-111111111111"},` +
		`{"subject":"` + ally2 + `","partyId":"11111111-1111-1111-1111-111111111111"}]},` +
		`{"teamId":"Red","players":[` +
		`{"subject":"` + enemy1 + `","partyId":"22222222-2222-2222-2222-222222222222"},` +
		`{"subject":"` + enemy2 + `","partyId":"22222222-2222-2222-2222-222222222222"}]}]}`
	match := map[string]any{
		"TeamMatchToken": "header." + base64.RawURLEncoding.EncodeToString([]byte(payload)) + ".signature",
	}
	players := namedPlayers(match, nil)
	if len(players) != 4 {
		t.Fatalf("token players = %d, want 4: %+v", len(players), players)
	}
	markActiveParties(players, activeMatchHints(match, players))
	byID := make(map[string]string, len(players))
	for _, row := range players {
		byID[row.PUUID] = row.Party
	}
	if byID[ally1] == "" || byID[ally1] != byID[ally2] {
		t.Fatalf("token ally party labels missing: %+v", byID)
	}
	if byID[enemy1] == "" || byID[enemy1] != byID[enemy2] || byID[enemy1] == byID[ally1] {
		t.Fatalf("token enemy party labels missing or merged: %+v", byID)
	}
}

func TestSavedPartyEvidenceUpdatesOnlyMatchingHistoryMatch(t *testing.T) {
	hints := map[string]partyHint{
		"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa": {id: "party-a"},
		"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb": {id: "party-a"},
	}
	rows := []recentMatch{
		{ID: "match-1", Players: []player{
			{PUUID: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"},
			{PUUID: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"},
		}},
		{ID: "match-2", Players: []player{
			{PUUID: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"},
			{PUUID: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"},
		}},
	}
	if !applyPartyHintsToMatch(&rows[0], hints) {
		t.Fatal("live evidence was not attached to its matching history record")
	}
	if !rows[0].KnownParty || rows[0].Players[0].Party == "" || rows[0].Players[0].Party != rows[0].Players[1].Party {
		t.Fatalf("matching history party missing: %+v", rows[0])
	}
	if rows[1].KnownParty || rows[1].Players[0].Party != "" {
		t.Fatalf("unrelated history record changed: %+v", rows[1])
	}
}

func TestNewHelpers(t *testing.T) {
	name, tag, ok := splitRiotID(" Danny #EUW ")
	if !ok || name != "Danny" || tag != "EUW" {
		t.Fatalf("%s %s %v", name, tag, ok)
	}
	if shortLevel("Prime Vandal Level 4") != "Level 4" {
		t.Fatal(shortLevel("Prime Vandal Level 4"))
	}
	if shortChroma("Prime Vandal\n(Red)") != "Red" {
		t.Fatal(shortChroma("Prime Vandal\n(Red)"))
	}
	if expressionKind("d5f120f8-ff8c-4aac-92ea-f2b5acbe9475") != "Spray" || expressionKind("other") != "Expression" {
		t.Fatal("expression kind")
	}
	steps := levelXP(map[string]any{"content": map[string]any{"chapters": []any{map[string]any{"levels": []any{map[string]any{"xp": 2000}, map[string]any{"xp": 2500}}}}}})
	if len(steps) != 2 || steps[1] != 2500 {
		t.Fatal(steps)
	}
	if kindByTime(time.Now().Add(5*time.Hour).Format(time.RFC3339)) != "Daily" {
		t.Fatal("daily window")
	}
	week := time.Now().Add(4 * 24 * time.Hour).Format(time.RFC3339)
	soon := time.Now().Add(10 * time.Hour).Format(time.RFC3339)
	if missionWindow(soon, week) != "Daily" {
		t.Fatal("daily before weekly reset")
	}
	if missionWindow(week, week) != "Weekly" {
		t.Fatal("weekly reset")
	}
	code, name := codeFromINI("EAresFloatSettingName::CrosshairInnerLinesLineLength =4\r\nEAresStringSettingName::CrosshairProfileName =Main\r\nEAresIntSettingName::CrosshairColor =5\r\n")
	if name != "Main" || !strings.Contains(code, "0;P;c;5;") || !strings.Contains(code, "0l;4") {
		t.Fatal(name, code)
	}
	if cleanCopy("deal <debuffred>lethal</> damage") != "deal lethal damage" {
		t.Fatal(cleanCopy("deal <debuffred>lethal</> damage"))
	}
}

func TestUnfriendDiff(t *testing.T) {
	prev := map[string]friendNote{"a": {PUUID: "a", Name: "Old", Tag: "EU"}}
	first, gone, ready := diffFriends(nil, false, prev)
	if !ready || len(gone) != 0 || first["a"].Name != "Old" {
		t.Fatal("baseline")
	}
	_, gone, _ = diffFriends(first, true, map[string]friendNote{})
	if len(gone) != 0 {
		t.Fatal("empty list should not wipe friends")
	}
	_, gone, _ = diffFriends(first, true, map[string]friendNote{"b": {PUUID: "b", Name: "New", Tag: "NA"}})
	if len(gone) != 1 || gone[0].Name != "Old" {
		t.Fatal(gone)
	}
}

func TestEnemyOnSelect(t *testing.T) {
	ally := "11111111-1111-1111-1111-111111111111"
	enemy := "22222222-2222-2222-2222-222222222222"
	players := namedPlayers(map[string]any{
		"AllyTeam":  map[string]any{"TeamID": "Blue", "Players": []any{map[string]any{"Subject": ally, "CharacterID": "a", "CompetitiveTier": float64(15)}}},
		"EnemyTeam": map[string]any{"TeamID": "Red", "Players": []any{map[string]any{"Subject": enemy, "CharacterID": "b", "PlayerIdentity": map[string]any{"Incognito": true}}}},
	}, nil)
	if len(players) != 2 {
		t.Fatal(len(players))
	}
	var red string
	for _, p := range players {
		if strings.EqualFold(p.PUUID, enemy) {
			red = p.Team
			if !blankName(p.Name) && p.Name != "Player" {
				t.Fatal(p.Name)
			}
		}
	}
	if !strings.EqualFold(red, "Red") {
		t.Fatal(red)
	}
	tier, _ := tierFromMMR(map[string]any{"Matches": []any{map[string]any{"TierAfterUpdate": float64(18), "RankedRatingAfterUpdate": float64(40)}}})
	if tier != 18 {
		t.Fatal(tier)
	}
	book := namesFromAliases([]byte(`[{"puuid":"22222222-2222-2222-2222-222222222222","game_name":"TenZ","tag_line":"NA1"}]`))
	if book["22222222-2222-2222-2222-222222222222"][0] != "TenZ" {
		t.Fatal(book)
	}
	if prettyServer("aresriot.aws-euc1-prod.eu-gp-frankfurt-1") != "Frankfurt" {
		t.Fatal(prettyServer("aresriot.aws-euc1-prod.eu-gp-frankfurt-1"))
	}
	if prettyMap("/Game/Maps/Ascent/Ascent") != "Ascent" {
		t.Fatal(prettyMap("/Game/Maps/Ascent/Ascent"))
	}
	if prettyMap("/Game/Maps/Bonsai/Bonsai") != "Split" || prettyMap("Plummet") != "Summit" || prettyMap("/Game/Maps/HURM/HURM_Alley/HURM_Alley") != "District" {
		t.Fatal(prettyMap("Plummet"), prettyMap("/Game/Maps/Bonsai/Bonsai"), prettyMap("/Game/Maps/HURM/HURM_Alley/HURM_Alley"))
	}
	if !aimedAt(0, 0, 0, 100, 0) {
		t.Fatal("aim ahead")
	}
	if aimedAt(0, 0, 0, 0, 100) {
		t.Fatal("aim side")
	}
	if multiText(map[int]int{2: 4, 3: 1}) != "2:4,3:1" {
		t.Fatal(multiText(map[int]int{2: 4, 3: 1}))
	}
	edges := matchEdges(map[string]any{
		"roundResults": []any{map[string]any{
			"roundNum": float64(1),
			"playerStats": []any{map[string]any{
				"subject": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
				"kills": []any{map[string]any{
					"timeSinceRoundStartMillis": float64(1200),
					"victim":                    "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
					"victimLocation":            map[string]any{"x": float64(400), "y": float64(800)},
					"playerLocations": []any{map[string]any{
						"subject":  "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
						"location": map[string]any{"x": float64(10), "y": float64(20)},
					}},
				}},
			}},
		}},
	}, nil)
	if len(edges) != 1 || edges[0].KX != 10 || edges[0].KY != 20 || edges[0].VX != 400 || edges[0].VY != 800 || !edgesHaveLines(edges) {
		t.Fatalf("%+v", edges)
	}
	if num(presencePick(map[string]any{"playerPresenceData": map[string]any{"competitiveTier": float64(15)}}, "competitiveTier", "CompetitiveTier")) != 15 {
		t.Fatal("nested tier")
	}
	badgeID := "33333333-3333-3333-3333-333333333333"
	badged := namedPlayers(map[string]any{
		"Players": []any{map[string]any{
			"Subject": badgeID, "TeamID": "Red", "CharacterID": "b",
			"SeasonalBadgeInfo": map[string]any{"Rank": float64(21)},
		}},
	}, nil)
	if len(badged) != 1 || badged[0].Tier != 21 || badged[0].Rank != "Ascendant 1" {
		t.Fatalf("%+v", badged)
	}
	party := []player{{PUUID: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"}, {PUUID: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"}, {PUUID: "cccccccc-cccc-cccc-cccc-cccccccccccc"}}
	markParties(party, map[string]partyHint{
		"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa": {id: "p1"},
		"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb": {id: "p1"},
		"cccccccc-cccc-cccc-cccc-cccccccccccc": {id: "solo"},
	})
	if party[0].Party == "" || party[0].Party != party[1].Party || party[2].Party != "" || party[0].PartyN != 2 {
		t.Fatal(party)
	}
	hints := map[string]partyHint{
		"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa": {id: "guess"},
		"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb": {id: "guess"},
	}
	overlayParties(hints, map[string]partyHint{
		"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa": {id: "enemy"},
		"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb": {id: "enemy"},
	})
	if hints["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"].id != "enemy" || hints["bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"].id != "enemy" {
		t.Fatal(hints)
	}
}

func TestStoreOffers(t *testing.T) {
	c := newRiotClient()
	id := "9c82e19d-4575-0200-1a81-3eacf00cf872"
	c.skins = map[string]agentInfo{id: {Name: "Prime Vandal", Icon: "https://example.test/v.png"}}
	offers := c.storeOffers(map[string]any{
		"SingleItemStoreOffers": []any{
			map[string]any{
				"Rewards": []any{map[string]any{"ItemID": id}},
				"Cost":    map[string]any{"85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741": float64(1775)},
			},
		},
		"SingleItemOffers": []any{id},
	})
	if len(offers) != 1 || offers[0].Name != "Prime Vandal" || offers[0].Price != 1775 || offers[0].Icon == "" {
		t.Fatalf("%+v", offers)
	}
}

func TestStoreHelpers(t *testing.T) {
	if resetLabel(3660) != "1h 1m" {
		t.Fatal(resetLabel(3660))
	}
	if presenceState(map[string]any{"partyState": "MATCHMAKING"}) != "In queue" {
		t.Fatal("queue")
	}
	if presenceState(map[string]any{"sessionLoopState": "INGAME"}) != "In game" {
		t.Fatal("ingame")
	}
	if presenceState(nil) != "Online" {
		t.Fatal("empty")
	}
	_, mode, _, _, _, _, _, _, _, _, _ := activity(map[string]any{
		"sessionLoopState": "INGAME",
		"queueId":          "swiftplay",
		"partySize":        float64(2),
		"maxPartySize":     float64(5),
	}, "", "valorant")
	if mode != "Swiftplay" {
		t.Fatalf("swiftplay %s", mode)
	}
	_, mode, _, _, _, _, _, _, _, _, _ = activity(map[string]any{
		"sessionLoopState":           "INGAME",
		"partyOwnerProvisioningFlow": "CustomGame",
		"customGameName":             "10 mans",
	}, "", "valorant")
	if mode != "Custom" {
		t.Fatalf("custom %s", mode)
	}
	if leagueMode(map[string]any{"gameStatus": "inGame", "gameQueueType": "RANKED_SOLO_5x5"}, "league_of_legends") != "Ranked Solo" {
		t.Fatal("ranked solo")
	}
	if leagueMode(map[string]any{"gameQueueType": "ARAM"}, "lol") != "ARAM" {
		t.Fatal("aram")
	}
	if leagueMode(map[string]any{"queueId": "1700", "gameStatus": "inGame"}, "league_of_legends") != "Arena" {
		t.Fatal("arena")
	}
	if leagueMode(nil, "tft") != "TFT" {
		t.Fatal("tft")
	}
	if vpCost(map[string]any{"85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741": 1775}) != 1775 {
		t.Fatal("vp")
	}
}

func TestDecodePrivateReadsPresenceToken(t *testing.T) {
	payload := base64.RawURLEncoding.EncodeToString([]byte(`{"partyId":"11111111-1111-1111-1111-111111111111","competitiveTier":21,"partySize":3}`))
	got := decodePrivate("header." + payload + ".sign")
	if num(got["competitiveTier"]) != 21 {
		t.Fatal(got)
	}
}

func TestPresenceScoresReadsAllyEnemy(t *testing.T) {
	ally, enemy, ok := presenceScores(map[string]any{
		"partyOwnerMatchScoreAllyTeam":  float64(8),
		"partyOwnerMatchScoreEnemyTeam": float64(6),
	})
	if !ok || ally != 8 || enemy != 6 {
		t.Fatalf("scores %d %d %v", ally, enemy, ok)
	}
	ally, enemy, ok = presenceScores(map[string]any{
		"nested": map[string]any{"MatchScoreAllyTeam": float64(3), "MatchScoreEnemyTeam": float64(4)},
	})
	if !ok || ally != 3 || enemy != 4 {
		t.Fatalf("nested %d %d %v", ally, enemy, ok)
	}
}

func TestBuyAndTrades(t *testing.T) {
	if buyWord(4500) != "Full" || buyWord(2500) != "Force" || buyWord(800) != "Eco" {
		t.Fatal(buyWord(4500), buyWord(2500), buyWord(800))
	}
	edges := []killEdge{
		{Round: 1, T: 1000, KID: "a", VID: "b", Gun: "Vandal"},
		{Round: 1, T: 4000, KID: "c", VID: "a", Gun: "Ultimate"},
	}
	players := []player{{PUUID: "a", Team: "Red"}, {PUUID: "b", Team: "Blue"}, {PUUID: "c", Team: "Blue"}}
	markEdgeFlags(edges, players)
	if !edges[0].First || edges[1].First {
		t.Fatalf("first %+v", edges)
	}
	if !edges[1].Trade || !edges[1].Ult {
		t.Fatalf("trade %+v", edges[1])
	}
	when := time.Date(2026, 11, 17, 8, 0, 0, 0, time.UTC)
	line := penaltyLine([]byte(`{"Penalties":[{"QueueRestriction":{"QueueIDs":["competitive"],"Expiry":"2026-11-17T12:00:00Z"}}]}`), when)
	if !strings.Contains(line, "penalty") || !strings.Contains(line, "min") {
		t.Fatal(line)
	}
	if penaltyLine([]byte(`{"Penalties":[{"Expiry":"2020-01-01T00:00:00Z"}]}`), when) != "" {
		t.Fatal("expired")
	}
}

func TestCatsAndSoundsServeWhole(t *testing.T) {
	if !bytes.HasPrefix(yippeeGif, []byte("GIF89a")) || !bytes.HasPrefix(cryGif, []byte("GIF89a")) || len(winClip) < 1000 || len(lossClip) < 1000 {
		t.Fatal("missing cat or sound")
	}
	rr := httptest.NewRecorder()
	writeBytes(rr, httptest.NewRequest(http.MethodGet, "/yippee.gif", nil), "yippee.gif", "image/gif", yippeeGif)
	if rr.Code != 200 || rr.Body.Len() != len(yippeeGif) || rr.Header().Get("Content-Length") != strconv.Itoa(len(yippeeGif)) {
		t.Fatalf("gif %d %d %s", rr.Code, rr.Body.Len(), rr.Header().Get("Content-Length"))
	}
	rr = httptest.NewRecorder()
	writeBytes(rr, httptest.NewRequest(http.MethodGet, "/sounds/gg", nil), "win.mp3", "audio/mpeg", winClip)
	if rr.Code != 200 || rr.Header().Get("Content-Type") != "audio/mpeg" || rr.Body.Len() != len(winClip) {
		t.Fatalf("sound %d %s %d", rr.Code, rr.Header().Get("Content-Type"), rr.Body.Len())
	}
}

func TestSideChangesPerRound(t *testing.T) {
	me := "11111111-1111-1111-1111-111111111111"
	players := []player{{PUUID: me, You: true, Team: "Attackers"}}
	detail := map[string]any{
		"matchInfo": map[string]any{"queueID": "competitive"},
		"players":   []any{map[string]any{"subject": me, "teamId": "Red"}},
		"roundResults": []any{
			map[string]any{"roundNum": float64(0), "winningTeam": "Red"},
			map[string]any{"roundNum": float64(12), "winningTeam": "Blue"},
		},
	}
	rounds := matchRounds(detail, players)
	if len(rounds) != 2 || rounds[0].Side != "Attackers" || rounds[1].Side != "Defenders" {
		t.Fatalf("%+v", rounds)
	}
	flipped := []player{{PUUID: me, You: true, Team: "Attackers"}}
	late := map[string]any{
		"matchInfo": map[string]any{"queueID": "competitive"},
		"roundResults": []any{
			map[string]any{"roundNum": float64(0), "winningTeam": "Red"},
			map[string]any{"roundNum": float64(12), "winningTeam": "Blue"},
		},
	}
	again := matchRounds(late, flipped)
	if again[0].Side == again[1].Side {
		t.Fatalf("end side used for both rounds: %+v", again)
	}
}

func TestSwiftplayRoundWinsFollowWinnerTeamNotFinalSide(t *testing.T) {
	me := "11111111-1111-1111-1111-111111111111"
	other := "22222222-2222-2222-2222-222222222222"
	run := func(winner string, mineScore, theirScore int) []roundBeat {
		items := []any{}
		for i := 0; i < 5; i++ {
			items = append(items, map[string]any{"roundNum": float64(i), "winningTeam": winner, "roundResult": "Elimination"})
		}
		won := mineScore > theirScore
		detail := map[string]any{
			"matchInfo": map[string]any{"queueID": "swiftplay", "matchId": "M-swift"},
			"players": []any{
				map[string]any{"subject": me, "teamId": "Red"},
				map[string]any{"subject": other, "teamId": "Blue"},
			},
			"teams": []any{
				map[string]any{"teamId": "Blue", "roundsWon": float64(theirScore), "won": !won},
				map[string]any{"teamId": "Red", "roundsWon": float64(mineScore), "won": won},
			},
			"roundResults": items,
		}
		row := finalizeRecent(detail, me, nil)
		if row == nil || row.Won == nil || *row.Won != won {
			t.Fatalf("row for %d-%d = %+v", mineScore, theirScore, row)
		}
		return row.Rounds
	}
	for _, beat := range run("Blue", 0, 5) {
		if beat.You {
			t.Fatalf("0-5 swiftplay loss marked round %d as won: %+v", beat.N, beat)
		}
	}
	if got := run("Blue", 0, 5); len(got) != 5 {
		t.Fatalf("0-5 swiftplay loss has %d rounds, want 5", len(got))
	}
	for _, beat := range run("Red", 5, 0) {
		if !beat.You {
			t.Fatalf("5-0 swiftplay win marked round %d as lost: %+v", beat.N, beat)
		}
	}
	// Competitive: Red (the player) attacks the first half and wins rounds 0-11,
	// then defends after the swap at round 12 and loses that round.
	half := []any{}
	for i := 0; i < 13; i++ {
		winner := "Red"
		if i >= 12 {
			winner = "Blue"
		}
		half = append(half, map[string]any{"roundNum": float64(i), "winningTeam": winner})
	}
	detail := map[string]any{
		"matchInfo": map[string]any{"queueID": "competitive", "matchId": "M-comp"},
		"players": []any{
			map[string]any{"subject": me, "teamId": "Red"},
			map[string]any{"subject": other, "teamId": "Blue"},
		},
		"teams": []any{
			map[string]any{"teamId": "Blue", "roundsWon": float64(1), "won": false},
			map[string]any{"teamId": "Red", "roundsWon": float64(12), "won": true},
		},
		"roundResults": half,
	}
	row := finalizeRecent(detail, me, nil)
	if row == nil || len(row.Rounds) != 13 {
		t.Fatalf("competitive rounds = %+v", row)
	}
	for _, beat := range row.Rounds {
		want := beat.N < 12
		if beat.You != want {
			t.Fatalf("competitive 12-1 Red round %d: You=%v, want %v (%+v)", beat.N, beat.You, want, beat)
		}
	}
}

func TestLiveUltimateStatusIsOptional(t *testing.T) {
	me := "11111111-1111-1111-1111-111111111111"
	other := "22222222-2222-2222-2222-222222222222"
	third := "33333333-3333-3333-3333-333333333333"
	match := map[string]any{
		"AllyTeam": map[string]any{"TeamID": "Blue", "Players": []any{
			map[string]any{"Subject": me, "CharacterID": "agent-1", "UltReady": true},
			map[string]any{"Subject": other, "CharacterID": "agent-2", "UltimatePoints": float64(100)},
			map[string]any{"Subject": third, "CharacterID": "agent-3", "UltimatePoints": float64(4)},
		}},
	}
	byID := map[string]player{}
	for _, p := range namedPlayers(match, nil) {
		byID[strings.ToLower(p.PUUID)] = p
	}
	if byID[me].Ult != "ready" || byID[other].Ult != "ready" || byID[third].Ult != "4" {
		t.Fatalf("ult status = %q %q %q", byID[me].Ult, byID[other].Ult, byID[third].Ult)
	}
	if got := (player{}); got.Ult != "" {
		t.Fatalf("players without ultimate data should keep an empty badge, got %q", got.Ult)
	}
	// Round results in a match detail carry no ultimate keys, so the badge stays empty.
	if got := ultState(map[string]any{"Subject": me, "CharacterID": "agent-1"}); got != "" {
		t.Fatalf("ultState without keys = %q", got)
	}
}

func TestPartyOfThree(t *testing.T) {
	a := "11111111-1111-1111-1111-111111111111"
	b := "22222222-2222-2222-2222-222222222222"
	c := "33333333-3333-3333-3333-333333333333"
	solo := "44444444-4444-4444-4444-444444444444"
	hints := stackHints(map[string]string{a: "red", b: "red", c: "red", solo: "red"}, [][]string{{a, b, c}})
	if hints[a].id == "" || hints[a].id != hints[b].id || hints[b].id != hints[c].id || hints[a].size != 3 {
		t.Fatalf("%+v", hints)
	}
	if _, ok := hints[solo]; ok {
		t.Fatal("solo joined the stack")
	}
	players := []player{{PUUID: a}, {PUUID: b}, {PUUID: c}, {PUUID: solo}}
	markParties(players, hints)
	if players[0].Party == "" || players[0].Party != players[1].Party || players[1].Party != players[2].Party || players[0].PartyN != 3 {
		t.Fatalf("%+v", players[:3])
	}
	if players[3].Party != "" {
		t.Fatal(players[3])
	}
}

func TestBuildRecentWin(t *testing.T) {
	me := "11111111-1111-1111-1111-111111111111"
	ally := "22222222-2222-2222-2222-222222222222"
	detail := map[string]any{
		"matchInfo": map[string]any{
			"matchId": "win1", "queueID": "competitive",
			"mapId": "/Game/Maps/Ascent/Ascent",
		},
		"players": []any{
			map[string]any{"subject": me, "teamId": "Red", "gameName": "Me", "tagLine": "EUW"},
			map[string]any{"subject": ally, "teamId": "Blue", "gameName": "Them", "tagLine": "EUW"},
		},
		"teams": []any{
			map[string]any{"teamId": "Red", "roundsWon": float64(13), "won": true},
			map[string]any{"teamId": "Blue", "roundsWon": float64(9), "won": false},
		},
		"roundResults": []any{
			map[string]any{"roundNum": float64(0), "winningTeam": "Red", "roundResult": "Elimination", "bombPlanter": me},
		},
	}
	row := finalizeRecent(detail, me, nil)
	if row == nil || row.Won == nil || !*row.Won {
		t.Fatalf("expected a win, %+v", row)
	}
	if row.Map != "Ascent" {
		t.Fatal(row.Map)
	}
	var you *player
	for i := range row.Players {
		if row.Players[i].You {
			you = &row.Players[i]
		}
	}
	if you == nil || you.Plants != "1" {
		t.Fatalf("plant %+v", you)
	}
}

func TestFinishedMatchResult(t *testing.T) {
	me := "11111111-1111-1111-1111-111111111111"
	ally := "22222222-2222-2222-2222-222222222222"
	a := "33333333-3333-3333-3333-333333333333"
	b := "44444444-4444-4444-4444-444444444444"
	detail := map[string]any{
		"matchInfo": map[string]any{
			"matchId": "m1", "queueID": "unrated",
			"mapId": "/Game/Maps/Duality/Duality", "gameStartMillis": float64(1700000000000),
		},
		"players": []any{
			map[string]any{"subject": me, "teamId": "Red", "gameName": "Me", "tagLine": "EUW"},
			map[string]any{"subject": ally, "teamId": "Red", "gameName": "Ally", "tagLine": "EUW"},
			map[string]any{"subject": a, "teamId": "Blue", "gameName": "A", "tagLine": "EUW"},
			map[string]any{"subject": b, "teamId": "Blue", "gameName": "B", "tagLine": "EUW"},
		},
		"teams": []any{
			map[string]any{"teamId": "Red", "roundsWon": float64(2), "won": false},
			map[string]any{"teamId": "Blue", "roundsWon": float64(5), "won": true},
		},
		"roundResults": []any{
			map[string]any{
				"roundNum": float64(0), "winningTeam": "Blue",
				"playerStats": []any{
					map[string]any{"subject": me, "kills": []any{
						map[string]any{"roundTime": float64(1000), "victim": ally},
					}},
					map[string]any{"subject": ally},
					map[string]any{"subject": a, "kills": []any{
						map[string]any{"roundTime": float64(2000), "victim": me},
					}},
					map[string]any{"subject": b},
				},
			},
		},
	}
	row := finalizeRecent(detail, me, nil)
	if row == nil || row.Won == nil || *row.Won {
		t.Fatalf("expected a loss, %+v", row)
	}
	if row.Map != "Bind" {
		t.Fatalf("map %s", row.Map)
	}
	if row.Score1 == nil || *row.Score1 != 2 || row.Score2 == nil || *row.Score2 != 5 {
		t.Fatalf("scores %v %v", row.Score1, row.Score2)
	}
	if len(row.Rounds) != 1 || row.Rounds[0].Vs != 2 || !row.Rounds[0].Fail {
		t.Fatalf("clutch %+v", row.Rounds)
	}
}

func TestThinnerMatchDoesNotReplace(t *testing.T) {
	won := false
	score := 2
	rich := recentMatch{ID: "M1", Players: []player{{PUUID: "a"}, {PUUID: "b"}}, Rounds: []roundBeat{{N: 1}, {N: 2}}, Won: &won, Score1: &score}
	thin := recentMatch{ID: "m1", Players: []player{{PUUID: "a"}}}
	rows := mergeMatches([]recentMatch{rich}, []recentMatch{thin})
	if len(rows) != 1 || rows[0].Won == nil || *rows[0].Won || len(rows[0].Rounds) != 2 {
		t.Fatalf("%+v", rows)
	}
}
