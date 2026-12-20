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

// isolateLeagueRiot keeps leagueRead's Riot Client read away from anything
// running on the machine: the Riot lockfile points at an empty temp folder.
func isolateLeagueRiot(t *testing.T) {
	t.Helper()
	resetLeagueRiot(t)
	t.Setenv("LOCALAPPDATA", t.TempDir())
	old := leagueRiot.client
	leagueRiot.client = &riotClient{local: srvlessClient(), remote: srvlessClient(), rankIcons: map[int]string{}, version: "test-ver", versionAt: time.Now()}
	leagueRiot.once.Do(func() {})
	t.Cleanup(func() {
		if old != nil {
			leagueRiot.client = old
		} else {
			leagueRiot.client = &riotClient{local: srvlessClient(), remote: srvlessClient(), rankIcons: map[int]string{}, version: "test-ver", versionAt: time.Now()}
		}
		resetLeagueRiot(t)
	})
}

func srvlessClient() *http.Client { return &http.Client{Timeout: 500 * time.Millisecond} }

func leagueCacheWrites() int {
	leagueCacheState.mu.Lock()
	defer leagueCacheState.mu.Unlock()
	return leagueCacheState.writes
}

func cacheTestSavedSnapshot() leagueSnapshot {
	return leagueSnapshot{
		OK: true, Error: "League client is not answering yet", RiotClient: true, LeagueOpen: true, LiveRead: true,
		Now: 1734688800000, ReadAt: "2026-12-20T10:00:00Z", PresenceAt: "2026-12-20T10:00:00Z", PresenceFresh: true,
		Phase: "InProgress", PhaseLabel: "In game", QueueID: 420, Queue: "Ranked Solo/Duo", GameMode: "CLASSIC",
		Map: "Summoner's Rift", ModeLabel: "Ranked",
		Party:   []friend{{PUUID: "self-puuid", You: true, Name: "Mira", Tag: "cat", State: "In game", Level: 212}},
		Friends: []friend{{PUUID: "kai-puuid", Name: "Kai", Tag: "mid", State: "Online"}}, FriendsOnline: 1,
		Live:        &leagueLiveGame{OK: true, Queue: "Ranked Solo/Duo"},
		Lobby:       &leagueLobby{QueueID: 420, Queue: "Ranked Solo/Duo"},
		ChampSelect: &leagueChampSelect{LocalCell: 2, MyPick: "Ahri"},
		Game:        &leagueGame{ID: 77},
		Suggest:     []leaguePick{{Champion: "Ahri", Reason: "comfort pick"}},
		You:         leagueYou{Name: "Mira", Tag: "cat", Level: 212, Icon: 29, Summoner: "sum-1", Puuid: "self-puuid", State: "In game"},
		Level:       212,
		Ranked:      leagueRanked{Entries: []leagueRankEntry{{Queue: "RANKED_SOLO_5x5", Label: "Ranked Solo/Duo", Tier: "GOLD", Division: "II", LP: 44}}, TopQueue: "RANKED_SOLO_5x5"},
		Masteries:   []leagueMastery{{ChampionID: 103, Champion: "Ahri", Level: 7, Points: 90000}},
		History: []leagueMatch{
			{ID: 42, At: 1734600000000, Champion: "Ahri", ChampID: 103, Kills: 9, Deaths: 2, Assists: 7, Win: true, Queue: "Ranked Solo/Duo", QueueID: 420},
		},
		LpLog:  []leagueLpChange{{At: 1734600000000, Queue: "RANKED_SOLO_5x5", Text: "+20 LP", LP: 44}},
		Queues: []leagueQueueInfo{{ID: 420, Name: "Ranked Solo/Duo"}},
		Watch:  []leagueWatchRow{{Key: "kai", Name: "Kai", Tag: "mid", Source: "riot", Online: true}},
	}
}

func TestLeagueCacheRoundTripStripsVolatileFields(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))
	resetLeagueCacheState()

	const savedAt = "2026-12-19T08:00:00Z"
	saveLeagueCache(cacheTestSavedSnapshot(), savedAt)

	path := leagueCachePath()
	if path != filepath.Join(dir, "league-snapshot.json") {
		t.Fatalf("cache path = %q, want next to the history file", path)
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("cache file not written: %v", err)
	}
	if _, err := os.Stat(path + ".tmp"); !os.IsNotExist(err) {
		t.Fatal("temp file left behind after atomic rename")
	}

	// Volatile fields must not be persisted at all.
	var onDisk map[string]any
	if err := json.Unmarshal(raw, &onDisk); err != nil {
		t.Fatalf("cache file is not JSON: %v", err)
	}
	if onDisk["cachedAt"] != savedAt {
		t.Fatalf("cachedAt on disk = %v, want %q", onDisk["cachedAt"], savedAt)
	}
	stored, _ := onDisk["snapshot"].(map[string]any)
	if stored == nil {
		t.Fatalf("cache file has no snapshot object: %s", raw)
	}
	for _, key := range []string{
		"ok", "error", "riotClient", "leagueOpen", "stale", "cachedAt", "liveRead",
		"now", "readAt", "presenceAt", "presenceFresh", "party", "friends", "friendsOnline",
		"live", "lobby", "champSelect", "game", "suggest",
		"phase", "phaseLabel", "queueId", "queue", "gameMode", "map", "modeLabel",
	} {
		// Fields without omitempty still appear as JSON keys; they must only
		// ever carry the zero value in the cache.
		if v, present := stored[key]; present {
			switch val := v.(type) {
			case nil, string, bool, float64:
				if val != nil && val != "" && val != false && val != float64(0) {
					t.Errorf("volatile field %q was persisted with value %v", key, v)
				}
			default:
				t.Errorf("volatile field %q was persisted with value %v", key, v)
			}
		}
	}
	for _, key := range []string{"you", "ranked", "masteries", "lpLog", "history", "queues"} {
		if _, present := stored[key]; !present {
			t.Errorf("data field %q missing from the cache", key)
		}
	}

	got, at, ok := loadLeagueCache()
	if !ok {
		t.Fatal("loadLeagueCache failed after save")
	}
	if at != savedAt {
		t.Fatalf("cachedAt = %q, want %q", at, savedAt)
	}
	if got.OK || got.Stale || got.LiveRead || got.CachedAt != "" || got.Error != "" || got.RiotClient || got.LeagueOpen {
		t.Fatalf("loaded snapshot carries per-poll flags: ok=%v stale=%v live=%v cachedAt=%q error=%q riot=%v open=%v",
			got.OK, got.Stale, got.LiveRead, got.CachedAt, got.Error, got.RiotClient, got.LeagueOpen)
	}
	if got.Phase != "" || got.PhaseLabel != "" || got.QueueID != 0 || got.Queue != "" || got.GameMode != "" || got.Map != "" || got.ModeLabel != "" {
		t.Fatalf("session fields survived: %+v", got)
	}
	if got.Now != 0 || got.ReadAt != "" || got.PresenceAt != "" || got.PresenceFresh || got.FriendsOnline != 0 {
		t.Fatalf("timestamps survived: now=%d readAt=%q presenceAt=%q fresh=%v friendsOnline=%d",
			got.Now, got.ReadAt, got.PresenceAt, got.PresenceFresh, got.FriendsOnline)
	}
	if got.Party != nil || got.Friends != nil || got.Live != nil || got.Lobby != nil || got.ChampSelect != nil || got.Game != nil || got.Suggest != nil {
		t.Fatalf("volatile objects survived: %+v", got)
	}
	// The data that makes League pages useful is kept.
	if got.You.Name != "Mira" || got.You.Tag != "cat" || got.You.Level != 212 || got.You.Puuid != "self-puuid" || got.Level != 212 {
		t.Fatalf("you = %+v level=%d", got.You, got.Level)
	}
	if len(got.Ranked.Entries) != 1 || got.Ranked.Entries[0].Tier != "GOLD" || got.Ranked.Entries[0].LP != 44 {
		t.Fatalf("ranked = %+v", got.Ranked)
	}
	if len(got.Masteries) != 1 || got.Masteries[0].ChampionID != 103 {
		t.Fatalf("masteries = %+v", got.Masteries)
	}
	if len(got.LpLog) != 1 || got.LpLog[0].Text != "+20 LP" {
		t.Fatalf("lpLog = %+v", got.LpLog)
	}
	if len(got.History) != 1 || got.History[0].ID != 42 || got.History[0].Champion != "Ahri" || !got.History[0].Win {
		t.Fatalf("history = %+v", got.History)
	}
	if len(got.Queues) != 1 || got.Queues[0].ID != 420 {
		t.Fatalf("queues = %+v", got.Queues)
	}
	if len(got.Watch) != 1 || got.Watch[0].Name != "Kai" {
		t.Fatalf("watch = %+v", got.Watch)
	}
}

func TestLeagueCacheSkipsRewriteWhenUnchanged(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))
	resetLeagueCacheState()

	saveLeagueCache(cacheTestSavedSnapshot(), "2026-12-19T08:00:00Z")
	path := leagueCachePath()
	first, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if leagueCacheWrites() != 1 {
		t.Fatalf("writes after first save = %d, want 1", leagueCacheWrites())
	}

	// Same data, different per-poll fields and a later stamp: no rewrite.
	again := cacheTestSavedSnapshot()
	again.Now = 1734689999000
	again.ReadAt = "2026-12-20T11:11:11Z"
	again.PresenceAt = "2026-12-20T11:11:11Z"
	again.Party = []friend{{PUUID: "other", Name: "Rin", You: true}}
	again.Phase = "Lobby"
	again.Map = "Howling Abyss"
	again.Error = ""
	for i := 0; i < 5; i++ {
		saveLeagueCache(again, "2026-12-20T11:11:11Z")
	}
	if leagueCacheWrites() != 1 {
		t.Fatalf("unchanged snapshot was rewritten: writes = %d, want 1", leagueCacheWrites())
	}
	second, _ := os.ReadFile(path)
	if string(first) != string(second) {
		t.Fatal("cache file bytes changed although the stable snapshot was the same")
	}

	// A real change writes once more.
	changed := cacheTestSavedSnapshot()
	changed.History = append(changed.History, leagueMatch{ID: 43, At: 1734610000000, Champion: "Ashe", Win: false})
	saveLeagueCache(changed, "2026-12-20T12:00:00Z")
	if leagueCacheWrites() != 2 {
		t.Fatalf("changed snapshot was not saved: writes = %d, want 2", leagueCacheWrites())
	}
	got, at, ok := loadLeagueCache()
	if !ok || at != "2026-12-20T12:00:00Z" || len(got.History) != 2 || got.History[1].ID != 43 {
		t.Fatalf("reloaded cache = %+v / %q / %v", got.History, at, ok)
	}

	// A fresh process (empty write memo) reuses the file when the file
	// already holds the same snapshot.
	resetLeagueCacheState()
	saveLeagueCache(changed, "2026-12-20T12:05:00Z")
	if leagueCacheWrites() != 0 {
		t.Fatalf("unchanged file was rewritten after restart: writes = %d, want 0", leagueCacheWrites())
	}
}

func TestLeagueReadClosedUsesCache(t *testing.T) {
	resetLeagueStore(t)
	isolateLeagueRiot(t)
	dir := t.TempDir()
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))
	t.Setenv("VALVET_LEAGUE_LOCKFILE", filepath.Join(dir, "no-league-client", "lockfile"))
	resetLeagueCacheState()

	const savedAt = "2026-12-19T08:00:00Z"
	saveLeagueCache(cacheTestSavedSnapshot(), savedAt)
	writes := leagueCacheWrites()

	snap := leagueRead(context.Background())
	if snap.OK {
		t.Fatal("closed client snapshot must not be ok")
	}
	if snap.LeagueOpen {
		t.Fatal("lockfile missing should leave leagueOpen false")
	}
	if !snap.Stale || snap.CachedAt != savedAt || snap.LiveRead {
		t.Fatalf("stale=%v cachedAt=%q live=%v, want true / %q / false", snap.Stale, snap.CachedAt, snap.LiveRead, savedAt)
	}
	if snap.Error != "League client is not open" {
		t.Fatalf("error = %q, want closed note", snap.Error)
	}
	if len(snap.History) != 1 || snap.History[0].ID != 42 {
		t.Fatalf("cached history missing: %+v", snap.History)
	}
	if snap.Stats.Games != 1 || snap.Stats.Wins != 1 {
		t.Fatalf("stats not rebuilt from cached history: %+v", snap.Stats)
	}
	if snap.You.Name != "Mira" || snap.You.Tag != "cat" || snap.You.Level != 212 || snap.Level != 212 {
		t.Fatalf("cached you missing: %+v level=%d", snap.You, snap.Level)
	}
	if len(snap.Ranked.Entries) != 1 || snap.Ranked.Entries[0].Tier != "GOLD" {
		t.Fatalf("cached ranked missing: %+v", snap.Ranked)
	}
	if len(snap.Masteries) != 1 || len(snap.LpLog) != 1 || len(snap.Queues) != 1 {
		t.Fatalf("cached data missing: masteries=%d lpLog=%d queues=%d", len(snap.Masteries), len(snap.LpLog), len(snap.Queues))
	}
	// Volatile session state stays empty on a stale snapshot.
	if snap.Phase != "" || snap.PhaseLabel != "" || snap.Queue != "" || snap.Map != "" || snap.ChampSelect != nil || snap.Live != nil || snap.Lobby != nil || snap.Game != nil || len(snap.Suggest) != 0 {
		t.Fatalf("stale snapshot leaked session state: phase=%q queue=%q map=%q cs=%v live=%v lobby=%v game=%v suggest=%v",
			snap.Phase, snap.Queue, snap.Map, snap.ChampSelect, snap.Live, snap.Lobby, snap.Game, snap.Suggest)
	}
	if snap.RiotClient || len(snap.Party) != 0 || len(snap.Friends) != 0 {
		t.Fatalf("riot presence should be empty while the Riot Client is closed: riot=%v party=%d friends=%d", snap.RiotClient, len(snap.Party), len(snap.Friends))
	}
	if snap.History == nil || snap.Queues == nil {
		t.Fatal("stale snapshot should carry lists, not null")
	}
	if leagueCacheWrites() != writes {
		t.Fatalf("stale read rewrote the cache: writes %d -> %d", writes, leagueCacheWrites())
	}
}

// slowGameflowServer wraps the League fixture so the gameflow session (and
// optionally every other LCU call) fails like a busy client.
func slowGameflowServer(t *testing.T, fixture *httptest.Server, failAll bool) *httptest.Server {
	t.Helper()
	inner := fixture.Config.Handler
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if failAll || r.URL.Path == "/lol-gameflow/v1/session" {
			http.Error(w, "busy", http.StatusInternalServerError)
			return
		}
		inner.ServeHTTP(w, r)
	}))
	t.Cleanup(srv.Close)
	return srv
}

func pointLeagueAt(t *testing.T, dir, port string) {
	t.Helper()
	lock := filepath.Join(dir, "lockfile")
	if err := os.WriteFile(lock, []byte("LeagueClient:4242:"+port+":pw-123:https"), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("VALVET_LEAGUE_LOCKFILE", lock)
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))
}

func TestLeagueReadGameflowBusyStillOpen(t *testing.T) {
	resetLeagueStore(t)
	isolateLeagueRiot(t)
	resetLeagueCacheState()
	base := leagueFixture()
	defer base.Close()
	srv := slowGameflowServer(t, base, false)
	dir := t.TempDir()
	pointLeagueAt(t, dir, strings.TrimPrefix(srv.URL, "https://127.0.0.1:"))

	snap := leagueRead(context.Background())
	if !snap.OK {
		t.Fatalf("client is open while gameflow is busy: ok=false error=%q", snap.Error)
	}
	if !snap.LeagueOpen || !snap.LiveRead || snap.Stale {
		t.Fatalf("leagueOpen=%v live=%v stale=%v, want true / true / false", snap.LeagueOpen, snap.LiveRead, snap.Stale)
	}
	if snap.Phase != "" || snap.PhaseLabel != "" {
		t.Fatalf("phase = %q / %q, want empty while gameflow did not answer", snap.Phase, snap.PhaseLabel)
	}
	if strings.Contains(strings.ToLower(snap.Error), "not open") || strings.Contains(strings.ToLower(snap.Error), "not answering") {
		t.Fatalf("busy gameflow must not be reported as a closed client: error=%q", snap.Error)
	}
	if snap.You.Name != "Mira" || snap.You.Tag != "cat" || snap.You.Level != 212 || snap.Level != 212 {
		t.Fatalf("you = %+v level=%d", snap.You, snap.Level)
	}
	if len(snap.History) != 3 || snap.Stats.Games != 3 {
		t.Fatalf("history = %d games, stats = %d games, want 3 / 3", len(snap.History), snap.Stats.Games)
	}
	if snap.CachedAt == "" {
		t.Fatal("fresh snapshot should carry cachedAt")
	}
	if _, at, ok := loadLeagueCache(); !ok || at != snap.CachedAt {
		t.Fatalf("fresh snapshot was not saved to the cache: ok=%v at=%q snap=%q", ok, at, snap.CachedAt)
	}
}

func TestLeagueReadFreshThenClosedUsesSavedCache(t *testing.T) {
	resetLeagueStore(t)
	isolateLeagueRiot(t)
	resetLeagueCacheState()
	base := leagueFixture()
	defer base.Close()
	srv := httptest.NewTLSServer(base.Config.Handler)
	defer srv.Close()
	dir := t.TempDir()
	pointLeagueAt(t, dir, strings.TrimPrefix(srv.URL, "https://127.0.0.1:"))

	fresh := leagueRead(context.Background())
	if !fresh.OK || !fresh.LiveRead || fresh.Stale || !fresh.LeagueOpen {
		t.Fatalf("fresh read: ok=%v live=%v stale=%v open=%v error=%q", fresh.OK, fresh.LiveRead, fresh.Stale, fresh.LeagueOpen, fresh.Error)
	}
	if fresh.Phase != "ChampSelect" || fresh.ChampSelect == nil {
		t.Fatalf("fresh read lost champ select: phase=%q cs=%v", fresh.Phase, fresh.ChampSelect)
	}
	if _, err := os.Stat(leagueCachePath()); err != nil {
		t.Fatalf("cache file missing after fresh read: %v", err)
	}

	// Close the League client: only the lockfile goes away.
	t.Setenv("VALVET_LEAGUE_LOCKFILE", filepath.Join(dir, "closed", "lockfile"))
	closed := leagueRead(context.Background())
	if closed.OK || !closed.Stale || closed.LiveRead || closed.LeagueOpen {
		t.Fatalf("closed read: ok=%v stale=%v live=%v open=%v", closed.OK, closed.Stale, closed.LiveRead, closed.LeagueOpen)
	}
	if closed.CachedAt != fresh.CachedAt || closed.CachedAt == "" {
		t.Fatalf("closed cachedAt = %q, fresh cachedAt = %q", closed.CachedAt, fresh.CachedAt)
	}
	if closed.Error != "League client is not open" {
		t.Fatalf("closed error = %q", closed.Error)
	}
	if len(closed.History) != 3 || closed.Stats.Games != 3 || closed.Stats.Wins != 2 {
		t.Fatalf("closed history = %d stats=%+v, want 3 games / 2 wins", len(closed.History), closed.Stats)
	}
	if closed.You.Name != "Mira" || closed.You.Level != 212 || closed.Level != 212 {
		t.Fatalf("closed you = %+v level=%d", closed.You, closed.Level)
	}
	if closed.ChampSelect != nil || closed.Phase != "" || closed.PhaseLabel != "" || len(closed.Suggest) != 0 {
		t.Fatalf("closed snapshot kept session state: phase=%q cs=%v suggest=%d", closed.Phase, closed.ChampSelect, len(closed.Suggest))
	}
	if len(closed.Rivals) == 0 || closed.Stats.Champions == nil {
		t.Fatalf("closed snapshot did not rebuild derived data: rivals=%d", len(closed.Rivals))
	}
}

func TestLeagueReadLockfileWithoutAnswersFallsBackToCache(t *testing.T) {
	resetLeagueStore(t)
	isolateLeagueRiot(t)
	resetLeagueCacheState()
	dir := t.TempDir()
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))
	const savedAt = "2026-12-19T08:00:00Z"
	saveLeagueCache(cacheTestSavedSnapshot(), savedAt)

	base := leagueFixture()
	defer base.Close()
	srv := slowGameflowServer(t, base, true)
	pointLeagueAt(t, dir, strings.TrimPrefix(srv.URL, "https://127.0.0.1:"))

	snap := leagueRead(context.Background())
	if snap.OK {
		t.Fatal("no LCU call answered, so ok must stay false")
	}
	if !snap.LeagueOpen {
		t.Fatal("lockfile is present, so leagueOpen should be true")
	}
	if snap.Error != "League client is not answering yet" {
		t.Fatalf("error = %q, want not-answering note", snap.Error)
	}
	if !snap.Stale || snap.CachedAt != savedAt || snap.LiveRead {
		t.Fatalf("stale=%v cachedAt=%q live=%v, want cached fallback", snap.Stale, snap.CachedAt, snap.LiveRead)
	}
	if len(snap.History) != 1 || snap.History[0].ID != 42 {
		t.Fatalf("cached history missing: %+v", snap.History)
	}
	if snap.You.Name != "Mira" || snap.Level != 212 {
		t.Fatalf("cached you missing: %+v level=%d", snap.You, snap.Level)
	}
}

func TestLeagueReadClosedWithoutCacheStaysEmpty(t *testing.T) {
	resetLeagueStore(t)
	isolateLeagueRiot(t)
	resetLeagueCacheState()
	dir := t.TempDir()
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))
	t.Setenv("VALVET_LEAGUE_LOCKFILE", filepath.Join(dir, "nope", "lockfile"))

	snap := leagueRead(context.Background())
	if snap.OK || snap.LeagueOpen || snap.Stale || snap.LiveRead || snap.CachedAt != "" {
		t.Fatalf("no cache: ok=%v open=%v stale=%v live=%v cachedAt=%q", snap.OK, snap.LeagueOpen, snap.Stale, snap.LiveRead, snap.CachedAt)
	}
	if snap.Error != "League client is not open" {
		t.Fatalf("error = %q", snap.Error)
	}
	if snap.History == nil || len(snap.History) != 0 || len(snap.Ranked.Entries) != 0 || len(snap.Masteries) != 0 {
		t.Fatalf("closed snapshot without cache should be empty: history=%d ranked=%d masteries=%d", len(snap.History), len(snap.Ranked.Entries), len(snap.Masteries))
	}
	if snap.Stats.Champions == nil || snap.Queues == nil {
		t.Fatal("closed snapshot should carry empty lists, not null")
	}
}
