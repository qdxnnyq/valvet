package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestCalendarICSExportsAllDayEvents(t *testing.T) {
	now := time.Date(2026, 2, 10, 12, 0, 0, 0, time.UTC)
	events := []sportEvent{
		{Name: "VCT Kickoff, EMEA", Status: "ongoing", Dates: "Feb 6 – Mar 1", Prize: "$500,000", URL: "https://example.com/vct"},
		{Name: "Masters Bangkok", Status: "upcoming", Dates: "2026-03-01 - 2026-03-15"},
		{Name: "No dates yet", Status: "upcoming"},
	}
	ics := buildICS(events, now)
	for _, want := range []string{
		"BEGIN:VCALENDAR", "END:VCALENDAR", "BEGIN:VEVENT",
		"DTSTART;VALUE=DATE:20260206", "DTEND;VALUE=DATE:20260302",
		"SUMMARY:VCT Kickoff\\, EMEA", "TRIGGER:-P1D",
		"DTSTART;VALUE=DATE:20260301", "DTEND;VALUE=DATE:20260316",
	} {
		if !strings.Contains(ics, want) {
			t.Fatalf("calendar missing %q\n%s", want, ics)
		}
	}
	if strings.Contains(ics, "No dates yet") {
		t.Fatal("event without dates should be skipped")
	}
	start, end, ok := parseSportDateRange("Mar 1 - Mar 15", time.Date(2026, 2, 20, 0, 0, 0, 0, time.UTC))
	if !ok || start.Format("2006-01-02") != "2026-03-01" || end.Format("2006-01-02") != "2026-03-15" {
		t.Fatalf("range parse = %v %v %v", start, end, ok)
	}
}

func TestValidateWebhookURL(t *testing.T) {
	good := []string{"https://example.com/hook", "http://127.0.0.1:8123/valvet", "http://localhost:3000/x?y=1"}
	for _, raw := range good {
		if _, err := validateWebhookURL(raw); err != nil {
			t.Errorf("rejected %q: %v", raw, err)
		}
	}
	bad := []string{"", "ftp://example.com/x", "https://user:pass@example.com/x", "http://169.254.169.254/latest", "http://metadata.google.internal/x", "not a url"}
	for _, raw := range bad {
		if _, err := validateWebhookURL(raw); err == nil {
			t.Errorf("accepted %q", raw)
		}
	}
}

func TestSendWebhookPostsEventJSON(t *testing.T) {
	var got map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.Header.Get("Content-Type") != "application/json" {
			http.Error(w, "bad", http.StatusBadRequest)
			return
		}
		_ = json.NewDecoder(r.Body).Decode(&got)
		w.WriteHeader(http.StatusNoContent)
	}))
	defer srv.Close()
	if err := sendWebhook(context.Background(), srv.Client(), srv.URL, "match_ended", map[string]any{"map": "Ascent", "won": true}); err != nil {
		t.Fatal(err)
	}
	if got["event"] != "match_ended" || got["title"] != "Match ended" {
		t.Fatalf("payload = %#v", got)
	}
	data, _ := got["data"].(map[string]any)
	if data["map"] != "Ascent" {
		t.Fatalf("data = %#v", data)
	}
	fail := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { http.Error(w, "no", http.StatusBadGateway) }))
	defer fail.Close()
	if err := sendWebhook(context.Background(), fail.Client(), fail.URL, "test", nil); err == nil {
		t.Fatal("expected non-2xx to fail")
	}
}

func TestParseOCRScreenshot(t *testing.T) {
	fields := parseOCRScreenshot("VICTORY\nMap: Lotus\nAgent: Killjoy\n14 / 6 / 3\nACS 265\nHeadshot 32%")
	want := map[string]any{"map": "Lotus", "agent": "Killjoy", "result": "win", "kills": 14, "deaths": 6, "assists": 3, "acs": 265, "hs": 32}
	for key, value := range want {
		if fields[key] != value {
			t.Errorf("%s = %#v, want %#v (all: %#v)", key, fields[key], value, fields)
		}
	}
	if got := parseOCRScreenshot("DEFEAT on Icebox with Jett\nKills 9 Deaths 12 Assists 1\nACS 140"); got["map"] != "Icebox" || got["agent"] != "Jett" || got["kills"] != 9 || got["deaths"] != 12 || got["result"] != "loss" {
		t.Fatalf("loose parse = %#v", got)
	}
	if got := parseOCRScreenshot(""); len(got) != 0 {
		t.Fatalf("empty text = %#v", got)
	}
}

func TestBackupCreateRestoreUndoAndRotate(t *testing.T) {
	root := t.TempDir()
	base := filepath.Join(root, "base")
	prefs := filepath.Join(root, "prefs")
	if err := os.MkdirAll(base, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(prefs, 0o700); err != nil {
		t.Fatal(err)
	}
	records := filepath.Join(base, "records.json")
	settings := filepath.Join(prefs, "settings.json")
	if err := os.WriteFile(records, []byte(`[{"id":"one"}]`), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(settings, []byte(`{"valvet-theme":"rose"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	store := backupStore{Base: base, Prefs: prefs, Root: filepath.Join(base, "backups")}
	now := time.Date(2026, 3, 1, 10, 0, 0, 0, time.UTC)
	first, err := store.Create("manual", now, true)
	if err != nil {
		t.Fatal(err)
	}
	if len(first.Files) != 2 || first.Bytes == 0 {
		t.Fatalf("first backup = %#v", first)
	}
	if err := os.WriteFile(records, []byte(`[{"id":"two"}]`), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(settings, []byte(`{"valvet-theme":"night"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Restore(first.Name, now.Add(time.Minute)); err != nil {
		t.Fatal(err)
	}
	gotRecords, _ := os.ReadFile(records)
	gotSettings, _ := os.ReadFile(settings)
	if string(gotRecords) != `[{"id":"one"}]` || !strings.Contains(string(gotSettings), "rose") {
		t.Fatalf("restore left %s / %s", gotRecords, gotSettings)
	}
	if len(store.List()) != 2 {
		t.Fatalf("expected original + safety snapshot, got %#v", store.List())
	}
	if _, err := store.Undo(now.Add(2 * time.Minute)); err != nil {
		t.Fatal(err)
	}
	gotRecords, _ = os.ReadFile(records)
	if string(gotRecords) != `[{"id":"two"}]` {
		t.Fatalf("undo left %s", gotRecords)
	}
	for i := 0; i < backupKeep+3; i++ {
		if _, err := store.Create("auto", now.Add(time.Duration(i+1)*time.Hour), true); err != nil {
			t.Fatal(err)
		}
	}
	if rows := store.List(); len(rows) > backupKeep {
		t.Fatalf("rotation kept %d snapshots", len(rows))
	}
	if _, err := store.Restore("../../etc", now); err == nil {
		t.Fatal("path traversal snapshot name should be rejected")
	}
}

func TestSyncEncryptDecryptAndMerge(t *testing.T) {
	plain := []byte(`{"records":[{"id":"abc"}],"settings":{"valvet-theme":"rose"}}`)
	env, err := encryptSync(plain, "correct horse", 1000)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(env.Ciphertext, "records") || strings.Contains(env.Ciphertext, "rose") {
		t.Fatal("ciphertext leaked plaintext")
	}
	out, err := decryptSync(env, "correct horse")
	if err != nil || string(out) != string(plain) {
		t.Fatalf("roundtrip = %s, %v", out, err)
	}
	if _, err := decryptSync(env, "wrong passphrase"); err == nil {
		t.Fatal("wrong passphrase decrypted")
	}
	tampered := env
	tampered.Ciphertext = "x" + tampered.Ciphertext
	if _, err := decryptSync(tampered, "correct horse"); err == nil {
		t.Fatal("tampered ciphertext decrypted")
	}
	if _, err := encryptSync(plain, "short", 1000); err == nil {
		t.Fatal("short passphrase accepted")
	}

	local := syncPayload{
		Version:  1,
		Records:  []json.RawMessage{json.RawMessage(`{"id":"1","map":"Ascent"}`), json.RawMessage(`{"id":"2","map":"Bind"}`)},
		Settings: map[string]string{"valvet-theme": "rose", "valvet-locale": "en-US", "other": "ignore"},
	}
	remote := syncPayload{
		Version:  1,
		Records:  []json.RawMessage{json.RawMessage(`{"id":"2","map":"Bind"}`), json.RawMessage(`{"id":"3","map":"Haven"}`)},
		Settings: map[string]string{"valvet-theme": "night", "valvet-new": "on"},
	}
	merged, added, changedSettings := mergeSyncPayload(local, remote)
	if len(merged.Records) != 3 || added != 1 {
		t.Fatalf("records = %d added = %d", len(merged.Records), added)
	}
	if merged.Settings["valvet-theme"] != "night" || merged.Settings["valvet-locale"] != "en-US" || merged.Settings["valvet-new"] != "on" || merged.Settings["other"] != "" {
		t.Fatalf("settings = %#v", merged.Settings)
	}
	if changedSettings != 2 {
		t.Fatalf("changedSettings = %d", changedSettings)
	}
}
