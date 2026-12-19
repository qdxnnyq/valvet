package main

import (
	"crypto/sha1"
	"encoding/hex"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
)

func artHandler(w http.ResponseWriter, r *http.Request) {
	raw := strings.TrimSpace(r.URL.Query().Get("u"))
	parsed, err := url.Parse(raw)
	if err != nil || parsed.Scheme != "https" || !artHost(parsed.Host) {
		http.Error(w, "bad", http.StatusBadRequest)
		return
	}
	sum := sha1.Sum([]byte(parsed.String()))
	ext := strings.ToLower(filepath.Ext(parsed.Path))
	if ext != ".png" && ext != ".jpg" && ext != ".jpeg" && ext != ".webp" {
		ext = ".png"
	}
	dir := filepath.Join(valvetBase(), "art")
	path := filepath.Join(dir, hex.EncodeToString(sum[:])+ext)
	if raw, err := os.ReadFile(path); err == nil && len(raw) > 32 {
		writeArt(w, ext, raw)
		return
	}
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, parsed.String(), nil)
	if err != nil {
		http.Error(w, "bad", http.StatusBadRequest)
		return
	}
	res, err := imageHTTP.Do(req)
	if err != nil || res.StatusCode >= 400 {
		if res != nil {
			res.Body.Close()
		}
		http.Error(w, "miss", http.StatusBadGateway)
		return
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	if err != nil || len(body) < 32 {
		http.Error(w, "miss", http.StatusBadGateway)
		return
	}
	_ = os.MkdirAll(dir, 0o755)
	_ = os.WriteFile(path, body, 0o600)
	writeArt(w, ext, body)
}

func artHost(host string) bool {
	host = strings.ToLower(host)
	if i := strings.LastIndex(host, ":"); i > 0 {
		host = host[:i]
	}
	if host == "owcdn.net" || host == "www.owcdn.net" {
		return true
	}
	if host == "media.valorant-api.com" || host == "valorant-api.com" || strings.HasSuffix(host, ".valorant-api.com") {
		return true
	}
	// League news artwork (Riot's CMS) for the League news, patch and esports pages.
	if host == "rgpub.io" || strings.HasSuffix(host, ".rgpub.io") {
		return true
	}
	return host == "leagueoflegends.com" || strings.HasSuffix(host, ".leagueoflegends.com")
}

// artPath turns an allowlisted remote image URL into a local proxy path so
// the UI never has to reach third-party image hosts directly.
func artPath(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return ""
	}
	if strings.HasPrefix(raw, "/api/art?") {
		return raw
	}
	parsed, err := url.Parse(raw)
	if err != nil || parsed.Scheme != "https" || parsed.User != nil || !artHost(parsed.Host) {
		return ""
	}
	return "/api/art?u=" + url.QueryEscape(raw)
}

func writeArt(w http.ResponseWriter, ext string, body []byte) {
	switch ext {
	case ".jpg", ".jpeg":
		w.Header().Set("Content-Type", "image/jpeg")
	case ".webp":
		w.Header().Set("Content-Type", "image/webp")
	default:
		w.Header().Set("Content-Type", "image/png")
	}
	w.Header().Set("Cache-Control", "public, max-age=604800")
	_, _ = w.Write(body)
}
