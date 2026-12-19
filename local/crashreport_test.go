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
