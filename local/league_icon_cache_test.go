package main

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"testing"
)

func TestLeagueIconCacheRoundTrip(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))
	const p = "/lol-game-data/assets/v1/profile-icons/29.jpg"
	if _, _, ok := readLeagueIcon(p); ok {
		t.Fatal("empty cache served an icon")
	}
	want := []byte{0xff, 0xd8, 0xff, 0xe0, 1, 2, 3}
	saveLeagueIcon(p, want)
	mime, got, ok := readLeagueIcon(p)
	if !ok || mime != "image/jpeg" || !bytes.Equal(got, want) {
		t.Fatalf("readLeagueIcon = %q %v %v, want image/jpeg with the saved bytes", mime, got, ok)
	}
	if _, err := os.Stat(leagueSidePath("-icon-29.jpg")); err != nil {
		t.Fatalf("icon file not written next to the saved history: %v", err)
	}
	// Only plain files in the profile-icons folder are cached.
	for _, bad := range []string{
		"/lol-game-data/assets/v1/champion-icons/1.png",
		"/lol-game-data/assets/v1/profile-icons/../x.jpg",
		"/lol-game-data/assets/v1/profile-icons/a/b.jpg",
		"/lol-game-data/assets/v1/profile-icons/",
	} {
		saveLeagueIcon(bad, want)
		if _, _, ok := readLeagueIcon(bad); ok {
			t.Fatalf("unexpected cache hit for %q", bad)
		}
	}
	// An oversized body is ignored.
	saveLeagueIcon("/lol-game-data/assets/v1/profile-icons/big.jpg", bytes.Repeat([]byte{1}, leagueIconMaxBytes+1))
	if _, _, ok := readLeagueIcon("/lol-game-data/assets/v1/profile-icons/big.jpg"); ok {
		t.Fatal("oversized icon was cached")
	}
}

func TestLeagueAssetServesSavedIconWhenClientClosed(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))
	t.Setenv("VALVET_LEAGUE_LOCKFILE", filepath.Join(dir, "no-lockfile"))
	const p = "/lol-game-data/assets/v1/profile-icons/29.jpg"
	want := []byte{0xff, 0xd8, 0xff, 0xe0, 9, 8, 7}
	saveLeagueIcon(p, want)
	mux := http.NewServeMux()
	registerLeagueExtraRoutes(mux)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/league/asset?p="+url.QueryEscape(p), nil))
	if rec.Code != http.StatusOK || !bytes.Equal(rec.Body.Bytes(), want) || rec.Header().Get("Content-Type") != "image/jpeg" {
		t.Fatalf("saved icon: status %d type %q body %v", rec.Code, rec.Header().Get("Content-Type"), rec.Body.Bytes())
	}
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/league/asset?p="+url.QueryEscape("/lol-game-data/assets/v1/profile-icons/99.jpg"), nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("uncached icon status = %d, want 404", rec.Code)
	}
}
