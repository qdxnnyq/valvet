package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

// league_builds.go powers the in-app LOLVET Builds tab. The numbers come from
// the same public build feed the Blitz website reads (data.v2.iesdev.com) and
// the labels/images come from Data Dragon plus the public augment catalog.
// Everything is fetched by this Go server and cached in memory, so the app
// window never loads a third-party page.

var leagueBuildsUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

type leagueBlitzChamp struct {
	ID    int    `json:"id"`
	Name  string `json:"name"`
	Image string `json:"image,omitempty"`
}

type leagueBlitzItem struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
	Icon string `json:"icon,omitempty"`
}

type leagueBlitzRune struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
	Icon string `json:"icon,omitempty"`
	Tree string `json:"tree,omitempty"`
}

type leagueBlitzItemSet struct {
	Items   []leagueBlitzItem `json:"items"`
	Games   int               `json:"games,omitempty"`
	WinRate float64           `json:"winRate,omitempty"`
	Pick    float64           `json:"pickRate,omitempty"`
}

type leagueBlitzSituation struct {
	leagueBlitzItem
	Games   int     `json:"games,omitempty"`
	WinRate float64 `json:"winRate,omitempty"`
	Pick    float64 `json:"pickRate,omitempty"`
}

type leagueBlitzRow struct {
	Rank        string                 `json:"rank,omitempty"`
	Position    string                 `json:"position,omitempty"`
	Games       int                    `json:"games"`
	WinRate     float64                `json:"winRate"`
	PickRate    float64                `json:"pickRate"`
	Patch       string                 `json:"patch,omitempty"`
	Tags        []string               `json:"tags,omitempty"`
	Starters    []leagueBlitzItemSet   `json:"starters"`
	Core        []leagueBlitzItemSet   `json:"core"`
	Next        []leagueBlitzItemSet   `json:"next,omitempty"`
	Situational []leagueBlitzSituation `json:"situational,omitempty"`
	Keystone    *leagueBlitzRune       `json:"keystone,omitempty"`
	Primary     []leagueBlitzRune      `json:"primary,omitempty"`
	PrimaryTree string                 `json:"primaryTree,omitempty"`
	Secondary   []leagueBlitzRune      `json:"secondary,omitempty"`
	SecondaryT  string                 `json:"secondaryTree,omitempty"`
	Shards      []leagueBlitzRune      `json:"shards,omitempty"`
	Spells      []leagueBlitzItem      `json:"spells,omitempty"`
	SkillOrder  []int                  `json:"skillOrder,omitempty"`
}

type leagueBlitzAugment struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
	Desc string `json:"desc,omitempty"`
	Tier int    `json:"tier"`
	Icon string `json:"icon,omitempty"`
}

type leagueBlitzMayhem struct {
	Tier      int                  `json:"tier,omitempty"`
	Augments  []leagueBlitzAugment `json:"augments"`
	Weapons   []leagueBlitzItem    `json:"weapons,omitempty"`
	ItemTiers []leagueBlitzItem    `json:"items,omitempty"`
}

type leagueBlitzResult struct {
	OK       bool               `json:"ok"`
	Error    string             `json:"error,omitempty"`
	Champion leagueBlitzChamp   `json:"champion"`
	Mode     string             `json:"mode"`
	Queue    string             `json:"queue,omitempty"`
	Position string             `json:"position,omitempty"`
	BlitzURL string             `json:"blitzUrl"`
	Rows     []leagueBlitzRow   `json:"rows"`
	Mayhem   *leagueBlitzMayhem `json:"mayhem,omitempty"`
}

// leagueBlitzModes maps the dropdown value to Blitz's queue id and page slug.
var leagueBlitzModes = map[string]struct {
	Queue string
	Slug  string
	Label string
}{
	"solo":   {"RANKED_SOLO_5X5", "build", "Ranked Solo/Duo"},
	"aram":   {"HOWLING_ABYSS_ARAM", "aram", "ARAM"},
	"mayhem": {"HOWLING_ABYSS_ARAM", "aram-mayhem", "ARAM Mayhem"},
	"urf":    {"SUMMONERS_RIFT_URF", "urf", "URF"},
}

var leagueBlitzPositions = map[string]string{
	"TOP": "TOP", "JUNGLE": "JUNGLE", "MID": "MIDDLE", "MIDDLE": "MIDDLE",
	"BOTTOM": "BOTTOM", "ADC": "BOTTOM", "UTILITY": "UTILITY", "SUPPORT": "UTILITY",
}

var leagueBuildsCache = struct {
	mu   sync.Mutex
	rows map[string]leagueBuildsCacheEntry
}{rows: map[string]leagueBuildsCacheEntry{}}

type leagueBuildsCacheEntry struct {
	res leagueBlitzResult
	at  time.Time
}

var leagueBuildsHTTP = &http.Client{Timeout: 12 * time.Second}

func leagueBuildsGet(ctx context.Context, raw string, referer string) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, raw, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", leagueBuildsUA)
	req.Header.Set("Accept", "application/json, text/plain, */*")
	if referer != "" {
		req.Header.Set("Origin", referer)
		req.Header.Set("Referer", referer+"/")
	}
	res, err := leagueBuildsHTTP.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("status %d", res.StatusCode)
	}
	return io.ReadAll(io.LimitReader(res.Body, 6<<20))
}

type leagueBuildsCatalog struct {
	mu     sync.Mutex
	ver    string
	items  map[int]leagueBlitzItem
	runes  map[int]leagueBlitzRune
	trees  map[int]string
	spells map[int]leagueBlitzItem
	aug    map[int]leagueBlitzAugment
}

var leagueBuildsCat = leagueBuildsCatalog{aug: nil}

func (c *leagueBuildsCatalog) load(ctx context.Context) (string, bool) {
	c.mu.Lock()
	if c.ver != "" && c.items != nil && time.Since(leagueBuildsCatalogAt) < 6*time.Hour {
		v := c.ver
		c.mu.Unlock()
		return v, true
	}
	c.mu.Unlock()
	ver, err := leagueDDVersion(ctx)
	if err != nil {
		return "", false
	}
	itemsBody, err1 := leagueDDGet(ctx, "https://ddragon.leagueoflegends.com/cdn/"+ver+"/data/en_US/item.json")
	runesBody, err2 := leagueDDGet(ctx, "https://ddragon.leagueoflegends.com/cdn/"+ver+"/data/en_US/runesReforged.json")
	spellsBody, err3 := leagueDDGet(ctx, "https://ddragon.leagueoflegends.com/cdn/"+ver+"/data/en_US/summoner.json")
	if err1 != nil || err2 != nil || err3 != nil {
		return "", false
	}
	items := map[int]leagueBlitzItem{}
	var rawItems struct {
		Data map[string]struct {
			Name  string `json:"name"`
			Image struct {
				Full string `json:"full"`
			} `json:"image"`
		} `json:"data"`
	}
	if json.Unmarshal(itemsBody, &rawItems) == nil {
		for k, v := range rawItems.Data {
			id := atoiSafe(k)
			if id <= 0 || v.Name == "" {
				continue
			}
			icon := ""
			if v.Image.Full != "" {
				icon = leagueDDItemIcon(ver, v.Image.Full)
			}
			items[id] = leagueBlitzItem{ID: id, Name: v.Name, Icon: icon}
		}
	}
	runes := map[int]leagueBlitzRune{}
	trees := map[int]string{}
	var rawRunes []struct {
		ID    int    `json:"id"`
		Name  string `json:"name"`
		Slots []struct {
			Runes []struct {
				ID   int    `json:"id"`
				Name string `json:"name"`
				Icon string `json:"icon"`
			} `json:"runes"`
		} `json:"slots"`
	}
	if json.Unmarshal(runesBody, &rawRunes) == nil {
		for _, t := range rawRunes {
			trees[t.ID] = t.Name
			for _, s := range t.Slots {
				for _, r := range s.Runes {
					runes[r.ID] = leagueBlitzRune{ID: r.ID, Name: r.Name, Icon: leaguePerkIconPath(r.Icon), Tree: t.Name}
				}
			}
		}
	}
	spells := map[int]leagueBlitzItem{}
	var rawSpells struct {
		Data map[string]struct {
			Key   string `json:"key"`
			Name  string `json:"name"`
			Image struct {
				Full string `json:"full"`
			} `json:"image"`
		} `json:"data"`
	}
	if json.Unmarshal(spellsBody, &rawSpells) == nil {
		for _, v := range rawSpells.Data {
			id := atoiSafe(v.Key)
			if id <= 0 {
				continue
			}
			icon := ""
			if v.Image.Full != "" {
				icon = leagueDDItemIcon(ver, "spell/"+v.Image.Full)
			}
			spells[id] = leagueBlitzItem{ID: id, Name: v.Name, Icon: icon}
		}
	}
	if len(items) == 0 || len(runes) == 0 {
		return "", false
	}
	c.mu.Lock()
	c.ver, c.items, c.runes, c.trees, c.spells = ver, items, runes, trees, spells
	leagueBuildsCatalogAt = time.Now()
	c.mu.Unlock()
	return ver, true
}

var leagueBuildsCatalogAt time.Time

// leagueDDItemIcon builds the proxied Data Dragon URL for an item or summoner
// spell icon ("item/3157.png", "spell/SummonerFlash.png").
func leagueDDItemIcon(ver, rel string) string {
	if ver == "" || rel == "" || strings.Contains(rel, "..") {
		return ""
	}
	path := "/cdn/" + ver + "/img/item/" + rel
	if !leagueDDImagePathOK(path) {
		return ""
	}
	return "/api/league/champimg?p=" + url.QueryEscape(path)
}

func leaguePerkIconPath(icon string) string {
	if icon == "" || !strings.HasPrefix(icon, "perk-images/") || !strings.HasSuffix(icon, ".png") || strings.Contains(icon, "..") {
		return ""
	}
	return "/api/league/perkimg?p=" + url.QueryEscape(icon)
}

func leagueAugIconPath(icon string) string {
	if icon == "" || strings.ContainsAny(icon, "/\\?#&=%") || strings.Contains(icon, "..") || !(strings.HasSuffix(icon, ".png") || strings.HasSuffix(icon, ".webp")) {
		return ""
	}
	return "/api/league/augimg?f=" + url.QueryEscape(icon)
}

func (c *leagueBuildsCatalog) augments(ctx context.Context, ver string) map[int]leagueBlitzAugment {
	c.mu.Lock()
	if c.aug != nil && time.Since(leagueBuildsAugAt) < 12*time.Hour {
		m := c.aug
		c.mu.Unlock()
		return m
	}
	c.mu.Unlock()
	parts := strings.Split(ver, ".")
	patch := ver
	if len(parts) >= 2 {
		patch = parts[0] + "." + parts[1]
	}
	body, err := leagueBuildsGet(ctx, "https://utils.iesdev.com/static/json/lol/mayham/"+patch+"/augments_en_us", "https://blitz.gg")
	if err != nil || len(body) == 0 {
		return nil
	}
	var raw map[string]struct {
		Name        string `json:"name"`
		DisplayName string `json:"displayName"`
		Description string `json:"description"`
		IconLarge   string `json:"iconLarge"`
		Rarity      int    `json:"rarity"`
	}
	if json.Unmarshal(body, &raw) != nil || len(raw) == 0 {
		return nil
	}
	out := make(map[int]leagueBlitzAugment, len(raw))
	for k, v := range raw {
		id := atoiSafe(k)
		label := strings.TrimSpace(v.DisplayName)
		if label == "" {
			label = strings.TrimSpace(strings.TrimPrefix(v.Name, "ARAM_"))
			label = strings.TrimPrefix(label, "Arena_")
			label = leagueAugPretty(label)
		}
		if id <= 0 || label == "" {
			continue
		}
		out[id] = leagueBlitzAugment{ID: id, Name: label, Desc: leagueChampPlain(v.Description), Tier: v.Rarity, Icon: leagueAugIconPath(v.IconLarge)}
	}
	c.mu.Lock()
	c.aug, leagueBuildsAugAt = out, time.Now()
	c.mu.Unlock()
	return out
}

var leagueBuildsAugAt time.Time

// leagueAugPretty turns an internal augment name ("PhenomenalEvil") into
// readable words when the catalog has no display name for it.
func leagueAugPretty(name string) string {
	if name == "" {
		return ""
	}
	var b strings.Builder
	for i, r := range name {
		if r == '_' {
			b.WriteByte(' ')
			continue
		}
		if i > 0 && r >= 'A' && r <= 'Z' {
			b.WriteByte(' ')
		}
		b.WriteRune(r)
	}
	return strings.TrimSpace(b.String())
}

// Blitz sends some numbers as strings and some as numbers, so read loosely.
func leagueBuildsNumber(v any) float64 {
	switch n := v.(type) {
	case float64:
		return n
	case string:
		f, _ := strconv.ParseFloat(n, 64)
		return f
	case json.Number:
		f, _ := n.Float64()
		return f
	}
	return 0
}

func leagueBuildsInt(v any) int { return int(leagueBuildsNumber(v)) }

// leagueBuildsIDs reads an item id list that Blitz sends either as "1,2,3" or
// as [1, 2, 3] (sometimes strings inside the array).
func leagueBuildsIDs(v any) []int {
	out := []int{}
	switch t := v.(type) {
	case string:
		for _, part := range strings.Split(t, ",") {
			if n := atoiSafe(strings.TrimSpace(part)); n > 0 {
				out = append(out, n)
			}
		}
	case []any:
		for _, x := range t {
			if n := leagueBuildsInt(x); n > 0 {
				out = append(out, n)
			}
		}
	}
	return out
}

func leagueBuildsStrings(v any) []string {
	switch a := v.(type) {
	case []any:
		out := make([]string, 0, len(a))
		for _, x := range a {
			if s, ok := x.(string); ok && s != "" {
				out = append(out, s)
			}
		}
		return out
	case string:
		if a != "" {
			return []string{a}
		}
	}
	return nil
}

// leagueBlitzRead builds the /api/league/blitz payload for a champion and mode.
func leagueBlitzRead(ctx context.Context, champParam, modeParam, posParam string) leagueBlitzResult {
	mode := strings.ToLower(strings.TrimSpace(modeParam))
	if _, ok := leagueBlitzModes[mode]; !ok {
		mode = "solo"
	}
	info := leagueBlitzModes[mode]
	champID := atoiSafe(strings.TrimSpace(champParam))
	book := leagueDDBook(ctx)
	res := leagueBlitzResult{Mode: mode, Queue: info.Queue, Rows: []leagueBlitzRow{}}
	for _, c := range book.Champions {
		if c.ID == champID {
			res.Champion = leagueBlitzChamp{ID: c.ID, Name: c.Name, Image: c.Image}
			break
		}
	}
	if res.Champion.ID == 0 || res.Champion.Name == "" {
		res.Error = "Pick a champion from the list first."
		return res
	}
	slug := strings.TrimPrefix(strings.ReplaceAll(res.Champion.Name, "'", ""), " ")
	slug = strings.ReplaceAll(slug, " ", "")
	position := ""
	if mode == "solo" {
		position = leagueBlitzPositions[strings.ToUpper(strings.TrimSpace(posParam))]
	}
	page := "https://blitz.gg/lol/champions/" + url.PathEscape(slug) + "/" + info.Slug
	if mode == "solo" {
		if position != "" {
			page = "https://blitz.gg/lol/champions/" + url.PathEscape(slug) + "/build/" + strings.ToLower(blitzSlugPosition(position))
		}
		res.BlitzURL = page
	} else {
		res.BlitzURL = page
	}
	key := fmt.Sprintf("%d|%s|%s", champID, mode, position)
	leagueBuildsCache.mu.Lock()
	if e, ok := leagueBuildsCache.rows[key]; ok && time.Since(e.at) < 30*time.Minute {
		cp := e.res
		leagueBuildsCache.mu.Unlock()
		return cp
	}
	leagueBuildsCache.mu.Unlock()
	ver, ok := leagueBuildsCat.load(ctx)
	if !ok {
		res.Error = "Build data could not be prepared right now. Check the connection and try again."
		return res
	}
	api := "https://data.v2.iesdev.com/api/v1/query_objects/prod/lol/champion_builds_tags?champion_id=" + strconv.Itoa(champID) + "&queue_id=" + info.Queue
	if position != "" {
		api += "&individual_position=" + position
	}
	body, err := leagueBuildsGet(ctx, api, "https://blitz.gg")
	if err != nil {
		res.Error = "Blitz's build feed did not answer just now. Try again in a moment."
		return res
	}
	var raw struct {
		Data []map[string]any `json:"data"`
	}
	if json.Unmarshal(body, &raw) != nil || len(raw.Data) == 0 {
		res.Error = "No builds are published for this champion in " + info.Label + " yet."
		res.Rows = []leagueBlitzRow{}
		res.Mayhem = leagueBlitzMayhemRead(ctx, champID, mode, ver)
		return res
	}
	c := &leagueBuildsCat
	c.mu.Lock()
	items, runes, trees, spells := c.items, c.runes, c.trees, c.spells
	c.mu.Unlock()
	rows := leagueBlitzRowsFromFeed(raw.Data, items, runes, trees, spells)
	res.Rows = rows
	res.OK = true
	res.Mayhem = leagueBlitzMayhemRead(ctx, champID, mode, ver)
	leagueBuildsCache.mu.Lock()
	if len(leagueBuildsCache.rows) > 120 {
		leagueBuildsCache.rows = map[string]leagueBuildsCacheEntry{}
	}
	leagueBuildsCache.rows[key] = leagueBuildsCacheEntry{res: res, at: time.Now()}
	leagueBuildsCache.mu.Unlock()
	return res
}

// leagueBlitzCapRows keeps Blitz's best rows: most games first, at most four
// build variants so the variant picker stays a short row of pills.
func leagueBlitzCapRows(rows []leagueBlitzRow) []leagueBlitzRow {
	sort.SliceStable(rows, func(i, j int) bool { return rows[i].Games > rows[j].Games })
	if len(rows) > 4 {
		rows = rows[:4]
	}
	return rows
}

// leagueBlitzRowsFromFeed builds every build variant from a decoded
// champion_builds_tags "data" array (used by /api/league/blitz for every
// mode, including the mayhem family's ARAM queue).
func leagueBlitzRowsFromFeed(rawData []map[string]any, items map[int]leagueBlitzItem, runes map[int]leagueBlitzRune, trees map[int]string, spells map[int]leagueBlitzItem) []leagueBlitzRow {
	rows := make([]leagueBlitzRow, 0, len(rawData))
	for _, r := range rawData {
		rows = append(rows, leagueBlitzBuildRow(r, items, runes, trees, spells))
	}
	return leagueBlitzCapRows(rows)
}

// leagueBlitzBuildRow turns one Blitz build row (the champion_builds_tags feed)
// into the row payload the Builds tab shows: starting/core/next/situational
// items, runes, summoner spells and skill order. Blitz publishes several rows
// per champion for ARAM and ARAM Mayhem (one per play style, e.g. AP, Bruiser,
// Tank); each becomes a selectable build variant.
func leagueBlitzBuildRow(r map[string]any, items map[int]leagueBlitzItem, runes map[int]leagueBlitzRune, trees map[int]string, spells map[int]leagueBlitzItem) leagueBlitzRow {
	itemOf := func(id int) leagueBlitzItem {
		if it, ok := items[id]; ok {
			return it
		}
		return leagueBlitzItem{ID: id, Name: fmt.Sprintf("Item %d", id)}
	}
	row := leagueBlitzRow{
		Rank:     strings.TrimSpace(str(r["rank_plus"])),
		Position: strings.TrimSpace(str(r["individual_position"])),
		Games:    leagueBuildsInt(r["games"]),
		WinRate:  leagueBuildsNumber(r["win_rate"]),
		PickRate: leagueBuildsNumber(r["pick_rate"]),
		Patch:    str(r["patch"]),
		Starters: []leagueBlitzItemSet{}, Core: []leagueBlitzItemSet{},
	}
	if row.Rank == "" || row.Rank == "ALL" {
		row.Rank = "All ranks"
	}
	for _, t := range leagueBuildsStrings(r["name_tags"]) {
		if len(row.Tags) < 3 {
			row.Tags = append(row.Tags, t)
		}
	}
	// starting items
	if arr, ok := r["startingItems"].([]any); ok {
		sets := make([]leagueBlitzItemSet, 0, len(arr))
		for _, x := range arr {
			m, _ := x.(map[string]any)
			if m == nil {
				continue
			}
			set := leagueBlitzItemSet{Games: leagueBuildsInt(m["games"]), WinRate: leagueBuildsNumber(m["win_rate"]), Pick: leagueBuildsNumber(m["pick_rate"])}
			for _, n := range leagueBuildsIDs(m["itemIds"]) {
				set.Items = append(set.Items, itemOf(n))
			}
			if len(set.Items) > 0 {
				sets = append(sets, set)
			}
		}
		sort.SliceStable(sets, func(i, j int) bool { return sets[i].Pick > sets[j].Pick })
		if len(sets) > 2 {
			sets = sets[:2]
		}
		row.Starters = sets
	}
	// core items
	if arr, ok := r["coreItems"].([]any); ok {
		sets := make([]leagueBlitzItemSet, 0, len(arr))
		for _, x := range arr {
			m, _ := x.(map[string]any)
			if m == nil {
				continue
			}
			set := leagueBlitzItemSet{Games: leagueBuildsInt(m["games"]), WinRate: leagueBuildsNumber(m["win_rate"]), Pick: leagueBuildsNumber(m["pick_rate"])}
			for _, n := range leagueBuildsIDs(m["itemIds"]) {
				set.Items = append(set.Items, itemOf(n))
			}
			if len(set.Items) > 0 {
				sets = append(sets, set)
			}
		}
		sort.SliceStable(sets, func(i, j int) bool { return sets[i].Pick > sets[j].Pick })
		if len(sets) > 3 {
			sets = sets[:3]
		}
		row.Core = sets
	}
	// items after the core: Blitz keys these by item sets (boots plus two
	// core pieces); use the closest set that shares the most items with
	// the top core build.
	if after, ok := r["itemsAfterCore"].(map[string]any); ok && len(row.Core) > 0 {
		coreSet := map[int]bool{}
		for _, it := range row.Core[0].Items {
			coreSet[it.ID] = true
		}
		bestKey, bestScore, bestOverlap := "", -1, -1
		for key, v := range after {
			groups, _ := v.(map[string]any)
			overlap, total := 0, 0
			for _, part := range strings.Split(key, ",") {
				if coreSet[atoiSafe(strings.TrimSpace(part))] {
					overlap++
				}
			}
			step1, _ := groups["1"].([]any)
			for _, x := range step1 {
				if m, ok := x.(map[string]any); ok {
					total += leagueBuildsInt(m["games"])
				}
			}
			if overlap > bestOverlap || (overlap == bestOverlap && total > bestScore) {
				bestKey, bestScore, bestOverlap = key, total, overlap
			}
		}
		if groups, ok := after[bestKey].(map[string]any); ok {
			next := make([]leagueBlitzItemSet, 0, 3)
			for i := 1; i <= 3; i++ {
				arr, _ := groups[strconv.Itoa(i)].([]any)
				added := 0
				for _, x := range arr {
					m, _ := x.(map[string]any)
					if m == nil {
						continue
					}
					set := leagueBlitzItemSet{Games: leagueBuildsInt(m["games"]), WinRate: leagueBuildsNumber(m["win_rate"])}
					for _, n := range leagueBuildsIDs(m["itemIds"]) {
						set.Items = append(set.Items, itemOf(n))
					}
					if len(set.Items) > 0 {
						next = append(next, set)
						added++
						if added >= 2 {
							break
						}
					}
				}
			}
			if len(next) > 4 {
				next = next[:4]
			}
			row.Next = next
		}
	}
	// situational items
	if arr, ok := r["situationalItems"].([]any); ok {
		list := make([]leagueBlitzSituation, 0, len(arr))
		for _, x := range arr {
			m, _ := x.(map[string]any)
			if m == nil {
				continue
			}
			id := leagueBuildsInt(m["itemId"])
			if id <= 0 {
				continue
			}
			list = append(list, leagueBlitzSituation{leagueBlitzItem: itemOf(id), Games: leagueBuildsInt(m["games"]), WinRate: leagueBuildsNumber(m["win_rate"]), Pick: leagueBuildsNumber(m["pick_rate"])})
		}
		sort.SliceStable(list, func(i, j int) bool { return list[i].Pick > list[j].Pick })
		if len(list) > 6 {
			list = list[:6]
		}
		row.Situational = list
	}
	// runes: the most picked keystone decides the primary tree. Blitz's
	// rune rows are 0-2 = primary tree rows 1-3, 3-4 = the two secondary
	// picks (any tree); the secondary tree is the one those rows favour.
	bestKeystone, bestKeyPick, primaryTree := 0, -1.0, 0
	if arr, ok := r["keystone"].([]any); ok {
		for _, x := range arr {
			m, _ := x.(map[string]any)
			if m == nil {
				continue
			}
			if p := leagueBuildsNumber(m["pick_rate"]); p > bestKeyPick {
				bestKeystone, bestKeyPick, primaryTree = leagueBuildsInt(m["keystone_id"]), p, leagueBuildsInt(m["treeId"])
			}
		}
	}
	type runePick struct {
		id   int
		tree int
		idx  int
		pick float64
	}
	byIndex := map[int][]runePick{}
	if arr, ok := r["runes"].([]any); ok {
		for _, x := range arr {
			m, _ := x.(map[string]any)
			if m == nil {
				continue
			}
			rp := runePick{id: leagueBuildsInt(m["runeId"]), tree: leagueBuildsInt(m["treeId"]), idx: leagueBuildsInt(m["index"]), pick: leagueBuildsNumber(m["pick_rate"])}
			if rp.id <= 0 {
				continue
			}
			byIndex[rp.idx] = append(byIndex[rp.idx], rp)
		}
	}
	secondaryT := 0
	secScore := map[int]float64{}
	for _, idx := range []int{3, 4} {
		bestByTree := map[int]float64{}
		for _, rp := range byIndex[idx] {
			if rp.tree != primaryTree && rp.pick > bestByTree[rp.tree] {
				bestByTree[rp.tree] = rp.pick
			}
		}
		for tree, p := range bestByTree {
			secScore[tree] += p
		}
	}
	for tree, p := range secScore {
		if secondaryT == 0 || p > secScore[secondaryT] {
			secondaryT = tree
		}
	}
	if bestKeystone > 0 {
		if rn, ok := runes[bestKeystone]; ok {
			cp := rn
			row.Keystone = &cp
		} else {
			row.Keystone = &leagueBlitzRune{ID: bestKeystone}
		}
		row.PrimaryTree = trees[primaryTree]
		for idx := 0; idx <= 2; idx++ {
			best, bestP := runePick{}, -1.0
			for _, rp := range byIndex[idx] {
				if rp.tree == primaryTree && rp.pick > bestP {
					best, bestP = rp, rp.pick
				}
			}
			if best.id > 0 {
				row.Primary = append(row.Primary, runes[best.id])
			}
		}
		if secondaryT != 0 {
			row.SecondaryT = trees[secondaryT]
			for _, idx := range []int{3, 4} {
				best, bestP := runePick{}, -1.0
				for _, rp := range byIndex[idx] {
					if rp.tree == secondaryT && rp.pick > bestP {
						best, bestP = rp, rp.pick
					}
				}
				if best.id > 0 {
					row.Secondary = append(row.Secondary, runes[best.id])
				}
			}
		}
	}
	// stat shards
	if shards, ok := r["shards"].(map[string]any); ok {
		for _, key := range []string{"offenseShard", "flexShard", "defenseShard"} {
			arr, _ := shards[key].([]any)
			bestID, bestP := 0, -1.0
			for _, x := range arr {
				m, _ := x.(map[string]any)
				if m == nil {
					continue
				}
				if p := leagueBuildsNumber(m["pick_rate"]); p > bestP {
					bestID, bestP = leagueBuildsInt(m["shard_id"]), p
				}
			}
			if shard, ok := leagueStatShards[bestID]; ok {
				row.Shards = append(row.Shards, shard)
			}
		}
	}
	// summoner spells
	if arr, ok := r["summonerSpells"].([]any); ok {
		best, bestP := []int(nil), -1.0
		for _, x := range arr {
			m, _ := x.(map[string]any)
			if m == nil {
				continue
			}
			if p := leagueBuildsNumber(m["pick_rate"]); p > bestP {
				bestP = p
				best = nil
				if list, ok := m["summonerSpellIds"].([]any); ok {
					for _, v := range list {
						if id := leagueBuildsInt(v); id > 0 {
							best = append(best, id)
						}
					}
				}
			}
		}
		for _, id := range best {
			if sp, ok := spells[id]; ok {
				row.Spells = append(row.Spells, sp)
			}
		}
	}
	// skill order (1 Q, 2 W, 3 E, 4 R)
	if arr, ok := r["skillOrders"].([]any); ok {
		best, bestP := []int(nil), -1.0
		for _, x := range arr {
			m, _ := x.(map[string]any)
			if m == nil {
				continue
			}
			if p := leagueBuildsNumber(m["pick_rate"]); p > bestP {
				bestP = p
				best = nil
				if list, ok := m["skillOrder"].([]any); ok {
					for _, v := range list {
						best = append(best, leagueBuildsInt(v))
					}
				}
			}
		}
		if len(best) > 18 {
			best = best[:18]
		}
		row.SkillOrder = best
	}
	return row
}

func blitzSlugPosition(position string) string {
	switch position {
	case "MIDDLE":
		return "mid"
	case "BOTTOM":
		return "bot"
	case "UTILITY":
		return "support"
	}
	return strings.ToLower(position)
}

// leagueStatShards names the three stat shard rows Data Dragon ships without
// a catalog.
var leagueStatShards = map[int]leagueBlitzRune{
	5001: {ID: 5001, Name: "Health Scaling", Tree: "Stat shard", Icon: leaguePerkIconPath("perk-images/StatMods/StatModsHealthScalingIcon.png")},
	5002: {ID: 5002, Name: "Armor", Tree: "Stat shard", Icon: leaguePerkIconPath("perk-images/StatMods/StatModsArmorIcon.png")},
	5003: {ID: 5003, Name: "Magic Resist", Tree: "Stat shard", Icon: leaguePerkIconPath("perk-images/StatMods/StatModsMagicResIcon.png")},
	5005: {ID: 5005, Name: "Attack Speed", Tree: "Stat shard", Icon: leaguePerkIconPath("perk-images/StatMods/StatModsAttackSpeedIcon.png")},
	5007: {ID: 5007, Name: "Ability Haste", Tree: "Stat shard", Icon: leaguePerkIconPath("perk-images/StatMods/StatModsCDRScalingIcon.png")},
	5008: {ID: 5008, Name: "Adaptive Force", Tree: "Stat shard", Icon: leaguePerkIconPath("perk-images/StatMods/StatModsAdaptiveForceIcon.png")},
	5010: {ID: 5010, Name: "Move Speed", Tree: "Stat shard", Icon: leaguePerkIconPath("perk-images/StatMods/StatModsMovementSpeedIcon.png")},
	5011: {ID: 5011, Name: "Health", Tree: "Stat shard", Icon: leaguePerkIconPath("perk-images/StatMods/StatModsHealthPlusIcon.png")},
	5012: {ID: 5012, Name: "Tenacity", Tree: "Stat shard", Icon: leaguePerkIconPath("perk-images/StatMods/StatModsTenacityIcon.png")},
	5013: {ID: 5013, Name: "Health Scaling", Tree: "Stat shard", Icon: leaguePerkIconPath("perk-images/StatMods/StatModsHealthScalingIcon.png")},
}

// leagueBlitzMayhemRead adds the ARAM Mayhem extras (augment tiers, Weapon of
// Destiny items) for the mayhem mode only.
func leagueBlitzMayhemRead(ctx context.Context, champID int, mode, ver string) *leagueBlitzMayhem {
	if mode != "mayhem" {
		return nil
	}
	out := &leagueBlitzMayhem{Augments: []leagueBlitzAugment{}}
	body, err := leagueBuildsGet(ctx, "https://data.v2.iesdev.com/api/v1/query_objects/prod/lol/aram_mayhem_champion?champion_id="+strconv.Itoa(champID), "https://blitz.gg")
	if err != nil {
		return out
	}
	var raw struct {
		Data []struct {
			Data struct {
				Augments map[string]struct {
					Tier int `json:"tier"`
				} `json:"augments"`
				Items map[string]struct {
					Tier int `json:"tier"`
				} `json:"items"`
				Tier                 int `json:"tier"`
				WeaponOfDestinyItems []struct {
					ItemID int `json:"item_id"`
					Rank   int `json:"rank"`
				} `json:"weapon_of_destiny_items"`
			} `json:"data"`
		} `json:"data"`
	}
	if json.Unmarshal(body, &raw) != nil || len(raw.Data) == 0 {
		return out
	}
	d := raw.Data[0].Data
	out.Tier = d.Tier
	cat := leagueBuildsCat.augments(ctx, ver)
	augs := make([]leagueBlitzAugment, 0, len(d.Augments))
	for k, v := range d.Augments {
		id := atoiSafe(k)
		if id <= 0 {
			continue
		}
		a := leagueBlitzAugment{ID: id, Tier: v.Tier}
		if known, ok := cat[id]; ok {
			a = known
			a.Tier = v.Tier
			if a.Tier == 0 {
				a.Tier = known.Tier
			}
		} else {
			a.Name = "Augment " + k
		}
		augs = append(augs, a)
	}
	sort.SliceStable(augs, func(i, j int) bool {
		if augs[i].Tier != augs[j].Tier {
			return augs[i].Tier < augs[j].Tier
		}
		return augs[i].Name < augs[j].Name
	})
	out.Augments = augs
	c := &leagueBuildsCat
	c.mu.Lock()
	items := c.items
	c.mu.Unlock()
	seen := map[int]bool{}
	for _, w := range d.WeaponOfDestinyItems {
		if w.ItemID <= 0 || seen[w.ItemID] {
			continue
		}
		seen[w.ItemID] = true
		it, ok := items[w.ItemID]
		if !ok {
			it = leagueBlitzItem{ID: w.ItemID, Name: fmt.Sprintf("Item %d", w.ItemID)}
		}
		out.Weapons = append(out.Weapons, it)
	}
	// Champion-favoured Mayhem items, best tier first.
	itemIDs := make([]int, 0, len(d.Items))
	for k := range d.Items {
		if id := atoiSafe(k); id > 0 {
			itemIDs = append(itemIDs, id)
		}
	}
	sort.SliceStable(itemIDs, func(i, j int) bool {
		ti, tj := d.Items[strconv.Itoa(itemIDs[i])].Tier, d.Items[strconv.Itoa(itemIDs[j])].Tier
		if ti != tj {
			return ti < tj
		}
		return itemIDs[i] < itemIDs[j]
	})
	for _, id := range itemIDs {
		if len(out.ItemTiers) >= 12 {
			break
		}
		it := items[id]
		if it.Name == "" {
			continue
		}
		out.ItemTiers = append(out.ItemTiers, it)
	}
	return out
}

func registerLeagueBuildRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/league/blitz", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		q := r.URL.Query()
		ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
		defer cancel()
		_ = json.NewEncoder(w).Encode(leagueBlitzRead(ctx, q.Get("champ"), q.Get("mode"), q.Get("pos")))
	})
	mux.HandleFunc("/api/league/perkimg", func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Query().Get("p")
		if !strings.HasPrefix(path, "perk-images/") || !strings.HasSuffix(path, ".png") || len(path) > 160 || strings.Contains(path, "..") || strings.Contains(path, "//") {
			http.Error(w, "bad image", http.StatusBadRequest)
			return
		}
		for _, ch := range path {
			if !(ch >= 'a' && ch <= 'z' || ch >= 'A' && ch <= 'Z' || ch >= '0' && ch <= '9' || ch == '/' || ch == '.' || ch == '_' || ch == '-') {
				http.Error(w, "bad image", http.StatusBadRequest)
				return
			}
		}
		leagueBuildProxyImage(w, r, "https://ddragon.leagueoflegends.com/cdn/img/"+path, "perk:"+path)
	})
	mux.HandleFunc("/api/league/augimg", func(w http.ResponseWriter, r *http.Request) {
		file := r.URL.Query().Get("f")
		if file == "" || len(file) > 80 || strings.ContainsAny(file, "/\\?#&=%") || strings.Contains(file, "..") || !(strings.HasSuffix(file, ".png") || strings.HasSuffix(file, ".webp")) {
			http.Error(w, "bad image", http.StatusBadRequest)
			return
		}
		for _, ch := range file {
			if !(ch >= 'a' && ch <= 'z' || ch >= 'A' && ch <= 'Z' || ch >= '0' && ch <= '9' || ch == '.' || ch == '_' || ch == '-') {
				http.Error(w, "bad image", http.StatusBadRequest)
				return
			}
		}
		leagueBuildProxyImage(w, r, "https://blitz-cdn.blitz.gg/blitz/lol/arena/augments/"+file, "aug:"+file)
	})
}

var leagueBuildImg = struct {
	mu  sync.Mutex
	img map[string]leagueDDImage
}{img: map[string]leagueDDImage{}}

func leagueBuildProxyImage(w http.ResponseWriter, r *http.Request, target, key string) {
	leagueBuildImg.mu.Lock()
	if img, ok := leagueBuildImg.img[key]; ok && time.Since(img.at) < 24*time.Hour {
		body, kind := img.body, img.kind
		leagueBuildImg.mu.Unlock()
		w.Header().Set("Content-Type", kind)
		w.Header().Set("Cache-Control", "private, max-age=86400")
		_, _ = w.Write(body)
		return
	}
	leagueBuildImg.mu.Unlock()
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil {
		http.Error(w, "no image", http.StatusNotFound)
		return
	}
	req.Header.Set("User-Agent", leagueBuildsUA)
	res, err := leagueBuildsHTTP.Do(req)
	if err != nil || res.StatusCode != http.StatusOK {
		if res != nil {
			res.Body.Close()
		}
		http.Error(w, "no image", http.StatusNotFound)
		return
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, 2<<20))
	res.Body.Close()
	if err != nil || len(body) == 0 {
		http.Error(w, "no image", http.StatusNotFound)
		return
	}
	kind := http.DetectContentType(body)
	if !strings.HasPrefix(kind, "image/") {
		http.Error(w, "no image", http.StatusNotFound)
		return
	}
	leagueBuildImg.mu.Lock()
	if len(leagueBuildImg.img) > 600 {
		leagueBuildImg.img = map[string]leagueDDImage{}
	}
	leagueBuildImg.img[key] = leagueDDImage{body: body, kind: kind, at: time.Now()}
	leagueBuildImg.mu.Unlock()
	w.Header().Set("Content-Type", kind)
	w.Header().Set("Cache-Control", "private, max-age=86400")
	_, _ = w.Write(body)
}
