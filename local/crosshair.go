package main

import (
	"bytes"
	"compress/flate"
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"strconv"
	"strings"
	"time"
	"unicode/utf16"
)

type savedCrosshair struct {
	Name    string `json:"name"`
	Code    string `json:"code"`
	Current bool   `json:"current,omitempty"`
}

func (c *riotClient) gameCrosshairs(ctx context.Context) ([]savedCrosshair, string) {
	return []savedCrosshair{}, ""
}

func (c *riotClient) preferenceText(ctx context.Context, token string) string {
	status, payload, err := c.do(ctx, c.remote, "GET", "https://playerpreferences.riotgames.com/playerPref/v3/getPreference/Ares.PlayerSettings", "Bearer "+token, "", nil)
	if err != nil || status >= 400 || len(payload) == 0 {
		return ""
	}
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return fileText(payload)
	}
	data := str(pick(body, "data"))
	raw, err := base64.StdEncoding.DecodeString(data)
	if err != nil || len(raw) == 0 {
		return string(payload)
	}
	reader := flate.NewReader(bytes.NewReader(raw))
	defer reader.Close()
	out, err := io.ReadAll(io.LimitReader(reader, 8<<20))
	if err != nil || len(out) == 0 {
		return string(payload)
	}
	return string(out)
}

func parseAnyTime(raw string) time.Time {
	raw = strings.TrimSpace(expiryStamp(raw))
	if raw == "" {
		return time.Time{}
	}
	for _, layout := range []string{time.RFC3339Nano, time.RFC3339, "2006-01-02T15:04:05", "2006-01-02 15:04:05"} {
		if t, err := time.Parse(layout, raw); err == nil {
			return t
		}
	}
	return time.Time{}
}

func parseStamp(raw string) time.Time {
	t, err := time.Parse(time.RFC3339, strings.TrimSpace(raw))
	if err != nil {
		return time.Time{}
	}
	return t
}

func encodeCrosshair(profile map[string]any) string {
	primary := asMap(pick(profile, "Primary", "primary"))
	if len(primary) == 0 {
		primary = profile
	}
	if nested := asMap(pick(primary, "ProfileSettings")); len(nested) > 0 {
		primary = nested
	}
	inner := asMap(pick(primary, "InnerLines", "innerLines"))
	outer := asMap(pick(primary, "OuterLines", "outerLines"))
	if len(inner) == 0 && len(outer) == 0 && iniFloat(pick(primary, "LineLength")) == 0 {
		return ""
	}
	parts := []string{"0", "P", "c", strconv.Itoa(colorIndex(pick(primary, "Color", "color")))}
	parts = append(parts, "h", bitOf(pick(primary, "bHasOutline")))
	if n := iniFloat(pick(primary, "OutlineThickness")); n > 0 {
		parts = append(parts, "t", trimFloat(n))
	}
	if n := iniFloat(pick(primary, "OutlineOpacity")); n > 0 {
		parts = append(parts, "o", trimFloat(n))
	}
	parts = append(parts, "d", bitOf(pick(primary, "bDisplayCenterDot")))
	if n := iniFloat(pick(primary, "CenterDotSize")); n > 0 {
		parts = append(parts, "z", trimFloat(n))
	}
	parts = append(parts, lineCode("0", inner)...)
	parts = append(parts, lineCode("1", outer)...)
	return strings.Join(parts, ";")
}

func lineCode(prefix string, lines map[string]any) []string {
	if len(lines) == 0 {
		return nil
	}
	opacity := iniFloat(pick(lines, "Opacity", "opacity"))
	if opacity == 0 {
		opacity = 1
	}
	return []string{
		prefix + "b", bitOf(pick(lines, "bShowLines")),
		prefix + "t", trimFloat(iniFloat(pick(lines, "LineThickness"))),
		prefix + "l", trimFloat(iniFloat(pick(lines, "LineLength"))),
		prefix + "o", trimFloat(iniFloat(pick(lines, "LineOffset"))),
		prefix + "a", trimFloat(opacity),
		prefix + "m", bitOf(pick(lines, "bShowMovementError")),
		prefix + "f", bitOf(pick(lines, "bShowShootingError")),
	}
}

func colorIndex(v any) int {
	switch strings.ToLower(strings.TrimSpace(str(v))) {
	case "", "white", "0":
		return 0
	case "green", "1":
		return 1
	case "yellowgreen", "2":
		return 2
	case "greenyellow", "3":
		return 3
	case "yellow", "4":
		return 4
	case "cyan", "5":
		return 5
	case "pink", "6":
		return 6
	case "red", "7":
		return 7
	default:
		n, err := strconv.Atoi(str(v))
		if err == nil {
			return n
		}
		return 0
	}
}

func bitOf(v any) string {
	switch t := v.(type) {
	case bool:
		if t {
			return "1"
		}
		return "0"
	default:
		s := strings.ToLower(strings.TrimSpace(str(v)))
		if s == "true" || s == "1" {
			return "1"
		}
		return "0"
	}
}

func iniFloat(v any) float64 {
	switch t := v.(type) {
	case float64:
		return t
	case int:
		return float64(t)
	case string:
		n, _ := strconv.ParseFloat(strings.TrimSpace(t), 64)
		return n
	default:
		return 0
	}
}

func trimFloat(n float64) string {
	s := strconv.FormatFloat(n, 'f', 2, 64)
	s = strings.TrimRight(s, "0")
	s = strings.TrimRight(s, ".")
	if s == "" || s == "-0" {
		return "0"
	}
	return s
}

func codeFromINI(text string) (string, string) {
	length := iniValue(text, "CrosshairInnerLinesLineLength")
	if length == "" {
		return "", ""
	}
	profile := map[string]any{
		"Color":             firstINI(text, "CrosshairColor", "CrosshairPrimaryColor"),
		"bHasOutline":       iniValue(text, "CrosshairHasOutline"),
		"OutlineThickness":  iniValue(text, "CrosshairOutlineThickness"),
		"OutlineOpacity":    iniValue(text, "CrosshairOutlineOpacity"),
		"bDisplayCenterDot": firstINI(text, "CrosshairDisplayCenterDot", "CrosshairCenterDot"),
		"CenterDotSize":     iniValue(text, "CrosshairCenterDotSize"),
		"InnerLines": map[string]any{
			"bShowLines":         true,
			"LineThickness":      iniValue(text, "CrosshairInnerLinesLineThickness"),
			"LineLength":         length,
			"LineOffset":         iniValue(text, "CrosshairInnerLinesLineOffset"),
			"Opacity":            iniValue(text, "CrosshairInnerLinesOpacity"),
			"bShowMovementError": iniValue(text, "CrosshairInnerLinesShowMovementError"),
			"bShowShootingError": iniValue(text, "CrosshairInnerLinesShowShootingError"),
		},
		"OuterLines": map[string]any{
			"bShowLines":         iniValue(text, "CrosshairOuterLinesShowLines"),
			"LineThickness":      iniValue(text, "CrosshairOuterLinesLineThickness"),
			"LineLength":         iniValue(text, "CrosshairOuterLinesLineLength"),
			"LineOffset":         iniValue(text, "CrosshairOuterLinesLineOffset"),
			"Opacity":            iniValue(text, "CrosshairOuterLinesOpacity"),
			"bShowMovementError": iniValue(text, "CrosshairOuterLinesShowMovementError"),
			"bShowShootingError": iniValue(text, "CrosshairOuterLinesShowShootingError"),
		},
	}
	name := iniValue(text, "CrosshairProfileName")
	if name == "" {
		name = "Current"
	}
	return encodeCrosshair(profile), name
}

func firstINI(text string, keys ...string) string {
	for _, key := range keys {
		if value := iniValue(text, key); value != "" {
			return value
		}
	}
	return ""
}

func iniValue(text, key string) string {
	i := strings.Index(text, key)
	if i < 0 {
		return ""
	}
	rest := strings.TrimLeft(text[i+len(key):], " \t=")
	if cut := strings.IndexAny(rest, "\r\n"); cut >= 0 {
		rest = rest[:cut]
	}
	return strings.Trim(strings.TrimSpace(rest), `"`)
}

func fileText(b []byte) string {
	if len(b) >= 2 && b[0] == 0xFF && b[1] == 0xFE {
		return utf16LE(b[2:])
	}
	nulls := 0
	limit := len(b)
	if limit > 400 {
		limit = 400
	}
	for i := 1; i < limit; i += 2 {
		if b[i] == 0 {
			nulls++
		}
	}
	if nulls > 40 {
		return utf16LE(b)
	}
	return string(b)
}

func utf16LE(b []byte) string {
	if len(b)%2 == 1 {
		b = b[:len(b)-1]
	}
	units := make([]uint16, len(b)/2)
	for i := range units {
		units[i] = uint16(b[i*2]) | uint16(b[i*2+1])<<8
	}
	return string(utf16.Decode(units))
}

func fallback(value, other string) string {
	if value == "" {
		return other
	}
	return value
}
