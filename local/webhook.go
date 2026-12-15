package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const webhookMaxResponse = 64 << 10

// validateWebhookURL accepts the kinds of HTTP endpoints people actually use
// for local automations (including localhost), but refuses credentials in the
// URL and cloud metadata addresses that should never be reachable from a
// user-supplied setting.
func validateWebhookURL(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", errors.New("Add a webhook URL first")
	}
	if len(raw) > 2048 {
		return "", errors.New("Webhook URL is too long")
	}
	parsed, err := url.Parse(raw)
	if err != nil || parsed.Host == "" {
		return "", errors.New("Use a full http:// or https:// URL")
	}
	if parsed.Scheme != "http" && parsed.Scheme != "https" {
		return "", errors.New("Webhook URL must start with http:// or https://")
	}
	if parsed.User != nil {
		return "", errors.New("Remove the username or password from the URL")
	}
	host := strings.ToLower(parsed.Hostname())
	if host == "169.254.169.254" || host == "metadata.google.internal" || strings.HasSuffix(host, ".metadata.google.internal") {
		return "", errors.New("That address is not allowed for webhooks")
	}
	return parsed.String(), nil
}

func webhookEventLabel(event string) string {
	switch strings.ToLower(strings.TrimSpace(event)) {
	case "match_found", "found":
		return "Match found"
	case "match_ended", "ended":
		return "Match ended"
	case "rank_change", "rank":
		return "Rank changed"
	case "test":
		return "Test webhook"
	default:
		return "Valvet event"
	}
}

// sendWebhook posts one JSON event to the user's endpoint. It is intentionally
// small and stateless so callers can decide which app events deserve a call.
func sendWebhook(ctx context.Context, client *http.Client, target, event string, data map[string]any) error {
	clean, err := validateWebhookURL(target)
	if err != nil {
		return err
	}
	if client == nil {
		client = newHTTPClient(10 * time.Second)
	}
	if ctx == nil {
		var cancel context.CancelFunc
		ctx, cancel = context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
	}
	payload := map[string]any{
		"source":    "Valvet",
		"event":     strings.ToLower(strings.TrimSpace(event)),
		"title":     webhookEventLabel(event),
		"sent_at":   time.Now().UTC().Format(time.RFC3339),
		"data":      data,
		"app":       "Valvet",
		"webhook":   1,
		"event_raw": event,
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, clean, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "Valvet-Webhook/1")
	res, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("Webhook request failed: %v", err)
	}
	defer res.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(res.Body, webhookMaxResponse))
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return fmt.Errorf("Webhook returned HTTP %d", res.StatusCode)
	}
	return nil
}

func handleWebhook(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method", http.StatusMethodNotAllowed)
		return
	}
	var body struct {
		URL   string         `json:"url"`
		Event string         `json:"event"`
		Data  map[string]any `json:"data"`
	}
	_ = json.NewDecoder(io.LimitReader(r.Body, 32<<10)).Decode(&body)
	w.Header().Set("Content-Type", "application/json")
	clean, err := validateWebhookURL(body.URL)
	if err != nil {
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	event := strings.TrimSpace(body.Event)
	if event == "" {
		event = "test"
	}
	ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
	defer cancel()
	if err := sendWebhook(ctx, newHTTPClient(12*time.Second), clean, event, body.Data); err != nil {
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "event": event})
}
