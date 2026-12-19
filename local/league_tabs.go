package main

// Valvet-shaped League feeds for LOLVET. Valvet's own News, Patches and
// Esports pages take JSON in one shape; these endpoints translate Riot's
// League news (leagueoflegends.com, already fetched by league_news.go) into
// that shape so the same pages and painters can be reused unchanged.

import (
	"context"
	"encoding/json"
	"html"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
)

type leagueTabNote struct {
	ID     string `json:"id,omitempty"`
	Path   string `json:"path,omitempty"`
	URL    string `json:"url,omitempty"`
	Kind   string `json:"kind,omitempty"`
	Title  string `json:"title"`
	Date   string `json:"date,omitempty"`
	Blurb  string `json:"blurb,omitempty"`
	Image  string `json:"image,omitempty"`
	Body   string `json:"body,omitempty"`
	Bundle bool   `json:"bundle,omitempty"`
}

type leagueTabEvent struct {
	Name   string `json:"name"`
	Status string `json:"status"`
	Dates  string `json:"dates,omitempty"`
	Image  string `json:"image,omitempty"`
	URL    string `json:"url,omitempty"`
}

var (
	leagueBodyMu    sync.Mutex
	leagueBodyCache = map[string]leagueBodyEntry{}
	leagueHeadRe    = regexp.MustCompile(`(?i)</?(h[1-4])[^>]*>`)
	leagueItemRe    = regexp.MustCompile(`(?i)</?li[^>]*>`)
	leagueBlockRe   = regexp.MustCompile(`(?i)</?(p|div|tr|table|ul|ol|section|blockquote)[^>]*>|<br\s*/?>`)
	leagueAnyTagRe  = regexp.MustCompile(`<[^>]+>`)
	leagueBlankRun  = regexp.MustCompile(`\n{3,}`)
)

type leagueBodyEntry struct {
	Body  string
	Title string
	At    time.Time
}

// leagueTabImage passes a remote picture through the app's own image proxy so
// the window never contacts leagueoflegends.com or its CDN directly.
func leagueTabImage(raw string) string {
	return artPath(raw)
}

func leagueNoteFromArticle(a leagueArticle, kind string) leagueTabNote {
	note := leagueTabNote{
		Title: a.Title, Date: a.Date, Blurb: a.Blurb, URL: a.URL,
		Kind: kind, Image: leagueTabImage(a.Image),
	}
	if a.URL != "" {
		note.ID = a.URL
		note.Path = a.URL
	}
	return note
}

// leagueAllowedArticleURL keeps the patch reader to Riot's own news site.
func leagueAllowedArticleURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil {
		return false
	}
	host := strings.ToLower(u.Hostname())
	return host == "leagueoflegends.com" || strings.HasSuffix(host, ".leagueoflegends.com")
}

// leagueHTMLText turns a patch note's HTML into the plain lines Valvet's
// reader expects: "§" before a heading, "•" before a list item.
func leagueHTMLText(raw string) string {
	s := raw
	s = strings.ReplaceAll(s, "\r", "")
	s = leagueHeadRe.ReplaceAllStringFunc(s, func(m string) string {
		if strings.HasPrefix(m, "</") {
			return "\n"
		}
		return "\n§ "
	})
	s = leagueItemRe.ReplaceAllStringFunc(s, func(m string) string {
		if strings.HasPrefix(m, "</") {
			return "\n"
		}
		return "\n• "
	})
	s = leagueBlockRe.ReplaceAllString(s, "\n")
	s = leagueAnyTagRe.ReplaceAllString(s, "")
	s = html.UnescapeString(s)
	s = strings.ReplaceAll(s, "\u00a0", " ")
	lines := strings.Split(s, "\n")
	out := make([]string, 0, len(lines))
	for _, line := range lines {
		line = strings.Join(strings.Fields(line), " ")
		if line == "" {
			continue
		}
		out = append(out, line)
	}
	// Drop bullets and headings that ended up with no text after them.
	cleaned := make([]string, 0, len(out))
	for i, line := range out {
		if (line == "•" || line == "§") && i+1 >= len(out) {
			continue
		}
		cleaned = append(cleaned, line)
	}
	return leagueBlankRun.ReplaceAllString(strings.Join(cleaned, "\n"), "\n\n")
}

// leagueBladeText walks the __NEXT_DATA__ tree for the article's rich text.
func leagueBladeText(v any, out *[]string) {
	switch node := v.(type) {
	case map[string]any:
		if t := str(node["type"]); strings.Contains(strings.ToLower(t), "richtext") || strings.Contains(strings.ToLower(t), "articlebody") {
			if raw := str(node["body"]); raw != "" {
				*out = append(*out, raw)
				return
			}
			if rt := asMap(node["richText"]); rt != nil {
				if raw := str(rt["body"]); raw != "" {
					*out = append(*out, raw)
					return
				}
			}
		}
		for _, child := range node {
			leagueBladeText(child, out)
		}
	case []any:
		for _, child := range node {
			leagueBladeText(child, out)
		}
	}
}

// leagueArticleRead fetches a League news article and returns its title and
// plain-text body, cached for six hours. Failures are not cached.
func leagueArticleRead(ctx context.Context, raw string) leagueBodyEntry {
	if !leagueAllowedArticleURL(raw) {
		return leagueBodyEntry{}
	}
	leagueBodyMu.Lock()
	if hit, ok := leagueBodyCache[raw]; ok && time.Since(hit.At) < 6*time.Hour {
		leagueBodyMu.Unlock()
		return hit
	}
	leagueBodyMu.Unlock()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, raw, nil)
	if err != nil {
		return leagueBodyEntry{}
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Valvet")
	req.Header.Set("Accept", "text/html")
	res, err := leagueFeedHTTP.Do(req)
	if err != nil {
		return leagueBodyEntry{}
	}
	defer res.Body.Close()
	if res.StatusCode >= 400 {
		return leagueBodyEntry{}
	}
	page, err := io.ReadAll(io.LimitReader(res.Body, 12<<20))
	if err != nil {
		return leagueBodyEntry{}
	}
	data := nextJSON(page)
	if data == nil {
		return leagueBodyEntry{}
	}
	entry := leagueBodyEntry{At: time.Now()}
	var parts []string
	leagueBladeText(asMap(data["props"]), &parts)
	if len(parts) == 0 {
		return leagueBodyEntry{}
	}
	entry.Body = leagueHTMLText(strings.Join(parts, "\n"))
	if entry.Body == "" {
		return leagueBodyEntry{}
	}
	// Prefer the page's own title when we can find it.
	var walk func(v any) string
	walk = func(v any) string {
		switch node := v.(type) {
		case map[string]any:
			if t := leaguePlain(str(node["title"])); t != "" && strings.Contains(strings.ToLower(str(node["type"])), "masthead") {
				return t
			}
			for _, child := range node {
				if t := walk(child); t != "" {
					return t
				}
			}
		case []any:
			for _, child := range node {
				if t := walk(child); t != "" {
					return t
				}
			}
		}
		return ""
	}
	entry.Title = walk(asMap(data["props"]))
	leagueBodyMu.Lock()
	if len(leagueBodyCache) > 40 {
		leagueBodyCache = map[string]leagueBodyEntry{}
	}
	leagueBodyCache[raw] = entry
	leagueBodyMu.Unlock()
	return entry
}

func registerLeagueTabRoutes(mux *http.ServeMux) {
	writeJSON := func(w http.ResponseWriter, v any) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(v)
	}
	mux.HandleFunc("/api/league/news", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		force := r.URL.Query().Get("refresh") == "1"
		feeds := leagueFeedsRead(ctx, force)
		notes := []leagueTabNote{}
		for _, a := range feeds.News {
			notes = append(notes, leagueNoteFromArticle(a, "News"))
		}
		writeJSON(w, map[string]any{"notes": notes, "error": feeds.Error})
	})
	mux.HandleFunc("/api/league/patches", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		force := r.URL.Query().Get("refresh") == "1"
		feeds := leagueFeedsRead(ctx, force)
		notes := []leagueTabNote{}
		for _, a := range feeds.Patches {
			n := leagueNoteFromArticle(a, "Patch")
			// The patch reader shows the blurb under the title; the full
			// text loads when a patch is opened.
			notes = append(notes, n)
		}
		writeJSON(w, map[string]any{"notes": notes, "error": feeds.Error})
	})
	mux.HandleFunc("/api/league/patch", func(w http.ResponseWriter, r *http.Request) {
		target := strings.TrimSpace(r.URL.Query().Get("id"))
		if target == "" {
			target = strings.TrimSpace(r.URL.Query().Get("path"))
		}
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		entry := leagueArticleRead(ctx, target)
		if entry.Body == "" {
			writeJSON(w, map[string]any{"title": "", "body": "", "error": "This patch note could not be read from leagueoflegends.com just now. Open it on the site to read it."})
			return
		}
		writeJSON(w, map[string]any{"title": entry.Title, "body": entry.Body})
	})
	mux.HandleFunc("/api/league/esports", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		force := r.URL.Query().Get("refresh") == "1"
		feeds := leagueFeedsRead(ctx, force)
		events := []leagueTabEvent{}
		for _, a := range feeds.Esports {
			events = append(events, leagueTabEvent{
				Name: a.Title, Status: "Upcoming", Dates: a.Date,
				Image: leagueTabImage(a.Image), URL: a.URL,
			})
		}
		writeJSON(w, map[string]any{"events": events, "offers": []any{}, "catalog": []any{}, "error": feeds.Error})
	})
}
