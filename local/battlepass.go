package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

type missionView struct {
	Title    string `json:"title"`
	Kind     string `json:"kind"`
	Progress int    `json:"progress"`
	Goal     int    `json:"goal"`
	Done     bool   `json:"done"`
	XP       int    `json:"xp"`
	Ends     string `json:"ends,omitempty"`
}

type passView struct {
	Name     string        `json:"name"`
	Level    int           `json:"level"`
	XP       int           `json:"xp"`
	Next     int           `json:"next"`
	Icon     string        `json:"icon,omitempty"`
	Free     bool          `json:"free,omitempty"`
	Missions []missionView `json:"missions"`
	Rewards  []passReward  `json:"rewards"`
	Tracks   []passTrack   `json:"tracks,omitempty"`
	Ends     string        `json:"ends,omitempty"`
	Error    string        `json:"error,omitempty"`
}

type passTrack struct {
	Name    string       `json:"name"`
	Kind    string       `json:"kind"`
	Level   int          `json:"level"`
	XP      int          `json:"xp"`
	Next    int          `json:"next"`
	Icon    string       `json:"icon,omitempty"`
	Free    bool         `json:"free,omitempty"`
	Rewards []passReward `json:"rewards"`
}

type passReward struct {
	Level int    `json:"level"`
	Name  string `json:"name"`
	Icon  string `json:"icon,omitempty"`
	Anim  string `json:"anim,omitempty"`
	Got   bool   `json:"got"`
	Free  bool   `json:"free,omitempty"`
}

func shortLevel(name string) string {
	name = strings.TrimSpace(name)
	if i := strings.Index(name, "Level "); i >= 0 {
		rest := name[i:]
		if n := strings.IndexAny(rest, "\n("); n >= 0 {
			rest = rest[:n]
		}
		return strings.TrimSpace(rest)
	}
	return name
}

func shortChroma(name string) string {
	name = strings.TrimSpace(name)
	if i := strings.LastIndex(name, "("); i >= 0 && strings.Contains(name[i:], ")") {
		inner := strings.TrimSpace(strings.Trim(name[i:], "()"))
		if inner != "" {
			return inner
		}
	}
	if name == "" || strings.Contains(strings.ToLower(name), "standard") || strings.Contains(strings.ToLower(name), "base") {
		return ""
	}
	return name
}

func missionKind(kind string) string {
	kind = strings.ToLower(kind)
	switch {
	case strings.Contains(kind, "daily"):
		return "Daily"
	case strings.Contains(kind, "week"):
		return "Weekly"
	default:
		return ""
	}
}

func (c *riotClient) fetchContracts(ctx context.Context, sess riotSession) (int, []byte, error) {
	if ver := parseClientVersion(readTail(filepath.Join(os.Getenv("LOCALAPPDATA"), "VALORANT", "Saved", "Logs", "ShooterGame.log"), 700_000)); strings.Contains(ver, "shipping") {
		sess.version = ver
	}
	id := sess.puuid
	raw := "https://pd." + sess.shard + ".a.pvp.net/contracts/v1/contracts/" + id
	status, payload, err := c.contractCall(ctx, sess, raw)
	if err == nil && status < 400 && json.Valid(payload) {
		return status, payload, nil
	}
	c.mu.Lock()
	cached := c.version
	c.mu.Unlock()
	if cached != "" && cached != sess.version {
		sess.version = cached
		if status2, payload2, err2 := c.contractCall(ctx, sess, raw); err2 == nil && status2 < 400 && json.Valid(payload2) {
			return status2, payload2, nil
		}
	}
	return status, payload, err
}

func (c *riotClient) contractCall(ctx context.Context, sess riotSession, raw string) (int, []byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, raw, nil)
	if err != nil {
		return 0, nil, err
	}
	req.Header.Set("Authorization", "Bearer "+sess.access)
	req.Header.Set("X-Riot-Entitlements-JWT", sess.entitlement)
	req.Header.Set("X-Riot-ClientPlatform", clientPlatform)
	req.Header.Set("X-Riot-ClientVersion", sess.version)
	req.Header.Set("Accept-Encoding", "identity")
	res, err := c.remote.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer res.Body.Close()
	payload, _ := io.ReadAll(io.LimitReader(res.Body, 64<<20))
	return res.StatusCode, payload, nil
}

func (c *riotClient) battlepass(ctx context.Context) passView {
	c.mu.Lock()
	sess := c.session
	c.mu.Unlock()
	if sess.shard == "" || sess.puuid == "" {
		return passView{Error: "Open Valorant to read the battle pass.", Missions: []missionView{}}
	}
	defs := c.contractBook(ctx)
	missions := c.missionBook(ctx)
	status, payload, err := c.fetchContracts(ctx, sess)
	if err != nil || status >= 400 {
		msg := "Couldn't read the battle pass."
		if status > 0 {
			msg = fmt.Sprintf("Couldn't read the battle pass (%d).", status)
		}
		return passView{Error: msg, Missions: []missionView{}}
	}
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return passView{Error: "Couldn't read the battle pass.", Missions: []missionView{}}
	}
	var chosen map[string]any
	var chosenDef map[string]any
	chosenID := ""
	best := -1
	active := c.activeSeason(ctx)
	type passCand struct {
		id, rel string
		row     map[string]any
		def     map[string]any
		level   int
	}
	var cands []passCand
	for _, item := range asArr(pick(body, "Contracts", "contracts")) {
		row := asMap(item)
		id := strings.ToLower(str(pick(row, "ContractDefinitionID", "contractDefinitionID")))
		def := defs[id]
		if !isPass(def) {
			continue
		}
		content := asMap(pick(def, "content"))
		cands = append(cands, passCand{
			id:    id,
			rel:   strings.ToLower(str(pick(content, "relationUuid"))),
			row:   row,
			def:   def,
			level: contractLevel(row),
		})
	}
	for _, cand := range cands {
		if active != "" && cand.rel == active && !isFreePass(cand.def) {
			chosen = cand.row
			chosenDef = cand.def
			chosenID = cand.id
			best = cand.level
			break
		}
	}
	if chosen == nil {
		for _, cand := range cands {
			if cand.level >= best {
				best = cand.level
				chosen = cand.row
				chosenDef = cand.def
				chosenID = cand.id
			}
		}
	}
	view := passView{Missions: []missionView{}, Tracks: []passTrack{}}
	if chosen != nil {
		view.Name = str(pick(chosenDef, "displayName"))
		if view.Name == "" {
			view.Name = "Battle pass"
		}
		view.Icon = str(pick(chosenDef, "displayIcon"))
		view.Free = isFreePass(chosenDef)
		view.Level = contractLevel(chosen)
		view.XP = contractXP(chosen)
		steps := levelXP(chosenDef)
		if view.Level >= 0 && view.Level < len(steps) {
			view.Next = steps[view.Level]
		}
		view.Rewards = c.passRewards(ctx, chosenDef, view.Level)
		for _, cand := range cands {
			if cand.id == chosenID || cand.id == "" {
				continue
			}
			if !isFreePass(cand.def) && passSize(cand.def) < 8 {
				continue
			}
			view.Tracks = append(view.Tracks, c.trackFrom(ctx, cand.row, cand.def))
		}
	} else {
		view.Name = "Battle pass"
		view.Error = "No active battle pass on this account."
	}
	meta := asMap(pick(body, "MissionMetadata", "missionMetadata"))
	weeklyReset := expiryStamp(pick(meta, "WeeklyRefillTime", "weeklyRefillTime", "WeeklyCheckpoint", "weeklyCheckpoint"))
	for _, item := range missionList(body) {
		row := asMap(item)
		id := strings.ToLower(str(pick(row, "ID", "id", "MissionID", "missionID", "DefinitionID")))
		def := missions[id]
		ends := expiryStamp(pick(row, "ExpirationTime", "expirationTime"))
		window := missionWindow(ends, weeklyReset)
		if window == "Daily" {
			for objID := range asMap(pick(row, "Objectives", "objectives")) {
				if alt := missions["daily:"+strings.ToLower(objID)]; len(alt) > 0 {
					def = alt
					break
				}
			}
		}
		if len(def) == 0 {
			for objID := range asMap(pick(row, "Objectives", "objectives")) {
				if found := missions[strings.ToLower(objID)]; len(found) > 0 {
					def = found
					break
				}
			}
		}
		rawType := strings.ToLower(str(pick(def, "type")))
		if strings.Contains(rawType, "tutorial") || strings.Contains(rawType, "npe") || strings.Contains(rawType, "bte") {
			continue
		}
		kind := window
		if kind == "" {
			kind = missionKind(rawType)
		}
		xp := num(pick(def, "xpGrant"))
		if kind == "" && xp > 0 && xp <= 4500 {
			kind = "Daily"
		}
		if kind == "" {
			kind = "Weekly"
		}
		goal := num(pick(def, "progressToComplete"))
		if goal == 0 {
			for _, obj := range asArr(pick(def, "objectives")) {
				goal += num(pick(asMap(obj), "value"))
			}
		}
		progress := 0
		for _, value := range asMap(pick(row, "Objectives", "objectives")) {
			progress += num(value)
		}
		done, _ := pick(row, "Complete", "complete").(bool)
		if done && goal > 0 {
			progress = goal
		}
		if goal == 0 {
			goal = 1
		}
		title := str(pick(def, "title"))
		if title == "" {
			title = kind + " mission"
		}
		view.Missions = append(view.Missions, missionView{
			Title:    title,
			Kind:     kind,
			Progress: progress,
			Goal:     goal,
			Done:     done,
			XP:       xp,
			Ends:     untilLabel(ends),
		})
	}
	view.Ends = c.actEnds(ctx)
	return view
}

func missionList(body map[string]any) []any {
	out := []any{}
	seen := map[string]bool{}
	add := func(v any) {
		rows := asArr(v)
		if len(rows) == 0 {
			for id, item := range asMap(v) {
				row := asMap(item)
				if len(row) == 0 {
					continue
				}
				if str(pick(row, "ID", "id")) == "" {
					row["ID"] = id
				}
				rows = append(rows, row)
			}
		}
		for _, item := range rows {
			row := asMap(item)
			if len(row) == 0 || asMap(pick(row, "Objectives", "objectives")) == nil && expiryStamp(pick(row, "ExpirationTime", "expirationTime")) == "" {
				continue
			}
			id := strings.ToLower(str(pick(row, "ID", "id", "MissionID", "missionID")))
			if id == "" || seen[id] {
				continue
			}
			seen[id] = true
			out = append(out, row)
		}
	}
	for _, key := range []string{"Missions", "missions", "DailyMissions", "dailyMissions", "WeeklyMissions", "weeklyMissions"} {
		add(body[key])
	}
	return out
}

func expiryStamp(v any) string {
	if s := str(v); s != "" {
		if n, err := strconv.ParseInt(s, 10, 64); err == nil && n > 1_000_000_000 {
			if n > 10_000_000_000 {
				n /= 1000
			}
			return time.Unix(n, 0).UTC().Format(time.RFC3339)
		}
		return s
	}
	n := num(v)
	if n > 1_000_000_000 {
		if n > 10_000_000_000 {
			n /= 1000
		}
		return time.Unix(int64(n), 0).UTC().Format(time.RFC3339)
	}
	return ""
}

func kindByTime(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return ""
	}
	t, err := time.Parse(time.RFC3339, raw)
	if err != nil {
		t, err = time.Parse(time.RFC3339Nano, raw)
		if err != nil {
			return ""
		}
	}
	if t.Year() < 2020 {
		return ""
	}
	left := time.Until(t)
	if left < -6*time.Hour {
		return ""
	}
	if left <= 40*time.Hour {
		return "Daily"
	}
	if left <= 8*24*time.Hour {
		return "Weekly"
	}
	return ""
}

func missionWindow(ends, weekly string) string {
	end := parseAnyTime(ends)
	week := parseAnyTime(weekly)
	if end.Year() >= 2020 && week.Year() >= 2020 && end.Before(week.Add(-12*time.Hour)) {
		return "Daily"
	}
	return kindByTime(ends)
}

func (c *riotClient) passRewards(ctx context.Context, def map[string]any, level int) []passReward {
	c.ensureSkins(ctx)
	c.ensureCatalog(ctx)
	book := c.rewardBook(ctx)
	var all []passReward
	n := 0
	for _, chapter := range asArr(pick(asMap(pick(def, "content")), "chapters")) {
		for _, row := range asArr(pick(asMap(chapter), "levels")) {
			n++
			reward := asMap(pick(asMap(row), "reward"))
			id := strings.ToLower(str(pick(reward, "uuid")))
			kind := str(pick(reward, "type"))
			info := book[id]
			if info.Name == "" {
				c.mu.Lock()
				info = c.skins[id]
				c.mu.Unlock()
			}
			name := info.Name
			if name == "" {
				name = prettyReward(kind)
			}
			icon := info.Icon
			if icon == "" {
				icon = rewardIcon(kind, id)
			}
			anim := info.Anim
			if anim == "" {
				c.mu.Lock()
				anim = c.levelAnim[id]
				c.mu.Unlock()
			}
			all = append(all, passReward{Level: n, Name: name, Icon: icon, Anim: anim, Got: n <= level})
		}
		for _, raw := range asArr(pick(asMap(chapter), "freeRewards")) {
			reward := asMap(raw)
			if nested := asMap(pick(reward, "reward")); len(nested) > 0 {
				reward = nested
			}
			id := strings.ToLower(str(pick(reward, "uuid")))
			if id == "" {
				continue
			}
			kind := str(pick(reward, "type"))
			info := book[id]
			if info.Name == "" {
				c.mu.Lock()
				info = c.skins[id]
				c.mu.Unlock()
			}
			name := info.Name
			if name == "" {
				name = prettyReward(kind)
			}
			icon := info.Icon
			if icon == "" {
				icon = rewardIcon(kind, id)
			}
			all = append(all, passReward{Level: n, Name: name, Icon: icon, Anim: info.Anim, Free: true, Got: n <= level})
		}
	}
	if len(all) == 0 {
		return []passReward{}
	}
	return all
}

func prettyReward(kind string) string {
	switch kind {
	case "EquippableSkinLevel":
		return "Weapon skin"
	case "EquippableCharmLevel", "EquippableCharm":
		return "Gun buddy"
	case "Spray":
		return "Spray"
	case "PlayerCard":
		return "Player card"
	case "Title":
		return "Title"
	case "Currency":
		return "Currency"
	default:
		if kind == "" {
			return "Reward"
		}
		return kind
	}
}

func rewardIcon(kind, id string) string {
	if len(id) < 32 {
		return ""
	}
	switch kind {
	case "EquippableSkinLevel":
		return "https://media.valorant-api.com/weaponskinlevels/" + id + "/displayicon.png"
	case "Spray":
		return "https://media.valorant-api.com/sprays/" + id + "/displayicon.png"
	case "PlayerCard":
		return "https://media.valorant-api.com/playercards/" + id + "/smallart.png"
	case "Currency":
		return "https://media.valorant-api.com/currencies/" + id + "/displayicon.png"
	case "EquippableCharmLevel", "EquippableCharm":
		return "https://media.valorant-api.com/buddies/" + id + "/displayicon.png"
	default:
		return ""
	}
}

func (c *riotClient) rewardBook(ctx context.Context) map[string]agentInfo {
	c.mu.Lock()
	if c.rewards != nil && time.Since(c.rewardsAt) < 12*time.Hour {
		out := c.rewards
		c.mu.Unlock()
		return out
	}
	c.mu.Unlock()
	book := map[string]agentInfo{}
	put := func(id, name, icon, anim string) {
		id = strings.ToLower(id)
		if id == "" {
			return
		}
		if prev, ok := book[id]; ok {
			if icon == "" {
				icon = prev.Icon
			}
			if anim == "" {
				anim = prev.Anim
			}
			if name == "" {
				name = prev.Name
			}
		}
		if name == "" && icon == "" && anim == "" {
			return
		}
		book[id] = agentInfo{Name: name, Icon: icon, Anim: anim}
	}
	for _, raw := range []string{
		"https://valorant-api.com/v1/sprays",
		"https://valorant-api.com/v1/playercards",
		"https://valorant-api.com/v1/buddies",
		"https://valorant-api.com/v1/playertitles",
		"https://valorant-api.com/v1/currencies",
		"https://valorant-api.com/v1/flex",
	} {
		for _, row := range c.apiBook(ctx, raw) {
			name := str(pick(row, "displayName", "titleText"))
			icon := str(pick(row, "fullTransparentIcon", "displayIcon", "smallArt", "wideArt"))
			anim := str(pick(row, "animationGif", "streamedVideo"))
			put(str(pick(row, "uuid")), name, icon, anim)
			for _, level := range asArr(pick(row, "levels")) {
				lv := asMap(level)
				put(str(pick(lv, "uuid")), name, fallback(str(pick(lv, "displayIcon")), icon), fallback(str(pick(lv, "streamedVideo")), anim))
			}
		}
	}
	c.mu.Lock()
	c.rewards = book
	c.rewardsAt = time.Now()
	c.mu.Unlock()
	return book
}

func isPass(def map[string]any) bool {
	if len(def) == 0 {
		return false
	}
	content := asMap(pick(def, "content"))
	rel := strings.ToLower(str(pick(content, "relationType")))
	name := strings.ToLower(str(pick(def, "displayName")))
	switch rel {
	case "agent", "story", "npe", "tutorial":
		return false
	case "season", "event":
		return true
	}
	return strings.Contains(name, "battle") || strings.Contains(name, "pass")
}

func isFreePass(def map[string]any) bool {
	if len(def) == 0 {
		return false
	}
	content := asMap(pick(def, "content"))
	name := strings.ToLower(str(pick(def, "displayName")))
	if strings.Contains(name, "free") {
		return true
	}
	rel := strings.ToLower(str(pick(content, "relationType")))
	if rel == "event" && num(pick(content, "premiumVPCost")) == 0 {
		return true
	}
	if rel == "season" && num(pick(content, "premiumVPCost")) == 0 && strings.Contains(name, "pass") {
		return true
	}
	return false
}

func passSize(def map[string]any) int {
	n := 0
	for _, chapter := range asArr(pick(asMap(pick(def, "content")), "chapters")) {
		n += len(asArr(pick(asMap(chapter), "levels")))
	}
	return n
}

func (c *riotClient) trackFrom(ctx context.Context, row, def map[string]any) passTrack {
	name := str(pick(def, "displayName"))
	if name == "" {
		name = "Pass"
	}
	level := contractLevel(row)
	steps := levelXP(def)
	next := 0
	if level >= 0 && level < len(steps) {
		next = steps[level]
	}
	free := isFreePass(def)
	kind := "Event pass"
	if free {
		kind = "Free pass"
	}
	return passTrack{
		Name: name, Kind: kind, Level: level, XP: contractXP(row), Next: next,
		Icon: str(pick(def, "displayIcon")), Free: free,
		Rewards: c.passRewards(ctx, def, level),
	}
}

func contractLevel(row map[string]any) int {
	level := num(pick(row, "ProgressionLevelReached", "progressionLevelReached"))
	if level > 0 {
		return level
	}
	prog := asMap(pick(row, "ContractProgression", "contractProgression"))
	if level = num(pick(prog, "ProgressionLevelReached")); level > 0 {
		return level
	}
	return num(pick(asMap(pick(prog, "HighestRewardedLevel")), "Level"))
}

func contractXP(row map[string]any) int {
	if xp := num(pick(row, "ProgressionTowardsNextLevel", "progressionTowardsNextLevel")); xp > 0 {
		return xp
	}
	prog := asMap(pick(row, "ContractProgression", "contractProgression"))
	return num(pick(asMap(pick(prog, "HighestRewardedLevel")), "ProgressionTowardsNextLevel"))
}

func levelXP(def map[string]any) []int {
	var out []int
	content := asMap(pick(def, "content"))
	for _, chapter := range asArr(pick(content, "chapters")) {
		for _, level := range asArr(pick(asMap(chapter), "levels")) {
			out = append(out, num(pick(asMap(level), "xp")))
		}
	}
	return out
}

func untilLabel(raw string) string {
	if raw == "" {
		return ""
	}
	t, err := time.Parse(time.RFC3339, raw)
	if err != nil {
		return ""
	}
	seconds := int(time.Until(t).Seconds())
	if seconds <= 0 {
		return "Ended"
	}
	return resetLabel(seconds)
}

func (c *riotClient) contractBook(ctx context.Context) map[string]map[string]any {
	return c.apiBook(ctx, "https://valorant-api.com/v1/contracts")
}

func (c *riotClient) missionBook(ctx context.Context) map[string]map[string]any {
	book := c.apiBook(ctx, "https://valorant-api.com/v1/missions")
	for _, row := range book {
		for _, obj := range asArr(pick(row, "objectives")) {
			id := strings.ToLower(str(pick(asMap(obj), "objectiveUuid")))
			if id == "" {
				continue
			}
			if missionKind(str(pick(row, "type"))) == "Daily" {
				book["daily:"+id] = row
			}
			if _, ok := book[id]; !ok {
				book[id] = row
			}
		}
	}
	return book
}

func (c *riotClient) apiBook(ctx context.Context, rawURL string) map[string]map[string]any {
	name := "book-" + cacheKey(rawURL)
	var cached map[string]map[string]any
	if age, ok := readCache(name, &cached); ok && len(cached) > 0 {
		if age > 12*time.Hour {
			cacheOnce(name, func() {
				ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
				defer cancel()
				if fresh := c.fetchAPIBook(ctx, rawURL); len(fresh) > 0 {
					writeCache(name, fresh)
				}
			})
		}
		return cached
	}
	fresh := c.fetchAPIBook(ctx, rawURL)
	if len(fresh) > 0 {
		writeCache(name, fresh)
	}
	return fresh
}

func (c *riotClient) fetchAPIBook(ctx context.Context, rawURL string) map[string]map[string]any {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return map[string]map[string]any{}
	}
	res, err := c.remote.Do(req)
	if err != nil {
		return map[string]map[string]any{}
	}
	defer res.Body.Close()
	payload, _ := io.ReadAll(io.LimitReader(res.Body, 12<<20))
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return map[string]map[string]any{}
	}
	out := map[string]map[string]any{}
	for _, item := range asArr(pick(body, "data")) {
		row := asMap(item)
		id := strings.ToLower(str(pick(row, "uuid")))
		if id != "" {
			out[id] = row
		}
	}
	return out
}
