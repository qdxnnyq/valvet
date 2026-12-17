package main

import (
	"os"
	"time"
)

// waitForRiotOrShow is the wait used by the "Riot" startup mode. Valvet starts
// hidden at login and opens as soon as Riot's lockfile appears. A manual launch
// while it is waiting leaves flagPath behind, which opens it right away; the
// flag is removed so the next login waits again. After max it gives up and
// opens anyway, so Valvet never stays hidden forever.
func waitForRiotOrShow(lockReady func() bool, flagPath string, max, every time.Duration) bool {
	if flagPath != "" {
		_ = os.Remove(flagPath) // stale flag from an earlier session
	}
	deadline := time.Now().Add(max)
	for {
		if lockReady() {
			return true
		}
		if flagPath != "" {
			if _, err := os.Stat(flagPath); err == nil {
				_ = os.Remove(flagPath)
				return true
			}
		}
		if !time.Now().Before(deadline) {
			return false
		}
		time.Sleep(every)
	}
}
