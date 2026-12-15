package main

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestExtractGameRows(t *testing.T) {
	riot := "EAresFloatSettingName:: MouseSensitivity =0.314\n" +
		"EAresFloatSettingName:: ScopedSensitivityMultiplier =1.0\n" +
		"EAresIntSettingName::MaterialQuality=2\n" +
		"EAresIntSettingName::TextureQuality=1\n" +
		"EAresIntSettingName::DetailQuality=0\n" +
		"EAresIntSettingName::UIQuality=2\n" +
		"EAresIntSettingName::BloomQuality=0\n" +
		"EAresBoolSettingName::DisableDistortion=True\n" +
		"EAresBoolSettingName::VignetteEnabled=False\n" +
		"EAresIntSettingName::AnisotropicFiltering=2\n" +
		"EAresBoolSettingName::MultithreadedRendering=True\n" +
		"EAresIntSettingName::NvidiaReflexLowLatencySetting=2\n" +
		"EAresFloatSettingName::MaxFramerateAlways=144.000000\n" +
		"EAresBoolSettingName::LimitFramerateAlways=True\n" +
		"EAresBoolSettingName::RawInputBufferEnabled=True\n"
	game := "ResolutionSizeX=1280\nResolutionSizeY=720\nLastUserConfirmedResolutionSizeX=1920\nLastUserConfirmedResolutionSizeY=1080\n" +
		"LastConfirmedFullscreenMode=1\nFullscreenMode=0\nbUseVSync=False\nFrameRateLimit=0.000000\n" +
		"bShouldLetterbox=True\n" +
		"sg.ShadowQuality=3\nsg.ViewDistanceQuality=3\nsg.AntiAliasingQuality=3\nsg.PostProcessQuality=3\n"
	rows := extractGameRowsFrom(riot, game, "")
	got := map[string]string{}
	for _, row := range rows {
		got[row.Label] = row.Value
	}
	checks := map[string]string{
		"Sensitivity":               "0.314",
		"Scoped sensitivity":        "1",
		"Raw input buffer":          "On",
		"Resolution":                "1920 × 1080",
		"Display mode":              "Borderless",
		"Aspect ratio method":       "Letterbox",
		"Limit FPS always":          "144",
		"VSync":                     "Off",
		"NVIDIA Reflex Low Latency": "On + Boost",
		"Multithreaded rendering":   "On",
		"Material quality":          "High",
		"Texture quality":           "Medium",
		"Detail quality":            "Low",
		"UI quality":                "High",
		"Vignette":                  "Off",
		"Bloom":                     "Off",
		"Distortion":                "Off",
		"Anisotropic filtering":     "4x",
	}
	for label, want := range checks {
		if got[label] != want {
			t.Fatalf("%s = %q, want %q (%+v)", label, got[label], want, got)
		}
	}
	for label, value := range got {
		if value == "Epic" || label == "Shadows" || label == "View distance" || label == "Foliage" || label == "Anti-aliasing" {
			t.Fatalf("Unreal engine default leaked: %s = %s (%+v)", label, value, got)
		}
	}
}

func TestSensitivityPrefersAccount(t *testing.T) {
	game := "MouseSensitivity=0.070000\nResolutionSizeX=1920\nResolutionSizeY=1080\n"
	account := "EAresFloatSettingName::MouseSensitivity =0.314\nEAresFloatSettingName::ScopedSensitivityMultiplier =1.000000\n"
	rows := extractGameRowsFrom("", game, account)
	got := map[string]string{}
	for _, row := range rows {
		got[row.Label] = row.Value
	}
	if got["Sensitivity"] != "0.314" || got["Scoped sensitivity"] != "1" || got["Resolution"] != "1920 × 1080" {
		t.Fatalf("%+v", got)
	}
}

func TestSensitivityUsesSliderNotEngineDefault(t *testing.T) {
	riot := "EAresFloatSettingName:: MouseSensitivity =0.272000\nEAresFloatSettingName:: MouseSensitivity =0.900\nEAresFloatSettingName:: ScopedSensitivityMultiplier =1.000000\n"
	game := "MouseSensitivity=1.000000\n"
	account := "EAresFloatSettingName::MouseSensitivity =0.111\n"
	rows := extractGameRowsFrom(riot, game, account)
	got := map[string]string{}
	for _, row := range rows {
		got[row.Label] = row.Value
	}
	if got["Sensitivity"] != "0.9" {
		t.Fatalf("slider %+v", got)
	}
	rows = extractGameRowsFrom("", "MouseSensitivity=1.000000\n", "")
	if len(rows) != 0 {
		t.Fatalf("engine default leaked %+v", rows)
	}
}

func TestFpsLimitStates(t *testing.T) {
	riot := "EAresBoolSettingName::LimitFramerateOnBattery=False\nEAresFloatSettingName::MaxFramerateOnBattery=1.000000\n" +
		"EAresBoolSettingName::LimitFramerateAlways=False\nEAresFloatSettingName::MaxFramerateAlways=144.000000\n"
	rows := extractGameRowsFrom(riot, "", "")
	got := map[string]string{}
	for _, row := range rows {
		got[row.Label] = row.Value
	}
	if got["Limit FPS always"] != "Off" || got["Limit FPS on battery"] != "Off" {
		t.Fatalf("%+v", got)
	}
	rows = extractGameRowsFrom("EAresFloatSettingName::MaxFramerateAlways=144.000000\n", "", "")
	got = map[string]string{}
	for _, row := range rows {
		got[row.Label] = row.Value
	}
	if got["Limit FPS always"] != "144" {
		t.Fatalf("%+v", got)
	}
}

func TestNewestRiotProfile(t *testing.T) {
	root := t.TempDir()
	oldDir := filepath.Join(root, "old-na", "Windows")
	newDir := filepath.Join(root, "new-eu", "Windows")
	if err := os.MkdirAll(oldDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(newDir, 0o755); err != nil {
		t.Fatal(err)
	}
	old := filepath.Join(oldDir, "RiotUserSettings.ini")
	newer := filepath.Join(newDir, "RiotUserSettings.ini")
	if err := os.WriteFile(old, []byte("EAresFloatSettingName:: MouseSensitivity =0.100\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(newer, []byte("EAresFloatSettingName:: MouseSensitivity =0.272\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(newDir, "GameUserSettings.ini"), []byte("MouseSensitivity=1\nResolutionSizeX=2560\nResolutionSizeY=1440\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	past := time.Now().Add(-2 * time.Hour)
	if err := os.Chtimes(old, past, past); err != nil {
		t.Fatal(err)
	}
	riot, game := readValorantConfig(root)
	rows := extractGameRowsFrom(riot, game, "")
	got := map[string]string{}
	for _, row := range rows {
		got[row.Label] = row.Value
	}
	if got["Sensitivity"] != "0.272" || got["Resolution"] != "2560 × 1440" {
		t.Fatalf("%+v", got)
	}
}

func TestPrizeAmount(t *testing.T) {
	if prizeAmount("$2,250,000") != 2250000 || prizeAmount("Regional") != 0 {
		t.Fatal(prizeAmount("$2,250,000"))
	}
}

func TestLiveEventsOnly(t *testing.T) {
	rows := sortEvents([]sportEvent{
		{Name: "Old", Status: "completed", Prize: "$9,000,000"},
		{Name: "Next", Status: "upcoming", Prize: "$100,000"},
		{Name: "Now", Status: "ongoing", Prize: "$50,000"},
		{Name: "Soon", Status: "upcoming", Prize: "$2,000,000"},
	})
	if len(rows) != 3 || rows[0].Name != "Now" || rows[1].Name != "Soon" || rows[2].Name != "Next" {
		t.Fatalf("%+v", rows)
	}
}

func TestStatDayCutsAtLocalMidnight(t *testing.T) {
	loc := time.Local
	before := time.Date(2026, 11, 13, 23, 59, 59, 0, loc)
	start := time.Date(2026, 11, 14, 0, 0, 0, 0, loc)
	mid := time.Date(2026, 11, 14, 15, 30, 0, 0, loc)
	if got := statDayStart(before); got.Day() != 13 || got.Hour() != 0 {
		t.Fatalf("before midnight = %v", got)
	}
	if got := statDayStart(start); got.Day() != 14 || got.Hour() != 0 {
		t.Fatalf("midnight = %v", got)
	}
	if got := statDayStart(mid); got.Day() != 14 || got.Hour() != 0 || !got.Equal(start) {
		t.Fatalf("afternoon = %v, want %v", got, start)
	}
	if statDayStart(start).Location() != loc {
		t.Fatalf("location = %v, want local", statDayStart(start).Location())
	}
}

func TestFreePassDetection(t *testing.T) {
	event := map[string]any{"displayName": "Give Back", "content": map[string]any{"relationType": "Event", "premiumVPCost": 0}}
	paid := map[string]any{"displayName": "Episode Act", "content": map[string]any{"relationType": "Season", "premiumVPCost": 1000}}
	agent := map[string]any{"displayName": "Jett", "content": map[string]any{"relationType": "Agent"}}
	named := map[string]any{"displayName": "Free Pass", "content": map[string]any{"relationType": "Season", "premiumVPCost": 1000}}
	if !isPass(event) || !isFreePass(event) || !isPass(paid) || isFreePass(paid) || isPass(agent) || !isFreePass(named) {
		t.Fatal("pass kinds")
	}
}
