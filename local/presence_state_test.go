package main

import (
	"encoding/base64"
	"encoding/json"
	"testing"
)

// A friend's Riot presence for someone who is actually playing: the private
// blob says INGAME. Valvet must report "In game", not just "Online".
func TestValorantFriendInGameIsNotJustOnline(t *testing.T) {
	priv := `{"sessionLoopState":"INGAME","partyOwnerSessionLoopState":"INGAME","partyState":"MATCHED","queueId":"competitive","matchMap":"/Game/Maps/Ascent/Ascent","partySize":2,"maxPartySize":5,"isIdle":false,"competitiveTier":12,"accountLevel":150}`
	row := map[string]any{
		"puuid":     "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		"game_name": "Friend",
		"game_tag":  "0000",
		"state":     "online",
		"product":   "valorant",
		"private":   priv,
	}
	person, _ := friendFromPresence(row, "self", map[int]string{})
	if person.State != "In game" {
		t.Fatalf("in-game friend state = %q, want In game", person.State)
	}
	if person.Map != "Ascent" || person.Rank == "" || person.Level != 150 {
		t.Fatalf("in-game friend details missing: %+v", person)
	}
	// Pre-game and menus must stay distinct from plain Online too.
	for loop, want := range map[string]string{"PREGAME": "Agent select", "MENUS": "In lobby", "MATCHMAKING": "In queue"} {
		blob, _ := json.Marshal(map[string]any{"sessionLoopState": loop})
		row["private"] = string(blob)
		got, _ := friendFromPresence(row, "self", map[int]string{})
		if got.State != want {
			t.Fatalf("loop %s state = %q, want %q", loop, got.State, want)
		}
	}
	row["private"] = `{"isIdle":true}`
	got, _ := friendFromPresence(row, "self", map[int]string{})
	if got.State != "AFK" {
		t.Fatalf("idle friend state = %q, want AFK", got.State)
	}
}

// A games-style presence (valorant nested under games) must keep its state
// after flattening, which is what the lobby list reads.
func TestFlattenedGamePresenceKeepsInGameState(t *testing.T) {
	raw := map[string]any{
		"puuid":     "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
		"game_name": "Nested",
		"game_tag":  "0001",
		"state":     "online",
		"games": map[string]any{
			"valorant": map[string]any{
				"state":   "online",
				"private": `{"sessionLoopState":"INGAME","matchMap":"/Game/Maps/Bind/Bind"}`,
			},
		},
	}
	rows := flattenPresence(raw)
	if len(rows) != 1 {
		t.Fatalf("flattened %d rows", len(rows))
	}
	person, _ := friendFromPresence(rows[0], "self", map[int]string{})
	if person.State != "In game" {
		t.Fatalf("nested in-game state = %q (%v), want In game", person.State, rows[0])
	}
}

func b64json(t *testing.T, v any) string {
	t.Helper()
	raw, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return base64.RawURLEncoding.EncodeToString(raw)
}

// Newer Riot clients split the presence blob into player / party / match
// blocks, base64-encode it, and sometimes wrap it under data. A friend in a
// Swiftplay match must still read as In game with mode, map and score.
func TestValorantPresenceDecodesNestedAndEncodedBlobs(t *testing.T) {
	party := "11111111-1111-1111-1111-111111111111"
	blob := map[string]any{
		"data": map[string]any{
			"playerPresenceData": map[string]any{
				"sessionLoopState": "INGAME", "queueId": "swiftplay", "isIdle": false,
				"partyId": party, "partySize": 2, "maxPartySize": 5, "competitiveTier": 12, "accountLevel": 200,
			},
			"matchPresenceData": map[string]any{
				"matchMap":                      "/Game/Maps/Ascent/Ascent",
				"partyOwnerMatchScoreAllyTeam":  4,
				"partyOwnerMatchScoreEnemyTeam": 2,
			},
		},
	}
	row := map[string]any{
		"puuid":     "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		"game_name": "Friend",
		"game_tag":  "0000",
		"state":     "chat",
		"product":   "valorant",
		"private":   b64json(t, blob),
	}
	person, gotParty := friendFromPresence(row, "self", map[int]string{})
	if person.State != "In game" {
		t.Fatalf("nested in-game state = %q, want In game", person.State)
	}
	if person.Mode != "Swiftplay" || person.Map != "Ascent" || person.Score != "4–2" {
		t.Fatalf("nested in-game detail = %q %q %q", person.Mode, person.Map, person.Score)
	}
	if gotParty != party || person.PartySize != 2 || person.MaxParty != 5 || person.Level != 200 || person.Rank == "" {
		t.Fatalf("nested party/detail = %q %d/%d lv%d rank%q", gotParty, person.PartySize, person.MaxParty, person.Level, person.Rank)
	}
	// Uppercase product and an object-valued private blob work too.
	row2 := map[string]any{"puuid": row["puuid"], "product": "VALORANT", "state": "chat", "private": map[string]any{"playerPresenceData": map[string]any{"sessionLoopState": "INGAME", "queueId": "swiftplay"}}}
	if p2, _ := friendFromPresence(row2, "self", nil); p2.State != "In game" || p2.Product != "valorant" {
		t.Fatalf("object private = %+v", p2)
	}
	// Double-encoded quoted payload.
	quoted := `"` + b64json(t, map[string]any{"sessionLoopState": "INGAME", "queueId": "competitive"}) + `"`
	row["private"] = quoted
	if p3, _ := friendFromPresence(row, "self", nil); p3.State != "In game" || p3.Mode != "Competitive" {
		t.Fatalf("quoted payload = %+v", p3)
	}
}

// Alternate state spellings and a gameStatus-only payload still map to the
// right status instead of falling back to Online.
func TestPresenceStateSpellings(t *testing.T) {
	cases := map[string]string{
		"INGAME":      "In game",
		"in_game":     "In game",
		"InGame":      "In game",
		"PREGAME":     "Agent select",
		"pre_game":    "Agent select",
		"matchmaking": "In queue",
		"in_queue":    "In queue",
		"MENUS":       "In lobby",
		"in-lobby":    "In lobby",
	}
	for loop, want := range cases {
		if got := presenceState(map[string]any{"sessionLoopState": loop}); got != want {
			t.Fatalf("loop %q = %q, want %q", loop, got, want)
		}
	}
	if got := presenceState(map[string]any{"gameStatus": "InGame", "queueId": "swiftplay"}); got != "In game" {
		t.Fatalf("gameStatus fallback = %q", got)
	}
	// No loop field at all, but a live map with a running score.
	if got := presenceState(map[string]any{"matchMap": "/Game/Maps/Bind/Bind", "partyOwnerMatchScoreAllyTeam": float64(3), "queueId": "swiftplay"}); got != "In game" {
		t.Fatalf("map+score fallback = %q", got)
	}
	// A stale map with no score is not a live game.
	if got := presenceState(map[string]any{"matchMap": "/Game/Maps/Bind/Bind", "partyState": "DEFAULT"}); got != "Online" {
		t.Fatalf("stale map = %q", got)
	}
}

// When a client lists two rows for one friend, the bare row must not hide the
// row that carries session state.
func TestLobbyPresencePrefersRowWithSessionData(t *testing.T) {
	const id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
	rows := []map[string]any{
		{"puuid": id, "product": "valorant", "state": "chat"},
		{"puuid": id, "product": "valorant", "state": "chat", "private": b64json(t, map[string]any{"playerPresenceData": map[string]any{"sessionLoopState": "INGAME", "queueId": "swiftplay"}})},
	}
	bucket, _, chosen := classifyLobbyPresence(rows)
	if bucket != "valorant" || chosen == nil {
		t.Fatalf("bucket = %q chosen = %v", bucket, chosen)
	}
	person, _ := friendFromPresence(chosen, "self", nil)
	if person.State != "In game" || person.Mode != "Swiftplay" {
		t.Fatalf("chosen row = %+v", person)
	}
	// Same for the self-presence merge in matchBoard.
	if presenceRank(rows[1]) <= presenceRank(rows[0]) {
		t.Fatalf("row with session data should outrank a bare row: %d vs %d", presenceRank(rows[1]), presenceRank(rows[0]))
	}
}

// A friend in a League game must show In game even when the Riot Client also
// lists a Valorant row that is merely Online (no Valorant session, no party).
func TestLobbyPresenceLeagueInGameBeatsOnlineValorantRow(t *testing.T) {
	const id = "cccccccc-cccc-cccc-cccc-cccccccccccc"
	leagueRow := map[string]any{
		"puuid": id, "product": "league_of_legends", "state": "chat",
		"private": `{"dat":{"gameStatus":"inGame","gameQueueType":"ARAM"}}`,
	}
	valorantRow := map[string]any{"puuid": id, "product": "valorant", "state": "chat"}
	bucket, label, chosen := classifyLobbyPresence([]map[string]any{valorantRow, leagueRow})
	if bucket != "league" || label != "In game" || chosen == nil {
		t.Fatalf("bucket=%q label=%q chosen=%v", bucket, label, chosen)
	}
	person, _ := friendFromPresence(chosen, "self", nil)
	if person.State != "In game" || person.Product != "league_of_legends" || person.Mode != "ARAM" {
		t.Fatalf("person = %+v", person)
	}
	// Queue and lobby count too.
	for _, status := range []string{"inQueue", "hostingGame"} {
		row := map[string]any{
			"puuid": id, "product": "league_of_legends", "state": "chat",
			"private": `{"gameStatus":"` + status + `"}`,
		}
		if bucket, label, _ := classifyLobbyPresence([]map[string]any{valorantRow, row}); bucket != "league" || (label != "In queue" && label != "In lobby") {
			t.Fatalf("%s: bucket=%q label=%q", status, bucket, label)
		}
	}
}

// A live Valorant game still outranks a League row that is only online.
func TestLobbyPresenceLiveValorantBeatsLeagueRow(t *testing.T) {
	const id = "dddddddd-dddd-dddd-dddd-dddddddddddd"
	leagueRow := map[string]any{
		"puuid": id, "product": "league_of_legends", "state": "chat",
		"private": `{"gameStatus":"outOfGame"}`,
	}
	valorantRow := map[string]any{
		"puuid": id, "product": "valorant", "state": "chat",
		"private": b64json(t, map[string]any{"sessionLoopState": "INGAME", "queueId": "competitive"}),
	}
	bucket, _, chosen := classifyLobbyPresence([]map[string]any{leagueRow, valorantRow})
	if bucket != "valorant" || chosen == nil {
		t.Fatalf("bucket=%q chosen=%v", bucket, chosen)
	}
	if person, _ := friendFromPresence(chosen, "self", nil); person.State != "In game" {
		t.Fatalf("state = %q", person.State)
	}
	// Two online rows keep the old Valorant preference.
	plain := map[string]any{"puuid": id, "product": "valorant", "state": "chat"}
	if bucket, _, _ := classifyLobbyPresence([]map[string]any{leagueRow, plain}); bucket != "valorant" {
		t.Fatalf("online rows: bucket=%q", bucket)
	}
}

// A multi-game payload keeps the top-level Valorant row alongside child games.
func TestFlattenPresenceKeepsTopLevelValorantRow(t *testing.T) {
	raw := map[string]any{
		"puuid":   "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
		"product": "valorant",
		"state":   "chat",
		"private": b64json(t, map[string]any{"sessionLoopState": "INGAME", "queueId": "swiftplay"}),
		"games": map[string]any{
			"league_of_legends": map[string]any{"state": "dnd", "private": `{"gameStatus":"inGame"}`},
		},
	}
	rows := flattenPresence(raw)
	if len(rows) != 2 {
		t.Fatalf("flattened %d rows, want 2", len(rows))
	}
	bucket, _, chosen := classifyLobbyPresence(rows)
	if bucket != "valorant" || chosen == nil {
		t.Fatalf("lobby bucket = %q", bucket)
	}
	if person, _ := friendFromPresence(chosen, "self", nil); person.State != "In game" {
		t.Fatalf("valorant row state = %q", person.State)
	}
}
