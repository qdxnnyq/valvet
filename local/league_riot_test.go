package main

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestLeagueInstallDirsFromInstalls(t *testing.T) {
	manifest := `{
	  "associated_client": {
	    "D:/Games/Riot Games/League of Legends/": {"patchline": "live"},
	    "C:/Riot Games/League of Legends/": {"patchline": "live"},
	    "C:/Riot Games/VALORANT/live/": {"patchline": "live"}
	  },
	  "rc_live": ["C:/Riot Games/Riot Client/"],
	  "rc_default": "C:/Riot Games/League of Legends/"
	}`
	dirs := leagueInstallDirsFromInstalls([]byte(manifest))
	joined := strings.Join(dirs, "|")
	if !strings.Contains(joined, "League of Legends") || strings.Contains(strings.ToLower(joined), "valorant") {
		t.Fatalf("dirs = %v, want League folders only", dirs)
	}
	// Both the associated_client key and the direct path value are found, once each.
	if len(dirs) != 2 {
		t.Fatalf("dirs = %v, want 2 League folders", dirs)
	}
	if dirs = leagueInstallDirsFromInstalls([]byte("not json")); len(dirs) != 0 {
		t.Fatalf("broken manifest should give no dirs, got %v", dirs)
	}
}

func riotPresenceRow(puuid, product, state string, priv map[string]any) map[string]any {
	row := map[string]any{"puuid": puuid, "product": product, "state": state}
	if priv != nil {
		b, _ := json.Marshal(priv)
		row["private"] = base64.StdEncoding.EncodeToString(b)
	}
	return row
}

// TestLeagueWatchFriendsFrom checks the Watch list rows built from Valvet's
// friend output when the League client is not open.
func TestLeagueWatchFriendsFrom(t *testing.T) {
	rows := leagueWatchFriendsFrom([]friend{
		{Name: "Mira", Tag: "cat", PUUID: "me", State: "In game", You: true},
		{Name: "Kai", Tag: "mid", PUUID: "kai", State: "In game", Mode: "ARAM", Product: "league"},
		{Name: "Rin", Tag: "sup", PUUID: "rin", State: "In champ select", Product: "league"},
		{Name: "Sol", Tag: "top", PUUID: "sol", State: "In queue", Mode: "Ranked Solo", Product: "league"},
		{Name: "OldPal", Tag: "x", PUUID: "old", State: "Offline", Product: "riot"},
	})
	if len(rows) != 4 {
		t.Fatalf("got %d rows, want 4 (self skipped): %+v", len(rows), rows)
	}
	by := map[string]leagueFriend{}
	for _, r := range rows {
		by[r.Puuid] = r
	}
	if k := by["kai"]; !k.Online || !k.InGame || k.Game != "ingame" || k.Queue != "ARAM" || k.GameLabel != "In game" {
		t.Fatalf("in-game row = %+v", k)
	}
	if r := by["rin"]; !r.InGame || r.Game != "championselect" {
		t.Fatalf("champ select row = %+v", r)
	}
	if r := by["sol"]; !r.Online || r.InGame || r.Game != "inqueue" {
		t.Fatalf("queue row = %+v", r)
	}
	if o := by["old"]; o.Online || o.InGame {
		t.Fatalf("offline row = %+v", o)
	}
}

func TestLeagueLobbyPartyDoesNotIncludeOnlineRoster(t *testing.T) {
	const self = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
	const kai = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
	const rin = "cccccccc-cccc-cccc-cccc-cccccccccccc"
	row := riotPresenceRow(self, "league_of_legends", "chat", map[string]any{
		"gameStatus": "inGame", "partySize": 3,
		"pty": map[string]any{"summoners": []any{
			map[string]any{"puuid": self}, map[string]any{"puuid": kai}, map[string]any{"puuid": rin},
		}},
	})
	me, _ := friendFromPresence(row, self, nil)
	party := []friend{me,
		{Name: "Kai", PUUID: kai, State: "In lobby", Product: "league"},
		{Name: "Rin", PUUID: rin, State: "In lobby", Product: "league"},
	}
	for i := 0; i < 20; i++ {
		tail := strconv.FormatInt(int64(i), 16)
		party = append(party, friend{Name: "Online friend", PUUID: "dddddddd-dddd-dddd-dddd-" + strings.Repeat("0", 12-len(tail)) + tail, State: "Online", Product: "league"})
	}
	got := leagueLobbyParty(party)
	if len(got) != 3 {
		t.Fatalf("League lobby contains %d cards, want only the 3 actual party members", len(got))
	}
	for _, person := range got {
		if person.PUUID != self && person.PUUID != kai && person.PUUID != rin {
			t.Fatalf("non-party friend leaked into League lobby: %+v", person)
		}
	}

	me.partyMembers = nil
	if got := leagueLobbyParty(append([]friend{me}, party[1:]...)); len(got) != 1 || !got[0].You {
		t.Fatalf("unverified party membership should keep only self, got %+v", got)
	}
}

// resetLeagueRiot forgets the cached Riot lobby read between tests.
func resetLeagueRiot(t *testing.T) {
	t.Helper()
	leagueRiot.mu.Lock()
	leagueRiot.party, leagueRiot.friends, leagueRiot.at, leagueRiot.ok = nil, nil, time.Time{}, false
	leagueRiot.mu.Unlock()
}

// TestLeagueReadRiotOnlyFriends checks LOLVET friends come from Valvet's own
// Riot Client lobby reader: no League client lockfile, only the Riot Client.
func TestLeagueReadRiotOnlyFriends(t *testing.T) {
	resetLeagueStore(t)
	resetLeagueRiot(t)
	const kai = "11111111-1111-1111-1111-111111111111"
	const rin = "22222222-2222-2222-2222-222222222222"
	const sol = "44444444-4444-4444-4444-444444444444"
	const me = "99999999-9999-9999-9999-999999999999"
	const party = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
	pty := func(ids ...string) string {
		list := make([]map[string]any, 0, len(ids))
		for _, id := range ids {
			list = append(list, map[string]any{"puuid": id})
		}
		b, _ := json.Marshal(map[string]any{"partyId": party, "summoners": list})
		return string(b)
	}
	mux := http.NewServeMux()
	write := func(w http.ResponseWriter, v any) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(v)
	}
	mux.HandleFunc("/chat/v1/session", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"puuid": me, "game_name": "Mira", "game_tag": "cat"})
	})
	mux.HandleFunc("/entitlements/v1/token", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"subject": me, "accessToken": "access", "token": "entitlement"})
	})
	mux.HandleFunc("/riotclient/region-locale", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"region": "EU"})
	})
	mux.HandleFunc("/parties/v1/players/", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"CurrentPartyID": party})
	})
	mux.HandleFunc("/parties/v1/parties/", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"PartySize": 2, "MaxPartySize": 5, "Members": []any{
			map[string]any{"Subject": me, "GameName": "Mira", "TagLine": "cat", "IsOwner": true},
			map[string]any{"Subject": kai, "GameName": "Kai", "TagLine": "mid"},
		}})
	})
	mux.HandleFunc("/chat/v4/presences", func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.Header.Get("Authorization"), "Basic ") {
			http.Error(w, "no auth", http.StatusUnauthorized)
			return
		}
		write(w, map[string]any{"presences": []any{
			riotPresenceRow(me, "league_of_legends", "chat", map[string]any{"dat": map[string]any{"gameStatus": "inGame", "gameQueueType": "ARAM"}, "pty": pty(me, kai)}),
			riotPresenceRow(kai, "league_of_legends", "chat", map[string]any{"dat": map[string]any{"gameStatus": "inGame", "gameQueueType": "ARAM"}, "pty": pty(me, kai)}),
			riotPresenceRow(rin, "league_of_legends", "dnd", map[string]any{"dat": map[string]any{"gameStatus": "outOfGame"}}),
			riotPresenceRow(sol, "league_of_legends", "chat", map[string]any{"dat": map[string]any{"gameStatus": "outOfGame"}}),
		}})
	})
	mux.HandleFunc("/chat/v4/friends", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"friends": []any{
			map[string]any{"puuid": kai, "game_name": "Kai", "game_tag": "mid"},
			map[string]any{"puuid": rin, "game_name": "Rin", "game_tag": "sup"},
			map[string]any{"puuid": sol, "game_name": "Sol", "game_tag": "top"},
		}})
	})
	srv := httptest.NewTLSServer(mux)
	defer srv.Close()
	port := strings.TrimPrefix(srv.URL, "https://127.0.0.1:")

	target := strings.TrimPrefix(srv.URL, "https://")
	remote := &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
		clone := req.Clone(req.Context())
		clone.URL.Scheme, clone.URL.Host = "https", target
		return srv.Client().Transport.RoundTrip(clone)
	})}
	oldClient := leagueRiot.client
	leagueRiot.client = &riotClient{local: srv.Client(), remote: remote, rankIcons: map[int]string{}, version: "test-ver", versionAt: time.Now()}
	leagueRiot.once.Do(func() {})
	defer func() { leagueRiot.client = oldClient }()

	base := t.TempDir()
	cfg := filepath.Join(base, "Riot Games", "Riot Client", "Config")
	if err := os.MkdirAll(cfg, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(cfg, "lockfile"), []byte("Riot Client:7777:"+port+":riot-pw:https"), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("LOCALAPPDATA", base)
	t.Setenv("VALVET_LEAGUE_LOCKFILE", filepath.Join(base, "no-league-client", "lockfile"))
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(base, "league-matches.json"))

	// A cancelled caller context (like an exhausted request budget) must not
	// starve the Riot presence read: it runs on its own deadline.
	dead, cancelDead := context.WithCancel(context.Background())
	cancelDead()
	presParty, presFriends, _, presFresh, presOpen := leagueRiotLobbyRead(dead)
	if !presOpen || !presFresh {
		t.Fatalf("cancelled caller context starved Riot read: open=%v fresh=%v", presOpen, presFresh)
	}
	sawKai := false
	for _, f := range append(append([]friend(nil), presParty...), presFriends...) {
		if f.Name == "Kai" {
			sawKai = true
			if f.State != "In lobby" || f.Mode != "ARAM" {
				t.Fatalf("Kai from Riot presence = %+v", f)
			}
		}
	}
	if !sawKai {
		t.Fatalf("Kai missing from Riot party/friends: party=%+v friends=%+v", presParty, presFriends)
	}
	resetLeagueRiot(t)

	snap := leagueRead(context.Background())
	if snap.OK {
		t.Fatal("snapshot should not be ok without the League client")
	}
	if !strings.Contains(snap.Error, "not open") {
		t.Fatalf("error = %q", snap.Error)
	}
	if !snap.RiotClient || !snap.PresenceFresh || snap.PresenceAt == "" {
		t.Fatalf("riotClient=%v fresh=%v at=%q, want true / true / stamp", snap.RiotClient, snap.PresenceFresh, snap.PresenceAt)
	}
	// Valvet's lobby: you and your party mates sit in Party, the rest in Friends.
	if len(snap.Party) != 2 {
		t.Fatalf("party = %+v, want you and Kai", snap.Party)
	}
	if snap.Party[0].PUUID != me || !snap.Party[0].You || snap.Party[0].State != "In lobby" || snap.Party[0].Name != "Mira" || snap.Party[0].PartySize != 2 {
		t.Fatalf("party self = %+v", snap.Party[0])
	}
	if snap.Party[1].PUUID != kai || snap.Party[1].State != "In lobby" || snap.Party[1].Mode != "ARAM" || snap.Party[1].Name != "Kai" || snap.Party[1].Tag != "mid" {
		t.Fatalf("party mate = %+v", snap.Party[1])
	}
	if len(snap.Friends) != 2 || snap.FriendsOnline != 2 {
		t.Fatalf("friends = %+v online=%d", snap.Friends, snap.FriendsOnline)
	}
	for _, f := range snap.Friends {
		if f.PUUID == me || f.PUUID == kai {
			t.Fatalf("party presence leaked into the friends list: %+v", f)
		}
	}
	// You come from Valvet's self row: Riot ID, puuid and state.
	if snap.You.Name != "Mira" || snap.You.Tag != "cat" || snap.You.Puuid != me || snap.You.State != "In lobby" {
		t.Fatalf("you = %+v", snap.You)
	}
	// Watch still tracks friends on the Riot-only path.
	if len(snap.Watch) == 0 {
		t.Fatal("watch list should be ticked from the Riot friend rows")
	}
	// Riot stops answering: cached friend presence remains available but stale
	// party membership is no longer presented as a current lobby.
	srv.Close()
	again := leagueRead(context.Background())
	if again.PresenceFresh {
		t.Fatalf("cached read should not be fresh: %+v", again.PresenceFresh)
	}
	if len(again.Party) != 1 || !again.Party[0].You || again.Party[0].PartySize != 0 || len(again.Party[0].partyMembers) != 0 || len(again.Friends) != 2 || again.PresenceAt == "" {
		t.Fatalf("cached read lost its lobby: party=%d friends=%d at=%q", len(again.Party), len(again.Friends), again.PresenceAt)
	}
}

// TestLeagueFetchHistoryPages checks match history is read page by page from
// the League client (so games played before LOLVET ran are picked up) and
// that a second sync stops once the newest page is already saved.
func TestLeagueFetchHistoryPages(t *testing.T) {
	resetLeagueStore(t)
	now := int64(1797600000000)
	game := func(id int64, off int64, full bool) map[string]any {
		g := map[string]any{"gameId": id, "gameCreation": now - off, "gameDuration": 1200, "gameMode": "CLASSIC", "queueId": 420}
		if !full {
			return g
		}
		g["teams"] = []map[string]any{{"teamId": 100, "win": "Win"}, {"teamId": 200, "win": "Fail"}}
		g["participants"] = []map[string]any{
			{"participantId": 1, "championId": 103, "teamId": 100, "stats": map[string]any{"kills": 5, "deaths": 2, "assists": 7, "win": true, "totalDamageDealtToChampions": 21400, "goldEarned": 11200, "totalMinionsKilled": 150, "neutralMinionsKilled": 12, "visionScore": 21, "champLevel": 14}},
			{"participantId": 2, "championId": 22, "teamId": 200, "stats": map[string]any{"kills": 1, "deaths": 4, "assists": 2, "totalDamageDealtToChampions": 8200, "goldEarned": 7400, "totalMinionsKilled": 95, "visionScore": 9, "champLevel": 11}},
		}
		g["participantIdentities"] = []map[string]any{
			{"participantId": 1, "player": map[string]any{"accountId": "acc-me", "gameName": "Mira", "tagLine": "cat"}},
			{"participantId": 2, "player": map[string]any{"accountId": "acc-foe", "gameName": "Foe", "tagLine": "x"}},
		}
		return g
	}
	var pageCalls int32
	var fullCalls int32
	mux := http.NewServeMux()
	write := func(w http.ResponseWriter, v any) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(v)
	}
	mux.HandleFunc("/lol-gameflow/v1/session", func(w http.ResponseWriter, r *http.Request) { write(w, map[string]any{"phase": "None"}) })
	mux.HandleFunc("/lol-summoner/v1/current-summoner", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"gameName": "Mira", "tagLine": "cat", "accountId": "acc-me", "puuid": "me-puuid"})
	})
	mux.HandleFunc("/lol-match-history/v1/products/lol/current-summoner/matches", func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&pageCalls, 1)
		beg := r.URL.Query().Get("begIndex")
		var list []map[string]any
		switch beg {
		case "0":
			// Newest page: 20 summaries, one of them without participants so
			// the full record has to be fetched by id.
			for i := 0; i < 20; i++ {
				id := int64(1000 + 20 - i)
				list = append(list, game(id, int64(i)*600000, id != 1004))
			}
		case "20":
			for i := 0; i < 4; i++ {
				list = append(list, game(int64(900-i), 36000000+int64(i)*600000, true))
			}
		}
		// List rows are summaries: players and KDA only, no scoreboard stats.
		for _, g := range list {
			if parts, ok := g["participants"].([]map[string]any); ok {
				for _, p := range parts {
					p["stats"] = map[string]any{"kills": p["stats"].(map[string]any)["kills"], "deaths": p["stats"].(map[string]any)["deaths"], "assists": p["stats"].(map[string]any)["assists"], "win": p["stats"].(map[string]any)["win"]}
				}
			}
		}
		write(w, map[string]any{"games": map[string]any{"gameCount": len(list), "games": list}})
	})
	mux.HandleFunc("/lol-match-history/v1/games/", func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&fullCalls, 1)
		id, _ := strconv.ParseInt(strings.TrimPrefix(r.URL.Path, "/lol-match-history/v1/games/"), 10, 64)
		write(w, game(id, 4*600000, true))
	})
	srv := httptest.NewTLSServer(mux)
	defer srv.Close()
	port := strings.TrimPrefix(srv.URL, "https://127.0.0.1:")
	dir := t.TempDir()
	lock := filepath.Join(dir, "lockfile")
	if err := os.WriteFile(lock, []byte("LeagueClient:4242:"+port+":pw-123:https"), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("VALVET_LEAGUE_LOCKFILE", lock)
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))
	t.Setenv("LOCALAPPDATA", dir) // no Riot Client here either

	snap := leagueRead(context.Background())
	if !snap.OK {
		t.Fatalf("snapshot not ok: %q", snap.Error)
	}
	// 24 games in the client's history: 20 on page one, 4 on page two, all
	// saved even though LOLVET never watched them being played.
	if len(snap.History) != 24 {
		t.Fatalf("history = %d games, want 24", len(snap.History))
	}
	if snap.History[0].ID != 1020 || snap.History[len(snap.History)-1].ID != 897 {
		t.Fatalf("history order: first=%d last=%d", snap.History[0].ID, snap.History[len(snap.History)-1].ID)
	}
	foundFull := false
	for _, m := range snap.History {
		if m.ID == 1004 {
			foundFull = m.ChampID == 103 && m.Win && m.Kills == 5
		}
	}
	if !foundFull {
		t.Fatal("game 1004 should be filled in from its full record")
	}
	// The list only carries summaries, so the full records for the unscored
	// games are fetched up to the per-sync cap, the missing one first.
	if got := atomic.LoadInt32(&fullCalls); got != 12 {
		t.Fatalf("full game requests = %d, want 12", got)
	}
	foundStats := false
	for _, m := range snap.History {
		if m.ID == 1004 {
			foundStats = m.Damage == 21400 && len(m.Players) == 2 && m.Players[0].Damage == 21400 && m.Players[0].CS == 162 && m.Players[0].Vision == 21 && m.Players[1].Gold == 7400
		}
	}
	if !foundStats {
		t.Fatalf("game 1004 should carry the full scoreboard stats, got %+v", snap.History[0])
	}
	if got := atomic.LoadInt32(&pageCalls); got != 2 {
		t.Fatalf("page requests = %d, want 2", got)
	}

	// Let the throttle pass and sync again: the newest page is already saved,
	// so only that one page is requested.
	lolStore.mu.Lock()
	lolStore.histAt = timeZero
	lolStore.mu.Unlock()
	atomic.StoreInt32(&pageCalls, 0)
	again := leagueRead(context.Background())
	if len(again.History) != 24 {
		t.Fatalf("second sync history = %d, want 24", len(again.History))
	}
	if got := atomic.LoadInt32(&pageCalls); got != 1 {
		t.Fatalf("second sync page requests = %d, want 1 (stop at saved page)", got)
	}
}
