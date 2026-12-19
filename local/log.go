package main

import (
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

var (
	logMu   sync.Mutex
	logLast = map[string]time.Time{}
)

// appLogMaxBytes caps valvet.log. Once it is reached the current file is kept
// as valvet.log.1 and a fresh log starts, so the log cannot grow forever.
const appLogMaxBytes = 256 << 10

func rotateAppLog(path string, maxBytes int64) {
	info, err := os.Stat(path)
	if err != nil || info.Size() < maxBytes {
		return
	}
	_ = os.Remove(path + ".1")
	_ = os.Rename(path, path+".1")
}

func logFilePath() string {
	dir := valvetBase()
	if dir == "" {
		return ""
	}
	return filepath.Join(dir, "valvet.log")
}

// appendAppLog writes one line to valvet.log with no repeat filtering.
func appendAppLog(msg string) {
	msg = strings.TrimSpace(msg)
	if msg == "" {
		return
	}
	logPath := logFilePath()
	if logPath == "" {
		return
	}
	logMu.Lock()
	defer logMu.Unlock()
	rotateAppLog(logPath, appLogMaxBytes)
	file, err := os.OpenFile(logPath, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return
	}
	defer file.Close()
	_, _ = file.WriteString(time.Now().Format(time.RFC3339) + " " + msg + "\n")
}

func appLog(msg string) {
	msg = strings.TrimSpace(msg)
	if msg == "" {
		return
	}
	logMu.Lock()
	if time.Since(logLast[msg]) < 10*time.Minute {
		logMu.Unlock()
		return
	}
	logLast[msg] = time.Now()
	logMu.Unlock()
	appendAppLog(msg)
}

func readAppLog() string {
	raw, err := os.ReadFile(filepath.Join(valvetBase(), "valvet.log"))
	if err != nil || len(raw) == 0 {
		return ""
	}
	if len(raw) > 12000 {
		raw = raw[len(raw)-12000:]
	}
	return string(raw)
}
