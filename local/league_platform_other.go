//go:build !windows

package main

// leaguePlatformInstallDirs lists League install folders found through
// Windows-specific sources (registry, extra drives). Nothing to add elsewhere.
func leaguePlatformInstallDirs() []string { return nil }

// leagueProcessLockfile reads the League client's port and password from the
// running LeagueClientUx process. Only Windows exposes the process command line.
func leagueProcessLockfile() (port, password string, ok bool) { return "", "", false }
