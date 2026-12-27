package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"time"
)

// registerLiveRoutes registers the live routes.
func registerLiveRoutes(mux *http.ServeMux, app *riotClient, token string) {
	mux.HandleFunc("/api/pause", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method == http.MethodPost {
			var body struct {
				On bool `json:"on"`
			}
			_ = json.NewDecoder(io.LimitReader(r.Body, 1<<12)).Decode(&body)
			setLookupPause(body.On)
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"on": lookupsPaused()})
	})
	mux.HandleFunc("/api/prefs", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method == http.MethodPost {
			var bag map[string]string
			if json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&bag) == nil {
				_ = writePrefs(bag)
			}
			_, _ = w.Write([]byte(`{"ok":true}`))
			return
		}
		_ = json.NewEncoder(w).Encode(readPrefs())
	})
	mux.HandleFunc("/api/rank", func(w http.ResponseWriter, r *http.Request) {
		id := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("id")))
		if !validPUUID(id) {
			http.Error(w, "bad id", http.StatusBadRequest)
			return
		}
		openBrowser("https://vtl.lol/id/" + id)
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("/api/player", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(app.profile(ctx, r.URL.Query().Get("id")))
	})
	mux.HandleFunc("/api/replay", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		row := app.replayMatch(ctx, r.URL.Query().Get("id"))
		if row == nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "edges": row.Edges, "players": row.Players, "rounds": row.Rounds, "buys": row.Buys})
	})
	mux.HandleFunc("/api/history", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		queue := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("queue")))
		rows := app.matches(ctx, queue)
		_ = json.NewEncoder(w).Encode(map[string]any{"matches": rows})
	})
	mux.HandleFunc("/api/state", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		app.setLiveOnly(r.URL.Query().Get("live") == "1")
		app.noteIdle(r.URL.Query().Get("asleep") == "1", r.URL.Query().Get("store") == "0", r.URL.Query().Get("book") == "0")
		pollMode := r.URL.Query().Get("poll")
		if pollMode != "responsive" && pollMode != "low-impact" {
			pollMode = "balanced"
		}
		snap := app.state(ctx, pollMode)
		// League friends look plain "Online" in Riot presence even while they
		// are in a match; the League client itself knows. Fold its status
		// into the existing friend and party cards.
		if len(snap.Friends) > 0 || len(snap.Party) > 0 {
			snap.Friends = leagueOverlayFriends(ctx, snap.Friends)
			snap.Party = leagueOverlayFriends(ctx, snap.Party)
		}
		if tab := takeTrayTab(); tab != "" {
			snap.Tray = tab
		}
		snap.PauseLookups = lookupsPaused()
		updateTrayTip(snap)
		_ = json.NewEncoder(w).Encode(snap)
	})
}
