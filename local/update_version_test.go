package main

import (
	"encoding/json"
	"fmt"
	"os"
	"testing"
)

func TestBuildVersionMatchesPublishedMetadata(t *testing.T) {
	data, err := os.ReadFile("../version.json")
	if err != nil {
		t.Fatal(err)
	}

	var published struct {
		Version int    `json:"version"`
		Label   string `json:"label"`
		Name    string `json:"name"`
		URL     string `json:"url"`
	}
	if err := json.Unmarshal(data, &published); err != nil {
		t.Fatal(err)
	}

	if published.Version != appVersion {
		t.Errorf("version.json version = %d, appVersion = %d", published.Version, appVersion)
	}
	if published.Label != appLabel || published.Name != appLabel {
		t.Errorf("version.json label/name = %q/%q, appLabel = %q", published.Label, published.Name, appLabel)
	}
	wantURL := fmt.Sprintf("https://github.com/qdxnnyq/valvet/releases/download/v%d/Valvet.exe", appVersion)
	if published.URL != wantURL {
		t.Errorf("version.json URL = %q, want %q", published.URL, wantURL)
	}
}
