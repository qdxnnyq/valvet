//go:build windows

package main

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"time"
)

type launchPref struct {
	Mode string `json:"mode"`
}

func valvetDir() string {
	return valvetBase()
}

func launchMode() string {
	raw, err := os.ReadFile(filepath.Join(valvetDir(), "launch.json"))
	if err != nil {
		return "off"
	}
	var pref launchPref
	if json.Unmarshal(raw, &pref) != nil {
		return "off"
	}
	switch pref.Mode {
	case "windows", "riot":
		return pref.Mode
	default:
		return "off"
	}
}

func setLaunchMode(mode string) string {
	switch mode {
	case "windows", "riot":
	default:
		mode = "off"
	}
	raw, _ := json.Marshal(launchPref{Mode: mode})
	_ = os.WriteFile(filepath.Join(valvetDir(), "launch.json"), raw, 0o600)
	exe, err := os.Executable()
	if err != nil {
		return mode
	}
	key := `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`
	if mode == "off" {
		runHidden("reg", "delete", key, "/v", "Valvet", "/f")
		runHidden("reg", "delete", key, "/v", "Velvet", "/f")
		return mode
	}
	runHidden("reg", "delete", key, "/v", "Velvet", "/f")
	// Quote the path: an install folder with spaces (C:\Program Files\...) breaks the Run entry otherwise.
	runHidden("reg", "add", key, "/v", "Valvet", "/t", "REG_SZ", "/d", `"`+exe+`" --autostart`, "/f")
	return mode
}

func runHidden(name string, args ...string) {
	cmd := exec.Command(name, args...)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	_ = cmd.Run()
}

// showFlagPath is where a manual launch leaves a note for an instance that is
// still waiting for Riot in the background, so it opens straight away.
func showFlagPath() string {
	return filepath.Join(valvetDir(), "show.flag")
}

// signalShowPending asks a waiting instance to open its window now.
func signalShowPending() {
	if err := os.MkdirAll(valvetDir(), 0o755); err != nil {
		return
	}
	_ = os.WriteFile(showFlagPath(), []byte("1"), 0o600)
}

func maybeWaitForRiot() {
	auto := false
	for _, arg := range os.Args[1:] {
		if arg == "--autostart" {
			auto = true
		}
	}
	if !auto || launchMode() != "riot" {
		return
	}
	// Riot may be opened hours after login, so wait up to 12 hours, wake early
	// when Valvet is launched by hand, and open anyway after that.
	waitForRiotOrShow(func() bool {
		_, _, err := readLockfile()
		return err == nil
	}, showFlagPath(), 12*time.Hour, 2*time.Second)
}
