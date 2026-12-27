package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"time"
)

// registerToolsRoutes registers the tools routes.
func registerToolsRoutes(mux *http.ServeMux, app *riotClient, token string) {
	mux.HandleFunc("/api/update", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
		defer cancel()
		fresh := r.Method == http.MethodPost || r.URL.Query().Get("fresh") == "1"
		offer, err := fetchUpdate(ctx, fresh)
		if r.Method != http.MethodPost {
			if err != nil && !offer.Update {
				appLog("update failed")
				offer.Error = "Couldn't check for an update. Quit Valvet and open it again."
				offer.Update = false
			}
			_ = json.NewEncoder(w).Encode(offer)
			return
		}
		if err != nil || !offer.Update {
			message := "Valvet is already up to date."
			if err != nil {
				appLog("update failed")
				message = "Couldn't check for an update. Try again."
			} else if offer.Version > appVersion || labelNewer(offer.Name, appLabel) {
				message = "The update isn't ready yet. Try again in a minute, or download it from GitHub."
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": message})
			return
		}
		if !validSHA256(offer.SHA256) {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "This update has no published checksum. Download it from GitHub."})
			return
		}
		if err := installUpdate(offer.URL, offer.SHA256); err != nil {
			appLog("update failed")
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true})
		go func() {
			time.Sleep(400 * time.Millisecond)
			exitLog("update", "restarting into the downloaded update")
			os.Exit(0)
		}()
	})
	mux.HandleFunc("/api/devtools/friends-report", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 28*time.Second)
		defer cancel()
		raw := fdRegistry(ctx, app)
		now := time.Now()
		name := "valvet-friend-diag-" + now.Format("20060102-150405") + ".txt"
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Disposition", `attachment; filename="`+name+`"`)
		_, _ = w.Write([]byte(fdText(raw, now)))
	})
	mux.HandleFunc("/api/launch", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method == http.MethodPost {
			var body struct {
				Mode string `json:"mode"`
			}
			if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<12)).Decode(&body) != nil {
				http.Error(w, "bad body", http.StatusBadRequest)
				return
			}
			_ = json.NewEncoder(w).Encode(map[string]string{"mode": setLaunchMode(body.Mode)})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]string{"mode": launchMode()})
	})
	mux.HandleFunc("/api/picture", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodPost {
			http.Error(w, "method", http.StatusMethodNotAllowed)
			return
		}
		var body struct {
			Name  string `json:"name"`
			Data  string `json:"data"`
			Video bool   `json:"video"`
			Quiet bool   `json:"quiet"`
		}
		if json.NewDecoder(io.LimitReader(http.MaxBytesReader(w, r.Body, 48<<20), 48<<20)).Decode(&body) != nil || body.Data == "" {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "Nothing to save."})
			return
		}
		path, err := saveUserFile(body.Name, body.Data, body.Video, !body.Video && !body.Quiet)
		if err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "path": path})
	})
	mux.HandleFunc("/api/lights", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodPost {
			http.Error(w, "method", http.StatusMethodNotAllowed)
			return
		}
		var body struct {
			Kind string `json:"kind"`
			Open string `json:"open"`
			WLED string `json:"wled"`
			R    int    `json:"r"`
			G    int    `json:"g"`
			B    int    `json:"b"`
		}
		if json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&body) != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false})
			return
		}
		note := pushLights(body.Kind, body.Open, body.WLED, body.R, body.G, body.B)
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "note": note})
	})
}
