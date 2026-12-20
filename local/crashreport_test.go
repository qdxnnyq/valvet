package main

import (
	"os"
	"strings"
	"testing"
)

func TestFormatClientLogKeepsPlaceAndTopFrame(t *testing.T) {
	line := formatClientLog("error", "Cannot read properties of null\n(reading 'x')", "http://127.0.0.1:47823/", 12, 7, "TypeError: Cannot read properties of null\n    at paintFriends (app.js:12:7)\n    at render (app.js:40:1)")
	if !strings.HasPrefix(line, "client error: Cannot read properties of null (reading 'x') @ http://127.0.0.1:47823/:12:7") {
		t.Fatalf("unexpected line: %q", line)
	}
	if !strings.Contains(line, "at paintFriends (app.js:12:7)") {
		t.Fatalf("top stack frame missing: %q", line)
	}
	if got := formatClientLog("rejection", "boom", "", 0, 0, ""); got != "client rejection: boom" {
		t.Fatalf("rejection line = %q", got)
	}
	if got := formatClientLog("weird", strings.Repeat("x", 400), "", 0, 0, ""); !strings.HasPrefix(got, "client error: xxx") || len(got) > 330 {
		t.Fatalf("kind/length not capped: %d", len(got))
	}
}

func TestCrashReportBundlesLogAndSavesFile(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	appendAppLog("start v999 test pid 1")
	appendAppLog("window: WM_CLOSE received (test)")
	text := buildCrashReport()
	for _, want := range []string{"Valvet crash report", "=== system ===", "=== valvet.log", "start v999 test pid 1", "window: WM_CLOSE received (test)", "=== Windows Application event log"} {
		if !strings.Contains(text, want) {
			t.Fatalf("report missing %q", want)
		}
	}
	path, err := saveCrashReport()
	if err != nil {
		t.Fatalf("saveCrashReport: %v", err)
	}
	if !strings.Contains(path, "valvet-report-") || !strings.HasSuffix(path, ".txt") {
		t.Fatalf("unexpected report path %q", path)
	}
	raw, err := os.ReadFile(path)
	if err != nil || !strings.Contains(string(raw), "start v999 test pid 1") {
		t.Fatalf("saved report unreadable: %v", err)
	}
}

func TestStdioReportKeepsCrashHeadAndTail(t *testing.T) {
	path := t.TempDir() + string(os.PathSeparator) + "stderr.log"
	body := "fatal error: concurrent map writes\n" + strings.Repeat("goroutine stack line\n", 2000) + "last line\n"
	if err := os.WriteFile(path, []byte(body), 0o600); err != nil {
		t.Fatalf("write: %v", err)
	}
	head, tail := stdioReport(path, 400, 200)
	if !strings.HasPrefix(head, "fatal error: concurrent map writes") {
		t.Fatalf("head lost the fatal line: %q", head)
	}
	if !strings.HasSuffix(tail, "last line\n") {
		t.Fatalf("tail lost the end: %q", tail)
	}
	small := t.TempDir() + string(os.PathSeparator) + "small.log"
	if err := os.WriteFile(small, []byte("short\n"), 0o600); err != nil {
		t.Fatalf("write: %v", err)
	}
	head, tail = stdioReport(small, 400, 200)
	if head != "short\n" || tail != "" {
		t.Fatalf("small file = %q / %q", head, tail)
	}
}

func TestUncleanRunFindsRunWithoutExitLine(t *testing.T) {
	log := "2026-12-19T21:12:02+02:00 exit (update after 54m52s): restarting into the downloaded update\n" +
		"2026-12-19T21:12:04+02:00 start v273 1.10.49 pid 12468\n" +
		"2026-12-19T21:13:04+02:00 alive 1m0s: rss=85MB private=102MB handles=609 gdi=20 user=28 goroutines=24\n" +
		"2026-12-19T22:17:04+02:00 alive 1h5m0s: rss=96MB private=113MB handles=616 gdi=20 user=31 goroutines=21\n" +
		"2026-12-20T00:41:08+02:00 start v273 1.10.49 pid 12544\n" +
		"2026-12-20T00:41:09+02:00 window opened\n"
	got := uncleanRun(log, 12544)
	for _, want := range []string{
		"run started 2026-12-19T21:12:04+02:00 (v273 1.10.49 pid 12468) ended without an exit line",
		"last log line 2026-12-19T22:17:04+02:00: alive 1h5m0s:",
	} {
		if !strings.Contains(got, want) {
			t.Fatalf("uncleanRun missing %q in %q", want, got)
		}
	}
	if strings.Contains(got, "12544") {
		t.Fatalf("uncleanRun must skip the current process: %q", got)
	}
	clean := strings.Replace(log, "2026-12-19T22:17:04+02:00 alive", "2026-12-19T22:18:04+02:00 exit (window after 1h6m0s): window.Run returned after window: WM_CLOSE received\n2026-12-19T22:17:04+02:00 alive", 1)
	if got := uncleanRun(clean, 12544); got != "" {
		t.Fatalf("run with an exit line reported as unclean: %q", got)
	}
	if got := uncleanRun("2026-12-20T00:41:08+02:00 start v273 1.10.49 pid 12544\n", 12544); got != "" {
		t.Fatalf("first run reported as unclean: %q", got)
	}
}

func TestParseWevtutilAndPowerSummary(t *testing.T) {
	text := "Event[0]:\r\n  Log Name: System\r\n  Source: Microsoft-Windows-Kernel-Power\r\n  Date: 2026-12-19T22:17:05.123\r\n  Event ID: 42\r\n  Task: N/A\r\n  Level: Information\r\n  Description: \r\nThe system is entering sleep.\r\n\r\n" +
		"Event[1]:\r\n  Log Name: System\r\n  Source: Microsoft-Windows-Kernel-Power\r\n  Date: 2026-12-20T00:40:57.900\r\n  Event ID: 107\r\n  Description: \r\nThe system has resumed from sleep.\r\n"
	blocks := parseWevtutil(text)
	if len(blocks) != 2 {
		t.Fatalf("got %d blocks, want 2", len(blocks))
	}
	got := powerSummary(blocks)
	if len(got) != 2 || got[0] != "power: 2026-12-19T22:17:05 PC went to sleep (Kernel-Power 42)" || got[1] != "power: 2026-12-20T00:40:57 PC woke from sleep (Kernel-Power 107)" {
		t.Fatalf("powerSummary = %q", got)
	}
	crash := parseWevtutil("Event[0]:\r\n  Source: Application Error\r\n  Date: 2026-12-19T22:18:01.000\r\n  Event ID: 1000\r\n  Description: \r\nFaulting application name: Valvet.exe\r\nException code: 0xc0000005\r\n")
	if len(crash) != 1 || crash[0].event != "1000" || !strings.Contains(strings.Join(crash[0].lines, "\n"), "Valvet.exe") {
		t.Fatalf("crash block parsed wrong: %+v", crash)
	}
}

func TestClassifyRunSaysClosedOnPurposeOrWhyItDied(t *testing.T) {
	start := "2026-12-20T01:29:41+02:00 start v275 1.10.51 pid 100\n"
	beat := "2026-12-20T02:34:42+02:00 alive 1h5m1s: rss=96MB\n"
	cases := []struct {
		name     string
		log      string
		stderr   string
		next     string
		wantKind string
		want     []string
	}{
		{
			name:     "tray close is on purpose",
			log:      start + "2026-12-20T01:35:00+02:00 exit (tray after 5m19s): close requested with the window open [window: close from the tray menu at 01:35:00]\n",
			next:     "2026-12-20T03:00:00+02:00",
			wantKind: "intentional",
			want:     []string{"NOT A CRASH", "tray menu → Close"},
		},
		{
			name:     "X button is named",
			log:      start + "2026-12-20T01:35:00+02:00 exit (window after 5m19s): closed on purpose: window close button (X) [window: WM_CLOSE received (title-bar close button) at 01:35:00]\n",
			wantKind: "intentional",
			want:     []string{"NOT A CRASH", "window close button (X)"},
		},
		{
			name:     "alt+f4 is named",
			log:      start + "2026-12-20T01:35:00+02:00 exit (window after 5m19s): closed on purpose: Alt+F4 / window menu / taskbar Close window [window: WM_CLOSE received (Alt+F4 or window menu — Valvet was the foreground window) at 01:35:00]\n",
			wantKind: "intentional",
			want:     []string{"NOT A CRASH", "Alt+F4"},
		},
		{
			name:     "webview browser exit is a crash, not a close",
			log:      start + "2026-12-20T01:35:00+02:00 exit (window after 5m19s): window.Run returned after NOT a user close: WebView2 browser process exited (browser#9 exited 0xC0000005 (access violation)) [webview: browser#9 exited 0xC0000005 (access violation)]\n",
			wantKind: "crash",
			want:     []string{"CRASH", "not a user close", "0xC0000005"},
		},
		{
			name:     "windows shutdown is not a crash",
			log:      start + "2026-12-20T01:35:00+02:00 exit (window after 5m19s): Windows is ending the session (shutdown, restart or logoff) [window: WM_QUERYENDSESSION (Windows is asking apps to close: shutdown or restart) at 01:35:00]\n",
			wantKind: "system",
			want:     []string{"NOT A CRASH", "Windows shut down"},
		},
		{
			name:     "update restart is not a crash",
			log:      start + "2026-12-20T01:35:00+02:00 exit (update after 5m19s): restarting into the downloaded update\n",
			wantKind: "update",
			want:     []string{"NOT A CRASH", "update"},
		},
		{
			name:     "second copy handover is not a close",
			log:      start + "2026-12-20T01:30:00+02:00 exit (main after 1s): another Valvet is already running\n",
			wantKind: "handover",
			want:     []string{"NOT A CRASH", "handed over"},
		},
		{
			name:     "no exit line but a Go fatal error in stderr.log",
			log:      start + beat,
			stderr:   "fatal error: concurrent map writes",
			next:     "2026-12-20T03:00:00+02:00",
			wantKind: "crash",
			want:     []string{"CRASH", "fatal error: concurrent map writes", "no exit line"},
		},
		{
			name:     "no exit line, no crash, last heartbeat only",
			log:      start + beat,
			next:     "2026-12-20T05:40:48+02:00",
			wantKind: "notrace",
			want:     []string{"NO TRACE", "last heartbeat alive 1h5m1s at 2026-12-20T02:34:42+02:00", "next launch 3h6m6s later", "killed from outside"},
		},
	}
	for _, c := range cases {
		runs := parseLogRuns(c.log)
		if len(runs) != 1 {
			t.Fatalf("%s: parsed %d runs", c.name, len(runs))
		}
		kind, reason := classifyRun(runs[0], c.stderr, c.next)
		if kind != c.wantKind {
			t.Fatalf("%s: kind = %q (%s), want %q", c.name, kind, reason, c.wantKind)
		}
		line := runVerdictLine(runs[0], c.stderr, c.next)
		if !strings.Contains(line, "v275 1.10.51 pid 100") {
			t.Fatalf("%s: verdict line lost the run identity: %q", c.name, line)
		}
		for _, w := range c.want {
			if !strings.Contains(line, w) {
				t.Fatalf("%s: verdict %q missing %q", c.name, line, w)
			}
		}
	}
}

func TestVerdictLinesMarksOnlyThePreviousRunWithStderrCrash(t *testing.T) {
	log := "2026-12-19T21:12:04+02:00 start v274 1.10.50 pid 10\n" +
		"2026-12-19T21:20:00+02:00 exit (tray after 7m56s): close requested with the window open [window: close from the tray menu at 21:20:00]\n" +
		"2026-12-19T21:30:00+02:00 start v274 1.10.50 pid 11\n" +
		"2026-12-19T21:31:00+02:00 alive 1m0s: rss=80MB\n" +
		"2026-12-19T22:00:00+02:00 start v274 1.10.50 pid 12\n" +
		"2026-12-19T22:01:00+02:00 window opened\n"
	lines := verdictLines(log, 12, "fatal error: all goroutines are asleep")
	if len(lines) != 2 {
		t.Fatalf("got %d verdict lines: %q", len(lines), lines)
	}
	if !strings.Contains(lines[0], "NOT A CRASH") || strings.Contains(lines[0], "fatal error") {
		t.Fatalf("older run got the wrong verdict: %q", lines[0])
	}
	if !strings.Contains(lines[1], "CRASH") || !strings.Contains(lines[1], "fatal error: all goroutines are asleep") || !strings.Contains(lines[1], "pid 11") {
		t.Fatalf("previous run verdict wrong: %q", lines[1])
	}
	cur := currentRunLine()
	if !strings.Contains(cur, "still running") {
		t.Fatalf("currentRunLine = %q", cur)
	}
}
