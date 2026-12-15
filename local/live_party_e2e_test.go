package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// TestReadAssignsLivePartiesEndToEnd drives the real read() poll against a
// fake Riot Client (lockfile + local HTTP API) and checks that every player
// in an Agent-select match gets a party label from the right evidence:
// presence for our stack, local parties lookups for the enemy stack, and an
// unknown label for the solo player. It also checks the diagnostic party
// event is recorded.
func TestReadAssignsLivePartiesEndToEnd(t *testing.T) {
	const (
		me     = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		ally1  = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		ally2  = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		enemy1 = "dddddddd-dddd-dddd-dddd-dddddddddddd"
		enemy2 = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee"
		solo   = "ffffffff-ffff-ffff-ffff-ffffffffffff"
		partyA = "11111111-1111-1111-1111-111111111111"
		partyB = "22222222-2222-2222-2222-222222222222"
	)
	names := map[string]string{me: "Me", ally1: "Ally1", ally2: "Ally2", enemy1: "Enemy1", enemy2: "Enemy2", solo: "Solo"}
	presence := func(id, party string) map[string]any {
		priv := map[string]any{"sessionLoopState": "PREGAME", "queueId": "competitive", "partyOwnerMatchCurrentTeam": "Blue"}
		if party != "" {
			priv["partyPresenceData"] = map[string]any{"partyId": party, "partySize": 3, "maxPartySize": 5}
		}
		raw, _ := json.Marshal(priv)
		return map[string]any{"puuid": id, "product": "valorant", "state": "chat", "game_name": names[id], "game_tag": "TAG", "private": string(raw)}
	}
	rosterRow := func(id, team string) map[string]any {
		return map[string]any{
			"Subject": id, "TeamID": team, "CharacterID": "add6443a-41bd-e414-f6ad-e58d267f4e95",
			"PlayerIdentity": map[string]any{"Subject": id, "GameName": names[id], "TagLine": "TAG", "AccountLevel": 50},
		}
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		write := func(v any) {
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(v)
		}
		path := r.URL.Path
		switch {
		case path == "/chat/v1/session":
			write(map[string]any{"puuid": me, "game_name": "Me", "game_tag": "TAG"})
		case path == "/entitlements/v1/token":
			write(map[string]any{"subject": me, "accessToken": "access", "token": "entitle"})
		case path == "/riotclient/region-locale":
			write(map[string]any{"region": "na", "locale": "en_US"})
		case path == "/chat/v4/presences":
			write(map[string]any{"presences": []any{
				presence(me, partyA), presence(ally1, partyA), presence(enemy1, ""), presence(enemy2, ""), presence(solo, ""),
			}})
		case path == "/chat/v4/friends":
			write(map[string]any{"friends": []any{
				map[string]any{"puuid": ally1, "game_name": "Ally1", "game_tag": "TAG"},
				map[string]any{"puuid": ally2, "game_name": "Ally2", "game_tag": "TAG"},
			}})
		case path == "/pregame/v1/players/"+me:
			write(map[string]any{"MatchID": "match-1"})
		case path == "/pregame/v1/matches/match-1":
			write(map[string]any{
				"MatchID": "match-1", "QueueID": "competitive", "MapID": "/Game/Maps/Ascent/Ascent",
				"State":     "CHARACTER_SELECT_ACTIVE",
				"AllyTeam":  map[string]any{"TeamID": "Blue", "Players": []any{rosterRow(me, "Blue"), rosterRow(ally1, "Blue"), rosterRow(ally2, "Blue")}},
				"EnemyTeam": map[string]any{"TeamID": "Red", "Players": []any{rosterRow(enemy1, "Red"), rosterRow(enemy2, "Red"), rosterRow(solo, "Red")}},
			})
		case path == "/parties/v1/players/"+enemy1 || path == "/parties/v1/players/"+enemy2:
			write(map[string]any{"CurrentPartyID": partyB})
		case path == "/parties/v1/players/"+me || path == "/parties/v1/players/"+ally1 || path == "/parties/v1/players/"+ally2:
			write(map[string]any{"CurrentPartyID": partyA})
		case path == "/parties/v1/parties/"+partyA:
			write(map[string]any{"PartyID": partyA, "Members": []any{map[string]any{"Subject": me}, map[string]any{"Subject": ally1}, map[string]any{"Subject": ally2}}})
		case path == "/parties/v1/parties/"+partyB:
			write(map[string]any{"PartyID": partyB, "Members": []any{map[string]any{"Subject": enemy1}, map[string]any{"Subject": enemy2}}})
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	port := srv.Listener.Addr().String()
	if i := strings.LastIndex(port, ":"); i > 0 {
		port = port[i+1:]
	}
	lock := filepath.Join(dir, "Riot Games", "Riot Client", "Config", "lockfile")
	if err := os.MkdirAll(filepath.Dir(lock), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(lock, []byte("Riot Client:12345:"+port+":secret:https"), 0o600); err != nil {
		t.Fatal(err)
	}

	capture := testDiagnosticCapture(t)
	oldLog := diagnosticLog
	diagnosticLog = capture
	t.Cleanup(func() { diagnosticLog = oldLog })

	c := newRiotClient()
	c.recent = nil
	tr := rewriteHost{base: srv.Client().Transport, host: srv.Listener.Addr().String()}
	c.local = &http.Client{Timeout: 8 * time.Second, Transport: tr}
	c.remote = &http.Client{Timeout: 8 * time.Second, Transport: tr}
	c.version = "release-11.00-shipping-1"
	c.versionAt = time.Now()
	c.agents = map[string]agentInfo{"add6443a-41bd-e414-f6ad-e58d267f4e95": {Name: "Jett"}}
	c.gotAgents = time.Now()
	c.knownNames = map[string][2]string{}

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	snap := c.read(ctx)
	if snap.Error != "" {
		t.Fatalf("read() error: %s", snap.Error)
	}
	if snap.Phase != "Agent select" {
		t.Fatalf("phase = %q, want Agent select", snap.Phase)
	}
	byID := map[string]player{}
	for _, p := range snap.Players {
		byID[strings.ToLower(p.PUUID)] = p
	}
	if len(byID) != 6 {
		t.Fatalf("got %d players, want 6: %+v", len(byID), snap.Players)
	}
	mine := byID[me].Party
	if mine == "" || mine == "?" {
		t.Fatalf("self party unresolved: %+v", byID[me])
	}
	if byID[ally1].Party != mine || byID[ally2].Party != mine {
		t.Fatalf("ally stack mismatch: me=%q ally1=%q ally2=%q", mine, byID[ally1].Party, byID[ally2].Party)
	}
	enemyParty := byID[enemy1].Party
	if enemyParty == "" || enemyParty == "?" || enemyParty == mine {
		t.Fatalf("enemy stack unresolved: %+v", byID[enemy1])
	}
	if byID[enemy2].Party != enemyParty {
		t.Fatalf("enemy stack mismatch: enemy1=%q enemy2=%q", enemyParty, byID[enemy2].Party)
	}
	if byID[solo].Party != "?" {
		t.Fatalf("solo player should stay unknown, got %q", byID[solo].Party)
	}
	if len(snap.PartySources) == 0 {
		t.Fatal("PartySources was not populated")
	}
	total := 0
	for _, n := range snap.PartySources {
		total += n
	}
	if total != len(snap.Players) {
		t.Fatalf("PartySources total = %d, want %d (%v)", total, len(snap.Players), snap.PartySources)
	}
	if snap.PartySources["unknown"] != 1 {
		t.Fatalf("expected exactly one unknown party, got %v", snap.PartySources)
	}
	seen := map[string]bool{}
	if snap.PartySources["presence"] == 0 {
		t.Fatalf("presence evidence missing: %v", snap.PartySources)
	}
	if snap.PartySources["local"] == 0 && snap.PartySources["lookup"] == 0 {
		t.Fatalf("local lookup evidence missing: %v", snap.PartySources)
	}
	for source := range snap.PartySources {
		seen[source] = true
	}

	raw, err := os.ReadFile(capture.path)
	if err != nil {
		t.Fatalf("read diagnostics file: %v", err)
	}
	foundParty := false
	for _, line := range strings.Split(string(raw), "\n") {
		var event diagnosticEvent
		if json.Unmarshal([]byte(line), &event) != nil {
			continue
		}
		if event.Category == "party" && strings.Contains(event.Name, "unknown=1") {
			foundParty = true
		}
	}
	if !foundParty {
		t.Fatalf("diagnostic party event missing; log:\n%s", string(raw))
	}
}
