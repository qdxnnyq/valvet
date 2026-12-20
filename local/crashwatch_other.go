//go:build !windows

package main

// Non-Windows builds (the Linux test runner) keep the crash-report code
// compiling; the window, WebView2 and Windows event log pieces only exist on
// Windows.

import (
	"fmt"
	"runtime"
)

func noteWindowMsg(uintptr, uintptr, uintptr, uintptr) {}
func lastCloseNote() string                            { return "" }
func exitContext() string                              { return "" }
func lastExitContext() string                          { return "" }
func webviewDir() string                               { return "" }
func webviewNowLine() string                           { return "" }
func startWebviewWatch(string)                         {}
func recentCrashEvents() ([]string, error)             { return nil, nil }
func recentPowerEvents() ([]string, error)             { return nil, nil }
func webview2Version() string                          { return "n/a" }

func sysInfoLines() []string {
	return []string{
		"OS: " + runtime.GOOS + "/" + runtime.GOARCH,
		"Go: " + runtime.Version(),
	}
}

func procStatsLine() string {
	return fmt.Sprintf("goroutines=%d", runtime.NumGoroutine())
}
