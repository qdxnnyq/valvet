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
	"net/url"
	"regexp"
	"sort"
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

// leagueFeedBucket decides which LOLVET list a League site card belongs to.
// Only real patch note articles count as patches; other Game Updates cards
// (teasers, videos, year-in-review posts) stay in the news list.
func leagueFeedBucket(a leagueArticle) string {
	cat := strings.ToLower(strings.TrimSpace(a.Cat))
	if cat == "esports" {
		return "esports"
	}
	if u, err := url.Parse(a.URL); err == nil {
		host := strings.ToLower(u.Hostname())
		if host == "lolesports.com" || strings.HasSuffix(host, ".esports.com") || host == "win.gs" {
			return "esports"
		}
	}
	title := strings.ToLower(a.Title)
	if (cat == "game updates" || cat == "patch notes") && strings.Contains(title, "patch") && strings.Contains(title, "notes") {
		return "patch"
	}
	return "news"
}

// leagueFeedItemTime is the publication time of a card; the zero time when
// the site gave no parseable date.
func leagueFeedItemTime(a leagueArticle) time.Time {
	if t, err := time.Parse(time.RFC3339, a.At); err == nil {
		return t
	}
	return time.Time{}
}

// leagueFeedMerge appends b after a, dropping cards whose URL or title was
// already taken.
func leagueFeedMerge(a, b []leagueArticle) []leagueArticle {
	out := make([]leagueArticle, 0, len(a)+len(b))
	seenURL := map[string]bool{}
	seenTitle := map[string]bool{}
	take := func(list []leagueArticle) {
		for _, it := range list {
			u := strings.ToLower(strings.TrimRight(strings.TrimSpace(it.URL), "/"))
			k := strings.ToLower(strings.TrimSpace(it.Title))
			if (u != "" && seenURL[u]) || (k != "" && seenTitle[k]) {
				continue
			}
			if u != "" {
				seenURL[u] = true
			}
			if k != "" {
				seenTitle[k] = true
			}
			out = append(out, it)
		}
	}
	take(a)
	take(b)
	return out
}

// leagueFeedSort puts the newest card first and keeps at most limit cards.
// Cards without a date keep their site order at the end.
func leagueFeedSort(list []leagueArticle, limit int) []leagueArticle {
	out := make([]leagueArticle, 0, len(list))
	seen := map[string]bool{}
	for _, it := range list {
		k := strings.ToLower(strings.TrimSpace(it.Title)) + "|" + strings.ToLower(strings.TrimRight(strings.TrimSpace(it.URL), "/"))
		if seen[k] {
			continue
		}
		seen[k] = true
		out = append(out, it)
	}
	sort.SliceStable(out, func(i, j int) bool {
		ti, tj := leagueFeedItemTime(out[i]), leagueFeedItemTime(out[j])
		if ti.IsZero() != tj.IsZero() {
			return !ti.IsZero()
		}
		return ti.After(tj)
	})
	if limit > 0 && len(out) > limit {
		out = out[:limit]
	}
	return out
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
		url  string
		kind string
	}
	jobs := []job{
		{leagueSite + "/tags/patch-notes/", "patch"},
		{leagueSite + "/", "front"},
		{leagueSite + "/esports/", "esports"},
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
			results[i] = result{items, err}
			done <- struct{}{}
		}(i, j)
	}
	for range jobs {
		<-done
	}
	fresh := leagueFeeds{Patches: []leagueArticle{}, News: []leagueArticle{}, Esports: []leagueArticle{}}
	fails := 0
	// The front page carries every category mixed together: news and dev
	// blogs, patch notes, esports stories, community posts and media. Each
	// item goes to the list it belongs to instead of being dropped; the news
	// list keeps everything that is not a patch note or an esports story.
	frontNews, frontEsports, frontPatches := []leagueArticle{}, []leagueArticle{}, []leagueArticle{}
	for i, r := range results {
		if r.err != nil {
			fails++
			continue
		}
		switch i {
		case 0:
			fresh.Patches = r.items
		case 1:
			for _, a := range r.items {
				bucket := leagueFeedBucket(a)
				a.Kind = bucket
				if bucket == "patch" {
					a.Kind = "patch"
				}
				switch bucket {
				case "esports":
					frontEsports = append(frontEsports, a)
				case "patch":
					frontPatches = append(frontPatches, a)
				default:
					frontNews = append(frontNews, a)
				}
			}
		case 2:
			fresh.Esports = r.items
		}
	}
	fresh.News = frontNews
	fresh.Esports = leagueFeedMerge(frontEsports, fresh.Esports)
	fresh.Patches = leagueFeedMerge(fresh.Patches, frontPatches)
	fresh.News = leagueFeedSort(fresh.News, 40)
	fresh.Esports = leagueFeedSort(fresh.Esports, 24)
	fresh.Patches = leagueFeedSort(fresh.Patches, 14)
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
