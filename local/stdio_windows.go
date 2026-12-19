//go:build windows

package main

// The Windows build has no console, so anything written to stderr or stdout
// (a Go runtime fatal error, an unrecovered panic in any goroutine, the
// register dump after a fault in Go code) used to go nowhere. Both handles now
// point at %LOCALAPPDATA%\Valvet\stderr.log, so a hard crash leaves its stack
// behind for the crash report. The Go runtime looks up the std handles with
// GetStdHandle on every write, which is why SetStdHandle is enough. Faults on
// threads that are not running Go code are recorded by the unhandled
// exception filter in exception_windows.go, also into stderr.log.

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime/debug"
	"time"

	"golang.org/x/sys/windows"
)

func stderrLogPath() string {
	if base := valvetBase(); base != "" {
		return filepath.Join(base, "stderr.log")
	}
	return ""
}

func startStdioCapture() {
	// A crash in any goroutine then prints every goroutine's stack, not only
	// the crashing one, which is what tells a deadlock or a runaway loop apart
	// from a simple fault.
	debug.SetTraceback("all")
	path := stderrLogPath()
	if path == "" {
		return
	}
	rotateAppLog(path, appLogMaxBytes)
	f, err := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return
	}
	h := windows.Handle(f.Fd())
	_ = windows.SetStdHandle(windows.STD_OUTPUT_HANDLE, h)
	_ = windows.SetStdHandle(windows.STD_ERROR_HANDLE, h)
	os.Stdout = f
	os.Stderr = f
	fmt.Fprintf(f, "=== stderr capture started %s v%d %s pid %d ===\n", time.Now().Format(time.RFC3339), appVersion, appLabel, os.Getpid())
	startUnhandledExceptionLog()
}
