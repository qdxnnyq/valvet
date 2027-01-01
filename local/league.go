package main

// League of Legends mode ("LOLVET").
//
// The League client exposes a local HTTPS API on 127.0.0.1 (the LCU). Its port
// and a per-launch password sit in a lockfile next to the client, and requests
// use HTTP Basic auth with the username "riot" and that password. This file
// reads that API, normalises what it returns, keeps finished matches on disk
// the same way Valorant history is kept, and derives simple stats, insights
// and champion pick suggestions from them.
//
// Nothing here talks to Riot's web API. Data comes from the client running on
// this PC, so it only exists while that client is open.

import (
	"context"
	"crypto/tls"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	leagueMaxHistory = 200
	leagueChampTTL   = 6 * time.Hour
	leagueSyncEvery  = 15 * time.Second
)

type leagueYou struct {
	Name       string `json:"name,omitempty"`
	Tag        string `json:"tag,omitempty"`
	Level      int    `json:"level,omitempty"`
	Icon       int    `json:"icon,omitempty"`
	Summoner   string `json:"summoner,omitempty"`
	Puuid      string `json:"puuid,omitempty"`
	State      string `json:"state,omitempty"`
	Background string `json:"background,omitempty"`

	backgroundSkinID int
}

type leaguePlayer struct {
	Cell       int      `json:"cell,omitempty"`
	ChampionID int      `json:"championId"`
	Champion   string   `json:"champion"`
	Roles      []string `json:"roles,omitempty"`
	Name       string   `json:"name,omitempty"`
	Tag        string   `json:"tag,omitempty"`
	Position   string   `json:"position,omitempty"`
	Team       int      `json:"team,omitempty"`
	Kills      int      `json:"kills,omitempty"`
	Deaths     int      `json:"deaths,omitempty"`
	Assists    int      `json:"assists,omitempty"`
	Level      int      `json:"level,omitempty"`
	Local      bool     `json:"local,omitempty"`
	Picking    bool     `json:"picking,omitempty"`
	Puuid      string   `json:"puuid,omitempty"`
	Icon       int      `json:"icon,omitempty"`
	Leader     bool     `json:"leader,omitempty"`
	Ready      bool     `json:"ready,omitempty"`
	Sub        string   `json:"sub,omitempty"`

	// Match-history scoreboard detail filled from the LCU participant stats.
	// Missing stats stay 0 / "" instead of being guessed.
	Damage int  `json:"damage,omitempty"`
	Gold   int  `json:"gold,omitempty"`
	CS     int  `json:"cs,omitempty"`
	Vision int  `json:"vision,omitempty"`
	MVP    bool `json:"mvp,omitempty"`
	SVP    bool `json:"svp,omitempty"`
	Party  int  `json:"party,omitempty"`
	// Honors is how many honors this player received after the game, when
	// the client exposes it; 0 stays hidden rather than showing a guess.
	Honors int `json:"honors,omitempty"`
	// Premade is the live/champ-select party chip label ("Party A", ...);
	// Party stays the numeric group used by saved match history.
	Premade string `json:"premade,omitempty"`
	Rank    string `json:"rank,omitempty"`
	Lp      int    `json:"lp,omitempty"`
}

type leagueChampSelect struct {
	LocalCell   int            `json:"localCell"`
	Timer       int            `json:"timer"`
	MyTeam      []leaguePlayer `json:"myTeam"`
	Enemies     []leaguePlayer `json:"enemies,omitempty"`
	Bench       []string       `json:"bench,omitempty"`
	MyPick      string         `json:"myPick,omitempty"`
	Locked      bool           `json:"locked,omitempty"`
	Bans        []string       `json:"bans,omitempty"`
	Rerolls     int            `json:"rerolls,omitempty"`
	AllowReroll bool           `json:"allowReroll,omitempty"`
	MyPickID    int            `json:"myPickId,omitempty"`

	benchIDs []int
}

type leagueGame struct {
	ID      int64          `json:"id,omitempty"`
	Map     string         `json:"map,omitempty"`
	Queue   string         `json:"queue,omitempty"`
	Mode    string         `json:"gameMode,omitempty"`
	TeamOne []leaguePlayer `json:"teamOne"`
	TeamTwo []leaguePlayer `json:"teamTwo"`
	Bench   []string       `json:"bench,omitempty"`
}

// The ARAM / ARAM Mayhem bench from the most recent champion select. Riot's
// Live Client API does not hand out the in-game bench, so the live view keeps
// showing the champions that were on the bench a moment ago (for up to two
// hours) instead of dropping the strip the second the game starts.
var leagueBenchMemo struct {
	mu    sync.Mutex
	names []string
	at    time.Time
}

func leagueRememberBench(names []string) {
	if len(names) == 0 {
		return
	}
	leagueBenchMemo.mu.Lock()
	leagueBenchMemo.names = append([]string(nil), names...)
	leagueBenchMemo.at = time.Now()
	leagueBenchMemo.mu.Unlock()
}

func leagueLastBench() []string {
	leagueBenchMemo.mu.Lock()
	defer leagueBenchMemo.mu.Unlock()
	if len(leagueBenchMemo.names) == 0 || time.Since(leagueBenchMemo.at) > 2*time.Hour {
		return nil
	}
	return append([]string(nil), leagueBenchMemo.names...)
}

// leagueBenchFor returns the bench to show on a live view: the one the game
// payload carried, or the remembered champion-select bench for ARAM-like modes.
func leagueBenchFor(bench []string, aram bool) []string {
	if len(bench) > 0 || !aram {
		return bench
	}
	return leagueLastBench()
}

type leagueMatch struct {
	ID       int64          `json:"id"`
	At       int64          `json:"at"`
	Duration int            `json:"duration"`
	Queue    string         `json:"queue,omitempty"`
	GameMode string         `json:"gameMode,omitempty"`
	QueueID  int            `json:"queueId,omitempty"`
	Family   string         `json:"family,omitempty"`
	Champion string         `json:"champion"`
	ChampID  int            `json:"championId"`
	Kills    int            `json:"kills"`
	Deaths   int            `json:"deaths"`
	Assists  int            `json:"assists"`
	KDA      float64        `json:"kda,omitempty"`
	Level    int            `json:"level,omitempty"`
	Win      bool           `json:"win"`
	Players  []leaguePlayer `json:"players,omitempty"`

	Damage      int   `json:"damage,omitempty"`
	Gold        int   `json:"gold,omitempty"`
	CS          int   `json:"cs,omitempty"`
	Vision      int   `json:"vision,omitempty"`
	Spree       int   `json:"spree,omitempty"`
	DoubleKills int   `json:"doubleKills,omitempty"`
	TripleKills int   `json:"tripleKills,omitempty"`
	QuadraKills int   `json:"quadraKills,omitempty"`
	PentaKills  int   `json:"pentaKills,omitempty"`
	Items       []int `json:"items,omitempty"`
	FirstBlood  bool  `json:"firstBlood,omitempty"`
}

type leagueChampStat struct {
	ChampionID int      `json:"championId"`
	Champion   string   `json:"champion"`
	Games      int      `json:"games"`
	Wins       int      `json:"wins"`
	WinRate    int      `json:"winRate"`
	KDA        float64  `json:"kda"`
	Roles      []string `json:"roles,omitempty"`
	LastAt     int64    `json:"lastAt,omitempty"`
}

type leagueModeStat struct {
	Mode    string `json:"mode"`
	Games   int    `json:"games"`
	Wins    int    `json:"wins"`
	WinRate int    `json:"winRate"`
}

type leagueStats struct {
	Games     int               `json:"games"`
	Wins      int               `json:"wins"`
	WinRate   int               `json:"winRate"`
	KDA       float64           `json:"kda"`
	Streak    string            `json:"streak,omitempty"`
	StreakN   int               `json:"streakN,omitempty"`
	Form      string            `json:"form,omitempty"`
	Champions []leagueChampStat `json:"champions"`
	Modes     []leagueModeStat  `json:"modes"`
}

type leagueInsight struct {
	Title  string `json:"title"`
	Detail string `json:"detail"`
	Tone   string `json:"tone"` // good, bad, info
}

type leaguePick struct {
	ChampionID int    `json:"championId"`
	Champion   string `json:"champion"`
	Reason     string `json:"reason"`
	WinRate    int    `json:"winRate,omitempty"`
	Games      int    `json:"games,omitempty"`
}

type leagueSnapshot struct {
	OK         bool   `json:"ok"`
	Error      string `json:"error,omitempty"`
	RiotClient bool   `json:"riotClient,omitempty"`
	// LeagueOpen/Stale/CachedAt/LiveRead describe the snapshot itself:
	// leagueOpen is true whenever the League client lockfile was found,
	// stale marks the saved last-good snapshot returned while the League
	// client is closed, cachedAt is the RFC3339 time the saved read was
	// stored and liveRead marks a fresh read. (live itself is the in-game
	// live feed object below, so the fresh flag cannot use that key.)
	LeagueOpen bool   `json:"leagueOpen,omitempty"`
	Stale      bool   `json:"stale,omitempty"`
	CachedAt   string `json:"cachedAt,omitempty"`
	LiveRead   bool   `json:"liveRead,omitempty"`
	// Party/Friends are Valvet's own friend rows (lobby.go) and
	// PresenceAt/PresenceFresh its presence stamp, so drawPeople and the Seen
	// page run Valvet's code untouched.
	Party         []friend           `json:"party"`
	Level         int                `json:"level,omitempty"`
	PresenceAt    string             `json:"presenceAt,omitempty"`
	PresenceFresh bool               `json:"presenceFresh,omitempty"`
	Phase         string             `json:"phase"`
	PhaseLabel    string             `json:"phaseLabel,omitempty"`
	QueueID       int                `json:"queueId,omitempty"`
	Queue         string             `json:"queue,omitempty"`
	GameMode      string             `json:"gameMode,omitempty"`
	Map           string             `json:"map,omitempty"`
	ModeLabel     string             `json:"modeLabel,omitempty"`
	You           leagueYou          `json:"you"`
	ChampSelect   *leagueChampSelect `json:"champSelect,omitempty"`
	Game          *leagueGame        `json:"game,omitempty"`
	History       []leagueMatch      `json:"history"`
	Stats         leagueStats        `json:"stats"`
	Insights      []leagueInsight    `json:"insights,omitempty"`
	Suggest       []leaguePick       `json:"suggest,omitempty"`
	ReadAt        string             `json:"readAt,omitempty"`

	Friends       []friend          `json:"friends"`
	FriendsOnline int               `json:"friendsOnline"`
	Ranked        leagueRanked      `json:"ranked"`
	Lobby         *leagueLobby      `json:"lobby,omitempty"`
	Live          *leagueLiveGame   `json:"live,omitempty"`
	Masteries     []leagueMastery   `json:"masteries,omitempty"`
	Rivals        []leagueRival     `json:"rivals,omitempty"`
	Clutches      []leagueClutch    `json:"clutches,omitempty"`
	Highlights    []leagueHighlight `json:"highlights,omitempty"`
	Records       []leagueRecord    `json:"records,omitempty"`
	LpLog         []leagueLpChange  `json:"lpLog,omitempty"`
	Watch         []leagueWatchRow  `json:"watch"`
	Queues        []leagueQueueInfo `json:"queues"`
	Now           int64             `json:"now"`
}

type leagueChampion struct {
	ID    int      `json:"id"`
	Name  string   `json:"name"`
	Alias string   `json:"alias"`
	Roles []string `json:"roles"`
}

// leagueStore is the process-wide League reader: one HTTP client, a champion
// name cache and the saved match list.
type leagueStore struct {
	mu       sync.Mutex
	champs   map[int]leagueChampion
	champsAt time.Time
	histAt   time.Time
	lpAt     time.Time
	mas      map[int]leagueMastery
	masAt    time.Time
	skins    map[int]leagueOwnedSkin
	skinsAt  time.Time
	itemIdx  map[int]leagueItem
	itemAt   time.Time
	perks    map[int]leagueRune
	perksAt  time.Time
	assets   map[string]leagueAsset
	fails    map[string]time.Time
	live     *leagueLiveGame
	liveAt   time.Time
	queues   []leagueQueueInfo
	queuesAt time.Time
	client   *http.Client
	once     sync.Once
}

var lolStore leagueStore

func leagueHTTP() *http.Client {
	lolStore.once.Do(func() {
		lolStore.client = &http.Client{
			Timeout: 6 * time.Second,
			Transport: &http.Transport{
				// League's local API uses a self-signed certificate. The dialer
				// only accepts 127.0.0.1, the same rule as the Riot Client.
				TLSClientConfig:     &tls.Config{InsecureSkipVerify: true}, // self-signed League client cert on loopback
				MaxConnsPerHost:     4,
				MaxIdleConnsPerHost: 4,
				DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
					host, _, err := net.SplitHostPort(addr)
					if err != nil {
						return nil, err
					}
					ip := net.ParseIP(host)
					if ip == nil || host != "127.0.0.1" || !ip.IsLoopback() {
						return nil, fmt.Errorf("league client refuses non-loopback address %q", host)
					}
					return (&net.Dialer{Timeout: 2 * time.Second, KeepAlive: 30 * time.Second}).DialContext(ctx, network, addr)
				},
			},
		}
	})
	return lolStore.client
}

// leagueLockfilePaths lists where the League client lockfile can sit. The
// first entry can be overridden for tests and development. League installs on
// any drive or folder are found through the Riot Client's install manifest,
// the Windows uninstall entries and the running LeagueClientUx process.
func leagueLockfilePaths() []string {
	var out []string
	if p := strings.TrimSpace(os.Getenv("VALVET_LEAGUE_LOCKFILE")); p != "" {
		return []string{p}
	}
	seen := map[string]bool{}
	addLock := func(dir string) {
		dir = strings.TrimSpace(dir)
		if dir == "" {
			return
		}
		p := filepath.Join(dir, "lockfile")
		key := strings.ToLower(filepath.Clean(p))
		if seen[key] {
			return
		}
		seen[key] = true
		out = append(out, p)
	}
	addLock(`C:\Riot Games\League of Legends`)
	addLock(`D:\Riot Games\League of Legends`)
	if pd := os.Getenv("ProgramFiles"); pd != "" {
		addLock(filepath.Join(pd, "Riot Games", "League of Legends"))
	}
	for _, dir := range leagueInstallDirsFromRiot() {
		addLock(dir)
	}
	for _, dir := range leaguePlatformInstallDirs() {
		addLock(dir)
	}
	return out
}

// leagueInstallDirsFromRiot reads the Riot Client's install manifest, which
// lists every installed Riot game folder (League may live anywhere).
func leagueInstallDirsFromRiot() []string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		return nil
	}
	b, err := os.ReadFile(filepath.Join(base, "Riot Games", "Riot Client", "Config", "RiotClientInstalls.json"))
	if err != nil {
		return nil
	}
	return leagueInstallDirsFromInstalls(b)
}

// leagueInstallDirsFromInstalls pulls League folders out of
// RiotClientInstalls.json. Keys under associated_client are the install
// folders; any direct path values elsewhere are considered too.
func leagueInstallDirsFromInstalls(data []byte) []string {
	var root map[string]any
	if json.Unmarshal(data, &root) != nil {
		return nil
	}
	var out []string
	seen := map[string]bool{}
	add := func(p string) {
		p = strings.TrimSpace(strings.Trim(p, `"`))
		if p == "" || !strings.Contains(strings.ToLower(filepath.ToSlash(p)), "league of legends") {
			return
		}
		clean := filepath.Clean(filepath.FromSlash(p))
		key := strings.ToLower(clean)
		if seen[key] {
			return
		}
		seen[key] = true
		out = append(out, clean)
	}
	if ac := asMap(root["associated_client"]); ac != nil {
		for dir := range ac {
			add(dir)
		}
	}
	for _, v := range root {
		switch t := v.(type) {
		case []any:
			for _, item := range t {
				if s, ok := item.(string); ok {
					add(s)
				}
			}
		case string:
			add(t)
		}
	}
	sort.Strings(out)
	return out
}

func leagueLockfile() (port, password string, ok bool) {
	for _, p := range leagueLockfilePaths() {
		b, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		if port, password, ok = parseLockfile(string(b)); ok {
			// The League lockfile names its process LeagueClient; the Riot
			// Client writes one in the same five-field shape, so check the
			// first field when it is present.
			first := strings.SplitN(strings.TrimSpace(string(b)), ":", 2)[0]
			if first != "" && !strings.Contains(strings.ToLower(first), "league") && strings.TrimSpace(os.Getenv("VALVET_LEAGUE_LOCKFILE")) == "" {
				continue
			}
			return port, password, true
		}
	}
	// No lockfile anywhere: ask the running League client process for its port
	// and password (Windows only).
	if strings.TrimSpace(os.Getenv("VALVET_LEAGUE_LOCKFILE")) == "" {
		if port, password, ok := leagueProcessLockfile(); ok {
			return port, password, true
		}
	}
	return "", "", false
}

func (s *leagueStore) get(ctx context.Context, port, password, path string) (any, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://127.0.0.1:"+port+path, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Basic "+base64.StdEncoding.EncodeToString([]byte("riot:"+password)))
	req.Header.Set("Accept", "application/json")
	resp, err := leagueHTTP().Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	if err != nil {
		return nil, err
	}
	if resp.StatusCode == http.StatusNotFound {
		return nil, errLeagueNotFound
	}
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return nil, fmt.Errorf("league client returned %d for %s", resp.StatusCode, path)
	}
	var out any
	if err := json.Unmarshal(body, &out); err != nil {
		return nil, err
	}
	return out, nil
}

var errLeagueNotFound = errors.New("league endpoint not available")

func (s *leagueStore) getMap(ctx context.Context, port, password, path string) (map[string]any, error) {
	v, err := s.get(ctx, port, password, path)
	if err != nil {
		return nil, err
	}
	m, _ := v.(map[string]any)
	if m == nil {
		return nil, errLeagueNotFound
	}
	return m, nil
}

// champions returns the champion id -> name/roles map from the client, cached.
func (s *leagueStore) champions(ctx context.Context, port, password string) map[int]leagueChampion {
	s.mu.Lock()
	if s.champs != nil && time.Since(s.champsAt) < leagueChampTTL {
		out := s.champs
		s.mu.Unlock()
		return out
	}
	s.mu.Unlock()
	v, err := s.get(ctx, port, password, "/lol-game-data/assets/v1/champion-summary.json")
	if err != nil {
		s.mu.Lock()
		out := s.champs
		s.mu.Unlock()
		if out == nil {
			out = map[int]leagueChampion{}
		}
		return out
	}
	out := map[int]leagueChampion{}
	for _, raw := range asList(v) {
		row := asMap(raw)
		id := asInt(row["id"])
		name := strings.TrimSpace(str(row["name"]))
		if id <= 0 || name == "" {
			continue
		}
		roles := []string{}
		for _, r := range asList(row["roles"]) {
			if s := strings.ToUpper(strings.TrimSpace(str(r))); s != "" {
				roles = append(roles, s)
			}
		}
		out[id] = leagueChampion{ID: id, Name: name, Alias: str(row["alias"]), Roles: roles}
	}
	s.mu.Lock()
	if len(out) > 0 {
		s.champs = out
		s.champsAt = time.Now()
	}
	prev := s.champs
	s.mu.Unlock()
	if len(out) == 0 && prev != nil {
		return prev
	}
	return out
}

func leagueChampName(champs map[int]leagueChampion, id int) string {
	if id <= 0 {
		return ""
	}
	if c, ok := champs[id]; ok && c.Name != "" {
		return c.Name
	}
	return fmt.Sprintf("Champion %d", id)
}

func leagueChampRoles(champs map[int]leagueChampion, id int) []string {
	if c, ok := champs[id]; ok {
		return c.Roles
	}
	return nil
}

// leagueQueueName turns Riot's queue id and internal game mode into the names
// players see. Mayhem is queue 2400 / 3270 with the internal mode KIWI.
func leagueQueueName(queueID int, gameMode string) string {
	switch strings.ToUpper(strings.TrimSpace(gameMode)) {
	case "KIWI":
		return "ARAM: Mayhem"
	}
	switch queueID {
	case 420:
		return "Ranked Solo/Duo"
	case 440:
		return "Ranked Flex"
	case 400:
		return "Normal Draft"
	case 430:
		return "Normal Blind"
	case 490:
		return "Quickplay"
	case 480:
		return "Swiftplay"
	case 450, 930, 931:
		return "ARAM"
	case 300, 301, 920, 921:
		return "Legend of the Poro King"
	case 2400, 2401, 2403, 2405, 2410, 2450, 3240, 3270, 3280:
		return "ARAM: Mayhem"
	case 1700, 1701, 1704, 1710, 1720, 1731, 1732, 1750:
		return "Arena"
	case 1740:
		return "Bravery Arena"
	case 2300, 2301, 2302, 2303, 2304, 2305:
		return "Brawl"
	case 900, 1900, 740, 741:
		return "URF"
	case 318, 319:
		return "ARURF"
	case 1020:
		return "One for All"
	case 1400:
		return "Ultimate Spellbook"
	case 1200, 1300:
		return "Nexus Blitz"
	case 1810, 1820, 1830, 1840:
		return "Swarm"
	case 700, 720, 721:
		return "Clash"
	case 2000, 2010, 2020:
		return "Tutorial"
	case 800, 801, 810, 820, 830, 840, 850, 870, 880, 890:
		return "Co-op vs AI"
	}
	if leagueTFTQueue(queueID) {
		return "Teamfight Tactics"
	}
	switch strings.ToUpper(gameMode) {
	case "KIWI":
		return "ARAM: Mayhem"
	case "ARAM":
		return "ARAM"
	case "CHERRY":
		return "Arena"
	case "BRAWL":
		return "Brawl"
	case "CLASSIC":
		return "Summoner's Rift"
	case "TFT":
		return "Teamfight Tactics"
	case "PRACTICETOOL":
		return "Practice tool"
	case "NEXUSBLITZ":
		return "Nexus Blitz"
	case "URF", "ARURF":
		return "URF"
	case "ONEFORALL":
		return "One for All"
	case "ULTBOOK":
		return "Ultimate Spellbook"
	case "SWARM":
		return "Swarm"
	case "TUTORIAL":
		return "Tutorial"
	}
	if queueID == 0 {
		return "Custom game"
	}
	return ""
}

// leagueModeLabel is the shorter badge text: the game mode itself.
func leagueModeLabel(queueID int, gameMode, queue string) string {
	switch strings.ToUpper(strings.TrimSpace(gameMode)) {
	case "KIWI":
		return "Mayhem"
	}
	switch queueID {
	case 2400, 2401, 2403, 2405, 2410, 2450, 3240, 3270, 3280:
		return "Mayhem"
	case 450, 930, 931, 300, 301, 920, 921:
		return "ARAM"
	case 1700, 1701, 1704, 1710, 1720, 1731, 1732, 1740, 1750:
		return "Arena"
	case 2300, 2301, 2302, 2303, 2304, 2305:
		return "Brawl"
	case 900, 1900, 740, 741:
		return "URF"
	case 318, 319:
		return "ARURF"
	case 1020:
		return "One for All"
	case 1400:
		return "Ultimate Spellbook"
	case 1200, 1300:
		return "Nexus Blitz"
	case 1810, 1820, 1830, 1840:
		return "Swarm"
	case 480:
		return "Swiftplay"
	case 490:
		return "Quickplay"
	case 700, 720, 721:
		return "Clash"
	}
	switch strings.ToUpper(gameMode) {
	case "KIWI":
		return "Mayhem"
	case "ARAM":
		return "ARAM"
	case "CHERRY":
		return "Arena"
	case "CLASSIC":
		if strings.HasPrefix(queue, "Ranked") {
			return "Ranked"
		}
		return "Rift"
	case "BRAWL":
		return "Brawl"
	case "NEXUSBLITZ":
		return "Nexus Blitz"
	case "URF", "ARURF":
		return "URF"
	case "ONEFORALL":
		return "One for All"
	case "ULTBOOK":
		return "Ultimate Spellbook"
	case "SWARM":
		return "Swarm"
	case "TFT":
		return "TFT"
	case "TUTORIAL":
		return "Tutorial"
	}
	if queue != "" {
		return queue
	}
	return strings.ToUpper(gameMode)
}

// leaguePhaseLabel is the human wording for the client's gameflow phase.
func leaguePhaseLabel(phase string) string {
	switch phase {
	case "Lobby":
		return "In lobby"
	case "Matchmaking":
		return "In queue"
	case "ReadyCheck":
		return "Ready check"
	case "ChampSelect":
		return "Champion select"
	case "GameStart":
		return "Loading into game"
	case "InProgress":
		return "In game"
	case "Reconnect":
		return "Reconnect"
	case "WaitingForStats":
		return "Game over"
	case "PreEndOfGame", "EndOfGame":
		return "Game over"
	case "TerminatedInError":
		return "Game ended"
	}
	return phase
}

func leaguePositionLabel(pos string) string {
	switch strings.ToUpper(pos) {
	case "TOP":
		return "Top"
	case "JUNGLE":
		return "Jungle"
	case "MIDDLE":
		return "Mid"
	case "BOTTOM":
		return "Bot"
	case "UTILITY":
		return "Support"
	}
	return ""
}

// leagueHistoryPath is where saved League matches live. VALVET_LEAGUE_DATA
// overrides it for tests.
func leagueHistoryPath() string {
	if p := strings.TrimSpace(os.Getenv("VALVET_LEAGUE_DATA")); p != "" {
		return p
	}
	if base := os.Getenv("LOCALAPPDATA"); base != "" {
		return filepath.Join(base, "Valvet", "league-matches.json")
	}
	if home, err := os.UserHomeDir(); err == nil {
		return filepath.Join(home, ".valvet", "league-matches.json")
	}
	return filepath.Join(os.TempDir(), "valvet-league-matches.json")
}

func readLeagueHistory() []leagueMatch {
	b, err := os.ReadFile(leagueHistoryPath())
	if err != nil {
		return nil
	}
	var rows []leagueMatch
	if json.Unmarshal(b, &rows) != nil {
		return nil
	}
	return rows
}

func writeLeagueHistory(rows []leagueMatch) {
	if len(rows) > leagueMaxHistory {
		rows = rows[:leagueMaxHistory]
	}
	path := leagueHistoryPath()
	if os.MkdirAll(filepath.Dir(path), 0o700) != nil {
		return
	}
	b, err := json.Marshal(rows)
	if err != nil {
		return
	}
	tmp := path + ".tmp"
	if os.WriteFile(tmp, b, 0o600) == nil {
		_ = os.Rename(tmp, path)
	}
}

// leagueMatchHasScore reports whether a saved game carries the full
// scoreboard detail (damage, gold, CS, vision) instead of just KDA. List rows
// from the client can lack participant stats even when every player is named.
func leagueMatchHasScore(m leagueMatch) bool {
	if len(m.Players) < 2 {
		return false
	}
	if m.Damage > 0 || m.Gold > 0 || m.CS > 0 || m.Vision > 0 {
		return true
	}
	for _, p := range m.Players {
		if p.Damage > 0 || p.Gold > 0 || p.CS > 0 || p.Vision > 0 || p.Level > 0 {
			return true
		}
	}
	return false
}

// leagueStatInt reads the first numeric stat present under any of the keys
// Riot has used for the same participant value across client versions.
func leagueStatInt(stats map[string]any, keys ...string) int {
	for _, k := range keys {
		if v, ok := stats[k]; ok && v != nil {
			if n := asInt(v); n != 0 {
				return n
			}
		}
	}
	return 0
}

// mergeLeagueHistory adds newly seen matches (older ones are never rewritten)
// and returns the full list, newest first.
func mergeLeagueHistory(existing, fresh []leagueMatch) []leagueMatch {
	freshByID := make(map[int64]leagueMatch, len(fresh))
	for _, m := range fresh {
		if m.ID != 0 {
			freshByID[m.ID] = m
		}
	}
	seen := make(map[int64]bool, len(existing))
	out := make([]leagueMatch, 0, len(existing)+len(fresh))
	for _, m := range existing {
		if m.ID == 0 || seen[m.ID] {
			continue
		}
		seen[m.ID] = true
		// Upgrades a saved game stored without a full scoreboard or with the
		// old millisecond duration, without touching complete rows.
		if f, ok := freshByID[m.ID]; ok && (len(f.Players) > len(m.Players) || (m.Duration > 100000 && f.Duration <= 100000) || (leagueMatchHasScore(f) && !leagueMatchHasScore(m))) {
			m = f
		}
		out = append(out, m)
	}
	for _, m := range fresh {
		if m.ID == 0 || seen[m.ID] {
			continue
		}
		seen[m.ID] = true
		out = append(out, m)
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].At > out[j].At })
	if len(out) > leagueMaxHistory {
		out = out[:leagueMaxHistory]
	}
	return out
}

// leagueParseMatches normalises the game list from the client's match history
// endpoint. Games without an identifiable local player are skipped because
// there is no honest way to say which champion "you" played.
func leagueParseMatches(games any, me leagueYou, accountID, puuid string, champs map[int]leagueChampion) []leagueMatch {
	var out []leagueMatch
	for _, raw := range asList(games) {
		g := asMap(raw)
		if g == nil {
			continue
		}
		id := int64(asFloat(g["gameId"]))
		if id == 0 {
			continue
		}
		participants := asList(g["participants"])
		identities := asList(g["participantIdentities"])
		if len(participants) == 0 || (len(identities) == 0 && len(participants) < 2) {
			continue
		}
		names := map[int]string{}
		puuids := map[int]string{}
		mePID := 0
		// Some client versions put the player block inside each participant
		// instead of a separate participantIdentities list.
		identityRows := identities
		if len(identityRows) == 0 {
			for _, rawP := range participants {
				p := asMap(rawP)
				if p == nil {
					continue
				}
				player := asMap(p["player"])
				if player == nil {
					player = asMap(p["identity"])
				}
				if player != nil {
					identityRows = append(identityRows, map[string]any{"participantId": p["participantId"], "player": player})
				}
			}
		}
		for _, rawID := range identityRows {
			idRow := asMap(rawID)
			if idRow == nil {
				continue
			}
			pid := asInt(idRow["participantId"])
			player := asMap(idRow["player"])
			if player == nil {
				player = asMap(idRow["identity"])
			}
			if player == nil {
				continue
			}
			if pu := str(player["puuid"]); pu != "" {
				puuids[pid] = pu
			}
			name := strings.TrimSpace(str(player["gameName"]))
			tag := strings.TrimSpace(str(player["tagLine"]))
			if name == "" {
				name = strings.TrimSpace(str(player["summonerName"]))
			}
			if name == "" {
				name = strings.TrimSpace(str(player["displayName"]))
			}
			if tag == "" && strings.Contains(name, "#") {
				if i := strings.LastIndex(name, "#"); i > 0 {
					name, tag = name[:i], name[i+1:]
				}
			}
			if name != "" {
				if tag != "" && !strings.Contains(name, "#") {
					name += "#" + tag
				}
				names[pid] = name
			}
			if mePID == 0 {
				acc := str(player["accountId"])
				cur := str(player["currentAccountId"])
				p := str(player["puuid"])
				if (accountID != "" && ((acc != "" && acc == accountID) || (cur != "" && cur == accountID))) || (puuid != "" && p != "" && p == puuid) {
					mePID = pid
				}
			}
		}
		if mePID == 0 {
			continue
		}
		type teamWin struct {
			win bool
			set bool
		}
		teamWins := map[int]teamWin{}
		for _, rawT := range asList(g["teams"]) {
			t := asMap(rawT)
			win := strings.EqualFold(str(t["win"]), "Win") || t["win"] == true
			teamWins[asInt(t["teamId"])] = teamWin{win: win, set: true}
		}
		qid := asInt(g["queueId"])
		mode := str(g["gameMode"])
		queue := leagueQueueName(qid, mode)
		dur := asInt(g["gameDuration"])
		if dur > 100000 {
			// Newer clients report gameDuration in milliseconds.
			dur = dur / 1000
		}
		m := leagueMatch{
			ID:       id,
			At:       int64(asFloat(g["gameCreation"])),
			Duration: dur,
			Queue:    queue,
			GameMode: strings.ToUpper(mode),
			QueueID:  qid,
			Family:   leagueModeFamily(qid, mode, "", queue),
		}
		for _, rawP := range participants {
			p := asMap(rawP)
			pid := asInt(p["participantId"])
			stats := asMap(p["stats"])
			champID := asInt(p["championId"])
			row := leaguePlayer{
				ChampionID: champID,
				Champion:   leagueChampName(champs, champID),
				Roles:      leagueChampRoles(champs, champID),
				Name:       names[pid],
				Puuid:      puuids[pid],
				Team:       asInt(p["teamId"]),
				Kills:      asInt(stats["kills"]),
				Deaths:     asInt(stats["deaths"]),
				Assists:    asInt(stats["assists"]),
				Level:      leagueStatInt(stats, "champLevel", "level"),
				Damage:     leagueStatInt(stats, "totalDamageDealtToChampions", "damageDealtToChampions", "totalDamageDealt"),
				Gold:       leagueStatInt(stats, "goldEarned", "gold"),
				CS:         leagueStatInt(stats, "totalMinionsKilled", "minionsKilled") + leagueStatInt(stats, "neutralMinionsKilled", "neutralMinions"),
				Vision:     leagueStatInt(stats, "visionScore", "visionScoreAdvanced", "wardsPlaced"),
				Position:   leaguePositionName(p["individualPosition"], p["teamPosition"], p["role"], p["lane"]),
			}
			if pid == mePID {
				row.Local = true
				m.Champion = row.Champion
				m.ChampID = champID
				m.Kills, m.Deaths, m.Assists, m.Level = row.Kills, row.Deaths, row.Assists, row.Level
				m.KDA = leagueMatchKDA(row.Kills, row.Deaths, row.Assists)
				if tw, ok := teamWins[row.Team]; ok && tw.set {
					m.Win = tw.win
				} else {
					m.Win = stats["win"] == true
				}
				m.Damage = row.Damage
				m.Gold = row.Gold
				m.CS = row.CS
				m.Vision = row.Vision
				m.Spree = asInt(stats["largestKillingSpree"])
				m.DoubleKills = asInt(stats["doubleKills"])
				m.TripleKills = asInt(stats["tripleKills"])
				m.QuadraKills = asInt(stats["quadraKills"])
				m.PentaKills = asInt(stats["pentaKills"])
				m.FirstBlood = stats["firstBloodKill"] == true
				for i := 0; i <= 6; i++ {
					if item := asInt(stats["item"+strconv.Itoa(i)]); item > 0 {
						m.Items = append(m.Items, item)
					}
				}
			}
			m.Players = append(m.Players, row)
		}
		if m.Champion == "" {
			continue
		}
		// MVP (best on the winning team) and SVP (best on the losing team)
		// come from the transparent performance score in
		// league_history_awards.go, not from raw KDA.
		leagueMarkAwards(m.Players, m.Win)
		if m.At == 0 {
			m.At = time.Now().UnixMilli()
		}
		out = append(out, m)
	}
	return out
}

// leagueHistoryPage is how many games one match history request returns.
const leagueHistoryPage = 20

// leagueHistoryGames pulls the game list out of a match history reply. The
// product endpoint nests it under games.games; older shapes sit at the top.
func leagueHistoryGames(v any) ([]any, bool) {
	root := asMap(v)
	if root == nil {
		return nil, false
	}
	if block := asMap(root["games"]); block != nil {
		if list, ok := block["games"].([]any); ok {
			return list, true
		}
		return nil, false
	}
	if list, ok := root["games"].([]any); ok {
		return list, true
	}
	return nil, false
}

// leagueFetchHistory pulls recent games from the client's match history,
// page by page, newest first. It stops on the first page that is already
// saved, so a full store does not re-read the whole history every sync.
func (s *leagueStore) fetchHistory(ctx context.Context, port, password string, me leagueYou, accountID, puuid string, champs map[int]leagueChampion) ([]leagueMatch, error) {
	known := map[int64]bool{}
	for _, m := range readLeagueHistory() {
		known[m.ID] = true
	}
	var all []any
	var firstErr error
	for page := 0; page < leagueMaxHistory/leagueHistoryPage; page++ {
		beg := page * leagueHistoryPage
		end := beg + leagueHistoryPage - 1
		v, err := s.get(ctx, port, password, fmt.Sprintf("/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=%d&endIndex=%d", beg, end))
		if err != nil {
			if page == 0 {
				firstErr = err
			}
			break
		}
		list, ok := leagueHistoryGames(v)
		if !ok {
			if page == 0 {
				firstErr = errLeagueNotFound
			}
			break
		}
		all = append(all, list...)
		if len(list) < leagueHistoryPage {
			break
		}
		saved := 0
		for _, raw := range list {
			if g := asMap(raw); g != nil && known[int64(asFloat(g["gameId"]))] {
				saved++
			}
		}
		if saved == len(list) {
			break
		}
	}
	if len(all) == 0 {
		return nil, firstErr
	}
	rows := leagueParseMatches(all, me, accountID, puuid, champs)
	byID := map[int64]leagueMatch{}
	order := make([]int64, 0, len(rows))
	for _, r := range rows {
		if r.ID == 0 {
			continue
		}
		if _, dup := byID[r.ID]; dup {
			continue
		}
		byID[r.ID] = r
		order = append(order, r.ID)
	}
	// The list endpoint can return players without their stat lines. Fetch
	// the full record for those games (newest first, capped per sync so one
	// sync stays quick); the rest are picked up on later syncs or by the
	// saved-history enrichment in syncHistory.
	seenID := map[int64]bool{}
	fetched := 0
	// Games the list did not describe at all come first so no playable
	// history entry is dropped, then the ones listed without stat lines.
	for pass := 0; pass < 2; pass++ {
		for _, raw := range all {
			g := asMap(raw)
			id := int64(asFloat(g["gameId"]))
			if id == 0 || seenID[id] {
				continue
			}
			row, ok := byID[id]
			if pass == 0 && ok {
				continue
			}
			if pass == 1 && ok && leagueMatchHasScore(row) {
				continue
			}
			if fetched >= 8 {
				continue
			}
			full, err := s.getMap(ctx, port, password, fmt.Sprintf("/lol-match-history/v1/games/%d", id))
			if err != nil {
				continue
			}
			fetched++
			seenID[id] = true
			if more := leagueParseMatches([]any{full}, me, accountID, puuid, champs); len(more) == 1 && len(more[0].Players) >= 2 {
				if !ok {
					order = append(order, id)
				}
				byID[id] = more[0]
			}
		}
	}
	out := make([]leagueMatch, 0, len(order))
	for _, id := range order {
		if m, ok := byID[id]; ok && len(m.Players) >= 2 {
			out = append(out, m)
		}
	}
	return out, nil
}

// leagueFriendActivity turns an LCU friend's status into the same State /
// Mode / Map words the Live page uses, with GameLabel ("In game · ARAM ·
// Ornn") as the fallback when the structured fields are empty.
func leagueFriendActivity(lf leagueFriend) (state, mode, champ string) {
	// The client keeps a stale GameLabel on people who went offline; an
	// offline friend is just Offline whatever the label still says.
	if !lf.Online && !lf.InGame {
		return "Offline", "", ""
	}
	label := strings.TrimSpace(lf.GameLabel)
	parts := strings.Split(label, " · ")
	head := strings.ToLower(strings.TrimSpace(label))
	switch {
	case strings.HasPrefix(head, "in game"):
		state = "In game"
	case strings.HasPrefix(head, "in champ select"):
		state = "In champ select"
	case strings.HasPrefix(head, "in queue"):
		state = "In queue"
	case strings.HasPrefix(head, "in lobby"), strings.HasPrefix(head, "hosting"):
		state = "In lobby"
	case strings.HasPrefix(head, "left a game"):
		state = ""
	case lf.Away:
		state = "Away"
	case lf.Online:
		state = "Online"
	default:
		state = "Offline"
	}
	// The client's structured gameStatus is the fallback when the label is
	// missing or still says "online": a friend who is inGame is in a game even
	// if the label has not caught up.
	if state == "" && lf.InGame {
		state = "In game"
	}
	if lf.Online && (state == "" || state == "Online" || state == "Away") {
		switch leagueGameKind(lf.Game) {
		case "ingame":
			state = "In game"
		case "championselect":
			state = "In champ select"
		case "inqueue":
			state = "In queue"
		case "hostinggame", "lobby":
			state = "In lobby"
		}
	}
	mode = strings.TrimSpace(lf.Queue)
	champ = strings.TrimSpace(lf.Champion)
	if state == "In game" && len(parts) >= 2 {
		if mode == "" {
			mode = strings.TrimSpace(parts[1])
		}
		if champ == "" && len(parts) >= 3 {
			champ = strings.TrimSpace(parts[2])
		}
	} else if (state == "In champ select" || state == "In queue" || state == "In lobby") && mode == "" && len(parts) >= 2 {
		mode = strings.TrimSpace(parts[1])
	}
	return state, mode, champ
}

// leagueMergeFriendStatus folds the League client's friend list into the Riot
// presence friend cards. Friends only the League client knows about are added
// while they are online, so nothing is lost when Riot presence lags behind.
// leagueFriendRankLabel is a friend's rank with LP when the client knows it.
func leagueFriendRankLabel(lf leagueFriend) string {
	if lf.Rank == "" {
		return ""
	}
	if lf.LP > 0 {
		return lf.Rank + " · " + strconv.Itoa(lf.LP) + " LP"
	}
	return lf.Rank
}

func leagueMergeFriendStatus(friends []friend, lcu []leagueFriend) []friend {
	return leagueMergeFriendStatusWithRiotPresence(friends, lcu, false)
}

// leagueMergePartyStatus enriches verified party rows without adding LCU-only
// friends, which belong in the friend list rather than Your Lobby.
func leagueMergePartyStatus(party []friend, lcu []leagueFriend, riotFresh bool) []friend {
	partyCount := len(party)
	merged := leagueMergeFriendStatusWithRiotPresence(party, lcu, riotFresh)
	if len(merged) > partyCount {
		return merged[:partyCount]
	}
	return merged
}

func leagueMergeFriendStatusWithRiotPresence(friends []friend, lcu []leagueFriend, riotFresh bool) []friend {
	if len(lcu) == 0 {
		return friends
	}
	byPUUID := map[string]int{}
	byName := map[string]int{}   // "name#tag" -> index
	byBare := map[string][]int{} // bare name -> every friend with that name
	for i, f := range friends {
		if f.PUUID != "" {
			byPUUID[strings.ToLower(f.PUUID)] = i
		}
		if f.Name != "" {
			byName[strings.ToLower(f.Name+"#"+f.Tag)] = i
			byBare[strings.ToLower(f.Name)] = append(byBare[strings.ToLower(f.Name)], i)
			if f.Tag == "" {
				byName[strings.ToLower(f.Name)] = i
			}
		}
	}
	// Riot presence can spell the League product "league_of_legends" rather
	// than "league"; both are the League client's rows.
	isLeagueProduct := func(p string) bool {
		p = strings.ToLower(strings.TrimSpace(p))
		return p == "" || p == "league" || leagueProduct(p)
	}
	for _, lf := range lcu {
		if lf.Puuid == "" && lf.Name == "" {
			continue
		}
		idx, found := -1, false
		if lf.Puuid != "" {
			idx, found = byPUUID[strings.ToLower(lf.Puuid)]
		}
		if !found && lf.Name != "" {
			if i, ok := byName[strings.ToLower(lf.Name+"#"+lf.Tag)]; ok {
				idx, found = i, true
			} else if lf.Tag == "" {
				// Client row without a tag: only match a Riot friend when the
				// name is unique, so two people sharing a name are never mixed up.
				if list := byBare[strings.ToLower(lf.Name)]; len(list) == 1 {
					idx, found = list[0], true
				}
			} else if list := byBare[strings.ToLower(lf.Name)]; len(list) == 1 && friends[list[0]].Tag == "" {
				// Riot presence often carries no tag while the client does.
				idx, found = list[0], true
			}
		}
		state, mode, champ := leagueFriendActivity(lf)
		if !found {
			if state == "" || state == "Offline" {
				continue
			}
			row := friend{
				Name: lf.Name, Tag: lf.Tag, PUUID: lf.Puuid, Product: "league",
				State: state, Mode: mode, Map: champ, Champion: champ,
				PartySize: lf.PartySize, MaxParty: lf.MaxParty,
				Rank: leagueFriendRankLabel(lf), Level: lf.Level, Card: leagueProfileIconPath(lf.Icon),
			}
			friends = append(friends, row)
			byPUUID[strings.ToLower(lf.Puuid)] = len(friends) - 1
			continue
		}
		f := &friends[idx]
		if f.You || f.Owner {
			continue
		}
		if riotFresh && strings.TrimSpace(f.State) != "" {
			// Fresh Riot presence is the current status for League, TFT, and
			// other Riot friends. The League client may still carry an older
			// game label; use it only to fill profile details, not activity.
			if f.Level == 0 {
				f.Level = lf.Level
			}
			if f.Rank == "" {
				f.Rank = leagueFriendRankLabel(lf)
			}
			if f.Card == "" && lf.Icon > 0 {
				f.Card = leagueProfileIconPath(lf.Icon)
			}
			continue
		}
		active := state == "In game" || state == "In champ select" || state == "In queue" || state == "In lobby"
		if active {
			// The League client is the source of truth for League activity.
			f.Product = "league"
			f.State = state
			if mode != "" {
				f.Mode = mode
			}
			f.Map = champ
			f.Champion = champ
			f.Idle = false
			if lf.PartySize > 0 {
				f.PartySize, f.MaxParty = lf.PartySize, lf.MaxParty
			} else if lf.MaxParty > 0 && f.PartySize > 0 {
				f.MaxParty = lf.MaxParty
			}
			if label := leagueFriendRankLabel(lf); label != "" {
				f.Rank = label
			}
			if f.Level == 0 {
				f.Level = lf.Level
			}
			if lf.Icon > 0 {
				f.Card = leagueProfileIconPath(lf.Icon)
			}
			continue
		}
		if isLeagueProduct(f.Product) {
			// The League client is the best source for League activity, but
			// its friend row can lag behind and say outOfGame while Riot
			// presence already knows about a match. Never flatten an active
			// state into plain Online just because the client has no game.
			current := strings.ToLower(strings.TrimSpace(f.State))
			switch current {
			case "", "online", "in game", "in queue", "in lobby", "in champ select", "away":
				active := state == "In game" || state == "In champ select" || state == "In queue" || state == "In lobby"
				kept := !active && (current == "in game" || current == "in queue" || current == "in lobby" || current == "in champ select")
				if active {
					f.State = state
					f.Mode, f.Map, f.Champion = mode, "", ""
					if state == "In game" || state == "In champ select" {
						f.Map, f.Champion = champ, champ
					}
				} else if !kept {
					switch {
					case state == "Away":
						f.State = "Away"
					case state == "Offline" && !lf.Online:
						f.State = "Offline"
					case lf.Online || state == "Online":
						f.State = "Online"
					default:
						f.State = "Offline"
					}
					f.Mode, f.Map, f.Champion = "", "", ""
					if lf.Away && f.State == "Online" {
						f.State = "Away"
					}
				}
			}
			if lf.Online && f.Level == 0 {
				f.Level = lf.Level
			}
			if label := leagueFriendRankLabel(lf); label != "" {
				f.Rank = label
			}
			// The League summoner icon is the right picture for a League
			// friend even when Riot presence already supplied a card.
			if lf.Icon > 0 {
				f.Card = leagueProfileIconPath(lf.Icon)
			}
		}
	}
	return friends
}

// leagueSync saves any new games. It is throttled so the three-second poll
// does not hammer the client.
func (s *leagueStore) syncHistory(ctx context.Context, port, password string, me leagueYou, accountID, puuid string, champs map[int]leagueChampion) []leagueMatch {
	s.mu.Lock()
	due := time.Since(s.histAt) > leagueSyncEvery || s.histAt.IsZero()
	if due {
		s.histAt = time.Now()
	}
	s.mu.Unlock()
	if !due {
		return readLeagueHistory()
	}
	fresh, err := s.fetchHistory(ctx, port, password, me, accountID, puuid, champs)
	if err != nil {
		return readLeagueHistory()
	}
	saved := readLeagueHistory()
	merged := mergeLeagueHistory(saved, fresh)
	// Saved games stored before the stat enrichment (or listed without stats)
	// are filled in from their full record a few at a time, newest first.
	// Games that already have a scoreboard are never re-fetched.
	changed := len(fresh) > 0
	if len(merged) > 0 {
		refreshed := 0
		for i := range merged {
			if refreshed >= 4 {
				break
			}
			if merged[i].ID == 0 || leagueMatchHasScore(merged[i]) {
				continue
			}
			full, err := s.getMap(ctx, port, password, fmt.Sprintf("/lol-match-history/v1/games/%d", merged[i].ID))
			if err != nil {
				continue
			}
			refreshed++
			if more := leagueParseMatches([]any{full}, me, accountID, puuid, champs); len(more) == 1 && len(more[0].Players) >= 2 && leagueMatchHasScore(more[0]) {
				merged[i] = more[0]
				changed = true
			}
		}
	}
	// Premade parties are derived from the saved matches themselves (the LCU
	// payload has no party ids); unchanged rows are left untouched.
	leagueMarkParties(merged)
	if changed || len(fresh) > 0 {
		writeLeagueHistory(merged)
	}
	return merged
}

// leaguePositionName picks a readable lane label from the position fields the
// match APIs use.
func leaguePositionName(values ...any) string {
	for _, v := range values {
		switch strings.ToUpper(strings.TrimSpace(str(v))) {
		case "TOP":
			return "TOP"
		case "JUNGLE":
			return "JUNGLE"
		case "MIDDLE", "MID":
			return "MID"
		case "BOTTOM", "ADC":
			return "BOT"
		case "UTILITY", "SUPPORT":
			return "SUPPORT"
		}
	}
	return ""
}

// leagueStatsFrom builds the summary tiles, champion table and mode split.
func leagueStatsFrom(rows []leagueMatch, champs map[int]leagueChampion) leagueStats {
	st := leagueStats{Games: len(rows), Champions: []leagueChampStat{}, Modes: []leagueModeStat{}}
	if len(rows) == 0 {
		return st
	}
	totalK, totalD, totalA := 0, 0, 0
	byChamp := map[int]*leagueChampStat{}
	byMode := map[string]*leagueModeStat{}
	form := make([]byte, 0, 5)
	for i, m := range rows {
		if m.Win {
			st.Wins++
			if i < 5 {
				form = append(form, 'W')
			}
		} else if i < 5 {
			form = append(form, 'L')
		}
		totalK += m.Kills
		totalD += m.Deaths
		totalA += m.Assists
		c, ok := byChamp[m.ChampID]
		if !ok {
			c = &leagueChampStat{ChampionID: m.ChampID, Champion: m.Champion}
			byChamp[m.ChampID] = c
		}
		c.Games++
		if m.Win {
			c.Wins++
		}
		c.KDA += float64(m.Kills+m.Assists) / float64(leagueMaxInt(m.Deaths, 1))
		if m.At > c.LastAt {
			c.LastAt = m.At
		}
		if c.Champion == "" || strings.HasPrefix(c.Champion, "Champion ") {
			c.Champion = leagueChampName(champs, m.ChampID)
		}
		label := m.Queue
		if label == "" {
			label = leagueModeLabel(m.QueueID, m.GameMode, "")
		}
		ms, ok := byMode[label]
		if !ok {
			ms = &leagueModeStat{Mode: label}
			byMode[label] = ms
		}
		ms.Games++
		if m.Win {
			ms.Wins++
		}
	}
	st.WinRate = int(float64(st.Wins)*100/float64(st.Games) + 0.5)
	st.KDA = float64(totalK+totalA) / float64(leagueMaxInt(totalD, 1))
	st.Form = string(form)
	// Current streak from the newest match backwards.
	if len(rows) > 0 {
		first := rows[0].Win
		n := 0
		for _, m := range rows {
			if m.Win != first {
				break
			}
			n++
		}
		st.StreakN = n
		if first {
			st.Streak = fmt.Sprintf("%d win streak", n)
		} else {
			st.Streak = fmt.Sprintf("%d loss streak", n)
		}
	}
	for _, c := range byChamp {
		c.WinRate = int(float64(c.Wins)*100/float64(c.Games) + 0.5)
		c.KDA = c.KDA / float64(c.Games)
		c.Roles = leagueChampRoles(champs, c.ChampionID)
		st.Champions = append(st.Champions, *c)
	}
	sort.SliceStable(st.Champions, func(i, j int) bool {
		if st.Champions[i].Games != st.Champions[j].Games {
			return st.Champions[i].Games > st.Champions[j].Games
		}
		return st.Champions[i].LastAt > st.Champions[j].LastAt
	})
	for _, ms := range byMode {
		ms.WinRate = int(float64(ms.Wins)*100/float64(ms.Games) + 0.5)
		st.Modes = append(st.Modes, *ms)
	}
	sort.SliceStable(st.Modes, func(i, j int) bool { return st.Modes[i].Games > st.Modes[j].Games })
	return st
}

// leagueInsightsFrom writes the same kind of plain coach notes the Valorant
// side has, using only what the saved League games can support.
func leagueInsightsFrom(st leagueStats) []leagueInsight {
	var out []leagueInsight
	if st.Games == 0 {
		return out
	}
	if len(st.Champions) > 0 {
		top := st.Champions[0]
		out = append(out, leagueInsight{
			Title:  fmt.Sprintf("Most played: %s", top.Champion),
			Detail: fmt.Sprintf("%d %s, %d%% wins, %.1f KDA.", top.Games, leaguePlural(top.Games, "game", "games"), top.WinRate, top.KDA),
			Tone:   "info",
		})
		best := top
		for _, c := range st.Champions {
			if c.Games >= 2 && (c.WinRate > best.WinRate || (c.WinRate == best.WinRate && c.Games > best.Games)) {
				best = c
			}
		}
		if best.WinRate >= 55 && best.Champion != top.Champion {
			out = append(out, leagueInsight{
				Title:  fmt.Sprintf("Strong pick: %s", best.Champion),
				Detail: fmt.Sprintf("%d%% wins over %d games. Worth locking in when the team needs it.", best.WinRate, best.Games),
				Tone:   "good",
			})
		} else if best.WinRate >= 55 && best.Games >= 3 {
			out = append(out, leagueInsight{
				Title:  fmt.Sprintf("Strong pick: %s", best.Champion),
				Detail: fmt.Sprintf("%d%% wins over %d games.", best.WinRate, best.Games),
				Tone:   "good",
			})
		}
	}
	for _, c := range st.Champions {
		if c.Games >= 3 && c.WinRate <= 35 {
			out = append(out, leagueInsight{
				Title:  fmt.Sprintf("Tough run on %s", c.Champion),
				Detail: fmt.Sprintf("%d%% wins over %d games. A different pick may serve you better right now.", c.WinRate, c.Games),
				Tone:   "bad",
			})
			break
		}
	}
	for _, m := range st.Modes {
		if m.Games >= 2 {
			out = append(out, leagueInsight{
				Title:  fmt.Sprintf("%s: %d of %d", m.Mode, m.Wins, m.Games),
				Detail: fmt.Sprintf("%d%% win rate in %s.", m.WinRate, m.Mode),
				Tone:   toneForRate(m.WinRate),
			})
			break
		}
	}
	out = append(out, leagueInsight{
		Title:  fmt.Sprintf("%d %s saved", st.Games, leaguePlural(st.Games, "game", "games")),
		Detail: fmt.Sprintf("Overall %d%% wins, %.1f KDA.", st.WinRate, st.KDA),
		Tone:   toneForRate(st.WinRate),
	})
	if len(out) > 5 {
		out = out[:5]
	}
	return out
}

func toneForRate(rate int) string {
	if rate >= 55 {
		return "good"
	}
	if rate <= 45 {
		return "bad"
	}
	return "info"
}

// leagueSuggestForPicks recommends champions during champion select. It mixes
// your own record on each champion with what the team still lacks.
func leagueSuggestForPicks(st leagueStats, team []leaguePlayer, benchIDs []int, champs map[int]leagueChampion, mastery map[int]int) []leaguePick {
	seen := map[int]bool{}
	var out []leaguePick
	add := func(id int, reason string, rate, games int) {
		if id <= 0 || seen[id] {
			return
		}
		name := leagueChampName(champs, id)
		if name == "" {
			return
		}
		seen[id] = true
		out = append(out, leaguePick{ChampionID: id, Champion: name, Reason: reason, WinRate: rate, Games: games})
	}
	// 1. Your best record first (at least two games, 50% or better), then the
	// most played.
	for _, c := range st.Champions {
		if c.Games >= 2 && c.WinRate >= 50 {
			add(c.ChampionID, fmt.Sprintf("Your record: %d%% wins in %d games", c.WinRate, c.Games), c.WinRate, c.Games)
		}
	}
	for _, c := range st.Champions {
		if len(out) >= 4 {
			break
		}
		add(c.ChampionID, fmt.Sprintf("You play %s most (%d games)", c.Champion, c.Games), c.WinRate, c.Games)
	}
	// 2. Role gap. If nobody on the team has a tank or a support, say so with
	// the best matching champion you have played.
	hasRole := map[string]bool{}
	for _, p := range team {
		if p.ChampionID <= 0 {
			continue
		}
		for _, r := range leagueChampRoles(champs, p.ChampionID) {
			hasRole[strings.ToUpper(r)] = true
		}
	}
	needRoles := []string{}
	if !hasRole["TANK"] {
		needRoles = append(needRoles, "TANK")
	}
	if !hasRole["SUPPORT"] && !hasRole["MAGE"] {
		needRoles = append(needRoles, "SUPPORT")
	}
	for _, role := range needRoles {
		best := 0
		bestScore := -1.0
		for _, c := range st.Champions {
			ok := false
			for _, r := range c.Roles {
				if strings.EqualFold(r, role) {
					ok = true
				}
			}
			if !ok {
				continue
			}
			score := float64(c.WinRate) + float64(leagueMinInt(c.Games, 10))*2
			if score > bestScore {
				best, bestScore = c.ChampionID, score
			}
		}
		if best > 0 {
			add(best, fmt.Sprintf("Your team has no %s yet", strings.ToLower(role)), 0, 0)
			continue
		}
		// Nothing in your own history fits the gap, so offer the bench pick.
		for _, id := range benchIDs {
			fits := false
			for _, r := range leagueChampRoles(champs, id) {
				if strings.EqualFold(r, role) {
					fits = true
				}
			}
			if !fits {
				continue
			}
			reason := fmt.Sprintf("Your team has no %s yet", strings.ToLower(role))
			if lvl := mastery[id]; lvl > 0 {
				reason += fmt.Sprintf(", mastery %d", lvl)
			}
			add(id, reason, 0, 0)
			break
		}
	}
	// 3. Bench champions you know.
	for _, id := range benchIDs {
		if len(out) >= 6 {
			break
		}
		lvl := mastery[id]
		if lvl > 0 {
			add(id, fmt.Sprintf("On the bench, mastery %d", lvl), 0, 0)
		}
	}
	if len(out) > 6 {
		out = out[:6]
	}
	return out
}

type leagueRiotRead struct {
	party, friends []friend
	at             time.Time
	fresh, open    bool
}

type leagueFriendsRead struct {
	list any
	err  error
}

// leagueRead is the whole snapshot for /api/league/state.
func leagueRead(ctx context.Context) leagueSnapshot {
	now := time.Now()
	snap := leagueSnapshot{
		History: []leagueMatch{},
		Party:   []friend{}, Friends: []friend{}, Ranked: leagueRanked{Entries: []leagueRankEntry{}}, Now: now.UnixMilli(),
		ReadAt:     now.UTC().Format(time.RFC3339),
		PresenceAt: now.UTC().Format(time.RFC3339),
	}
	port, password, lockOK := leagueLockfile()
	// Riot presence (friends and your lobby) starts right away, in parallel
	// with the League client reads, on its own deadline. It is the source of
	// "In game" for the Friends list and must never wait behind a slow
	// League client call.
	riotCh := make(chan leagueRiotRead, 1)
	go func() {
		p, f, at, fresh, open := leagueRiotLobbyRead(context.WithoutCancel(ctx))
		riotCh <- leagueRiotRead{party: p, friends: f, at: at, fresh: fresh, open: open}
	}()
	// The League client's own friend list also starts immediately with a
	// deadline of its own, so a slow gameflow or history call cannot leave
	// it unread when the request budget runs out.
	var lcuFriendsCh chan leagueFriendsRead
	if lockOK {
		lcuFriendsCh = make(chan leagueFriendsRead, 1)
		go func() {
			fctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
			defer cancel()
			var list any
			var err error
			for _, path := range []string{"/lol-chat/v1/friends", "/lol-chat/v2/friends"} {
				list, err = lolStore.get(fctx, port, password, path)
				if err == nil {
					break
				}
				if !errors.Is(err, errLeagueNotFound) {
					// A real failure on v1 (timeout, connection) should not be
					// retried blindly against v2; fall through to it anyway
					// only when the endpoint itself is missing.
					break
				}
			}
			lcuFriendsCh <- leagueFriendsRead{list: list, err: err}
		}()
	}
	champs := lolStore.championsSnapshot()
	me := leagueYou{}
	accountID := ""
	masteryLevels := map[int]int{}
	var leagueFriends []leagueFriend
	snap.LeagueOpen = lockOK
	if !lockOK {
		snap.Error = "League client is not open"
	} else {
		// The lockfile is there, so the client is open. Summoner, gameflow,
		// rank, mastery, friends and history are read independently: a slow
		// gameflow session must not hide the data the client already
		// answered, and must not make the client look closed.
		answered := false
		if v, err := lolStore.getMap(ctx, port, password, "/lol-summoner/v1/current-summoner"); err == nil {
			answered = true
			me = leagueYouFrom(v)
			accountID = str(v["accountId"])
			if accountID == "" {
				accountID = str(v["currentAccountId"])
			}
		}
		champs = lolStore.champions(ctx, port, password)
		// The profile background is a skin id on the client profile; resolve
		// it to splash art and keep it on the saved snapshot so the LOLVET
		// profile still shows the background when the client is closed.
		if me.backgroundSkinID == 0 {
			if chat, err := lolStore.getMap(ctx, port, password, "/lol-chat/v1/me"); err == nil {
				me.backgroundSkinID = leagueYouBackgroundID(chat)
				if me.Icon == 0 {
					me.Icon = asInt(chat["icon"])
				}
			}
		}
		if me.backgroundSkinID > 0 {
			cat := lolStore.skinCatalog(ctx, port, password, champs)
			if sk, ok := cat[me.backgroundSkinID]; ok {
				if sk.Splash != "" {
					me.Background = leagueAssetPath(sk.Splash)
				} else if c, ok := champs[sk.ChampionID]; ok {
					me.Background = leagueDDChampArt(ctx, c.Alias, "splash", me.backgroundSkinID%1000)
				}
			}
		}
		session, serr := lolStore.getMap(ctx, port, password, "/lol-gameflow/v1/session")
		if serr == nil {
			answered = true
			snap.Phase = str(session["phase"])
			snap.PhaseLabel = leaguePhaseLabel(snap.Phase)
			gd := asMap(session["gameData"])
			if gd != nil {
				if q := asMap(gd["queue"]); q != nil {
					snap.QueueID = asInt(q["id"])
					snap.GameMode = strings.ToUpper(str(q["type"]))
				}
				if m := asMap(gd["map"]); m != nil {
					snap.Map = str(m["name"])
				}
			}
			// Before a game starts the queue sits in the lobby, not in gameData.
			switch snap.Phase {
			case "Lobby", "Matchmaking", "ReadyCheck", "ChampSelect", "CheckedIntoTournament", "GameStart", "InProgress", "Reconnect", "TerminatedInError":
				if lobby, err := lolStore.getMap(ctx, port, password, "/lol-lobby/v2/lobby"); err == nil {
					snap.Lobby = leagueLobbyFrom(lobby, champs, me)
					if snap.Lobby != nil {
						if snap.QueueID == 0 && snap.Lobby.QueueID > 0 {
							snap.QueueID = snap.Lobby.QueueID
						}
						if snap.Lobby.Mode != "" && snap.GameMode == "" {
							snap.GameMode = snap.Lobby.Mode
						}
						if snap.Map == "" {
							snap.Map = snap.Lobby.Map
						}
					}
				}
			}
			switch snap.Phase {
			case "ChampSelect":
				if cs, err := lolStore.getMap(ctx, port, password, "/lol-champ-select/v1/session"); err == nil {
					snap.ChampSelect = leagueChampSelectFrom(cs, me, champs, lolStore.summonerNames(ctx, port, password, cs))
					leagueRememberBench(snap.ChampSelect.Bench)
				}
			case "InProgress", "GameStart", "Reconnect":
				if live := lolStore.liveRead(ctx, champs, me); live != nil && live.OK {
					live.Bench = leagueBenchFor(live.Bench, live.AramLike)
					snap.Live = live
					if snap.Map == "" {
						snap.Map = live.Map
					}
					if snap.GameMode == "" && live.Mode != "" {
						snap.GameMode = strings.ToUpper(live.Mode)
					}
				} else {
					snap.Game = leagueGameFrom(gd, snap.QueueID, champs, me)
					if snap.Map == "" && snap.Game != nil {
						snap.Map = snap.Game.Map
					}
					if snap.Game != nil {
						label := strings.ToUpper(snap.GameMode + " " + snap.Game.Mode + " " + snap.Game.Queue)
						if snap.QueueID == 2500 || strings.Contains(label, "ARAM") || strings.Contains(label, "MAYHEM") {
							snap.Game.Bench = leagueBenchFor(snap.Game.Bench, true)
						}
					}
				}
			}
			snap.Queue = leagueQueueName(snap.QueueID, snap.GameMode)
			snap.ModeLabel = leagueModeLabel(snap.QueueID, snap.GameMode, snap.Queue)
		}
		// The summoner is filled whatever the gameflow session did.
		snap.You = me

		// Rank, mastery and the LP log only exist in the League client.
		if rv, err := lolStore.get(ctx, port, password, "/lol-ranked/v1/current-ranked-stats"); err == nil {
			answered = true
			snap.Ranked = leagueRankedFrom(rv)
			snap.LpLog = lolStore.trackRanked(rv, snap.Ranked)
		} else {
			snap.LpLog = leagueLpLog()
		}
		masteryAll := lolStore.masteries(ctx, port, password, me.Summoner, champs)
		masList := make([]leagueMastery, 0, len(masteryAll))
		for id, m := range masteryAll {
			masteryLevels[id] = m.Level
			masList = append(masList, m)
		}
		sort.Slice(masList, func(i, j int) bool {
			if masList[i].Points != masList[j].Points {
				return masList[i].Points > masList[j].Points
			}
			return masList[i].Level > masList[j].Level
		})
		if len(masList) > 12 {
			masList = masList[:12]
		}
		snap.Masteries = masList

		// The League client's friend list adds rank and LP to the Watch page.
		// What the Friends and Seen pages show comes from Valvet's own Riot
		// Client reader below, exactly like /api/state.
		if lcuFriendsCh != nil {
			if res := <-lcuFriendsCh; res.err == nil {
				answered = true
				list := res.list
				if m := asMap(list); m != nil {
					if inner := pick(m, "friends", "Friends", "data"); inner != nil {
						list = inner
					}
				}
				leagueFriends = leagueFriendsFrom(list, champs)
			}
		}
		// Fill rank and LP on the live board players from the League-side data
		// just read (your ranked stats and the friend list). Unknown players
		// stay empty; nothing is guessed and Valorant's rank code is untouched.
		leagueStampLiveRanks(&snap, leagueFriends, me)
		leaguePartyApply(&snap, leagueFriends)
		// Match history comes from the client, so games played before LOLVET
		// was installed show up too, not only games watched live.
		snap.History = lolStore.syncHistory(ctx, port, password, me, accountID, me.Puuid, champs)
		snap.Queues = leagueQueueRead(ctx, port, password)
		// ok means "the League client is reachable": the lockfile is there and
		// at least one LCU call answered. Only when every call failed does the
		// client count as not answering.
		snap.OK = answered
		if !answered {
			snap.Error = "League client is not answering yet"
		}
	}
	// Friends, lobby and presence: Valvet's own Riot Client reader, the same
	// call that fills Valvet's /api/state. It runs for League-open and
	// League-closed polls alike, so the Riot presence lobby (and your own
	// card) is always live whenever the Riot Client answered.
	rr := <-riotCh
	party, friends, presenceAt, presenceFresh, riotOpen := rr.party, rr.friends, rr.at, rr.fresh, rr.open
	snap.RiotClient = riotOpen
	snap.Party = party
	if friends != nil {
		snap.Friends = friends
	}
	// The League client's own friend list is richer than Riot presence: it
	// knows about champion select, lobbies, the queue and the champion being
	// played. Fold that into the Live friend cards.
	snap.Friends = leagueMergeFriendStatusWithRiotPresence(snap.Friends, leagueFriends, presenceFresh)
	// Friends in your lobby/party show under Party, not Friends; the League
	// client's friend list knows their in-game state there too.
	snap.Party = leagueMergePartyStatus(snap.Party, leagueFriends, presenceFresh)
	// Run Valvet's own /api/state overlay on top, exactly like routes_live.go
	// does: it reads the League client through its cached 800ms path and
	// applies leagueApplyOverlay, so LOLVET sees the same In game/queue/lobby
	// state as Valvet even when the merge above missed a row or its read
	// timed out. Fresh Riot presence is authoritative for LOLVET's current
	// friend activity; only use the extra overlay when Riot did not answer.
	if !presenceFresh {
		snap.Friends = leagueOverlayFriends(ctx, snap.Friends)
		snap.Party = leagueOverlayFriends(ctx, snap.Party)
	}
	snap.PresenceFresh = presenceFresh
	if !presenceAt.IsZero() {
		snap.PresenceAt = presenceAt.UTC().Format(time.RFC3339)
	}
	for _, f := range snap.Friends {
		if !strings.EqualFold(f.State, "Offline") && f.State != "" {
			snap.FriendsOnline++
		}
	}
	// Offline cache: when the League client is closed (lockfile missing) or
	// never answered, the last good snapshot fills every data field. Riot
	// presence above stays live.
	cachedSnap := leagueSnapshot{}
	cacheAt := ""
	hasCache := false
	if !snap.OK {
		cachedSnap, cacheAt, hasCache = loadLeagueCache()
		if hasCache {
			if len(cachedSnap.History) > 0 || len(snap.History) == 0 {
				snap.History = cachedSnap.History
			}
			if len(cachedSnap.Ranked.Entries) > 0 || len(snap.Ranked.Entries) == 0 {
				snap.Ranked = cachedSnap.Ranked
			}
			if len(cachedSnap.Masteries) > 0 {
				snap.Masteries = cachedSnap.Masteries
			}
			if len(cachedSnap.LpLog) > 0 {
				snap.LpLog = cachedSnap.LpLog
			}
			if len(cachedSnap.Queues) > 0 {
				snap.Queues = cachedSnap.Queues
			}
			if snap.Level == 0 {
				snap.Level = cachedSnap.Level
			}
			if snap.You.Name == "" && snap.You.Puuid == "" {
				snap.You = cachedSnap.You
			}
		}
	}
	// Your own card is the "you" row of Valvet's lobby.
	self := friend{}
	for _, f := range snap.Party {
		if f.You {
			self = f
			break
		}
	}
	if self.PUUID == "" {
		for _, p := range [][]friend{snap.Party, snap.Friends} {
			for _, f := range p {
				if f.You {
					self = f
					break
				}
			}
		}
	}
	if self.PUUID != "" || self.Name != "" {
		if snap.You.Name == "" {
			snap.You.Name, snap.You.Tag = self.Name, self.Tag
		}
		if snap.You.Puuid == "" {
			snap.You.Puuid = self.PUUID
		}
		if snap.You.Level == 0 {
			snap.You.Level = self.Level
		}
		if self.State != "" {
			snap.You.State = self.State
		}
	}
	if snap.You.Level > 0 {
		snap.Level = snap.You.Level
	}
	if hasCache {
		// Stale snapshot: live Riot presence, saved League data.
		snap.OK = false
		snap.Stale = true
		snap.LiveRead = false
		snap.CachedAt = cacheAt
		snap.RiotClient = riotOpen
		if snap.Error == "" {
			snap.Error = "League client is not open"
		}
	}
	if snap.History == nil {
		snap.History = []leagueMatch{}
	}
	snap.Stats = leagueStatsFrom(snap.History, champs)
	if snap.OK && snap.ChampSelect != nil && len(snap.Suggest) == 0 {
		snap.Suggest = leagueSuggestForPicks(snap.Stats, snap.ChampSelect.MyTeam, snap.ChampSelect.benchIDs, champs, masteryLevels)
	}
	if snap.Queues == nil {
		snap.Queues = []leagueQueueInfo{}
	}
	snap.Rivals = leagueRivalsFrom(snap.History)
	snap.Clutches = leagueClutchesFrom(snap.History)
	snap.Highlights = leagueHighlightsFrom(snap.History)
	snap.Records = leagueRecordsFrom(snap.History)
	snap.Insights = leagueInsightsFrom(snap.Stats)
	if len(leagueFriends) == 0 {
		leagueFriends = leagueWatchFriendsFrom(snap.Friends)
	}
	if len(leagueFriends) > 0 {
		snap.Watch = leagueWatchTick(leagueFriends, snap.Rivals, time.Now())
	}
	if snap.Watch == nil && hasCache && len(cachedSnap.Watch) > 0 {
		snap.Watch = cachedSnap.Watch
	}
	if snap.Watch == nil {
		snap.Watch = leagueSortWatch(readLeagueWatch().Rows)
	}
	// Ranks on saved history are stamped before the snapshot is returned and
	// before it is written to the offline cache, so they persist.
	leagueStampRanks(&snap)
	if snap.OK {
		// Fresh read: mark it live and save the stable part for offline use.
		savedAt := time.Now().UTC().Format(time.RFC3339)
		snap.Stale = false
		snap.LiveRead = true
		snap.CachedAt = savedAt
		saveLeagueCache(snap, savedAt)
	}
	return snap
}

// leagueMapName names the maps a lobby can sit on.
func leagueMapName(id int) string {
	switch id {
	case 11:
		return "Summoner's Rift"
	case 12:
		return "Howling Abyss"
	case 30:
		return "Arena"
	case 21:
		return "Nexus Blitz"
	case 22:
		return "Teamfight Tactics"
	}
	return ""
}

// championsSnapshot returns the cached champions without network access.
func (s *leagueStore) championsSnapshot() map[int]leagueChampion {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.champs == nil {
		return map[int]leagueChampion{}
	}
	return s.champs
}

// leagueChampSelectFrom maps /lol-champ-select/v1/session. names holds
// summonerId -> display name because the session only carries ids.
func leagueChampSelectFrom(cs map[string]any, me leagueYou, champs map[int]leagueChampion, names map[int]string) *leagueChampSelect {
	out := &leagueChampSelect{LocalCell: asInt(cs["localPlayerCellId"]), MyTeam: []leaguePlayer{}}
	if t := asMap(cs["timer"]); t != nil {
		out.Timer = int(asFloat(t["adjustedTimeLeftInPhase"])) / 1000
	}
	out.Rerolls = asInt(cs["rerollsRemaining"])
	out.AllowReroll = cs["allowRerolling"] == true
	locked := map[int]bool{}
	pickingCell := map[int]bool{}
	for _, rawGroup := range asList(cs["actions"]) {
		for _, rawAct := range asList(rawGroup) {
			act := asMap(rawAct)
			cell := asInt(act["actorCellId"])
			if act["completed"] == true && asInt(act["championId"]) > 0 {
				locked[cell] = true
			}
			if act["isInProgress"] == true && strings.EqualFold(str(act["type"]), "pick") {
				pickingCell[cell] = true
			}
		}
	}
	nameFor := func(p map[string]any, local bool) string {
		name := strings.TrimSpace(str(p["gameName"]))
		if name == "" {
			name = strings.TrimSpace(str(p["summonerName"]))
		}
		if name == "" {
			if n := names[asInt(p["summonerId"])]; n != "" {
				name = n
			}
		}
		if name == "" && local {
			name = strings.TrimSpace(me.Name)
		}
		return name
	}
	identityFor := func(p map[string]any, local bool) (string, string, string) {
		name, tag, puuid := leagueRiotIdentity(p)
		if name == "" {
			name = nameFor(p, local)
		}
		if local {
			if name == "" {
				name = strings.TrimSpace(me.Name)
			}
			if tag == "" && strings.EqualFold(name, me.Name) {
				tag = me.Tag
			}
			if puuid == "" && strings.EqualFold(name, me.Name) {
				puuid = me.Puuid
			}
		}
		return name, tag, puuid
	}
	// Champion select carries the pre-made party id for each player; keep it
	// so the live scoreboard can still show who queued together.
	partyRaw := func(p map[string]any) string {
		for _, k := range []string{"partyId", "partyID", "premadeId", "groupId", "lobbyGroupId"} {
			if id := strings.TrimSpace(str(p[k])); id != "" {
				return id
			}
		}
		return ""
	}
	rawParty := map[string]string{}
	rowKey := func(p leaguePlayer) string {
		if p.Puuid != "" {
			return "p:" + strings.ToLower(p.Puuid)
		}
		full, _ := leagueNameKey(p.Name, p.Tag)
		return "n:" + full
	}
	for _, raw := range asList(cs["myTeam"]) {
		p := asMap(raw)
		cell := asInt(p["cellId"])
		champID := asInt(p["championId"])
		if champID == 0 {
			if intent := asInt(p["championPickIntent"]); intent > 0 {
				champID = 0 // an intent is not a pick; keep the slot empty
				_ = intent
			}
		}
		local := cell == asInt(cs["localPlayerCellId"])
		name, tag, puuid := identityFor(p, local)
		row := leaguePlayer{
			Cell:       cell,
			ChampionID: champID,
			Champion:   leagueChampName(champs, champID),
			Roles:      leagueChampRoles(champs, champID),
			Name:       name,
			Tag:        tag,
			Puuid:      puuid,
			Icon:       asInt(p["icon"]),
			Position:   leaguePositionLabel(str(p["assignedPosition"])),
			Team:       100,
			Local:      local,
			Picking:    pickingCell[cell],
		}
		if id := partyRaw(p); id != "" {
			rawParty[rowKey(row)] = id
		}
		if row.Local {
			out.MyPick = row.Champion
			out.MyPickID = row.ChampionID
			out.Locked = locked[cell]
		}
		out.MyTeam = append(out.MyTeam, row)
	}
	for _, raw := range asList(cs["theirTeam"]) {
		p := asMap(raw)
		champID := asInt(p["championId"])
		name, tag, puuid := identityFor(p, false)
		row := leaguePlayer{
			ChampionID: champID, Champion: leagueChampName(champs, champID), Roles: leagueChampRoles(champs, champID),
			Name: name, Tag: tag, Puuid: puuid, Icon: asInt(p["icon"]),
			Position: leaguePositionLabel(str(p["assignedPosition"])), Team: 200,
		}
		if id := partyRaw(p); id != "" {
			rawParty[rowKey(row)] = id
		}
		out.Enemies = append(out.Enemies, row)
	}
	// Label only groups with two or more players; solo players get no chip.
	partyCount := map[string]int{}
	for _, rows := range [][]leaguePlayer{out.MyTeam, out.Enemies} {
		for _, p := range rows {
			if id := rawParty[rowKey(p)]; id != "" {
				partyCount[id]++
			}
		}
	}
	partyLabels := map[string]string{}
	partyGroups := map[string][]leaguePlayer{}
	nextParty := 0
	assignParty := func(rows []leaguePlayer) {
		for i := range rows {
			id := rawParty[rowKey(rows[i])]
			if id == "" || partyCount[id] < 2 {
				continue
			}
			label, ok := partyLabels[id]
			if !ok {
				label = "Party " + string(rune('A'+nextParty%26))
				partyLabels[id] = label
				nextParty++
			}
			rows[i].Premade = label
			partyGroups[label] = append(partyGroups[label], rows[i])
		}
	}
	assignParty(out.MyTeam)
	assignParty(out.Enemies)
	leagueRememberParty(partyGroups)
	// The bench arrives as benchChampions ([{championId}]) on most builds and
	// as benchChampionIds ([id]) on newer ones.
	for _, raw := range asList(cs["benchChampions"]) {
		id := asInt(asMap(raw)["championId"])
		if id > 0 {
			out.benchIDs = append(out.benchIDs, id)
			out.Bench = append(out.Bench, leagueChampName(champs, id))
		}
	}
	if len(out.benchIDs) == 0 {
		for _, raw := range asList(cs["benchChampionIds"]) {
			id := asInt(raw)
			if id > 0 {
				out.benchIDs = append(out.benchIDs, id)
				out.Bench = append(out.Bench, leagueChampName(champs, id))
			}
		}
	}
	if bans := asMap(cs["bans"]); bans != nil {
		for _, key := range []string{"myTeamBans", "theirTeamBans"} {
			for _, raw := range asList(bans[key]) {
				if id := asInt(raw); id > 0 {
					out.Bans = append(out.Bans, leagueChampName(champs, id))
				}
			}
		}
	}
	return out
}

// leagueGameFrom maps the gameData block of the gameflow session while a game
// is running. Team one is the local team.
func leagueGameFrom(gd map[string]any, queueID int, champs map[int]leagueChampion, me leagueYou) *leagueGame {
	if gd == nil {
		return nil
	}
	game := &leagueGame{ID: int64(asFloat(gd["gameId"])), TeamOne: []leaguePlayer{}, TeamTwo: []leaguePlayer{}}
	if m := asMap(gd["map"]); m != nil {
		game.Map = str(m["name"])
	}
	side := func(team any, id int) []leaguePlayer {
		rows := []leaguePlayer{}
		for _, raw := range asList(team) {
			p := asMap(raw)
			cid := asInt(p["championId"])
			if cid == 0 {
				cid = asInt(p["championPickIntent"])
			}
			name, tag, puuid := leagueRiotIdentity(p)
			if name == "" {
				name = strings.TrimSpace(str(p["gameName"]))
			}
			row := leaguePlayer{ChampionID: cid, Champion: leagueChampName(champs, cid), Roles: leagueChampRoles(champs, cid), Name: name, Tag: tag, Puuid: puuid, Icon: asInt(p["icon"]), Team: id}
			if me.Puuid != "" && strings.EqualFold(puuid, me.Puuid) {
				row.Local = true
			} else if me.Name != "" && leagueIdentityMatch(puuid, name, tag, me.Puuid, me.Name, me.Tag) {
				row.Local = true
			}
			rows = append(rows, row)
		}
		return rows
	}
	one := asList(gd["teamOne"])
	two := asList(gd["teamTwo"])
	game.TeamOne = side(one, 100)
	game.TeamTwo = side(two, 200)
	if len(game.TeamTwo) == 0 {
		// Fall back to the compact champion selection list for the enemy side.
		seenLocal := map[int]bool{}
		for _, p := range game.TeamOne {
			seenLocal[p.ChampionID] = true
		}
		for _, raw := range asList(gd["playerChampionSelections"]) {
			p := asMap(raw)
			cid := asInt(p["championId"])
			if cid > 0 && !seenLocal[cid] {
				game.TeamTwo = append(game.TeamTwo, leaguePlayer{ChampionID: cid, Champion: leagueChampName(champs, cid), Roles: leagueChampRoles(champs, cid), Team: 200})
			}
		}
	}
	game.Queue = leagueQueueName(queueID, str(asMap(gd["queue"])["type"]))
	game.Mode = strings.ToUpper(str(asMap(gd["queue"])["type"]))
	// Some client builds keep the ARAM bench in the gameflow payload itself.
	for _, raw := range asList(gd["benchChampions"]) {
		id := 0
		switch v := raw.(type) {
		case float64:
			id = int(v)
		default:
			id = asInt(asMap(raw)["championId"])
		}
		if id > 0 {
			game.Bench = append(game.Bench, leagueChampName(champs, id))
		}
	}
	if len(game.Bench) == 0 {
		for _, raw := range asList(gd["benchChampionIds"]) {
			if id := asInt(raw); id > 0 {
				game.Bench = append(game.Bench, leagueChampName(champs, id))
			}
		}
	}
	return game
}

func registerLeagueRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/league/state", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(leagueRead(ctx))
	})
	mux.HandleFunc("/api/league/history", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		rows := readLeagueHistory()
		_ = json.NewEncoder(w).Encode(map[string]any{"matches": rows, "stats": leagueStatsFrom(rows, lolStore.championsSnapshot())})
	})
	registerLeagueExtraRoutes(mux)
	registerLeagueFeedRoute(mux)
}

// ---- small JSON helpers (tolerant of float64/int/string shapes) ----

func asList(v any) []any {
	l, _ := v.([]any)
	return l
}

func asFloat(v any) float64 {
	switch n := v.(type) {
	case float64:
		return n
	case float32:
		return float64(n)
	case int:
		return float64(n)
	case int64:
		return float64(n)
	case json.Number:
		f, _ := n.Float64()
		return f
	case string:
		var f float64
		_, _ = fmt.Sscanf(strings.TrimSpace(n), "%f", &f)
		return f
	}
	return 0
}

func asInt(v any) int { return int(asFloat(v)) }

func leagueMaxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}

func leagueMinInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}

func leaguePlural(n int, one, many string) string {
	if n == 1 {
		return one
	}
	return many
}
