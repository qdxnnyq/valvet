//go:build windows

package main

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
)

// updateMaxBytes caps the downloaded installer. installUpdate reads one extra
// byte past this so a larger file is rejected instead of silently truncated.
const updateMaxBytes = 40 << 20

func installUpdate(raw, wantSHA string) error {
	wantSHA = normalizeSHA256(wantSHA)
	if !validSHA256(wantSHA) {
		return errors.New("update has no published checksum; download it from GitHub")
	}
	req, err := http.NewRequest(http.MethodGet, raw, nil)
	if err != nil {
		return err
	}
	if !allowedUpdateHost(req.URL.Hostname()) {
		return errors.New("update host not allowed")
	}
	req.Header.Set("User-Agent", "Valvet")
	res, err := updateClient().Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode >= 400 {
		return fmt.Errorf("download %d", res.StatusCode)
	}
	if res.Request != nil && res.Request.URL != nil && !allowedUpdateHost(res.Request.URL.Hostname()) {
		return errors.New("update host not allowed")
	}
	if res.ContentLength > updateMaxBytes {
		return errors.New("update file was too large")
	}
	next := filepath.Join(os.TempDir(), "Valvet-next.exe")
	_ = os.Remove(next)
	file, err := os.Create(next)
	if err != nil {
		return err
	}
	drop := func(cause error) error {
		_ = file.Close()
		_ = os.Remove(next)
		return cause
	}
	// Hash what is actually written, and read one byte past the cap so a
	// larger response fails instead of being truncated into a "valid" file.
	hasher := sha256.New()
	n, copyErr := io.Copy(io.MultiWriter(file, hasher), io.LimitReader(res.Body, updateMaxBytes+1))
	if copyErr != nil {
		return drop(copyErr)
	}
	if n > updateMaxBytes {
		return drop(errors.New("update file was too large"))
	}
	if err := file.Close(); err != nil {
		_ = os.Remove(next)
		return err
	}
	if n < 100000 {
		_ = os.Remove(next)
		return errors.New("update file looked empty")
	}
	got := hex.EncodeToString(hasher.Sum(nil))
	if subtle.ConstantTimeCompare([]byte(got), []byte(wantSHA)) != 1 {
		_ = os.Remove(next)
		return errors.New("update failed its checksum check; download it from GitHub")
	}
	head := make([]byte, 2)
	check, err := os.Open(next)
	if err != nil {
		return err
	}
	_, _ = check.Read(head)
	_ = check.Close()
	if string(head) != "MZ" {
		_ = os.Remove(next)
		return errors.New("update file was not an app")
	}
	current, err := os.Executable()
	if err != nil {
		return err
	}
	current, _ = filepath.Abs(current)
	script := filepath.Join(os.TempDir(), "valvet-update.cmd")
	body := strings.Join([]string{
		"@echo off",
		"ping 127.0.0.1 -n 3 >nul",
		":retry",
		fmt.Sprintf("move /Y \"%s\" \"%s\" >nul 2>&1", next, current),
		"if errorlevel 1 (",
		"  ping 127.0.0.1 -n 2 >nul",
		"  goto retry",
		")",
		fmt.Sprintf("start \"\" \"%s\"", current),
		"del /f /q \"%~f0\"",
		"",
	}, "\r\n")
	if err := os.WriteFile(script, []byte(body), 0o600); err != nil {
		return err
	}
	cmd := exec.Command("cmd", "/c", script)
	cmd.SysProcAttr = &syscall.SysProcAttr{
		HideWindow:    true,
		CreationFlags: 0x08000000,
	}
	return cmd.Start()
}
