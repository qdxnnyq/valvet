package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestPresenceRankStillNeedsAFetch(t *testing.T) {
	c := &riotClient{rankCache: map[string]rankHit{}}
	id := "11111111-1111-1111-1111-111111111111"
	c.rememberRank(id, 15, 20, 0)
	players := []player{{PUUID: id, Tier: 15}}
	if !c.ranksMissing(players) {
		t.Fatal("a presence rank without a fetch must still be loaded")
	}
	c.mu.Lock()
	hit := c.rankCache[id]
	c.mu.Unlock()
	if hit.fetched || rankDone(hit, true, time.Now()) {
		t.Fatal("presence rank was treated as finished")
	}
}

func TestFailedRankRetriesQuickly(t *testing.T) {
	c := &riotClient{rankCache: map[string]rankHit{
		"22222222-2222-2222-2222-222222222222": {at: time.Now().Add(-9 * time.Second)},
	}}
	players := []player{{PUUID: "22222222-2222-2222-2222-222222222222"}}
	if !c.ranksMissing(players) {
		t.Fatal("a failed rank was hidden")
	}
	now := time.Now()
	c.mu.Lock()
	hit := c.rankCache[players[0].PUUID]
	c.mu.Unlock()
	if ok := true; ok && !hit.fetched && !hit.known && now.Sub(hit.at) < 8*time.Second {
		t.Fatal("retry window is still long")
	}
}

func TestLiveRanksPaintForTheWholeLobby(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"QueueSkills":{"competitive":{"SeasonalInfoBySeasonID":{"act":{"CompetitiveTier":18,"RankedRating":40,"HighestTierAchieved":21}}}}}`))
	}))
	defer srv.Close()
	c := &riotClient{rankCache: map[string]rankHit{}, rankIcons: map[int]string{}}
	c.rankHTTP = srv.Client()
	c.rankHTTP.Transport = rewriteHost{base: c.rankHTTP.Transport, host: srv.Listener.Addr().String()}
	players := make([]player, 10)
	for i := range players {
		players[i].PUUID = "33333333-3333-3333-3333-33333333333" + string(rune('0'+i))
	}
	start := time.Now()
	c.fillRanks(t.Context(), riotSession{shard: "eu", access: "a", entitlement: "b", version: "1"}, players)
	if time.Since(start) > 2*time.Second {
		t.Fatalf("ranks took %s", time.Since(start))
	}
	c.paintRanks(players)
	for i, p := range players {
		if p.Rank == "" || p.Rank == "Unranked" || p.Peak == "" {
			t.Fatalf("player %d rank %q peak %q", i, p.Rank, p.Peak)
		}
	}
}

func TestOfflinePresenceIsKeptAsOfflineFriend(t *testing.T) {
	offline := map[string]any{
		"puuid":     "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		"game_name": "OfflineFriend",
		"game_tag":  "TAG",
		"state":     "offline",
		"product":   "valorant",
	}
	online := map[string]any{
		"puuid":   "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		"state":   "chat",
		"product": "valorant",
	}
	bucket, label, got := classifyPresences([]map[string]any{offline})
	if bucket != "offline" || label != "Offline" || got == nil || got["game_name"] != "OfflineFriend" {
		t.Fatalf("offline presence bucket=%q label=%q got=%v", bucket, label, got)
	}
	bucket, _, _ = classifyPresences([]map[string]any{offline, online})
	if bucket == "offline" {
		t.Fatal("an online presence was classified as offline")
	}
}

func TestEmptyFriendReadDoesNotMarkAllFriendsOffline(t *testing.T) {
	const id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
	previous := map[string]friendNote{id: {PUUID: id, Name: "Friend", Tag: "TAG"}}
	next, gone, ready := diffFriends(previous, true, map[string]friendNote{})
	if !ready || len(gone) != 0 || len(next) != 1 {
		t.Fatalf("empty read changed friend state: ready=%v gone=%v next=%v", ready, gone, next)
	}
}

func TestLobbyUsesValorantPartyWhenAnotherGamePresenceWinsDisplay(t *testing.T) {
	const (
		playerID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		partyID  = "11111111-1111-1111-1111-111111111111"
	)
	rows := []map[string]any{
		{
			"puuid":   playerID,
			"product": "league_of_legends",
			"state":   "dnd",
			"private": `{"gameStatus":"InGame"}`,
		},
		{
			"puuid":      playerID,
			"product":    "valorant",
			"state":      "chat",
			"privateJwt": `{"sessionLoopState":"MENUS","partyID":"` + partyID + `"}`,
		},
	}
	bucket, _, _ := classifyPresences(rows)
	if bucket != "league" {
		t.Fatalf("display presence bucket = %q, want existing League display priority", bucket)
	}
	bucket, _, valorant := classifyLobbyPresence(rows)
	if bucket != "valorant" {
		t.Fatalf("lobby presence bucket = %q, want Valorant for lobby membership", bucket)
	}
	if valorant == nil {
		t.Fatal("Valorant lobby presence was not selected")
	}
	if _, got := friendFromPresence(valorant, playerID, nil); got != partyID {
		t.Fatalf("friendFromPresence party ID = %q, want %q", got, partyID)
	}
	if _, got := friendFromPresence(rows[0], playerID, nil); got != "" {
		t.Fatalf("League presence supplied party ID %q", got)
	}
}

func TestLobbyPartyIDSurvivesPresenceVersionWithoutPartyData(t *testing.T) {
	const (
		playerID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		partyID  = "11111111-1111-1111-1111-111111111111"
	)
	preferred := map[string]any{
		"puuid":   playerID,
		"state":   "chat",
		"product": "valorant",
		"private": `{"sessionLoopState":"INGAME"}`,
	}
	otherVersion := map[string]any{
		"puuid":      playerID,
		"state":      "chat",
		"product":    "valorant",
		"privateJwt": `{"partyID":"` + partyID + `"}`,
	}
	if got := partyKeyFromPresences(preferred, []map[string]any{preferred, otherVersion}); got != partyID {
		t.Fatalf("party ID from another live presence version = %q, want %q", got, partyID)
	}
}

func TestValorantPresenceDetectsPrivateJWTAndMergesBlobs(t *testing.T) {
	const partyID = "11111111-1111-1111-1111-111111111111"
	row := map[string]any{
		"state":      "chat",
		"private":    `{"sessionLoopState":"MENUS","partyID":""}`,
		"privateJwt": `{"sessionLoopState":"MENUS","partyID":"` + partyID + `"}`,
	}
	if !valorantPresence(row) {
		t.Fatal("Valorant presence in privateJwt was not recognized")
	}
	if got := partyKey(presenceBlob(row)); got != partyID {
		t.Fatalf("merged presence party ID = %q, want %q", got, partyID)
	}
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (fn roundTripFunc) RoundTrip(req *http.Request) (*http.Response, error) {
	return fn(req)
}

func TestCurrentPartyIDResolvesAndCachesLivePlayerParty(t *testing.T) {
	const (
		playerID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		otherID  = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		partyID  = "11111111-1111-1111-1111-111111111111"
	)
	requests := 0
	expectedPlayerID := playerID
	c := &riotClient{
		remote: &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
			requests++
			if got, want := req.URL.Path, "/parties/v1/players/"+expectedPlayerID; got != want {
				t.Fatalf("party lookup path = %q, want %q", got, want)
			}
			return &http.Response{
				StatusCode: http.StatusOK,
				Header:     make(http.Header),
				Body:       io.NopCloser(strings.NewReader(`{"CurrentPartyID":"` + partyID + `"}`)),
				Request:    req,
			}, nil
		})},
	}
	sess := riotSession{puuid: playerID, region: "na", shard: "na", access: "access", entitlement: "entitlement"}
	if got := c.currentPartyID(context.Background(), sess); got != partyID {
		t.Fatalf("current party ID = %q, want %q", got, partyID)
	}
	if got := c.currentPartyID(context.Background(), sess); got != partyID || requests != 1 {
		t.Fatalf("cached party ID = %q, requests = %d; want party ID and one request", got, requests)
	}
	expectedPlayerID = otherID
	sess.puuid = otherID
	if got := c.currentPartyID(context.Background(), sess); got != partyID || requests != 2 {
		t.Fatalf("party ID after account change = %q, requests = %d; want fresh lookup", got, requests)
	}
}

func TestLivePartyHintsLookupBothTeamsOnlyForCurrentMatchAndCache(t *testing.T) {
	const (
		ally1  = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		ally2  = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		enemy1 = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		enemy2 = "dddddddd-dddd-dddd-dddd-dddddddddddd"
		solo   = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee"
	)
	partyByPlayer := map[string]string{
		ally1:  "11111111-1111-1111-1111-111111111111",
		ally2:  "11111111-1111-1111-1111-111111111111",
		enemy1: "22222222-2222-2222-2222-222222222222",
		enemy2: "22222222-2222-2222-2222-222222222222",
		solo:   "33333333-3333-3333-3333-333333333333",
	}
	var mu sync.Mutex
	requests := 0
	c := &riotClient{
		remote: &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
			id := strings.TrimPrefix(req.URL.Path, "/parties/v1/players/")
			mu.Lock()
			requests++
			partyID := partyByPlayer[id]
			mu.Unlock()
			if partyID == "" {
				t.Errorf("looked up a PUUID outside the current match: %s", id)
				return &http.Response{StatusCode: http.StatusNotFound, Header: make(http.Header), Body: io.NopCloser(strings.NewReader("{}")), Request: req}, nil
			}
			return &http.Response{
				StatusCode: http.StatusOK,
				Header:     make(http.Header),
				Body:       io.NopCloser(strings.NewReader(`{"CurrentPartyID":"` + partyID + `"}`)),
				Request:    req,
			}, nil
		})},
	}
	sess := riotSession{region: "na", shard: "na", access: "access", entitlement: "entitlement"}
	players := []player{
		{PUUID: ally1, Team: "Blue", You: true},
		{PUUID: ally2, Team: "Blue"},
		{PUUID: enemy1, Team: "Red"},
		{PUUID: enemy2, Team: "Red"},
		{PUUID: solo, Team: "Red"},
	}
	base := activeMatchHints(nil, players)
	hints := c.completeLivePartyHints(context.Background(), sess, "current-match", players, base)
	markActiveParties(players, hints)
	byID := map[string]string{}
	for _, row := range players {
		byID[row.PUUID] = row.Party
	}
	if byID[ally1] == "" || byID[ally1] != byID[ally2] {
		t.Fatalf("current ally party missing: %+v", byID)
	}
	if byID[enemy1] == "" || byID[enemy1] != byID[enemy2] || byID[enemy1] == byID[ally1] {
		t.Fatalf("current enemy party missing or merged: %+v", byID)
	}
	if byID[solo] != "?" {
		t.Fatalf("single-player party was inferred: %q", byID[solo])
	}

	c.completeLivePartyHints(context.Background(), sess, "current-match", players, base)
	mu.Lock()
	sameMatchRequests := requests
	mu.Unlock()
	if sameMatchRequests != len(players) {
		t.Fatalf("same-match lookups = %d, want %d", sameMatchRequests, len(players))
	}
	c.completeLivePartyHints(context.Background(), sess, "different-match", players, base)
	mu.Lock()
	differentMatchRequests := requests
	mu.Unlock()
	if differentMatchRequests != len(players)*2 {
		t.Fatalf("different-match lookups = %d, want a fresh set of %d", differentMatchRequests, len(players))
	}
}

func TestFailedLivePartyLookupRemainsUnknownAndCanRetry(t *testing.T) {
	const (
		ally1 = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		ally2 = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
	)
	var mu sync.Mutex
	requests := 0
	c := &riotClient{
		remote: &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
			mu.Lock()
			requests++
			attempt := requests
			mu.Unlock()
			body := `{}`
			status := http.StatusServiceUnavailable
			if attempt > 2 {
				body = `{"CurrentPartyID":"11111111-1111-1111-1111-111111111111"}`
				status = http.StatusOK
			}
			return &http.Response{StatusCode: status, Header: make(http.Header), Body: io.NopCloser(strings.NewReader(body)), Request: req}, nil
		})},
	}
	sess := riotSession{region: "na", shard: "na", access: "access", entitlement: "entitlement"}
	players := []player{{PUUID: ally1, Team: "Blue"}, {PUUID: ally2, Team: "Blue"}}
	base := activeMatchHints(nil, players)
	hints := c.completeLivePartyHints(context.Background(), sess, "failed-match", players, base)
	markActiveParties(players, hints)
	if players[0].Party != "?" || players[1].Party != "?" {
		t.Fatalf("failed lookup invented a party: %+v", players)
	}
	c.mu.Lock()
	for id, result := range c.partyCache.match.lookups {
		result.at = time.Now().Add(-11 * time.Second)
		c.partyCache.match.lookups[id] = result
	}
	c.mu.Unlock()
	hints = c.completeLivePartyHints(context.Background(), sess, "failed-match", players, base)
	markActiveParties(players, hints)
	mu.Lock()
	gotRequests := requests
	mu.Unlock()
	if gotRequests != 4 {
		t.Fatalf("party lookup requests after retry = %d, want 4", gotRequests)
	}
	if players[0].Party == "?" || players[0].Party != players[1].Party {
		t.Fatalf("successful retry did not recover party grouping: %+v", players)
	}
}

func TestMergePartyRosterKeepsMembersMissingFromPresenceList(t *testing.T) {
	const (
		selfID   = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		friendID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		guestID  = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		partyID  = "11111111-1111-1111-1111-111111111111"
	)
	roster := []friend{
		{PUUID: selfID, Name: "Me", You: true, State: "In lobby"},
		{PUUID: friendID, Name: "Friend", State: "In lobby"},
		{PUUID: guestID, Name: "Party guest", State: "In lobby"},
	}
	rows := []lobbyPresence{
		{friend: friend{PUUID: selfID, Name: "Me", You: true, State: "In lobby"}, party: partyID},
		{friend: friend{PUUID: friendID, Name: "Friend", State: "In game", Map: "Ascent"}, party: partyID},
		{friend: friend{PUUID: "dddddddd-dddd-dddd-dddd-dddddddddddd", Name: "Other", State: "Online"}},
	}

	party, online := mergePartyRoster(roster, rows, partyID)
	if len(party) != 3 {
		t.Fatalf("party has %d members, want roster's 3: %+v", len(party), party)
	}
	if party[1].State != "In game" || party[1].Map != "Ascent" {
		t.Fatalf("presence details were not merged into party roster: %+v", party[1])
	}
	if len(online) != 1 || online[0].Name != "Other" {
		t.Fatalf("online list contains party duplicates or lost others: %+v", online)
	}
}

func TestTypedSessionPayloads(t *testing.T) {
	var chat riotChatSessionPayload
	if err := json.Unmarshal([]byte(`{"subject":"player-id","gameName":"Player","tagLine":"TAG"}`), &chat); err != nil {
		t.Fatal(err)
	}
	if got := chat.session(); got.puuid != "player-id" || got.name != "Player" || got.tag != "TAG" {
		t.Fatalf("chat session decoded incorrectly: %+v", got)
	}

	var ent riotEntitlementsPayload
	if err := json.Unmarshal([]byte(`{"subject":"player-id","accessToken":"access","token":"entitlement"}`), &ent); err != nil {
		t.Fatal(err)
	}
	if got := sessionFrom(ent); got.puuid != "player-id" || got.access != "access" || got.entitlement != "entitlement" {
		t.Fatalf("entitlements decoded incorrectly: %+v", got)
	}
}

func TestResolveMissingLiveNamesUsesNameServiceAndCachesResults(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	const missingID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
	requests := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests++
		if r.Method != http.MethodPut || r.URL.Path != "/name-service/v2/players" {
			t.Errorf("unexpected name lookup request: %s %s", r.Method, r.URL.Path)
		}
		var ids []string
		if err := json.NewDecoder(r.Body).Decode(&ids); err != nil {
			t.Errorf("decode requested player ids: %v", err)
		}
		if len(ids) != 1 || ids[0] != missingID {
			t.Errorf("name lookup IDs = %v, want only missing player %s", ids, missingID)
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[{"Subject":"` + missingID + `","GameName":"ResolvedName","TagLine":"TEST"}]`))
	}))
	defer srv.Close()

	client := &riotClient{remote: srv.Client()}
	client.remote.Transport = rewriteHost{base: client.remote.Transport, host: srv.Listener.Addr().String()}
	session := riotSession{shard: "eu", access: "access", entitlement: "entitlement", version: "1"}
	players := []player{
		{PUUID: missingID, Name: "Player"},
		{PUUID: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb", Name: "AlreadyNamed"},
	}

	client.resolveMissingNames(t.Context(), session, players)
	client.resolveMissingNames(t.Context(), session, players)

	if players[0].Name != "ResolvedName" || players[0].Tag != "TEST" {
		t.Fatalf("missing live name was not resolved: %+v", players[0])
	}
	if players[1].Name != "AlreadyNamed" {
		t.Fatalf("existing name changed: %+v", players[1])
	}
	if requests != 1 {
		t.Fatalf("name service called %d times, want one cached lookup", requests)
	}
}

func TestLivePollMetricsTrackSanitizedSlowestEndpoint(t *testing.T) {
	ctx, metrics := withLivePollMetrics(t.Context())
	recordLivePollRequest(ctx, "https://pd.eu.a.pvp.net/mmr/v1/players/private-puuid", 1400*time.Millisecond)
	recordLivePollRequest(ctx, "https://127.0.0.1:1234/chat/v1/session", 300*time.Millisecond)
	got := metrics.snapshot(2 * time.Second)
	if got.ReadMs != 2000 || got.Requests != 2 || got.Slowest != "Rank data" || got.SlowestMs != 1400 {
		t.Fatalf("unexpected diagnostics: %+v", got)
	}
	if strings.Contains(got.Slowest, "private-puuid") {
		t.Fatalf("diagnostics exposed player id: %q", got.Slowest)
	}
}

func TestEveryLiveStackIsLabeled(t *testing.T) {
	const (
		p1   = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		p2   = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		p3   = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		solo = "dddddddd-dddd-dddd-dddd-dddddddddddd"
	)
	raw := map[string]string{
		"a1": p1, "a2": p1, "a3": p1,
		"b1": p2, "b2": p2,
		"c1": p3, "c2": p3, "c3": p3, "c4": p3,
		"d1": solo,
	}
	hints := map[string]partyHint{}
	players := make([]player, 0, len(raw))
	for id, party := range raw {
		hints[id] = partyHint{id: party}
		players = append(players, player{PUUID: id})
	}
	grouped := groupsOf(hints)
	markParties(players, grouped)
	got := map[string]string{}
	for _, p := range players {
		got[p.PUUID] = p.Party
	}
	if got["a1"] == "" || got["a1"] != got["a2"] || got["a2"] != got["a3"] {
		t.Fatalf("trio %+v", got)
	}
	if got["b1"] == "" || got["b1"] != got["b2"] || got["b1"] == got["a1"] {
		t.Fatalf("duo %+v", got)
	}
	if got["c1"] == "" || got["c1"] != got["c4"] || got["c1"] == got["a1"] || got["c1"] == got["b1"] {
		t.Fatalf("quad %+v", got)
	}
	if got["d1"] != "" {
		t.Fatalf("solo labeled %q", got["d1"])
	}
}

func TestFiveStackDuoAndSolos(t *testing.T) {
	hints := map[string]partyHint{}
	for _, id := range []string{"s1", "s2", "s3", "s4", "s5"} {
		hints[id] = partyHint{id: "stack"}
	}
	hints["d1"] = partyHint{id: "duo"}
	hints["d2"] = partyHint{id: "duo"}
	hints["a"] = partyHint{id: "solo-a"}
	hints["b"] = partyHint{id: "solo-b"}
	hints["c"] = partyHint{id: "solo-c"}
	grouped := groupsOf(hints)
	players := make([]player, 0, len(hints))
	for id := range hints {
		players = append(players, player{PUUID: id})
	}
	markParties(players, grouped)
	got := map[string]string{}
	for _, p := range players {
		got[p.PUUID] = p.Party
	}
	if got["s1"] == "" || got["s1"] != got["s5"] {
		t.Fatalf("5-stack %+v", got)
	}
	if got["d1"] == "" || got["d1"] != got["d2"] || got["d1"] == got["s1"] {
		t.Fatalf("duo %+v", got)
	}
	for _, id := range []string{"a", "b", "c"} {
		if got[id] != "" {
			t.Fatalf("solo %s labeled %q", id, got[id])
		}
	}
}

func TestLengthMillisKeepsALongGame(t *testing.T) {
	if got := lengthMillis(40 * 60); got != 40*60*1000 {
		t.Fatalf("40 minute game became %d ms", got)
	}
	if got := lengthMillis(40 * 60 * 1000); got != 40*60*1000 {
		t.Fatalf("already-ms length became %d", got)
	}
}

type rewriteHost struct {
	base http.RoundTripper
	host string
}

func (r rewriteHost) RoundTrip(req *http.Request) (*http.Response, error) {
	req = req.Clone(req.Context())
	req.URL.Scheme = "http"
	req.URL.Host = r.host
	base := r.base
	if base == nil {
		base = http.DefaultTransport
	}
	return base.RoundTrip(req)
}

func TestNestedPresencePartyAndLocalLookup(t *testing.T) {
	const (
		me     = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		ally   = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		enemy1 = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		enemy2 = "dddddddd-dddd-dddd-dddd-dddddddddddd"
		solo   = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee"
		party  = "11111111-1111-1111-1111-111111111111"
		eparty = "22222222-2222-2222-2222-222222222222"
	)
	rows := map[string][]map[string]any{
		me:   {{"puuid": me, "product": "valorant", "state": "chat", "private": `{"sessionLoopState":"PREGAME","partyPresenceData":{"partyId":"` + party + `"}}`}},
		ally: {{"puuid": ally, "product": "valorant", "state": "chat", "privateJwt": `{"sessionLoopState":"PREGAME","data":{"partyId":"` + party + `"}}`}},
	}
	if got := livePresencePartyIDs(rows); got[me] != party || got[ally] != party {
		t.Fatalf("nested presence party IDs = %+v", got)
	}
	local := &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
		body := `{"CurrentPartyID":"` + eparty + `"}`
		if strings.HasSuffix(req.URL.Path, enemy2) {
			body = `{"currentPartyID":"` + eparty + `"}`
		}
		if strings.HasSuffix(req.URL.Path, solo) {
			body = `{"currentPartyID":"33333333-3333-3333-3333-333333333333"}`
		}
		if strings.Contains(req.URL.Path, "/parties/") && !strings.Contains(req.URL.Path, "/players/") {
			body = `{"partyId":"` + eparty + `","Members":[{"Subject":"` + enemy1 + `"},{"Subject":"` + enemy2 + `"}]}`
		}
		return &http.Response{StatusCode: http.StatusOK, Header: make(http.Header), Body: io.NopCloser(strings.NewReader(body)), Request: req}, nil
	})}
	c := &riotClient{local: local, remote: local}
	players := []player{{PUUID: me, Team: "Blue", You: true}, {PUUID: ally, Team: "Blue"}, {PUUID: enemy1, Team: "Red"}, {PUUID: enemy2, Team: "Red"}, {PUUID: solo, Team: "Red"}}
	hints := c.completeLivePartyHintsWithLocal(context.Background(), riotSession{region: "na"}, "m1", players, map[string]partyHint{}, "9", "Basic x", map[string]partyHint{me: {id: party}, ally: {id: party}})
	markActiveParties(players, hints)
	if players[0].Party == "?" || players[0].Party != players[1].Party {
		t.Fatalf("ally stack not labelled: %+v", players[:2])
	}
	if players[2].Party == "?" || players[2].Party != players[3].Party || players[2].Party == players[0].Party {
		t.Fatalf("enemy stack not labelled: %+v", players[2:4])
	}
	if players[4].Party != "?" {
		t.Fatalf("solo should stay unknown: %+v", players[4])
	}
	if got := c.fetchPartyMembers(riotSession{}, "9", "Basic x", eparty); len(got) != 2 {
		t.Fatalf("local party members = %+v", got)
	}
}

func TestLivePartyLookupsOverrideUnverifiedMatchPartyIDs(t *testing.T) {
	const (
		ally1  = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		ally2  = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		enemy1 = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		enemy2 = "dddddddd-dddd-dddd-dddd-dddddddddddd"
		solo   = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee"
		wrong  = "99999999-9999-9999-9999-999999999999"
		partyA = "11111111-1111-1111-1111-111111111111"
		partyB = "22222222-2222-2222-2222-222222222222"
	)
	partyByPlayer := map[string]string{
		ally1: partyA, ally2: partyA,
		enemy1: partyB, enemy2: partyB,
	}
	var mu sync.Mutex
	requests := map[string]int{}
	c := &riotClient{
		remote: &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
			id := strings.TrimPrefix(req.URL.Path, "/parties/v1/players/")
			mu.Lock()
			requests[id]++
			partyID := partyByPlayer[id]
			mu.Unlock()
			if partyID == "" {
				return &http.Response{StatusCode: http.StatusNotFound, Header: make(http.Header), Body: io.NopCloser(strings.NewReader("{}")), Request: req}, nil
			}
			return &http.Response{
				StatusCode: http.StatusOK,
				Header:     make(http.Header),
				Body:       io.NopCloser(strings.NewReader(`{"CurrentPartyID":"` + partyID + `"}`)),
				Request:    req,
			}, nil
		})},
	}
	sess := riotSession{region: "na", shard: "na", access: "access", entitlement: "entitlement", version: "release-11.00-shipping-1"}
	players := []player{
		{PUUID: ally1, Team: "Blue", You: true, PartyID: wrong},
		{PUUID: ally2, Team: "Blue", PartyID: wrong},
		{PUUID: enemy1, Team: "Red", PartyID: wrong},
		{PUUID: enemy2, Team: "Red", PartyID: wrong},
		{PUUID: solo, Team: "Red", PartyID: wrong},
	}
	rows := []any{}
	for _, p := range players {
		rows = append(rows, map[string]any{"Subject": p.PUUID, "PartyID": wrong})
	}
	match := map[string]any{"Players": rows}
	hints := c.completeLivePartyHints(context.Background(), sess, "token-match", players, activeMatchHints(match, players))
	if hints[ally1].id != partyA || hints[ally2].id != partyA {
		t.Fatalf("ally lookup did not replace token party: %+v", hints)
	}
	if hints[enemy1].id != partyB || hints[enemy2].id != partyB {
		t.Fatalf("enemy lookup did not replace token party: %+v", hints)
	}
	if hints[solo].id != "" {
		t.Fatalf("solo player got a party: %+v", hints[solo])
	}
	markActiveParties(players, hints)
	if players[0].Party == "?" || players[0].Party != players[1].Party {
		t.Fatalf("ally stack not labelled: %+v", players[:2])
	}
	if players[2].Party == "?" || players[2].Party != players[3].Party || players[2].Party == players[0].Party {
		t.Fatalf("enemy stack not labelled separately: %+v", players[2:4])
	}
	if players[4].Party != "?" {
		t.Fatalf("solo player should stay unknown, got %q", players[4].Party)
	}
	for _, p := range players {
		if requests[p.PUUID] != 1 {
			t.Fatalf("lookup requests for %s = %d, want 1 (token PartyID must not skip lookups)", p.PUUID[:8], requests[p.PUUID])
		}
	}
}

func TestLivePartyLookupTransientFailureRetriesWithoutWaiting(t *testing.T) {
	const (
		ally1  = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		ally2  = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		partyA = "11111111-1111-1111-1111-111111111111"
	)
	var mu sync.Mutex
	requests := 0
	c := &riotClient{
		remote: &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
			mu.Lock()
			requests++
			attempt := requests
			mu.Unlock()
			if attempt <= 2 {
				return &http.Response{StatusCode: http.StatusServiceUnavailable, Header: make(http.Header), Body: io.NopCloser(strings.NewReader("{}")), Request: req}, nil
			}
			return &http.Response{
				StatusCode: http.StatusOK,
				Header:     make(http.Header),
				Body:       io.NopCloser(strings.NewReader(`{"CurrentPartyID":"` + partyA + `"}`)),
				Request:    req,
			}, nil
		})},
	}
	sess := riotSession{region: "na", shard: "na", access: "access", entitlement: "entitlement", version: "release-11.00-shipping-1"}
	players := []player{{PUUID: ally1, Team: "Blue"}, {PUUID: ally2, Team: "Blue"}}
	hints := c.completeLivePartyHints(context.Background(), sess, "retry-match", players, activeMatchHints(nil, players))
	if hints[ally1].id != "" || hints[ally2].id != "" {
		t.Fatalf("failed lookups invented a party: %+v", hints)
	}
	hints = c.completeLivePartyHints(context.Background(), sess, "retry-match", players, activeMatchHints(nil, players))
	if hints[ally1].id != partyA || hints[ally2].id != partyA {
		t.Fatalf("retry did not recover party grouping: %+v", hints)
	}
	mu.Lock()
	got := requests
	mu.Unlock()
	if got != 4 {
		t.Fatalf("lookup requests = %d, want 4", got)
	}
}
