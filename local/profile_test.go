package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type profileNameGate struct {
	live  bool
	calls int
}

// serveProfileNames fakes the Riot endpoints profile() talks to. The name
// service answers only when live is set; match history is empty.
func serveProfileNames(t *testing.T, id, name, tag string, gate *profileNameGate) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case strings.HasSuffix(r.URL.Path, "/name-service/v2/players"):
			gate.calls++
			if !gate.live {
				w.WriteHeader(http.StatusNotFound)
				_, _ = w.Write([]byte(`{}`))
				return
			}
			_, _ = w.Write([]byte(`[{"Subject":"` + id + `","GameName":"` + name + `","TagLine":"` + tag + `"}]`))
		case strings.Contains(r.URL.Path, "/match-history/v1/history/"):
			_, _ = w.Write([]byte(`{"History":[]}`))
		default:
			_, _ = w.Write([]byte(`{}`))
		}
	}))
}

func TestProfilePrefersLiveNameOverCachedMatchRow(t *testing.T) {
	const id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
	gate := &profileNameGate{live: true}
	srv := serveProfileNames(t, id, "Pyhä Paskannus", "lehmä", gate)
	defer srv.Close()

	c := &riotClient{remote: srv.Client()}
	c.remote.Transport = rewriteHost{base: c.remote.Transport, host: srv.Listener.Addr().String()}
	c.session = riotSession{shard: "eu", access: "access", entitlement: "entitlement", version: "1"}
	// The locally cached match still carries the name from when it was played.
	c.recent = []recentMatch{{
		Map: "Ascent", Mode: "Competitive",
		Players: []player{{PUUID: id, Name: "ankerias", Tag: "1111", Agent: "Jett", AgentIcon: "/api/art?u=jett", You: true}},
	}}

	view := c.profile(context.Background(), id)
	if view.Name != "Pyhä Paskannus" || view.Tag != "lehmä" {
		t.Fatalf("profile name = %q#%q, want the live name Pyhä Paskannus#lehmä", view.Name, view.Tag)
	}
	if view.Agent != "Jett" || view.AgentIcon == "" {
		t.Fatalf("profile agent = %q / %q, want the last-played agent kept", view.Agent, view.AgentIcon)
	}
	if gate.calls == 0 {
		t.Fatal("name service was never asked when a cached name existed")
	}
	if pair := c.knownNames[strings.ToLower(id)]; pair[0] != "Pyhä Paskannus" || pair[1] != "lehmä" {
		t.Fatalf("known names = %v, want the live name remembered", pair)
	}
}

func TestProfileFallsBackToCachedNameWhenNameServiceFails(t *testing.T) {
	const id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
	gate := &profileNameGate{live: false}
	srv := serveProfileNames(t, id, "", "", gate)
	defer srv.Close()

	c := &riotClient{remote: srv.Client()}
	c.remote.Transport = rewriteHost{base: c.remote.Transport, host: srv.Listener.Addr().String()}
	c.session = riotSession{shard: "eu", access: "access", entitlement: "entitlement", version: "1"}
	c.recent = []recentMatch{{
		Map: "Bind", Mode: "Competitive",
		Players: []player{{PUUID: id, Name: "Cached", Tag: "0000", Agent: "Reyna", You: true}},
	}}

	view := c.profile(context.Background(), id)
	if view.Name != "Cached" || view.Tag != "0000" {
		t.Fatalf("profile name = %q#%q, want the cached fallback", view.Name, view.Tag)
	}
}

// Another player's match details only carry subject ids, so profile() has to
// ask the name service for the roster to keep the scoreboard readable.
func TestProfileFillsRosterNamesInViewedPlayersMatches(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	const (
		viewed = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		mate1  = "dddddddd-dddd-dddd-dddd-dddddddddddd"
		mate2  = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee"
		mate3  = "ffffffff-ffff-ffff-ffff-ffffffffffff"
		mid    = "10000000-0000-0000-0000-000000000009"
	)
	names := map[string][2]string{
		viewed: {"Celestia", "2275"},
		mate1:  {"pissprinceoωo", "oωo"},
		mate2:  {"Sova Main", "1234"},
		mate3:  {"Raze Enjoyer", "trash"},
	}
	detailRaw, _ := json.Marshal(map[string]any{
		"matchInfo": map[string]any{
			"matchId": mid, "mapId": "/Game/Maps/Ascent/Ascent", "queueID": "competitive",
			"gameStartMillis": int64(1700000000000), "gameLengthMillis": 1800000,
		},
		"players": []any{
			map[string]any{"subject": viewed, "teamId": "Blue", "characterId": "char-jett"},
			map[string]any{"subject": mate1, "teamId": "Blue", "characterId": "char-sova"},
			map[string]any{"subject": mate2, "teamId": "Red", "characterId": "char-omen"},
			map[string]any{"subject": mate3, "teamId": "Red", "characterId": "char-raze"},
		},
		"teams": []any{
			map[string]any{"teamId": "Blue", "won": true, "roundsWon": 13},
			map[string]any{"teamId": "Red", "won": false, "roundsWon": 7},
		},
	})
	rosterCalls, rosterLookups := 0, 0
	c := &riotClient{remote: &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
		path := req.URL.Path
		switch {
		case strings.HasSuffix(path, "/name-service/v2/players"):
			var ids []string
			_ = json.NewDecoder(req.Body).Decode(&ids)
			if len(ids) > 1 {
				rosterCalls++
				rosterLookups += len(ids)
			}
			rows := []map[string]any{}
			for _, id := range ids {
				if pair, ok := names[strings.ToLower(id)]; ok {
					rows = append(rows, map[string]any{"Subject": id, "GameName": pair[0], "TagLine": pair[1]})
				}
			}
			raw, _ := json.Marshal(rows)
			return jsonHTTP(req, string(raw)), nil
		case strings.HasPrefix(path, "/match-history/v1/history/"):
			return jsonHTTP(req, historyResponse(mid)), nil
		case strings.HasPrefix(path, "/match-details/v1/matches/"):
			return jsonHTTP(req, string(detailRaw)), nil
		}
		return jsonHTTP(req, `{}`), nil
	})}}
	sess := riotSession{region: "eu", shard: "eu", access: "access", entitlement: "entitlement", version: "1"}
	c.session = sess

	view := c.profile(context.Background(), viewed)
	if len(view.Matches) != 1 {
		t.Fatalf("profile matches = %d, want 1", len(view.Matches))
	}
	got := map[string]string{}
	for _, p := range view.Matches[0].Players {
		got[strings.ToLower(p.PUUID)] = p.Name + "#" + p.Tag
	}
	want := map[string]string{
		viewed: "Celestia#2275",
		mate1:  "pissprinceoωo#oωo",
		mate2:  "Sova Main#1234",
		mate3:  "Raze Enjoyer#trash",
	}
	for id, label := range want {
		if got[id] != label {
			t.Errorf("roster name for %s = %q, want %q", id[:8], got[id], label)
		}
	}
	// The viewed player was already remembered by the card's own lookup, so
	// the roster request only carries the three teammates and opponents.
	if rosterCalls != 1 || rosterLookups != 3 {
		t.Errorf("roster name lookups = %d calls / %d ids, want 1 call for the 3 uncached players", rosterCalls, rosterLookups)
	}
	for _, p := range view.Matches[0].Players {
		if p.Name == "Player" || p.Name == "" {
			t.Errorf("player %s was left unnamed", p.PUUID[:8])
		}
	}

	// A second open is served from the remembered names: no extra lookups.
	if again := c.profile(context.Background(), viewed); len(again.Matches) != 1 || again.Matches[0].Players[0].Name == "" {
		t.Fatalf("second open lost the roster names: %+v", again.Matches)
	}
	if rosterCalls != 1 {
		t.Errorf("second open asked the name service again (%d roster calls), want the cached names reused", rosterCalls)
	}
}
