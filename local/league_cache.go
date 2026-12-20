package main

// Offline cache for /api/league/state. Every fresh snapshot read while the
// League client is open is saved, stripped of volatile session fields, next
// to the saved match history. When the League client is closed the snapshot
// reader returns that saved copy (marked stale) so every League page keeps
// showing the latest real data, while Riot Client presence stays live.

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const leagueCacheVersion = 1

// leagueCachePath is the saved snapshot file. It sits next to the match
// history file, so VALVET_LEAGUE_DATA (tests) and LOCALAPPDATA both move it.
func leagueCachePath() string {
	base := leagueHistoryPath()
	if strings.HasSuffix(base, "league-matches.json") {
		return strings.TrimSuffix(base, "league-matches.json") + "league-snapshot.json"
	}
	return leagueSidePath("-snapshot")
}

// leagueSavedSnapshot is the on-disk shape: the stripped snapshot, the time
// the real read was saved and a signature of the stripped payload used to
// skip rewrites when nothing changed.
type leagueSavedSnapshot struct {
	Version  int            `json:"version"`
	Sig      string         `json:"sig"`
	CachedAt string         `json:"cachedAt"`
	Snapshot leagueSnapshot `json:"snapshot"`
}

// leagueCacheState remembers what this process last wrote so unchanged
// polls do not touch the disk.
var leagueCacheState struct {
	mu     sync.Mutex
	path   string
	sig    string
	writes int // cache files actually written by saveLeagueCache
}

// leagueCacheCopy removes every volatile field (per-poll timestamps, live
// session state, presence, friends and the live feed) and returns the stable
// part: You, Ranked, Masteries, LpLog, History, Stats, Insights, Rivals,
// Clutches, Highlights, Records, Queues, Watch and Level.
func leagueCacheCopy(snap leagueSnapshot) leagueSnapshot {
	snap.OK = false
	snap.Error = ""
	snap.RiotClient = false
	snap.LeagueOpen = false
	snap.Stale = false
	snap.CachedAt = ""
	snap.LiveRead = false
	snap.Now = 0
	snap.ReadAt = ""
	snap.PresenceAt = ""
	snap.PresenceFresh = false
	snap.Party = nil
	snap.Friends = nil
	snap.FriendsOnline = 0
	snap.Live = nil
	snap.Lobby = nil
	snap.ChampSelect = nil
	snap.Game = nil
	snap.Suggest = nil
	snap.Phase = ""
	snap.PhaseLabel = ""
	snap.QueueID = 0
	snap.Queue = ""
	snap.GameMode = ""
	snap.Map = ""
	snap.ModeLabel = ""
	if len(snap.History) > leagueMaxHistory {
		snap.History = snap.History[:leagueMaxHistory]
	}
	if snap.History == nil {
		snap.History = []leagueMatch{}
	}
	if snap.Queues == nil {
		snap.Queues = []leagueQueueInfo{}
	}
	return snap
}

// saveLeagueCache writes the stripped snapshot atomically (temp file then
// rename) unless the stable payload is unchanged. All errors are ignored: the
// cache is a convenience, never a reason for a poll to fail.
func saveLeagueCache(snap leagueSnapshot, cachedAt string) {
	clean := leagueCacheCopy(snap)
	payload, err := json.Marshal(clean)
	if err != nil {
		return
	}
	sum := sha256.Sum256(payload)
	sig := hex.EncodeToString(sum[:])
	path := leagueCachePath()

	leagueCacheState.mu.Lock()
	defer leagueCacheState.mu.Unlock()
	if leagueCacheState.path == path && leagueCacheState.sig == sig {
		return
	}
	if leagueCacheState.path != path {
		// First save for this file: keep the existing file when it already
		// holds exactly this snapshot.
		if old, err := os.ReadFile(path); err == nil {
			var prev leagueSavedSnapshot
			if json.Unmarshal(old, &prev) == nil && prev.Sig == sig {
				leagueCacheState.path, leagueCacheState.sig = path, sig
				return
			}
		}
	}
	file := leagueSavedSnapshot{Version: leagueCacheVersion, Sig: sig, CachedAt: cachedAt, Snapshot: clean}
	data, err := json.Marshal(file)
	if err != nil {
		return
	}
	if os.MkdirAll(filepath.Dir(path), 0o700) != nil {
		return
	}
	tmp := path + ".tmp"
	if os.WriteFile(tmp, data, 0o600) != nil {
		return
	}
	if os.Rename(tmp, path) != nil {
		_ = os.Remove(tmp)
		return
	}
	leagueCacheState.path, leagueCacheState.sig = path, sig
	leagueCacheState.writes++
}

// loadLeagueCache reads the saved snapshot. It returns the stripped snapshot
// and the RFC3339 time the real read was saved; ok is false when there is no
// usable cache.
func loadLeagueCache() (snap leagueSnapshot, cachedAt string, ok bool) {
	b, err := os.ReadFile(leagueCachePath())
	if err != nil {
		return leagueSnapshot{}, "", false
	}
	var saved leagueSavedSnapshot
	if json.Unmarshal(b, &saved) != nil {
		return leagueSnapshot{}, "", false
	}
	at := strings.TrimSpace(saved.CachedAt)
	if at == "" {
		return leagueSnapshot{}, "", false
	}
	if _, err := time.Parse(time.RFC3339, at); err != nil {
		return leagueSnapshot{}, "", false
	}
	// Strip again so an older or hand-edited file can never leak volatile
	// fields into a stale reply.
	return leagueCacheCopy(saved.Snapshot), at, true
}

// resetLeagueCacheState forgets the in-process write memo (tests).
func resetLeagueCacheState() {
	leagueCacheState.mu.Lock()
	leagueCacheState.path, leagueCacheState.sig, leagueCacheState.writes = "", "", 0
	leagueCacheState.mu.Unlock()
}

// leagueSideSave writes a small League payload (Store, Collection, flair)
// next to the saved matches, the same folder as the snapshot cache, so the
// page can show the last real read after the League client is closed. It
// returns the RFC3339 save time and whether the file was written.
func leagueSideSave(name string, v any) (string, bool) {
	if name == "" || strings.ContainsAny(name, `/\`) {
		return "", false
	}
	data, err := json.Marshal(v)
	if err != nil {
		return "", false
	}
	path := leagueSidePath("-" + name)
	if os.MkdirAll(filepath.Dir(path), 0o700) != nil {
		return "", false
	}
	tmp := path + ".tmp"
	if os.WriteFile(tmp, data, 0o600) != nil {
		return "", false
	}
	if os.Rename(tmp, path) != nil {
		_ = os.Remove(tmp)
		return "", false
	}
	return time.Now().UTC().Format(time.RFC3339), true
}

// leagueSideLoad reads a payload written by leagueSideSave. It returns the
// file's modification time as RFC3339 and whether a usable copy was found.
func leagueSideLoad(name string, v any) (string, bool) {
	if name == "" || strings.ContainsAny(name, `/\`) {
		return "", false
	}
	path := leagueSidePath("-" + name)
	b, err := os.ReadFile(path)
	if err != nil {
		return "", false
	}
	if json.Unmarshal(b, v) != nil {
		return "", false
	}
	at := time.Now().UTC().Format(time.RFC3339)
	if info, err := os.Stat(path); err == nil {
		at = info.ModTime().UTC().Format(time.RFC3339)
	}
	return at, true
}
