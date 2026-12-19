package main

// Crash and exit logging. The app has no console window on Windows, so a
// panic or an unexpected stop used to leave nothing behind. Every panic the
// server can catch is written to valvet.log with its stack, and every
// intended exit records its reason, so a random close can be traced.

import (
	"fmt"
	"os"
	"runtime/debug"
	"strings"
	"sync"
	"time"
)

var (
	crashMu    sync.Mutex
	crashCount int
	runStarted = time.Now()
)

// crashLog records a recovered panic with the goroutine stack. Unlike appLog
// it never collapses repeats (each stack is unique) and is capped so a panic
// loop cannot fill the log.
func crashLog(where string, r any) {
	crashMu.Lock()
	if crashCount >= 20 {
		crashMu.Unlock()
		return
	}
	crashCount++
	crashMu.Unlock()
	appendAppLog(fmt.Sprintf("crash in %s: %v\n%s", where, r, debug.Stack()))
}

// exitLog records why the process is ending, together with the last window
// messages and the state of the WebView2 processes so a "window closed or
// WebView2 ended" line can be told apart from an engine crash.
func exitLog(where, why string) {
	if extra := exitContext(); extra != "" {
		why += " [" + extra + "]"
	}
	appendAppLog("exit (" + where + " after " + time.Since(runStarted).Round(time.Second).String() + "): " + why)
}

// startLog writes one line per launch so valvet.log shows the last run time.
func startLog() {
	appendAppLog("start v" + fmt.Sprint(appVersion) + " " + appLabel + " pid " + fmt.Sprint(os.Getpid()))
}

// crashLogWriter sends net/http's own recover output (handler panics) to
// valvet.log instead of stderr, which is invisible in a windowed build.
type crashLogWriter struct{}

func (crashLogWriter) Write(p []byte) (int, error) {
	msg := strings.TrimSpace(string(p))
	if msg != "" {
		appendAppLog("http: " + msg)
	}
	return len(p), nil
}
