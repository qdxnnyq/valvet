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

func TestLeagueRiotFriendsMapping(t *testing.T) {
	const (
		kai   = "11111111-1111-1111-1111-111111111111"
		rin   = "22222222-2222-2222-2222-222222222222"
		old   = "33333333-3333-3333-3333-333333333333"
		val   = "44444444-4444-4444-4444-444444444444"
		plain = "55555555-5555-5555-5555-555555555555"
	)
	presences := []any{
		riotPresenceRow(kai, "league_of_legends", "chat", map[string]any{"dat": map[string]any{"gameStatus": "inGame", "gameQueueType": "RANKED_SOLO_5x5", "championId": 103}}),
		riotPresenceRow(rin, "league_of_legends", "dnd", map[string]any{"dat": map[string]any{"gameStatus": "championSelect", "gameQueueType": "ARAM"}}),
		riotPresenceRow(plain, "league_of_legends", "chat", map[string]any{"gameStatus": "inQueue", "gameQueueType": "RANKED_FLEX_SR"}),
		riotPresenceRow(val, "valorant", "chat", map[string]any{"gameStatus": "inGame"}),
		riotPresenceRow(old, "league_of_legends", "offline", nil),
	}
	friends := []any{
		map[string]any{"puuid": kai, "game_name": "Kai", "game_tag": "mid"},
		map[string]any{"puuid": rin, "game_name": "Rin", "game_tag": "sup"},
		map[string]any{"puuid": old, "game_name": "OldPal", "game_tag": "x"},
		map[string]any{"puuid": plain, "game_name": "Quinn", "game_tag": "jg"},
	}
	champs := map[int]leagueChampion{103: {ID: 103, Name: "Ahri"}}
	rows := leagueRiotFriends(presences, friends, champs)
	if len(rows) != 5 {
		t.Fatalf("got %d friends, want 5: %+v", len(rows), rows)
	}
	by := map[string]leagueFriend{}
	for _, r := range rows {
		by[r.Puuid] = r
	}
	if f := by[kai]; !f.Online || !f.InGame || f.Game != "ingame" || f.Queue != "Ranked Solo" || f.Champion != "Ahri" || !strings.Contains(f.GameLabel, "Ranked Solo") || f.Name != "Kai" || f.Tag != "mid" {
		t.Fatalf("in-game friend = %+v", f)
	}
	if f := by[rin]; !f.InGame || f.Game != "championselect" || !strings.Contains(f.GameLabel, "In champ select") || f.Queue != "ARAM" {
		t.Fatalf("champ-select friend = %+v", f)
	}
	if f := by[plain]; f.InGame || f.Game != "inqueue" || !strings.Contains(f.GameLabel, "In queue") || f.Queue != "Ranked Flex" {
		t.Fatalf("in-queue friend = %+v", f)
	}
	if f := by[val]; !f.Online || f.GameLabel != "In Valorant" {
		t.Fatalf("valorant friend = %+v", f)
	}
	if f := by[old]; f.Online || f.Name != "OldPal" {
		t.Fatalf("offline friend = %+v", f)
	}
	// Friends in game or champ select sort ahead of queue, online and offline.
	if rows[0].Puuid != kai || rows[len(rows)-1].Puuid != old {
		t.Fatalf("order wrong: first=%s last=%s", rows[0].Name, rows[len(rows)-1].Name)
	}
}

func TestLeagueRiotFriendsNeedsPresence(t *testing.T) {
	// The pure mapping returns an empty list; the network path decides ok.
	if rows := leagueRiotFriends(nil, nil, nil); len(rows) != 0 {
		t.Fatalf("empty presence should map to no friends, got %d", len(rows))
	}
}

// TestLeagueReadRiotOnlyFriends checks the Riot Client alone is enough for
// LOLVET friends: no League client lockfile, only the Riot Client lockfile.
func TestLeagueReadRiotOnlyFriends(t *testing.T) {
	resetLeagueStore(t)
	const kai = "11111111-1111-1111-1111-111111111111"
	const rin = "22222222-2222-2222-2222-222222222222"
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
	mux.HandleFunc("/chat/v4/presences", func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.Header.Get("Authorization"), "Basic ") {
			http.Error(w, "no auth", http.StatusUnauthorized)
			return
		}
		write(w, map[string]any{"presences": []any{
			riotPresenceRow(me, "league_of_legends", "chat", map[string]any{"dat": map[string]any{"gameStatus": "inGame", "gameQueueType": "ARAM"}, "pty": pty(me, kai)}),
			riotPresenceRow(kai, "league_of_legends", "chat", map[string]any{"dat": map[string]any{"gameStatus": "inGame", "gameQueueType": "ARAM"}, "pty": pty(me, kai)}),
			riotPresenceRow(rin, "league_of_legends", "dnd", map[string]any{"dat": map[string]any{"gameStatus": "outOfGame"}, "pty": pty(me, kai, rin)}),
		}})
	})
	mux.HandleFunc("/chat/v4/friends", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"friends": []any{
			map[string]any{"puuid": kai, "game_name": "Kai", "game_tag": "mid"},
			map[string]any{"puuid": rin, "game_name": "Rin", "game_tag": "sup"},
		}})
	})
	srv := httptest.NewTLSServer(mux)
	defer srv.Close()
	port := strings.TrimPrefix(srv.URL, "https://127.0.0.1:")

	oldClient := lolRiotLocal
	lolRiotLocal = srv.Client()
	defer func() { lolRiotLocal = oldClient }()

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

	snap := leagueRead(context.Background())
	if snap.OK {
		t.Fatal("snapshot should not be ok without the League client")
	}
	if !strings.Contains(snap.Error, "not open") {
		t.Fatalf("error = %q", snap.Error)
	}
	if !snap.RiotClient || snap.FriendsFrom != "riot" {
		t.Fatalf("riotClient=%v friendsFrom=%q, want true / riot", snap.RiotClient, snap.FriendsFrom)
	}
	if len(snap.Friends) != 2 || snap.FriendsOnline != 2 {
		t.Fatalf("friends = %+v online=%d", snap.Friends, snap.FriendsOnline)
	}
	if f := snap.Friends[0]; f.Name != "Kai" || !f.InGame || f.Game != "ingame" || f.Queue != "ARAM" {
		t.Fatalf("first friend = %+v", f)
	}
	for _, f := range snap.Friends {
		if f.Puuid == me {
			t.Fatalf("your own presence leaked into the friends list: %+v", f)
		}
	}
	// You and your lobby come from the Riot Client too: Riot ID and state
	// from /chat/v1/session and your presence, people from the party blob.
	if snap.You.Name != "Mira" || snap.You.Tag != "cat" || snap.You.Puuid != me || snap.You.State != "In game" {
		t.Fatalf("you = %+v", snap.You)
	}
	if snap.Lobby == nil || len(snap.Lobby.Members) != 3 {
		t.Fatalf("lobby = %+v", snap.Lobby)
	}
	if m := snap.Lobby.Members[0]; !m.Local || m.Name != "Mira" || m.Tag != "cat" || m.Puuid != me {
		t.Fatalf("lobby self = %+v", m)
	}
	got := map[string]bool{}
	for _, m := range snap.Lobby.Members {
		got[m.Name] = true
	}
	if !got["Kai"] || !got["Rin"] {
		t.Fatalf("lobby members = %+v", snap.Lobby.Members)
	}
}

// TestLeagueRiotLobbyNeedsOthers pins the Lobby strip rule: with nobody else
// in your party the Riot lobby is nil, so the page shows just you.
func TestLeagueRiotLobbyNeedsOthers(t *testing.T) {
	const me = "99999999-9999-9999-9999-999999999999"
	you := leagueYou{Name: "Mira", Tag: "cat", Puuid: me}
	d := leagueRiotData{OK: true, HasSess: true,
		Session: riotChatSessionPayload{PUUID: me, GameName: "Mira", GameTag: "cat"},
		Presences: []any{
			riotPresenceRow(me, "league_of_legends", "chat", map[string]any{"dat": map[string]any{"gameStatus": "lobby"}}),
		}}
	if got := leagueRiotLobby(d, you, nil); got != nil {
		t.Fatalf("solo presence should give no lobby, got %+v", got)
	}
	y := leagueRiotYou(d)
	if y.Name != "Mira" || y.State != "In lobby" {
		t.Fatalf("you = %+v", y)
	}
	if got := leagueRiotState(riotPresenceRow(me, "league_of_legends", "chat", map[string]any{"dat": map[string]any{"gameStatus": "championSelect"}})); got != "In champ select" {
		t.Fatalf("champ select state = %q", got)
	}
	if got := leagueRiotState(riotPresenceRow(me, "league_of_legends", "chat", map[string]any{"dat": map[string]any{"gameStatus": "inQueue"}})); got != "In queue" {
		t.Fatalf("queue state = %q", got)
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
			{"participantId": 1, "championId": 103, "teamId": 100, "stats": map[string]any{"kills": 5, "deaths": 2, "assists": 7, "win": true}},
			{"participantId": 2, "championId": 22, "teamId": 200, "stats": map[string]any{"kills": 1, "deaths": 4, "assists": 2}},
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
	if got := atomic.LoadInt32(&fullCalls); got != 1 {
		t.Fatalf("full game requests = %d, want 1", got)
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
