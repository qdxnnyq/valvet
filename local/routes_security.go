package main

import (
	"encoding/json"
	"net/http"
	"path/filepath"
)

// registerSecurityRoutes registers local API token management. The token is
// a random per-install secret written to api.token in the app data folder.
func registerSecurityRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/token", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		path := filepath.Join(valvetBase(), apiTokenFile)
		if r.Method != http.MethodPost {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "file": path})
			return
		}
		next, err := rotateAPIToken(valvetBase())
		if err != nil {
			w.WriteHeader(http.StatusInternalServerError)
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		setCurrentAPIToken(next)
		if guard := activeGuard.Load(); guard != nil {
			guard.setToken(next)
			guard.setCookie(w)
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "rotated": true, "file": path})
	})
}
