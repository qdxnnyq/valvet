//go:build windows

package main

import (
	"syscall"
	"unsafe"
)

func claimSingleInstance() bool {
	name, err := syscall.UTF16PtrFromString("Local\\Valvet.SingleInstance")
	if err != nil {
		return true
	}
	handle, _, callErr := syscall.NewLazyDLL("kernel32.dll").NewProc("CreateMutexW").Call(0, 0, uintptr(unsafe.Pointer(name)))
	if handle == 0 {
		return true
	}
	if errno, ok := callErr.(syscall.Errno); ok && errno == 183 {
		if !focusExisting() {
			// No window yet: the first instance is probably waiting for Riot to
			// open at login. Ask it to show itself now.
			signalShowPending()
		}
		return false
	}
	return true
}

func focusExisting() bool {
	hwnd := findValvet()
	if hwnd == 0 {
		return false
	}
	user32.NewProc("ShowWindow").Call(hwnd, 9)
	user32.NewProc("SetForegroundWindow").Call(hwnd)
	return true
}
