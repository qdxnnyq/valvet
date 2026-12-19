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
