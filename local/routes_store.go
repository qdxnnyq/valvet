package main

import (
	"context"
	"encoding/json"
	"net/http"
	"time"
)

// registerStoreRoutes registers the store routes.
func registerStoreRoutes(mux *http.ServeMux, app *riotClient, token string) {
	mux.HandleFunc("/api/esports", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(app.esportsView(ctx))
	})
	mux.HandleFunc("/api/esports/items", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		items := app.bundleContents(ctx, r.URL.Query().Get("name"))
		if items == nil {
			items = []storeItem{}
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"items": items})
	})
	mux.HandleFunc("/api/buy", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		var req struct {
			Offer    string `json:"offer"`
			Price    int    `json:"price"`
			Currency string `json:"currency"`
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 8<<10)).Decode(&req) != nil {
			http.Error(w, "bad body", http.StatusBadRequest)
			return
		}
		msg := app.buy(ctx, req.Offer, req.Price, req.Currency)
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": msg == "", "error": msg})
	})
	mux.HandleFunc("/api/kc", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		items := app.kcCatalog(ctx)
		if items == nil {
			items = []storeItem{}
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"items": items})
	})
	mux.HandleFunc("/api/pass", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(app.battlepass(ctx))
	})
	mux.HandleFunc("/api/game", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(app.gameSettings(ctx))
	})
	mux.HandleFunc("/api/crosshairs", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		rows, note := app.gameCrosshairs(ctx)
		_ = json.NewEncoder(w).Encode(map[string]any{"crosshairs": rows, "error": note})
	})
	mux.HandleFunc("/api/owned", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(map[string]any{"names": app.ownedSkinNames(ctx)})
	})
}
