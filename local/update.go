package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

// appVersion is only the update counter, so older builds can still see a newer one.
// appLabel is the version people see. A small change adds 0.0.1. A big change bumps the minor or major.
const appVersion = 249
const appLabel = "1.10.25"

// updateMetaURL and updateReleasesURL are variables so tests can point them at
// a local server. Production code never overrides them.
var updateMetaURL = "https://raw.githubusercontent.com/qdxnnyq/valvet/main/version.json"
var updateReleasesURL = "https://api.github.com/repos/qdxnnyq/valvet/releases"

type updateOffer struct {
	Version int    `json:"version"`
	Name    string `json:"name,omitempty"`
	Label   string `json:"label,omitempty"`
	Notes   string `json:"notes"`
	URL     string `json:"url"`
	SHA256  string `json:"sha256,omitempty"`
	Current int    `json:"current"`
	Update  bool   `json:"update"`
	Error   string `json:"error,omitempty"`
}

// updateMaxBytes caps the downloaded installer. installUpdate reads one extra
// byte past this so a larger file is rejected instead of silently truncated.
const updateMaxBytes = 40 << 20

func validSHA256(value string) bool {
	value = strings.TrimSpace(value)
	if len(value) != 64 {
		return false
	}
	for _, c := range value {
		if !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')) {
			return false
		}
	}
	return true
}

func normalizeSHA256(value string) string {
	return strings.ToLower(strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(value), "sha256:")))
}

// releaseDigest accepts the GitHub release asset "digest" field.
func releaseDigest(value string) string {
	value = normalizeSHA256(value)
	if !validSHA256(value) {
		return ""
	}
	return value
}

func updateClient() *http.Client {
	return newHTTPClient(20 * time.Second)
}

func allowedUpdateHost(host string) bool {
	host = strings.ToLower(host)
	switch host {
	case "github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com", "github-releases.githubusercontent.com":
		return true
	default:
		return strings.HasSuffix(host, ".githubusercontent.com")
	}
}

func fetchUpdate(ctx context.Context, fresh bool) (updateOffer, error) {
	fileCh := make(chan struct {
		offer updateOffer
		err   error
	}, 1)
	relCh := make(chan struct {
		ver        int
		url, label string
		sha        string
		err        error
	}, 1)
	go func() {
		offer, err := fetchVersionFile(ctx)
		fileCh <- struct {
			offer updateOffer
			err   error
		}{offer, err}
	}()
	go func() {
		ver, url, label, sha, err := latestRelease(ctx, fresh)
		relCh <- struct {
			ver        int
			url, label string
			sha        string
			err        error
		}{ver, url, label, sha, err}
	}()
	fileRes := <-fileCh
	relRes := <-relCh

	offer := updateOffer{Current: appVersion, Label: appLabel}
	if fileRes.err == nil && fileRes.offer.Version > 0 {
		offer.Version = fileRes.offer.Version
		offer.Name = fileRes.offer.Name
		offer.Notes = fileRes.offer.Notes
		offer.URL = fileRes.offer.URL
		offer.SHA256 = releaseDigest(fileRes.offer.SHA256)
	}
	if relRes.err == nil && (relRes.ver > offer.Version || labelNewer(relRes.label, offer.Name)) {
		staleNotes := fileRes.err != nil || fileRes.offer.Version != relRes.ver
		if relRes.ver > 0 {
			offer.Version = relRes.ver
		}
		if relRes.label != "" {
			offer.Name = relRes.label
		}
		if relRes.url != "" {
			offer.URL = relRes.url
			// The checksum belongs to the release asset we just switched to.
			offer.SHA256 = releaseDigest(relRes.sha)
		}
		if staleNotes {
			offer.Notes = "A newer Valvet is on GitHub."
		}
	} else if relRes.err == nil && (relRes.ver > 0 || relRes.label != "") {
		// The raw version file can be served from a stale cache without its
		// checksum, so fill in whatever the release knows when the file is
		// missing it. Only do that when the release is the same version as the
		// offer: right after a tag is pushed, version.json names the next
		// version before GitHub's newest release is published, and borrowing
		// that older release's asset and digest would reinstall the old build.
		sameRelease := (relRes.ver > 0 && relRes.ver == offer.Version) ||
			(relRes.ver == 0 && relRes.label != "" && strings.EqualFold(relRes.label, offer.Name))
		if sameRelease && !validSHA256(offer.SHA256) {
			if digest := releaseDigest(relRes.sha); validSHA256(digest) {
				offer.SHA256 = digest
				if relRes.url != "" {
					offer.URL = relRes.url
				}
			}
		}
		if offer.Version <= 0 && relRes.ver > 0 {
			offer.Version = relRes.ver
		}
		if offer.Name == "" && relRes.label != "" {
			offer.Name = relRes.label
		}
	}
	if fileRes.err != nil && relRes.err != nil {
		return updateOffer{Current: appVersion, Label: appLabel}, fileRes.err
	}
	offer.Current = appVersion
	offer.Label = appLabel
	if offer.URL == "" && offer.Version > 0 {
		offer.URL = fmt.Sprintf("https://github.com/qdxnnyq/valvet/releases/download/v%d/Valvet.exe", offer.Version)
	}
	offer.Update = false
	newer := offer.Version > appVersion || labelNewer(offer.Name, appLabel)
	if newer {
		parsed, err := http.NewRequest(http.MethodGet, offer.URL, nil)
		if err == nil && allowedUpdateHost(parsed.URL.Hostname()) && validSHA256(offer.SHA256) {
			offer.Update = true
		} else if err != nil || !allowedUpdateHost(parsed.URL.Hostname()) {
			offer.URL = ""
		}
	}
	return offer, nil
}

func fetchVersionFile(ctx context.Context) (updateOffer, error) {
	offer := updateOffer{Current: appVersion}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, updateMetaURL+"?t="+fmt.Sprint(time.Now().UnixNano()), nil)
	if err != nil {
		return offer, err
	}
	req.Header.Set("User-Agent", "Valvet")
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Cache-Control", "no-cache")
	req.Header.Set("Pragma", "no-cache")
	res, err := updateClient().Do(req)
	if err != nil {
		return offer, err
	}
	defer res.Body.Close()
	if res.StatusCode >= 400 {
		return offer, fmt.Errorf("status %d", res.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return offer, err
	}
	if json.Unmarshal(body, &offer) != nil || offer.Version <= 0 {
		return updateOffer{Current: appVersion}, errors.New("bad version file")
	}
	offer.Current = appVersion
	offer.Label = appLabel
	return offer, nil
}

var releaseMu sync.Mutex
var releaseAt time.Time
var releaseVer int
var releaseURL string
var releaseLabel string
var releaseSHA string

func labelNewer(remote, local string) bool {
	parse := func(s string) (int, int, int, bool) {
		s = strings.TrimPrefix(strings.ToLower(strings.TrimSpace(s)), "v")
		var a, b, c int
		if _, err := fmt.Sscanf(s, "%d.%d.%d", &a, &b, &c); err != nil {
			return 0, 0, 0, false
		}
		return a, b, c, true
	}
	ra, rb, rc, rok := parse(remote)
	la, lb, lc, lok := parse(local)
	if !rok || !lok {
		return false
	}
	if ra != la {
		return ra > la
	}
	if rb != lb {
		return rb > lb
	}
	return rc > lc
}

func parseReleaseTag(tag string) (int, string) {
	tag = strings.TrimPrefix(strings.ToLower(strings.TrimSpace(tag)), "v")
	if n, err := strconv.Atoi(tag); err == nil {
		return n, ""
	}
	var a, b, c int
	if _, err := fmt.Sscanf(tag, "%d.%d.%d", &a, &b, &c); err == nil {
		return 0, fmt.Sprintf("%d.%d.%d", a, b, c)
	}
	return 0, ""
}

type releaseAsset struct {
	Name   string `json:"name"`
	URL    string `json:"browser_download_url"`
	Digest string `json:"digest"`
}

// releaseExe returns the Windows app asset and its published SHA-256 digest.
// Releases without a digest leave sha empty, and installUpdate then refuses
// to run the download.
func releaseExe(assets []releaseAsset) (url, sha string) {
	for _, item := range assets {
		isExe := strings.EqualFold(item.Name, "Valvet.exe") || strings.EqualFold(item.Name, "Velvet.exe")
		if !isExe {
			continue
		}
		if url == "" || strings.EqualFold(item.Name, "Valvet.exe") {
			url = item.URL
			sha = releaseDigest(item.Digest)
		}
	}
	return url, sha
}

func latestOne(ctx context.Context) (int, string, string, string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, updateReleasesURL+"/latest", nil)
	if err != nil {
		return 0, "", "", "", err
	}
	req.Header.Set("User-Agent", "Valvet")
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("Cache-Control", "no-cache")
	res, err := updateClient().Do(req)
	if err != nil {
		return 0, "", "", "", err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return 0, "", "", "", err
	}
	if res.StatusCode >= 400 {
		return 0, "", "", "", fmt.Errorf("status %d", res.StatusCode)
	}
	var rel struct {
		Tag    string         `json:"tag_name"`
		Name   string         `json:"name"`
		Draft  bool           `json:"draft"`
		Pre    bool           `json:"prerelease"`
		Assets []releaseAsset `json:"assets"`
	}
	if json.Unmarshal(body, &rel) != nil {
		return 0, "", "", "", errors.New("bad release")
	}
	if rel.Draft || rel.Pre {
		return 0, "", "", "", errors.New("no release")
	}
	tagVer, tagLabel := parseReleaseTag(rel.Tag)
	asset, sha := releaseExe(rel.Assets)
	if asset == "" {
		return 0, "", "", "", errors.New("no build")
	}
	label := tagLabel
	if label == "" {
		label = semverName(rel.Name)
	}
	if tagVer <= 0 && label == "" {
		return 0, "", "", "", errors.New("no release")
	}
	return tagVer, asset, label, sha, nil
}

func latestRelease(ctx context.Context, fresh bool) (int, string, string, string, error) {
	releaseMu.Lock()
	if !fresh && !releaseAt.IsZero() && time.Since(releaseAt) < 45*time.Second {
		ver, url, label, sha := releaseVer, releaseURL, releaseLabel, releaseSHA
		releaseMu.Unlock()
		if ver <= 0 && label == "" {
			return 0, "", "", "", errors.New("no release")
		}
		return ver, url, label, sha, nil
	}
	releaseMu.Unlock()
	if ver, url, label, sha, err := latestOne(ctx); err == nil && (ver > 0 || label != "") {
		releaseMu.Lock()
		releaseAt = time.Now()
		releaseVer = ver
		releaseURL = url
		releaseLabel = label
		releaseSHA = sha
		releaseMu.Unlock()
		return ver, url, label, sha, nil
	}
	cached := func() (int, string, string, string, bool) {
		releaseMu.Lock()
		defer releaseMu.Unlock()
		if releaseVer > 0 || releaseLabel != "" {
			return releaseVer, releaseURL, releaseLabel, releaseSHA, true
		}
		return 0, "", "", "", false
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, updateReleasesURL+"?per_page=30", nil)
	if err != nil {
		if v, u, l, sh, ok := cached(); ok {
			return v, u, l, sh, nil
		}
		return 0, "", "", "", err
	}
	req.Header.Set("User-Agent", "Valvet")
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("Cache-Control", "no-cache")
	res, err := updateClient().Do(req)
	if err != nil {
		// A short GitHub outage should not turn into "already up to date":
		// fall back to the last release this run of Valvet saw.
		if v, u, l, sh, ok := cached(); ok {
			return v, u, l, sh, nil
		}
		return 0, "", "", "", err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		if v, u, l, sh, ok := cached(); ok {
			return v, u, l, sh, nil
		}
		return 0, "", "", "", err
	}
	if res.StatusCode >= 400 {
		if v, u, l, sh, ok := cached(); ok {
			return v, u, l, sh, nil
		}
		return 0, "", "", "", fmt.Errorf("status %d", res.StatusCode)
	}
	var payload []struct {
		Tag    string         `json:"tag_name"`
		Name   string         `json:"name"`
		Draft  bool           `json:"draft"`
		Pre    bool           `json:"prerelease"`
		Assets []releaseAsset `json:"assets"`
	}
	if json.Unmarshal(body, &payload) != nil {
		return 0, "", "", "", errors.New("bad release")
	}
	ver, url, label, sha := 0, "", "", ""
	for _, rel := range payload {
		if rel.Draft || rel.Pre {
			continue
		}
		tagVer, tagLabel := parseReleaseTag(rel.Tag)
		if tagVer <= 0 || tagVer < ver {
			continue
		}
		asset, digest := releaseExe(rel.Assets)
		if asset == "" {
			continue
		}
		nextLabel := tagLabel
		if nextLabel == "" {
			nextLabel = semverName(rel.Name)
		}
		if tagVer > ver || label == "" {
			ver, url, label, sha = tagVer, asset, nextLabel, digest
		}
	}
	releaseMu.Lock()
	releaseAt = time.Now()
	releaseVer = ver
	releaseURL = url
	releaseLabel = label
	releaseSHA = sha
	releaseMu.Unlock()
	if ver <= 0 {
		if v, u, l, sh, ok := cached(); ok {
			return v, u, l, sh, nil
		}
		return 0, "", "", "", errors.New("no release")
	}
	return ver, url, label, sha, nil
}

func semverName(raw string) string {
	for _, part := range strings.Fields(raw) {
		part = strings.Trim(strings.TrimPrefix(strings.ToLower(part), "v"), ".,")
		var a, b, c int
		if _, err := fmt.Sscanf(part, "%d.%d.%d", &a, &b, &c); err == nil {
			return fmt.Sprintf("%d.%d.%d", a, b, c)
		}
	}
	return ""
}
