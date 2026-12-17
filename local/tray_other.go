//go:build !windows

package main

// setTrayTip is a no-op outside Windows; the tray icon only exists there.
func setTrayTip(text string) {}
