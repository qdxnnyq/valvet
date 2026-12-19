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
	"regexp"
	"runtime"
	"strings"
	"sync/atomic"
	"time"
)

var clientLogCount atomic.Int32

const (
	reportLogTail   = 60000
	reportPrevTail  = 12000
	reportStdioTail = 16000
)

var (
	logStartRe = regexp.MustCompile(`^(\S+) start v(\d+) (\S+) pid (\d+)$`)
	logExitRe  = regexp.MustCompile(`^\S+ exit \(`)
)

// logRun is one launch found in valvet.log, from its "start" line to the
// next "start" line or the end of the file.
type logRun struct {
	stamp, ver, label, pid string
	exited                 bool
	last                   string
}

func parseLogRuns(text string) []logRun {
	runs := []logRun{}
	for _, raw := range strings.Split(text, "\n") {
		line := strings.TrimSpace(raw)
		if line == "" {
			continue
		}
		if m := logStartRe.FindStringSubmatch(line); m != nil {
			runs = append(runs, logRun{stamp: m[1], ver: m[2], label: m[3], pid: m[4]})
			continue
		}
		if len(runs) == 0 {
			continue
		}
		r := &runs[len(runs)-1]
		if logExitRe.MatchString(line) {
			r.exited = true
		}
		r.last = line
	}
	return runs
}

// uncleanRun describes the last run before the current process that has no
// exit line, or returns "" when the last run ended with an exit line. It is
// what tells a silent death apart from a normal close on the next launch.
func uncleanRun(text string, selfPid int) string {
	runs := parseLogRuns(text)
	if n := len(runs); n > 0 && selfPid > 0 && runs[n-1].pid == fmt.Sprint(selfPid) {
		runs = runs[:n-1]
	}
	if len(runs) == 0 {
		return ""
	}
	r := runs[len(runs)-1]
	if r.exited {
		return ""
	}
	out := fmt.Sprintf("run started %s (v%s %s pid %s) ended without an exit line", r.stamp, r.ver, r.label, r.pid)
	if r.last != "" {
		when, msg := r.last, ""
		if i := strings.IndexByte(r.last, ' '); i > 0 {
			when, msg = r.last[:i], strings.TrimSpace(r.last[i+1:])
		}
		if msg != "" {
			out += fmt.Sprintf("; last log line %s: %s", when, oneLine(msg, 150))
		} else {
			out += "; last log line " + when
		}
	}
	return out
}

// recentLogText returns the tail of the previous and current log joined, so a
// run whose start line sits in valvet.log.1 is still seen whole.
func recentLogText(max int) string {
	p := logFilePath()
	if p == "" {
		return ""
	}
	prev, _ := os.ReadFile(p + ".1")
	cur, _ := os.ReadFile(p)
	text := string(prev) + string(cur)
	if len(text) > max {
		text = text[len(text)-max:]
		if i := strings.IndexByte(text, '\n'); i >= 0 && i < len(text)-1 {
			text = text[i+1:]
		}
	}
	return text
}

// previousRunLine reports whether the run before this process ended without
// an exit line.
func previousRunLine() string {
	if logFilePath() == "" {
		return ""
	}
	return uncleanRun(recentLogText(200000), os.Getpid())
}

// notePreviousRun is written once at launch, before this run's start line:
// if the previous run has no exit line, the log says so in plain words.
func notePreviousRun() {
	if s := previousRunLine(); s != "" {
		appendAppLog("previous " + s + " — the process was ended from outside or died hard (a normal close and caught crashes write an exit line)")
	}
}

// wevtBlock is one event from "wevtutil qe ... /f:text".
type wevtBlock struct {
	event, source, date string
	lines               []string
}

// parseWevtutil splits wevtutil's text output into events.
func parseWevtutil(text string) []wevtBlock {
	out := []wevtBlock{}
	text = strings.ReplaceAll(text, "\r\n", "\n")
	for _, raw := range strings.Split(text, "\n") {
		line := strings.TrimSpace(raw)
		if line == "" {
			continue
		}
		if strings.HasPrefix(line, "Event[") {
			out = append(out, wevtBlock{})
			continue
		}
		if len(out) == 0 {
			continue
		}
		b := &out[len(out)-1]
		b.lines = append(b.lines, line)
		switch {
		case strings.HasPrefix(line, "Event ID:"):
			b.event = strings.TrimSpace(strings.TrimPrefix(line, "Event ID:"))
		case strings.HasPrefix(line, "Source:"):
			b.source = strings.TrimSpace(strings.TrimPrefix(line, "Source:"))
		case strings.HasPrefix(line, "Date:"):
			b.date = strings.TrimSpace(strings.TrimPrefix(line, "Date:"))
		}
	}
	return out
}

// powerKind names the Windows System log events that explain a gap in
// valvet.log: the PC going to sleep, waking up, losing power or rebooting.
func powerKind(event string) string {
	switch strings.TrimSpace(event) {
	case "42":
		return "PC went to sleep (Kernel-Power 42)"
	case "107":
		return "PC woke from sleep (Kernel-Power 107)"
	case "41":
		return "unexpected power loss or reset (Kernel-Power 41)"
	case "6008":
		return "unexpected shutdown (EventLog 6008)"
	case "6005":
		return "Windows booted, event log started (EventLog 6005)"
	case "6006":
		return "Windows shut down, event log stopped (EventLog 6006)"
	}
	return "event " + event
}

// powerSummary turns System log events into short one-line entries.
func powerSummary(blocks []wevtBlock) []string {
	out := []string{}
	for _, b := range blocks {
		if b.event == "" {
			continue
		}
		when := b.date
		if len(when) >= 19 {
			when = when[:19]
		}
		out = append(out, "power: "+when+" "+powerKind(b.event))
	}
	return out
}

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
	if extra := lastExitContext(); extra != "" {
		b.WriteString("exit context: " + extra + "\r\n")
	}
	if s := previousRunLine(); s != "" {
		b.WriteString("previous " + s + "\r\n")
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
	if p := stderrLogPath(); p != "" {
		if text := tailText(p, reportStdioTail); text != "" {
			b.WriteString("\r\n=== stderr.log (tail; stderr and stdout of Valvet, where Go runtime crashes print) ===\r\n")
			b.WriteString(strings.ReplaceAll(text, "\n", "\r\n"))
		}
	}
	events, evErr := recentCrashEvents()
	b.WriteString("\r\n=== Windows Application event log: Valvet / WebView2 crashes, last 48h ===\r\n")
	switch {
	case evErr != nil:
		b.WriteString("(event log query failed: " + evErr.Error() + ")\r\n")
	case len(events) == 0:
		b.WriteString("(no Valvet / WebView2 crash events in the last 48h)\r\n")
	default:
		for _, ev := range events {
			b.WriteString(strings.ReplaceAll(ev, "\n", "\r\n") + "\r\n\r\n")
		}
	}
	power, powErr := recentPowerEvents()
	b.WriteString("\r\n=== Windows System event log: sleep / resume / power, last 48h ===\r\n")
	switch {
	case powErr != nil:
		b.WriteString("(event log query failed: " + powErr.Error() + ")\r\n")
	case len(power) == 0:
		b.WriteString("(no sleep, resume or power events in the last 48h)\r\n")
	default:
		for _, p := range power {
			b.WriteString(p + "\r\n")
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
