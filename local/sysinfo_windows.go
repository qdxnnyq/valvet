//go:build windows

package main

// Machine and process details for the crash log and crash report: Windows
// build, WebView2 runtime version, memory, and a one-line heartbeat of the
// app process so a sudden stop shows what the process looked like before it.

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"os/exec"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

var (
	kernel32                  = syscall.NewLazyDLL("kernel32.dll")
	user32Info                = syscall.NewLazyDLL("user32.dll")
	procGlobalMemoryStatusEx  = kernel32.NewProc("GlobalMemoryStatusEx")
	procGetProcessHandleCount = kernel32.NewProc("GetProcessHandleCount")
	procGetGuiResources       = user32Info.NewProc("GetGuiResources")
)

type memoryStatusEx struct {
	Length               uint32
	MemoryLoad           uint32
	TotalPhys            uint64
	AvailPhys            uint64
	TotalPageFile        uint64
	AvailPageFile        uint64
	TotalVirtual         uint64
	AvailVirtual         uint64
	AvailExtendedVirtual uint64
}

type processMemoryCountersEx struct {
	CB                         uint32
	PageFaultCount             uint32
	PeakWorkingSetSize         uintptr
	WorkingSetSize             uintptr
	QuotaPeakPagedPoolUsage    uintptr
	QuotaPagedPoolUsage        uintptr
	QuotaPeakNonPagedPoolUsage uintptr
	QuotaNonPagedPoolUsage     uintptr
	PagefileUsage              uintptr
	PeakPagefileUsage          uintptr
	PrivateUsage               uintptr
}

func regString(root registry.Key, path, name string) string {
	k, err := registry.OpenKey(root, path, registry.QUERY_VALUE)
	if err != nil {
		return ""
	}
	defer k.Close()
	val, _, err := k.GetStringValue(name)
	if err != nil {
		return ""
	}
	return strings.TrimSpace(val)
}

func windowsBuildLine() string {
	const key = `SOFTWARE\Microsoft\Windows NT\CurrentVersion`
	k, err := registry.OpenKey(registry.LOCAL_MACHINE, key, registry.QUERY_VALUE)
	if err != nil {
		return "Windows (version unknown)"
	}
	defer k.Close()
	product, _, _ := k.GetStringValue("ProductName")
	display, _, _ := k.GetStringValue("DisplayVersion")
	build, _, _ := k.GetStringValue("CurrentBuild")
	ubr, _, _ := k.GetIntegerValue("UBR")
	parts := []string{}
	if product != "" {
		parts = append(parts, product)
	}
	if display != "" {
		parts = append(parts, display)
	}
	if build != "" {
		if ubr > 0 {
			parts = append(parts, build+"."+fmt.Sprint(ubr))
		} else {
			parts = append(parts, build)
		}
	}
	if len(parts) == 0 {
		return "Windows (version unknown)"
	}
	return strings.Join(parts, " ")
}

// webview2Version reads the installed WebView2 Evergreen runtime version.
func webview2Version() string {
	const guid = `{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}`
	paths := []struct {
		root registry.Key
		path string
	}{
		{registry.LOCAL_MACHINE, `SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\` + guid},
		{registry.LOCAL_MACHINE, `SOFTWARE\Microsoft\EdgeUpdate\Clients\` + guid},
		{registry.CURRENT_USER, `SOFTWARE\Microsoft\EdgeUpdate\Clients\` + guid},
	}
	for _, p := range paths {
		if v := regString(p.root, p.path, "pv"); v != "" && v != "0.0.0.0" {
			return v
		}
	}
	return "not found"
}

func memoryLine() string {
	var ms memoryStatusEx
	ms.Length = uint32(unsafe.Sizeof(ms))
	if ok, _, _ := procGlobalMemoryStatusEx.Call(uintptr(unsafe.Pointer(&ms))); ok == 0 {
		return "RAM: unknown"
	}
	return fmt.Sprintf("RAM: %.1f GB total, %.1f GB free (%d%% in use)", float64(ms.TotalPhys)/(1<<30), float64(ms.AvailPhys)/(1<<30), ms.MemoryLoad)
}

func uptimeLine() string {
	ms, _, _ := kernel32.NewProc("GetTickCount64").Call()
	d := time.Duration(ms) * time.Millisecond
	return "PC uptime: " + d.Round(time.Second).String()
}

func processMemory() (rss, private uintptr, ok bool) {
	proc := kernel32.NewProc("K32GetProcessMemoryInfo")
	if proc.Find() != nil {
		return 0, 0, false
	}
	h := windows.CurrentProcess()
	var pmc processMemoryCountersEx
	pmc.CB = uint32(unsafe.Sizeof(pmc))
	if r, _, _ := proc.Call(uintptr(h), uintptr(unsafe.Pointer(&pmc)), uintptr(pmc.CB)); r == 0 {
		return 0, 0, false
	}
	return pmc.WorkingSetSize, pmc.PrivateUsage, true
}

// procStatsLine is the heartbeat: what the app process looked like right now.
func procStatsLine() string {
	parts := []string{}
	if rss, private, ok := processMemory(); ok {
		parts = append(parts, fmt.Sprintf("rss=%dMB", rss>>20), fmt.Sprintf("private=%dMB", private>>20))
	}
	h := windows.CurrentProcess()
	var handles uint32
	if ok, _, _ := procGetProcessHandleCount.Call(uintptr(h), uintptr(unsafe.Pointer(&handles))); ok != 0 {
		parts = append(parts, fmt.Sprintf("handles=%d", handles))
	}
	var gdi, user uint32
	if g, _, _ := procGetGuiResources.Call(uintptr(h), 0); g > 0 {
		gdi = uint32(g)
	}
	if u, _, _ := procGetGuiResources.Call(uintptr(h), 1); u > 0 {
		user = uint32(u)
	}
	parts = append(parts, fmt.Sprintf("gdi=%d", gdi), fmt.Sprintf("user=%d", user))
	parts = append(parts, fmt.Sprintf("goroutines=%d", runtime.NumGoroutine()))
	if len(procStatsLineHooks()) > 0 {
		parts = append(parts, procStatsLineHooks()...)
	}
	return strings.Join(parts, " ")
}

// procStatsLineHooks lets the WebView2 watcher add its live process list.
func procStatsLineHooks() []string {
	if w := webviewNowLine(); w != "" {
		return []string{w}
	}
	return nil
}

// sysInfoLines describes the machine for the crash report.
func sysInfoLines() []string {
	out := []string{
		"OS: " + windowsBuildLine(),
		"WebView2 runtime: " + webview2Version(),
		memoryLine(),
		uptimeLine(),
		"process: pid " + fmt.Sprint(os.Getpid()) + " · " + procStatsLine(),
	}
	if dir := webviewDir(); dir != "" {
		out = append(out, "WebView2 data dir: "+dir)
	}
	if exe, err := os.Executable(); err == nil {
		out = append(out, "exe: "+exe)
	}
	if w := webviewNowLine(); w != "" {
		out = append(out, "WebView2 processes now: "+w)
	}
	return out
}

// wevtutilText runs a wevtutil text query and returns its raw output. A
// query that matches nothing is not an error.
func wevtutilText(logName, query string, max int) (string, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "wevtutil", "qe", logName, "/q:"+query, "/c:"+fmt.Sprint(max), "/rd:true", "/f:text")
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	var errBuf bytes.Buffer
	cmd.Stderr = &errBuf
	raw, err := cmd.Output()
	if err != nil {
		msg := strings.TrimSpace(errBuf.String())
		if strings.Contains(strings.ToLower(msg), "no events") {
			return "", nil
		}
		if msg == "" {
			msg = err.Error()
		}
		return "", fmt.Errorf("wevtutil %s: %s", logName, oneLine(msg, 160))
	}
	return string(raw), nil
}

// recentCrashEvents reads Windows' own crash entries (Application Error, WER,
// App Hang) for Valvet and msedgewebview2 from the last 48 hours. These carry
// the faulting module and exception code, which the app itself cannot see.
func recentCrashEvents() ([]string, error) {
	text, err := wevtutilText("Application", `*[System[(EventID=1000 or EventID=1001 or EventID=1002 or EventID=1006 or EventID=1026) and TimeCreated[timediff(@SystemTime) <= 172800000]]]`, 30)
	if err != nil {
		return nil, err
	}
	out := []string{}
	total := 0
	for _, b := range parseWevtutil(text) {
		block := strings.Join(b.lines, "\n")
		low := strings.ToLower(block)
		if !strings.Contains(low, "valvet") && !strings.Contains(low, "msedgewebview2") && !strings.Contains(low, "webview2") {
			continue
		}
		clean := "eventlog: " + strings.Join(b.lines, "\n          ")
		if len(clean) > 1800 {
			clean = clean[:1800] + "…"
		}
		total += len(clean)
		if total > 14000 {
			break
		}
		out = append(out, clean)
	}
	return out, nil
}

// recentPowerEvents reads sleep, resume, power loss and shutdown events from
// the Windows System log. They explain gaps in valvet.log where the PC was
// simply asleep or restarting.
func recentPowerEvents() ([]string, error) {
	text, err := wevtutilText("System", `*[System[(EventID=42 or EventID=107 or EventID=41 or EventID=6008 or EventID=6005 or EventID=6006) and TimeCreated[timediff(@SystemTime) <= 172800000]]]`, 40)
	if err != nil {
		return nil, err
	}
	return powerSummary(parseWevtutil(text)), nil
}

// logStartupEnvironment writes the machine details, any recent Windows crash
// events and the sleep/resume history into valvet.log shortly after launch,
// so the file alone says what the PC and WebView2 looked like and what
// Windows recorded since last time.
func logStartupEnvironment() {
	for _, line := range sysInfoLines() {
		appendAppLog("env: " + line)
	}
	go func() {
		time.Sleep(2 * time.Second)
		events, err := recentCrashEvents()
		switch {
		case err != nil:
			appendAppLog("event log: " + err.Error())
		case len(events) == 0:
			appendAppLog("event log: no Valvet or WebView2 crash events in the Application log, last 48h")
		default:
			appendAppLog(fmt.Sprintf("previous crashes from the Windows event log (%d):", len(events)))
			for _, ev := range events {
				appendAppLog(ev)
			}
		}
		power, err := recentPowerEvents()
		switch {
		case err != nil:
			appendAppLog("power: " + err.Error())
		case len(power) > 0:
			appendAppLog("power events from the Windows System log, last 48h:")
			for _, p := range power {
				appendAppLog(p)
			}
		}
	}()
}
