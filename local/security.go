package main

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
)

const (
	apiTokenHeader = "X-Valvet-Token"
	apiTokenCookie = "valvet_token"
	apiTokenFile   = "api.token"
)

// appCSP locks the main window to embedded assets. Inline styles are allowed
// because the UI sets style attributes, but scripts are external only.
const appCSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
	"img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; " +
	"connect-src 'self' https://raw.githubusercontent.com https://api.github.com https://valorant-api.com https://media.valorant-api.com https://qdxnnyq.github.io https://ntfy.adminforge.de https://ntfy.mzte.de https://ntfy.hostux.net https://ntfy.envs.net; " +
	"font-src 'self' data:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

// broadcastCSP allows the small inline overlay script and style. It can only
// read state, and only when opened with the current token.
const broadcastCSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
	"connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

// apiTokenBox holds the token currently in use so a rotation can update both
// the HTTP guard and the token embedded into the next page load.
var apiTokenBox struct {
	mu    sync.RWMutex
	value string
}

func currentAPIToken() string {
	apiTokenBox.mu.RLock()
	defer apiTokenBox.mu.RUnlock()
	return apiTokenBox.value
}

func setCurrentAPIToken(token string) {
	apiTokenBox.mu.Lock()
	apiTokenBox.value = token
	apiTokenBox.mu.Unlock()
}

func liveAPIToken(fallback string) string {
	if token := currentAPIToken(); token != "" {
		return token
	}
	return fallback
}

var activeGuard atomic.Pointer[localGuard]

func setActiveGuard(g *localGuard) {
	activeGuard.Store(g)
}

func newAPIToken() (string, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf), nil
}

// writeAPITokenFile replaces the token file atomically so a crash or a
// concurrent reader never sees a half-written secret.
func writeAPITokenFile(dir, token string) error {
	if dir == "" {
		return nil
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	path := filepath.Join(dir, apiTokenFile)
	tmp := path + ".tmp"
	_ = os.Remove(tmp)
	if err := os.WriteFile(tmp, []byte(token), 0o600); err != nil {
		return err
	}
	if err := os.Rename(tmp, path); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return nil
}

// loadAPIToken returns a persistent random token for this install. It lives
// beside the app data so an OBS overlay URL keeps working across restarts.
func loadAPIToken(dir string) string {
	path := filepath.Join(dir, apiTokenFile)
	if data, err := os.ReadFile(path); err == nil {
		token := strings.TrimSpace(string(data))
		if validAPIToken(token) {
			return token
		}
	}
	token, err := newAPIToken()
	if err != nil {
		return ""
	}
	_ = writeAPITokenFile(dir, token)
	return token
}

// rotateAPIToken generates a fresh secret and writes it to api.token. The
// caller is responsible for switching the running guard to the new value.
func rotateAPIToken(dir string) (string, error) {
	if dir == "" {
		return "", fmt.Errorf("no app data folder")
	}
	token, err := newAPIToken()
	if err != nil {
		return "", err
	}
	if err := writeAPITokenFile(dir, token); err != nil {
		return "", err
	}
	return token, nil
}

func validAPIToken(value string) bool {
	return len(value) == 64 && validSHA256(value) && normalizeSHA256(value) == value
}

type localGuard struct {
	mu    sync.RWMutex
	token string
	hosts map[string]bool
}

func newLocalGuard(token string, port int) *localGuard {
	hosts := map[string]bool{}
	if port > 0 {
		hosts[fmt.Sprintf("127.0.0.1:%d", port)] = true
		hosts[fmt.Sprintf("localhost:%d", port)] = true
	}
	return &localGuard{token: token, hosts: hosts}
}

func isMutatingMethod(method string) bool {
	switch method {
	case http.MethodGet, http.MethodHead, http.MethodOptions:
		return false
	default:
		return true
	}
}

func (g *localGuard) getToken() string {
	g.mu.RLock()
	defer g.mu.RUnlock()
	return g.token
}

func (g *localGuard) setToken(token string) {
	g.mu.Lock()
	g.token = token
	g.mu.Unlock()
}

func (g *localGuard) tokenMatches(value string) bool {
	token := g.getToken()
	if token == "" || value == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(value), []byte(token)) == 1
}

func (g *localGuard) hostAllowed(host string) bool {
	if len(g.hosts) == 0 {
		return true
	}
	return g.hosts[strings.ToLower(host)]
}

// authorized accepts the token from the header (fetch wrapper) or the
// HttpOnly same-site cookie (img/media tags and the broadcast overlay).
func (g *localGuard) authorized(r *http.Request) bool {
	if g.tokenMatches(r.Header.Get(apiTokenHeader)) {
		return true
	}
	cookie, err := r.Cookie(apiTokenCookie)
	return err == nil && g.tokenMatches(cookie.Value)
}

// sameOrigin rejects browser requests started by other pages. Requests with
// no Origin header (same-origin GETs, local tools) still need the token.
func (g *localGuard) sameOrigin(r *http.Request) bool {
	if len(g.hosts) == 0 {
		return true
	}
	if site := r.Header.Get("Sec-Fetch-Site"); site != "" && site != "same-origin" && site != "none" {
		return false
	}
	origin := r.Header.Get("Origin")
	if origin == "" {
		return true
	}
	for host := range g.hosts {
		if origin == "http://"+host {
			return true
		}
	}
	return false
}

func (g *localGuard) middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		if r.URL.Path == "/broadcast" {
			h.Set("Content-Security-Policy", broadcastCSP)
		} else {
			h.Set("Content-Security-Policy", appCSP)
		}
		if !g.hostAllowed(r.Host) {
			http.Error(w, "bad host", http.StatusForbidden)
			return
		}
		if r.URL.Path == "/broadcast" {
			token := r.URL.Query().Get("t")
			if !g.tokenMatches(token) {
				http.Error(w, "Open the broadcast overlay from Valvet Settings.", http.StatusForbidden)
				return
			}
			g.setCookie(w)
			next.ServeHTTP(w, r)
			return
		}
		if r.URL.Path == "/" && r.Method == http.MethodGet {
			g.setCookie(w)
		}
		if strings.HasPrefix(r.URL.Path, "/api/") {
			if !g.authorized(r) {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusUnauthorized)
				_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "unauthorized"})
				return
			}
			if isMutatingMethod(r.Method) && (!g.sameOrigin(r) || !g.tokenMatches(r.Header.Get(apiTokenHeader))) {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusForbidden)
				_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "forbidden"})
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

func (g *localGuard) setCookie(w http.ResponseWriter) {
	token := g.getToken()
	if token == "" {
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name:     apiTokenCookie,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
	})
}
