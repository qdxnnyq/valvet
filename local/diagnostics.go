package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	diagnosticDuration = 20 * time.Minute
	diagnosticMaxBytes = 8 << 20
	diagnosticKeepAge  = 30 * 24 * time.Hour
)

// pruneDiagnostics removes old capture files so the diagnostics folder does
// not grow forever. Only files created by this app's capture are considered.
func pruneDiagnostics(dir string, now time.Time, maxAge time.Duration) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		name := entry.Name()
		if !strings.HasPrefix(name, "valvet-diagnostics-") || !strings.HasSuffix(name, ".jsonl") {
			continue
		}
		info, err := entry.Info()
		if err != nil || now.Sub(info.ModTime()) < maxAge {
			continue
		}
		_ = os.Remove(filepath.Join(dir, name))
	}
}

// diagnosticEvent is one line of the diagnostic log. Every field is a fixed
// label, a number, or a short value that has passed through
// safeDiagnosticDetail; request bodies, URLs, tokens, and player names are
// never stored.
type diagnosticEvent struct {
	Seq        uint64 `json:"seq,omitempty"`
	Time       string `json:"time"`
	Category   string `json:"category"`
	Name       string `json:"name"`
	Method     string `json:"method,omitempty"`
	Detail     string `json:"detail,omitempty"`
	DurationMS int64  `json:"duration_ms,omitempty"`
	Status     int    `json:"status,omitempty"`
	ErrorClass string `json:"error_class,omitempty"`
}

const diagnosticDetailMax = 160

// safeDiagnosticDetail keeps a short label printable and bounded so a detail
// string can never smuggle in a newline, a long body, or control characters.
func safeDiagnosticDetail(value string) string {
	value = strings.Map(func(r rune) rune {
		if r < 32 || r == 127 {
			return ' '
		}
		return r
	}, value)
	value = strings.TrimSpace(strings.Join(strings.Fields(value), " "))
	if len(value) > diagnosticDetailMax {
		value = value[:diagnosticDetailMax]
	}
	return value
}

// diagnosticLabel keeps only fixed-label characters (letters, digits, and a
// few separators) and drops everything else.
func diagnosticLabel(value string) string {
	value = safeDiagnosticDetail(value)
	return strings.Map(func(r rune) rune {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9', r == '_', r == '-', r == '.', r == ':', r == '=', r == '/', r == ' ':
			return r
		}
		return -1
	}, value)
}

// noteDiagnostic adds a label-only event to the global capture. It is a no-op
// when no capture is running.
func noteDiagnostic(category, name, detail string) {
	diagnosticLog.record(diagnosticEvent{Category: category, Name: name, Detail: diagnosticLabel(detail)})
}

type diagnosticStatus struct {
	Enabled    bool      `json:"enabled"`
	Active     bool      `json:"active"`
	StartedAt  time.Time `json:"started_at,omitempty"`
	ExpiresAt  time.Time `json:"expires_at,omitempty"`
	FileName   string    `json:"file_name,omitempty"`
	SizeBytes  int64     `json:"size_bytes"`
	StopReason string    `json:"stop_reason,omitempty"`
}

type diagnosticCapture struct {
	mu         sync.Mutex
	seq        uint64
	enabled    bool
	file       *os.File
	path       string
	lastPath   string
	startedAt  time.Time
	expiresAt  time.Time
	size       int64
	stopReason string
	timer      *time.Timer
	now        func() time.Time
	duration   time.Duration
	maxBytes   int64
}

func newDiagnosticCapture() *diagnosticCapture {
	return &diagnosticCapture{
		now:      time.Now,
		duration: diagnosticDuration,
		maxBytes: diagnosticMaxBytes,
	}
}

var diagnosticLog = newDiagnosticCapture()

func (d *diagnosticCapture) enable(on bool) diagnosticStatus {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.enabled = on
	if !on {
		d.stopLocked("disabled")
	}
	return d.statusLocked()
}

func (d *diagnosticCapture) start() (diagnosticStatus, error) {
	return d.startIn(filepath.Join(valvetBase(), "diagnostics"))
}

func (d *diagnosticCapture) startIn(dir string) (diagnosticStatus, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if !d.enabled {
		return d.statusLocked(), errors.New("developer mode is locked")
	}
	if d.file != nil {
		return d.statusLocked(), nil
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return d.statusLocked(), fmt.Errorf("create diagnostics folder: %w", err)
	}
	now := d.now()
	pruneDiagnostics(dir, now, diagnosticKeepAge)
	path := filepath.Join(dir, "valvet-diagnostics-"+now.Format("20060102-150405.000")+".jsonl")
	file, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if err != nil {
		return d.statusLocked(), fmt.Errorf("create diagnostics file: %w", err)
	}
	d.file = file
	d.path = path
	d.lastPath = path
	d.startedAt = now
	d.expiresAt = now.Add(d.duration)
	d.size = 0
	d.seq = 0
	d.stopReason = ""
	d.appendLocked(diagnosticEvent{
		Category: "capture",
		Name:     "started",
		Detail:   fmt.Sprintf("app v%d %s %s/%s duration=%s max_bytes=%d", appVersion, appLabel, runtime.GOOS, runtime.GOARCH, d.duration.Round(time.Second), d.maxBytes),
	})
	d.timer = time.AfterFunc(d.duration, func() {
		d.mu.Lock()
		d.stopLocked("time_limit")
		d.mu.Unlock()
	})
	return d.statusLocked(), nil
}

func (d *diagnosticCapture) stop(reason string) diagnosticStatus {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.stopLocked(reason)
	return d.statusLocked()
}

func (d *diagnosticCapture) stopLocked(reason string) {
	if d.file == nil {
		if reason == "disabled" {
			d.stopReason = ""
		}
		return
	}
	if d.timer != nil {
		d.timer.Stop()
		d.timer = nil
	}
	if reason != "size_limit" && reason != "write_error" {
		d.seq++
		event := diagnosticEvent{
			Seq:        d.seq,
			Time:       d.now().UTC().Format(time.RFC3339Nano),
			Category:   "capture",
			Name:       "stopped",
			ErrorClass: reason,
		}
		if line, err := json.Marshal(event); err == nil {
			line = append(line, '\n')
			if d.size+int64(len(line)) <= d.maxBytes {
				if n, writeErr := d.file.Write(line); writeErr == nil {
					d.size += int64(n)
				} else {
					reason = "write_error"
				}
			}
		}
	}
	if err := d.file.Close(); err != nil {
		d.stopReason = "write_error"
	} else {
		d.stopReason = reason
	}
	d.file = nil
	d.path = ""
}

func (d *diagnosticCapture) appendLocked(event diagnosticEvent) {
	if d.file == nil {
		return
	}
	d.seq++
	event.Seq = d.seq
	event.Time = d.now().UTC().Format(time.RFC3339Nano)
	line, err := json.Marshal(event)
	if err != nil {
		d.stopLocked("write_error")
		return
	}
	line = append(line, '\n')
	if d.size+int64(len(line)) > d.maxBytes {
		d.stopLocked("size_limit")
		return
	}
	n, err := d.file.Write(line)
	d.size += int64(n)
	if err != nil || n != len(line) {
		d.stopLocked("write_error")
	}
}

func (d *diagnosticCapture) record(event diagnosticEvent) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.file == nil {
		return
	}
	if !d.now().Before(d.expiresAt) {
		d.stopLocked("time_limit")
		return
	}
	d.appendLocked(event)
}

func (d *diagnosticCapture) status() diagnosticStatus {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.statusLocked()
}

func (d *diagnosticCapture) statusLocked() diagnosticStatus {
	path := d.path
	if path == "" {
		path = d.lastPath
	}
	if path == "" {
		path = d.findLatestLocked()
		if path != "" {
			d.lastPath = path
			if d.stopReason == "" {
				d.stopReason = "previous_run"
			}
		}
	}
	size := d.size
	if d.file == nil && path != "" {
		if info, err := os.Stat(path); err == nil {
			size = info.Size()
		}
	}
	return diagnosticStatus{
		Enabled:    d.enabled,
		Active:     d.file != nil,
		StartedAt:  d.startedAt,
		ExpiresAt:  d.expiresAt,
		FileName:   filepath.Base(path),
		SizeBytes:  size,
		StopReason: d.stopReason,
	}
}

func (d *diagnosticCapture) findLatestLocked() string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		base = os.TempDir()
	}
	dir := filepath.Join(base, "Valvet", "diagnostics")
	entries, err := os.ReadDir(dir)
	if err != nil {
		return ""
	}
	type candidate struct {
		path    string
		modTime time.Time
	}
	candidates := make([]candidate, 0, len(entries))
	for _, entry := range entries {
		if entry.IsDir() || !strings.HasPrefix(entry.Name(), "valvet-diagnostics-") || filepath.Ext(entry.Name()) != ".jsonl" {
			continue
		}
		info, err := entry.Info()
		if err == nil {
			candidates = append(candidates, candidate{path: filepath.Join(dir, entry.Name()), modTime: info.ModTime()})
		}
	}
	sort.Slice(candidates, func(i, j int) bool { return candidates[i].modTime.After(candidates[j].modTime) })
	if len(candidates) == 0 {
		return ""
	}
	return candidates[0].path
}

func (d *diagnosticCapture) openLast() (*os.File, os.FileInfo, error) {
	d.mu.Lock()
	if !d.enabled {
		d.mu.Unlock()
		return nil, nil, os.ErrPermission
	}
	path := d.lastPath
	if path == "" {
		path = d.findLatestLocked()
		d.lastPath = path
	}
	active := d.file
	if active != nil {
		if err := active.Sync(); err != nil {
			d.mu.Unlock()
			return nil, nil, fmt.Errorf("flush diagnostics file: %w", err)
		}
	}
	d.mu.Unlock()
	if path == "" {
		return nil, nil, os.ErrNotExist
	}
	file, err := os.Open(path)
	if err != nil {
		return nil, nil, err
	}
	info, err := file.Stat()
	if err != nil {
		file.Close()
		return nil, nil, err
	}
	return file, info, nil
}

func diagnosticErrorClass(err error) string {
	if err == nil {
		return ""
	}
	if errors.Is(err, context.DeadlineExceeded) {
		return "timeout"
	}
	if errors.Is(err, context.Canceled) {
		return "cancelled"
	}
	var netErr net.Error
	if errors.As(err, &netErr) && netErr.Timeout() {
		return "timeout"
	}
	return "network"
}

type diagnosticTransport struct {
	base    http.RoundTripper
	name    string
	capture *diagnosticCapture
}

func diagnosticEndpointName(client, path string) string {
	if client == "riot_local" {
		switch {
		case path == "/chat/v1/session":
			return "client_session"
		case path == "/entitlements/v1/token":
			return "client_entitlements"
		case strings.HasPrefix(path, "/chat/") && strings.HasSuffix(path, "/presences"):
			return "client_presence"
		case strings.HasPrefix(path, "/chat/") && strings.HasSuffix(path, "/friends"):
			return "client_friends"
		case strings.HasPrefix(path, "/chat/") && strings.HasSuffix(path, "/participants"):
			return "client_participants"
		case strings.HasPrefix(path, "/pregame/v1/matches/"):
			return "pregame_match"
		case strings.HasPrefix(path, "/core-game/v1/matches/"):
			return "core_match"
		case strings.HasPrefix(path, "/pregame/v1/players/"):
			return "pregame_player"
		case strings.HasPrefix(path, "/core-game/v1/players/"):
			return "core_player"
		}
	}
	if client == "riot_api" {
		switch {
		case strings.HasPrefix(path, "/parties/v1/players/"):
			return "party_player"
		case strings.HasPrefix(path, "/parties/v1/parties/"):
			return "party_roster"
		case strings.HasPrefix(path, "/pregame/v1/matches/"):
			return "pregame_match"
		case strings.HasPrefix(path, "/core-game/v1/matches/"):
			return "core_match"
		case strings.HasPrefix(path, "/match-details/v1/matches/"):
			return "match_details"
		case strings.HasPrefix(path, "/match-history/v1/history/"):
			return "match_history"
		case strings.HasPrefix(path, "/mmr/v1/players/"):
			return "rank_player"
		case strings.HasPrefix(path, "/name-service/v2/players"):
			return "name_service"
		case strings.HasPrefix(path, "/store/"):
			return "store"
		case strings.HasPrefix(path, "/personalization/"):
			return "personalization"
		case strings.HasPrefix(path, "/account-xp/"):
			return "account_xp"
		}
	}
	return client
}

// diagnosticHostName turns an outbound host into a fixed label so the log can
// show which outside service was called without storing the URL.
func diagnosticHostName(host string) string {
	host = strings.ToLower(strings.TrimSpace(host))
	if host == "" {
		return ""
	}
	switch {
	case host == "github.com", host == "api.github.com", strings.HasSuffix(host, ".githubusercontent.com"):
		return "github"
	case host == "ntfy.sh", strings.HasSuffix(host, ".ntfy.sh"):
		return "ntfy"
	case host == "discord.com", host == "discordapp.com", strings.HasSuffix(host, ".discord.com"), host == "discord.gg":
		return "discord"
	case host == "formsubmit.co":
		return "feedback"
	case host == "valorant-api.com", host == "media.valorant-api.com":
		return "valorant_api"
	case host == "playvalorant.com", strings.HasSuffix(host, ".playvalorant.com"):
		return "valorant_web"
	case host == "tracker.gg", strings.HasSuffix(host, ".tracker.gg"):
		return "tracker"
	case host == "vlr.gg", strings.HasSuffix(host, ".vlr.gg"):
		return "vlr"
	case host == "lineupsvalorant.com", strings.HasSuffix(host, ".lineupsvalorant.com"):
		return "lineups"
	case host == "127.0.0.1", host == "localhost", host == "::1":
		return "local_device"
	}
	return "internet"
}

func (t diagnosticTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	started := time.Now()
	base := t.base
	if base == nil {
		base = http.DefaultTransport
	}
	response, err := base.RoundTrip(req)
	client := t.name
	if client == "" {
		client = "upstream"
	}
	name := diagnosticEndpointName(client, req.URL.Path)
	if client == "upstream" && req.URL != nil {
		if host := diagnosticHostName(req.URL.Hostname()); host != "" {
			name = host
		}
	}
	capture := t.capture
	if capture == nil {
		capture = diagnosticLog
	}
	status := 0
	if response != nil {
		status = response.StatusCode
	}
	if err != nil || response == nil || response.Body == nil {
		capture.record(diagnosticEvent{
			Category:   "upstream",
			Name:       name,
			Method:     req.Method,
			DurationMS: time.Since(started).Milliseconds(),
			Status:     status,
			ErrorClass: diagnosticErrorClass(err),
		})
	} else {
		response.Body = &diagnosticBody{
			ReadCloser: response.Body,
			capture:    capture,
			name:       name,
			method:     req.Method,
			started:    started,
			status:     status,
		}
	}
	return response, err
}

type diagnosticBody struct {
	io.ReadCloser
	capture *diagnosticCapture
	name    string
	method  string
	started time.Time
	status  int
	once    sync.Once
}

func (b *diagnosticBody) Read(data []byte) (int, error) {
	n, err := b.ReadCloser.Read(data)
	if err != nil && err != io.EOF {
		b.record(err)
	}
	return n, err
}

func (b *diagnosticBody) Close() error {
	err := b.ReadCloser.Close()
	b.record(err)
	return err
}

func (b *diagnosticBody) record(err error) {
	b.once.Do(func() {
		b.capture.record(diagnosticEvent{
			Category:   "upstream",
			Name:       b.name,
			Method:     b.method,
			DurationMS: time.Since(b.started).Milliseconds(),
			Status:     b.status,
			ErrorClass: diagnosticErrorClass(err),
		})
	})
}

type diagnosticResponseWriter struct {
	http.ResponseWriter
	status int
}

func (w *diagnosticResponseWriter) Unwrap() http.ResponseWriter {
	return w.ResponseWriter
}

func (w *diagnosticResponseWriter) WriteHeader(status int) {
	if w.status != 0 {
		return
	}
	w.status = status
	w.ResponseWriter.WriteHeader(status)
}

func (w *diagnosticResponseWriter) Write(body []byte) (int, error) {
	if w.status == 0 {
		w.WriteHeader(http.StatusOK)
	}
	return w.ResponseWriter.Write(body)
}

func diagnosticRouteName(path string) string {
	if !strings.HasPrefix(path, "/api/") || len(path) > 64 {
		return "other"
	}
	name := strings.TrimPrefix(path, "/api/")
	switch name {
	case "art", "replays", "log", "media", "pause", "prefs", "rank", "player", "replay",
		"history", "loadout", "search", "agents", "gear", "card", "rr", "news", "patches",
		"patch", "premier", "acts", "esports", "esports/items", "esports/calendar", "buy", "kc",
		"pass", "game", "social", "crosshairs", "notify", "open", "folder", "storage", "feedback",
		"discord", "presence", "update", "launch", "owned", "room", "rate", "picture", "lights",
		"state", "backups", "ocr", "sync", "token", "webhook":
		return name
	}
	return "other"
}

func diagnosticMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.URL.Path, "/api/") || r.URL.Path == "/api/devtools" || r.URL.Path == "/api/devtools/download" {
			next.ServeHTTP(w, r)
			return
		}
		started := time.Now()
		writer := &diagnosticResponseWriter{ResponseWriter: w}
		next.ServeHTTP(writer, r)
		status := writer.status
		if status == 0 {
			status = http.StatusOK
		}
		diagnosticLog.record(diagnosticEvent{
			Category:   "app_api",
			Name:       diagnosticRouteName(r.URL.Path),
			Method:     r.Method,
			DurationMS: time.Since(started).Milliseconds(),
			Status:     status,
		})
	})
}

func registerDiagnosticRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/devtools", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "application/json")
		if r.Method == http.MethodGet {
			_ = json.NewEncoder(w).Encode(diagnosticLog.status())
			return
		}
		if r.Method != http.MethodPost {
			http.Error(w, "method", http.StatusMethodNotAllowed)
			return
		}
		var request struct {
			Action     string `json:"action"`
			Name       string `json:"name"`
			Detail     string `json:"detail"`
			DurationMS int64  `json:"duration_ms"`
			ErrorClass string `json:"error_class"`
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&request); err != nil {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		var status diagnosticStatus
		switch request.Action {
		case "unlock":
			status = diagnosticLog.enable(true)
		case "lock":
			status = diagnosticLog.enable(false)
		case "start":
			var err error
			status, err = diagnosticLog.start()
			if err != nil {
				_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error(), "status": status})
				return
			}
		case "stop":
			status = diagnosticLog.stop("user")
		case "ui_timing":
			name := request.Name
			switch name {
			case "live", "friends", "history", "session", "seen", "store", "bundle", "patches",
				"esports", "loadout", "agents", "profile", "pass", "records", "maps", "deaths",
				"clutches", "queues", "team", "news", "alerts", "crosshairs", "game", "settings", "other":
			default:
				name = "other"
			}
			duration := request.DurationMS
			if duration < 0 {
				duration = 0
			}
			if duration > 600000 {
				duration = 600000
			}
			diagnosticLog.record(diagnosticEvent{Category: "ui", Name: name, DurationMS: duration})
			status = diagnosticLog.status()
		case "ui_error":
			class := request.ErrorClass
			switch class {
			case "TypeError", "ReferenceError", "RangeError", "SyntaxError", "URIError", "EvalError":
			default:
				class = "Other"
			}
			diagnosticLog.record(diagnosticEvent{Category: "ui_error", Name: "script", ErrorClass: class})
			status = diagnosticLog.status()
		case "ui_event":
			name := request.Name
			switch name {
			case "tab", "action", "lifecycle", "api_fail", "client":
			default:
				name = "client"
			}
			detail := diagnosticLabel(request.Detail)
			diagnosticLog.record(diagnosticEvent{Category: "ui", Name: name, Detail: detail})
			status = diagnosticLog.status()
		default:
			http.Error(w, "invalid action", http.StatusBadRequest)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "status": status})
	})
	mux.HandleFunc("/api/devtools/download", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			http.Error(w, "method", http.StatusMethodNotAllowed)
			return
		}
		file, info, err := diagnosticLog.openLast()
		if err != nil {
			http.Error(w, "No diagnostic capture is available.", http.StatusNotFound)
			return
		}
		defer file.Close()
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "application/x-ndjson")
		w.Header().Set("Content-Disposition", `attachment; filename="valvet-diagnostics.jsonl"`)
		http.ServeContent(w, r, "valvet-diagnostics.jsonl", info.ModTime(), file)
	})
}
