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
		SHA256  string `json:"sha256"`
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
	// An empty sha256 is allowed only while a release is being built: the
	// release workflow fills it in after the asset is published, and the app
	// never offers an update until it is present. Any non-empty value must be
	// a lowercase 64-character hex digest.
	if published.SHA256 != "" && (!validSHA256(published.SHA256) || normalizeSHA256(published.SHA256) != published.SHA256) {
		t.Errorf("version.json sha256 = %q, want empty or lowercase 64 hex characters", published.SHA256)
	}
}

func TestReleaseExePicksDigestForValvetAsset(t *testing.T) {
	assets := []releaseAsset{
		{Name: "ValvetSetup.exe", URL: "https://github.com/o/r/releases/download/v1/ValvetSetup.exe", Digest: "sha256:aaaa"},
		{Name: "Valvet.exe", URL: "https://github.com/o/r/releases/download/v1/Valvet.exe", Digest: "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"},
	}
	url, sha := releaseExe(assets)
	if url != "https://github.com/o/r/releases/download/v1/Valvet.exe" {
		t.Fatalf("url = %q", url)
	}
	if sha != "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef" {
		t.Fatalf("sha = %q", sha)
	}
}

func TestReleaseExeWithoutDigestLeavesChecksumEmpty(t *testing.T) {
	assets := []releaseAsset{{Name: "Valvet.exe", URL: "https://github.com/o/r/releases/download/v1/Valvet.exe"}}
	url, sha := releaseExe(assets)
	if url == "" {
		t.Fatal("expected asset url")
	}
	if sha != "" {
		t.Fatalf("sha = %q, want empty", sha)
	}
}

func TestChecksumValidation(t *testing.T) {
	good := "f1cf20324b3e86260b4013ec2c19dcd5ec1419f30a45c818bd6ef8dba02994c6"
	if !validSHA256(good) || !validSHA256(normalizeSHA256("sha256:"+good)) || !validSHA256("  "+good+"\n") {
		t.Fatal("valid checksum rejected")
	}
	for _, bad := range []string{"", "abc", "zzcf20324b3e86260b4013ec2c19dcd5ec1419f30a45c818bd6ef8dba02994c6", good + "0"} {
		if validSHA256(bad) {
			t.Errorf("invalid checksum accepted: %q", bad)
		}
	}
	if got := releaseDigest("sha256:" + good); got != good {
		t.Errorf("releaseDigest = %q", got)
	}
	if got := releaseDigest("md5:1234"); got != "" {
		t.Errorf("releaseDigest(md5) = %q, want empty", got)
	}
}
