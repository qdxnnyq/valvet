package main

import (
	"encoding/base64"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestPruneDiagnosticsRemovesOnlyOldCaptureFiles(t *testing.T) {
	dir := t.TempDir()
	now := time.Date(2026, 6, 1, 12, 0, 0, 0, time.UTC)
	write := func(name string, age time.Duration) string {
		path := filepath.Join(dir, name)
		if err := os.WriteFile(path, []byte("{}\n"), 0o600); err != nil {
			t.Fatal(err)
		}
		stamp := now.Add(-age)
		if err := os.Chtimes(path, stamp, stamp); err != nil {
			t.Fatal(err)
		}
		return path
	}
	old := write("valvet-diagnostics-20260101-000000.000.jsonl", 40*24*time.Hour)
	fresh := write("valvet-diagnostics-20260530-000000.000.jsonl", 2*24*time.Hour)
	other := write("notes.jsonl", 90*24*time.Hour)

	pruneDiagnostics(dir, now, diagnosticKeepAge)

	if _, err := os.Stat(old); !os.IsNotExist(err) {
		t.Errorf("old capture file was not removed")
	}
	if _, err := os.Stat(fresh); err != nil {
		t.Errorf("fresh capture file was removed: %v", err)
	}
	if _, err := os.Stat(other); err != nil {
		t.Errorf("unrelated file was removed: %v", err)
	}
}

func TestRotateAppLogKeepsOnePreviousFile(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "valvet.log")
	if err := os.WriteFile(path, []byte("12345"), 0o600); err != nil {
		t.Fatal(err)
	}
	rotateAppLog(path, 4)
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatalf("log should have been rotated away")
	}
	if data, err := os.ReadFile(path + ".1"); err != nil || string(data) != "12345" {
		t.Fatalf("rotated log = %q, %v", data, err)
	}
	if err := os.WriteFile(path, []byte("ab"), 0o600); err != nil {
		t.Fatal(err)
	}
	rotateAppLog(path, 4)
	if data, err := os.ReadFile(path); err != nil || string(data) != "ab" {
		t.Fatalf("small log should not rotate: %q, %v", data, err)
	}
}

func TestVideoFileNameMatchesBytes(t *testing.T) {
	webm := []byte{0x1A, 0x45, 0xDF, 0xA3, 0, 0, 0, 0}
	mp4 := []byte{0, 0, 0, 8, 'f', 't', 'y', 'p'}
	if got := videoFileName("clip.mp4", webm); got != "clip.webm" {
		t.Errorf("webm bytes named %q", got)
	}
	if got := videoFileName("clip.webm", webm); got != "clip.webm" {
		t.Errorf("webm kept name %q", got)
	}
	if got := videoFileName("clip.webm", mp4); got != "clip.mp4" {
		t.Errorf("mp4 bytes named %q", got)
	}
	if got := videoFileName("valvet-round", webm); got != "valvet-round.webm" {
		t.Errorf("extensionless webm named %q", got)
	}
}

func TestSaveUserFileRejectsNonMedia(t *testing.T) {
	payload := base64.StdEncoding.EncodeToString([]byte("<html>not an image</html>"))
	if _, err := saveUserFile("x.png", "data:image/png;base64,"+payload, false, false); err == nil {
		t.Fatal("expected text payload to be rejected")
	}
	if _, err := saveUserFile("x.png", "not-a-data-url", false, false); err == nil {
		t.Fatal("expected missing data URL prefix to be rejected")
	}
}
