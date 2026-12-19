package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"html"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

// The Valorant Lineups tab used to hand lineupsvalorant.com to the system
// browser. The site cannot be framed (X-Frame-Options: SAMEORIGIN), so the
// in-app viewer asks the same endpoints the site's own page calls, and every
// image is passed on by this server. The app window never talks to the site
// directly.
const (
	lineupsSite = "https://lineupsvalorant.com"
	lineupsUA   = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Valvet"
	lineupsBody = 2 << 20
	lineupsImg  = 4 << 20
)

var lineupsHTTP = &http.Client{Timeout: 14 * time.Second}

// ---- the site's agent and ability names --------------------------------

// lineupsTable maps an agent (from the site's own constants) to the ability
// names it accepts in a search, because the site filters by ability, not by
// agent. It is read from the site's agent_map_const.js so new agents and
// renames keep working without a release.
type lineupsTable struct {
	agents    map[string][]string // normalised agent name -> ability keys ("Recon_Bolt")
	byAbility map[string]string   // ability key (lower case) -> agent as the site displays it
	at        time.Time
}

var (
	lineupsTableMu    sync.Mutex
	lineupsTableCache *lineupsTable
)

var lineupsNonAlnum = regexp.MustCompile(`[^a-z0-9]+`)

func lineupsNormAgent(name string) string {
	return lineupsNonAlnum.ReplaceAllString(strings.ToLower(strings.TrimSpace(name)), "")
}

type jsArrayReader struct {
	src string
	at  int
}

func (r *jsArrayReader) skip() {
	for r.at < len(r.src) {
		switch r.src[r.at] {
		case ' ', '\n', '\r', '\t':
			r.at++
		default:
			return
		}
	}
}

// value reads a string or a nested array. Anything else stops the parse.
func (r *jsArrayReader) value() (any, bool) {
	r.skip()
	if r.at >= len(r.src) {
		return nil, false
	}
	switch r.src[r.at] {
	case '[':
		r.at++
		out := []any{}
		for {
			r.skip()
			if r.at >= len(r.src) {
				return nil, false
			}
			if r.src[r.at] == ']' {
				r.at++
				return out, true
			}
			item, ok := r.value()
			if !ok {
				return nil, false
			}
			out = append(out, item)
			r.skip()
			if r.at < len(r.src) && r.src[r.at] == ',' {
				r.at++
				continue
			}
			if r.at < len(r.src) && r.src[r.at] == ']' {
				r.at++
				return out, true
			}
			return nil, false
		}
	case '\'', '"', '`':
		quote := r.src[r.at]
		r.at++
		var b strings.Builder
		for r.at < len(r.src) && r.src[r.at] != quote {
			if r.src[r.at] == '\\' && r.at+1 < len(r.src) {
				r.at++
			}
			b.WriteByte(r.src[r.at])
			r.at++
		}
		if r.at >= len(r.src) {
			return nil, false
		}
		r.at++
		return b.String(), true
	}
	return nil, false
}

// lineupsConst pulls one `const name = [...]` array out of a script.
func lineupsConst(src, name string) []any {
	mark := "const " + name + " ="
	i := strings.Index(src, mark)
	if i < 0 {
		return nil
	}
	r := &jsArrayReader{src: src, at: i + len(mark)}
	v, ok := r.value()
	if !ok {
		return nil
	}
	arr, _ := v.([]any)
	return arr
}

func parseLineupsTable(src string) *lineupsTable {
	t := &lineupsTable{agents: map[string][]string{}, byAbility: map[string]string{}}
	names := []string{}
	for _, v := range lineupsConst(src, "allagents") {
		if s, ok := v.(string); ok {
			names = append(names, s)
		}
	}
	// allagents has Jett and Reyna first-ish, agents has the others; the
	// ability rows line up with agents, and setup_agents/setup_abilities
	// carry the wider list. Merge both so every known agent is covered.
	add := func(agentNames, abilityRows []any) {
		for i, a := range agentNames {
			name, _ := a.(string)
			if strings.TrimSpace(name) == "" || i >= len(abilityRows) {
				continue
			}
			row, _ := abilityRows[i].([]any)
			keys := []string{}
			for _, cell := range row {
				ab, _ := cell.(string)
				ab = strings.TrimSpace(ab)
				if ab == "" {
					continue
				}
				key := strings.ReplaceAll(ab, "/", "_")
				keys = append(keys, key)
				if _, seen := t.byAbility[strings.ToLower(key)]; !seen {
					t.byAbility[strings.ToLower(key)] = name
				}
				if _, seen := t.byAbility[strings.ToLower(ab)]; !seen {
					t.byAbility[strings.ToLower(ab)] = name
				}
			}
			n := lineupsNormAgent(name)
			if n == "" {
				continue
			}
			if len(keys) > 0 {
				t.agents[n] = keys
			} else if _, ok := t.agents[n]; !ok {
				t.agents[n] = nil
			}
		}
	}
	add(lineupsConst(src, "setup_agents"), lineupsConst(src, "setup_abilities"))
	add(lineupsConst(src, "agents"), lineupsConst(src, "abilities"))
	for _, name := range names {
		n := lineupsNormAgent(name)
		if n != "" {
			if _, ok := t.agents[n]; !ok {
				t.agents[n] = nil
			}
		}
	}
	return t
}

func lineupsGetTable(ctx context.Context) *lineupsTable {
	lineupsTableMu.Lock()
	defer lineupsTableMu.Unlock()
	if lineupsTableCache != nil && time.Since(lineupsTableCache.at) < 6*time.Hour {
		return lineupsTableCache
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, lineupsSite+"/static/js_files/agent_map_const.js", nil)
	if err == nil {
		req.Header.Set("User-Agent", lineupsUA)
		if res, err := lineupsHTTP.Do(req); err == nil {
			body, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
			res.Body.Close()
			if res.StatusCode == http.StatusOK && bytes.Contains(body, []byte("const ")) {
				t := parseLineupsTable(string(body))
				t.at = time.Now()
				if len(t.agents) > 0 {
					lineupsTableCache = t
					return t
				}
			}
		}
	}
	return lineupsTableCache
}

// lineupsAbilitiesFor returns the search keys and the display name for an
// agent. known is false when the site has no ability list for it yet.
func (t *lineupsTable) abilitiesFor(agent string) (keys []string, siteName string, known bool) {
	if t == nil || strings.TrimSpace(agent) == "" {
		return nil, "", false
	}
	n := lineupsNormAgent(agent)
	keys, ok := t.agents[n]
	if !ok {
		return nil, "", false
	}
	siteName = strings.TrimSpace(agent)
	for _, name := range t.byAbility {
		if lineupsNormAgent(name) == n {
			siteName = name
			break
		}
	}
	return keys, siteName, len(keys) > 0
}

func (t *lineupsTable) agentForAbility(ability string) string {
	if t == nil {
		return ""
	}
	key := strings.TrimSpace(ability)
	if a, ok := t.byAbility[strings.ToLower(key)]; ok {
		return a
	}
	if a, ok := t.byAbility[strings.ToLower(strings.ReplaceAll(key, " ", "_"))]; ok {
		return a
	}
	return ""
}

// ---- result shapes ------------------------------------------------------

type lineupCard struct {
	ID           int      `json:"id"`
	Title        string   `json:"title"`
	Map          string   `json:"map"`
	Start        string   `json:"start,omitempty"`
	End          string   `json:"end,omitempty"`
	Abilities    []string `json:"abilities,omitempty"`
	AbilityIcons []string `json:"abilityIcons,omitempty"`
	Agent        string   `json:"agent,omitempty"`
	AgentIcon    string   `json:"agentIcon,omitempty"`
	Thumb        string   `json:"thumb,omitempty"`
	NumImages    int      `json:"numImages"`
	Site         string   `json:"site"`
}

type lineupSearch struct {
	OK         bool         `json:"ok"`
	Map        string       `json:"map,omitempty"`
	Agent      string       `json:"agent,omitempty"`
	AgentKnown bool         `json:"agentKnown,omitempty"`
	Total      int          `json:"total"`
	Popular    bool         `json:"popular,omitempty"`
	Start      int          `json:"start,omitempty"`
	Items      []lineupCard `json:"items"`
	Note       string       `json:"note,omitempty"`
	Error      string       `json:"error,omitempty"`
}

type lineupDetail struct {
	OK           bool     `json:"ok"`
	ID           int      `json:"id"`
	Title        string   `json:"title"`
	Map          string   `json:"map"`
	Start        string   `json:"start,omitempty"`
	End          string   `json:"end,omitempty"`
	Abilities    []string `json:"abilities,omitempty"`
	AbilityIcons []string `json:"abilityIcons,omitempty"`
	Agent        string   `json:"agent,omitempty"`
	AgentIcon    string   `json:"agentIcon,omitempty"`
	Author       string   `json:"author,omitempty"`
	Verified     bool     `json:"verified,omitempty"`
	Views        int      `json:"views,omitempty"`
	Likes        int      `json:"likes,omitempty"`
	Lines        []string `json:"lines"`
	Images       []string `json:"images"`
	Site         string   `json:"site"`
	Error        string   `json:"error,omitempty"`
}

// lineupsImageURL is the server-side path the app loads: /api/lineups/img?p=...
func lineupsImageURL(path string) string {
	return "/api/lineups/img?p=" + url.QueryEscape(path)
}

func lineupsAbilityIcon(ability string) string {
	key := strings.ReplaceAll(strings.TrimSpace(ability), "/", "_")
	if key == "" {
		return ""
	}
	return lineupsImageURL("/static/abilities/" + url.PathEscape(key) + ".webp")
}

func lineupsAgentIcon(agent string) string {
	if strings.TrimSpace(agent) == "" {
		return ""
	}
	return lineupsImageURL("/static/agents/" + url.PathEscape(strings.ReplaceAll(agent, "/", "")) + ".webp")
}

func lineupsSiteURL(id int, kind string) string {
	if kind == "setup" {
		return lineupsSite + "/?setup=" + strconv.Itoa(id)
	}
	return lineupsSite + "/?id=" + strconv.Itoa(id)
}

func lineupsSplitAbilities(raw string) []string {
	out := []string{}
	for _, part := range strings.FieldsFunc(raw, func(r rune) bool { return r == ':' || r == ',' }) {
		if s := strings.TrimSpace(part); s != "" {
			out = append(out, s)
		}
	}
	return out
}

// ---- cache --------------------------------------------------------------

type lineupsMemo struct {
	mu      sync.Mutex
	search  map[string]lineupSearch
	detail  map[int]lineupDetail
	expires map[string]time.Time
}

var lineupsCache = &lineupsMemo{search: map[string]lineupSearch{}, detail: map[int]lineupDetail{}, expires: map[string]time.Time{}}

func (m *lineupsMemo) getSearch(key string) (lineupSearch, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if v, ok := m.search[key]; ok && time.Now().Before(m.expires["s:"+key]) {
		return v, true
	}
	return lineupSearch{}, false
}

func (m *lineupsMemo) putSearch(key string, v lineupSearch) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if len(m.search) > 120 {
		m.search = map[string]lineupSearch{}
	}
	m.search[key] = v
	m.expires["s:"+key] = time.Now().Add(10 * time.Minute)
}

func (m *lineupsMemo) getDetail(id int) (lineupDetail, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if v, ok := m.detail[id]; ok && time.Now().Before(m.expires["d:"+strconv.Itoa(id)]) {
		return v, true
	}
	return lineupDetail{}, false
}

func (m *lineupsMemo) putDetail(id int, v lineupDetail) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if len(m.detail) > 120 {
		m.detail = map[int]lineupDetail{}
	}
	m.detail[id] = v
	m.expires["d:"+strconv.Itoa(id)] = time.Now().Add(15 * time.Minute)
}

// ---- talking to lineupsvalorant.com ------------------------------------

func lineupsPost(ctx context.Context, path string, payload any, limit int64) ([]byte, error) {
	body, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, lineupsSite+path, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Origin", lineupsSite)
	req.Header.Set("Referer", lineupsSite+"/")
	req.Header.Set("User-Agent", lineupsUA)
	res, err := lineupsHTTP.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, errLineupsStatus
	}
	return io.ReadAll(io.LimitReader(res.Body, limit))
}

var errLineupsStatus = errors.New("lineupsvalorant.com answered with an error status")

// lineupsSearchPage asks the site for one page of lineups. Filtering by agent
// uses the site's own ability keys; when the site knows no abilities for that
// agent the request goes through without them and the page says so.
func lineupsSearchPage(ctx context.Context, mapName, agent string, start int, perPage int) lineupSearch {
	mapName = strings.TrimSpace(mapName)
	agent = strings.TrimSpace(agent)
	if start < 0 {
		start = 0
	}
	if perPage <= 0 || perPage > 30 {
		perPage = 24
	}
	key := strings.ToLower(mapName) + "|" + lineupsNormAgent(agent) + "|" + strconv.Itoa(start)
	if cached, ok := lineupsCache.getSearch(key); ok {
		return cached
	}
	table := lineupsGetTable(ctx)
	out := lineupSearch{OK: true, Map: mapName, Agent: agent, Start: start, Items: []lineupCard{}}
	abilities := []string{}
	if agent != "" {
		if keys, _, known := table.abilitiesFor(agent); known {
			abilities = keys
			out.AgentKnown = true
		} else {
			out.Note = "lineupsvalorant.com has no ability filter for " + agent + " yet, so every lineup on " + lineupsMapLabel(mapName) + " is shown. Use the All agents list to narrow by ability."
		}
	}
	payload := map[string]any{
		"map":           nil,
		"abilities":     abilities,
		"start":         nil,
		"end":           nil,
		"type":          "lineup",
		"side":          0,
		"num_results":   perPage,
		"start_results": start,
		"user_token":    nil,
	}
	if mapName != "" {
		payload["map"] = mapName
	}
	raw, err := lineupsPost(ctx, "/get_results", payload, lineupsBody)
	if err != nil {
		out.OK = false
		out.Error = "lineupsvalorant.com did not answer. Check the connection and try again."
		return out
	}
	var page struct {
		Results []struct {
			Map       string          `json:"map"`
			Title     string          `json:"title"`
			Start     string          `json:"start"`
			End       string          `json:"end"`
			Position  string          `json:"position"`
			Abilities json.RawMessage `json:"abilities"`
			ID        int             `json:"id"`
			NumImages int             `json:"num_images"`
			Type      string          `json:"type"`
		} `json:"results"`
		NumResults     int    `json:"num_results"`
		PopularResults string `json:"popular_results"`
	}
	if json.Unmarshal(raw, &page) != nil {
		out.OK = false
		out.Error = "lineupsvalorant.com sent something Valvet could not read."
		return out
	}
	out.Total = page.NumResults
	out.Popular = strings.EqualFold(strings.TrimSpace(page.PopularResults), "true")
	for _, r := range page.Results {
		kind := strings.ToLower(strings.TrimSpace(r.Type))
		names := []string{}
		if len(r.Abilities) > 0 {
			var one string
			if json.Unmarshal(r.Abilities, &one) == nil {
				names = lineupsSplitAbilities(one)
			} else {
				var many []string
				if json.Unmarshal(r.Abilities, &many) == nil {
					names = many
				} else {
					var objs []struct {
						Ability string `json:"ability"`
					}
					if json.Unmarshal(r.Abilities, &objs) == nil {
						for _, o := range objs {
							if s := strings.TrimSpace(o.Ability); s != "" {
								names = append(names, s)
							}
						}
					}
				}
			}
		}
		card := lineupCard{ID: r.ID, Title: strings.TrimSpace(r.Title), Map: strings.TrimSpace(r.Map), Start: strings.TrimSpace(r.Start), End: strings.TrimSpace(r.End), NumImages: r.NumImages, Site: lineupsSiteURL(r.ID, kind)}
		if card.Map == "" {
			card.Map = mapName
		}
		if card.NumImages <= 0 {
			card.NumImages = 1
		}
		if kind == "setup" {
			card.Thumb = lineupsImageURL("/static/setup_images/" + strconv.Itoa(r.ID) + "/thumbnail.webp")
			card.Start = strings.TrimSpace(r.Position)
			card.End = card.Start
		} else if r.ID > 0 {
			card.Thumb = lineupsImageURL("/static/lineup_images_thumbnail/" + strconv.Itoa(r.ID) + "/" + strconv.Itoa(card.NumImages) + ".webp")
		}
		for _, name := range names {
			label := strings.ReplaceAll(name, "_", " ")
			card.Abilities = append(card.Abilities, label)
			if icon := lineupsAbilityIcon(name); icon != "" {
				card.AbilityIcons = append(card.AbilityIcons, icon)
			}
			if card.Agent == "" {
				if a := table.agentForAbility(name); a != "" {
					card.Agent = a
				}
			}
		}
		if card.Agent == "" && agent != "" {
			if _, site, known := table.abilitiesFor(agent); known {
				card.Agent = site
			}
		}
		if card.Agent != "" {
			card.AgentIcon = lineupsAgentIcon(card.Agent)
		}
		out.Items = append(out.Items, card)
	}
	if out.Note == "" && len(out.Items) == 0 && !out.Popular {
		out.Note = "lineupsvalorant.com has no lineups matching that choice yet. Try another map or agent."
	}
	lineupsCache.putSearch(key, out)
	return out
}

func lineupsMapLabel(name string) string {
	if strings.TrimSpace(name) == "" {
		return "every map"
	}
	return name
}

// lineupsPlainLines turns the site's description markup into plain lines.
func lineupsPlainLines(raw string) []string {
	s := strings.ReplaceAll(raw, "\r", "")
	var b strings.Builder
	for i := 0; i < len(s); i++ {
		if s[i] == '<' {
			end := strings.IndexByte(s[i:], '>')
			if end < 0 {
				break
			}
			tag := strings.ToLower(strings.TrimSpace(s[i+1 : i+end]))
			if strings.HasPrefix(tag, "br") || strings.HasPrefix(tag, "/p") || strings.HasPrefix(tag, "/div") || strings.HasPrefix(tag, "/li") || strings.HasPrefix(tag, "p ") || tag == "p" {
				b.WriteByte('\n')
			} else if strings.HasPrefix(tag, "li") {
				b.WriteString("\n• ")
			} else {
				b.WriteByte(' ')
			}
			i += end
			continue
		}
		b.WriteByte(s[i])
	}
	text := html.UnescapeString(leagueTagRE.ReplaceAllString(b.String(), " "))
	out := []string{}
	for _, line := range strings.Split(text, "\n") {
		line = strings.Join(strings.Fields(line), " ")
		if line != "" && line != "None" {
			out = append(out, line)
		}
	}
	return out
}

func lineupsItem(ctx context.Context, id int) lineupDetail {
	out := lineupDetail{ID: id, Lines: []string{}, Images: []string{}, Site: lineupsSiteURL(id, "lineup")}
	if id <= 0 {
		out.Error = "That lineup has no id."
		return out
	}
	if cached, ok := lineupsCache.getDetail(id); ok {
		return cached
	}
	raw, err := lineupsPost(ctx, "/get_lineup", map[string]any{"id": id, "user_token": nil}, lineupsBody)
	if err != nil {
		out.Error = "lineupsvalorant.com did not answer. Check the connection and try again."
		return out
	}
	var item struct {
		Map         string `json:"map"`
		Title       string `json:"title"`
		Start       string `json:"start"`
		End         string `json:"end"`
		Abilities   string `json:"abilities"`
		Description string `json:"description"`
		NumImages   any    `json:"num_images"`
		LineupID    any    `json:"lineup_id"`
		Views       any    `json:"views"`
		Username    string `json:"username"`
		Verified    any    `json:"verified"`
		LikeCount   any    `json:"like_count"`
		Error       string `json:"error"`
	}
	if json.Unmarshal(raw, &item) != nil || (item.Error != "" && !strings.EqualFold(item.Error, "none")) || (item.Title == "" && item.Description == "") {
		out.Error = "lineupsvalorant.com has no lineup with that id."
		return out
	}
	table := lineupsGetTable(ctx)
	out.OK = true
	out.Title = strings.TrimSpace(item.Title)
	out.Map = strings.TrimSpace(item.Map)
	out.Start = strings.TrimSpace(item.Start)
	out.End = strings.TrimSpace(item.End)
	out.Author = strings.TrimSpace(item.Username)
	out.Verified = lineupsAnyInt(item.Verified) == 1
	out.Views = lineupsAnyInt(item.Views)
	out.Likes = lineupsAnyInt(item.LikeCount)
	n := lineupsAnyInt(item.NumImages)
	if n <= 0 || n > 12 {
		n = 1
	}
	stepID := lineupsAnyInt(item.LineupID)
	if stepID <= 0 {
		stepID = id
	}
	for i := 1; i <= n; i++ {
		out.Images = append(out.Images, lineupsImageURL("/static/lineup_images/"+strconv.Itoa(stepID)+"/"+strconv.Itoa(i)+".webp"))
	}
	for _, name := range lineupsSplitAbilities(item.Abilities) {
		label := strings.ReplaceAll(name, "_", " ")
		out.Abilities = append(out.Abilities, label)
		if icon := lineupsAbilityIcon(name); icon != "" {
			out.AbilityIcons = append(out.AbilityIcons, icon)
		}
		if out.Agent == "" {
			out.Agent = table.agentForAbility(name)
		}
	}
	if out.Agent != "" {
		out.AgentIcon = lineupsAgentIcon(out.Agent)
	}
	out.Lines = lineupsPlainLines(item.Description)
	lineupsCache.putDetail(id, out)
	return out
}

func lineupsAnyInt(v any) int {
	switch t := v.(type) {
	case float64:
		return int(t)
	case string:
		s := strings.TrimSpace(t)
		if n, err := strconv.Atoi(s); err == nil {
			return n
		}
		if f, err := strconv.ParseFloat(s, 64); err == nil {
			return int(f)
		}
	}
	return 0
}

// ---- image pass-through -------------------------------------------------

var (
	lineupsImgPatterns = []*regexp.Regexp{
		regexp.MustCompile(`^/static/lineup_images/[0-9]{1,12}/[0-9]{1,3}\.webp$`),
		regexp.MustCompile(`^/static/lineup_images_thumbnail/[0-9]{1,12}/[0-9]{1,3}\.webp$`),
		regexp.MustCompile(`^/static/setup_images/[0-9]{1,12}/thumbnail\.webp$`),
		regexp.MustCompile(`^/static/setup_images/[0-9]{1,12}/images/[0-9]{1,3}/[A-Za-z0-9_-]{1,80}\.webp$`),
		regexp.MustCompile(`^/static/agents/[A-Za-z0-9_-]{1,40}\.webp$`),
		regexp.MustCompile(`^/static/abilities/[A-Za-z0-9_%.-]{1,60}\.webp$`),
	}
	lineupsBadSegment = regexp.MustCompile(`(?i)(\.\.|%2e%2e|%2f|%5c|\\|//)`)
)

// lineupsImagePathOK accepts only image paths from the two static folders
// the viewer uses: lineup and setup pictures, agent and ability icons.
func lineupsImagePathOK(path string) bool {
	if path == "" || len(path) > 200 || lineupsBadSegment.MatchString(path) {
		return false
	}
	for _, re := range lineupsImgPatterns {
		if re.MatchString(path) {
			return true
		}
	}
	return false
}

func lineupsFetchImage(ctx context.Context, path string) ([]byte, string, bool) {
	if !lineupsImagePathOK(path) {
		return nil, "", false
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, lineupsSite+path, nil)
	if err != nil {
		return nil, "", false
	}
	req.Header.Set("User-Agent", lineupsUA)
	req.Header.Set("Accept", "image/webp,image/*,*/*;q=0.5")
	req.Header.Set("Referer", lineupsSite+"/")
	res, err := lineupsHTTP.Do(req)
	if err != nil {
		return nil, "", false
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, "", false
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, lineupsImg+1))
	if err != nil || len(body) == 0 || len(body) > lineupsImg {
		return nil, "", false
	}
	kind := http.DetectContentType(body)
	if !strings.HasPrefix(kind, "image/") {
		// Agent and ability icons arrive as octet-stream; accept them only
		// when the bytes are a real picture (webp, png, jpeg, gif, svg).
		if !lineupsLooksLikeImage(body) {
			return nil, "", false
		}
		kind = lineupsImageKind(path, body)
	}
	return body, kind, true
}

func lineupsLooksLikeImage(b []byte) bool {
	if len(b) >= 12 && string(b[0:4]) == "RIFF" && string(b[8:12]) == "WEBP" {
		return true
	}
	if len(b) >= 8 && bytes.Equal(b[:8], []byte{0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a}) {
		return true
	}
	return len(b) >= 3 && b[0] == 0xff && b[1] == 0xd8 && b[2] == 0xff
}

func lineupsImageKind(path string, b []byte) string {
	if lineupsLooksLikeImage(b) {
		if len(b) >= 12 && string(b[0:4]) == "RIFF" {
			return "image/webp"
		}
		if b[0] == 0x89 {
			return "image/png"
		}
		return "image/jpeg"
	}
	return "application/octet-stream"
}

// ---- routes ---------------------------------------------------------------

func lineupsCleanName(raw string, max int) string {
	s := strings.TrimSpace(raw)
	if len(s) > max || strings.ContainsAny(s, "\r\n\t<>\"'&;%|") {
		return ""
	}
	for _, c := range s {
		if c < 0x20 {
			return ""
		}
	}
	return s
}

var lineupsAgentPattern = regexp.MustCompile(`^[A-Za-z0-9 ./'-]{1,30}$`)

// lineupsCleanAgent keeps agent names such as "KAY/O", "Neon" and "Miss Fortune"
// and drops anything that is not a plain name.
func lineupsCleanAgent(raw string) string {
	s := strings.Join(strings.Fields(raw), " ")
	if s == "" || !lineupsAgentPattern.MatchString(s) {
		return ""
	}
	return s
}

func registerLineupsRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/lineups/search", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodGet {
			w.WriteHeader(http.StatusMethodNotAllowed)
			_ = json.NewEncoder(w).Encode(lineupSearch{Error: "method"})
			return
		}
		q := r.URL.Query()
		mapName := lineupsCleanName(q.Get("map"), 40)
		agent := lineupsCleanAgent(q.Get("agent"))
		start, _ := strconv.Atoi(q.Get("start"))
		if start < 0 {
			start = 0
		}
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		res := lineupsSearchPage(ctx, mapName, agent, start, 24)
		if res.Items == nil {
			res.Items = []lineupCard{}
		}
		_ = json.NewEncoder(w).Encode(res)
	})
	mux.HandleFunc("/api/lineups/item", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodGet {
			w.WriteHeader(http.StatusMethodNotAllowed)
			_ = json.NewEncoder(w).Encode(lineupDetail{Error: "method"})
			return
		}
		id, _ := strconv.Atoi(r.URL.Query().Get("id"))
		if id <= 0 || id > 999999999 {
			w.WriteHeader(http.StatusBadRequest)
			_ = json.NewEncoder(w).Encode(lineupDetail{Error: "That lineup has no id."})
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		_ = json.NewEncoder(w).Encode(lineupsItem(ctx, id))
	})
	mux.HandleFunc("/api/lineups/img", func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Query().Get("p")
		if !lineupsImagePathOK(path) {
			http.Error(w, "bad image", http.StatusBadRequest)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
		defer cancel()
		body, kind, ok := lineupsFetchImage(ctx, path)
		if !ok {
			http.Error(w, "no image", http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", kind)
		w.Header().Set("Cache-Control", "private, max-age=86400")
		_, _ = w.Write(body)
	})
}
