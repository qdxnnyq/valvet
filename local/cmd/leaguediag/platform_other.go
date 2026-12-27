//go:build !windows

package main

import "runtime"

func osName() string { return runtime.GOOS }
func osArch() string { return runtime.GOARCH }

func leagueProcessLockfile() (port, password string, ok bool) {
	return "", "", false
}
