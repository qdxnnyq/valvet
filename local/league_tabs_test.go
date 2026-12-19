package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestLeagueHTMLText(t *testing.T) {
	raw := `<h1>Patch 26.24</h1><p>Hello <b>Summoners</b>&nbsp;!</p><ul><li>Ahri buffed</li><li>Yasuo nerfed</li></ul><p>See you next year.</p>`
	got := leagueHTMLText(raw)
	for _, want := range []string{"§ Patch 26.24", "Hello Summoners !", "• Ahri buffed", "• Yasuo nerfed", "See you next year."} {
		if !strings.Contains(got, want) {
			t.Fatalf("body missing %q:\n%s", want, got)
		}
	}
	if strings.Contains(got, "<") {
		t.Fatalf("tags left in body: %s", got)
	}
}

func TestLeagueAllowedArticleURL(t *testing.T) {
	ok := []string{
		"https://www.leagueoflegends.com/en-us/news/game-updates/x/",
		"https://leagueoflegends.com/en-us/news/x",
	}
	for _, u := range ok {
		if !leagueAllowedArticleURL(u) {
			t.Errorf("expected allowed: %s", u)
		}
	}
	bad := []string{
		"http://www.leagueoflegends.com/x",
		"https://evilleagueoflegends.com/x",
		"https://leagueoflegends.com.evil.test/x",
		"https://user@www.leagueoflegends.com/x",
		"file:///etc/passwd",
		"",
	}
	for _, u := range bad {
		if leagueAllowedArticleURL(u) {
			t.Errorf("expected rejected: %s", u)
		}
	}
}

func TestLeagueTabFeedsShape(t *testing.T) {
	leagueFeedMu.Lock()
	oldCache, oldWhen := leagueFeedCache, leagueFeedWhen
	leagueFeedCache = &leagueFeeds{
		News:    []leagueArticle{{Title: "News one", Blurb: "Blurb", Date: "Dec 8, 2026", URL: "https://www.leagueoflegends.com/en-us/news/x", Image: "https://cmsassets.rgpub.io/a.jpg", Kind: "news"}},
		Patches: []leagueArticle{{Title: "Patch 26.24 Notes", Blurb: "Last patch", Date: "Dec 8, 2026", URL: "https://www.leagueoflegends.com/en-us/news/game-updates/p", Kind: "patch"}},
		Esports: []leagueArticle{{Title: "Worlds", Blurb: "Final", Date: "Nov 9, 2026", URL: "https://www.leagueoflegends.com/en-us/esports/x", Image: "https://cmsassets.rgpub.io/b.jpg", Kind: "esports"}},
	}
	leagueFeedWhen = time.Now()
	leagueFeedMu.Unlock()
	defer func() {
		leagueFeedMu.Lock()
		leagueFeedCache, leagueFeedWhen = oldCache, oldWhen
		leagueFeedMu.Unlock()
	}()

	mux := http.NewServeMux()
	registerLeagueTabRoutes(mux)

	get := func(path string, out any) {
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
		if rec.Code != http.StatusOK {
			t.Fatalf("%s: status %d", path, rec.Code)
		}
		if err := json.Unmarshal(rec.Body.Bytes(), out); err != nil {
			t.Fatalf("%s: %v", path, err)
		}
	}

	var news struct {
		Notes []leagueTabNote `json:"notes"`
	}
	get("/api/league/news", &news)
	if len(news.Notes) != 1 || news.Notes[0].Title != "News one" || news.Notes[0].Kind != "News" {
		t.Fatalf("news shape: %+v", news.Notes)
	}
	// Pictures must go through the local art proxy, never straight to the CDN.
	if !strings.HasPrefix(news.Notes[0].Image, "/api/art?u=") {
		t.Fatalf("news image not proxied: %q", news.Notes[0].Image)
	}
	if news.Notes[0].URL != "https://www.leagueoflegends.com/en-us/news/x" {
		t.Fatalf("news url: %q", news.Notes[0].URL)
	}

	var patches struct {
		Notes []leagueTabNote `json:"notes"`
	}
	get("/api/league/patches", &patches)
	if len(patches.Notes) != 1 || patches.Notes[0].Path == "" || patches.Notes[0].ID != patches.Notes[0].URL {
		t.Fatalf("patches shape: %+v", patches.Notes)
	}

	var esports struct {
		Events []leagueTabEvent `json:"events"`
		Offers []any            `json:"offers"`
	}
	get("/api/league/esports", &esports)
	if len(esports.Events) != 1 || esports.Events[0].Name != "Worlds" || !strings.HasPrefix(esports.Events[0].Image, "/api/art?u=") {
		t.Fatalf("esports shape: %+v", esports.Events)
	}
}

type leagueTabsTrip func(*http.Request) (*http.Response, error)

func (f leagueTabsTrip) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestLeagueArticleRead(t *testing.T) {
	old := leagueFeedHTTP
	page := `{"props":{"pageProps":{"page":{"blades":[{"type":"articleMasthead","title":"Patch 26.24 Notes"},{"type":"patchNotesRichText","richText":{"type":"html","body":"<h2>Champions</h2><p>Ahri <em>changed</em></p><ul><li>Q damage up</li></ul>"}}]}}}}`
	leagueFeedHTTP = &http.Client{Timeout: 5 * time.Second, Transport: leagueTabsTrip(func(r *http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`<html><script id="__NEXT_DATA__" type="application/json">` + page + `</script></html>`)), Header: http.Header{}}, nil
	})}
	defer func() { leagueFeedHTTP = old }()
	leagueBodyMu.Lock()
	leagueBodyCache = map[string]leagueBodyEntry{}
	leagueBodyMu.Unlock()

	u := "https://www.leagueoflegends.com/en-us/news/game-updates/test-patch/"
	got := leagueArticleRead(t.Context(), u)
	if got.Title != "Patch 26.24 Notes" {
		t.Fatalf("title: %q", got.Title)
	}
	for _, want := range []string{"§ Champions", "• Q damage up", "Ahri changed"} {
		if !strings.Contains(got.Body, want) {
			t.Fatalf("body missing %q:\n%s", want, got.Body)
		}
	}
	// The handler refuses other hosts.
	mux := http.NewServeMux()
	registerLeagueTabRoutes(mux)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/league/patch?id="+urlQuery("https://evil.test/x"), nil))
	if !strings.Contains(rec.Body.String(), "could not be read") {
		t.Fatalf("expected refusal for foreign host, got %s", rec.Body.String())
	}
}

func urlQuery(s string) string {
	return strings.ReplaceAll(strings.ReplaceAll(s, ":", "%3A"), "/", "%2F")
}
