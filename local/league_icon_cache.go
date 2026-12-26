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
