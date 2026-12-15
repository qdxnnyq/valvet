package main

import (
	"context"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type gameRow struct {
	Group string `json:"group"`
	Label string `json:"label"`
	Value string `json:"value"`
}

type gameView struct {
	Rows   []gameRow `json:"rows"`
	Text   string    `json:"text"`
	Source string    `json:"source,omitempty"`
	Error  string    `json:"error,omitempty"`
}

func (c *riotClient) gameSettings(ctx context.Context) gameView {
	riotText, gameText := readValorantConfig(filepath.Join(os.Getenv("LOCALAPPDATA"), "VALORANT", "Saved", "Config"))
	c.mu.Lock()
	sess := c.session
	c.mu.Unlock()
	account := ""
	if sess.access != "" && !strings.Contains(strings.ToLower(riotText), "mousesensitivity") {
		account = c.preferenceText(ctx, sess.access)
	}
	source := ""
	switch {
	case strings.TrimSpace(riotText) != "":
		source = "Newest Riot profile on this PC"
	case strings.TrimSpace(account) != "":
		source = "Riot account"
	}
	rows := extractGameRowsFrom(riotText, gameText, account)
	if len(rows) == 0 {
		return gameView{Rows: []gameRow{}, Error: "Open Valorant once on this PC. Graphics and sensitivity come from the newest Riot profile, not the Unreal default."}
	}
	var lines []string
	group := ""
	for _, row := range rows {
		if row.Group != group {
			if group != "" {
				lines = append(lines, "")
			}
			lines = append(lines, row.Group)
			group = row.Group
		}
		lines = append(lines, row.Label+": "+row.Value)
	}
	return gameView{Rows: rows, Text: strings.Join(lines, "\n"), Source: source}
}

func readValorantConfig(root string) (string, string) {
	type hit struct {
		dir  string
		when time.Time
		body string
	}
	var best *hit
	_ = filepath.Walk(root, func(path string, info os.FileInfo, err error) error {
		if err != nil || info == nil || info.IsDir() || info.Size() > 2<<20 {
			return nil
		}
		if !strings.EqualFold(info.Name(), "RiotUserSettings.ini") {
			return nil
		}
		b, err := os.ReadFile(path)
		if err != nil {
			return nil
		}
		body := fileText(b)
		if !strings.Contains(strings.ToLower(body), "mousesensitivity") {
			return nil
		}
		if best == nil || info.ModTime().After(best.when) {
			best = &hit{dir: filepath.Dir(path), when: info.ModTime(), body: body}
		}
		return nil
	})
	if best == nil {
		return "", ""
	}
	game := ""
	if b, err := os.ReadFile(filepath.Join(best.dir, "GameUserSettings.ini")); err == nil {
		game = fileText(b)
	}
	return best.body, game
}

type settingWant struct {
	key   string
	label string
	group string
	kind  string
}

// RiotUserSettings.ini holds Valorant's own settings as
// EAres...SettingName::Key=Value lines. GameUserSettings.ini is Unreal's
// engine file and mostly keeps defaults, so only the few values Valorant
// writes there (resolution, display mode, V-Sync, aspect method) are read.
func extractGameRowsFrom(riot, game, account string) []gameRow {
	if strings.TrimSpace(riot) == "" && strings.TrimSpace(game) == "" && strings.TrimSpace(account) == "" {
		return nil
	}
	aresLocal := aresValues(riot)
	aresAccount := aresValues(account)
	ares := func(key string) string {
		k := strings.ToLower(key)
		if v := aresLocal[k]; v != "" {
			return v
		}
		return aresAccount[k]
	}
	pick := func(keys ...string) string {
		for _, key := range keys {
			if v := ares(key); v != "" {
				return v
			}
		}
		return ""
	}
	eng := func(key string) string {
		if v := valueAfterKey(game, key); v != "" {
			return v
		}
		return valueAfterKey(account, key)
	}
	found := map[string]string{}
	put := func(label, value string) {
		if value == "" {
			return
		}
		if _, ok := found[label]; ok {
			return
		}
		found[label] = value
	}
	// only writes a row when Valorant actually saved the setting; an absent
	// key must not turn into "Off".
	opt := func(label, kind string, keys ...string) {
		if raw := pick(keys...); raw != "" {
			put(label, formatSetting(kind, raw))
		}
	}
	fpsLimit := func(limitKey, maxKey string) string {
		limit := pick(limitKey)
		max := trimFloatText(pick(maxKey))
		if limit != "" {
			if !truthy(limit) {
				return "Off"
			}
			if max == "" || max == "0" {
				return "On"
			}
			return max
		}
		if max != "" && max != "0" {
			return max
		}
		return ""
	}
	// Mouse
	put("Sensitivity", formatSetting("sens", ares("MouseSensitivity")))
	put("Scoped sensitivity", formatSetting("sens", pick("ScopedSensitivityMultiplier", "ScopedSensitivity")))
	put("ADS sensitivity", formatSetting("sens", pick("ADSSensitivityMultiplier", "ADSSensitivity")))
	put("Zoom sensitivity", formatSetting("sens", pick("ZoomedSensitivity", "ZoomSensitivityMultiplier")))
	put("Focus sensitivity", formatSetting("sens", ares("FocusModeSensitivity")))
	opt("Raw input buffer", "bool", "RawInputBufferEnabled")
	// Graphics: Valorant's own profile
	opt("Multithreaded rendering", "bool", "MultithreadedRendering", "UseMultithreadedRendering", "bMultithreadedRendering")
	opt("Material quality", "quality", "MaterialQuality")
	opt("Texture quality", "quality", "TextureQuality")
	opt("Detail quality", "quality", "DetailQuality")
	opt("UI quality", "quality", "UIQuality")
	opt("Vignette", "bool", "VignetteEnabled", "Vignette")
	opt("Bloom", "onoff", "BloomQuality")
	opt("Distortion", "invert", "DisableDistortion")
	if found["Distortion"] == "" {
		opt("Distortion", "bool", "EnableDistortion", "DistortionEnabled")
	}
	opt("Anisotropic filtering", "aniso", "AnisotropicFiltering")
	opt("Improve clarity", "bool", "ImproveClarity", "ImproveClarityEnabled", "ClarityEnabled", "EnableClarity", "bImproveClarity")
	opt("NVIDIA Reflex Low Latency", "reflex", "NvidiaReflexLowLatencySetting", "bUseNVIDIAReflex", "ReflexMode")
	// Graphics: video values Valorant writes to the engine file
	if x, y := confirmedRes(game); x != "" && y != "" {
		put("Resolution", trimNum(x)+" × "+trimNum(y))
	} else if x, y := confirmedRes(account); x != "" && y != "" {
		put("Resolution", trimNum(x)+" × "+trimNum(y))
	}
	if v := eng("LastConfirmedFullscreenMode"); v != "" {
		put("Display mode", formatSetting("screen", v))
	} else {
		put("Display mode", formatSetting("screen", eng("FullscreenMode")))
	}
	put("Frame limit", formatSetting("fps", eng("FrameRateLimit")))
	put("Limit FPS always", fpsLimit("LimitFramerateAlways", "MaxFramerateAlways"))
	put("Limit FPS on battery", fpsLimit("LimitFramerateOnBattery", "MaxFramerateOnBattery"))
	put("Limit FPS in background", fpsLimit("LimitFramerateInBackground", "MaxFramerateInBackground"))
	if box := eng("bShouldLetterbox"); box != "" {
		if truthy(box) {
			put("Aspect ratio method", "Letterbox")
		} else {
			put("Aspect ratio method", "Fill")
		}
	}
	if v := eng("bUseVSync"); v != "" {
		put("VSync", formatSetting("bool", v))
	}
	order := []settingWant{
		{"", "Sensitivity", "Mouse", ""},
		{"", "Scoped sensitivity", "Mouse", ""},
		{"", "ADS sensitivity", "Mouse", ""},
		{"", "Zoom sensitivity", "Mouse", ""},
		{"", "Focus sensitivity", "Mouse", ""},
		{"", "Raw input buffer", "Mouse", ""},
		{"", "Resolution", "Video", ""},
		{"", "Display mode", "Video", ""},
		{"", "Aspect ratio method", "Video", ""},
		{"", "Limit FPS always", "Video", ""},
		{"", "Limit FPS on battery", "Video", ""},
		{"", "Limit FPS in background", "Video", ""},
		{"", "Frame limit", "Video", ""},
		{"", "VSync", "Video", ""},
		{"", "NVIDIA Reflex Low Latency", "Video", ""},
		{"", "Multithreaded rendering", "Video", ""},
		{"", "Material quality", "Graphics", ""},
		{"", "Texture quality", "Graphics", ""},
		{"", "Detail quality", "Graphics", ""},
		{"", "UI quality", "Graphics", ""},
		{"", "Vignette", "Graphics", ""},
		{"", "Bloom", "Graphics", ""},
		{"", "Distortion", "Graphics", ""},
		{"", "Anisotropic filtering", "Graphics", ""},
		{"", "Improve clarity", "Graphics", ""},
	}
	var out []gameRow
	for _, want := range order {
		value := found[want.label]
		if value == "" {
			continue
		}
		out = append(out, gameRow{Group: want.group, Label: want.label, Value: value})
	}
	return out
}

func confirmedRes(text string) (string, string) {
	x := valueAfterKey(text, "LastUserConfirmedResolutionSizeX")
	y := valueAfterKey(text, "LastUserConfirmedResolutionSizeY")
	if x != "" && y != "" {
		return x, y
	}
	return valueAfterKey(text, "ResolutionSizeX"), valueAfterKey(text, "ResolutionSizeY")
}

// aresLineRE matches the setting lines in RiotUserSettings.ini, for example
// "EAresFloatSettingName:: MouseSensitivity =0.272" or
// "EAresIntSettingName::MaterialQuality=0".
var aresLineRE = regexp.MustCompile(`(?i)EAres(?:Float|String|Int|Bool)?Setting(?:Name)?\s*::\s*([A-Za-z0-9_]+)\s*[:=]\s*([^\r\n]+)`)

func aresValues(text string) map[string]string {
	out := map[string]string{}
	if strings.TrimSpace(text) == "" {
		return out
	}
	for _, match := range aresLineRE.FindAllStringSubmatch(text, -1) {
		value := strings.TrimSpace(match[2])
		if i := strings.IndexAny(value, "\r\n\t"); i >= 0 {
			value = strings.TrimSpace(value[:i])
		}
		value = strings.Trim(value, `"'`)
		if value != "" {
			out[strings.ToLower(match[1])] = value
		}
	}
	return out
}

func valueAfterKey(text, key string) string {
	lower := strings.ToLower(text)
	needle := strings.ToLower(key)
	from := 0
	for {
		i := strings.Index(lower[from:], needle)
		if i < 0 {
			return ""
		}
		i += from
		end := i + len(needle)
		if i > 0 {
			c := lower[i-1]
			if (c >= 'a' && c <= 'z') || c == '.' {
				from = end
				continue
			}
		}
		if end < len(lower) {
			c := lower[end]
			if c >= 'a' && c <= 'z' {
				from = end
				continue
			}
		}
		rest := text[end:]
		if len(rest) > 96 {
			rest = rest[:96]
		}
		rest = strings.TrimLeft(rest, " \t=:\"'")
		cut := strings.IndexAny(rest, "\r\n,}\"'")
		if cut >= 0 {
			rest = rest[:cut]
		}
		rest = strings.Trim(strings.TrimSpace(rest), `"'`)
		if rest != "" {
			return rest
		}
		from = end
	}
}

func formatSetting(kind, raw string) string {
	switch kind {
	case "bool":
		if truthy(raw) {
			return "On"
		}
		return "Off"
	case "invert":
		if truthy(raw) {
			return "Off"
		}
		return "On"
	case "onoff":
		n, err := strconv.Atoi(trimNum(raw))
		if err != nil {
			return raw
		}
		if n == 0 {
			return "Off"
		}
		return "On"
	case "quality":
		// Valorant only has three quality steps, never Unreal's "Epic".
		n, err := strconv.Atoi(trimNum(raw))
		if err != nil {
			return raw
		}
		switch n {
		case 0:
			return "Low"
		case 1:
			return "Medium"
		case 2:
			return "High"
		default:
			return raw
		}
	case "aniso":
		n, err := strconv.Atoi(trimNum(raw))
		if err != nil {
			return raw
		}
		switch n {
		case 0:
			return "1x"
		case 1:
			return "2x"
		case 2:
			return "4x"
		case 3:
			return "8x"
		case 4:
			return "16x"
		default:
			return raw
		}
	case "screen":
		switch trimNum(raw) {
		case "0":
			return "Fullscreen"
		case "1":
			return "Borderless"
		case "2":
			return "Windowed"
		default:
			return raw
		}
	case "fps":
		n, err := strconv.ParseFloat(strings.TrimSpace(raw), 64)
		if err != nil {
			return raw
		}
		if n <= 0 {
			return "Unlimited"
		}
		return strconv.Itoa(int(n))
	case "sens":
		n, err := strconv.ParseFloat(strings.TrimSpace(raw), 64)
		if err != nil {
			return ""
		}
		if n > 10 && n <= 10000 {
			n = n / 1000
		}
		if n < 0.001 || n > 10 {
			return ""
		}
		return trimSens(n)
	case "reflex":
		switch trimNum(raw) {
		case "0":
			return "Off"
		case "1":
			return "On"
		case "2":
			return "On + Boost"
		default:
			return raw
		}
	default:
		return trimFloatText(raw)
	}
}

func trimSens(n float64) string {
	s := strconv.FormatFloat(n, 'f', 3, 64)
	s = strings.TrimRight(s, "0")
	s = strings.TrimRight(s, ".")
	if s == "" || s == "-0" {
		return "0"
	}
	return s
}

func truthy(raw string) bool {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "1", "true", "on", "yes":
		return true
	default:
		return false
	}
}

func trimNum(raw string) string {
	raw = strings.TrimSpace(raw)
	if i := strings.IndexByte(raw, '.'); i >= 0 {
		whole := raw[:i]
		if _, err := strconv.Atoi(whole); err == nil {
			return whole
		}
	}
	return raw
}

func trimFloatText(raw string) string {
	raw = strings.TrimSpace(raw)
	n, err := strconv.ParseFloat(raw, 64)
	if err != nil {
		return raw
	}
	return trimFloat(n)
}
