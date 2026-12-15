package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestLoadAPITokenIsStableAndPrivate(t *testing.T) {
	dir := t.TempDir()
	first := loadAPIToken(dir)
	if !validAPIToken(first) {
		t.Fatalf("token = %q, want 64 lowercase hex", first)
	}
	if again := loadAPIToken(dir); again != first {
		t.Fatalf("token changed between loads: %q vs %q", first, again)
	}
	info, err := os.Stat(filepath.Join(dir, apiTokenFile))
	if err != nil {
		t.Fatal(err)
	}
	// Windows does not carry POSIX permission bits; the 0600 request only
	// applies on Unix-like systems (where the token file is also tested).
	if runtime.GOOS != "windows" {
		if perm := info.Mode().Perm(); perm != 0o600 {
			t.Fatalf("token file mode = %o, want 600", perm)
		}
	}
}

func TestLocalGuardBlocksForeignHostAndMissingToken(t *testing.T) {
	guard := newLocalGuard("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef", 47823)
	ok := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	handler := guard.middleware(ok)

	cases := []struct {
		name   string
		method string
		path   string
		host   string
		header map[string]string
		want   int
	}{
		{"foreign host", "GET", "/api/state", "evil.example:47823", nil, http.StatusForbidden},
		{"missing token", "GET", "/api/state", "127.0.0.1:47823", nil, http.StatusUnauthorized},
		{"local ipv6 host", "GET", "/", "[::1]:47823", nil, http.StatusForbidden},
		{"index allowed", "GET", "/", "127.0.0.1:47823", nil, http.StatusOK},
		{"read with header", "GET", "/api/state", "127.0.0.1:47823", map[string]string{apiTokenHeader: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"}, http.StatusOK},
		{"read with cookie", "GET", "/api/state", "localhost:47823", map[string]string{"Cookie": apiTokenCookie + "=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"}, http.StatusOK},
		{"post cookie only", "POST", "/api/buy", "127.0.0.1:47823", map[string]string{"Cookie": apiTokenCookie + "=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"}, http.StatusForbidden},
		{"post header same origin", "POST", "/api/buy", "127.0.0.1:47823", map[string]string{apiTokenHeader: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef", "Origin": "http://127.0.0.1:47823"}, http.StatusOK},
		{"post header cross origin", "POST", "/api/buy", "127.0.0.1:47823", map[string]string{apiTokenHeader: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef", "Origin": "https://evil.example"}, http.StatusForbidden},
		{"post header cross site", "POST", "/api/buy", "127.0.0.1:47823", map[string]string{apiTokenHeader: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef", "Sec-Fetch-Site": "cross-site"}, http.StatusForbidden},
		{"broadcast without token", "GET", "/broadcast", "127.0.0.1:47823", nil, http.StatusForbidden},
		{"broadcast with token", "GET", "/broadcast?t=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef", "127.0.0.1:47823", nil, http.StatusOK},
		{"wrong token", "GET", "/api/state", "127.0.0.1:47823", map[string]string{apiTokenHeader: strings.Repeat("0", 64)}, http.StatusUnauthorized},
	}
	for _, tc := range cases {
		req := httptest.NewRequest(tc.method, "http://"+tc.host+tc.path, nil)
		req.Host = tc.host
		for key, value := range tc.header {
			req.Header.Set(key, value)
		}
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != tc.want {
			t.Errorf("%s: status = %d, want %d", tc.name, rec.Code, tc.want)
		}
		if rec.Header().Get("X-Content-Type-Options") != "nosniff" {
			t.Errorf("%s: missing nosniff header", tc.name)
		}
	}
}

func TestLocalGuardSetsStrictSecurityHeaders(t *testing.T) {
	guard := newLocalGuard(strings.Repeat("a", 64), 47823)
	handler := guard.middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
	req := httptest.NewRequest("GET", "http://127.0.0.1:47823/", nil)
	req.Host = "127.0.0.1:47823"
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if got := rec.Header().Get("Content-Security-Policy"); got != appCSP {
		t.Errorf("CSP = %q", got)
	}
	if rec.Header().Get("X-Frame-Options") != "DENY" || rec.Header().Get("Referrer-Policy") != "no-referrer" {
		t.Errorf("missing security headers: %v", rec.Header())
	}
	cookie := rec.Result().Cookies()
	if len(cookie) != 1 || cookie[0].Name != apiTokenCookie || !cookie[0].HttpOnly || cookie[0].SameSite != http.SameSiteStrictMode {
		t.Errorf("cookie = %+v", cookie)
	}
}

func TestRotateAPITokenReplacesFileAndGuard(t *testing.T) {
	dir := t.TempDir()
	first := loadAPIToken(dir)
	next, err := rotateAPIToken(dir)
	if err != nil {
		t.Fatal(err)
	}
	if !validAPIToken(next) || next == first {
		t.Fatalf("rotated token = %q, first = %q", next, first)
	}
	if onDisk := loadAPIToken(dir); onDisk != next {
		t.Fatalf("token file = %q, want %q", onDisk, next)
	}
	if runtime.GOOS != "windows" {
		info, err := os.Stat(filepath.Join(dir, apiTokenFile))
		if err != nil {
			t.Fatal(err)
		}
		if perm := info.Mode().Perm(); perm != 0o600 {
			t.Fatalf("token file mode = %o, want 600", perm)
		}
	}
	guard := newLocalGuard(first, 47823)
	handler := guard.middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte("ok"))
	}))
	call := func(token string) int {
		req := httptest.NewRequest("GET", "http://127.0.0.1:47823/api/state", nil)
		req.Host = "127.0.0.1:47823"
		req.Header.Set(apiTokenHeader, token)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec.Code
	}
	if code := call(next); code != http.StatusUnauthorized {
		t.Fatalf("new token before switch = %d, want 401", code)
	}
	guard.setToken(next)
	if code := call(first); code != http.StatusUnauthorized {
		t.Fatalf("old token after rotation = %d, want 401", code)
	}
	if code := call(next); code != http.StatusOK {
		t.Fatalf("new token after rotation = %d, want 200", code)
	}
}

func TestTokenRouteRotatesLiveGuard(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	t.Setenv("APPDATA", dir)
	first := loadAPIToken(valvetBase())
	oldBox := currentAPIToken()
	setCurrentAPIToken(first)
	defer setCurrentAPIToken(oldBox)
	guard := newLocalGuard(first, 47823)
	setActiveGuard(guard)
	defer setActiveGuard(nil)
	mux := http.NewServeMux()
	registerSecurityRoutes(mux)
	handler := guard.middleware(mux)

	req := httptest.NewRequest("POST", "http://127.0.0.1:47823/api/token", nil)
	req.Host = "127.0.0.1:47823"
	req.Header.Set("Origin", "http://127.0.0.1:47823")
	req.Header.Set(apiTokenHeader, first)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("rotate status = %d, body %s", rec.Code, rec.Body.String())
	}
	next := loadAPIToken(valvetBase())
	if next == first || currentAPIToken() != next || guard.getToken() != next {
		t.Fatalf("token not rotated: file=%q box=%q guard=%q first=%q", next, currentAPIToken(), guard.getToken(), first)
	}
	cookies := rec.Result().Cookies()
	if len(cookies) != 1 || cookies[0].Name != apiTokenCookie || cookies[0].Value != next {
		t.Fatalf("rotated cookie = %+v", cookies)
	}
}
