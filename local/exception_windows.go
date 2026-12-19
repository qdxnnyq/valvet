//go:build windows

package main

// Unhandled exception filter for the Windows build. Go's runtime turns a
// fault inside Go code into a fatal error, which stderr.log captures. A fault
// on a thread that is not running Go code (for example inside a WebView2 or
// Windows callback into Valvet, or in a native DLL) ends the process through
// Windows Error Reporting instead, and that leaves nothing in our log when
// Windows does not write an Application Error event. This filter writes one
// line to stderr.log first: local time, exception code and name, fault
// address, and for an access violation whether it was a read, write or
// execute and at which address. It then returns EXCEPTION_CONTINUE_SEARCH so
// Windows still does what it would have done.
//
// The filter runs in the middle of a crash, so it allocates nothing, takes no
// locks and only calls GetLocalTime, GetCurrentThreadId and WriteFile.

import (
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

type exceptionRecord struct {
	Code      uint32
	Flags     uint32
	Record    uintptr
	Address   uintptr
	NumParams uint32
	Info      [15]uintptr
}

type exceptionPointers struct {
	Record  *exceptionRecord
	Context uintptr
}

var (
	excLogHandle windows.Handle
	excMsg       [512]byte
	excCB        = syscall.NewCallback(unhandledExceptionFilter)

	procSetUnhandledExceptionFilter = kernel32.NewProc("SetUnhandledExceptionFilter")
	procGetLocalTime                = kernel32.NewProc("GetLocalTime")
	procGetCurrentThreadId          = kernel32.NewProc("GetCurrentThreadId")
	procWriteFile                   = kernel32.NewProc("WriteFile")
)

func exceptionName(code uint32) string {
	switch code {
	case 0xC0000005:
		return "access violation"
	case 0xC0000409:
		return "stack buffer overrun / fail fast"
	case 0xC00000FD:
		return "stack overflow"
	case 0xC0000374:
		return "heap corruption"
	case 0xC0000006:
		return "in-page I/O error"
	case 0xC0000017:
		return "no memory"
	case 0xC000001D:
		return "illegal instruction"
	case 0xC0000008:
		return "invalid handle"
	case 0xC0000094:
		return "integer divide by zero"
	case 0xC0000096:
		return "privileged instruction"
	case 0xC0000135:
		return "DLL not found"
	case 0xC0000139:
		return "entry point not found"
	case 0xC0000142:
		return "DLL initialisation failed"
	case 0x80000003:
		return "breakpoint"
	case 0xE06D7363:
		return "C++ exception"
	}
	return ""
}

func excPutByte(buf []byte, n int, c byte) int {
	if n < len(buf) {
		buf[n] = c
		n++
	}
	return n
}

func excPutStr(buf []byte, n int, s string) int {
	for i := 0; i < len(s) && n < len(buf); i++ {
		buf[n] = s[i]
		n++
	}
	return n
}

// excPutNum writes v in base 10 (or 16 when hex is true), zero-padded to pad
// digits.
func excPutNum(buf []byte, n int, v uint64, hex bool, pad int) int {
	const digits = "0123456789ABCDEF"
	var tmp [20]byte
	base := uint64(10)
	if hex {
		base = 16
	}
	i := len(tmp)
	if v == 0 {
		i--
		tmp[i] = '0'
	}
	for v > 0 && i > 0 {
		i--
		tmp[i] = digits[v%base]
		v /= base
	}
	for len(tmp)-i < pad && i > 0 {
		i--
		tmp[i] = '0'
	}
	for ; i < len(tmp); i++ {
		n = excPutByte(buf, n, tmp[i])
	}
	return n
}

func unhandledExceptionFilter(ep uintptr) uintptr {
	if ep == 0 || excLogHandle == 0 {
		return 0 // EXCEPTION_CONTINUE_SEARCH
	}
	p := (*exceptionPointers)(unsafe.Pointer(ep))
	if p.Record == nil {
		return 0
	}
	rec := p.Record
	buf := excMsg[:]
	n := 0

	var st syscall.Systemtime
	procGetLocalTime.Call(uintptr(unsafe.Pointer(&st)))
	n = excPutNum(buf, n, uint64(st.Year), false, 4)
	n = excPutByte(buf, n, '-')
	n = excPutNum(buf, n, uint64(st.Month), false, 2)
	n = excPutByte(buf, n, '-')
	n = excPutNum(buf, n, uint64(st.Day), false, 2)
	n = excPutByte(buf, n, ' ')
	n = excPutNum(buf, n, uint64(st.Hour), false, 2)
	n = excPutByte(buf, n, ':')
	n = excPutNum(buf, n, uint64(st.Minute), false, 2)
	n = excPutByte(buf, n, ':')
	n = excPutNum(buf, n, uint64(st.Second), false, 2)

	n = excPutStr(buf, n, " unhandled exception 0x")
	n = excPutNum(buf, n, uint64(rec.Code), true, 8)
	if name := exceptionName(rec.Code); name != "" {
		n = excPutStr(buf, n, " (")
		n = excPutStr(buf, n, name)
		n = excPutByte(buf, n, ')')
	}
	n = excPutStr(buf, n, " at 0x")
	n = excPutNum(buf, n, uint64(rec.Address), true, 1)
	if rec.Code == 0xC0000005 && rec.NumParams >= 2 {
		kind := ""
		switch rec.Info[0] {
		case 0:
			kind = "read"
		case 1:
			kind = "write"
		case 8:
			kind = "execute"
		}
		if kind != "" {
			n = excPutStr(buf, n, " — ")
			n = excPutStr(buf, n, kind)
			n = excPutStr(buf, n, " of address 0x")
			n = excPutNum(buf, n, uint64(rec.Info[1]), true, 1)
		}
	}
	tid, _, _ := procGetCurrentThreadId.Call()
	n = excPutStr(buf, n, " — thread ")
	n = excPutNum(buf, n, uint64(tid), false, 1)
	n = excPutStr(buf, n, " — native crash outside Go code, see stderr.log and Windows Error Reporting\n")

	var written uint32
	procWriteFile.Call(uintptr(excLogHandle), uintptr(unsafe.Pointer(&buf[0])), uintptr(n), uintptr(unsafe.Pointer(&written)), 0)
	return 0 // EXCEPTION_CONTINUE_SEARCH: Windows Error Reporting still runs
}

// startUnhandledExceptionLog opens stderr.log for appending with a handle
// that survives until the process ends and installs the filter.
func startUnhandledExceptionLog() {
	path := stderrLogPath()
	if path == "" {
		return
	}
	ptr, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return
	}
	h, err := windows.CreateFile(ptr, windows.FILE_APPEND_DATA,
		windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE,
		nil, windows.OPEN_ALWAYS, windows.FILE_ATTRIBUTE_NORMAL, 0)
	if err != nil {
		return
	}
	excLogHandle = h
	procSetUnhandledExceptionFilter.Call(excCB)
}
