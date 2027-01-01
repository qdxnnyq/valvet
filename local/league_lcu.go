package main

// League client readers that go beyond the live snapshot: friends, ranked
// stats, the lobby, champion masteries, the collection, the store, and the
// in-game live client data. Everything here is local to this PC: the League
// client API (lockfile + Basic auth) and the game's own live client on 2999.

import (
	"context"
	"crypto/tls"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

type leagueFriend struct {
	Name         string `json:"name"`
	Tag          string `json:"tag,omitempty"`
	Puuid        string `json:"puuid,omitempty"`
	SummonerID   int    `json:"summonerId,omitempty"`
	Icon         int    `json:"icon,omitempty"`
	Availability string `json:"availability,omitempty"`
	Status       string `json:"status,omitempty"`
	Game         string `json:"game,omitempty"`
	GameLabel    string `json:"gameLabel,omitempty"`
	Queue        string `json:"queue,omitempty"`
	GameTime     int    `json:"gameTime,omitempty"`
	PartySize    int    `json:"partySize,omitempty"`
	MaxParty     int    `json:"maxParty,omitempty"`
	partyGroup   string
	partyMembers []leaguePartyMember
	Champion     string `json:"champion,omitempty"`
	ChampionID   int    `json:"championId,omitempty"`
	Group        string `json:"group,omitempty"`
	Note         string `json:"note,omitempty"`
	Rank         string `json:"rank,omitempty"`
	RankQueue    string `json:"rankQueue,omitempty"`
	LP           int    `json:"lp,omitempty"`
	Level        int    `json:"level,omitempty"`
	Mastery      int    `json:"mastery,omitempty"`
	State        string `json:"state,omitempty"`
	Online       bool   `json:"online"`
	InGame       bool   `json:"inGame,omitempty"`
	Away         bool   `json:"away,omitempty"`
	Mobile       bool   `json:"mobile,omitempty"`
	LastSeen     int64  `json:"lastSeen,omitempty"`
	Since        int64  `json:"since,omitempty"`
}

type leagueRankEntry struct {
	Queue       string `json:"queue"`
	Label       string `json:"label"`
	Tier        string `json:"tier"`
	Division    string `json:"division,omitempty"`
	LP          int    `json:"lp"`
	Wins        int    `json:"wins"`
	Losses      int    `json:"losses"`
	WinRate     int    `json:"winRate"`
	HotStreak   bool   `json:"hotStreak,omitempty"`
	Provisional bool   `json:"provisional,omitempty"`
	Series      string `json:"series,omitempty"`
}

type leagueRanked struct {
	Entries      []leagueRankEntry `json:"entries"`
	TopQueue     string            `json:"topQueue,omitempty"`
	TopTier      string            `json:"topTier,omitempty"`
	TopDivision  string            `json:"topDivision,omitempty"`
	TopLP        int               `json:"topLp,omitempty"`
	PeakTier     string            `json:"peakTier,omitempty"`
	PeakDivision string            `json:"peakDivision,omitempty"`
}

type leagueLobby struct {
	QueueID   int            `json:"queueId,omitempty"`
	Queue     string         `json:"queue,omitempty"`
	Mode      string         `json:"mode,omitempty"`
	Map       string         `json:"map,omitempty"`
	PartyType string         `json:"partyType,omitempty"`
	MaxSize   int            `json:"maxSize,omitempty"`
	Members   []leaguePlayer `json:"members,omitempty"`
	IsCustom  bool           `json:"isCustom,omitempty"`
}

type leagueLiveEvent struct {
	Time int    `json:"time"`
	Kind string `json:"kind"`
	Text string `json:"text"`
}

type leagueLiveGame struct {
	OK        bool              `json:"ok"`
	Error     string            `json:"error,omitempty"`
	GameID    int64             `json:"gameId,omitempty"`
	Queue     string            `json:"queue,omitempty"`
	Mode      string            `json:"mode,omitempty"`
	Map       string            `json:"map,omitempty"`
	Duration  int               `json:"duration"`
	TeamOne   []leaguePlayer    `json:"teamOne"`
	TeamTwo   []leaguePlayer    `json:"teamTwo"`
	ScoreOne  int               `json:"scoreOne"`
	ScoreTwo  int               `json:"scoreTwo"`
	Events    []leagueLiveEvent `json:"events,omitempty"`
	UpdatedAt int64             `json:"updatedAt,omitempty"`
	AramLike  bool              `json:"aramLike,omitempty"`
	Arena     bool              `json:"arena,omitempty"`
	Family    string            `json:"family,omitempty"`
	Rules     *leagueModeRules  `json:"rules,omitempty"`
	Bench     []string          `json:"bench,omitempty"`
}

type leagueMastery struct {
	ChampionID int    `json:"championId"`
	Champion   string `json:"champion"`
	Level      int    `json:"level"`
	Points     int    `json:"points"`
	LastAt     int64  `json:"lastAt,omitempty"`
	Chest      bool   `json:"chest,omitempty"`
	Grade      string `json:"grade,omitempty"`
}

type leagueOwnedSkin struct {
	ID         int    `json:"id"`
	ChampionID int    `json:"championId"`
	Champion   string `json:"champion,omitempty"`
	Name       string `json:"name"`
	Rarity     string `json:"rarity,omitempty"`
	Owned      bool   `json:"owned,omitempty"`
	Base       bool   `json:"base,omitempty"`
	Tile       string `json:"tile,omitempty"`
	Splash     string `json:"splash,omitempty"`
}

type leagueCollChamp struct {
	ID         int      `json:"id"`
	Name       string   `json:"name"`
	Title      string   `json:"title,omitempty"`
	Alias      string   `json:"alias,omitempty"`
	Roles      []string `json:"roles,omitempty"`
	Owned      bool     `json:"owned"`
	FreeToPlay bool     `json:"freeToPlay,omitempty"`
	Mastery    int      `json:"mastery,omitempty"`
	Points     int      `json:"points,omitempty"`
	SkinsOwned int      `json:"skinsOwned,omitempty"`
	SkinsTotal int      `json:"skinsTotal,omitempty"`
	UpdatedAt  int64    `json:"updatedAt,omitempty"`
}

type leagueItem struct {
	ID    int      `json:"id"`
	Name  string   `json:"name"`
	Price int      `json:"price,omitempty"`
	Total int      `json:"total,omitempty"`
	Desc  string   `json:"desc,omitempty"`
	Icon  string   `json:"icon,omitempty"`
	Tags  []string `json:"tags,omitempty"`
	Into  []int    `json:"into,omitempty"`
	From  []int    `json:"from,omitempty"`
}

type leagueRune struct {
	ID    int    `json:"id"`
	Name  string `json:"name"`
	Desc  string `json:"desc,omitempty"`
	Icon  string `json:"icon,omitempty"`
	Style int    `json:"style,omitempty"`
}

type leagueRunePage struct {
	ID        int64    `json:"id"`
	Name      string   `json:"name"`
	Primary   string   `json:"primary,omitempty"`
	Secondary string   `json:"secondary,omitempty"`
	Runes     []string `json:"runes,omitempty"`
	Current   bool     `json:"current,omitempty"`
}

type leagueAsset struct {
	Body []byte
	Type string
	At   time.Time
}

// leagueInvCache remembers what the local player owns (champions and skins).
type leagueInvCache struct {
	mu     sync.Mutex
	champs map[int]leagueCollChamp
	owned  map[int]bool
	at     time.Time
}

var lolInv leagueInvCache

// leagueYouFrom maps /lol-summoner/v1/current-summoner.
func leagueYouFrom(v map[string]any) leagueYou {
	you := leagueYou{
		Name:     strings.TrimSpace(str(v["gameName"])),
		Tag:      strings.TrimSpace(str(v["tagLine"])),
		Level:    asInt(v["summonerLevel"]),
		Icon:     asInt(v["profileIconId"]),
		Summoner: strconv.FormatInt(leagueInt64(v["summonerId"]), 10),
		Puuid:    str(v["puuid"]),
	}
	if you.Name == "" {
		you.Name = strings.TrimSpace(str(v["displayName"]))
	}
	if you.Name == "" {
		you.Name = strings.TrimSpace(str(v["summonerName"]))
	}
	if i := strings.LastIndex(you.Name, "#"); i > 0 && you.Tag == "" {
		you.Name, you.Tag = you.Name[:i], you.Name[i+1:]
	}
	you.backgroundSkinID = leagueYouBackgroundID(v)
	if you.Icon == 0 {
		you.Icon = asInt(v["icon"])
	}
	return you
}

// leagueYouBackgroundID reads the profile background skin id from the shapes
// the client uses (current-summoner, chat /me and their nested lol block).
func leagueYouBackgroundID(v map[string]any) int {
	if v == nil {
		return 0
	}
	for _, src := range []map[string]any{v, asMap(v["lol"])} {
		if src == nil {
			continue
		}
		for _, k := range []string{"backgroundSkinId", "profileBackgroundSkinId", "backgroundSkinID"} {
			if id := asInt(src[k]); id > 0 {
				return id
			}
		}
	}
	return 0
}

// summonerNames resolves the summoner ids in a lobby or champ select session.
func (s *leagueStore) summonerNames(ctx context.Context, port, password string, cs map[string]any) map[int]string {
	out := map[int]string{}
	ids := []string{}
	for _, key := range []string{"myTeam", "theirTeam"} {
		for _, raw := range asList(cs[key]) {
			p := asMap(raw)
			id := leagueInt64(p["summonerId"])
			if id <= 0 {
				continue
			}
			ids = append(ids, strconv.FormatInt(id, 10))
			if name := strings.TrimSpace(str(p["gameName"])); name != "" {
				tag := strings.TrimSpace(str(p["tagLine"]))
				if tag != "" {
					name += "#" + tag
				}
				out[int(id)] = name
			}
		}
	}
	if len(ids) == 0 {
		return out
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://127.0.0.1:"+port+"/lol-summoner/v2/summoner-names?ids="+strings.Join(ids, "&ids="), nil)
	if err != nil {
		return out
	}
	req.Header.Set("Authorization", "Basic "+base64.StdEncoding.EncodeToString([]byte("riot:"+password)))
	resp, err := leagueHTTP().Do(req)
	if err != nil {
		return out
	}
	defer resp.Body.Close()
	var rows []map[string]any
	if json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&rows) != nil {
		return out
	}
	for _, row := range rows {
		if id := leagueInt64(row["summonerId"]); id > 0 {
			if name := strings.TrimSpace(str(row["displayName"])); name != "" {
				out[int(id)] = name
			}
		}
	}
	return out
}

func leagueInt64(v any) int64 {
	switch n := v.(type) {
	case float64:
		return int64(n)
	case json.Number:
		i, _ := n.Int64()
		return i
	case int:
		return int64(n)
	case int64:
		return n
	case string:
		i, _ := strconv.ParseInt(strings.TrimSpace(n), 10, 64)
		return i
	}
	return 0
}

// leagueParseClock reads a millisecond timestamp or League's "MMM dd, yyyy
// hh:mm:ss a" last-seen strings.
func leagueParseClock(v any) int64 {
	switch t := v.(type) {
	case float64:
		return int64(t)
	case string:
		t = strings.TrimSpace(t)
		if t == "" {
			return 0
		}
		if n, err := strconv.ParseInt(t, 10, 64); err == nil {
			return n
		}
		for _, layout := range []string{"Jan 02, 2006 3:04:05 PM", "Jan 2, 2006 3:04:05 PM", time.RFC3339} {
			if parsed, err := time.Parse(layout, t); err == nil {
				return parsed.UnixMilli()
			}
		}
	}
	return 0
}

// Keys are upper-case because leagueQueueTypeLabel upper-cases the queue
// before looking it up (RANKED_SOLO_5X5, not 5x5).
var leagueQueueTypeLabels = map[string]string{
	"RANKED_SOLO_5X5":      "Ranked Solo/Duo",
	"RANKED_FLEX_SR":       "Ranked Flex",
	"RANKED_FLEX_TT":       "Ranked Flex 3v3",
	"RANKED_TFT":           "TFT",
	"RANKED_TFT_DOUBLE_UP": "TFT Double Up",
	"RANKED_TFT_TURBO":     "Hyper Roll",
	"CHERRY":               "Arena",
	"ARAM_UNRANKED_5X5":    "ARAM",
	"KIWI":                 "ARAM: Mayhem",
	"NORMAL":               "Normal",
	"RANKED_PRIVATE":       "Custom",
}

func leagueQueueTypeLabel(q string) string {
	q = strings.ToUpper(strings.TrimSpace(q))
	if l, ok := leagueQueueTypeLabels[q]; ok {
		return l
	}
	if q == "" {
		return ""
	}
	return leagueQueueName(0, q)
}

var leagueTierRank = map[string]int{
	"IRON": 1, "BRONZE": 2, "SILVER": 3, "GOLD": 4, "PLATINUM": 5, "EMERALD": 6,
	"DIAMOND": 7, "MASTER": 8, "GRANDMASTER": 9, "CHALLENGER": 10,
}

func leagueTierLabel(tier, division string) string {
	tier = strings.ToUpper(strings.TrimSpace(tier))
	division = strings.ToUpper(strings.TrimSpace(division))
	if tier == "" || tier == "NONE" || tier == "UNRANKED" {
		return ""
	}
	title := strings.ToLower(tier)
	title = strings.ToUpper(title[:1]) + title[1:]
	if tier == "MASTER" || tier == "GRANDMASTER" || tier == "CHALLENGER" || division == "" || division == "NA" {
		return title
	}
	return title + " " + division
}

// leagueLolBlock returns the "lol" block of a /lol-chat/v1/friends row. Some
// client builds send it as a nested object and others as a JSON string; the
// string form has to be decoded or every friend reads as plain Online.
func leagueLolBlock(v any) map[string]any {
	if m := asMap(v); m != nil {
		return m
	}
	if s, ok := v.(string); ok && strings.TrimSpace(s) != "" {
		s = strings.TrimSpace(s)
		// Some builds wrap the JSON string one more time inside quotes.
		if strings.HasPrefix(s, "\"") {
			var inner string
			if json.Unmarshal([]byte(s), &inner) == nil && strings.TrimSpace(inner) != "" {
				s = strings.TrimSpace(inner)
			}
		}
		var m map[string]any
		if json.Unmarshal([]byte(s), &m) == nil {
			return m
		}
		// Some builds base64 the lol block like a presence blob.
		if m := decodePrivate(s); m != nil {
			return m
		}
	}
	return nil
}

// leagueGameKind normalises the League client's gameStatus (inGame, in_game,
// INGAME, champSelect, CHAMPION_SELECT, outOfGame, ...) to one lowercase token.
func leagueGameKind(v any) string {
	s := strings.ToLower(strings.TrimSpace(str(v)))
	s = strings.NewReplacer("_", "", "-", "", " ", "").Replace(s)
	switch s {
	case "ingame", "inmatch", "playing":
		return "ingame"
	case "championselect", "champselect", "select":
		return "championselect"
	case "hostinggame", "hosting":
		return "hostinggame"
	case "inqueue", "queue", "queued", "matchmaking", "searching":
		return "inqueue"
	case "lobby", "inlobby", "party":
		return "lobby"
	case "outofgame", "idle", "online", "menus", "home":
		return "outofgame"
	case "terminatedingame", "terminated", "leftgame":
		return "terminatedingame"
	}
	return s
}

// leagueFriendParty reads a friend's party size from the League client's row.
// Depending on the client build the count sits in the lol block, on the row
// itself (partySize / summonerCount / ...), or in a party object whose
// summoners/members list gives the size. Zero means the client did not say.
func leagueFriendParty(f, lol map[string]any) (int, int) {
	size, max := 0, 0
	readCounts := func(m map[string]any) {
		if m == nil {
			return
		}
		if n := asInt(pick(m, "partySize", "PartySize", "party_size", "summonerCount", "SummonerCount", "partyMemberCount", "memberCount", "numPlayers", "players")); n > size && n <= 10 {
			size = n
		}
		if n := asInt(pick(m, "maxPartySize", "MaxPartySize", "max_party_size", "maxSummoners", "partyMaxSize", "teamSize")); n > 0 && n <= 10 {
			max = n
		}
	}
	readPartyList := func(raw any) {
		if raw == nil {
			return
		}
		p := jsonObject(raw)
		if p == nil {
			if s, ok := raw.(string); ok {
				p = decodePrivate(s)
			}
		}
		if p == nil {
			return
		}
		readCounts(p)
		for _, listKey := range []string{"summoners", "members", "partyMembers", "players", "Members", "Summoners"} {
			if list := asArr(p[listKey]); len(list) > size && len(list) <= 10 {
				size = len(list)
			}
		}
	}
	for _, m := range []map[string]any{lol, f} {
		if m == nil {
			continue
		}
		readCounts(m)
		for _, key := range []string{"party", "pty", "Party", "partyInfo", "partyPresence"} {
			readPartyList(m[key])
		}
	}
	if size > 0 && max == 0 {
		max = 5
	}
	return size, max
}

// leagueFriendsFrom maps /lol-chat/v1/friends.
func leagueFriendsFrom(v any, champs map[int]leagueChampion) []leagueFriend {
	out := []leagueFriend{}
	for _, raw := range asList(v) {
		f := asMap(raw)
		if f == nil {
			continue
		}
		row := leagueFriend{
			Name:         strings.TrimSpace(str(f["gameName"])),
			Tag:          strings.TrimSpace(str(f["gameTag"])),
			Puuid:        str(f["puuid"]),
			SummonerID:   asInt(f["summonerId"]),
			Icon:         asInt(f["icon"]),
			Availability: strings.ToLower(str(f["availability"])),
			Status:       strings.TrimSpace(str(f["statusMessage"])),
			Group:        strings.TrimSpace(str(f["groupName"])),
			Note:         strings.TrimSpace(str(f["note"])),
			LastSeen:     leagueParseClock(f["lastSeenOnlineTimestamp"]),
		}
		if row.Name == "" {
			row.Name = strings.TrimSpace(str(f["name"]))
		}
		if row.Group == "" {
			row.Group = strings.TrimSpace(str(f["displayGroupName"]))
		}
		lol := leagueLolBlock(f["lol"])
		if lol == nil {
			lol = map[string]any{}
		}
		// Some client builds publish the game fields at the top level of the
		// friend row instead of inside "lol". Use those when the block itself
		// has no active game state (or is missing altogether).
		status := leagueGameKind(lol["gameStatus"])
		if top := leagueGameKind(pick(f, "gameStatus", "gameStatusString", "lolGameStatus")); top != "" && top != "outofgame" && (status == "" || status == "outofgame") {
			status = top
		}
		lolQueue := str(lol["gameQueueType"])
		if lolQueue == "" {
			lolQueue = str(pick(f, "gameQueueType", "lolGameQueueType"))
		}
		lolChamp := asInt(lol["championId"])
		if lolChamp <= 0 {
			lolChamp = asInt(pick(f, "championId"))
		}
		row.PartySize, row.MaxParty = leagueFriendParty(f, lol)
		row.partyGroup, row.partyMembers = leagueFriendPartyInfo(f, lol)
		// League friend rows can say inGame while still publishing a pre-game
		// party count (for example, 3/5 ARAM). Keep that party state as lobby.
		if status == "ingame" && row.PartySize > 0 {
			status = "lobby"
		}
		rankTier := strings.TrimSpace(str(pick(lol, "rankedTier", "tier")))
		if rankTier == "" {
			rankTier = strings.TrimSpace(str(pick(f, "rankedTier", "tier")))
		}
		if len(lol) > 0 || status != "" || lolQueue != "" || lolChamp > 0 || rankTier != "" {
			queue := lolQueue
			row.Queue = leagueQueueTypeLabel(queue)
			row.Game = status
			row.ChampionID = lolChamp
			if row.ChampionID > 0 {
				row.Champion = leagueChampName(champs, row.ChampionID)
			}
			if ts := leagueParseClock(lol["timeStamp"]); ts > 0 {
				row.Since = ts
			}
			switch status {
			case "ingame":
				row.InGame = true
				row.GameLabel = "In game"
				if row.Queue != "" {
					row.GameLabel += " · " + row.Queue
				}
				if row.Champion != "" {
					row.GameLabel += " · " + row.Champion
				}
			case "championselect":
				row.InGame = true
				row.GameLabel = "In champ select"
				if row.Queue != "" {
					row.GameLabel += " · " + row.Queue
				}
			case "hostinggame":
				row.GameLabel = "Hosting a game"
			case "inqueue":
				row.GameLabel = "In queue"
				if row.Queue != "" {
					row.GameLabel += " · " + row.Queue
				}
			case "lobby":
				row.GameLabel = "In lobby"
				if row.Queue != "" {
					row.GameLabel += " · " + row.Queue
				}
			case "outofgame":
				// idle
			case "terminatedingame":
				row.GameLabel = "Left a game"
			}
			if tier := strings.ToUpper(rankTier); tier != "" && tier != "NONE" && tier != "UNRANKED" {
				division := str(pick(lol, "rankedDivision", "division"))
				if division == "" {
					division = str(pick(f, "rankedDivision", "division"))
				}
				lp := pick(lol, "rankedLeaguePoints", "leaguePoints")
				if lp == nil {
					lp = pick(f, "rankedLeaguePoints", "leaguePoints")
				}
				queue := str(pick(lol, "rankedQueue", "queueType"))
				if queue == "" {
					queue = str(pick(f, "rankedQueue", "queueType"))
				}
				row.Rank = leagueTierLabel(tier, division)
				row.LP = asInt(lp)
				row.RankQueue = leagueQueueTypeLabel(queue)
			}
			row.Mastery = asInt(lol["masteryScore"])
		}
		row.Online = row.Availability != "" && row.Availability != "offline"
		// No availability field at all, but the client says the friend is in
		// a match, queue or lobby: they are online.
		if row.Availability == "" && (row.InGame || row.Game == "inqueue" || row.Game == "lobby" || row.Game == "hostinggame") {
			row.Online = true
		}
		if row.Availability == "away" || row.Availability == "dnd" {
			row.Away = true
		}
		if row.Availability == "mobile" {
			row.Mobile = true
			row.Online = true
		}
		out = append(out, row)
	}
	return sortLeagueFriends(out)
}

// leagueRankedFrom maps /lol-ranked/v1/current-ranked-stats.
func leagueRankedFrom(v any) leagueRanked {
	out := leagueRanked{Entries: []leagueRankEntry{}}
	root := asMap(v)
	if root == nil {
		return out
	}
	parseEntry := func(queue string, raw map[string]any) (leagueRankEntry, bool) {
		if raw == nil {
			return leagueRankEntry{}, false
		}
		tier := strings.ToUpper(strings.TrimSpace(str(raw["tier"])))
		if tier == "" || tier == "NONE" || tier == "UNRANKED" {
			return leagueRankEntry{}, false
		}
		q := strings.ToUpper(strings.TrimSpace(str(raw["queueType"])))
		if q == "" {
			q = strings.ToUpper(queue)
		}
		e := leagueRankEntry{
			Queue:     q,
			Label:     leagueQueueTypeLabel(q),
			Tier:      tier,
			Division:  strings.ToUpper(str(raw["division"])),
			LP:        asInt(raw["leaguePoints"]),
			Wins:      asInt(raw["wins"]),
			Losses:    asInt(raw["losses"]),
			HotStreak: raw["hotStreak"] == true,
		}
		if e.Label == "" {
			e.Label = leagueTierLabel(q, "")
		}
		if raw["isProvisional"] == true {
			e.Provisional = true
		}
		if e.Division == "NA" {
			e.Division = ""
		}
		if n := e.Wins + e.Losses; n > 0 {
			e.WinRate = e.Wins * 100 / n
		}
		if ms := asMap(raw["miniSeries"]); ms != nil {
			e.Series = fmt.Sprintf("%d–%d (%d left)", asInt(ms["wins"]), asInt(ms["losses"]), asInt(ms["target"])-asInt(ms["wins"]))
		}
		return e, true
	}
	seen := map[string]bool{}
	for _, raw := range asList(root["queues"]) {
		m := asMap(raw)
		if e, ok := parseEntry("", m); ok && !seen[e.Queue] {
			seen[e.Queue] = true
			out.Entries = append(out.Entries, e)
		}
	}
	if len(out.Entries) == 0 {
		for q, raw := range asMap(root["queueMap"]) {
			if m := asMap(raw); m != nil {
				if e, ok := parseEntry(q, m); ok {
					out.Entries = append(out.Entries, e)
				}
			}
		}
	}
	if len(out.Entries) == 0 {
		if e, ok := parseEntry("", asMap(root["highestRankedEntrySR"])); ok {
			e.Queue = "RANKED_SOLO_5x5"
			e.Label = "Solo/Duo"
			out.Entries = append(out.Entries, e)
		}
	}
	order := func(e leagueRankEntry) int {
		if e.Queue == "RANKED_SOLO_5x5" {
			return 0
		}
		if e.Queue == "RANKED_FLEX_SR" {
			return 1
		}
		return 2
	}
	sort.SliceStable(out.Entries, func(i, j int) bool {
		if order(out.Entries[i]) != order(out.Entries[j]) {
			return order(out.Entries[i]) < order(out.Entries[j])
		}
		return out.Entries[i].Label < out.Entries[j].Label
	})
	score := func(e leagueRankEntry) int {
		n := leagueTierRank[e.Tier]*10000 + divisionRank(e.Division)*1000 + e.LP
		if e.Queue != "RANKED_SOLO_5x5" && e.Queue != "RANKED_FLEX_SR" {
			n -= 100000
		}
		return n
	}
	best := -1
	for i, e := range out.Entries {
		if best < 0 || score(e) > score(out.Entries[best]) {
			best = i
		}
	}
	if best >= 0 {
		b := out.Entries[best]
		out.TopQueue, out.TopTier, out.TopDivision, out.TopLP = b.Queue, b.Tier, b.Division, b.LP
	}
	peakTier := strings.ToUpper(str(root["highestPreviousSeasonAchievedTier"]))
	if t := strings.ToUpper(str(root["highestPreviousSeasonEndTier"])); leagueTierRank[t] > leagueTierRank[peakTier] {
		peakTier = t
		out.PeakDivision = strings.ToUpper(str(root["highestPreviousSeasonEndDivision"]))
	} else {
		out.PeakDivision = strings.ToUpper(str(root["highestPreviousSeasonAchievedDivision"]))
	}
	out.PeakTier = peakTier
	return out
}

func divisionRank(d string) int {
	switch strings.ToUpper(d) {
	case "I":
		return 4
	case "II":
		return 3
	case "III":
		return 2
	case "IV":
		return 1
	}
	return 0
}

// leagueLobbyFrom maps /lol-lobby/v2/lobby.
func leagueLobbyFrom(lobby map[string]any, champs map[int]leagueChampion, me leagueYou) *leagueLobby {
	if lobby == nil {
		return nil
	}
	out := &leagueLobby{PartyType: str(lobby["partyType"])}
	cfg := asMap(lobby["gameConfig"])
	if cfg != nil {
		out.QueueID = asInt(cfg["queueId"])
		out.Mode = strings.ToUpper(str(cfg["gameMode"]))
		out.MaxSize = asInt(cfg["maxTeamSize"])
		if out.MaxSize == 0 {
			out.MaxSize = asInt(cfg["maxLobbySize"])
		}
		if out.QueueID == 0 && out.Mode == "" {
			if out.QueueID == 0 && len(asList(lobby["members"])) == 0 {
				return nil
			}
		}
		if mid := asInt(cfg["mapId"]); mid > 0 {
			out.Map = leagueMapName(mid)
		}
		if t := strings.ToLower(str(cfg["type"])); t == "custom" || t == "tournament" {
			out.IsCustom = true
		}
		if cfg["isCustom"] == true {
			out.IsCustom = true
		}
	}
	out.Queue = leagueQueueName(out.QueueID, out.Mode)
	if out.Queue == "" || (out.QueueID == 0 && out.Mode == "") {
		if len(asList(lobby["members"])) <= 1 && str(lobby["partyType"]) == "open" {
			return nil
		}
	}
	for _, raw := range asList(lobby["members"]) {
		m := asMap(raw)
		if m == nil {
			continue
		}
		name := strings.TrimSpace(str(m["summonerName"]))
		if name == "" {
			name = strings.TrimSpace(str(m["gameName"]))
		}
		tag := strings.TrimSpace(str(m["tagLine"]))
		if name == "" {
			name = str(m["puuid"])
		}
		pos := strings.ToUpper(str(m["firstPositionPreference"]))
		row := leaguePlayer{
			ChampionID: asInt(m["championId"]),
			Name:       name,
			Tag:        tag,
			Position:   leaguePositionLabel(pos),
			Leader:     m["isLeader"] == true,
			Ready:      m["ready"] == true,
			Icon:       asInt(m["summonerIconId"]),
			Puuid:      str(m["puuid"]),
			Level:      asInt(m["summonerLevel"]),
			Sub:        leaguePositionLabel(strings.ToUpper(str(m["secondPositionPreference"]))),
			Team:       100,
		}
		if name == me.Name && (tag == "" || tag == me.Tag) {
			row.Local = true
		}
		row.Champion = leagueChampName(champs, row.ChampionID)
		row.Roles = leagueChampRoles(champs, row.ChampionID)
		out.Members = append(out.Members, row)
	}
	if out.MaxSize == 0 && len(out.Members) > 0 {
		out.MaxSize = len(out.Members)
	}
	return out
}

// masteries reads every champion mastery for the local summoner.
func (s *leagueStore) masteries(ctx context.Context, port, password, summonerID string, champs map[int]leagueChampion) map[int]leagueMastery {
	s.mu.Lock()
	if s.mas != nil && time.Since(s.masAt) < 2*time.Minute {
		out := s.mas
		s.mu.Unlock()
		return out
	}
	s.mu.Unlock()
	out := map[int]leagueMastery{}
	if summonerID != "" && summonerID != "0" {
		if v, err := s.get(ctx, port, password, "/lol-collections/v1/inventories/"+summonerID+"/champion-mastery"); err == nil {
			for _, raw := range asList(v) {
				m := asMap(raw)
				id := asInt(m["championId"])
				if id <= 0 {
					continue
				}
				out[id] = leagueMastery{
					ChampionID: id,
					Champion:   leagueChampName(champs, id),
					Level:      asInt(m["championLevel"]),
					Points:     asInt(m["championPoints"]),
					LastAt:     leagueInt64(m["lastPlayTime"]),
					Chest:      m["chestGranted"] == true,
					Grade:      strings.TrimSpace(str(m["highestGrade"])),
				}
			}
		}
	}
	s.mu.Lock()
	if len(out) > 0 {
		s.mas = out
		s.masAt = time.Now()
	} else if s.mas != nil && time.Since(s.masAt) < 10*time.Minute {
		out = s.mas
	}
	s.mu.Unlock()
	return out
}

// skins loads the skin catalog from the client's game data (cached).
func (s *leagueStore) skinCatalog(ctx context.Context, port, password string, champs map[int]leagueChampion) map[int]leagueOwnedSkin {
	s.mu.Lock()
	if s.skins != nil && time.Since(s.skinsAt) < leagueChampTTL {
		out := s.skins
		s.mu.Unlock()
		return out
	}
	s.mu.Unlock()
	v, err := s.get(ctx, port, password, "/lol-game-data/assets/v1/skins.json")
	if err != nil {
		s.mu.Lock()
		out := s.skins
		s.mu.Unlock()
		if out == nil {
			out = map[int]leagueOwnedSkin{}
		}
		return out
	}
	out := map[int]leagueOwnedSkin{}
	for key, raw := range asMap(v) {
		m := asMap(raw)
		if m == nil {
			continue
		}
		id := asInt(m["id"])
		if id == 0 {
			id, _ = strconv.Atoi(key)
		}
		if id <= 0 {
			continue
		}
		cid := asInt(m["championId"])
		if cid <= 0 && id >= 1000 {
			// The game-data skin catalog carries no championId: the champion
			// is the skin id without its last three digits (103002 -> 103).
			cid = id / 1000
		}
		out[id] = leagueOwnedSkin{
			ID: id, ChampionID: cid, Champion: leagueChampName(champs, cid),
			Name: strings.TrimSpace(str(m["name"])), Rarity: strings.TrimPrefix(strings.TrimSpace(str(m["rarity"])), "k"),
			Tile: str(m["tilePath"]), Splash: str(m["uncenteredSplashPath"]),
			Base: id == cid*1000,
		}
	}
	s.mu.Lock()
	if len(out) > 0 {
		s.skins = out
		s.skinsAt = time.Now()
	}
	s.mu.Unlock()
	return out
}

// leagueChampionsInventory reads what the local player owns, with skins.
// Cached for two minutes. Falls back to the last copy when the client closes.
func leagueChampionsInventory(ctx context.Context, port, password string, summonerID int, champs map[int]leagueChampion) (map[int]leagueCollChamp, map[int]bool) {
	lolInv.mu.Lock()
	if lolInv.champs != nil && time.Since(lolInv.at) < 2*time.Minute {
		c, o := lolInv.champs, lolInv.owned
		lolInv.mu.Unlock()
		return c, o
	}
	lolInv.mu.Unlock()
	if summonerID <= 0 {
		return map[int]leagueCollChamp{}, map[int]bool{}
	}
	v, err := lolStore.get(ctx, port, password, "/lol-champions/v1/inventories/"+strconv.Itoa(summonerID)+"/champions")
	if err != nil {
		lolInv.mu.Lock()
		defer lolInv.mu.Unlock()
		if lolInv.champs != nil {
			return lolInv.champs, lolInv.owned
		}
		return map[int]leagueCollChamp{}, map[int]bool{}
	}
	coll := map[int]leagueCollChamp{}
	owned := map[int]bool{}
	for _, raw := range asList(v) {
		m := asMap(raw)
		id := asInt(m["id"])
		if id <= 0 {
			continue
		}
		own := asMap(m["ownership"])
		row := leagueCollChamp{
			ID: id, Name: strings.TrimSpace(str(m["name"])), Title: strings.TrimSpace(str(m["title"])),
			Alias: str(m["alias"]), Owned: own["owned"] == true, FreeToPlay: m["freeToPlay"] == true,
			UpdatedAt: leagueInt64(m["lastPlayTime"]),
		}
		if c, ok := champs[id]; ok {
			row.Roles = c.Roles
			if row.Name == "" {
				row.Name = c.Name
			}
		} else {
			for _, r := range asList(m["roles"]) {
				if s := strings.ToUpper(strings.TrimSpace(str(r))); s != "" {
					row.Roles = append(row.Roles, s)
				}
			}
		}
		for _, sraw := range asList(m["skins"]) {
			sm := asMap(sraw)
			sid := asInt(sm["id"])
			if sid <= 0 || sid == id*1000 {
				continue
			}
			row.SkinsTotal++
			sown := asMap(sm["ownership"])["owned"] == true || sm["owned"] == true || sm["isOwned"] == true || sm["unlocked"] == true
			if sown {
				row.SkinsOwned++
				owned[sid] = true
			}
		}
		if row.Owned {
			owned[id] = true
		}
		coll[id] = row
	}
	lolInv.mu.Lock()
	if len(coll) > 0 {
		lolInv.champs, lolInv.owned, lolInv.at = coll, owned, time.Now()
	}
	resC, resO := lolInv.champs, lolInv.owned
	lolInv.mu.Unlock()
	if resC == nil {
		resC, resO = coll, owned
	}
	return resC, resO
}

// items loads the item catalog from the client's game data (cached).
func (s *leagueStore) items(ctx context.Context, port, password string) map[int]leagueItem {
	s.mu.Lock()
	if s.itemIdx != nil && time.Since(s.itemAt) < leagueChampTTL {
		out := s.itemIdx
		s.mu.Unlock()
		return out
	}
	s.mu.Unlock()
	v, err := s.get(ctx, port, password, "/lol-game-data/assets/v1/items.json")
	if err != nil {
		s.mu.Lock()
		out := s.itemIdx
		s.mu.Unlock()
		if out == nil {
			out = map[int]leagueItem{}
		}
		return out
	}
	out := map[int]leagueItem{}
	for _, raw := range asList(v) {
		m := asMap(raw)
		id := asInt(m["id"])
		if id <= 0 || str(m["name"]) == "" {
			continue
		}
		if m["inStore"] == false && m["active"] == false {
			continue
		}
		if len(asList(m["from"])) == 0 && len(asList(m["to"])) == 0 && m["inStore"] != true {
			continue
		}
		row := leagueItem{
			ID: id, Name: str(m["name"]), Price: asInt(m["price"]), Total: asInt(m["priceTotal"]),
			Desc: strings.TrimSpace(str(m["description"])), Icon: str(m["iconPath"]),
		}
		for _, t := range asList(m["tags"]) {
			if ts := strings.TrimSpace(str(t)); ts != "" {
				row.Tags = append(row.Tags, ts)
			}
		}
		for _, n := range asList(m["into"]) {
			row.Into = append(row.Into, asInt(n))
		}
		for _, n := range asList(m["from"]) {
			row.From = append(row.From, asInt(n))
		}
		out[id] = row
	}
	s.mu.Lock()
	if len(out) > 0 {
		s.itemIdx = out
		s.itemAt = time.Now()
	}
	s.mu.Unlock()
	return out
}

// perks loads runes and styles from the client's game data (cached).
func (s *leagueStore) runeData(ctx context.Context, port, password string) map[int]leagueRune {
	s.mu.Lock()
	if s.perks != nil && time.Since(s.perksAt) < leagueChampTTL {
		out := s.perks
		s.mu.Unlock()
		return out
	}
	s.mu.Unlock()
	out := map[int]leagueRune{}
	styles := map[int]string{}
	if v, err := s.get(ctx, port, password, "/lol-game-data/assets/v1/perkstyles.json"); err == nil {
		for _, raw := range asList(asMap(v)["styles"]) {
			m := asMap(raw)
			if id := asInt(m["id"]); id > 0 {
				styles[id] = str(m["name"])
				out[-id] = leagueRune{ID: -id, Name: str(m["name"]), Icon: str(m["iconPath"])}
			}
		}
	}
	if v, err := s.get(ctx, port, password, "/lol-game-data/assets/v1/perks.json"); err == nil {
		for _, raw := range asList(v) {
			m := asMap(raw)
			id := asInt(m["id"])
			if id <= 0 {
				continue
			}
			out[id] = leagueRune{ID: id, Name: str(m["name"]), Desc: strings.TrimSpace(str(m["shortDesc"])), Icon: str(m["iconPath"])}
		}
	}
	_ = styles
	s.mu.Lock()
	if len(out) > 0 {
		s.perks = out
		s.perksAt = time.Now()
	}
	s.mu.Unlock()
	return out
}

// asset fetches a game-data file (champion icon, item icon, skin tile) from
// the client and caches it in memory.
func (s *leagueStore) asset(ctx context.Context, port, password, path string) (leagueAsset, error) {
	if !strings.HasPrefix(path, "/lol-game-data/assets/") || strings.Contains(path, "..") {
		return leagueAsset{}, errors.New("asset not allowed")
	}
	s.mu.Lock()
	if a, ok := s.assets[path]; ok && time.Since(a.At) < 30*time.Minute {
		s.mu.Unlock()
		return a, nil
	}
	if t, ok := s.fails[path]; ok && time.Since(t) < 45*time.Second {
		s.mu.Unlock()
		return leagueAsset{}, errors.New("asset unavailable")
	}
	s.mu.Unlock()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://127.0.0.1:"+port+path, nil)
	if err != nil {
		return leagueAsset{}, err
	}
	req.Header.Set("Authorization", "Basic "+base64.StdEncoding.EncodeToString([]byte("riot:"+password)))
	resp, err := leagueHTTP().Do(req)
	if err != nil {
		s.assetFail(path)
		return leagueAsset{}, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		s.assetFail(path)
		return leagueAsset{}, fmt.Errorf("asset returned %d", resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 12<<20))
	if err != nil || len(body) == 0 {
		s.assetFail(path)
		return leagueAsset{}, errors.New("asset read failed")
	}
	a := leagueAsset{Body: body, Type: resp.Header.Get("Content-Type"), At: time.Now()}
	if a.Type == "" {
		a.Type = http.DetectContentType(body)
	}
	s.mu.Lock()
	if s.assets == nil {
		s.assets = map[string]leagueAsset{}
	}
	if len(s.assets) > 300 {
		s.assets = map[string]leagueAsset{}
	}
	s.assets[path] = a
	s.mu.Unlock()
	return a, nil
}

func (s *leagueStore) assetFail(path string) {
	s.mu.Lock()
	if s.fails == nil {
		s.fails = map[string]time.Time{}
	}
	s.fails[path] = time.Now()
	s.mu.Unlock()
}

// liveHTTP talks to the game's own live client API on 127.0.0.1:2999.
func leagueLiveHTTP() *http.Client {
	return &http.Client{
		Timeout: 1500 * time.Millisecond,
		Transport: &http.Transport{
			TLSClientConfig:     &tls.Config{InsecureSkipVerify: true}, // self-signed local cert
			DisableKeepAlives:   true,
			MaxIdleConnsPerHost: 1,
		},
	}
}

// liveRead reads the in-game state from the live client. Returns nil when no
// game is running. Results are cached for three seconds.
func (s *leagueStore) liveRead(ctx context.Context, champs map[int]leagueChampion, me leagueYou) *leagueLiveGame {
	s.mu.Lock()
	if s.live != nil && time.Since(s.liveAt) < 3*time.Second {
		out := s.live
		s.mu.Unlock()
		return out
	}
	s.mu.Unlock()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://127.0.0.1:2999/liveclientdata/allgamedata", nil)
	if err != nil {
		return nil
	}
	resp, err := leagueLiveHTTP().Do(req)
	if err != nil {
		return nil
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil
	}
	var root map[string]any
	if json.NewDecoder(io.LimitReader(resp.Body, 4<<20)).Decode(&root) != nil {
		return nil
	}
	gd := asMap(root["gameData"])
	if gd == nil {
		return nil
	}
	out := &leagueLiveGame{OK: true, TeamOne: []leaguePlayer{}, TeamTwo: []leaguePlayer{}, UpdatedAt: time.Now().UnixMilli()}
	out.Duration = int(asFloat(gd["gameTime"]))
	out.Mode = strings.ToUpper(str(gd["gameMode"]))
	mapNumber := asInt(gd["mapNumber"])
	if n := mapNumber; n > 0 {
		out.Map = leagueMapName(n)
	}
	if out.Map == "" {
		out.Map = strings.TrimSpace(str(gd["mapName"]))
	}
	// Every mode keeps only the events that exist in it: ARAM and Brawl have
	// no dragons, Baron, Herald or inhibitors; Arena and Swarm have no turrets
	// either; TFT has none of it.
	if out.Mode == "" {
		switch mapNumber {
		case 12:
			out.Mode = "ARAM"
		case 30:
			out.Mode = "CHERRY"
		}
	}
	out.Family = leagueModeFamily(0, out.Mode, out.Map, "")
	rules := leagueModeRulesFor(out.Family)
	out.Rules = &rules
	out.AramLike = out.Family == modeAram || out.Family == modeBrawl
	out.Arena = out.Family == modeArena
	active := asMap(root["activePlayer"])
	activeName, activeTag, activePuuid := leagueRiotIdentity(active)
	champByName := map[string]leagueChampion{}
	for _, c := range champs {
		champByName[strings.ToLower(c.Name)] = c
	}
	for _, raw := range asList(root["allPlayers"]) {
		p := asMap(raw)
		name, tag, puuid := leagueRiotIdentity(p)
		champName := strings.TrimSpace(str(p["championName"]))
		champID := 0
		if c, ok := champByName[strings.ToLower(champName)]; ok {
			champID, champName = c.ID, c.Name
		}
		scores := asMap(p["scores"])
		row := leaguePlayer{
			ChampionID: champID, Champion: champName,
			Roles: leagueChampRoles(champs, champID),
			Name:  name, Tag: tag, Puuid: puuid, Team: 100,
			Kills: asInt(scores["kills"]), Deaths: asInt(scores["deaths"]), Assists: asInt(scores["assists"]),
			Level: asInt(p["level"]),
		}
		if row.Champion == "" {
			raw := str(p["rawChampionName"])
			if i := strings.LastIndex(raw, "_"); i >= 0 && i+1 < len(raw) {
				row.Champion = raw[i+1:]
			}
		}
		if activePuuid != "" && strings.EqualFold(puuid, activePuuid) {
			row.Local = true
		} else if activeName != "" && leagueIdentityMatch(puuid, name, tag, "", activeName, activeTag) {
			row.Local = true
		}
		row.Sub = strconv.Itoa(asInt(scores["creepScore"]))
		if team := strings.ToUpper(str(p["team"])); team == "CHAOS" || team == "200" {
			row.Team = 200
			out.TeamTwo = append(out.TeamTwo, row)
		} else {
			out.TeamOne = append(out.TeamOne, row)
		}
	}
	// Team kills: the live score /api/league/state reports is the sum of the
	// players' kills on each side.
	for _, p := range out.TeamOne {
		out.ScoreOne += p.Kills
	}
	for _, p := range out.TeamTwo {
		out.ScoreTwo += p.Kills
	}
	events := asMap(root["events"])
	for _, raw := range asList(events["Events"]) {
		e := asMap(raw)
		kind := strings.TrimSpace(str(e["EventName"]))
		killer := strings.TrimSpace(str(e["KillerName"]))
		victim := strings.TrimSpace(str(e["VictimName"]))
		text := ""
		switch kind {
		case "ChampionKill":
			text = killer + " killed " + victim
			if assisters := asList(e["Assisters"]); len(assisters) > 0 {
				names := []string{}
				for _, a := range assisters {
					names = append(names, str(a))
				}
				text += " (" + strings.Join(names, ", ") + ")"
			}
		case "FirstBlood":
			text = killer + " drew first blood on " + victim
		case "Ace":
			text = strings.TrimSpace(str(e["AcingTeam"])) + " scored an ace"
		case "DragonKill":
			text = killer + " took the " + str(e["DragonType"]) + " drake"
			if e["Stolen"] == true {
				text += " (stolen!)"
			}
		case "BaronKill":
			text = killer + " secured Baron Nashor"
			if e["Stolen"] == true {
				text += " (stolen!)"
			}
		case "HeraldKill":
			text = killer + " took the Rift Herald"
		case "TurretKilled":
			text = killer + " destroyed a turret"
		case "InhibKilled":
			text = killer + " destroyed an inhibitor"
		case "GameStart":
			text = "Game started"
		case "MinionsSpawning":
			text = "Minions have spawned"
		}
		switch out.Family {
		case modeAram, modeBrawl, modeBlitz, modeTutorial:
			switch kind {
			case "DragonKill", "BaronKill", "HeraldKill", "InhibKilled":
				continue
			}
		case modeArena, modeSwarm, modeTFT:
			switch kind {
			case "DragonKill", "BaronKill", "HeraldKill", "InhibKilled", "TurretKilled":
				continue
			}
		}
		if text != "" {
			out.Events = append(out.Events, leagueLiveEvent{Time: int(asFloat(e["EventTime"])), Kind: kind, Text: text})
		}
	}
	if len(out.Events) > 16 {
		out.Events = out.Events[len(out.Events)-16:]
	}
	s.mu.Lock()
	s.live, s.liveAt = out, time.Now()
	s.mu.Unlock()
	return out
}

// leagueFriendState gives every League client friend the same status label
// Valvet uses, so the Watch page can apply Valvet's rules.
func leagueFriendState(f *leagueFriend) string {
	switch {
	case !f.Online:
		return "Offline"
	case leagueGameKind(f.Game) == "ingame":
		return "In game"
	case leagueGameKind(f.Game) == "championselect":
		return "In champ select"
	case leagueGameKind(f.Game) == "inqueue":
		return "In queue"
	case leagueGameKind(f.Game) == "lobby", leagueGameKind(f.Game) == "hostinggame":
		return "In lobby"
	case f.Mobile:
		return "Mobile"
	case f.Away || strings.EqualFold(f.GameLabel, "AFK"):
		return "AFK"
	case f.Game == "valorant":
		return "In Valorant"
	}
	return "Online"
}

func sortLeagueFriends(out []leagueFriend) []leagueFriend {
	for i := range out {
		out[i].State = leagueFriendState(&out[i])
	}
	rank := func(r leagueFriend) int {
		if !r.Online {
			return 0
		}
		switch r.Game {
		case "ingame", "championselect":
			return 5
		case "hostinggame":
			return 4
		case "inqueue":
			return 3
		case "lobby":
			return 2
		}
		return 1
	}
	sort.SliceStable(out, func(i, j int) bool {
		ri, rj := rank(out[i]), rank(out[j])
		if ri != rj {
			return ri > rj
		}
		if out[i].Online != out[j].Online {
			return out[i].Online
		}
		if out[i].LastSeen != out[j].LastSeen {
			return out[i].LastSeen > out[j].LastSeen
		}
		return strings.ToLower(out[i].Name) < strings.ToLower(out[j].Name)
	})
	return out
}
