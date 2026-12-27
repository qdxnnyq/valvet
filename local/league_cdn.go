package main

// CommunityDragon fallback for League pictures. The League client serves the
// same game-data assets locally; when the client is closed, or an asset was
// never cached while it was open, the app fetches the file from the public
// CommunityDragon mirror instead and caches it on disk next to the other
// League assets. No Riot key or login is involved.

import (
	"context"
	"io"
	"net/http"
	"strings"
	"time"
)

const leagueCDNBase = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/"

// leagueCDNURL turns a client game-data asset path
// ("/lol-game-data/assets/ASSETS/...") into the matching CommunityDragon URL.
// The mirror stores those paths in lower case.
func leagueCDNURL(path string) (string, bool) {
	rel, ok := leagueAssetRel(path)
	if !ok {
		return "", false
	}
	return leagueCDNBase + strings.ToLower(rel), true
}

// fetchLeagueCDN downloads one asset. Only allowlisted image paths inside the
// game-data folder can be fetched, and the response size is capped.
func fetchLeagueCDN(ctx context.Context, path string) (mime string, body []byte, ok bool) {
	u, valid := leagueCDNURL(path)
	if !valid {
		return "", nil, false
	}
	ctx, cancel := context.WithTimeout(ctx, 12*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return "", nil, false
	}
	req.Header.Set("User-Agent", "LOLVET")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", nil, false
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", nil, false
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, leagueAssetMaxBytes+1))
	if err != nil || len(data) == 0 || len(data) > leagueAssetMaxBytes {
		return "", nil, false
	}
	mime = resp.Header.Get("Content-Type")
	if !strings.HasPrefix(mime, "image/") {
		mime = leagueAssetMime(path)
	}
	return mime, data, true
}
