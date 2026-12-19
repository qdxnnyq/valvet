package main

// Champion lookup: the full League roster from Riot's own Data Dragon service,
// fetched by the Go server (never by the app window) and paired with the item
// builds built from the saved games on this PC, split by game mode.

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"
)

type leagueChampEntry struct {
	ID         int      `json:"id"`
	Key        string   `json:"key,omitempty"`
	Name       string   `json:"name"`
	Title      string   `json:"title,omitempty"`
	Blurb      string   `json:"blurb,omitempty"`
	Roles      []string `json:"roles,omitempty"`
	Tags       []string `json:"tags,omitempty"`
	Difficulty int      `json:"difficulty,omitempty"`
	Image      string   `json:"image,omitempty"` // local /api/league/champimg path
	Owned      bool     `json:"owned,omitempty"`
	FreeToPlay bool     `json:"freeToPlay,omitempty"`
	Mastery    int      `json:"mastery,omitempty"`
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
	book := &leagueChampBook{OK: true, Version: ver, Source: "ddragon", Champions: make([]leagueChampEntry, 0, len(raw.Data))}
	for _, c := range raw.Data {
		id := atoiSafe(c.Key)
		img := ""
		if id > 0 && c.Image.Full != "" && leagueDDImagePathOK("/cdn/"+ver+"/img/champion/"+c.Image.Full) {
			img = "/api/league/champimg?p=" + strings.ReplaceAll("/cdn/"+ver+"/img/champion/"+c.Image.Full, "&", "%26")
		}
		book.Champions = append(book.Champions, leagueChampEntry{
			ID: id, Key: c.Key, Name: c.Name, Title: c.Title, Blurb: c.Blurb, Roles: c.Tags, Tags: c.Tags,
			Difficulty: c.Difficulty, Image: img,
		})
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
	return len(parts) == 2 && leagueDDVersionOK(parts[0]) && strings.HasPrefix(parts[1], "img/champion/")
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
	mux.HandleFunc("/api/league/champimg", func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Query().Get("p")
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
