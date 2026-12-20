package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const clientPlatform = "ew0KCSJwbGF0Zm9ybVR5cGUiOiAiUEMiLA0KCSJwbGF0Zm9ybU9TIjogIldpbmRvd3MiLA0KCSJwbGF0Zm9ybU9TVmVyc2lvbiI6ICIxMC4wLjE5MDQyLjEuMjU2LjY0Yml0IiwNCgkicGxhdGZvcm1DaGlwc2V0IjogIlVua25vd24iDQp9"

var errClosed = errors.New("closed")

var errMissing = errors.New("missing")

type riotClient struct {
	local        *http.Client
	remote       *http.Client
	mu           sync.Mutex
	readMu       sync.Mutex
	snap         snapshot
	last         time.Time
	histAt       time.Time
	histBusy     bool
	watchBusy    bool
	watchAt      time.Time
	watchCursor  int
	archiveAt    int
	archiveDone  bool
	archiveFloor int64
	recent       []recentMatch
	agents       map[string]agentInfo
	rankIcons    map[int]string
	career       map[string]career
	rankCache    map[string]rankHit
	rankHTTP     *http.Client
	rankBusy     bool
	rankWait     []player
	knownNames   map[string][2]string
	namesLoaded  bool
	nameLookupAt time.Time
	session      riotSession
	skins        map[string]agentInfo
	skinsAt      time.Time
	skinLook     map[string]agentInfo
	gunNames     map[string]gear
	levelNames   map[string]string
	chromaNames  map[string]string
	chromaArt    map[string]string
	chromaSwatch map[string]string
	buddies      map[string]flairInfo
	flair        map[string]flairInfo
	flairAt      time.Time
	savedLoadout loadoutView
	loadoutBody  []byte
	skinBook     map[string]skinRecord
	levelOwner   map[string]string
	chromaOwner  map[string]string
	levelAnim    map[string]string
	catalogAt    time.Time
	guns         []gear
	gunsAt       time.Time
	shop         shop
	shopAt       time.Time
	bundleArt    map[string]agentInfo
	bundleNote   map[string]string
	bundleAt     time.Time
	rewards      map[string]agentInfo
	rewardsAt    time.Time
	agentBook    []agentCard
	agentBookAt  time.Time
	offerByItem  map[string]string
	offerAt      time.Time
	borders      []borderBit
	bordersAt    time.Time
	masteryRows  []masteryAgent
	masteryErr   string
	masteryAt    time.Time
	acctLevel    int
	levelAt      time.Time
	cardSnap     cardView
	cardAt       time.Time
	cardBusy     bool
	queueHist    map[string]histCache
	friendIDs    []string
	friendNames  map[string]friendNote
	liveOnly     bool
	rankQuiet    bool
	logAt        time.Time
	gotAgents    time.Time
	version      string
	versionAt    time.Time
	rankSaved    time.Time
	asleep       bool
	skipStore    bool
	skipBook     bool
	penalty      string
	penaltyAt    time.Time
	gameAt       time.Time
	lobbyParty   []friend
	lobbyFriends []friend
	lobbyIDs     map[string]string
	lobbyAt      time.Time
	lobbyOK      bool
	partyCache   partyLookupCache
	partySeen    map[string]partyHint
	pastParty    pastPartyState
	stackLockID  string
	stackLock    map[string]partyHint
	stackRows    []recentMatch
	stackRowsAt  time.Time
	recordsAt    time.Time
	recordsView  recordView
	recordsPings []string
	recordsAct   *actBrief
	recordsReady bool
}

type partyLookupCache struct {
	at    time.Time
	puuid string
	id    string
	match livePartyLookupCache
}

type livePartyLookupCache struct {
	matchID string
	lookups map[string]livePartyLookup
}

type livePartyLookup struct {
	id string
	at time.Time
}

func newRiotClient() *riotClient {
	recent := loadMatchArchive()
	if recent == nil {
		recent = []recentMatch{}
	}
	hadLines := false
	for _, row := range recent {
		if len(row.Edges) > 0 || len(row.Buys) > 0 {
			hadLines = true
			break
		}
	}
	parkLines(recent)
	if hadLines {
		saveMatchArchive(recent)
	}
	return &riotClient{
		local: &http.Client{Timeout: 8 * time.Second, Transport: diagnosticTransport{name: "riot_local", base: localRiotTransport(8)}},
		remote: &http.Client{Timeout: 12 * time.Second, Transport: diagnosticTransport{name: "riot_api", base: &http.Transport{
			MaxConnsPerHost:     6,
			MaxIdleConnsPerHost: 4,
		}}},
		rankHTTP: &http.Client{Timeout: 6 * time.Second, Transport: diagnosticTransport{name: "rank_api", base: &http.Transport{
			MaxConnsPerHost:     8,
			MaxIdleConnsPerHost: 8,
		}}},
		agents:    map[string]agentInfo{},
		rankIcons: map[int]string{},
		career:    map[string]career{},
		rankCache: loadRankCache(),
		skins:     map[string]agentInfo{},
		queueHist: map[string]histCache{},
		recent:    append([]recentMatch(nil), recent...),
		snap: snapshot{
			Error:   "Open Valorant. This window reads the live match on this PC.",
			Players: []player{},
			Recent:  append([]recentMatch(nil), recent...),
		},
	}
}

func (c *riotClient) setLiveOnly(on bool) {
	c.mu.Lock()
	c.liveOnly = on
	c.mu.Unlock()
}

type riotSession struct {
	puuid, access, entitlement, name, tag, region, shard, version string
}

type riotChatSessionPayload struct {
	PUUID       string `json:"puuid"`
	Subject     string `json:"subject"`
	GameName    string `json:"game_name"`
	GameNameAlt string `json:"gameName"`
	GameTag     string `json:"game_tag"`
	GameTagAlt  string `json:"tagLine"`
}

type riotEntitlementsPayload struct {
	Subject         string `json:"subject"`
	AccessToken     string `json:"accessToken"`
	Token           string `json:"token"`
	EntitlementsJWT string `json:"entitlementsToken"`
}

func (payload riotChatSessionPayload) session() riotSession {
	puuid := payload.PUUID
	if puuid == "" {
		puuid = payload.Subject
	}
	name := payload.GameName
	if name == "" {
		name = payload.GameNameAlt
	}
	tag := payload.GameTag
	if tag == "" {
		tag = payload.GameTagAlt
	}
	return riotSession{puuid: puuid, name: name, tag: tag}
}

func sessionFrom(ent riotEntitlementsPayload) riotSession {
	entitlement := ent.Token
	if entitlement == "" {
		entitlement = ent.EntitlementsJWT
	}
	return riotSession{
		puuid:       ent.Subject,
		access:      ent.AccessToken,
		entitlement: entitlement,
	}
}

type livePollMetricsKey struct{}

type livePollMetrics struct {
	mu        sync.Mutex
	requests  int
	slowest   string
	slowestMs int64
}

func withLivePollMetrics(ctx context.Context) (context.Context, *livePollMetrics) {
	metrics := &livePollMetrics{}
	return context.WithValue(ctx, livePollMetricsKey{}, metrics), metrics
}

func recordLivePollRequest(ctx context.Context, rawURL string, elapsed time.Duration) {
	metrics, ok := ctx.Value(livePollMetricsKey{}).(*livePollMetrics)
	if !ok || metrics == nil {
		return
	}
	ms := elapsed.Milliseconds()
	metrics.mu.Lock()
	metrics.requests++
	if ms > metrics.slowestMs {
		metrics.slowest = diagnosticEndpoint(rawURL)
		metrics.slowestMs = ms
	}
	metrics.mu.Unlock()
}

func (m *livePollMetrics) snapshot(readTime time.Duration) liveDiagnostics {
	m.mu.Lock()
	defer m.mu.Unlock()
	return liveDiagnostics{
		ReadMs:    readTime.Milliseconds(),
		Requests:  m.requests,
		Slowest:   m.slowest,
		SlowestMs: m.slowestMs,
	}
}

func diagnosticEndpoint(rawURL string) string {
	parsed, err := url.Parse(rawURL)
	if err != nil {
		return "Request"
	}
	path := strings.ToLower(parsed.Path)
	if parsed.Hostname() == "127.0.0.1" {
		switch {
		case strings.HasPrefix(path, "/chat/"):
			return "Client presence"
		case strings.HasPrefix(path, "/entitlements/"), strings.HasPrefix(path, "/riotclient/"):
			return "Client session"
		case strings.HasPrefix(path, "/pregame/"), strings.HasPrefix(path, "/core-game/"):
			return "Live match"
		default:
			return "Riot Client"
		}
	}
	switch {
	case strings.Contains(path, "/mmr/"):
		return "Rank data"
	case strings.Contains(path, "/party/"):
		return "Party data"
	case strings.Contains(path, "/pregame/"), strings.Contains(path, "/core-game/"):
		return "Live match"
	default:
		return "Riot API"
	}
}

func labelYou(name, tag string) string {
	if name == "" {
		return ""
	}
	if tag == "" {
		return name
	}
	return name + "#" + tag
}

func (c *riotClient) signedInRiot() string {
	c.mu.Lock()
	defer c.mu.Unlock()
	return labelYou(c.session.name, c.session.tag)
}

func stampSelfLevel(party []friend, level int) {
	if level <= 0 {
		return
	}
	for i := range party {
		if party[i].You && party[i].Level == 0 {
			party[i].Level = level
		}
	}
}

func selfLevel(party []friend) int {
	for _, person := range party {
		if person.You && person.Level > 0 {
			return person.Level
		}
	}
	return 0
}

func (c *riotClient) playerLevel(ctx context.Context, sess riotSession, priv map[string]any, party []friend) int {
	level := num(presencePick(priv, "accountLevel", "AccountLevel"))
	if level == 0 {
		level = selfLevel(party)
	}
	c.mu.Lock()
	cached := c.acctLevel
	fresh := cached > 0 && time.Since(c.levelAt) < 10*time.Minute
	c.mu.Unlock()
	if level > 0 && (cached == 0 || !fresh) {
		c.mu.Lock()
		c.acctLevel = level
		c.levelAt = time.Now()
		c.mu.Unlock()
		return level
	}
	if fresh {
		if level > cached {
			return level
		}
		return cached
	}
	c.mu.Lock()
	quiet := c.rankQuiet
	c.mu.Unlock()
	if quiet {
		if cached > 0 {
			return cached
		}
		return level
	}
	if got := c.accountXP(ctx, sess); got > 0 {
		return got
	}
	return level
}

func (c *riotClient) accountXP(ctx context.Context, sess riotSession) int {
	if sess.shard == "" || sess.puuid == "" {
		return 0
	}
	call, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	status, payload, err := c.remoteCall(call, sess, "GET", "https://pd."+sess.shard+".a.pvp.net/account-xp/v1/players/"+sess.puuid, nil)
	if err != nil || status >= 400 {
		return 0
	}
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return 0
	}
	n := num(pick(asMap(pick(body, "Progress", "progress")), "Level", "level"))
	if n <= 0 {
		n = num(pick(body, "Level", "level"))
	}
	if n > 0 {
		c.mu.Lock()
		c.acctLevel = n
		c.levelAt = time.Now()
		c.mu.Unlock()
	}
	return n
}

func normalizeRegion(raw string) (string, string) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "na", "northamerica":
		return "na", "na"
	case "eu", "europe":
		return "eu", "eu"
	case "ap", "asia", "apac":
		return "ap", "ap"
	case "kr", "korea":
		return "kr", "kr"
	case "br", "brazil":
		return "br", "na"
	case "latam", "latinamerica":
		return "latam", "na"
	case "oc", "oce", "oceania", "sg", "singapore":
		return "ap", "ap"
	default:
		return "", ""
	}
}

func readLockfile() (string, string, error) {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		return "", "", errClosed
	}
	b, err := os.ReadFile(filepath.Join(base, "Riot Games", "Riot Client", "Config", "lockfile"))
	if err != nil {
		return "", "", errClosed
	}
	if port, password, ok := parseLockfile(string(b)); ok {
		return port, password, nil
	}
	return "", "", errClosed
}

func parseLockfile(data string) (port, password string, ok bool) {
	parts := strings.Split(strings.TrimSpace(data), ":")
	if len(parts) < 5 || parts[2] == "" || parts[3] == "" {
		return "", "", false
	}
	return parts[2], parts[3], true
}

func readTail(path string, n int64) string {
	f, err := os.Open(path)
	if err != nil {
		return ""
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return ""
	}
	if info.Size() > n {
		_, _ = f.Seek(info.Size()-n, io.SeekStart)
	}
	b, _ := io.ReadAll(f)
	return string(b)
}

func (c *riotClient) localJSON(ctx context.Context, method, url, auth string, body any) (map[string]any, error) {
	out := map[string]any{}
	if err := c.localJSONInto(ctx, method, url, auth, body, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func (c *riotClient) localJSONInto(ctx context.Context, method, url, auth string, body, out any) error {
	status, payload, err := c.do(ctx, c.local, method, url, auth, "", body)
	if err != nil {
		return err
	}
	if status == http.StatusNotFound {
		return errMissing
	}
	if status >= 400 {
		return errors.New("local status")
	}
	if json.Unmarshal(payload, out) != nil {
		return errors.New("bad json")
	}
	return nil
}

func (c *riotClient) do(ctx context.Context, client *http.Client, method, url, auth, version string, body any) (int, []byte, error) {
	var reader io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return 0, nil, err
		}
		reader = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, url, reader)
	if err != nil {
		return 0, nil, err
	}
	if strings.HasPrefix(auth, "Basic ") || strings.HasPrefix(auth, "Bearer ") {
		req.Header.Set("Authorization", auth)
	}
	if version != "" {
		req.Header.Set("X-Riot-ClientVersion", version)
		req.Header.Set("X-Riot-ClientPlatform", clientPlatform)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	started := time.Now()
	res, err := client.Do(req)
	if err != nil {
		recordLivePollRequest(ctx, url, time.Since(started))
		return 0, nil, err
	}
	defer res.Body.Close()
	payload, _ := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	recordLivePollRequest(ctx, url, time.Since(started))
	return res.StatusCode, payload, nil
}

func waitRiot(ctx context.Context, gap time.Duration) bool {
	for {
		riotPace.mu.Lock()
		now := time.Now()
		if now.Before(riotPace.cool) {
			riotPace.mu.Unlock()
			return false
		}
		if !riotPace.busy && !now.Before(riotPace.next) {
			riotPace.busy = true
			riotPace.next = now.Add(gap)
			riotPace.mu.Unlock()
			return true
		}
		wait := riotPace.next.Sub(now)
		if wait < 30*time.Millisecond {
			wait = 30 * time.Millisecond
		}
		riotPace.mu.Unlock()
		timer := time.NewTimer(wait)
		select {
		case <-ctx.Done():
			timer.Stop()
			return false
		case <-timer.C:
		}
	}
}

func doneRiot() {
	riotPace.mu.Lock()
	riotPace.busy = false
	riotPace.mu.Unlock()
}

func coolRiot(d time.Duration) {
	riotPace.mu.Lock()
	until := time.Now().Add(d)
	if until.After(riotPace.cool) {
		riotPace.cool = until
	}
	riotPace.mu.Unlock()
}

var riotPace struct {
	mu   sync.Mutex
	next time.Time
	cool time.Time
	busy bool
}

func riotGap(url string) time.Duration {
	if strings.Contains(url, "match-history") || strings.Contains(url, "match-details") {
		return 400 * time.Millisecond
	}
	return 0
}

func (c *riotClient) remoteCall(ctx context.Context, sess riotSession, method, url string, body any) (int, []byte, error) {
	var reader io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		reader = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, url, reader)
	if err != nil {
		return 0, nil, err
	}
	req.Header.Set("Authorization", "Bearer "+sess.access)
	req.Header.Set("X-Riot-Entitlements-JWT", sess.entitlement)
	req.Header.Set("X-Riot-ClientPlatform", clientPlatform)
	req.Header.Set("X-Riot-ClientVersion", sess.version)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if gap := riotGap(url); gap > 0 {
		if !waitRiot(ctx, gap) {
			return 0, nil, ctx.Err()
		}
		defer doneRiot()
	}
	started := time.Now()
	res, err := c.remote.Do(req)
	if err != nil {
		recordLivePollRequest(ctx, url, time.Since(started))
		return 0, nil, err
	}
	defer res.Body.Close()
	payload, _ := io.ReadAll(io.LimitReader(res.Body, 32<<20))
	recordLivePollRequest(ctx, url, time.Since(started))
	if res.StatusCode == http.StatusTooManyRequests && riotGap(url) > 0 {
		coolRiot(90 * time.Second)
	}
	return res.StatusCode, payload, nil
}

func (c *riotClient) ensureVersion(ctx context.Context) {
	if c.version != "" && time.Since(c.versionAt) < time.Hour {
		return
	}
	req, err := http.NewRequestWithContext(ctx, "GET", "https://valorant-api.com/v1/version", nil)
	if err != nil {
		return
	}
	res, err := c.remote.Do(req)
	if err != nil {
		return
	}
	defer res.Body.Close()
	var body map[string]any
	if json.NewDecoder(res.Body).Decode(&body) != nil {
		return
	}
	if ver := str(pick(asMap(pick(body, "data")), "riotClientVersion")); ver != "" {
		c.version = ver
		c.versionAt = time.Now()
	}
}

func (c *riotClient) ensureAgents(ctx context.Context) {
	if len(c.agents) > 0 && time.Since(c.gotAgents) < 12*time.Hour {
		return
	}
	req, err := http.NewRequestWithContext(ctx, "GET", "https://valorant-api.com/v1/agents?isPlayableCharacter=true", nil)
	if err != nil {
		return
	}
	res, err := c.remote.Do(req)
	if err != nil {
		return
	}
	defer res.Body.Close()
	var body map[string]any
	if json.NewDecoder(res.Body).Decode(&body) != nil {
		return
	}
	next := map[string]agentInfo{}
	for _, item := range asArr(pick(body, "data")) {
		row := asMap(item)
		id := strings.ToLower(str(pick(row, "uuid")))
		name := str(pick(row, "displayName"))
		if id != "" && name != "" {
			next[id] = agentInfo{Name: name, Icon: str(pick(row, "displayIcon"))}
		}
	}
	if len(next) > 0 {
		c.mu.Lock()
		c.agents = next
		c.gotAgents = time.Now()
		c.mu.Unlock()
	}
}
