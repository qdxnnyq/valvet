package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const actSafetyCap = 900

var actClock struct {
	mu    sync.Mutex
	start time.Time
	end   time.Time
	at    time.Time
}

func rememberAct(start, end time.Time) {
	if start.IsZero() || end.IsZero() || !end.After(start) {
		return
	}
	actClock.mu.Lock()
	actClock.start = start
	actClock.end = end
	actClock.at = time.Now()
	actClock.mu.Unlock()
}

func knownAct() (time.Time, time.Time, bool) {
	actClock.mu.Lock()
	defer actClock.mu.Unlock()
	if actClock.start.IsZero() || time.Since(actClock.at) > 12*time.Hour {
		return time.Time{}, time.Time{}, false
	}
	return actClock.start, actClock.end, true
}

func stampMillis(ms int64, when string) int64 {
	if ms > 0 {
		if ms < 1_000_000_000_000 {
			ms *= 1000
		}
		return ms
	}
	if t, err := time.Parse(time.RFC3339, strings.TrimSpace(when)); err == nil {
		return t.UnixMilli()
	}
	return 0
}

func inAct(ms int64, when string) bool {
	start, _, ok := knownAct()
	if !ok {
		return true
	}
	got := stampMillis(ms, when)
	if got == 0 {
		return true
	}
	return got >= start.UnixMilli()
}

func trimActMatches(rows []recentMatch) []recentMatch {
	kept := rows[:0]
	for _, row := range rows {
		if inAct(row.Started, row.When) {
			kept = append(kept, row)
		}
	}
	rows = kept
	if len(rows) > actSafetyCap {
		rows = rows[:actSafetyCap]
	}
	return rows
}

type actBrief struct {
	Games int `json:"games"`
	Wins  int `json:"wins"`
}

func noteLastAct(rows []recentMatch) {
	start, _, ok := knownAct()
	if !ok {
		return
	}
	begin := start.Add(-75 * 24 * time.Hour).UnixMilli()
	floor := start.UnixMilli()
	games, wins := 0, 0
	for _, row := range rows {
		got := stampMillis(row.Started, row.When)
		if got == 0 || got < begin || got >= floor {
			continue
		}
		games++
		if row.Won != nil && *row.Won {
			wins++
		}
	}
	if games == 0 {
		return
	}
	dir := velvetBase()
	if dir == "" {
		return
	}
	path := filepath.Join(dir, "last-act.json")
	var prev actBrief
	if raw, err := os.ReadFile(path); err == nil {
		_ = json.Unmarshal(raw, &prev)
	}
	if prev.Games >= games {
		return
	}
	raw, err := json.Marshal(actBrief{Games: games, Wins: wins})
	if err != nil {
		return
	}
	_ = os.WriteFile(path, raw, 0o600)
}

func loadLastAct() (actBrief, bool) {
	var brief actBrief
	raw, err := os.ReadFile(filepath.Join(velvetBase(), "last-act.json"))
	if err != nil || json.Unmarshal(raw, &brief) != nil || brief.Games == 0 {
		return actBrief{}, false
	}
	return brief, true
}

func trimActRecords(rows []recordGame) []recordGame {
	kept := rows[:0]
	for _, row := range rows {
		if inAct(0, row.When) {
			kept = append(kept, row)
		}
	}
	rows = kept
	if len(rows) > actSafetyCap {
		rows = rows[:actSafetyCap]
	}
	return rows
}

func pollRecent(rows []recentMatch) []recentMatch {
	if len(rows) > 36 {
		rows = append([]recentMatch(nil), rows[:36]...)
	} else {
		rows = append([]recentMatch(nil), rows...)
	}
	for i := range rows {
		rows[i].Edges = nil
		rows[i].Buys = nil
	}
	return rows
}
