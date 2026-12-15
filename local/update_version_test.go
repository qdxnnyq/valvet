package main

import (
	"encoding/json"
	"fmt"
	"os"
	"testing"
)

// versionMetadataProblem checks version.json against the build's version
// constants. The release workflow writes version.json on main only after the
// GitHub release with its asset and checksum is live, so main must never name
// a version that cannot be downloaded yet: older builds pair the version file
// with the newest published release and would reinstall the old build. That
// leaves two valid states: the current release with a checksum, or the
// previous release while a new one is still being built.
func versionMetadataProblem(version int, label, name, url, sha string) string {
	if version > appVersion {
		return fmt.Sprintf("version.json version %d is ahead of appVersion %d: it must never advertise an unpublished build", version, appVersion)
	}
	validDigest := validSHA256(sha) && normalizeSHA256(sha) == sha
	if version < appVersion {
		if label == "" || label != name {
			return fmt.Sprintf("version.json label/name = %q/%q, want the same non-empty label", label, name)
		}
		wantURL := fmt.Sprintf("https://github.com/qdxnnyq/valvet/releases/download/v%d/Valvet.exe", version)
		if url != wantURL {
			return fmt.Sprintf("version.json URL = %q, want %q", url, wantURL)
		}
		if !validDigest {
			return fmt.Sprintf("version.json sha256 = %q, want lowercase 64 hex characters", sha)
		}
		return ""
	}
	if label != appLabel || name != appLabel {
		return fmt.Sprintf("version.json label/name = %q/%q, appLabel = %q", label, name, appLabel)
	}
	wantURL := fmt.Sprintf("https://github.com/qdxnnyq/valvet/releases/download/v%d/Valvet.exe", appVersion)
	if url != wantURL {
		return fmt.Sprintf("version.json URL = %q, want %q", url, wantURL)
	}
	if !validDigest {
		return fmt.Sprintf("version.json sha256 = %q, want lowercase 64 hex characters for the current version", sha)
	}
	return ""
}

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

	if problem := versionMetadataProblem(published.Version, published.Label, published.Name, published.URL, published.SHA256); problem != "" {
		t.Error(problem)
	}
}

func TestVersionMetadataNeverAdvertisesUnpublishedBuild(t *testing.T) {
	digest := "f1cf20324b3e86260b4013ec2c19dcd5ec1419f30a45c818bd6ef8dba02994c6"
	prev := appVersion - 1
	prevURL := fmt.Sprintf("https://github.com/qdxnnyq/valvet/releases/download/v%d/Valvet.exe", prev)
	curURL := fmt.Sprintf("https://github.com/qdxnnyq/valvet/releases/download/v%d/Valvet.exe", appVersion)
	nextURL := fmt.Sprintf("https://github.com/qdxnnyq/valvet/releases/download/v%d/Valvet.exe", appVersion+1)
	tests := []struct {
		name    string
		version int
		label   string
		other   string
		url     string
		sha     string
		wantBad bool
	}{
		{name: "current release", version: appVersion, label: appLabel, other: appLabel, url: curURL, sha: digest},
		{name: "current release without checksum", version: appVersion, label: appLabel, other: appLabel, url: curURL, sha: "", wantBad: true},
		{name: "previous release while building", version: prev, label: "1.0.0", other: "1.0.0", url: prevURL, sha: digest},
		{name: "previous release with wrong url", version: prev, label: "1.0.0", other: "1.0.0", url: curURL, sha: digest, wantBad: true},
		{name: "previous release without checksum", version: prev, label: "1.0.0", other: "1.0.0", url: prevURL, sha: "", wantBad: true},
		{name: "next release not yet published", version: appVersion + 1, label: "9.9.9", other: "9.9.9", url: nextURL, sha: digest, wantBad: true},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			problem := versionMetadataProblem(test.version, test.label, test.other, test.url, test.sha)
			if test.wantBad && problem == "" {
				t.Fatal("expected a problem, got none")
			}
			if !test.wantBad && problem != "" {
				t.Fatalf("unexpected problem: %s", problem)
			}
		})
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
