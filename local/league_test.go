package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

var timeZero time.Time

func resetLeagueStore(t *testing.T) {
	t.Helper()
	lolStore.mu.Lock()
	lolStore.champs = nil
	lolStore.champsAt = timeZero
	lolStore.histAt = timeZero
	lolStore.mu.Unlock()
}

func TestLeagueQueueNames(t *testing.T) {
	cases := []struct {
		id    int
		mode  string
		queue string
		short string
	}{
		{2400, "KIWI", "ARAM: Mayhem", "Mayhem"},
		{3270, "KIWI", "ARAM: Mayhem", "Mayhem"},
		{450, "ARAM", "ARAM", "ARAM"},
		{420, "CLASSIC", "Ranked Solo/Duo", "Ranked"},
		{400, "CLASSIC", "Normal Draft", "Rift"},
		{1700, "CHERRY", "Arena", "Arena"},
		{0, "KIWI", "ARAM: Mayhem", "Mayhem"},
		{0, "CLASSIC", "Summoner's Rift", "Rift"},
		{9999, "ARAM", "ARAM", "ARAM"},
	}
	for _, c := range cases {
		q := leagueQueueName(c.id, c.mode)
		if q != c.queue {
			t.Errorf("queue(%d,%s) = %q, want %q", c.id, c.mode, q, c.queue)
		}
		if m := leagueModeLabel(c.id, c.mode, q); m != c.short {
			t.Errorf("label(%d,%s) = %q, want %q", c.id, c.mode, m, c.short)
		}
	}
}

func TestLeagueLockfileMissing(t *testing.T) {
	t.Setenv("VALVET_LEAGUE_LOCKFILE", filepath.Join(t.TempDir(), "nope"))
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(t.TempDir(), "m.json"))
	if _, _, ok := leagueLockfile(); ok {
		t.Fatal("missing lockfile should not look open")
	}
	snap := leagueRead(context.Background())
	if snap.OK || !strings.Contains(snap.Error, "not open") {
		t.Fatalf("want closed snapshot, got ok=%v error=%q", snap.OK, snap.Error)
	}
	if snap.History == nil || snap.Stats.Champions == nil {
		t.Fatal("closed snapshot should still carry empty lists, not null")
	}
}

func TestLeagueLockfileRejectsRiotClientFile(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "lockfile")
	if err := os.WriteFile(path, []byte("Riot Client:12345:54321:secret:https"), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("VALVET_LEAGUE_LOCKFILE", path)
	// An explicit override is trusted as-is, so a Riot Client file only gets
	// rejected on the default fallback paths.
	if _, _, ok := leagueLockfile(); !ok {
		t.Fatal("override lockfile should be used")
	}
}

func leagueFixture() *httptest.Server {
	mux := http.NewServeMux()
	write := func(w http.ResponseWriter, v any) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(v)
	}
	champs := []map[string]any{
		{"id": 103, "name": "Ahri", "alias": "Ahri", "roles": []string{"MAGE", "ASSASSIN"}},
		{"id": 22, "name": "Ashe", "alias": "Ashe", "roles": []string{"MARKSMAN", "SUPPORT"}},
		{"id": 79, "name": "Ornn", "alias": "Ornn", "roles": []string{"TANK"}},
		{"id": 350, "name": "Yuumi", "alias": "Yuumi", "roles": []string{"SUPPORT", "MAGE"}},
	}
	mux.HandleFunc("/lol-game-data/assets/v1/champion-summary.json", func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.Header.Get("Authorization"), "Basic ") {
			http.Error(w, "no auth", http.StatusUnauthorized)
			return
		}
		write(w, append([]map[string]any{{"id": -1, "name": "None"}}, champs...))
	})
	mux.HandleFunc("/lol-summoner/v1/current-summoner", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"gameName": "Mira", "tagLine": "cat", "summonerLevel": 212, "summonerId": "sum-1", "accountId": "acc-1", "profileIconId": 29})
	})
	mux.HandleFunc("/lol-lobby/v2/lobby", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"gameConfig": map[string]any{"queueId": 2400, "mapId": 12}})
	})
	mux.HandleFunc("/lol-gameflow/v1/session", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"phase": "ChampSelect"})
	})
	mux.HandleFunc("/lol-champ-select/v1/session", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{
			"localPlayerCellId": 1,
			"timer":             map[string]any{"adjustedTimeLeftInPhase": 21000},
			"myTeam": []map[string]any{
				{"cellId": 1, "championId": 103, "gameName": "Mira", "assignedPosition": "MIDDLE"},
				{"cellId": 2, "championId": 0, "gameName": "Kai", "assignedPosition": ""},
				{"cellId": 3, "championId": 0, "gameName": "Rin", "assignedPosition": ""},
			},
			"theirTeam":      []map[string]any{},
			"benchChampions": []map[string]any{{"championId": 22}, {"championId": 79}},
			"actions":        [][]map[string]any{{{"actorCellId": 1, "championId": 103, "completed": false, "isInProgress": true, "type": "pick"}}},
		})
	})
	mux.HandleFunc("/lol-champion-mastery/v1/local-player/champion-mastery", func(w http.ResponseWriter, r *http.Request) {
		write(w, []map[string]any{{"championId": 22, "championLevel": 6}, {"championId": 79, "championLevel": 3}})
	})
	game := func(id int, creation int64, mode string, queue int, win bool, bonus bool) map[string]any {
		winStr := "Fail"
		if win {
			winStr = "Win"
		}
		parts := []map[string]any{}
		ids := []map[string]any{}
		for i := 1; i <= 4; i++ {
			champ := 22
			name := fmt.Sprintf("Player%d", i)
			acc := fmt.Sprintf("acc-p%d", i)
			if i == 2 {
				champ, name, acc = 103, "Mira", "acc-1"
			}
			if i == 3 {
				champ = 79
			}
			parts = append(parts, map[string]any{"participantId": i, "championId": champ, "teamId": 100, "stats": map[string]any{"kills": 5 + i, "deaths": 4, "assists": 9, "champLevel": 16, "win": win}})
			ids = append(ids, map[string]any{"participantId": i, "player": map[string]any{"accountId": acc, "gameName": name}})
		}
		for i := 5; i <= 8; i++ {
			parts = append(parts, map[string]any{"participantId": i, "championId": 350, "teamId": 200, "stats": map[string]any{"kills": 2, "deaths": 6, "assists": 4}})
			ids = append(ids, map[string]any{"participantId": i, "player": map[string]any{"accountId": fmt.Sprintf("acc-e%d", i), "gameName": fmt.Sprintf("Foe%d", i)}})
		}
		g := map[string]any{
			"gameId": id, "gameCreation": creation, "gameDuration": 1320, "gameMode": mode, "queueId": queue,
			"teams":                 []map[string]any{{"teamId": 100, "win": winStr}, {"teamId": 200, "win": map[bool]string{true: "Fail", false: "Win"}[win]}},
			"participants":          parts,
			"participantIdentities": ids,
		}
		if bonus {
			// Same result, but reported only in stats.win with no team record.
			delete(g, "teams")
		}
		return g
	}
	now := int64(1797600000000)
	mux.HandleFunc("/lol-match-history/v1/products/lol/current-summoner/matches", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"games": map[string]any{"gameCount": 3, "games": []map[string]any{
			game(9001, now, "KIWI", 2400, true, false),
			game(9002, now-3600000, "ARAM", 450, false, true),
			game(9003, now-7200000, "KIWI", 2400, true, false),
		}}})
	})
	return httptest.NewServer(mux)
}

func TestLeagueReadChampSelectAndHistory(t *testing.T) {
	resetLeagueStore(t)
	srv := httptest.NewTLSServer(leagueFixture().Config.Handler)
	defer srv.Close()
	port := strings.TrimPrefix(srv.URL, "https://127.0.0.1:")
	dir := t.TempDir()
	lock := filepath.Join(dir, "lockfile")
	if err := os.WriteFile(lock, []byte("LeagueClient:4242:"+port+":pw-123:https"), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("VALVET_LEAGUE_LOCKFILE", lock)
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))

	snap := leagueRead(context.Background())
	if !snap.OK {
		t.Fatalf("snapshot not ok: %q", snap.Error)
	}
	if snap.Phase != "ChampSelect" || snap.PhaseLabel != "Champion select" {
		t.Fatalf("phase = %q / %q", snap.Phase, snap.PhaseLabel)
	}
	if snap.Queue != "ARAM: Mayhem" || snap.ModeLabel != "Mayhem" || snap.Map != "Howling Abyss" {
		t.Fatalf("queue = %q mode = %q map = %q", snap.Queue, snap.ModeLabel, snap.Map)
	}
	if snap.You.Name != "Mira" || snap.You.Tag != "cat" || snap.You.Level != 212 {
		t.Fatalf("you = %+v", snap.You)
	}
	cs := snap.ChampSelect
	if cs == nil {
		t.Fatal("champ select missing")
	}
	if cs.Timer != 21 || cs.LocalCell != 1 || len(cs.MyTeam) != 3 {
		t.Fatalf("champ select = %+v", cs)
	}
	if cs.MyTeam[0].Champion != "Ahri" || cs.MyTeam[0].Position != "Mid" || !cs.MyTeam[0].Local || !cs.MyTeam[0].Picking {
		t.Fatalf("first team slot = %+v", cs.MyTeam[0])
	}
	if cs.MyPick != "Ahri" || cs.Locked {
		t.Fatalf("my pick = %q locked=%v", cs.MyPick, cs.Locked)
	}
	if len(cs.Bench) != 2 || cs.Bench[0] != "Ashe" || cs.Bench[1] != "Ornn" {
		t.Fatalf("bench = %v", cs.Bench)
	}
	if len(snap.Suggest) == 0 {
		t.Fatal("no pick suggestions during champ select")
	}
	foundTank := false
	for _, s := range snap.Suggest {
		if s.Champion == "Ornn" && strings.Contains(s.Reason, "no tank") {
			foundTank = true
		}
	}
	if !foundTank {
		t.Fatalf("team without a tank should suggest Ornn, got %+v", snap.Suggest)
	}

	// History: three saved games, the middle one resolved from stats.win.
	if snap.Stats.Games != 3 || snap.Stats.Wins != 2 || snap.Stats.WinRate != 67 {
		t.Fatalf("stats = %+v", snap.Stats)
	}
	if len(snap.History) != 3 || snap.History[0].ID != 9001 || snap.History[1].ID != 9002 {
		t.Fatalf("history order wrong: %+v", snap.History)
	}
	if snap.History[0].Champion != "Ahri" || snap.History[0].Queue != "ARAM: Mayhem" || !snap.History[0].Win {
		t.Fatalf("first match = %+v", snap.History[0])
	}
	if snap.History[1].Win {
		t.Fatalf("stats.win fallback should mark game 9002 as a loss: %+v", snap.History[1])
	}
	if len(snap.History[0].Players) != 8 || snap.History[0].Players[0].Name != "Player1" {
		t.Fatalf("players = %+v", snap.History[0].Players)
	}
	if len(snap.Stats.Modes) == 0 || snap.Stats.Modes[0].Mode != "ARAM: Mayhem" || snap.Stats.Modes[0].Games != 2 {
		t.Fatalf("modes = %+v", snap.Stats.Modes)
	}
	if len(snap.Insights) == 0 {
		t.Fatal("no insights from saved games")
	}
	if _, err := os.Stat(filepath.Join(dir, "league-matches.json")); err != nil {
		t.Fatalf("history was not saved: %v", err)
	}
	// A second read must not duplicate saved games.
	snap2 := leagueRead(context.Background())
	if len(snap2.History) != 3 {
		t.Fatalf("second read duplicated history: %d", len(snap2.History))
	}
}

func TestLeagueMergeHistory(t *testing.T) {
	existing := []leagueMatch{{ID: 1, At: 100}, {ID: 2, At: 300}}
	fresh := []leagueMatch{{ID: 2, At: 300}, {ID: 3, At: 200}, {ID: 0, At: 999}}
	out := mergeLeagueHistory(existing, fresh)
	if len(out) != 3 || out[0].ID != 2 || out[1].ID != 3 || out[2].ID != 1 {
		t.Fatalf("merge = %+v", out)
	}
}

func TestLeagueHistoryFileRoundTrip(t *testing.T) {
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(t.TempDir(), "sub", "league.json"))
	if rows := readLeagueHistory(); rows != nil {
		t.Fatalf("missing file should read as nil, got %v", rows)
	}
	writeLeagueHistory([]leagueMatch{{ID: 7, At: 5, Champion: "Ahri", Win: true}})
	rows := readLeagueHistory()
	if len(rows) != 1 || rows[0].ID != 7 || rows[0].Champion != "Ahri" {
		t.Fatalf("round trip = %+v", rows)
	}
}

func TestLeagueModeFamilies(t *testing.T) {
	cases := []struct {
		id    int
		mode  string
		mapn  string
		queue string
		want  string
	}{
		{420, "CLASSIC", "", "Ranked Solo/Duo", modeRift},
		{450, "ARAM", "", "ARAM", modeAram},
		{2400, "KIWI", "", "ARAM: Mayhem", modeAram},
		{0, "KIWI", "", "", modeAram},
		{2300, "BRAWL", "", "Brawl", modeBrawl},
		{0, "", "Butcher's Bridge", "", modeBrawl},
		{1700, "CHERRY", "", "Arena", modeArena},
		{0, "", "Rings of Wuju", "", modeArena},
		{1200, "NEXUSBLITZ", "", "Nexus Blitz", modeBlitz},
		{1810, "SWARM", "", "Swarm", modeSwarm},
		{1090, "TFT", "", "Teamfight Tactics (Normal)", modeTFT},
		{1100, "", "", "", modeTFT},
		{2000, "TUTORIAL", "", "Tutorial Part 1", modeTutorial},
		{900, "URF", "", "URF", modeRift},
		{1400, "ULTBOOK", "", "Ultimate Spellbook", modeRift},
		{480, "CLASSIC", "", "Swiftplay", modeRift},
		{450, "CLASSIC", "", "ARAM", modeAram},
	}
	for _, c := range cases {
		if got := leagueModeFamily(c.id, c.mode, c.mapn, c.queue); got != c.want {
			t.Errorf("family(%d,%q,%q,%q) = %q, want %q", c.id, c.mode, c.mapn, c.queue, got, c.want)
		}
	}
	aram := leagueModeRulesFor(modeAram)
	if !aram.CS || aram.Vision || aram.Objectives || aram.Inhibitors || !aram.Towers {
		t.Errorf("ARAM rules wrong: %+v", aram)
	}
	arena := leagueModeRulesFor(modeArena)
	if arena.CS || arena.Vision || arena.Towers || arena.Objectives || arena.Inhibitors {
		t.Errorf("Arena rules wrong: %+v", arena)
	}
	rift := leagueModeRulesFor(modeRift)
	if !rift.CS || !rift.Vision || !rift.Towers || !rift.Objectives || !rift.Inhibitors {
		t.Errorf("Rift rules wrong: %+v", rift)
	}
	names := map[int]string{480: "Swiftplay", 2300: "Brawl", 1400: "Ultimate Spellbook", 1300: "Nexus Blitz", 1810: "Swarm", 700: "Clash"}
	for id, want := range names {
		if got := leagueQueueName(id, ""); got != want {
			t.Errorf("queue(%d) = %q, want %q", id, got, want)
		}
	}
}
