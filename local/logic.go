package main

import (
	"encoding/base64"
	"encoding/json"
	"math"
	"sort"
	"strconv"
	"strings"
	"time"
)

type agentInfo struct {
	Name string
	Icon string
	Anim string
}

type player struct {
	Name      string `json:"name"`
	Tag       string `json:"tag"`
	Agent     string `json:"agent"`
	AgentIcon string `json:"agentIcon,omitempty"`
	Rank      string `json:"rank"`
	RankIcon  string `json:"rankIcon,omitempty"`
	Team      string `json:"team"`
	Kills     string `json:"kills,omitempty"`
	Deaths    string `json:"deaths,omitempty"`
	Assists   string `json:"assists,omitempty"`
	HS        string `json:"hs,omitempty"`
	Body      string `json:"body,omitempty"`
	Legs      string `json:"legs,omitempty"`
	ADR       string `json:"adr,omitempty"`
	ACS       string `json:"acs,omitempty"`
	Damage    string `json:"damage,omitempty"`
	Was       string `json:"was,omitempty"`
	Level     int    `json:"level,omitempty"`
	Tier      int    `json:"tier,omitempty"`
	RR        int    `json:"rr,omitempty"`
	RankPeak  bool   `json:"rankPeak,omitempty"`
	Peak      string `json:"peak,omitempty"`
	PeakIcon  string `json:"peakIcon,omitempty"`
	You       bool   `json:"you,omitempty"`
	Enemy     bool   `json:"enemy,omitempty"`
	Fight     bool   `json:"fight,omitempty"`
	Locked    bool   `json:"locked,omitempty"`
	Ult       string `json:"ult,omitempty"`
	PUUID     string `json:"puuid,omitempty"`
	Party     string `json:"party,omitempty"`
	PartyN    int    `json:"partyN,omitempty"`
	PartyID   string `json:"-"`
	Score     string `json:"score,omitempty"`
	Plants    string `json:"plants,omitempty"`
	Defuses   string `json:"defuses,omitempty"`
	Guns      string `json:"guns,omitempty"`
	GunHS     string `json:"gunHs,omitempty"`
	Multi     string `json:"multi,omitempty"`
	Aim       string `json:"aim,omitempty"`
	Heads     int    `json:"-"`
	Shots     int    `json:"-"`
}

type spot struct {
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
	Round int     `json:"round,omitempty"`
}

type killEdge struct {
	Round  int     `json:"round"`
	T      int     `json:"t"`
	KID    string  `json:"kid,omitempty"`
	VID    string  `json:"vid,omitempty"`
	Killer string  `json:"killer,omitempty"`
	Victim string  `json:"victim,omitempty"`
	Gun    string  `json:"gun,omitempty"`
	KX     float64 `json:"kx,omitempty"`
	KY     float64 `json:"ky,omitempty"`
	VX     float64 `json:"vx,omitempty"`
	VY     float64 `json:"vy,omitempty"`
	First  bool    `json:"first,omitempty"`
	Trade  bool    `json:"trade,omitempty"`
	Ult    bool    `json:"ult,omitempty"`
}

type roundBeat struct {
	N      int    `json:"n"`
	You    bool   `json:"you"`
	How    string `json:"how,omitempty"`
	Side   string `json:"side,omitempty"`
	Vs     int    `json:"vs,omitempty"`
	ScoreY int    `json:"scoreY,omitempty"`
	ScoreN int    `json:"scoreN,omitempty"`
	Fail   bool   `json:"fail,omitempty"`
	Ace    bool   `json:"ace,omitempty"`
}

type recentMatch struct {
	ID         string      `json:"id"`
	Map        string      `json:"map"`
	Mode       string      `json:"mode"`
	When       string      `json:"when"`
	Score1     *int        `json:"score1"`
	Score2     *int        `json:"score2"`
	Team1      string      `json:"team1"`
	Team2      string      `json:"team2"`
	Won        *bool       `json:"won"`
	Side       string      `json:"side"`
	Server     string      `json:"server,omitempty"`
	Started    int64       `json:"started,omitempty"`
	Length     int         `json:"length,omitempty"`
	Players    []player    `json:"players"`
	Rounds     []roundBeat `json:"rounds,omitempty"`
	Deaths     []spot      `json:"deaths,omitempty"`
	Kills      []spot      `json:"kills,omitempty"`
	Edges      []killEdge  `json:"edges,omitempty"`
	Buys       []roundBuy  `json:"buys,omitempty"`
	Lines      int         `json:"lines,omitempty"`
	KnownParty bool        `json:"knownParty,omitempty"`
}

type liveDiagnostics struct {
	ReadMs    int64  `json:"readMs"`
	Requests  int    `json:"requests"`
	Slowest   string `json:"slowest,omitempty"`
	SlowestMs int64  `json:"slowestMs,omitempty"`
}

type roundBuy struct {
	Round int    `json:"round"`
	ID    string `json:"id,omitempty"`
	Name  string `json:"name,omitempty"`
	Gun   string `json:"gun,omitempty"`
	Value int    `json:"value,omitempty"`
	Buy   string `json:"buy,omitempty"`
	Ult   bool   `json:"ult,omitempty"`
}

type snapshot struct {
	OK            bool            `json:"ok"`
	Error         string          `json:"error,omitempty"`
	Phase         string          `json:"phase"`
	Map           string          `json:"map"`
	Mode          string          `json:"mode"`
	Queue         string          `json:"queue"`
	Server        string          `json:"server,omitempty"`
	Score1        *int            `json:"score1"`
	Score2        *int            `json:"score2"`
	Team1         string          `json:"team1"`
	Team2         string          `json:"team2"`
	You           string          `json:"you"`
	Level         int             `json:"level,omitempty"`
	Players       []player        `json:"players"`
	Recent        []recentMatch   `json:"recent"`
	Party         []friend        `json:"party"`
	Friends       []friend        `json:"friends"`
	FriendIDs     []string        `json:"friendIds,omitempty"`
	PresenceAt    string          `json:"presenceAt,omitempty"`
	PresenceFresh bool            `json:"presenceFresh,omitempty"`
	PartySources  map[string]int  `json:"partySources,omitempty"`
	Records       recordView      `json:"records"`
	Pings         []string        `json:"pings,omitempty"`
	Tray          string          `json:"tray,omitempty"`
	PauseLookups  bool            `json:"pauseLookups,omitempty"`
	Store         shop            `json:"store"`
	ReadAt        string          `json:"readAt"`
	Diagnostics   liveDiagnostics `json:"diagnostics"`
	LastAct       *actBrief       `json:"lastAct,omitempty"`
	Penalty       string          `json:"penalty,omitempty"`
}

type friend struct {
	Name         string `json:"name"`
	Tag          string `json:"tag"`
	PUUID        string `json:"puuid,omitempty"`
	State        string `json:"state"`
	You          bool   `json:"you,omitempty"`
	Owner        bool   `json:"owner,omitempty"`
	Idle         bool   `json:"idle,omitempty"`
	Mode         string `json:"mode,omitempty"`
	Map          string `json:"map,omitempty"`
	Score        string `json:"score,omitempty"`
	Rank         string `json:"rank,omitempty"`
	RankIcon     string `json:"rankIcon,omitempty"`
	Level        int    `json:"level,omitempty"`
	Card         string `json:"card,omitempty"`
	PartySize    int    `json:"partySize,omitempty"`
	MaxParty     int    `json:"maxParty,omitempty"`
	Product      string `json:"product,omitempty"`
	partyMembers []string
	Mobile       bool   `json:"mobile,omitempty"`
	Champion     string `json:"champion,omitempty"`
}

type storeItem struct {
	Name     string `json:"name"`
	Icon     string `json:"icon,omitempty"`
	Price    int    `json:"price"`
	Was      int    `json:"was,omitempty"`
	Currency string `json:"currency,omitempty"`
	Offer    string `json:"offer,omitempty"`
}

type bundleView struct {
	Name  string      `json:"name"`
	Icon  string      `json:"icon,omitempty"`
	Price int         `json:"price"`
	Was   int         `json:"was,omitempty"`
	Left  string      `json:"left,omitempty"`
	Desc  string      `json:"desc,omitempty"`
	Items []storeItem `json:"items"`
	Offer string      `json:"offer,omitempty"`
}

type shop struct {
	Offers      []storeItem  `json:"offers"`
	Night       []storeItem  `json:"night"`
	Kingdom     []storeItem  `json:"kingdom"`
	KingdomLeft string       `json:"kingdomLeft,omitempty"`
	Bundles     []bundleView `json:"bundles"`
	Esports     []bundleView `json:"esports,omitempty"`
	Resets      string       `json:"resets,omitempty"`
	NightResets string       `json:"nightResets,omitempty"`
	NightEnds   int64        `json:"nightEnds,omitempty"`
	VP          int          `json:"vp,omitempty"`
	Radianite   int          `json:"radianite,omitempty"`
	KC          int          `json:"kc,omitempty"`
	Error       string       `json:"error,omitempty"`
}

type partyHint struct {
	id   string
	size int
	// src names the evidence that established this group: match, presence,
	// local, saved, archive or lookup. It is internal and never leaves the
	// process per player; only counts are exposed for diagnostics.
	src string
}

func pick(m map[string]any, keys ...string) any {
	if m == nil {
		return nil
	}
	for _, key := range keys {
		if v, ok := m[key]; ok && v != nil {
			return v
		}
	}
	return nil
}

func asMap(v any) map[string]any {
	m, _ := v.(map[string]any)
	return m
}

func asArr(v any) []any {
	a, _ := v.([]any)
	return a
}

func str(v any) string {
	switch t := v.(type) {
	case string:
		return t
	case float64:
		if t == math.Trunc(t) {
			return strconv.FormatInt(int64(t), 10)
		}
		return strconv.FormatFloat(t, 'f', -1, 64)
	case json.Number:
		return t.String()
	case bool:
		if t {
			return "true"
		}
		return "false"
	default:
		return ""
	}
}

func num(v any) int {
	switch t := v.(type) {
	case float64:
		return int(t)
	case float32:
		return int(t)
	case int:
		return t
	case int64:
		return int(t)
	case json.Number:
		n, _ := t.Int64()
		return int(n)
	case string:
		n, _ := strconv.Atoi(strings.TrimSpace(t))
		return n
	case bool:
		if t {
			return 1
		}
		return 0
	default:
		return 0
	}
}

func boolPtr(v bool) *bool { return &v }
func intPtr(v int) *int    { return &v }

func presenceScores(v any) (int, int, bool) {
	var ally, enemy any
	var walk func(any)
	walk = func(node any) {
		m := asMap(node)
		if m == nil {
			if arr := asArr(node); arr != nil {
				for _, child := range arr {
					if ally != nil && enemy != nil {
						return
					}
					walk(child)
				}
			}
			return
		}
		if ally == nil {
			ally = pickFold(m, "partyOwnerMatchScoreAllyTeam", "PartyOwnerMatchScoreAllyTeam", "matchScoreAllyTeam", "MatchScoreAllyTeam")
		}
		if enemy == nil {
			enemy = pickFold(m, "partyOwnerMatchScoreEnemyTeam", "PartyOwnerMatchScoreEnemyTeam", "matchScoreEnemyTeam", "MatchScoreEnemyTeam")
		}
		for _, child := range m {
			if ally != nil && enemy != nil {
				return
			}
			walk(child)
		}
	}
	walk(v)
	if ally == nil || enemy == nil {
		return 0, 0, false
	}
	return num(ally), num(enemy), true
}

func matchScores(match map[string]any) (int, int, bool) {
	if ally, enemy, ok := presenceScores(match); ok {
		return ally, enemy, true
	}
	return 0, 0, false
}

func isRosterPlayer(m map[string]any) bool {
	id := playerID(m)
	if !looksUUID(id) {
		return false
	}
	return pick(m, "TeamID", "teamId", "Team", "team", "CharacterID", "characterId", "PlayerIdentity", "playerIdentity", "CompetitiveTier", "competitiveTier", "SeasonalBadgeInfo", "seasonalBadgeInfo") != nil
}

func playerID(m map[string]any) string {
	id := str(pick(m, "Subject", "subject"))
	if looksUUID(id) {
		return id
	}
	id = str(pick(asMap(pick(m, "PlayerIdentity", "playerIdentity")), "Subject", "subject"))
	if looksUUID(id) {
		return id
	}
	return ""
}

func countStat(m map[string]any, keys ...string) (int, bool) {
	v := pick(m, keys...)
	if v == nil {
		return 0, false
	}
	if arr, ok := v.([]any); ok {
		return len(arr), true
	}
	return num(v), true
}

func collectPlayers(node any, inheritedTeam string, agents map[string]agentInfo, acc map[string]*player) {
	switch n := node.(type) {
	case []any:
		for _, item := range n {
			collectPlayers(item, inheritedTeam, agents, acc)
		}
	case map[string]any:
		team := str(pick(n, "TeamID", "teamId", "Team", "team"))
		if team == "" || len(team) > 16 {
			team = inheritedTeam
		}
		if isRosterPlayer(n) {
			id := strings.ToLower(playerID(n))
			cur := acc[id]
			if cur == nil {
				cur = &player{PUUID: id}
				acc[id] = cur
			}
			if cur.Team == "" && team != "" {
				cur.Team = team
			}
			if cur.Name == "" {
				cur.Name = str(pick(n, "GameName", "gameName", "DisplayName", "displayName"))
			}
			if cur.Tag == "" {
				cur.Tag = str(pick(n, "TagLine", "tagLine"))
			}
			if cur.PartyID == "" {
				cur.PartyID = partyKey(n)
			}
			ident := asMap(pick(n, "PlayerIdentity", "playerIdentity"))
			if ident != nil {
				if cur.Level == 0 {
					cur.Level = num(pick(ident, "AccountLevel", "accountLevel"))
				}
				if cur.Name == "" {
					cur.Name = str(pick(ident, "GameName", "gameName", "DisplayName", "displayName"))
				}
				if cur.Tag == "" {
					cur.Tag = str(pick(ident, "TagLine", "tagLine"))
				}
				if cur.PUUID == "" {
					cur.PUUID = str(pick(ident, "Subject", "subject"))
				}
			}
			agentID := strings.ToLower(str(pick(n, "CharacterID", "characterId")))
			if cur.Agent == "" && agentID != "" {
				cur.AgentIcon = "https://media.valorant-api.com/agents/" + agentID + "/displayicon.png"
				if info, ok := agents[agentID]; ok && info.Name != "" {
					cur.Agent = info.Name
					if info.Icon != "" {
						cur.AgentIcon = info.Icon
					}
				} else {
					cur.Agent = "Locked"
				}
			}
			state := strings.ToLower(str(pick(n, "CharacterSelectionState", "characterSelectionState")))
			if strings.Contains(state, "lock") {
				cur.Locked = true
			}
			if cur.Ult == "" {
				cur.Ult = ultState(n)
			}
			if cur.Rank == "" {
				tier := num(pick(n, "CompetitiveTier", "competitiveTier"))
				if tier == 0 {
					badge := asMap(pick(n, "SeasonalBadgeInfo", "seasonalBadgeInfo"))
					tier = num(pick(badge, "Rank", "rank"))
				}
				if tier > 0 {
					cur.Tier = tier
					cur.Rank = rankName(tier)
				}
			}
			stats := asMap(pick(n, "stats", "Stats", "playerStats", "PlayerStats"))
			if stats != nil && cur.Kills == "" {
				k, kok := countStat(stats, "kills", "Kills")
				d, dok := countStat(stats, "deaths", "Deaths")
				a, aok := countStat(stats, "assists", "Assists")
				if kok || dok || aok {
					if !kok {
						k = 0
					}
					if !dok {
						d = 0
					}
					if !aok {
						a = 0
					}
					cur.Kills = strconv.Itoa(k)
					cur.Deaths = strconv.Itoa(d)
					cur.Assists = strconv.Itoa(a)
					if s, ok := countStat(stats, "score", "Score"); ok {
						cur.Score = strconv.Itoa(s)
					}
				}
			}
			if stats != nil && cur.HS == "" {
				hs, hok := countStat(stats, "headshots", "Headshots", "headShots")
				body, _ := countStat(stats, "bodyshots", "Bodyshots", "bodyShots")
				leg, _ := countStat(stats, "legshots", "Legshots", "legShots")
				shots := hs + body + leg
				if hok && shots > 0 {
					cur.HS = strconv.Itoa(hs*100/shots) + "%"
				}
			}
		}
		for _, v := range n {
			collectPlayers(v, team, agents, acc)
		}
	}
}

// ultState reads an optional ultimate status from a live match player row.
// Riot's local match data only includes this for some queues and phases, so an
// empty result simply means the board shows no badge.
func ultState(row map[string]any) string {
	for _, key := range []string{"UltReady", "ultReady", "UltimateReady", "ultimateReady"} {
		if v, ok := row[key].(bool); ok && v {
			return "ready"
		}
	}
	for _, key := range []string{"UltimatePoints", "ultimatePoints", "UltPoints", "ultPoints"} {
		v, ok := row[key]
		if !ok {
			continue
		}
		pts := num(v)
		if b, isBool := v.(bool); isBool {
			if b {
				return "ready"
			}
			continue
		}
		if pts >= 100 {
			return "ready"
		}
		if pts > 0 {
			if pts > 6 {
				pts = 6
			}
			return strconv.Itoa(pts)
		}
		return ""
	}
	return ""
}

func roster(node any, agents map[string]agentInfo) []player {
	acc := map[string]*player{}
	collectPlayers(node, "", agents, acc)
	out := make([]player, 0, len(acc))
	for _, p := range acc {
		if p.Name == "" {
			p.Name = "Player"
		}
		out = append(out, *p)
	}
	return out
}

func applyNames(players []player, book map[string][2]string) {
	for i := range players {
		if pair, ok := book[strings.ToLower(players[i].PUUID)]; ok {
			if players[i].Name == "" || players[i].Name == "Player" || players[i].Name == "Hidden" {
				if pair[0] != "" {
					players[i].Name = pair[0]
					players[i].Tag = pair[1]
				}
			}
		}
	}
}

func labelSides(players []player, queue string, roundsPlayed int) {
	for i := range players {
		players[i].Team = teamSide(players[i].Team, queue, roundsPlayed)
	}
}

func sideMode(queue string) bool {
	return !ffaQueue(queue) && !rawTeamQueue(queue)
}

func applyHistorySides(players []player, detail map[string]any, queue string) {
	rounds := 0
	for _, item := range asArr(pick(detail, "teams", "Teams")) {
		rounds += num(pick(asMap(item), "roundsWon", "numPoints", "RoundsWon"))
	}
	labelSides(players, queue, rounds)
}

func rankName(tier int) string {
	if tier < 3 {
		return "Unranked"
	}
	if tier >= 27 {
		return "Radiant"
	}
	names := []string{"Iron", "Bronze", "Silver", "Gold", "Platinum", "Diamond", "Ascendant", "Immortal"}
	n := tier - 3
	div := n / 3
	if div < 0 || div >= len(names) {
		return "Radiant"
	}
	return names[div] + " " + strconv.Itoa((n%3)+1)
}

func tierFromMMR(body map[string]any) (int, int) {
	if body == nil {
		return 0, 0
	}
	skills := asMap(pick(body, "QueueSkills", "queueSkills"))
	comp := asMap(pick(skills, "competitive", "Competitive"))
	seasons := asMap(pick(comp, "SeasonalInfoBySeasonID", "seasonalInfoBySeasonID"))
	var tier, rr int
	for _, item := range seasons {
		row := asMap(item)
		got := num(pick(row, "Rank", "rank", "CompetitiveTier", "competitiveTier"))
		if got >= tier {
			tier = got
			rr = num(pick(row, "RankedRating", "rankedRating"))
		}
	}
	if tier >= 3 {
		return tier, rr
	}
	latest := asMap(pick(body, "LatestCompetitiveUpdate", "latestCompetitiveUpdate"))
	if t := num(pick(latest, "TierAfterUpdate", "tierAfterUpdate")); t >= 3 {
		return t, num(pick(latest, "RankedRatingAfterUpdate", "rankedRatingAfterUpdate"))
	}
	for _, item := range asArr(pick(body, "Matches", "matches")) {
		row := asMap(item)
		if t := num(pick(row, "TierAfterUpdate", "tierAfterUpdate")); t >= 3 {
			return t, num(pick(row, "RankedRatingAfterUpdate", "rankedRatingAfterUpdate"))
		}
	}
	return 0, 0
}

func peakTier(body map[string]any) int {
	best := 0
	latest := asMap(pick(body, "LatestCompetitiveUpdate", "latestCompetitiveUpdate"))
	if t := num(pick(latest, "TierAfterUpdate", "tierAfterUpdate")); t > best {
		best = t
	}
	skills := asMap(pick(body, "QueueSkills", "queueSkills"))
	comp := asMap(pick(skills, "competitive", "Competitive"))
	seasons := asMap(pick(comp, "SeasonalInfoBySeasonID", "seasonalInfoBySeasonID"))
	for _, item := range seasons {
		row := asMap(item)
		for _, key := range []string{"HighestTierAchieved", "highestTierAchieved", "PeakRank", "peakRank", "CompetitiveTier", "competitiveTier", "Rank", "rank"} {
			if n := num(pick(row, key)); n > best {
				best = n
			}
		}
	}
	if tier, _ := tierFromMMR(body); tier > best {
		best = tier
	}
	return best
}

func edgeLabel(p player) string {
	if p.You {
		return "You"
	}
	if !blankName(p.Name) {
		return p.Name
	}
	if p.Agent != "" && p.Agent != "Picking" && p.Agent != "Locked" {
		return p.Agent
	}
	return "Player"
}

func niceGun(raw string) string {
	text := strings.TrimSpace(raw)
	if text == "" {
		return ""
	}
	if name, ok := gunNames[strings.ToLower(text)]; ok {
		return name
	}
	if strings.HasSuffix(text, "Ability") {
		return strings.TrimSuffix(text, "Ability")
	}
	return text
}

var gunNames = map[string]string{
	"29a0cfab-485b-f5d5-779a-b59f85e204a8":      "Classic",
	"42da8ccc-40d5-affc-beec-15aa47b42eda":      "Shorty",
	"44d4e95c-4157-0037-81b2-17841bf2e8e3":      "Frenzy",
	"1baa85b4-4c70-1284-64bb-6481dfc3bb4e":      "Ghost",
	"e336c6b8-418d-9340-d77f-7a9e4cfe0702":      "Sheriff",
	"f7e1b454-4ad4-1063-ec0a-159e56b58941":      "Bandit",
	"c4883e50-4494-202c-3ec3-6b8a9284f00b":      "Stinger",
	"462080d1-4035-2937-7c09-27aa2a5c27a7":      "Spectre",
	"910be174-449b-c412-ab22-d0873436b21b":      "Bucky",
	"ec845bf4-4f79-ddda-a3da-0db3774b2794":      "Judge",
	"ee8e8d15-496b-07ac-e5f6-8fae5d4c7b1a":      "Bulldog",
	"ae3de142-4d85-2547-dd26-4e90bed35cf7":      "Guardian",
	"4ade7faa-4cf1-8376-95ef-39884480959b":      "Phantom",
	"9c82e19d-4575-0200-1a81-3eacf00cf872":      "Vandal",
	"a03b24d3-4319-996d-0f8c-94bbfba1dfc7":      "Outlaw",
	"5f0aa613-4418-eb17-f821-079ba2276c3d":      "Marshal",
	"c4883e50-4494-202c-3ec3-6b8a9284f00b-op":   "Operator",
	"a03b24d3-4319-996d-0f8c-94bbfba1dfc7-ares": "Ares",
	"55d8a0f4-4274-ca67-fe2c-06ab45efdf58":      "Ares",
	"63e6c2b6-4a8e-869c-3d4c-e38355226584":      "Odin",
	"2f59173c-4bed-b6c3-2191-dea9b58be9c9":      "Melee",
	"ultimate":                                  "Ultimate",
}

func multiText(counts map[int]int) string {
	keys := make([]int, 0, len(counts))
	for k, n := range counts {
		if n > 0 {
			keys = append(keys, k)
		}
	}
	sort.Ints(keys)
	parts := make([]string, 0, len(keys))
	for _, k := range keys {
		parts = append(parts, strconv.Itoa(k)+":"+strconv.Itoa(counts[k]))
	}
	return strings.Join(parts, ",")
}

func aimedAt(x, y, facing, tx, ty float64) bool {
	dx, dy := tx-x, ty-y
	fx, fy := math.Cos(facing), math.Sin(facing)
	return fx*dx+fy*dy > 0.15*math.Hypot(dx, dy)
}

func looksUUID(id string) bool {
	if len(id) != 36 {
		return false
	}
	for i, r := range id {
		switch i {
		case 8, 13, 18, 23:
			if r != '-' {
				return false
			}
		default:
			if (r < '0' || r > '9') && (r < 'a' || r > 'f') && (r < 'A' || r > 'F') {
				return false
			}
		}
	}
	return true
}

func blankName(name string) bool {
	switch strings.ToLower(strings.TrimSpace(name)) {
	case "", "player", "hidden":
		return true
	default:
		return false
	}
}

func splitDisplay(raw string) (string, string) {
	raw = strings.TrimSpace(raw)
	if i := strings.LastIndex(raw, "#"); i > 0 {
		return strings.TrimSpace(raw[:i]), strings.TrimSpace(raw[i+1:])
	}
	return raw, ""
}

func parseNames(payload []byte) map[string][2]string {
	var rows []any
	if json.Unmarshal(payload, &rows) != nil {
		return namesFromAliases(payload)
	}
	out := map[string][2]string{}
	for _, item := range rows {
		row := asMap(item)
		id := strings.ToLower(str(pick(row, "Subject", "subject", "puuid", "PUUID")))
		if id == "" {
			continue
		}
		name := str(pick(row, "GameName", "gameName"))
		tag := str(pick(row, "TagLine", "tagLine"))
		if name == "" {
			name, tag = splitDisplay(str(pick(row, "DisplayName", "displayName")))
		}
		out[id] = [2]string{name, tag}
	}
	return out
}

func namedPlayers(match map[string]any, agents map[string]agentInfo) []player {
	var out []player
	addTeam := func(node any) {
		team := asMap(node)
		if len(team) == 0 {
			return
		}
		label := str(pick(team, "TeamID", "teamId"))
		for _, item := range asArr(pick(team, "Players", "players")) {
			row := asMap(item)
			if len(row) == 0 {
				continue
			}
			if str(pick(row, "TeamID", "teamId")) == "" && label != "" {
				row["TeamID"] = label
			}
			out = append(out, roster(row, agents)...)
		}
	}
	addTeam(pick(match, "AllyTeam", "allyTeam"))
	addTeam(pick(match, "EnemyTeam", "enemyTeam"))
	for _, team := range asArr(pick(match, "Teams", "teams")) {
		addTeam(team)
	}
	out = append(out, playersFromToken(str(pick(match, "TeamMatchToken", "teamMatchToken")))...)
	return mergePlayers(roster(match, agents), out)
}

func playersFromToken(raw string) []player {
	parts := strings.Split(raw, ".")
	if len(parts) < 2 {
		return nil
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		payload, err = base64.URLEncoding.DecodeString(parts[1])
		if err != nil {
			return nil
		}
	}
	var body any
	if json.Unmarshal(payload, &body) != nil {
		return nil
	}
	var out []player
	var walk func(any, string, string)
	walk = func(v any, team, party string) {
		switch t := v.(type) {
		case map[string]any:
			if next := str(pick(t, "teamId", "TeamID", "team")); next != "" && len(next) < 24 {
				team = next
			}
			if next := partyKey(t); next != "" {
				party = next
			}
			id := str(pick(t, "subject", "Subject", "puuid"))
			if looksUUID(id) {
				out = append(out, player{PUUID: id, Team: team, PartyID: party, Name: str(pick(t, "gameName", "GameName"))})
			}
			for key, child := range t {
				if party != "" && (strings.EqualFold(key, "party") || strings.EqualFold(key, "currentparty")) {
					continue
				}
				if value, ok := child.(string); ok && partyKey(map[string]any{key: value}) != "" {
					continue
				}
				walk(child, team, party)
			}
		case []any:
			for _, child := range t {
				walk(child, team, party)
			}
		case string:
			if looksUUID(t) && team != "" && len(team) < 24 {
				out = append(out, player{PUUID: t, Team: team, PartyID: party, Name: "Player"})
			}
		}
	}
	walk(body, "", "")
	return out
}

func mergePlayers(groups ...[]player) []player {
	order := []string{}
	by := map[string]player{}
	for _, group := range groups {
		for _, p := range group {
			id := strings.ToLower(p.PUUID)
			if id == "" {
				continue
			}
			prev, ok := by[id]
			if !ok {
				by[id] = p
				order = append(order, id)
				continue
			}
			if blankName(prev.Name) && !blankName(p.Name) {
				prev.Name, prev.Tag = p.Name, p.Tag
			}
			if prev.Team == "" || prev.Team == "Lobby" {
				prev.Team = p.Team
			}
			if prev.Agent == "" || prev.Agent == "Locked" || prev.Agent == "Picking" {
				if p.Agent != "" && p.Agent != "Locked" && p.Agent != "Picking" {
					prev.Agent, prev.AgentIcon = p.Agent, p.AgentIcon
				}
			}
			if prev.Tier == 0 && p.Tier > 0 {
				prev.Tier, prev.Rank = p.Tier, p.Rank
			}
			if prev.PartyID == "" && p.PartyID != "" {
				prev.PartyID = p.PartyID
			}
			if prev.Kills == "" && p.Kills != "" {
				prev.Kills, prev.Deaths, prev.Assists = p.Kills, p.Deaths, p.Assists
			}
			by[id] = prev
		}
	}
	out := make([]player, 0, len(order))
	for _, id := range order {
		out = append(out, by[id])
	}
	return out
}

func namesFromAliases(payload []byte) map[string][2]string {
	var body any
	if json.Unmarshal(payload, &body) != nil {
		return nil
	}
	out := map[string][2]string{}
	var walk func(any, string)
	walk = func(v any, id string) {
		switch t := v.(type) {
		case map[string]any:
			if next := str(pick(t, "puuid", "subject", "Subject")); looksUUID(next) {
				id = strings.ToLower(next)
			}
			name := str(pick(t, "game_name", "gameName", "GameName"))
			tag := str(pick(t, "tag_line", "tagLine", "TagLine"))
			if name == "" {
				name, tag = splitDisplay(str(pick(t, "displayName", "DisplayName")))
			}
			if id != "" && !blankName(name) {
				out[id] = [2]string{name, tag}
			}
			for _, child := range t {
				walk(child, id)
			}
		case []any:
			for _, child := range t {
				walk(child, id)
			}
		}
	}
	walk(body, "")
	return out
}

func parseRegion(logText string) (region, shard string) {
	text := strings.ToLower(logText)
	idx := strings.LastIndex(text, ".a.pvp.net")
	for idx >= 0 {
		start := strings.LastIndex(text[:idx], "glz-")
		if start >= 0 {
			chunk := text[start:idx]
			rest := strings.TrimPrefix(chunk, "glz-")
			parts := strings.Split(rest, ".")
			if len(parts) == 2 && strings.HasSuffix(parts[0], "-1") && parts[1] != "" {
				if region := strings.TrimSuffix(parts[0], "-1"); region != "" {
					return region, parts[1]
				}
			}
		}
		if start <= 0 {
			break
		}
		idx = strings.LastIndex(text[:start], ".a.pvp.net")
	}
	return "", ""
}

func parseClientVersion(logText string) string {
	for _, line := range strings.Split(logText, "\n") {
		low := strings.ToLower(line)
		if strings.Contains(low, "ci server version:") {
			parts := strings.SplitN(line, ":", 2)
			if len(parts) == 2 {
				return strings.TrimSpace(parts[1])
			}
		}
		// Scan fields instead of slicing the original line at an index from the
		// lowercased copy: invalid UTF-8 or non-ASCII text can change byte length.
		for _, field := range strings.Fields(line) {
			clean := strings.Trim(field, "\",()[]")
			lower := strings.ToLower(clean)
			if !strings.Contains(lower, "release-") || !strings.Contains(lower, "-shipping-") {
				continue
			}
			if i := strings.Index(lower, "release-"); i < len(clean) && strings.HasPrefix(strings.ToLower(clean[i:]), "release-") {
				return clean[i:]
			}
			return clean
		}
	}
	return ""
}

func startedLabel(ms int64) string {
	if ms <= 0 {
		return ""
	}
	if ms < 1_000_000_000_000 {
		ms *= 1000
	}
	return time.UnixMilli(ms).UTC().Format(time.RFC3339)
}

func queueOf(detail map[string]any) string {
	info := asMap(pick(detail, "matchInfo", "MatchInfo"))
	return str(pick(info, "queueID", "queueId", "QueueID"))
}

func buildRecent(detail map[string]any, self string, agents map[string]agentInfo) *recentMatch {
	info := asMap(pick(detail, "matchInfo", "MatchInfo"))
	if info == nil {
		return nil
	}
	queue := str(pick(info, "queueID", "queueId", "QueueID"))
	players := roster(pick(detail, "players", "Players"), agents)
	if len(players) == 0 {
		return nil
	}
	rawColor := map[string]string{}
	for i := range players {
		rawColor[strings.ToLower(players[i].PUUID)] = strings.ToLower(players[i].Team)
	}
	markParties(players, partyHintsFrom(players))
	applyHistorySides(players, detail, queue)
	var me *player
	for i := range players {
		if self != "" && strings.EqualFold(players[i].PUUID, self) {
			players[i].You = true
			me = &players[i]
		}
	}
	teams := asArr(pick(detail, "teams", "Teams"))
	scoreOf := map[string]int{}
	wonOf := map[string]*bool{}
	for _, item := range teams {
		team := asMap(item)
		id := strings.ToLower(str(pick(team, "teamId", "TeamID")))
		scoreOf[id] = num(pick(team, "roundsWon", "numPoints", "RoundsWon"))
		if _, ok := team["won"]; ok {
			wonOf[id] = boolPtr(team["won"] == true)
		}
		if _, ok := team["Won"]; ok {
			wonOf[id] = boolPtr(team["Won"] == true)
		}
	}
	row := &recentMatch{
		ID:      str(pick(info, "matchId", "MatchID")),
		Map:     prettyMap(str(pick(info, "mapId", "MapID"))),
		Mode:    prettyMode(queue),
		Server:  prettyServer(str(pick(info, "gamePodId", "GamePodID"))),
		Players: players,
		Started: int64(num(pick(info, "gameStartMillis", "GameStartMillis"))),
		Length:  num(pick(info, "gameLengthMillis", "GameLengthMillis")) / 1000,
		When:    startedLabel(int64(num(pick(info, "gameStartMillis", "GameStartMillis")))),
	}
	if row.Started > 0 && row.Started < 1_000_000_000_000 {
		row.Started *= 1000
	}
	blue, red := scoreOf["blue"], scoreOf["red"]
	if me != nil {
		mine := strings.ToLower(me.Team)
		if strings.Contains(strings.ToLower(mine), "attack") {
			row.Team1, row.Team2 = "Attackers", "Defenders"
		} else if strings.Contains(strings.ToLower(mine), "defend") {
			row.Team1, row.Team2 = "Defenders", "Attackers"
		}
		if won, ok := wonOf[colorOf(me.Team)]; ok {
			row.Won = won
		}
	}
	raw := ""
	if me != nil {
		raw = rawColor[strings.ToLower(me.PUUID)]
	}
	if row.Won == nil {
		if won, ok := wonOf[colorOf(raw)]; ok {
			row.Won = won
		} else if raw == "blue" || raw == "red" {
			mineScore := scoreOf[raw]
			otherScore := scoreOf["blue"]
			if raw == "blue" {
				otherScore = scoreOf["red"]
			}
			if mineScore != otherScore {
				row.Won = boolPtr(mineScore > otherScore)
			}
		}
	}
	if raw == "red" {
		row.Score1, row.Score2 = intPtr(red), intPtr(blue)
	} else {
		row.Score1, row.Score2 = intPtr(blue), intPtr(red)
	}
	if row.Team1 == "" {
		row.Team1, row.Team2 = "Blue", "Red"
	}
	return row
}

func colorOf(team string) string {
	low := strings.ToLower(team)
	if strings.Contains(low, "red") {
		return "red"
	}
	if strings.Contains(low, "blue") {
		return "blue"
	}
	return low
}

func addCombatStats(detail map[string]any, players []player) {
	by := combatByPlayer(detail)
	for i := range players {
		tot, ok := by[strings.ToLower(players[i].PUUID)]
		if !ok {
			continue
		}
		applyCombat(&players[i], tot)
	}
}

type combat struct {
	dmg, hs, body, leg, rounds, score, kills, deaths, assists int
}

func combatByPlayer(detail map[string]any) map[string]combat {
	out := map[string]combat{}
	for _, item := range asArr(pick(detail, "roundResults", "RoundResults")) {
		round := asMap(item)
		for _, stat := range asArr(pick(round, "playerStats", "PlayerStats")) {
			row := asMap(stat)
			id := strings.ToLower(str(pick(row, "subject", "Subject")))
			if id == "" {
				continue
			}
			cur := out[id]
			cur.rounds++
			cur.kills += len(asArr(pick(row, "kills", "Kills")))
			cur.score += num(pick(row, "score", "Score"))
			for _, hit := range asArr(pick(row, "damage", "Damage")) {
				dmg := asMap(hit)
				cur.dmg += num(pick(dmg, "damage", "Damage"))
				cur.hs += num(pick(dmg, "headshots", "Headshots"))
				cur.body += num(pick(dmg, "bodyshots", "Bodyshots"))
				cur.leg += num(pick(dmg, "legshots", "Legshots"))
			}
			out[id] = cur
		}
	}
	dead := map[string]int{}
	assist := map[string]int{}
	for _, item := range asArr(pick(detail, "roundResults", "RoundResults")) {
		for _, stat := range asArr(pick(asMap(item), "playerStats", "PlayerStats")) {
			for _, kill := range asArr(pick(asMap(stat), "kills", "Kills")) {
				row := asMap(kill)
				dead[strings.ToLower(str(pick(row, "victim", "Victim")))]++
				for _, a := range asArr(pick(row, "assistants", "Assistants")) {
					assist[strings.ToLower(str(a))]++
				}
			}
		}
	}
	for id, n := range dead {
		cur := out[id]
		cur.deaths = n
		out[id] = cur
	}
	for id, n := range assist {
		cur := out[id]
		cur.assists = n
		out[id] = cur
	}
	return out
}

func applyCombat(p *player, tot combat) {
	if p == nil {
		return
	}
	rounds := tot.rounds
	if rounds < 1 {
		rounds = 1
	}
	if p.Kills == "" && (tot.kills > 0 || tot.deaths > 0 || tot.assists > 0) {
		p.Kills = strconv.Itoa(tot.kills)
		p.Deaths = strconv.Itoa(tot.deaths)
		p.Assists = strconv.Itoa(tot.assists)
	}
	if tot.score > 0 {
		if p.Score == "" {
			p.Score = strconv.Itoa(tot.score)
		}
		if p.ACS == "" {
			p.ACS = strconv.Itoa(tot.score / rounds)
		}
	}
	if tot.dmg > 0 {
		p.Damage = strconv.Itoa(tot.dmg)
		p.ADR = strconv.Itoa(tot.dmg / rounds)
	}
	shots := tot.hs + tot.body + tot.leg
	if shots > 0 && p.HS == "" {
		p.HS = strconv.Itoa(tot.hs*100/shots) + "%"
		p.Body = strconv.Itoa(tot.body*100/shots) + "%"
		p.Legs = strconv.Itoa(tot.leg*100/shots) + "%"
		p.Heads = tot.hs
		p.Shots = shots
	}
}

func matchEdges(detail map[string]any, players []player) []killEdge {
	names := map[string]string{}
	for _, p := range players {
		names[strings.ToLower(p.PUUID)] = edgeLabel(p)
	}
	var edges []killEdge
	for _, item := range asArr(pick(detail, "roundResults", "RoundResults")) {
		round := asMap(item)
		n := num(pick(round, "roundNum", "RoundNum"))
		for _, stat := range asArr(pick(round, "playerStats", "PlayerStats")) {
			row := asMap(stat)
			kid := strings.ToLower(str(pick(row, "subject", "Subject")))
			for _, kill := range asArr(pick(row, "kills", "Kills")) {
				k := asMap(kill)
				vid := strings.ToLower(str(pick(k, "victim", "Victim")))
				loc := asMap(pick(k, "victimLocation", "VictimLocation"))
				kx, ky := killerPoint(k, kid)
				fin := asArr(pick(k, "finishingDamage", "FinishingDamage"))
				gun := ""
				if dmg := asMap(pick(k, "finishingDamage", "FinishingDamage")); dmg != nil {
					gun = niceGun(str(pick(dmg, "damageItem", "DamageItem")))
					if strings.EqualFold(str(pick(dmg, "damageType", "DamageType")), "Ability") && gun == "" {
						gun = "Ability"
					}
				}
				_ = fin
				edges = append(edges, killEdge{
					Round: n, T: num(pick(k, "timeSinceRoundStartMillis", "roundTime")),
					KID: kid, VID: vid, Killer: names[kid], Victim: names[vid], Gun: gun,
					KX: kx, KY: ky,
					VX: flt(pick(loc, "x", "X")), VY: flt(pick(loc, "y", "Y")),
				})
			}
		}
	}
	markEdgeFlags(edges, players)
	return edges
}

func killerPoint(k map[string]any, kid string) (float64, float64) {
	var fallback map[string]any
	for _, item := range asArr(pick(k, "playerLocations", "PlayerLocations")) {
		row := asMap(item)
		if row == nil {
			continue
		}
		loc := asMap(pick(row, "location", "Location"))
		if loc == nil {
			loc = row
		}
		if fallback == nil {
			fallback = loc
		}
		id := strings.ToLower(str(pick(row, "subject", "Subject")))
		if kid != "" && id == kid {
			return flt(pick(loc, "x", "X")), flt(pick(loc, "y", "Y"))
		}
	}
	if fallback == nil {
		return 0, 0
	}
	return flt(pick(fallback, "x", "X")), flt(pick(fallback, "y", "Y"))
}

func edgesHaveLines(edges []killEdge) bool {
	if len(edges) == 0 {
		return false
	}
	lined := 0
	for _, edge := range edges {
		if (edge.KX != 0 || edge.KY != 0) && (edge.VX != 0 || edge.VY != 0) {
			lined++
		}
	}
	return lined*2 >= len(edges)
}

func flt(v any) float64 {
	switch t := v.(type) {
	case float64:
		return t
	case json.Number:
		f, _ := t.Float64()
		return f
	case string:
		f, _ := strconv.ParseFloat(t, 64)
		return f
	default:
		return 0
	}
}

func relabelEdges(row *recentMatch) {
	if row == nil {
		return
	}
	names := map[string]string{}
	for _, p := range row.Players {
		names[strings.ToLower(p.PUUID)] = edgeLabel(p)
	}
	for i := range row.Edges {
		if name := names[strings.ToLower(row.Edges[i].KID)]; name != "" {
			row.Edges[i].Killer = name
		}
		if name := names[strings.ToLower(row.Edges[i].VID)]; name != "" {
			row.Edges[i].Victim = name
		}
	}
}

func matchRounds(detail map[string]any, players []player) []roundBeat {
	var me string
	var mine string
	for _, p := range players {
		if p.You {
			me = strings.ToLower(p.PUUID)
			mine = p.Team
		}
	}
	rawMine := ""
	for _, item := range asArr(pick(detail, "players", "Players")) {
		row := asMap(item)
		if strings.EqualFold(playerID(row), me) {
			rawMine = str(pick(row, "teamId", "TeamID"))
			break
		}
	}
	items := asArr(pick(detail, "roundResults", "RoundResults"))
	lastN := 0
	if n := len(items); n > 0 {
		lastN = num(pick(asMap(items[n-1]), "roundNum", "RoundNum"))
	}
	var out []roundBeat
	ys, ns := 0, 0
	queue := queueOf(detail)
	for _, item := range items {
		round := asMap(item)
		n := num(pick(round, "roundNum", "RoundNum"))
		winner := str(pick(round, "winningTeam", "WinningTeam"))
		side := roundSide(rawMine, mine, queue, n, lastN)
		you := roundWonBy(winner, rawMine, mine, side, queue, n)
		if you {
			ys++
		} else if winner != "" {
			ns++
		}
		vs := clutchCount(round, me, players)
		out = append(out, roundBeat{N: n, You: you, How: roundHow(round), Side: side, ScoreY: ys, ScoreN: ns, Vs: vs, Fail: vs > 0 && !you})
	}
	return out
}

// roundWonBy reports whether the round winner is the player's team. Teams swap
// sides at halftime, so the player's side after the match cannot be compared
// with the winning team's side in an earlier round; compare raw team ids first
// and fall back to the side each team had in that round.
func roundWonBy(winner, rawMine, mine, side, queue string, roundN int) bool {
	if strings.TrimSpace(winner) == "" || (strings.TrimSpace(rawMine) == "" && strings.TrimSpace(mine) == "") {
		return false
	}
	if rawMine != "" {
		if strings.EqualFold(winner, rawMine) {
			return true
		}
		w, m := colorOf(winner), colorOf(rawMine)
		if (w == "blue" || w == "red") && (m == "blue" || m == "red") {
			return w == m
		}
	}
	return side != "" && strings.EqualFold(teamSide(winner, queue, roundN), side)
}

func roundSide(raw, labeled, queue string, roundN, lastN int) string {
	if strings.TrimSpace(raw) != "" {
		return teamSide(raw, queue, roundN)
	}
	labeled = strings.TrimSpace(labeled)
	if labeled != "Attackers" && labeled != "Defenders" {
		return labeled
	}
	if sidesSwapped(queue, roundN) == sidesSwapped(queue, lastN) {
		return labeled
	}
	if labeled == "Attackers" {
		return "Defenders"
	}
	return "Attackers"
}

func roundHow(round map[string]any) string {
	text := strings.ToLower(str(pick(round, "roundResult", "RoundResult", "roundCeremony", "RoundCeremony")))
	switch {
	case strings.Contains(text, "defuse"):
		return "Defuse"
	case strings.Contains(text, "detonate") || strings.Contains(text, "boom"):
		return "Detonate"
	case strings.Contains(text, "elim"):
		return "Elimination"
	case strings.Contains(text, "time"):
		return "Time"
	default:
		if text == "" {
			return ""
		}
		return text
	}
}

func clutchCount(round map[string]any, me string, players []player) int {
	me = strings.ToLower(me)
	if me == "" || len(players) == 0 {
		return 0
	}
	side := map[string]string{}
	mine := ""
	for _, p := range players {
		id := strings.ToLower(p.PUUID)
		if id == "" {
			continue
		}
		side[id] = p.Team
		if id == me {
			mine = p.Team
		}
	}
	if mine == "" {
		return 0
	}
	type hit struct {
		at  int
		vid string
	}
	alive := map[string]bool{}
	kills := []hit{}
	for _, stat := range asArr(pick(round, "playerStats", "PlayerStats")) {
		row := asMap(stat)
		id := strings.ToLower(str(pick(row, "subject", "Subject")))
		if id == "" || side[id] == "" {
			continue
		}
		alive[id] = true
		for _, kill := range asArr(pick(row, "kills", "Kills")) {
			k := asMap(kill)
			kills = append(kills, hit{at: num(pick(k, "roundTime", "RoundTime", "time", "Time")), vid: strings.ToLower(str(pick(k, "victim", "Victim")))})
		}
	}
	sort.SliceStable(kills, func(i, j int) bool { return kills[i].at < kills[j].at })
	best := 0
	for _, k := range kills {
		if k.vid != "" {
			delete(alive, k.vid)
		}
		allies, enemies, meAlive := 0, 0, false
		for id := range alive {
			if id == me {
				meAlive = true
			}
			if side[id] == mine {
				allies++
			} else if side[id] != "" {
				enemies++
			}
		}
		if meAlive && allies == 1 && enemies >= 1 && enemies > best {
			best = enemies
		}
	}
	return best
}

func notePlants(detail map[string]any, players []player) {
	plants := map[string]int{}
	defuses := map[string]int{}
	for _, item := range asArr(pick(detail, "roundResults", "RoundResults")) {
		round := asMap(item)
		if id := strings.ToLower(str(pick(round, "bombPlanter", "BombPlanter"))); looksUUID(id) {
			plants[id]++
		}
		plant := asMap(pick(round, "plantPlayerLocations", "PlantPlayerLocations"))
		if id := strings.ToLower(str(pick(plant, "subject", "Subject"))); looksUUID(id) && plants[id] == 0 {
			plants[id]++
		}
		if id := strings.ToLower(str(pick(round, "bombDefuser", "BombDefuser"))); looksUUID(id) {
			defuses[id]++
		}
	}
	for i := range players {
		id := strings.ToLower(players[i].PUUID)
		if n := plants[id]; n > 0 {
			players[i].Plants = strconv.Itoa(n)
		}
		if n := defuses[id]; n > 0 {
			players[i].Defuses = strconv.Itoa(n)
		}
	}
}

func finalizeRecent(detail map[string]any, self string, agents map[string]agentInfo) *recentMatch {
	row := buildRecent(detail, self, agents)
	if row == nil {
		return nil
	}
	addCombatStats(detail, row.Players)
	notePlants(detail, row.Players)
	row.Edges = matchEdges(detail, row.Players)
	row.Rounds = matchRounds(detail, row.Players)
	row.Buys = matchBuys(detail, row.Players)
	row.Lines = len(row.Edges)
	relabelEdges(row)
	markEdgeFlags(row.Edges, row.Players)
	markRoundAces(row.Rounds, row.Edges, row.Players)
	return row
}

// markRoundAces flags rounds where the local player got all five kills. Round
// beats come from the scoreboard and do not carry kills per round, so this is
// read from the kill timeline and saved with the round pack for Highlights.
func markRoundAces(rounds []roundBeat, edges []killEdge, players []player) {
	if len(rounds) == 0 || len(edges) == 0 {
		return
	}
	me := ""
	for _, p := range players {
		if p.You {
			me = strings.ToLower(strings.TrimSpace(p.PUUID))
			break
		}
	}
	kills := map[int]int{}
	for _, edge := range edges {
		kid := strings.ToLower(strings.TrimSpace(edge.KID))
		if strings.EqualFold(strings.TrimSpace(edge.Killer), "You") || (me != "" && kid == me) {
			kills[edge.Round]++
		}
	}
	for i := range rounds {
		if kills[rounds[i].N] >= 5 {
			rounds[i].Ace = true
		}
	}
}
