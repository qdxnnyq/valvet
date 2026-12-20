//go:build windows

package main

// Crash watch for the Windows build. Three things make valvet.log useful when
// the window vanishes:
//   - every window message that can end the app (WM_CLOSE, WM_ENDSESSION,
//     WM_DESTROY) is logged with the time it arrived;
//   - the WebView2 processes that belong to Valvet (browser, renderer, gpu,
//     utility) are tracked from start to exit, and their exit codes are logged,
//     so a crashed browser process reads "exited 0xC0000005 (access violation)"
//     instead of "window closed or WebView2 ended";
//   - a heartbeat every minute shows the app was alive and how heavy it was.

import (
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

type wvProc struct {
	handle  windows.Handle
	kind    string
	started time.Time
}

var (
	wvMu          sync.Mutex
	wvDir         string
	wvTracked     = map[uint32]*wvProc{}
	wvBrowserExit string
	wvWatchOnce   sync.Once

	closeMu    sync.Mutex
	closeNotes []string
	closeSeen  = map[string]bool{}
)

// ---------- window close trail ----------

// noteClose logs a window event once and keeps it for the exit line.
func noteClose(key, text string) {
	closeMu.Lock()
	if closeSeen[key] {
		closeMu.Unlock()
		return
	}
	closeSeen[key] = true
	stamp := time.Now().Format("15:04:05")
	closeNotes = append(closeNotes, text+" at "+stamp)
	closeMu.Unlock()
	appendAppLog("window: " + text)
}

// noteWindowMsg records the window messages that mean the window is closing.
func noteWindowMsg(msg uintptr) { noteWindowMsgEx(0, msg, 0, 0) }

var (
	procGetCursorPos     = user32.NewProc("GetCursorPos")
	procGetForegroundWin = user32.NewProc("GetForegroundWindow")
)

// closeButtonHit reports whether the mouse cursor is over the title-bar close
// button (the top-right 44 CSS px square) of hwnd at the moment WM_CLOSE
// arrives. That tells a click on X apart from Alt+F4, the taskbar's "Close
// window" or WM_CLOSE sent by another program.
func closeButtonHit(hwnd uintptr) bool {
	if hwnd == 0 {
		return false
	}
	var pt struct{ X, Y int32 }
	if r, _, _ := procGetCursorPos.Call(uintptr(unsafe.Pointer(&pt))); r == 0 {
		return false
	}
	var rc rawRect
	if r, _, _ := procGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&rc))); r == 0 {
		return false
	}
	if pt.X < rc.Left || pt.X > rc.Right || pt.Y < rc.Top || pt.Y > rc.Bottom {
		return false
	}
	scale := int32(96)
	if dpi, _, _ := procGetDpiForWindow.Call(hwnd); dpi > 0 {
		scale = int32(dpi)
	}
	h := titleHeight * scale / 96
	w := 44 * scale / 96
	return pt.Y-rc.Top >= 0 && pt.Y-rc.Top < h && rc.Right-pt.X <= w
}

// noteWindowMsgEx is noteWindowMsg with the message parameters and the window
// handle, so the log can say where a close came from.
func noteWindowMsgEx(hwnd, msg, wp, lp uintptr) {
	switch msg {
	case 0x0010:
		src := "WM_CLOSE received (close request)"
		if closeButtonHit(hwnd) {
			src = "WM_CLOSE received (title-bar close button)"
		} else {
			fg, _, _ := procGetForegroundWin.Call()
			src = "WM_CLOSE received (Alt+F4, window menu, taskbar Close window, or another program; Valvet was not foreground)"
			if fg == hwnd {
				src = "WM_CLOSE received (Alt+F4 or window menu — Valvet was the foreground window)"
			}
		}
		noteClose("close", src)
	case 0x0112:
		// WM_SYSCOMMAND: SC_CLOSE is what Alt+F4, the system menu and the
		// taskbar's "Close window" send.
		if wp&0xFFF0 == 0xF060 {
			noteClose("scclose", "WM_SYSCOMMAND SC_CLOSE (Alt+F4, system menu Close, or taskbar Close window)")
		}
	case 0x0011:
		why := "shutdown or restart"
		if lp&0x40000000 != 0 {
			why = "critical shutdown (Windows is out of resources or a critical process ended)"
		} else if wp&1 != 0 {
			why = "logoff"
		} else if lp&1 != 0 {
			why = "application is being closed for an update/restart (ENDSESSION_CLOSEAPP)"
		}
		noteClose("queryendsession", "WM_QUERYENDSESSION (Windows is asking apps to close: "+why+")")
	case 0x0016:
		if wp == 0 {
			noteClose("endsession", "WM_ENDSESSION with wParam=0 (the session end was cancelled, Windows is NOT closing Valvet)")
		} else {
			noteClose("endsession", "WM_ENDSESSION (Windows is ending the session: shutdown, restart or logoff)")
		}
	case 0x0002:
		noteClose("destroy", "WM_DESTROY (window is being destroyed)")
	case 0x0082:
		noteClose("ncdestroy", "WM_NCDESTROY (window handle gone)")
	}
}

func lastCloseNote() string {
	closeMu.Lock()
	defer closeMu.Unlock()
	return strings.Join(closeNotes, "; ")
}

// exitContext is added to the exit line so it says what happened just before.
func exitContext() string {
	parts := []string{}
	if n := lastCloseNote(); n != "" {
		parts = append(parts, "window: "+n)
	}
	if w := webviewNowLine(); w != "" {
		parts = append(parts, "webview: "+w)
	}
	return strings.Join(parts, " · ")
}

// lastExitContext is for the crash report: only evidence that actually
// happened in this run (a close message or a WebView2 process exit), nothing
// while the app is simply running.
func lastExitContext() string {
	parts := []string{}
	if n := lastCloseNote(); n != "" {
		parts = append(parts, "window: "+n)
	}
	if w := webviewNowLine(); strings.Contains(w, "exited") {
		parts = append(parts, "webview: "+w)
	}
	return strings.Join(parts, " · ")
}

// ---------- WebView2 process watch ----------

func webviewDir() string {
	wvMu.Lock()
	defer wvMu.Unlock()
	return wvDir
}

// webviewNowLine summarises the tracked WebView2 processes.
func webviewNowLine() string {
	wvMu.Lock()
	defer wvMu.Unlock()
	parts := []string{}
	if wvBrowserExit != "" {
		parts = append(parts, wvBrowserExit)
	}
	if len(wvTracked) > 0 {
		pids := make([]uint32, 0, len(wvTracked))
		for pid := range wvTracked {
			pids = append(pids, pid)
		}
		sort.Slice(pids, func(i, j int) bool { return pids[i] < pids[j] })
		items := make([]string, 0, len(pids))
		for _, pid := range pids {
			p := wvTracked[pid]
			items = append(items, fmt.Sprintf("%s#%d", p.kind, pid))
		}
		parts = append(parts, strings.Join(items, " "))
	}
	return strings.Join(parts, " · ")
}

// exitCodeLabel spells out the exit codes WebView2 / Chromium processes use.
func exitCodeLabel(code uint32) string {
	if code == 0 {
		return "0 (normal exit)"
	}
	if code == 259 {
		return "259 (still running)"
	}
	names := map[uint32]string{
		0xC0000005: "access violation",
		0xC0000409: "stack buffer overrun / fail fast",
		0xC00000FD: "stack overflow",
		0xC0000374: "heap corruption",
		0xC0000006: "in-page I/O error",
		0xC0000017: "no memory",
		0xC000001D: "illegal instruction",
		0xC0000008: "invalid handle",
		0xC0000094: "integer divide by zero",
		0xC0000096: "privileged instruction",
		0xC0000420: "assertion failure",
		0x80000003: "breakpoint",
		0xE06D7363: "C++ exception",
		0xC0000135: "DLL not found",
		0xC0000139: "entry point not found",
		0xC000013A: "control-C / closed",
		0xC0000142: "DLL initialisation failed",
		0x40000015: "fatal application exit",
	}
	if name, ok := names[code]; ok {
		return fmt.Sprintf("0x%08X (%s)", code, name)
	}
	if code >= 0xC0000000 {
		return fmt.Sprintf("0x%08X (crash code)", code)
	}
	return fmt.Sprint(code)
}

// webviewKind reads the Chromium process type out of a command line.
func webviewKind(cmd string) string {
	kind := "browser"
	sub := ""
	for _, f := range strings.Fields(cmd) {
		f = strings.Trim(f, `"`)
		if strings.HasPrefix(f, "--type=") {
			kind = strings.ToLower(strings.TrimPrefix(f, "--type="))
		} else if strings.HasPrefix(f, "--utility-sub-type=") {
			sub = strings.TrimPrefix(f, "--utility-sub-type=")
		}
	}
	switch kind {
	case "gpu-process":
		return "gpu"
	case "utility":
		if sub != "" {
			parts := strings.Split(sub, ".")
			return "utility(" + parts[len(parts)-1] + ")"
		}
		return "utility"
	case "crashpad-handler":
		return "crashpad"
	case "":
		return "browser"
	}
	return kind
}

// isOurWebview checks whether a msedgewebview2.exe command line belongs to
// this Valvet instance: its WebView2 data folder, or its exe name.
func isOurWebview(cmd string) bool {
	lower := strings.ToLower(strings.ReplaceAll(cmd, "/", `\`))
	wvMu.Lock()
	dir := strings.ToLower(wvDir)
	wvMu.Unlock()
	if dir != "" && strings.Contains(lower, dir) {
		return true
	}
	if exe, err := os.Executable(); err == nil {
		name := strings.ToLower(filepath.Base(exe))
		if name != "" && strings.Contains(lower, "--webview-exe-name="+name) {
			return true
		}
	}
	return false
}

type unicodeString struct {
	Length        uint16
	MaximumLength uint16
	_             uint32
	Buffer        *uint16
}

var procNtQueryInformationProcess = syscall.NewLazyDLL("ntdll.dll").NewProc("NtQueryInformationProcess")

// processCommandLine reads another process's command line (Win 8.1+).
func processCommandLine(pid uint32) string {
	h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return ""
	}
	defer windows.CloseHandle(h)
	size := uint32(4096)
	for attempt := 0; attempt < 3; attempt++ {
		buf := make([]uint64, (size+7)/8)
		var ret uint32
		status, _, _ := procNtQueryInformationProcess.Call(
			uintptr(h), 60, // ProcessCommandLineInformation
			uintptr(unsafe.Pointer(&buf[0])), uintptr(size), uintptr(unsafe.Pointer(&ret)),
		)
		if status == 0 {
			us := (*unicodeString)(unsafe.Pointer(&buf[0]))
			if us.Length == 0 || us.Buffer == nil {
				return ""
			}
			return windows.UTF16ToString(unsafe.Slice(us.Buffer, int(us.Length)/2))
		}
		// STATUS_INFO_LENGTH_MISMATCH / STATUS_BUFFER_TOO_SMALL / STATUS_BUFFER_OVERFLOW
		if status == 0xC0000004 || status == 0xC0000023 || status == 0x80000005 {
			if ret > size {
				size = ret + 512
			} else {
				size *= 2
			}
			if size > 1<<20 {
				return ""
			}
			continue
		}
		return ""
	}
	return ""
}

// listOurWebviews returns the msedgewebview2.exe processes of this app.
func listOurWebviews() map[uint32]string {
	out := map[uint32]string{}
	snap, err := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return out
	}
	defer windows.CloseHandle(snap)
	var entry windows.ProcessEntry32
	entry.Size = uint32(unsafe.Sizeof(entry))
	for err = windows.Process32First(snap, &entry); err == nil; err = windows.Process32Next(snap, &entry) {
		name := windows.UTF16ToString(entry.ExeFile[:])
		if !strings.EqualFold(name, "msedgewebview2.exe") {
			continue
		}
		cmd := processCommandLine(entry.ProcessID)
		if cmd == "" || !isOurWebview(cmd) {
			continue
		}
		out[entry.ProcessID] = webviewKind(cmd)
	}
	return out
}

// webviewWatchLoop polls the WebView2 processes once every 1.5 s.
func webviewWatchLoop() {
	for {
		scanWebviewsOnce()
		time.Sleep(1500 * time.Millisecond)
	}
}

func scanWebviewsOnce() {
	// 1) Has anything we track ended? A held handle keeps the exit code valid.
	exited := []uint32{}
	codes := map[uint32]uint32{}
	wvMu.Lock()
	for pid, p := range wvTracked {
		var code uint32
		if err := windows.GetExitCodeProcess(p.handle, &code); err == nil && code != 259 {
			exited = append(exited, pid)
			codes[pid] = code
		}
	}
	wvMu.Unlock()
	for _, pid := range exited {
		wvMu.Lock()
		p := wvTracked[pid]
		delete(wvTracked, pid)
		code := codes[pid]
		line := ""
		if p.kind == "browser" {
			line = fmt.Sprintf("BROWSER process pid %d exited %s after %s — WebView2 is gone, the window closes with it", pid, exitCodeLabel(code), time.Since(p.started).Round(time.Second))
			wvBrowserExit = fmt.Sprintf("browser#%d exited %s", pid, exitCodeLabel(code))
		} else {
			crash := ""
			if code >= 0xC0000000 || code == 0x40000015 {
				crash = " — CRASHED"
			}
			line = fmt.Sprintf("%s pid %d exited %s after %s%s", p.kind, pid, exitCodeLabel(code), time.Since(p.started).Round(time.Second), crash)
		}
		wvMu.Unlock()
		if p != nil {
			_ = windows.CloseHandle(p.handle)
			appendAppLog("webview: " + line)
		}
	}
	// 2) New WebView2 processes that belong to us.
	for pid, kind := range listOurWebviews() {
		wvMu.Lock()
		_, known := wvTracked[pid]
		if known {
			wvMu.Unlock()
			continue
		}
		handle, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
		if err != nil {
			wvMu.Unlock()
			continue
		}
		wvTracked[pid] = &wvProc{handle: handle, kind: kind, started: time.Now()}
		wvMu.Unlock()
		appendAppLog(fmt.Sprintf("webview: %s pid %d started", kind, pid))
	}
}

func heartbeatLoop() {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	last := time.Now()
	for range ticker.C {
		now := time.Now()
		// Ticker ticks are dropped while the PC sleeps or the process is
		// frozen. A gap well past a minute is logged so the next crash report
		// shows suspend/resume around the time the window vanished.
		if gap := now.Sub(last); gap > 100*time.Second {
			appendAppLog(fmt.Sprintf("POWER/SUSPEND: heartbeat gap %s (PC went to sleep or Valvet was frozen between %s and %s)",
				gap.Round(time.Second), last.Format("15:04:05"), now.Format("15:04:05")))
		}
		last = now
		appendAppLog(fmt.Sprintf("alive %s: %s", time.Since(runStarted).Round(time.Second), procStatsLine()))
	}
}

// startWebviewWatch is called once the WebView2 window has been created.
func startWebviewWatch(dir string) {
	wvMu.Lock()
	wvDir = dir
	wvMu.Unlock()
	wvWatchOnce.Do(func() {
		logStartupEnvironment()
		appendAppLog("watch: WebView2 process watch on (data dir " + dir + ")")
		go heartbeatLoop()
		go webviewWatchLoop()
	})
}
