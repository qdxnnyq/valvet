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

func TestLatestReleaseKeepsLastGoodWhenGitHubFails(t *testing.T) {
	withUpdateServer(t, `{}`, releaseJSON("v999", "Valvet 9.9.9", "sha256:"+testDigest))
	ver, url, label, sha, err := latestRelease(context.Background(), true)
	if err != nil || ver != 999 || label != "9.9.9" || sha != testDigest || url == "" {
		t.Fatalf("warm lookup = %d %q %q %q %v", ver, url, label, sha, err)
	}
	// GitHub goes down and the cached entry is old enough that it must be
	// refreshed; the last good release is still returned instead of an error.
	releaseMu.Lock()
	releaseAt = time.Now().Add(-2 * time.Minute)
	releaseMu.Unlock()
	dead := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Error(w, "down", http.StatusBadGateway)
	}))
	defer dead.Close()
	updateReleasesURL = dead.URL + "/releases"
	ver, url, label, sha, err = latestRelease(context.Background(), true)
	if err != nil || ver != 999 || label != "9.9.9" || sha != testDigest || url == "" {
		t.Fatalf("fallback lookup = %d %q %q %q %v", ver, url, label, sha, err)
	}
}

func TestUpdateHandlerPostReportsWhyItCannotInstall(t *testing.T) {
	// Nothing published yet: the POST says up to date, not "couldn't check".
	withUpdateServer(t, `{"version":1,"label":"0.0.1","name":"0.0.1"}`, releaseJSON("v1", "Valvet 0.0.1", ""))
	mux := http.NewServeMux()
	registerToolsRoutes(mux, &riotClient{}, "test-token")
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/api/update", nil)
	req.Header.Set("X-Valvet-Token", "test-token")
	mux.ServeHTTP(rec, req)
	var upToDate struct {
		OK    bool   `json:"ok"`
		Error string `json:"error"`
	}
	if jsonErr := json.Unmarshal(rec.Body.Bytes(), &upToDate); jsonErr != nil {
		t.Fatalf("body %q: %v", rec.Body.String(), jsonErr)
	}
	if upToDate.OK || upToDate.Error != "Valvet is already up to date." {
		t.Fatalf("same-version POST = %+v", upToDate)
	}

	// A newer release without a checksum: not "already up to date".
	withUpdateServer(t, `{"version":999,"label":"9.9.9","name":"9.9.9"}`, releaseJSON("v999", "Valvet 9.9.9", ""))
	mux = http.NewServeMux()
	registerToolsRoutes(mux, &riotClient{}, "test-token")
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/api/update", nil)
	req.Header.Set("X-Valvet-Token", "test-token")
	mux.ServeHTTP(rec, req)
	var noChecksum struct {
		OK    bool   `json:"ok"`
		Error string `json:"error"`
	}
	if jsonErr := json.Unmarshal(rec.Body.Bytes(), &noChecksum); jsonErr != nil {
		t.Fatalf("body %q: %v", rec.Body.String(), jsonErr)
	}
	if noChecksum.OK || noChecksum.Error != "The update isn't ready yet. Try again in a minute, or download it from GitHub." {
		t.Fatalf("no-checksum POST = %+v", noChecksum)
	}

	// version.json already names the next version while the newest published
	// release is still the one the app is running: the POST must wait instead
	// of installing the older release again.
	next := appVersion + 1
	withUpdateServer(t,
		`{"version":`+fmt.Sprint(next)+`,"label":"9.9.9","name":"9.9.9","notes":"from file","url":"https://github.com/qdxnnyq/valvet/releases/download/v`+fmt.Sprint(next)+`/Valvet.exe","sha256":""}`,
		releaseJSON(fmt.Sprintf("v%d", appVersion), "Valvet "+appLabel, "sha256:"+testDigest))
	mux = http.NewServeMux()
	registerToolsRoutes(mux, &riotClient{}, "test-token")
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/api/update", nil)
	req.Header.Set("X-Valvet-Token", "test-token")
	mux.ServeHTTP(rec, req)
	var building struct {
		OK    bool   `json:"ok"`
		Error string `json:"error"`
	}
	if jsonErr := json.Unmarshal(rec.Body.Bytes(), &building); jsonErr != nil {
		t.Fatalf("body %q: %v", rec.Body.String(), jsonErr)
	}
	if building.OK || building.Error != "The update isn't ready yet. Try again in a minute, or download it from GitHub." {
		t.Fatalf("release-still-building POST = %+v", building)
	}
}
