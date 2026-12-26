package main

// Profile icon cache: the League client serves summoner icons from its own
// asset folder. The bytes fetched while it is open are kept next to the saved
// match history so the Profile page still shows the icon after the client is
// closed.

import (
	"os"
	"path/filepath"
	"strings"
)

const leagueIconPrefix = "/lol-game-data/assets/v1/profile-icons/"
const leagueIconMaxBytes = 3 << 20

// leagueIconName accepts only plain file names inside the profile-icons folder.
func leagueIconName(path string) (string, bool) {
	if !strings.HasPrefix(path, leagueIconPrefix) {
		return "", false
	}
	name := path[len(leagueIconPrefix):]
	if name == "" || len(name) > 80 || strings.Contains(name, "..") {
		return "", false
	}
	for _, r := range name {
		ok := r == '.' || r == '-' || r == '_' || (r >= '0' && r <= '9') || (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z')
		if !ok {
			return "", false
		}
	}
	return name, true
}

func leagueIconCachePath(path string) (string, bool) {
	name, ok := leagueIconName(path)
	if !ok {
		return "", false
	}
	return leagueSidePath("-icon-" + name), true
}

func leagueIconMime(path string) string {
	switch strings.ToLower(filepath.Ext(path)) {
	case ".png":
		return "image/png"
	case ".webp":
		return "image/webp"
	case ".svg":
		return "image/svg+xml"
	default:
		return "image/jpeg"
	}
}

// saveLeagueIcon stores one profile icon on disk, replacing it atomically.
func saveLeagueIcon(path string, body []byte) {
	p, ok := leagueIconCachePath(path)
	if !ok || len(body) == 0 || len(body) > leagueIconMaxBytes {
		return
	}
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		return
	}
	tmp := p + ".tmp"
	if err := os.WriteFile(tmp, body, 0o600); err != nil {
		return
	}
	_ = os.Rename(tmp, p)
}

// The rest of the client's game data (champion icons, skin tiles, ward skins,
// emotes, chromas) is cached the same way, under an "assets" folder next to
// the saved match history, so every picture the Loadout showed while the
// client was open keeps loading after it closes.

const leagueAssetPrefix = "/lol-game-data/assets/"
const leagueAssetMaxBytes = 6 << 20

// leagueAssetRel accepts only plain, image-file paths under the game-data
// folder and returns the relative path used for the cache.
func leagueAssetRel(path string) (string, bool) {
	if !strings.HasPrefix(path, leagueAssetPrefix) {
		return "", false
	}
	rel := path[len(leagueAssetPrefix):]
	if rel == "" || len(rel) > 220 {
		return "", false
	}
	parts := strings.Split(rel, "/")
	if len(parts) > 12 {
		return "", false
	}
	for _, part := range parts {
		if part == "" || len(part) > 90 || strings.HasPrefix(part, ".") {
			return "", false
		}
		for _, r := range part {
			ok := r == '.' || r == '-' || r == '_' || (r >= '0' && r <= '9') || (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z')
			if !ok {
				return "", false
			}
		}
	}
	switch strings.ToLower(filepath.Ext(rel)) {
	case ".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif":
		return rel, true
	}
	return "", false
}

func leagueAssetMime(path string) string {
	switch strings.ToLower(filepath.Ext(path)) {
	case ".png":
		return "image/png"
	case ".webp":
		return "image/webp"
	case ".svg":
		return "image/svg+xml"
	case ".gif":
		return "image/gif"
	default:
		return "image/jpeg"
	}
}

// leagueAssetCachePath maps a game-data asset path to its cache file. Profile
// icons keep their older flat "-icon-<name>" location.
func leagueAssetCachePath(path string) (string, bool) {
	if _, ok := leagueIconName(path); ok {
		return leagueIconCachePath(path)
	}
	rel, ok := leagueAssetRel(path)
	if !ok {
		return "", false
	}
	dir := filepath.Join(filepath.Dir(leagueSidePath("x")), "league-assets")
	return filepath.Join(dir, filepath.FromSlash(rel)), true
}

// saveLeagueAsset stores one asset on disk, replacing it atomically.
func saveLeagueAsset(path string, body []byte) {
	p, ok := leagueAssetCachePath(path)
	if !ok || len(body) == 0 || len(body) > leagueAssetMaxBytes {
		return
	}
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		return
	}
	tmp := p + ".tmp"
	if err := os.WriteFile(tmp, body, 0o600); err != nil {
		return
	}
	_ = os.Rename(tmp, p)
}

// readLeagueAsset returns the saved bytes for a game-data asset path.
func readLeagueAsset(path string) (mime string, body []byte, ok bool) {
	if mime, body, ok = readLeagueIcon(path); ok {
		return mime, body, true
	}
	p, valid := leagueAssetCachePath(path)
	if !valid {
		return "", nil, false
	}
	b, err := os.ReadFile(p)
	if err != nil || len(b) == 0 || len(b) > leagueAssetMaxBytes {
		return "", nil, false
	}
	return leagueAssetMime(path), b, true
}

// readLeagueIcon returns the saved icon bytes for a profile-icons path.
func readLeagueIcon(path string) (mime string, body []byte, ok bool) {
	p, valid := leagueIconCachePath(path)
	if !valid {
		return "", nil, false
	}
	b, err := os.ReadFile(p)
	if err != nil || len(b) == 0 || len(b) > leagueIconMaxBytes {
		return "", nil, false
	}
	return leagueIconMime(path), b, true
}
