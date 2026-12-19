package main

// Crash reporting for the Log section in Settings. valvet.log stays the
// running record; this file adds the pieces around it: browser (page) errors
// reported from the UI, and a one-file crash report that bundles the current
// log, the previous log, machine/WebView2 details and the Windows crash events
// for Valvet and its WebView2 processes, ready to send to the developer.

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"time"
)

var clientLogCount atomic.Int32

const (
	reportLogTail  = 60000
	reportPrevTail = 12000
)

// registerCrashRoutes adds the report and browser-error endpoints.
func registerCrashRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/report", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "application/json")
		if r.Method == http.MethodGet {
			_ = json.NewEncoder(w).Encode(map[string]string{"text": buildCrashReport()})
			return
		}
		if r.Method != http.MethodPost {
			http.Error(w, "method", http.StatusMethodNotAllowed)
			return
		}
		path, err := saveCrashReport()
		if err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		appendAppLog("crash report saved: " + path)
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "path": path})
	})
	mux.HandleFunc("/api/client-log", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method", http.StatusMethodNotAllowed)
			return
		}
		var req struct {
			Kind    string `json:"kind"`
			Message string `json:"message"`
			Source  string `json:"source"`
			Line    int    `json:"line"`
			Col     int    `json:"col"`
			Stack   string `json:"stack"`
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192)).Decode(&req); err != nil {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		if clientLogCount.Add(1) <= 40 {
			appendAppLog(formatClientLog(req.Kind, req.Message, req.Source, req.Line, req.Col, req.Stack))
		}
		w.WriteHeader(http.StatusNoContent)
	})
}

// formatClientLog turns a page error into one readable log line.
func formatClientLog(kind, message, source string, line, col int, stack string) string {
	kind = strings.TrimSpace(strings.ToLower(kind))
	if kind != "rejection" {
		kind = "error"
	}
	message = oneLine(message, 300)
	source = oneLine(source, 200)
	text := "client " + kind + ": " + message
	if source != "" {
		text += " @ " + source
		if line > 0 {
			text += fmt.Sprintf(":%d", line)
			if col > 0 {
				text += fmt.Sprintf(":%d", col)
			}
		}
	}
	if frame := firstStackFrame(stack); frame != "" {
		text += " · at " + frame
	}
	return text
}

func oneLine(s string, max int) string {
	s = strings.Join(strings.Fields(strings.ReplaceAll(strings.ReplaceAll(s, "\r", " "), "\n", " ")), " ")
	if len(s) > max {
		s = s[:max] + "…"
	}
	return s
}

// firstStackFrame keeps the top stack frame of a JS stack trace, skipping the
// "TypeError: message" header line.
func firstStackFrame(stack string) string {
	fallback := ""
	for _, raw := range strings.Split(stack, "\n") {
		line := strings.TrimSpace(raw)
		if line == "" {
			continue
		}
		if strings.HasPrefix(line, "at ") || strings.HasPrefix(line, "@") || strings.Contains(line, ".js:") || strings.Contains(line, ".js?") {
			return oneLine(line, 160)
		}
		if fallback == "" && !strings.Contains(line, "Error") {
			fallback = line
		}
	}
	return oneLine(fallback, 160)
}

func tailText(path string, max int) string {
	raw, err := os.ReadFile(path)
	if err != nil || len(raw) == 0 {
		return ""
	}
	if len(raw) > max {
		raw = raw[len(raw)-max:]
		if i := strings.IndexByte(string(raw), '\n'); i >= 0 && i < len(raw)-1 {
			raw = raw[i+1:]
		}
	}
	return string(raw)
}

// buildCrashReport assembles the whole report as text.
func buildCrashReport() string {
	var b strings.Builder
	b.WriteString("Valvet crash report\r\n")
	b.WriteString("generated: " + time.Now().Format(time.RFC3339) + "\r\n")
	b.WriteString(fmt.Sprintf("app: v%d %s (%s %s/%s)\r\n", appVersion, appLabel, runtime.Version(), runtime.GOOS, runtime.GOARCH))
	if exe, err := os.Executable(); err == nil {
		b.WriteString("exe: " + exe + "\r\n")
	}
	b.WriteString("log: " + filepath.Join(valvetBase(), "valvet.log") + "\r\n")
	b.WriteString("\r\n=== system ===\r\n")
	for _, line := range sysInfoLines() {
		b.WriteString(line + "\r\n")
	}
	if extra := exitContext(); extra != "" {
		b.WriteString("exit context: " + extra + "\r\n")
	}
	b.WriteString("\r\n=== valvet.log (last " + fmt.Sprint(reportLogTail) + " chars) ===\r\n")
	if text := tailText(logFilePath(), reportLogTail); text != "" {
		b.WriteString(strings.ReplaceAll(text, "\n", "\r\n"))
	} else {
		b.WriteString("(no log yet)\r\n")
	}
	if prev := tailText(logFilePath()+".1", reportPrevTail); prev != "" {
		b.WriteString("\r\n=== valvet.log.1 (previous run, tail) ===\r\n")
		b.WriteString(strings.ReplaceAll(prev, "\n", "\r\n"))
	}
	events := recentCrashEvents()
	b.WriteString("\r\n=== Windows Application event log: Valvet / WebView2 crashes, last 48h ===\r\n")
	if len(events) == 0 {
		b.WriteString("(no matching events, or the event log could not be read)\r\n")
	} else {
		for _, ev := range events {
			b.WriteString(strings.ReplaceAll(ev, "\n", "\r\n") + "\r\n\r\n")
		}
	}
	return b.String()
}

// saveCrashReport writes the report next to the log and returns its path.
func saveCrashReport() (string, error) {
	dir := filepath.Join(valvetBase(), "reports")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return "", err
	}
	path := filepath.Join(dir, "valvet-report-"+time.Now().Format("20060102-150405")+".txt")
	if err := os.WriteFile(path, []byte(buildCrashReport()), 0o600); err != nil {
		return "", err
	}
	return path, nil
}
