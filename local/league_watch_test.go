package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func watchTestDir(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))
	return dir
}

func TestLeagueWatchDoesNotReportTagAsRename(t *testing.T) {
	watchTestDir(t)
	now := time.Unix(1700000000, 0)
	friends := []leagueFriend{{Name: "Kai", Tag: "mid", Puuid: "p1", Online: true}}
	rows := leagueWatchTick(friends, nil, now)
	if len(rows) != 1 || rows[0].Name != "Kai" || rows[0].Tag != "mid" {
		t.Fatalf("first tick rows=%+v", rows)
	}
	// Same Riot ID on the next tick: no rename, only the "added" note stays.
	rows = leagueWatchTick(friends, nil, now.Add(time.Minute))
	for _, c := range rows[0].Changes {
		if c.Kind == "name" {
			t.Fatalf("unchanged friend reported renamed: %q", c.Text)
		}
	}
	// A real rename still shows both tagged names.
	renamed := []leagueFriend{{Name: "Kairo", Tag: "mid", Puuid: "p1", Online: true}}
	rows = leagueWatchTick(renamed, nil, now.Add(2*time.Minute))
	found := false
	for _, c := range rows[0].Changes {
		if c.Kind == "name" {
			if c.Text != "Name changed from Kai#mid to Kairo#mid" {
				t.Fatalf("rename text=%q", c.Text)
			}
			found = true
		}
	}
	if !found {
		t.Fatalf("rename not reported: %+v", rows[0].Changes)
	}
}

func TestLeagueWatchDropsSavedTagRename(t *testing.T) {
	dir := watchTestDir(t)
	st := leagueWatchState{Rows: []leagueWatchRow{{
		Key: "puuid:p1", Name: "Kai", Tag: "mid",
		Changes: []leagueWatchChange{
			{Kind: "name", Text: "Name changed from Kai to Kai#mid"},
			{Kind: "lp", Text: "Gained 20 LP"},
			{Kind: "name", Text: "Name changed from Old to Kai#mid"},
		},
	}}}
	b, err := json.Marshal(st)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "league-matches-watch.json"), b, 0o600); err != nil {
		t.Fatal(err)
	}
	got := readLeagueWatch()
	changes := got.Rows[0].Changes
	if len(changes) != 2 {
		t.Fatalf("changes=%+v", changes)
	}
	for _, c := range changes {
		if c.Kind == "name" && !strings.Contains(c.Text, "Old") {
			t.Fatalf("tag-only rename kept: %q", c.Text)
		}
	}
}
