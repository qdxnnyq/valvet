package main

import (
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

var ocrMaps = []string{"Abyss", "Ascent", "Bind", "Breeze", "Corrode", "District", "Drift", "Fracture", "Haven", "Icebox", "Kasbah", "Lotus", "Pearl", "Piazza", "Split", "Sunset", "Team Deathmatch"}
var ocrAgents = []string{"Astra", "Breach", "Brimstone", "Chamber", "Clove", "Cypher", "Deadlock", "Fade", "Gekko", "Harbor", "Iso", "Jett", "Killjoy", "Miks", "Neon", "Omen", "Phoenix", "Raze", "Reyna", "Sage", "Skye", "Sova", "Tejo", "Veto", "Viper", "Waylay", "Yoru"}

func ocrFindWord(text string, words []string) string {
	lower := strings.ToLower(text)
	best := ""
	for _, word := range words {
		needle := strings.ToLower(word)
		if idx := strings.Index(lower, needle); idx >= 0 && len(word) > len(best) {
			best = word
		}
	}
	return best
}

func firstInt(pattern, text string) int {
	re := regexp.MustCompile(pattern)
	match := re.FindStringSubmatch(text)
	if len(match) < 2 {
		return -1
	}
	n, err := strconv.Atoi(match[1])
	if err != nil {
		return -1
	}
	return n
}

// parseOCRScreenshot extracts the handful of fields Valvet's manual match
// form needs from raw OCR text. It never guesses random numbers from the
// scoreboard: a K/D/A slash triplet or labelled stat must exist.
func parseOCRScreenshot(text string) map[string]any {
	out := map[string]any{}
	clean := strings.TrimSpace(text)
	if clean == "" {
		return out
	}
	if mapName := ocrFindWord(clean, ocrMaps); mapName != "" {
		out["map"] = mapName
	}
	if agent := ocrFindWord(clean, ocrAgents); agent != "" {
		out["agent"] = agent
	}
	lower := strings.ToLower(clean)
	if strings.Contains(lower, "victory") || strings.Contains(lower, "you win") || strings.Contains(lower, "match won") {
		out["result"] = "win"
	} else if strings.Contains(lower, "defeat") || strings.Contains(lower, "you lose") || strings.Contains(lower, "match lost") {
		out["result"] = "loss"
	}
	slash := regexp.MustCompile(`(?m)(?:^|\s)(\d{1,2})\s*/\s*(\d{1,2})\s*/\s*(\d{1,2})(?:\s|$)`)
	if match := slash.FindStringSubmatch(clean); len(match) == 4 {
		k, _ := strconv.Atoi(match[1])
		d, _ := strconv.Atoi(match[2])
		a, _ := strconv.Atoi(match[3])
		if k <= 100 && d <= 100 && a <= 100 {
			out["kills"], out["deaths"], out["assists"] = k, d, a
		}
	} else {
		if k := firstInt(`(?i)\bkills?\D{0,14}(\d{1,2})\b`, clean); k >= 0 {
			out["kills"] = k
		}
		if d := firstInt(`(?i)\bdeaths?\D{0,14}(\d{1,2})\b`, clean); d >= 0 {
			out["deaths"] = d
		}
		if a := firstInt(`(?i)\bassists?\D{0,14}(\d{1,2})\b`, clean); a >= 0 {
			out["assists"] = a
		}
	}
	if hs := firstInt(`(?i)(?:head\s*shot|hs)\D{0,14}(\d{1,3})\s*%?`, clean); hs >= 0 && hs <= 100 {
		out["hs"] = hs
	}
	if acs := firstInt(`(?i)(?:combat\s*score|average\s*combat\s*score|acs)\D{0,14}(\d{2,4})`, clean); acs >= 0 && acs <= 2000 {
		out["acs"] = acs
	}
	score := regexp.MustCompile(`(?m)(?:^|\s)(\d{1,2})\s*[-–:]\s*(\d{1,2})(?:\s|$)`)
	if match := score.FindStringSubmatch(clean); len(match) == 3 {
		a, _ := strconv.Atoi(match[1])
		b, _ := strconv.Atoi(match[2])
		if a <= 30 && b <= 30 {
			out["score1"], out["score2"] = a, b
		}
	}
	return out
}

func ocrTempImage(dataURL string) (string, func(), error) {
	parts := strings.SplitN(dataURL, ",", 2)
	if len(parts) != 2 || !strings.HasPrefix(parts[0], "data:image/") {
		return "", func() {}, os.ErrInvalid
	}
	raw, err := base64.StdEncoding.DecodeString(parts[1])
	if err != nil {
		return "", func() {}, err
	}
	tmp, err := os.CreateTemp("", "valvet-ocr-*.png")
	if err != nil {
		return "", func() {}, err
	}
	if _, err := tmp.Write(raw); err != nil {
		tmp.Close()
		os.Remove(tmp.Name())
		return "", func() {}, err
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmp.Name())
		return "", func() {}, err
	}
	return tmp.Name(), func() { _ = os.Remove(tmp.Name()) }, nil
}

func handleOCR(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method", http.StatusMethodNotAllowed)
		return
	}
	var body struct {
		Text string `json:"text"`
		Path string `json:"path"`
		Data string `json:"data"`
	}
	limited := io.LimitReader(r.Body, 16<<20)
	_ = json.NewDecoder(limited).Decode(&body)
	w.Header().Set("Content-Type", "application/json")
	text := strings.TrimSpace(body.Text)
	cleanup := func() {}
	defer func() { cleanup() }()
	if text == "" && strings.TrimSpace(body.Data) != "" {
		path, done, err := ocrTempImage(body.Data)
		if err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "Couldn't read that image."})
			return
		}
		cleanup = done
		body.Path = path
	}
	if text == "" && strings.TrimSpace(body.Path) != "" {
		path := strings.TrimSpace(body.Path)
		if info, err := os.Stat(path); err != nil || info.IsDir() || info.Size() > 15<<20 {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "Choose an image smaller than 15 MB."})
			return
		}
		// Only read local image extensions so the OCR helper can't be pointed
		// at arbitrary files.
		switch strings.ToLower(filepath.Ext(path)) {
		case ".png", ".jpg", ".jpeg", ".bmp", ".webp", ".tif", ".tiff":
		default:
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "Use a PNG or JPG screenshot."})
			return
		}
		read, err := ocrImageFile(path)
		if err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		text = strings.TrimSpace(read)
	}
	if text == "" {
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "text": "", "fields": map[string]any{}, "note": "No text found in the screenshot."})
		return
	}
	_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "text": text, "fields": parseOCRScreenshot(text)})
}
