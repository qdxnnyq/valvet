package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

type savedReplay struct {
	Name  string `json:"name"`
	Patch string `json:"patch"`
	Bytes int64  `json:"bytes"`
	Saved string `json:"saved"`
}

func valorantSessions() map[string]any {
	port, password, err := readLockfile()
	if err != nil || port == "" {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 700*time.Millisecond)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://127.0.0.1:"+port+"/product-session/v1/external-sessions", nil)
	if err != nil {
		return nil
	}
	req.Header.Set("Authorization", "Basic "+base64.StdEncoding.EncodeToString([]byte("riot:"+password)))
	res, err := quietLocal.Do(req)
	if err != nil {
		return nil
	}
	defer res.Body.Close()
	if res.StatusCode >= 400 {
		return nil
	}
	var body map[string]any
	if json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(&body) != nil {
		return nil
	}
	return body
}

func valorantOpen() bool {
	for _, item := range valorantSessions() {
		row := asMap(item)
		if strings.EqualFold(str(pick(row, "productId", "ProductId")), "valorant") {
			return true
		}
	}
	return false
}

func askValorantReplay(id string) bool {
	port, password, err := readLockfile()
	if err != nil || port == "" || id == "" {
		return false
	}
	auth := "Basic " + base64.StdEncoding.EncodeToString([]byte("riot:"+password))
	body, _ := json.Marshal(map[string]any{
		"productId":   "valorant",
		"patchlineId": "live",
		"arguments":   []string{"-replay=" + id},
	})
	paths := []string{
		"/product-session/v1/external-sessions",
		"/riotclient/launch-product?product=valorant&patchline=live&args=-replay%3D" + id,
	}
	for _, path := range paths {
		ctx, cancel := context.WithTimeout(context.Background(), 900*time.Millisecond)
		req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://127.0.0.1:"+port+path, bytes.NewReader(body))
		if err != nil {
			cancel()
			continue
		}
		req.Header.Set("Authorization", auth)
		req.Header.Set("Content-Type", "application/json")
		res, err := quietLocal.Do(req)
		cancel()
		if err != nil || res == nil {
			continue
		}
		io.Copy(io.Discard, io.LimitReader(res.Body, 4096))
		res.Body.Close()
		if res.StatusCode < 400 {
			return true
		}
	}
	return false
}

var replayScan struct {
	mu sync.Mutex
	at time.Time
}

func maybeArchiveReplays() {
	replayScan.mu.Lock()
	due := replayScan.at.IsZero() || time.Since(replayScan.at) >= 90*time.Second
	replayScan.mu.Unlock()
	if due {
		go archiveReplays()
	}
}

func replayDir() string {
	return filepath.Join(valvetBase(), "replays")
}

func valorantDemos() []string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		return nil
	}
	return []string{
		filepath.Join(base, "VALORANT", "Saved", "Demos"),
		filepath.Join(base, "VALORANT", "Saved", "Replays"),
	}
}

func valorantPatchLabel() string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		return ""
	}
	text := readTail(filepath.Join(base, "VALORANT", "Saved", "Logs", "ShooterGame.log"), 400_000)
	return parseClientVersion(text)
}

func archiveReplays() []savedReplay {
	replayScan.mu.Lock()
	if time.Since(replayScan.at) < 90*time.Second {
		rows := loadReplayIndex()
		replayScan.mu.Unlock()
		return rows
	}
	replayScan.at = time.Now()
	replayScan.mu.Unlock()
	dir := replayDir()
	_ = os.MkdirAll(dir, 0o755)
	patch := valorantPatchLabel()
	have := map[string]savedReplay{}
	for _, row := range loadReplayIndex() {
		have[strings.ToLower(row.Name)] = row
	}
	for _, root := range valorantDemos() {
		entries, err := os.ReadDir(root)
		if err != nil {
			continue
		}
		for _, entry := range entries {
			if entry.IsDir() || !strings.EqualFold(filepath.Ext(entry.Name()), ".vrf") {
				continue
			}
			info, err := entry.Info()
			if err != nil || info.Size() < 1024 {
				continue
			}
			key := strings.ToLower(entry.Name())
			dest := filepath.Join(dir, entry.Name())
			if prev, ok := have[key]; ok && prev.Bytes == info.Size() {
				if _, err := os.Stat(dest); err == nil {
					continue
				}
			}
			if copyFile(filepath.Join(root, entry.Name()), dest) != nil {
				continue
			}
			label := patch
			if label == "" {
				if prev, ok := have[key]; ok {
					label = prev.Patch
				}
			}
			have[key] = savedReplay{Name: entry.Name(), Patch: label, Bytes: info.Size(), Saved: time.Now().Format(time.RFC3339)}
		}
	}
	rows := make([]savedReplay, 0, len(have))
	for _, row := range have {
		info, err := os.Stat(filepath.Join(dir, row.Name))
		if err != nil {
			continue
		}
		row.Bytes = info.Size()
		rows = append(rows, row)
	}
	sort.Slice(rows, func(i, j int) bool { return rows[i].Saved > rows[j].Saved })
	limits := currentReplayLimits()
	rows = pruneReplaysWithin(dir, rows, time.Now(), limits.KeepAge, limits.CapBytes)
	raw, err := json.Marshal(rows)
	if err == nil {
		_ = os.WriteFile(filepath.Join(dir, "index.json"), raw, 0o600)
	}
	return rows
}

const (
	// Replay archives are copies of .vrf files, so they are capped both by
	// age and by total size to keep app data from growing without limit.
	replayKeepAge  = 90 * 24 * time.Hour
	replayMaxBytes = 4 << 30
)

// pruneReplays removes archived replays older than replayKeepAge and then
// the oldest remaining ones until the archive fits within maxBytes. The
// input is expected to be sorted newest first; the kept list is returned in
// the same order.
type replayLimits struct {
	CapGB    int
	CapBytes int64
	KeepDays int
	KeepAge  time.Duration
}

// currentReplayLimits reads the replay archive limits saved from Settings.
// Unknown or missing values fall back to the defaults (4 GB, 90 days).
func currentReplayLimits() replayLimits {
	bag := readPrefs()
	capGB := 4
	switch bag["valvet-replay-cap"] {
	case "1":
		capGB = 1
	case "2":
		capGB = 2
	case "8":
		capGB = 8
	}
	keepDays := 90
	switch bag["valvet-replay-keep"] {
	case "30":
		keepDays = 30
	case "180":
		keepDays = 180
	}
	return replayLimits{CapGB: capGB, CapBytes: int64(capGB) << 30, KeepDays: keepDays, KeepAge: time.Duration(keepDays) * 24 * time.Hour}
}

func pruneReplays(dir string, rows []savedReplay, now time.Time, maxBytes int64) []savedReplay {
	return pruneReplaysWithin(dir, rows, now, replayKeepAge, maxBytes)
}

// pruneReplaysWithin applies both the age limit and the size cap, deleting
// expired and then oldest files until the archive fits.
func pruneReplaysWithin(dir string, rows []savedReplay, now time.Time, maxAge time.Duration, maxBytes int64) []savedReplay {
	kept := make([]savedReplay, 0, len(rows))
	var total int64
	for _, row := range rows {
		path := filepath.Join(dir, filepath.Base(row.Name))
		expired := false
		if when, err := time.Parse(time.RFC3339, row.Saved); err == nil {
			expired = now.Sub(when) > maxAge
		} else if info, err := os.Stat(path); err == nil {
			expired = now.Sub(info.ModTime()) > maxAge
		}
		if expired {
			_ = os.Remove(path)
			continue
		}
		info, err := os.Stat(path)
		if err != nil {
			continue
		}
		row.Bytes = info.Size()
		kept = append(kept, row)
		total += row.Bytes
	}
	for len(kept) > 0 && total > maxBytes {
		oldest := kept[len(kept)-1]
		_ = os.Remove(filepath.Join(dir, filepath.Base(oldest.Name)))
		total -= oldest.Bytes
		kept = kept[:len(kept)-1]
	}
	return kept
}

type replayArchive struct {
	OK         bool          `json:"ok"`
	Game       bool          `json:"game"`
	Error      string        `json:"error,omitempty"`
	Replays    []savedReplay `json:"replays"`
	Bytes      int64         `json:"bytes"`
	Count      int           `json:"count"`
	CapGB      int           `json:"cap_gb"`
	CapBytes   int64         `json:"cap_bytes"`
	KeepDays   int           `json:"keep_days"`
	Pruned     int           `json:"pruned,omitempty"`
	FreedBytes int64         `json:"freed_bytes,omitempty"`
	Freed      string        `json:"freed,omitempty"`
}

func replayArchiveView(rows []savedReplay) replayArchive {
	limits := currentReplayLimits()
	list := make([]savedReplay, 0, len(rows))
	var total int64
	for _, row := range rows {
		list = append(list, row)
		total += row.Bytes
	}
	return replayArchive{OK: true, Game: valorantOpen(), Replays: list, Bytes: total, Count: len(list), CapGB: limits.CapGB, CapBytes: limits.CapBytes, KeepDays: limits.KeepDays}
}

// pruneReplaysNow applies the configured age and size limits to the archive
// immediately, without rescanning VALORANT's demo folders.
func pruneReplaysNow() ([]savedReplay, int64, int) {
	dir := replayDir()
	rows := loadReplayIndex()
	sort.Slice(rows, func(i, j int) bool { return rows[i].Saved > rows[j].Saved })
	var before int64
	for _, row := range rows {
		if info, err := os.Stat(filepath.Join(dir, filepath.Base(row.Name))); err == nil {
			before += info.Size()
		}
	}
	limits := currentReplayLimits()
	kept := pruneReplaysWithin(dir, rows, time.Now(), limits.KeepAge, limits.CapBytes)
	if raw, err := json.Marshal(kept); err == nil {
		_ = os.WriteFile(filepath.Join(dir, "index.json"), raw, 0o600)
	}
	var after int64
	for _, row := range kept {
		after += row.Bytes
	}
	return kept, before - after, len(rows) - len(kept)
}

func loadReplayIndex() []savedReplay {
	raw, err := os.ReadFile(filepath.Join(replayDir(), "index.json"))
	if err != nil {
		return nil
	}
	var rows []savedReplay
	if json.Unmarshal(raw, &rows) != nil {
		return nil
	}
	return rows
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
		return err
	}
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	defer out.Close()
	_, err = io.Copy(out, in)
	return err
}

func replayPath(name string) (string, bool) {
	name = filepath.Base(strings.TrimSpace(name))
	if name == "" || name == "." || !strings.EqualFold(filepath.Ext(name), ".vrf") {
		return "", false
	}
	path := filepath.Join(replayDir(), name)
	if _, err := os.Stat(path); err != nil {
		return "", false
	}
	return path, true
}

func placeDemo(path string) {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" || path == "" {
		return
	}
	destDir := filepath.Join(base, "VALORANT", "Saved", "Demos")
	if err := os.MkdirAll(destDir, 0o755); err != nil {
		return
	}
	dest := filepath.Join(destDir, filepath.Base(path))
	src, err := os.Stat(path)
	if err != nil {
		return
	}
	if dst, err := os.Stat(dest); err == nil && dst.Size() == src.Size() {
		return
	}
	_ = copyFile(path, dest)
}
