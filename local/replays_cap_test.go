package main

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestPruneReplaysDropsOldAndOversizedArchives(t *testing.T) {
	dir := t.TempDir()
	now := time.Date(2026, 6, 1, 12, 0, 0, 0, time.UTC)
	write := func(name string, size int, age time.Duration) savedReplay {
		path := filepath.Join(dir, name)
		if err := os.WriteFile(path, make([]byte, size), 0o600); err != nil {
			t.Fatal(err)
		}
		return savedReplay{Name: name, Bytes: int64(size), Saved: now.Add(-age).Format(time.RFC3339)}
	}
	old := write("old.vrf", 100, 100*24*time.Hour)
	fresh := write("fresh.vrf", 100, 30*time.Minute)
	a := write("a.vrf", 60, time.Hour)
	b := write("b.vrf", 60, 2*time.Hour)
	rows := []savedReplay{fresh, a, b, old}
	kept := pruneReplays(dir, rows, now, replayMaxBytes)
	for _, row := range kept {
		if row.Name == "old.vrf" {
			t.Fatal("expired replay was kept")
		}
	}
	if len(kept) != 3 {
		t.Fatalf("kept %d replays, want 3: %+v", len(kept), kept)
	}
	if _, err := os.Stat(filepath.Join(dir, "old.vrf")); !os.IsNotExist(err) {
		t.Fatal("expired replay file still on disk")
	}
	// 220 bytes of fresh replays against a 150 byte cap leaves only the 100
	// byte fresh.vrf; the oldest kept file is deleted from disk.
	capped := pruneReplays(dir, kept, now, 150)
	if len(capped) != 1 || capped[0].Name != "fresh.vrf" {
		t.Fatalf("capped replays = %+v, want only fresh.vrf", capped)
	}
	if _, err := os.Stat(filepath.Join(dir, "b.vrf")); !os.IsNotExist(err) {
		t.Fatal("oldest kept replay was not pruned for the size cap")
	}
	for i := 1; i < len(kept); i++ {
		if kept[i-1].Saved < kept[i].Saved {
			t.Fatalf("kept list is not newest-first: %+v", kept)
		}
	}
}
