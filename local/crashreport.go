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
	reportStdioHead = 14000
	reportStdioTail = 8000
)

var (
	logStartRe = regexp.MustCompile(`^(\S+) start v(\d+) (\S+) pid (\d+)$`)
	logExitRe  = regexp.MustCompile(`^(\S+) exit \(([^ )]+) after [^)]*\): (.*)$`)
	logAliveRe = regexp.MustCompile(`^(\S+) alive (\S+):`)
)

// logRun is one launch found in valvet.log, from its "start" line to the
// next "start" line or the end of the file.
type logRun struct {
	stamp, ver, label, pid string
	exited                 bool
	exitWhere, exitWhy     string
	last                   string
	lastAlive              string   // timestamp of the last heartbeat
	lastAliveFor           string   // "alive 1h2m3s" of the last heartbeat
	crashes                []string // "crash in ..." lines logged by this run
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
		if m := logExitRe.FindStringSubmatch(line); m != nil && !r.exited {
			r.exited = true
			r.exitWhere = m[2]
			r.exitWhy = m[3]
		}
		if m := logAliveRe.FindStringSubmatch(line); m != nil {
			r.lastAlive = m[1]
			r.lastAliveFor = "alive " + m[2]
		}
		if i := strings.Index(line, " crash in "); i > 0 && len(r.crashes) < 3 {
			head := line
			if j := strings.IndexByte(head, '\n'); j > 0 {
				head = head[:j]
			}
			r.crashes = append(r.crashes, oneLine(head[i+1:], 140))
		}
		if !strings.Contains(line, " crash in ") && len(r.crashes) > 0 && !hasStamp(line) {
			// stack trace continuation lines are not "last log line"
			continue
		}
		r.last = line
	}
	return runs
}

// hasStamp reports whether a log line starts with an RFC3339 timestamp
// (YYYY-MM-DDTHH:MM:SS). Continuation lines of a stack trace do not.
func hasStamp(line string) bool {
	if len(line) < 19 || line[4] != '-' || line[7] != '-' || line[10] != 'T' || line[13] != ':' || line[16] != ':' {
		return false
	}
	for _, i := range []int{0, 1, 2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 17, 18} {
		if line[i] < '0' || line[i] > '9' {
			return false
		}
	}
	return true
}

// closeSource pulls the human source out of an exit reason such as
// "window.Run returned after window: WM_CLOSE received (title-bar close button) at 12:00:00".
func closeSource(why string) (kind, source string) {
	lower := strings.ToLower(why)
	switch {
	case strings.Contains(lower, "closed on purpose: in-app close button"), strings.Contains(lower, "close from the in-app title bar button"):
		return "intentional", "the in-app close button"
	case strings.Contains(lower, "closed on purpose: tray menu"), strings.Contains(lower, "close from the tray menu"):
		return "intentional", "the tray menu → Close"
	case strings.Contains(lower, "closed on purpose: window close button"), strings.Contains(lower, "title-bar close button"):
		return "intentional", "the window close button (X)"
	case strings.Contains(lower, "closed on purpose: alt+f4"), strings.Contains(lower, "sc_close"):
		return "intentional", "Alt+F4, the window menu or the taskbar's Close window"
	case strings.Contains(lower, "closed via wm_close from outside"):
		return "intentional", "a WM_CLOSE message from another program or a script"
	case strings.Contains(lower, "windows is ending the session"), strings.Contains(lower, "windows session ending"),
		strings.Contains(lower, "wm_queryendsession"), strings.Contains(lower, "wm_endsession"):
		return "system", "Windows shut down, restarted or signed out"
	case strings.Contains(lower, "wm_close received"):
		return "intentional", "a close request (WM_CLOSE)"
	case strings.Contains(lower, "not a user close"), strings.Contains(lower, "webview2 browser process exited"), strings.Contains(lower, "browser#"):
		return "crash", "the WebView2 browser process exited — not a user close"
	}
	return "", ""
}

// classifyRun says how one run ended: kind is "intentional" (a person closed
// it), "system" (Windows shut down / signed out), "update", "uninstall",
// "handover" (a second copy started and handed over), "crash" (the process
// died: Go fatal error, native exception or WebView2 exit) or "notrace" (no
// exit line and no crash record: killed, power loss or hard shutdown).
func classifyRun(r logRun, stderrCrash, nextStart string) (kind, reason string) {
	if r.exited {
		where := r.exitWhere
		why := r.exitWhy
		switch where {
		case "update":
			return "update", "restarted into an update on purpose"
		case "uninstall":
			return "uninstall", "handed over to the uninstaller on purpose"
		case "main":
			if strings.Contains(why, "already running") || strings.Contains(why, "handed over") {
				return "handover", "a second copy started and handed over — not a close"
			}
		case "tray":
			return "intentional", "closed from the tray menu → Close"
		case "window":
			if k, src := closeSource(why); k != "" {
				if k == "crash" {
					return "crash", src + " (" + oneLine(why, 160) + ")"
				}
				return k, "closed via " + src
			}
			return "notrace", "window closed with no recorded close message (" + oneLine(why, 140) + ")"
		}
		return "intentional", "exit (" + where + "): " + oneLine(why, 140)
	}
	if stderrCrash != "" {
		return "crash", stderrCrash + " (in stderr.log; no exit line)"
	}
	if len(r.crashes) > 0 {
		return "crash", r.crashes[0] + " (no exit line)"
	}
	if r.lastAlive != "" {
		gap := ""
		if nextStart != "" {
			if a, errA := time.Parse(time.RFC3339, r.lastAlive); errA == nil {
				if b, errB := time.Parse(time.RFC3339, nextStart); errB == nil && b.After(a) {
					gap = " — next launch " + shortGap(b.Sub(a)) + " later"
				}
			}
		}
		return "notrace", "no exit line and no crash record — last heartbeat " + r.lastAliveFor + " at " + r.lastAlive + gap + "; the process was killed from outside, or the PC lost power or shut down hard"
	}
	return "notrace", "no exit line and no crash record — the process vanished"
}

func shortGap(d time.Duration) string {
	d = d.Round(time.Second)
	if d >= time.Hour {
		return fmt.Sprintf("%dh%dm%ds", int(d/time.Hour), int(d%time.Hour/time.Minute), int(d%time.Minute/time.Second))
	}
	if d >= time.Minute {
		return fmt.Sprintf("%dm%ds", int(d/time.Minute), int(d%time.Minute/time.Second))
	}
	return d.String()
}

// runVerdictLine renders one run's ending for the report and valvet.log.
func runVerdictLine(r logRun, stderrCrash, nextStart string) string {
	kind, reason := classifyRun(r, stderrCrash, nextStart)
	head := fmt.Sprintf("v%s %s pid %s started %s: ", r.ver, r.label, r.pid, r.stamp)
	switch kind {
	case "intentional", "system", "update", "uninstall", "handover":
		return head + "NOT A CRASH — " + reason
	case "crash":
		return head + "CRASH — " + reason
	}
	return head + "NO TRACE — " + reason
}

// verdictLines lists the last few finished runs in the log with their verdicts,
// oldest first. prevStderrCrash belongs to the run before this process only.
func verdictLines(text string, selfPid int, prevStderrCrash string) []string {
	runs := parseLogRuns(text)
	if len(runs) == 0 {
		return nil
	}
	selfIdx := -1
	for i := len(runs) - 1; i >= 0; i-- {
		if selfPid > 0 && runs[i].pid == fmt.Sprint(selfPid) {
			selfIdx = i
			break
		}
	}
	prevIdx := len(runs) - 1
	if selfIdx >= 0 {
		prevIdx = selfIdx - 1
	}
	end := len(runs)
	if selfIdx >= 0 {
		end = selfIdx // the current process is reported by currentRunLine
	}
	start := end - 3
	if start < 0 {
		start = 0
	}
	out := []string{}
	for i := start; i < end; i++ {
		next := ""
		if i+1 < len(runs) {
			next = runs[i+1].stamp
		}
		sc := ""
		if i == prevIdx {
			sc = prevStderrCrash
		}
		out = append(out, runVerdictLine(runs[i], sc, next))
	}
	return out
}

// currentRunLine says this process is alive and answering the request.
func currentRunLine() string {
	return fmt.Sprintf("v%d %s pid %d (this process): still running, alive %s", appVersion, appLabel, os.Getpid(), shortGap(time.Since(runStarted)))
}

// prevStderrCrash remembers the crash line found in stderr.log at launch,
// before the current run's capture replaced it.
var prevStderrCrash string

// previousStderrCrash looks at stderr.log as the previous run left it and
// returns the fatal error / panic / native exception line, if any.
func previousStderrCrash() string {
	p := stderrLogPath()
	if p == "" {
		return ""
	}
	raw, err := os.ReadFile(p)
	if err != nil || len(raw) == 0 {
		return ""
	}
	text := string(raw)
	if i := strings.LastIndex(text, "=== stderr capture started "); i > 0 {
		text = text[i:]
	}
	if len(text) > 2<<20 {
		text = text[:2<<20]
	}
	for _, rawLine := range strings.Split(text, "\n") {
		line := strings.TrimSpace(rawLine)
		if strings.HasPrefix(line, "fatal error:") || strings.HasPrefix(line, "panic:") || strings.HasPrefix(line, "throw:") {
			return oneLine(line, 180)
		}
		if i := strings.Index(line, " unhandled exception 0x"); i >= 0 {
			return oneLine("native "+line[i+1:], 180)
		}
	}
	return ""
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
	_, reason := classifyRun(r, prevStderrCrash, "")
	out += " — " + reason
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

// previousRunVerdict describes how the run before this process ended, whether
// that was a deliberate close or a crash, or returns "" when there is no
// earlier run in the log.
func previousRunVerdict() string {
	if logFilePath() == "" {
		return ""
	}
	runs := parseLogRuns(recentLogText(200000))
	self := os.Getpid()
	idx := -1
	for i := len(runs) - 1; i >= 0; i-- {
		if runs[i].pid == fmt.Sprint(self) {
			idx = i - 1
			break
		}
	}
	if idx < 0 {
		if len(runs) == 0 || (self > 0 && runs[len(runs)-1].pid == fmt.Sprint(self)) {
			return ""
		}
		idx = len(runs) - 1
	}
	return runVerdictLine(runs[idx], prevStderrCrash, runs[idx].stamp)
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
// the log always gets one plain line saying whether the last run was closed
// on purpose or died, so the question is answered without reading stacks.
func notePreviousRun() {
	if s := previousRunVerdict(); s != "" {
		appendAppLog("previous run: " + s)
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

// stdioReport returns the head and tail of a log file, skipping the tail
// when the whole file already fits in the head. A Go runtime crash prints the
// fatal error or panic line first and the goroutine stacks after it, so both
// ends are needed: the head names the cause, the tail shows how far it got.
func stdioReport(path string, headMax, tailMax int) (head, tail string) {
	raw, err := os.ReadFile(path)
	if err != nil || len(raw) == 0 {
		return "", ""
	}
	if len(raw) <= headMax {
		return string(raw), ""
	}
	h := string(raw[:headMax])
	if i := strings.LastIndexByte(h, '\n'); i > 0 {
		h = h[:i+1]
	}
	t := string(raw[len(raw)-tailMax:])
	if i := strings.IndexByte(t, '\n'); i >= 0 && i < len(t)-1 {
		t = t[i+1:]
	}
	return h, t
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
	b.WriteString("\r\n=== run verdicts (was the app closed on purpose or did it die, oldest first) ===\r\n")
	lines := verdictLines(recentLogText(200000), os.Getpid(), prevStderrCrash)
	if len(lines) == 0 {
		b.WriteString("(no earlier run in the log yet)\r\n")
	}
	for _, line := range lines {
		b.WriteString(strings.ReplaceAll(line, "\n", " ") + "\r\n")
	}
	if cur := currentRunLine(); cur != "" {
		b.WriteString(strings.ReplaceAll(cur, "\n", " ") + "\r\n")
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
		head, tail := stdioReport(p, reportStdioHead, reportStdioTail)
		if head != "" {
			b.WriteString("\r\n=== stderr.log (head; a Go runtime crash prints its fatal error or panic line first) ===\r\n")
			b.WriteString(strings.ReplaceAll(head, "\n", "\r\n"))
		}
		if tail != "" {
			b.WriteString("\r\n=== stderr.log (tail; the last goroutine stacks) ===\r\n")
			b.WriteString(strings.ReplaceAll(tail, "\n", "\r\n"))
		}
		if old, _ := stdioReport(p+".1", 4000, 1); old != "" {
			b.WriteString("\r\n=== stderr.log.1 (rotated previous run, head) ===\r\n")
			b.WriteString(strings.ReplaceAll(old, "\n", "\r\n"))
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
