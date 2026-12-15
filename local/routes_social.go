package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

// registerSocialRoutes registers the social routes.
func registerSocialRoutes(mux *http.ServeMux, app *riotClient, token string) {
	mux.HandleFunc("/api/social", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		q := strings.TrimSpace(r.URL.Query().Get("q"))
		name, tag, _ := splitRiotID(q)
		switch r.Method {
		case http.MethodPost:
			_ = json.NewEncoder(w).Encode(app.addWatch(name, tag))
		case http.MethodDelete:
			_ = json.NewEncoder(w).Encode(app.removeWatch(name, tag))
		default:
			_ = json.NewEncoder(w).Encode(app.socialView())
		}
	})
	mux.HandleFunc("/api/notify", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "no", http.StatusMethodNotAllowed)
			return
		}
		var body struct {
			Title string `json:"title"`
			Text  string `json:"text"`
		}
		_ = json.NewDecoder(io.LimitReader(r.Body, 2000)).Decode(&body)
		title := strings.TrimSpace(body.Title)
		text := strings.TrimSpace(body.Text)
		if title == "" {
			title = "Valvet"
		}
		if text == "" {
			text = "A wish is in the store"
		}
		desktopNotify(title, text)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]bool{"ok": true})
	})
	mux.HandleFunc("/api/open", func(w http.ResponseWriter, r *http.Request) {
		target, ok := allowedOpenURL(r.URL.Query().Get("url"))
		if !ok {
			http.Error(w, "bad url", http.StatusBadRequest)
			return
		}
		openBrowser(target)
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("/api/folder", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method", http.StatusMethodNotAllowed)
			return
		}
		which := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("which")))
		dir := valvetBase()
		if which == "rounds" || which == "videos" {
			if videos, err := roundVideoDir(); err == nil {
				dir = videos
			}
		} else if which == "replays" {
			dir = replayDir()
			_ = os.MkdirAll(dir, 0o755)
		}
		revealFolder(dir)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]bool{"ok": true})
	})
	mux.HandleFunc("/api/storage", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		var view storageView
		if r.Method == http.MethodPost {
			var body struct {
				Clear string `json:"clear"`
			}
			_ = json.NewDecoder(io.LimitReader(r.Body, 2000)).Decode(&body)
			if strings.TrimSpace(body.Clear) != "" {
				view = clearStorageItem(body.Clear)
			} else {
				view = clearOldStorage()
			}
		} else {
			view = storageNow()
		}
		_ = json.NewEncoder(w).Encode(view)
	})
	mux.HandleFunc("/api/feedback", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method", http.StatusMethodNotAllowed)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		var body struct {
			Text string `json:"text"`
			Riot string `json:"riot"`
		}
		if json.NewDecoder(io.LimitReader(r.Body, 8<<10)).Decode(&body) != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "Could not read that."})
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
		defer cancel()
		riot := app.signedInRiot()
		if riot == "" {
			riot = cleanRiotID(body.Riot)
		}
		if err := postFeedback(ctx, body.Text, riot); err != nil {
			msg := "Couldn't send. Try again in a moment."
			switch err.Error() {
			case "short":
				msg = "Write a bit more first."
			case "wait":
				msg = "Wait a few seconds, then send again."
			case "busy":
				msg = "The report service is busy. Try again in a minute."
			case "activate":
				msg = "Not delivered yet. The inbox still has to confirm the first report. Try again after that link is opened."
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": msg})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true})
	})
	mux.HandleFunc("/api/discord", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method", http.StatusMethodNotAllowed)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		var body struct {
			URL      string `json:"url"`
			Title    string `json:"title"`
			Text     string `json:"text"`
			Status   bool   `json:"status"`
			Message  string `json:"message"`
			ClientID string `json:"clientId"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&body); err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "Bad request."})
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
		defer cancel()
		id, err := sendDiscord(ctx, body.URL, body.Title, body.Text, body.Message, body.Status)
		if err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "message": id})
	})
	mux.HandleFunc("/api/presence", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method", http.StatusMethodNotAllowed)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		var body struct {
			ClientID string `json:"clientId"`
			Details  string `json:"details"`
			State    string `json:"state"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&body); err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "Bad request."})
			return
		}
		if err := setPresence(body.ClientID, body.Details, body.State); err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true})
	})
	mux.HandleFunc("/api/room", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method == http.MethodPost {
			var person roomPerson
			if json.NewDecoder(io.LimitReader(r.Body, 8000)).Decode(&person) != nil {
				http.Error(w, "bad", http.StatusBadRequest)
				return
			}
			person = cleanPerson(person)
			okRoom := false
			if topic, ok := roomTopic(person.Room); ok {
				okRoom = publishRoom(ctx, topic, person) == nil
			}
			okLFG := false
			if person.Looking || person.Board {
				okLFG = publishRoom(ctx, ntfyTopic("lfg"), person) == nil
			}
			if !okRoom && !okLFG {
				http.Error(w, "bad room", http.StatusBadRequest)
				return
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": okRoom || okLFG})
			return
		}
		code := r.URL.Query().Get("code")
		if code == "lfg" {
			_ = json.NewEncoder(w).Encode(map[string]any{"people": readBoard(ctx), "rates": readRates(ctx)})
			return
		}
		topic, ok := roomTopic(code)
		if !ok {
			http.Error(w, "bad room", http.StatusBadRequest)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"people": readRoom(ctx, topic)})
	})
	mux.HandleFunc("/api/rate", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method", http.StatusMethodNotAllowed)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		var rate boardRate
		if json.NewDecoder(io.LimitReader(r.Body, 2000)).Decode(&rate) != nil {
			http.Error(w, "bad", http.StatusBadRequest)
			return
		}
		if err := publishRate(ctx, rate); err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true})
	})
}
