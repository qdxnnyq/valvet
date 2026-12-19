package main

// League news, patch notes and esports headlines from Riot's public League
// site (leagueoflegends.com). The pages carry their data in a __NEXT_DATA__
// block, which nextJSON/pageBlades (news.go) already know how to open. Results
// are cached in memory for six hours; nothing is written to disk.

import (
	"context"
	"encoding/json"
	"html"
	"io"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

type leagueArticle struct {
	Title string `json:"title"`
	Blurb string `json:"blurb,omitempty"`
	Date  string `json:"date,omitempty"`
	At    string `json:"at,omitempty"`
	Image string `json:"image,omitempty"`
	Cat   string `json:"category,omitempty"`
	URL   string `json:"url"`
	Kind  string `json:"kind"`
}

type leagueFeeds struct {
	Patches []leagueArticle `json:"patches"`
	News    []leagueArticle `json:"news"`
	Esports []leagueArticle `json:"esports"`
	At      string          `json:"at,omitempty"`
	Error   string          `json:"error,omitempty"`
}

var (
	leagueFeedMu    sync.Mutex
	leagueFeedCache *leagueFeeds
	leagueFeedWhen  time.Time
	leagueTagRE     = regexp.MustCompile(`<[^>]+>`)
	leagueSite      = "https://www.leagueoflegends.com/en-us/news"
)

var leagueFeedHTTP = &http.Client{Timeout: 14 * time.Second}

func leaguePlain(s string) string {
	s = leagueTagRE.ReplaceAllString(s, " ")
	s = html.UnescapeString(s)
	s = strings.Join(strings.Fields(s), " ")
	if len(s) > 220 {
		r := []rune(s)
		if len(r) > 220 {
			s = string(r[:219]) + "…"
		}
	}
	return s
}

func leagueArticleDate(raw string) (string, string) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", ""
	}
	if t, err := time.Parse(time.RFC3339, raw); err == nil {
		return t.Format("Jan 2, 2006"), t.Format(time.RFC3339)
	}
	return raw, ""
}

// leagueFeedItems parses the article card grid of a League news page.
func leagueFeedItems(data map[string]any, kind string) []leagueArticle {
	out := []leagueArticle{}
	seen := map[string]bool{}
	take := func(items []any) {
		for _, raw := range items {
			it := asMap(raw)
			if it == nil {
				continue
			}
			title := leaguePlain(str(it["title"]))
			if title == "" {
				continue
			}
			art := leagueArticle{Title: title, Kind: kind}
			if d := asMap(it["description"]); d != nil {
				art.Blurb = leaguePlain(str(d["body"]))
			}
			if c := asMap(it["category"]); c != nil {
				art.Cat = leaguePlain(str(c["title"]))
			}
			if m := asMap(it["media"]); m != nil {
				art.Image = str(m["url"])
				if dim := asMap(m["dimensions"]); dim != nil && art.Image != "" {
					art.Image += "?w=640&h=360&fit=crop&auto=format"
				}
			}
			art.Date, art.At = leagueArticleDate(str(it["publishedAt"]))
			act := asMap(it["action"])
			payload := asMap(act["payload"])
			raw := strings.TrimSpace(str(payload["url"]))
			if raw == "" {
				raw = strings.TrimSpace(str(act["url"]))
			}
			if strings.HasPrefix(raw, "/") {
				raw = "https://www.leagueoflegends.com" + raw
			}
			if !strings.HasPrefix(raw, "https://") && !strings.HasPrefix(raw, "http://") {
				continue
			}
			art.URL = raw
			key := strings.ToLower(title)
			if seen[key] {
				continue
			}
			seen[key] = true
			out = append(out, art)
		}
	}
	for _, blade := range pageBlades(data) {
		b := asMap(blade)
		if b == nil || str(b["type"]) != "articleCardGrid" {
			continue
		}
		items := asList(b["items"])
		take(items)
		// The grid may be paged; some pages carry a second list of cards.
		for _, extra := range []string{"moreItems", "pagedItems"} {
			if more := asList(b[extra]); len(more) > 0 {
				take(more)
			}
		}
	}
	return out
}

func leagueFeedFetch(ctx context.Context, url, kind string) ([]leagueArticle, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Valvet")
	req.Header.Set("Accept", "text/html")
	res, err := leagueFeedHTTP.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode >= 400 {
		return nil, statusErr(res.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, 12<<20))
	if err != nil {
		return nil, err
	}
	data := nextJSON(body)
	if data == nil {
		return nil, statusErr(502)
	}
	return leagueFeedItems(data, kind), nil
}

// leagueFeedsRead returns cached League news, patch notes and esports items.
// A refresh is attempted every six hours; a failed refresh keeps old items
// and adds an error line when there is nothing to show.
func leagueFeedsRead(ctx context.Context, force bool) leagueFeeds {
	leagueFeedMu.Lock()
	if !force && leagueFeedCache != nil && time.Since(leagueFeedWhen) < 6*time.Hour {
		cached := *leagueFeedCache
		leagueFeedMu.Unlock()
		return cached
	}
	leagueFeedMu.Unlock()

	type job struct {
		url   string
		kind  string
		limit int
	}
	jobs := []job{
		{leagueSite + "/tags/patch-notes/", "patch", 12},
		{leagueSite + "/", "news", 14},
		{leagueSite + "/esports/", "esports", 14},
	}
	type result struct {
		items []leagueArticle
		err   error
	}
	results := make([]result, len(jobs))
	done := make(chan struct{}, len(jobs))
	for i, j := range jobs {
		go func(i int, j job) {
			items, err := leagueFeedFetch(ctx, j.url, j.kind)
			if len(items) > j.limit {
				items = items[:j.limit]
			}
			results[i] = result{items, err}
			done <- struct{}{}
		}(i, j)
	}
	for range jobs {
		<-done
	}
	fresh := leagueFeeds{Patches: []leagueArticle{}, News: []leagueArticle{}, Esports: []leagueArticle{}}
	fails := 0
	for i, r := range results {
		if r.err != nil {
			fails++
			continue
		}
		switch i {
		case 0:
			fresh.Patches = r.items
		case 1:
			// The front page mixes everything; drop esports and patch notes
			// here so the News tab is general news, not repeats.
			for _, a := range r.items {
				cat := strings.ToLower(a.Cat)
				if cat == "esports" || strings.HasPrefix(cat, "patch") || cat == "game updates" {
					continue
				}
				fresh.News = append(fresh.News, a)
			}
		case 2:
			fresh.Esports = r.items
		}
	}
	leagueFeedMu.Lock()
	defer leagueFeedMu.Unlock()
	if leagueFeedCache != nil {
		if len(fresh.Patches) == 0 {
			fresh.Patches = leagueFeedCache.Patches
		}
		if len(fresh.News) == 0 {
			fresh.News = leagueFeedCache.News
		}
		if len(fresh.Esports) == 0 {
			fresh.Esports = leagueFeedCache.Esports
		}
	}
	if fresh.Patches == nil {
		fresh.Patches = []leagueArticle{}
	}
	if fresh.News == nil {
		fresh.News = []leagueArticle{}
	}
	if fresh.Esports == nil {
		fresh.Esports = []leagueArticle{}
	}
	if fails == len(jobs) && len(fresh.Patches)+len(fresh.News)+len(fresh.Esports) == 0 {
		fresh.Error = "Could not reach leagueoflegends.com. Check your connection and try again."
		return fresh
	}
	fresh.At = time.Now().UTC().Format(time.RFC3339)
	leagueFeedCache = &fresh
	leagueFeedWhen = time.Now()
	return fresh
}

func registerLeagueFeedRoute(mux *http.ServeMux) {
	mux.HandleFunc("/api/league/feeds", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		force := r.URL.Query().Get("refresh") == "1"
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(leagueFeedsRead(ctx, force))
	})
}
