//go:build windows

package main

import (
	"context"
	"os/exec"
	"regexp"
	"runtime"
	"strings"
	"syscall"
	"time"
)

func osName() string { return runtime.GOOS }
func osArch() string { return runtime.GOARCH }

var leagueProcRe = regexp.MustCompile(`--(app-port|remoting-auth-token)(?:=|\s+)(?:"([^"]+)"|(\S+))`)

// leagueProcessLockfile asks Windows for the running LeagueClientUx command
// line, which carries --app-port and --remoting-auth-token.
func leagueProcessLockfile() (port, password string, ok bool) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "powershell", "-NoProfile", "-NonInteractive", "-Command",
		`Get-CimInstance Win32_Process -Filter "Name='LeagueClientUx.exe'" | Select-Object -First 1 -ExpandProperty CommandLine`)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	out, err := cmd.Output()
	if err != nil {
		return "", "", false
	}
	for _, m := range leagueProcRe.FindAllStringSubmatch(string(out), -1) {
		val := m[2]
		if val == "" {
			val = m[3]
		}
		switch m[1] {
		case "app-port":
			port = val
		case "remoting-auth-token":
			password = val
		}
	}
	if strings.TrimSpace(port) == "" || strings.TrimSpace(password) == "" {
		return "", "", false
	}
	return port, password, true
}
