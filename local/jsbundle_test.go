package main

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// TestJSBundleIsFresh guards the embedded js/app.js against going stale. It
// mirrors js/build.mjs (manifest order, CRLF normalisation, one blank line
// between modules) so the check works even where Node is not installed.
func TestJSBundleIsFresh(t *testing.T) {
	manifestRaw, err := os.ReadFile(filepath.Join("js", "manifest.json"))
	if err != nil {
		t.Fatal(err)
	}
	var manifest []string
	if err := json.Unmarshal(manifestRaw, &manifest); err != nil {
		t.Fatal(err)
	}
	if len(manifest) == 0 || manifest[0] != "i18n.js" {
		t.Fatalf("unexpected manifest order: %v", manifest)
	}
	var want bytes.Buffer
	for i, name := range manifest {
		raw, err := os.ReadFile(filepath.Join("js", name))
		if err != nil {
			t.Fatalf("manifest lists %s: %v", name, err)
		}
		code := strings.ReplaceAll(strings.ReplaceAll(string(raw), "\r\n", "\n"), "\r", "\n")
		code = strings.TrimRight(code, " \t\r\n") + "\n"
		if i > 0 {
			want.WriteString("\n")
		}
		want.WriteString(code)
	}
	got, err := os.ReadFile(filepath.Join("js", "app.js"))
	if err != nil {
		t.Fatalf("js/app.js missing: run `node js/build.mjs`")
	}
	norm := strings.ReplaceAll(strings.ReplaceAll(string(got), "\r\n", "\n"), "\r", "\n")
	if norm != want.String() {
		t.Fatalf("js/app.js is stale (%d bytes, sources build %d bytes): run `node js/build.mjs` and commit it", len(norm), want.Len())
	}
}
