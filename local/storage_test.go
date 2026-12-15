package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestFormatBytes(t *testing.T) {
	if formatBytes(0) != "0 B" {
		t.Fatal(formatBytes(0))
	}
	if !strings.Contains(formatBytes(3<<20), "MB") {
		t.Fatal(formatBytes(3 << 20))
	}
}

func TestDirSize(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "a.txt"), []byte("abcd"), 0o644); err != nil {
		t.Fatal(err)
	}
	if dirSize(dir) != 4 {
		t.Fatal(dirSize(dir))
	}
}

func TestStorageItemsAndPerItemClear(t *testing.T) {
	base := t.TempDir()
	home := t.TempDir()
	appdata := t.TempDir()
	t.Setenv("LOCALAPPDATA", base)
	t.Setenv("APPDATA", appdata)
	t.Setenv("HOME", home)
	dir := filepath.Join(base, "Valvet")
	write := func(rel string, size int) {
		path := filepath.Join(dir, rel)
		if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, make([]byte, size), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	write("cache/cache-a.json", 100)
	write("art/pic.png", 50)
	write("diagnostics/valvet-diagnostics-1.jsonl", 30)
	write("media/notify", 20)
	write("records.json", 40)
	write("replays/a.vrf", 70)

	find := func(view storageView, id string) storageItem {
		for _, item := range view.Items {
			if item.ID == id {
				return item
			}
		}
		t.Fatalf("item %q missing from storage view: %+v", id, view.Items)
		return storageItem{}
	}
	view := storageNow()
	if !view.OK || view.Label == "" {
		t.Fatalf("unexpected storage view: %+v", view)
	}
	if got := find(view, "cache"); got.Bytes != 100 || !got.Clearable {
		t.Fatalf("cache item = %+v", got)
	}
	if got := find(view, "art"); got.Bytes != 50 || !got.Clearable {
		t.Fatalf("art item = %+v", got)
	}
	if got := find(view, "diagnostics"); got.Bytes != 30 || got.Count != 1 || !got.Clearable {
		t.Fatalf("diagnostics item = %+v", got)
	}
	if got := find(view, "media"); got.Bytes != 20 || got.Clearable {
		t.Fatalf("media item = %+v", got)
	}
	if got := find(view, "history"); got.Bytes < 40 || got.Clearable {
		t.Fatalf("history item = %+v", got)
	}
	if got := find(view, "replays"); got.Bytes < 70 || got.Count != 1 || got.Clearable {
		t.Fatalf("replays item = %+v", got)
	}

	cleared := clearStorageItem("art")
	if cleared.Cleared == "" || cleared.Cleared == "Nothing to delete." {
		t.Fatalf("clear art message = %q", cleared.Cleared)
	}
	if _, err := os.Stat(filepath.Join(dir, "art")); !os.IsNotExist(err) {
		t.Fatal("art folder was not removed")
	}
	after := storageNow()
	if got := find(after, "art"); got.Bytes != 0 {
		t.Fatalf("art bytes after clear = %d", got.Bytes)
	}
	if got := find(after, "media"); got.Bytes != 20 {
		t.Fatalf("media was touched: %+v", got)
	}
	// Non-clearable categories must never delete user data.
	if res := clearStorageItem("history"); res.Cleared != "Nothing to delete there." {
		t.Fatalf("clear history = %q", res.Cleared)
	}
	if _, err := os.Stat(filepath.Join(dir, "records.json")); err != nil {
		t.Fatalf("history file removed: %v", err)
	}
}
