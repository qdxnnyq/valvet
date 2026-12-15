package main

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

// registerProfileRoutes registers the profile routes.
func registerProfileRoutes(mux *http.ServeMux, app *riotClient, token string) {
	mux.HandleFunc("/api/loadout", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method == http.MethodPost {
			var req struct {
				Weapon   string `json:"weapon"`
				Skin     string `json:"skin"`
				Level    string `json:"level"`
				Chroma   string `json:"chroma"`
				Buddy    string `json:"buddy"`
				Instance string `json:"instance"`
				Kind     string `json:"kind"`
				Slot     int    `json:"slot"`
				Type     string `json:"type"`
			}
			if json.NewDecoder(http.MaxBytesReader(w, r.Body, 8<<10)).Decode(&req) != nil {
				http.Error(w, "bad body", http.StatusBadRequest)
				return
			}
			if req.Kind == "spray" || req.Kind == "flex" {
				_ = json.NewEncoder(w).Encode(app.equipFlair(ctx, req.Slot, req.Skin, req.Kind, req.Type))
				return
			}
			_ = json.NewEncoder(w).Encode(app.equip(ctx, req.Weapon, req.Skin, req.Level, req.Chroma, req.Buddy, req.Instance))
			return
		}
		if weapon := strings.TrimSpace(r.URL.Query().Get("weapon")); weapon == "flair" {
			_ = json.NewEncoder(w).Encode(app.flairOptions(ctx))
			return
		}
		if weapon := strings.TrimSpace(r.URL.Query().Get("weapon")); weapon != "" {
			_ = json.NewEncoder(w).Encode(app.wardrobe(ctx, weapon))
			return
		}
		_ = json.NewEncoder(w).Encode(app.loadout(ctx))
	})
	mux.HandleFunc("/api/search", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(app.lookupPlayer(ctx, r.URL.Query().Get("q")))
	})
	mux.HandleFunc("/api/agents", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(map[string]any{"agents": app.playableAgents(ctx)})
	})
	mux.HandleFunc("/api/gear", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		app.mu.Lock()
		sess := app.session
		app.mu.Unlock()
		rows, msg := app.masteryFor(ctx, sess, r.URL.Query().Get("id"))
		if rows == nil {
			rows = []masteryAgent{}
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"agents": rows, "error": msg})
	})
	mux.HandleFunc("/api/card", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(app.cardProfile(ctx))
	})
	mux.HandleFunc("/api/rr", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(app.rankSeries(ctx))
	})
	mux.HandleFunc("/api/news", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		notes, errText := app.bulletin(ctx)
		if notes == nil {
			notes = []bulletin{}
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"notes": notes, "error": errText})
	})
	mux.HandleFunc("/api/patches", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		notes, errText := app.patchNotes(ctx)
		if notes == nil {
			notes = []patchNote{}
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"notes": notes, "error": errText})
	})
	mux.HandleFunc("/api/patch", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		title, body, errText := app.patchBody(ctx, r.URL.Query().Get("path"))
		_ = json.NewEncoder(w).Encode(map[string]any{"title": title, "body": body, "error": errText})
	})
	mux.HandleFunc("/api/premier", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(app.premierTeam(ctx))
	})
	mux.HandleFunc("/api/acts", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		rows := loadPastAct()
		if rows == nil {
			rows = []recentMatch{}
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"matches": rows})
	})
}
