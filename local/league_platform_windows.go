//go:build windows

package main

import (
	"context"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"golang.org/x/sys/windows/registry"
)

// leaguePlatformInstallDirs finds League folders outside the default
// C:\Riot Games location: the uninstall entries Riot registers and the first
// few drive letters, so an install on D:\Games\... is still picked up.
func leaguePlatformInstallDirs() []string {
	var out []string
	seen := map[string]bool{}
	add := func(dir string) {
		dir = strings.TrimSpace(strings.Trim(dir, `"`))
		if dir == "" {
			return
		}
		key := strings.ToLower(filepath.Clean(dir))
		if seen[key] {
			return
		}
		seen[key] = true
		out = append(out, dir)
	}
	keys := []string{
		`SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\Riot Game league_of_legends.live`,
		`SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\Riot Game league_of_legends`,
		`SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Riot Game league_of_legends.live`,
		`SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Riot Game league_of_legends`,
	}
	for _, root := range []registry.Key{registry.LOCAL_MACHINE, registry.CURRENT_USER} {
		for _, name := range keys {
			k, err := registry.OpenKey(root, name, registry.QUERY_VALUE)
			if err != nil {
				continue
			}
			if loc, _, err := k.GetStringValue("InstallLocation"); err == nil {
				add(loc)
			}
			if icon, _, err := k.GetStringValue("DisplayIcon"); err == nil {
				// DisplayIcon often points at the client executable or its folder.
				icon = strings.TrimSuffix(strings.Trim(icon, `"`), ",0")
				if strings.HasPrefix(strings.ToLower(filepath.Base(icon)), "leagueclient") {
					add(filepath.Dir(icon))
				}
			}
			_ = k.Close()
		}
	}
	for _, drive := range []string{`D:\`, `E:\`, `F:\`, `G:\`, `H:\`} {
		add(filepath.Join(drive, "Riot Games", "League of Legends"))
		add(filepath.Join(drive, "Games", "Riot Games", "League of Legends"))
		add(filepath.Join(drive, "Program Files", "Riot Games", "League of Legends"))
	}
	return out
}

var (
	leagueProcMu    sync.Mutex
	leagueProcAt    time.Time
	leagueProcPort  string
	leagueProcPass  string
	leagueProcReady bool
	leagueProcRe    = regexp.MustCompile(`--(app-port|remoting-auth-token)(?:=|\s+)(?:"([^"]+)"|(\S+))`)
)

// leagueProcessLockfile asks Windows for the running LeagueClientUx command
// line, which carries --app-port and --remoting-auth-token. It is the last
// resort when no lockfile can be found, e.g. for a moved or unusual install.
// The answer is cached for a few seconds and the helper window stays hidden.
func leagueProcessLockfile() (port, password string, ok bool) {
	leagueProcMu.Lock()
	if leagueProcReady && time.Since(leagueProcAt) < 10*time.Second {
		port, password, ok = leagueProcPort, leagueProcPass, leagueProcPass != ""
		leagueProcMu.Unlock()
		return port, password, ok
	}
	leagueProcMu.Unlock()

	p, pw := readLeagueProcessArgs()

	leagueProcMu.Lock()
	leagueProcAt = time.Now()
	leagueProcReady = true
	leagueProcPort, leagueProcPass = p, pw
	leagueProcMu.Unlock()
	return p, pw, pw != ""
}

func readLeagueProcessArgs() (port, password string) {
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "powershell", "-NoProfile", "-NonInteractive", "-Command",
		`Get-CimInstance Win32_Process -Filter "Name='LeagueClientUx.exe'" | Select-Object -First 1 -ExpandProperty CommandLine`)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	out, err := cmd.Output()
	if err != nil {
		return "", ""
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
	if port == "" || password == "" {
		return "", ""
	}
	if n, err := strconv.Atoi(port); err != nil || n <= 0 || n > 65535 {
		return "", ""
	}
	return port, password
}
