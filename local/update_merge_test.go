package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func withUpdateServer(t *testing.T, versionFile string, releases any) {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/version.json":
			_, _ = w.Write([]byte(versionFile))
		case "/releases/latest":
			if list, ok := releases.([]map[string]any); ok && len(list) > 0 {
				_ = json.NewEncoder(w).Encode(list[0])
				return
			}
			_ = json.NewEncoder(w).Encode(releases)
		case "/releases":
			_ = json.NewEncoder(w).Encode(releases)
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(srv.Close)
	oldMeta, oldRel := updateMetaURL, updateReleasesURL
	updateMetaURL = srv.URL + "/version.json"
	updateReleasesURL = srv.URL + "/releases"
	resetReleaseCache()
	t.Cleanup(func() {
		updateMetaURL, updateReleasesURL = oldMeta, oldRel
		resetReleaseCache()
	})
}

func resetReleaseCache() {
	releaseMu.Lock()
	releaseAt = time.Time{}
	releaseVer, releaseURL, releaseLabel, releaseSHA = 0, "", "", ""
	releaseMu.Unlock()
}

func releaseJSON(tag, name, digest string) map[string]any {
	asset := map[string]any{"name": "Valvet.exe", "browser_download_url": "https://github.com/qdxnnyq/valvet/releases/download/v999/Valvet.exe"}
	if digest != "" {
		asset["digest"] = digest
	}
	return map[string]any{
		"tag_name": tag, "name": name, "draft": false, "prerelease": false,
		"assets": []any{asset},
	}
}

const testDigest = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"

func TestFetchUpdatePrefersVersionFileWithChecksum(t *testing.T) {
	versionFile := fmt.Sprintf(`{"version":%d,"label":"9.9.9","name":"9.9.9","notes":"from file","url":"https://github.com/qdxnnyq/valvet/releases/download/v999/Valvet.exe","sha256":"%s"}`, appVersion+1, testDigest)
	withUpdateServer(t, versionFile, releaseJSON("v232", "Valvet 1.10.8", ""))

	offer, err := fetchUpdate(context.Background(), true)
	if err != nil {
		t.Fatal(err)
	}
	if !offer.Update || !validSHA256(offer.SHA256) || offer.SHA256 != testDigest {
		t.Fatalf("offer = %+v, want update with checksum", offer)
	}
	if offer.Notes != "from file" {
		t.Fatalf("notes = %q", offer.Notes)
	}
}

func TestFetchUpdateUsesReleaseDigestWhenReleaseIsNewer(t *testing.T) {
	versionFile := `{"version":232,"label":"1.10.8","name":"1.10.8","notes":"old","url":"https://github.com/qdxnnyq/valvet/releases/download/v232/Valvet.exe","sha256":"` + testDigest + `"}`
	withUpdateServer(t, versionFile, releaseJSON("v999", "Valvet 9.9.9", "sha256:"+testDigest))

	offer, err := fetchUpdate(context.Background(), true)
	if err != nil {
		t.Fatal(err)
	}
	if offer.Version != 999 || offer.Name != "9.9.9" {
		t.Fatalf("offer = %+v", offer)
	}
	if offer.SHA256 != testDigest {
		t.Fatalf("checksum = %q, want release asset digest", offer.SHA256)
	}
	if !offer.Update {
		t.Fatal("expected update to be offered")
	}
	if offer.Notes != "A newer Valvet is on GitHub." {
		t.Fatalf("notes = %q", offer.Notes)
	}
}

func TestFetchUpdateRefusesNewerReleaseWithoutDigest(t *testing.T) {
	versionFile := `{"version":232,"label":"1.10.8","name":"1.10.8","notes":"old","url":"https://github.com/qdxnnyq/valvet/releases/download/v232/Valvet.exe","sha256":"` + testDigest + `"}`
	withUpdateServer(t, versionFile, releaseJSON("v999", "Valvet 9.9.9", ""))

	offer, err := fetchUpdate(context.Background(), true)
	if err != nil {
		t.Fatal(err)
	}
	if offer.Update {
		t.Fatalf("update offered without a published checksum: %+v", offer)
	}
	if validSHA256(offer.SHA256) {
		t.Fatalf("stale checksum leaked into offer: %q", offer.SHA256)
	}
}

func TestFetchUpdateUsesReleaseDigestWhenStaleFileLacksChecksum(t *testing.T) {
	versionFile := fmt.Sprintf(`{"version":%d,"label":%q,"name":%q,"notes":"from stale file","url":"https://github.com/qdxnnyq/valvet/releases/download/v%d/Valvet.exe","sha256":""}`, appVersion+1, "9.9.9", "9.9.9", appVersion+1)
	withUpdateServer(t, versionFile, releaseJSON(fmt.Sprintf("v%d", appVersion+1), "Valvet 9.9.9", "sha256:"+testDigest))

	offer, err := fetchUpdate(context.Background(), true)
	if err != nil {
		t.Fatal(err)
	}
	if !offer.Update || offer.SHA256 != testDigest {
		t.Fatalf("offer = %+v, want update with release checksum", offer)
	}
	if offer.URL != "https://github.com/qdxnnyq/valvet/releases/download/v999/Valvet.exe" {
		t.Fatalf("url = %q", offer.URL)
	}
}

func TestFetchUpdateSameVersionIsNotAnUpdate(t *testing.T) {
	versionFile := fmt.Sprintf(`{"version":%d,"label":%q,"name":%q,"notes":"same","url":"https://github.com/qdxnnyq/valvet/releases/download/v%d/Valvet.exe","sha256":"%s"}`, appVersion, appLabel, appLabel, appVersion, testDigest)
	withUpdateServer(t, versionFile, releaseJSON(fmt.Sprintf("v%d", appVersion), "Valvet "+appLabel, "sha256:"+testDigest))

	offer, err := fetchUpdate(context.Background(), true)
	if err != nil {
		t.Fatal(err)
	}
	if offer.Update {
		t.Fatalf("same version offered as update: %+v", offer)
	}
}

func TestFetchUpdateDoesNotBorrowOlderReleaseWhileNewOneBuilds(t *testing.T) {
	// Right after a tag is pushed, version.json on main already names the next
	// version without a checksum while GitHub's newest release is still the
	// previous one. Borrowing that release's asset and digest would install the
	// old version again and leave the update bar showing.
	next := appVersion + 1
	versionFile := fmt.Sprintf(`{"version":%d,"label":"9.9.9","name":"9.9.9","notes":"from file","url":"https://github.com/qdxnnyq/valvet/releases/download/v%d/Valvet.exe","sha256":""}`, next, next)
	olderRelease := releaseJSON(fmt.Sprintf("v%d", appVersion), "Valvet "+appLabel, "sha256:"+testDigest)
	withUpdateServer(t, versionFile, olderRelease)

	offer, err := fetchUpdate(context.Background(), true)
	if err != nil {
		t.Fatal(err)
	}
	if offer.Version != next || offer.Name != "9.9.9" {
		t.Fatalf("offer = %+v, want the version file's newer version", offer)
	}
	if offer.Update {
		t.Fatalf("offered an update before its release exists: %+v", offer)
	}
	if offer.SHA256 != "" {
		t.Fatalf("checksum leaked from the older release: %q", offer.SHA256)
	}
	if want := fmt.Sprintf("https://github.com/qdxnnyq/valvet/releases/download/v%d/Valvet.exe", next); offer.URL != want {
		t.Fatalf("url = %q, want %q", offer.URL, want)
	}
}
