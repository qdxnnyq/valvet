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
	"connect-src 'self' https://raw.githubusercontent.com https://api.github.com https://valorant-api.com https://media.valorant-api.com; " +
	"font-src 'self' data:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

// broadcastCSP allows the small inline overlay script and style. It can only
// read state, and only when opened with the current token.
const broadcastCSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
	"connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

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
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return ""
	}
	token := hex.EncodeToString(buf)
	if dir != "" {
		_ = os.MkdirAll(dir, 0o755)
		_ = os.WriteFile(path, []byte(token), 0o600)
	}
	return token
}

func validAPIToken(value string) bool {
	return len(value) == 64 && validSHA256(value) && normalizeSHA256(value) == value
}

type localGuard struct {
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

func (g *localGuard) tokenMatches(value string) bool {
	if g.token == "" || value == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(value), []byte(g.token)) == 1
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
	if g.token == "" {
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name:     apiTokenCookie,
		Value:    g.token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
	})
}
