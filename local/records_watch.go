package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

type savedPing struct {
	ID   string `json:"id"`
	Text string `json:"text"`
	At   int64  `json:"at"`
}

type watchSeenFile struct {
	Last map[string]string `json:"last"`
}

var pingMu sync.Mutex

func watchSeenPath() string { return filepath.Join(velvetBase(), "watch-seen.json") }

func pingsPath() string { return filepath.Join(velvetBase(), "pings.json") }

func loadWatchSeen() watchSeenFile {
	var seen watchSeenFile
	raw, err := os.ReadFile(watchSeenPath())
	if err != nil || json.Unmarshal(raw, &seen) != nil || seen.Last == nil {
		seen.Last = map[string]string{}
	}
	return seen
}

func saveWatchSeen(seen watchSeenFile) {
	raw, err := json.Marshal(seen)
	if err != nil {
		return
	}
	_ = os.MkdirAll(velvetBase(), 0o755)
	_ = os.WriteFile(watchSeenPath(), raw, 0o644)
}

func loadPings() []savedPing {
	var rows []savedPing
	raw, err := os.ReadFile(pingsPath())
	if err != nil || json.Unmarshal(raw, &rows) != nil {
		return nil
	}
	return rows
}

func savePings(rows []savedPing) {
	raw, err := json.Marshal(rows)
	if err != nil {
		return
	}
	_ = os.MkdirAll(velvetBase(), 0o755)
	_ = os.WriteFile(pingsPath(), raw, 0o644)
}

func sawMatch(puuid, matchID string) bool {
	puuid = strings.ToLower(strings.TrimSpace(puuid))
	matchID = strings.ToLower(strings.TrimSpace(matchID))
	if puuid == "" || matchID == "" {
		return true
	}
	pingMu.Lock()
	defer pingMu.Unlock()
	seen := loadWatchSeen()
	prev := strings.ToLower(seen.Last[puuid])
	if prev == matchID {
		return true
	}
	first := prev == ""
	seen.Last[puuid] = matchID
	saveWatchSeen(seen)
	return first
}

func notePing(matchID, name, mapName string, finished int64) {
	matchID = strings.TrimSpace(matchID)
	name = strings.TrimSpace(name)
	mapName = strings.ReplaceAll(strings.TrimSpace(mapName), "|", " ")
	if matchID == "" || name == "" {
		return
	}
	text := name + "|" + mapName + "|" + strconv.FormatInt(finished, 10)
	pingMu.Lock()
	defer pingMu.Unlock()
	rows := append([]savedPing{{ID: matchID, Text: text, At: time.Now().Unix()}}, loadPings()...)
	if len(rows) > 20 {
		rows = rows[:20]
	}
	savePings(rows)
}

func recentPings() []string {
	pingMu.Lock()
	defer pingMu.Unlock()
	cutoff := time.Now().Add(-6 * time.Hour).Unix()
	out := []string{}
	for _, row := range loadPings() {
		if row.At < cutoff || row.ID == "" {
			continue
		}
		out = append(out, row.ID+"|"+row.Text)
		if len(out) >= 8 {
			break
		}
	}
	if len(out) == 0 {
		return nil
	}
	return out
}
