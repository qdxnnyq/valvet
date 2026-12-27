package main

// Champion lookup: the full League roster from Riot's own Data Dragon service,
// fetched by the Go server (never by the app window) and paired with the item
// builds built from the saved games on this PC, split by game mode.

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

type leagueChampSpell struct {
	Name string `json:"name"`
	Desc string `json:"desc,omitempty"`
	Icon string `json:"icon,omitempty"` // local /api/league/champimg path
	Slot string `json:"slot,omitempty"` // Passive, Q, W, E, R (agents payload only)
}

type leagueChampEntry struct {
	ID         int                `json:"id"`
	Key        string             `json:"key,omitempty"`
	Name       string             `json:"name"`
	Title      string             `json:"title,omitempty"`
	Blurb      string             `json:"blurb,omitempty"`
	Lore       string             `json:"lore,omitempty"`
	Roles      []string           `json:"roles,omitempty"`
	Tags       []string           `json:"tags,omitempty"`
	Difficulty int                `json:"difficulty,omitempty"`
	Image      string             `json:"image,omitempty"` // local /api/league/champimg path
	Passive    *leagueChampSpell  `json:"passive,omitempty"`
	Spells     []leagueChampSpell `json:"spells,omitempty"`
	Owned      bool               `json:"owned,omitempty"`
	FreeToPlay bool               `json:"freeToPlay,omitempty"`
	Mastery    int                `json:"mastery,omitempty"`
}

type leagueChampBook struct {
	OK         bool               `json:"ok"`
	Version    string             `json:"version,omitempty"`
	Source     string             `json:"source,omitempty"`
	Error      string             `json:"error,omitempty"`
	Champions  []leagueChampEntry `json:"champions"`
	SavedGames int                `json:"savedGames,omitempty"`
}

var leagueDD = struct {
	mu     sync.Mutex
	ver    string
	verAt  time.Time
	book   *leagueChampBook
	bookAt time.Time
	img    map[string]leagueDDImage
	imgMu  sync.Mutex
	client *http.Client
	// details: lore, passive and spells from championFull.json, keyed by name.
	details    map[string]leagueDDDetail
	detailsVer string
	detailsAt  time.Time
}{img: map[string]leagueDDImage{}, client: &http.Client{Timeout: 9 * time.Second}}

type leagueDDImage struct {
	body []byte
	kind string
	at   time.Time
}

func leagueDDGet(ctx context.Context, url string) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Valvet/1.0 (LOLVET champion lookup)")
	res, err := leagueDD.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, errLeagueNotFound
	}
	return io.ReadAll(io.LimitReader(res.Body, 4<<20))
}

func leagueDDVersion(ctx context.Context) (string, error) {
	leagueDD.mu.Lock()
	if leagueDD.ver != "" && time.Since(leagueDD.verAt) < 12*time.Hour {
		v := leagueDD.ver
		leagueDD.mu.Unlock()
		return v, nil
	}
	leagueDD.mu.Unlock()
	body, err := leagueDDGet(ctx, "https://ddragon.leagueoflegends.com/api/versions.json")
	if err != nil {
		return "", err
	}
	var versions []string
	if json.Unmarshal(body, &versions) != nil || len(versions) == 0 || !leagueDDVersionOK(versions[0]) {
		return "", errLeagueNotFound
	}
	leagueDD.mu.Lock()
	leagueDD.ver, leagueDD.verAt = versions[0], time.Now()
	leagueDD.mu.Unlock()
	return versions[0], nil
}

func leagueDDVersionOK(v string) bool {
	if v == "" || len(v) > 24 {
		return false
	}
	for _, r := range v {
		if (r < '0' || r > '9') && r != '.' {
			return false
		}
	}
	return true
}

// leagueDDBook loads the Data Dragon roster and caches it for six hours.
func leagueDDBook(ctx context.Context) *leagueChampBook {
	leagueDD.mu.Lock()
	if leagueDD.book != nil && time.Since(leagueDD.bookAt) < 6*time.Hour {
		cp := *leagueDD.book
		leagueDD.mu.Unlock()
		return &cp
	}
	leagueDD.mu.Unlock()
	ver, err := leagueDDVersion(ctx)
	if err != nil {
		return &leagueChampBook{OK: false, Source: "ddragon", Error: "The champion list needs an internet connection once — Riot's Data Dragon did not answer.", Champions: []leagueChampEntry{}}
	}
	body, err := leagueDDGet(ctx, "https://ddragon.leagueoflegends.com/cdn/"+ver+"/data/en_US/champion.json")
	if err != nil {
		return &leagueChampBook{OK: false, Version: ver, Source: "ddragon", Error: "Riot's champion list did not answer just now. Try again in a moment.", Champions: []leagueChampEntry{}}
	}
	var raw struct {
		Data map[string]struct {
			Key        string   `json:"key"`
			Name       string   `json:"name"`
			Title      string   `json:"title"`
			Blurb      string   `json:"blurb"`
			Tags       []string `json:"tags"`
			Difficulty int      `json:"difficulty"`
			Image      struct {
				Full string `json:"full"`
			} `json:"image"`
		} `json:"data"`
	}
	if json.Unmarshal(body, &raw) != nil || len(raw.Data) == 0 {
		return &leagueChampBook{OK: false, Version: ver, Source: "ddragon", Error: "Riot's champion list could not be read.", Champions: []leagueChampEntry{}}
	}
	details := leagueDDDetails(ctx, ver)
	book := &leagueChampBook{OK: true, Version: ver, Source: "ddragon", Champions: make([]leagueChampEntry, 0, len(raw.Data))}
	for _, c := range raw.Data {
		id := atoiSafe(c.Key)
		img := ""
		if id > 0 && c.Image.Full != "" && leagueDDImagePathOK("/cdn/"+ver+"/img/champion/"+c.Image.Full) {
			img = "/api/league/champimg?p=" + strings.ReplaceAll("/cdn/"+ver+"/img/champion/"+c.Image.Full, "&", "%26")
		}
		entry := leagueChampEntry{
			ID: id, Key: c.Key, Name: c.Name, Title: c.Title, Blurb: c.Blurb, Roles: c.Tags, Tags: c.Tags,
			Difficulty: c.Difficulty, Image: img,
		}
		if d, ok := details[c.Name]; ok {
			entry.Lore = leagueChampPlain(d.lore)
			if d.passive.name != "" {
				entry.Passive = &leagueChampSpell{Name: d.passive.name, Desc: leagueChampPlain(d.passive.desc), Icon: d.passive.icon}
			}
			for i, sp := range d.spells {
				slot := ""
				if i < len(leagueSpellSlots) {
					slot = leagueSpellSlots[i]
				}
				entry.Spells = append(entry.Spells, leagueChampSpell{Name: sp.name, Desc: leagueChampPlain(sp.desc), Icon: sp.icon, Slot: slot})
			}
		}
		book.Champions = append(book.Champions, entry)
	}
	sort.Slice(book.Champions, func(i, j int) bool { return book.Champions[i].Name < book.Champions[j].Name })
	leagueDD.mu.Lock()
	leagueDD.book, leagueDD.bookAt = book, time.Now()
	leagueDD.mu.Unlock()
	cp := *book
	return &cp
}

// leagueChampionsRead is the /api/league/champions payload: every champion in
// the game, with roles, a proxied portrait and what the saved games say when
// the League client is open.
func leagueChampionsRead(ctx context.Context) leagueChampBook {
	book := leagueDDBook(ctx)
	out := *book
	rowState := readLeagueHistory()
	out.SavedGames = len(rowState)
	played := map[int]int{}
	champNames := map[int]string{}
	for _, m := range rowState {
		if m.ChampID > 0 {
			played[m.ChampID]++
			if m.Champion != "" {
				champNames[m.ChampID] = m.Champion
			}
		}
	}
	if port, password, ok := leagueLockfile(); ok {
		if champs := lolStore.champions(ctx, port, password); len(champs) > 0 {
			for i := range out.Champions {
				if c, ok := champs[out.Champions[i].ID]; ok {
					if len(c.Roles) > 0 {
						out.Champions[i].Roles = c.Roles
					}
					if out.Champions[i].Name == "" {
						out.Champions[i].Name = c.Name
					}
				}
			}
		}
	}
	if !out.OK && len(out.Champions) == 0 {
		// Offline fallback: at least the champions in the saved games.
		ids := make([]int, 0, len(played))
		for id := range played {
			ids = append(ids, id)
		}
		sort.Ints(ids)
		for _, id := range ids {
			out.Champions = append(out.Champions, leagueChampEntry{ID: id, Name: champNames[id]})
		}
		if len(out.Champions) > 0 {
			out.OK = true
			out.Source = "saved"
		}
	}
	return out
}

// leagueSpellSlots names the four champion spells the way players know them.
var leagueSpellSlots = []string{"Q", "W", "E", "R"}

// leagueChampMarkupRe strips Data Dragon's keyword tags such as
// <magicDamage> so ability text reads as plain English.
var leagueChampMarkupRe = regexp.MustCompile(`<[^>]+>`)

func leagueChampPlain(s string) string {
	s = leagueChampMarkupRe.ReplaceAllString(s, "")
	return strings.Join(strings.Fields(s), " ")
}

type leagueDDSpell struct {
	name string
	desc string
	icon string
}

type leagueDDDetail struct {
	lore    string
	passive leagueDDSpell
	spells  []leagueDDSpell
}

// leagueDDDetails fetches Data Dragon's championFull.json (one request for the
// whole roster: lore, passive and the four spells) with the same six-hour
// cache as the list. A failure just leaves abilities out.
func leagueDDDetails(ctx context.Context, ver string) map[string]leagueDDDetail {
	leagueDD.mu.Lock()
	if leagueDD.details != nil && leagueDD.detailsVer == ver && time.Since(leagueDD.detailsAt) < 6*time.Hour {
		d := leagueDD.details
		leagueDD.mu.Unlock()
		return d
	}
	leagueDD.mu.Unlock()
	body, err := leagueDDGet(ctx, "https://ddragon.leagueoflegends.com/cdn/"+ver+"/data/en_US/championFull.json")
	if err != nil {
		return nil
	}
	var raw struct {
		Data map[string]struct {
			Lore    string `json:"lore"`
			Passive struct {
				Name        string `json:"name"`
				Description string `json:"description"`
				Image       struct {
					Full string `json:"full"`
				} `json:"image"`
			} `json:"passive"`
			Spells []struct {
				Name        string `json:"name"`
				Description string `json:"description"`
				Image       struct {
					Full string `json:"full"`
				} `json:"image"`
			} `json:"spells"`
		} `json:"data"`
	}
	if json.Unmarshal(body, &raw) != nil || len(raw.Data) == 0 {
		return nil
	}
	icon := func(kind, full string) string {
		if full == "" {
			return ""
		}
		path := "/cdn/" + ver + "/img/" + kind + "/" + full
		if !leagueDDImagePathOK(path) {
			return ""
		}
		return "/api/league/champimg?p=" + strings.ReplaceAll(path, "&", "%26")
	}
	out := make(map[string]leagueDDDetail, len(raw.Data))
	for name, c := range raw.Data {
		d := leagueDDDetail{lore: c.Lore}
		d.passive = leagueDDSpell{name: c.Passive.Name, desc: c.Passive.Description, icon: icon("passive", c.Passive.Image.Full)}
		for _, sp := range c.Spells {
			d.spells = append(d.spells, leagueDDSpell{name: sp.Name, desc: sp.Description, icon: icon("spell", sp.Image.Full)})
		}
		out[name] = d
	}
	leagueDD.mu.Lock()
	if leagueDD.detailsVer != ver {
		leagueDD.img = map[string]leagueDDImage{}
	}
	leagueDD.details, leagueDD.detailsVer, leagueDD.detailsAt = out, ver, time.Now()
	leagueDD.mu.Unlock()
	return out
}

// leagueAgentsRead is the /api/league/agents payload: every champion in the
// shape Valvet's own Agents page expects, so LOLVET shows the same cards and
// the same ability sheet with League champions.
func leagueAgentsRead(ctx context.Context) []agentCard {
	book := leagueDDBook(ctx)
	out := make([]agentCard, 0, len(book.Champions))
	for _, c := range book.Champions {
		card := agentCard{
			ID: strconv.Itoa(c.ID), Name: c.Name, Icon: c.Image, Role: "Champion",
			Desc: c.Lore, Abilities: []ability{},
		}
		if len(c.Tags) > 0 {
			card.Role = c.Tags[0]
		}
		if card.Desc == "" {
			card.Desc = c.Blurb
		}
		if c.Passive != nil && c.Passive.Name != "" {
			card.Abilities = append(card.Abilities, ability{Slot: "Passive", Name: c.Passive.Name, Desc: c.Passive.Desc, Icon: c.Passive.Icon})
		}
		for _, sp := range c.Spells {
			card.Abilities = append(card.Abilities, ability{Slot: sp.Slot, Name: sp.Name, Desc: sp.Desc, Icon: sp.Icon})
		}
		out = append(out, card)
	}
	return out
}

func leagueDDImagePathOK(path string) bool {
	if !strings.HasPrefix(path, "/cdn/") || len(path) > 220 || strings.Contains(path, "..") || strings.Contains(path, "//") {
		return false
	}
	for _, r := range path {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9', r == '/', r == '.', r == '_', r == '-':
		default:
			return false
		}
	}
	rest := strings.TrimPrefix(path, "/cdn/")
	parts := strings.SplitN(rest, "/", 2)
	if len(parts) != 2 || !leagueDDVersionOK(parts[0]) {
		return false
	}
	return strings.HasPrefix(parts[1], "img/champion/") || strings.HasPrefix(parts[1], "img/spell/") || strings.HasPrefix(parts[1], "img/passive/") || strings.HasPrefix(parts[1], "img/item/")
}

// leagueDDChampArt returns the app-proxied Data Dragon URL for a champion
// square icon (kind "square") or a skin splash (kind "splash", num = skin
// number). Data Dragon is public, so Store and Collection pictures keep
// loading even when the League client is closed.
func leagueDDChampArt(ctx context.Context, alias, kind string, num int) string {
	alias = strings.TrimSpace(alias)
	if alias == "" {
		return ""
	}
	ver, err := leagueDDVersion(ctx)
	if err != nil || ver == "" {
		return ""
	}
	path := "/cdn/" + ver + "/img/champion/"
	if kind == "splash" {
		if num <= 0 {
			return ""
		}
		path += "splash/" + alias + "_" + strconv.Itoa(num) + ".jpg"
	} else {
		path += alias + ".png"
	}
	if !leagueDDImagePathOK(path) {
		return ""
	}
	return "/api/league/champimg?p=" + url.QueryEscape(path)
}

func leagueDDFetchImage(ctx context.Context, path string) ([]byte, string, bool) {
	leagueDD.imgMu.Lock()
	if img, ok := leagueDD.img[path]; ok && time.Since(img.at) < 24*time.Hour {
		leagueDD.imgMu.Unlock()
		return img.body, img.kind, true
	}
	leagueDD.imgMu.Unlock()
	body, err := leagueDDGet(ctx, "https://ddragon.leagueoflegends.com"+path)
	if err != nil || len(body) == 0 {
		return nil, "", false
	}
	kind := http.DetectContentType(body)
	if !strings.HasPrefix(kind, "image/") {
		return nil, "", false
	}
	leagueDD.imgMu.Lock()
	if len(leagueDD.img) > 400 {
		leagueDD.img = map[string]leagueDDImage{}
	}
	leagueDD.img[path] = leagueDDImage{body: body, kind: kind, at: time.Now()}
	leagueDD.imgMu.Unlock()
	return body, kind, true
}

func registerLeagueChampRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/league/champions", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
		defer cancel()
		_ = json.NewEncoder(w).Encode(leagueChampionsRead(ctx))
	})
	mux.HandleFunc("/api/league/agents", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
		defer cancel()
		_ = json.NewEncoder(w).Encode(map[string]any{"agents": leagueAgentsRead(ctx)})
	})
	mux.HandleFunc("/api/league/champimg", func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Query().Get("p")
		if path == "" {
			// Fallback for pages that only know the champion or skin id:
			// resolve it to the public Data Dragon picture by itself.
			ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
			ver, verErr := leagueDDVersion(ctx)
			cancel()
			if verErr == nil && ver != "" {
				champs := lolStore.championsSnapshot()
				if id := asInt(r.URL.Query().Get("champ")); id > 0 {
					if c, ok := champs[id]; ok && c.Alias != "" {
						path = "/cdn/" + ver + "/img/champion/" + c.Alias + ".png"
					}
				} else if sid := asInt(r.URL.Query().Get("skin")); sid >= 1000 {
					if c, ok := champs[sid/1000]; ok && c.Alias != "" && sid%1000 > 0 {
						path = "/cdn/" + ver + "/img/champion/splash/" + c.Alias + "_" + strconv.Itoa(sid%1000) + ".jpg"
					}
				}
			}
		}
		if !leagueDDImagePathOK(path) {
			http.Error(w, "bad image", http.StatusBadRequest)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
		defer cancel()
		body, kind, ok := leagueDDFetchImage(ctx, path)
		if !ok {
			http.Error(w, "no image", http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", kind)
		w.Header().Set("Cache-Control", "private, max-age=86400")
		_, _ = w.Write(body)
	})
}
