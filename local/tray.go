package main

import "sync/atomic"

var trayTab atomic.Value
var lastTrayTip string

func init() {
	trayTab.Store("")
}

func askTray(tab string) {
	if tab != "" {
		trayTab.Store(tab)
	}
}

func takeTrayTab() string {
	v := trayTab.Swap("")
	s, _ := v.(string)
	return s
}

// updateTrayTip keeps the notification-area tooltip in step with what the
// client is doing, so hovering the tray icon tells you the phase and map.
func updateTrayTip(snap snapshot) {
	text := "Valvet"
	if !snap.OK {
		text = "Valvet · waiting for Riot Client"
	} else if snap.Phase != "" {
		text = "Valvet · " + snap.Phase
		if snap.Map != "" {
			text += " · " + snap.Map
		}
	}
	if text == lastTrayTip {
		return
	}
	lastTrayTip = text
	setTrayTip(text)
}
