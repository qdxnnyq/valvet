package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"strings"
)

// registerShellRoutes registers the shell routes.
func registerShellRoutes(mux *http.ServeMux, app *riotClient, token string) {
	mux.Handle("/pack/", packHandler())
	mux.HandleFunc("/api/art", artHandler)
	mux.HandleFunc("/api/replays", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method == http.MethodPost {
			var body struct {
				Name  string `json:"name"`
				Prune bool   `json:"prune"`
			}
			_ = json.NewDecoder(io.LimitReader(r.Body, 2000)).Decode(&body)
			if body.Prune {
				kept, freed, pruned := pruneReplaysNow()
				view := replayArchiveView(kept)
				view.Pruned = pruned
				view.FreedBytes = freed
				if freed > 0 {
					view.Freed = "Freed " + formatBytes(freed) + "."
				} else {
					view.Freed = "Nothing to prune."
				}
				_ = json.NewEncoder(w).Encode(view)
				return
			}
			if path, ok := replayPath(body.Name); ok {
				if err := openReplayFile(path); err != nil {
					view := replayArchiveView(loadReplayIndex())
					view.OK = false
					view.Error = err.Error()
					_ = json.NewEncoder(w).Encode(view)
					return
				}
				_ = json.NewEncoder(w).Encode(replayArchiveView(loadReplayIndex()))
				return
			}
		}
		_ = json.NewEncoder(w).Encode(replayArchiveView(archiveReplays()))
	})
	mux.HandleFunc("/api/log", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(map[string]string{"text": readAppLog()})
	})
	mux.HandleFunc("/sounds/", func(w http.ResponseWriter, r *http.Request) {
		name := strings.Trim(strings.TrimPrefix(r.URL.Path, "/sounds/"), "/")
		w.Header().Set("Cache-Control", "no-store")
		if !writeMedia(w, r, name) {
			http.NotFound(w, r)
		}
	})
	mux.HandleFunc("/wait.gif", func(w http.ResponseWriter, r *http.Request) {
		writeBytes(w, r, "wait.gif", "image/gif", waitGif)
	})
	mux.HandleFunc("/yippee.gif", func(w http.ResponseWriter, r *http.Request) {
		writeBytes(w, r, "yippee.gif", "image/gif", yippeeGif)
	})
	mux.HandleFunc("/cry.gif", func(w http.ResponseWriter, r *http.Request) {
		writeBytes(w, r, "cry.gif", "image/gif", cryGif)
	})
	mux.HandleFunc("/api/media", func(w http.ResponseWriter, r *http.Request) {
		kind := mediaKind(r.URL.Query().Get("kind"))
		if kind == "" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		if r.Method == http.MethodPost {
			limit := int64(2 << 20)
			if kind == "background" {
				limit = 6 << 20
			}
			if err := saveMedia(kind, http.MaxBytesReader(w, r.Body, limit), limit); err != nil {
				http.Error(w, "no", http.StatusBadRequest)
				return
			}
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if r.Method == http.MethodDelete {
			if path := mediaPath(kind); path != "" {
				_ = os.Remove(path)
			}
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if !writeMedia(w, r, kind) {
			http.NotFound(w, r)
		}
	})
	mux.HandleFunc("/brand/", func(w http.ResponseWriter, r *http.Request) {
		name := strings.Trim(strings.TrimPrefix(r.URL.Path, "/brand/"), "/")
		if name != "riot" && name != "league" {
			http.NotFound(w, r)
			return
		}
		if name == "league" && len(leagueLogo) > 0 {
			w.Header().Set("Content-Type", "image/jpeg")
			w.Header().Set("Cache-Control", "no-store")
			_, _ = w.Write(leagueLogo)
			return
		}
		if name == "riot" && len(riotLogo) > 0 {
			w.Header().Set("Content-Type", "image/jpeg")
			w.Header().Set("Cache-Control", "no-store")
			_, _ = w.Write(riotLogo)
			return
		}
		path := brandFile(name)
		if path == "" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		http.ServeFile(w, r, path)
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/broadcast" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			_, _ = w.Write([]byte(broadcastHTML))
			return
		}
		if r.URL.Path == "/app.css" {
			w.Header().Set("Content-Type", "text/css; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			_, _ = w.Write(appCSS)
			return
		}
		if r.URL.Path == "/app-live.css" {
			w.Header().Set("Content-Type", "text/css; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			_, _ = w.Write(appLiveCSS)
			return
		}
		if r.URL.Path == "/app-history.css" {
			w.Header().Set("Content-Type", "text/css; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			_, _ = w.Write(appHistoryCSS)
			return
		}
		if r.URL.Path == "/app-maps.css" {
			w.Header().Set("Content-Type", "text/css; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			_, _ = w.Write(appMapsCSS)
			return
		}
		if r.URL.Path == "/app.js" {
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			_, _ = w.Write(appJS)
			return
		}
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(bytes.Replace(indexHTML, []byte("__VALVET_TOKEN__"), []byte(liveAPIToken(token)), 1))
	})
}
