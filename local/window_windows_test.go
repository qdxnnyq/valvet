//go:build windows

package main

import "testing"

// findValvet used to build a new syscall callback on every call, and
// trackWindow calls it every 2 seconds. The runtime's callback table is fixed
// (about 2000 slots) and never shrinks, so the app crashed after about an hour
// with "fatal error: too many callback functions". Calling it far past that
// count must stay safe.
func TestFindValvetReusesOneCallback(t *testing.T) {
	for i := 0; i < 3000; i++ {
		if hwnd := findValvet(); hwnd != 0 {
			t.Fatalf("unexpected Valvet window %d during test", hwnd)
		}
	}
}
