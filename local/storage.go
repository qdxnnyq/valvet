package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

type storageItem struct {
	ID        string `json:"id"`
	Label     string `json:"label"`
	Detail    string `json:"detail,omitempty"`
	Bytes     int64  `json:"bytes"`
	Size      string `json:"size"`
	Count     int    `json:"count,omitempty"`
	Clearable bool   `json:"clearable"`
}

type storageView struct {
	OK      bool          `json:"ok"`
	Label   string        `json:"label"`
	Detail  string        `json:"detail"`
	Cleared string        `json:"cleared,omitempty"`
	Videos  string        `json:"videos,omitempty"`
	Items   []storageItem `json:"items"`
}

func formatBytes(n int64) string {
	if n < 0 {
		n = 0
	}
	switch {
	case n < 1024:
		return fmt.Sprintf("%d B", n)
	case n < 1024*1024:
		return fmt.Sprintf("%.1f KB", float64(n)/1024)
	case n < 1024*1024*1024:
		return fmt.Sprintf("%.1f MB", float64(n)/(1024*1024))
	default:
		return fmt.Sprintf("%.2f GB", float64(n)/(1024*1024*1024))
	}
}

func fileSize(path string) int64 {
	info, err := os.Stat(path)
	if err != nil || info.IsDir() {
		return 0
	}
	return info.Size()
}

func dirSize(root string) int64 {
	var n int64
	_ = filepath.Walk(root, func(path string, info os.FileInfo, err error) error {
		if err != nil || info == nil || info.IsDir() {
			return nil
		}
		n += info.Size()
		return nil
	})
	return n
}

func sameDir(a, b string) bool {
	if a == "" || b == "" {
		return false
	}
	aa, errA := filepath.Abs(a)
	bb, errB := filepath.Abs(b)
	if errA != nil || errB != nil {
		return strings.EqualFold(filepath.Clean(a), filepath.Clean(b))
	}
	return strings.EqualFold(aa, bb)
}

func storagePaths() (base, web, pics string) {
	base = valvetBase()
	if app := os.Getenv("APPDATA"); app != "" {
		web = filepath.Join(app, "Valvet")
		if sameDir(web, base) {
			web = ""
		}
	}
	if home, err := os.UserHomeDir(); err == nil {
		pics = filepath.Join(home, "Pictures", "Valvet")
	}
	return base, web, pics
}

func storageNow() storageView {
	base, web, pics := storagePaths()
	games := fileSize(filepath.Join(base, "records.json"))
	cache := dirSize(cacheDir())
	all := dirSize(base)
	webN := dirSize(web)
	picN := dirSize(pics)
	vidN := int64(0)
	vidCount := 0
	if videos, err := roundVideoDir(); err == nil {
		vidN = dirSize(videos)
		entries, _ := os.ReadDir(videos)
		for _, entry := range entries {
			if entry.IsDir() {
				continue
			}
			ext := strings.ToLower(filepath.Ext(entry.Name()))
			if ext == ".mp4" || ext == ".webm" {
				vidCount++
			}
		}
	}
	total := all + webN + picN + vidN
	parts := []string{}
	if games > 0 {
		parts = append(parts, "Games "+formatBytes(games))
	}
	if cache > 0 {
		parts = append(parts, "Cache "+formatBytes(cache))
	}
	if webN > 0 {
		parts = append(parts, "App "+formatBytes(webN))
	}
	if picN > 0 {
		parts = append(parts, "Pictures "+formatBytes(picN))
	}
	if vidN > 0 {
		parts = append(parts, "Round videos "+formatBytes(vidN))
	}
	detail := "No round videos yet."
	if vidCount == 1 {
		detail = "1 round video in Videos\\Valvet."
	} else if vidCount > 1 {
		detail = fmt.Sprintf("%d round videos in Videos\\Valvet.", vidCount)
	} else if len(parts) > 0 {
		detail = strings.Join(parts, " · ")
	}
	items := []storageItem{
		storageRow("history", "History and records", "Matches, acts, watch list and social notes. Kept.", fileSize(filepath.Join(base, "records.json"))+fileSize(filepath.Join(base, "last-act.json"))+fileSize(filepath.Join(base, "watch-seen.json"))+fileSize(filepath.Join(base, "pings.json"))+fileSize(filepath.Join(base, "social.json"))+dirSize(filepath.Join(base, "acts"))+dirSize(filepath.Join(base, "rounds")), 0, false),
		storageRow("settings", "Settings and token", "Preferences, window state and API token. Kept.", fileSize(prefsPath())+fileSize(filepath.Join(base, "window.json"))+fileSize(filepath.Join(base, "api.token")), 0, false),
		storageRow("cache", "Riot and WebView cache", "Safe to delete; downloads again when needed.", dirSize(cacheDir())+cacheDirsSize(web)+cacheDirsSize(filepath.Join(base, "webview")), 0, true),
		storageRow("art", "Artwork cache", "Agent, map and skin images. Safe to delete.", dirSize(filepath.Join(base, "art")), 0, true),
		storageRow("replays", "Replay archive", "Copies kept from VALORANT replays. Managed below.", dirSize(replayDir()), countFiles(replayDir(), ".vrf"), false),
		storageRow("diagnostics", "Diagnostics captures", "Short recordings you started from Settings. Safe to delete.", dirSize(filepath.Join(base, "diagnostics")), countFiles(filepath.Join(base, "diagnostics"), ".jsonl"), true),
		storageRow("log", "App log", "Closed client, match found and update notes. Kept.", fileSize(filepath.Join(base, "valvet.log")), 0, false),
		storageRow("media", "Sounds and backgrounds", "Files you picked for alerts and the app background. Kept.", dirSize(filepath.Join(base, "media")), 0, false),
		storageRow("pictures", "Pictures folder", "Screenshots and clips saved to Pictures\\Valvet.", picN, 0, true),
	}
	if web != "" {
		if webAll := dirSize(web); webAll > cacheDirsSize(web) {
			items = append(items, storageRow("webdata", "WebView profile", "Browser data for the app window. Kept.", webAll-cacheDirsSize(web), 0, false))
		}
	}
	if vidN > 0 || vidCount > 0 {
		items = append(items, storageRow("videos", "Round videos", "Clips saved to Videos\\Valvet.", vidN, vidCount, false))
	}
	return storageView{OK: true, Label: "Using " + formatBytes(total) + ".", Detail: detail, Videos: formatBytes(vidN), Items: items}
}

func storageRow(id, label, detail string, bytes int64, count int, clearable bool) storageItem {
	return storageItem{ID: id, Label: label, Detail: detail, Bytes: bytes, Size: formatBytes(bytes), Count: count, Clearable: clearable}
}

func countFiles(root string, exts ...string) int {
	entries, err := os.ReadDir(root)
	if err != nil {
		return 0
	}
	n := 0
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		if len(exts) == 0 {
			n++
			continue
		}
		ext := strings.ToLower(filepath.Ext(entry.Name()))
		for _, want := range exts {
			if ext == want {
				n++
				break
			}
		}
	}
	return n
}

func removeDirCount(path string) int64 {
	if path == "" {
		return 0
	}
	n := dirSize(path)
	_ = os.RemoveAll(path)
	return n
}

func clearStorageItem(id string) storageView {
	id = strings.ToLower(strings.TrimSpace(id))
	if id == "" || id == "old" || id == "all" {
		return clearOldStorage()
	}
	base, web, pics := storagePaths()
	var freed int64
	label := ""
	switch id {
	case "cache":
		freed += removeDirCount(cacheDir())
		freed += dropCacheDirs(web)
		freed += dropCacheDirs(filepath.Join(base, "webview"))
		label = "cache"
	case "art":
		freed = removeDirCount(filepath.Join(base, "art"))
		label = "artwork"
	case "diagnostics":
		freed = removeDirCount(filepath.Join(base, "diagnostics"))
		label = "diagnostics"
	case "pictures":
		freed = removeDirCount(pics)
		label = "pictures"
	default:
		view := storageNow()
		view.Cleared = "Nothing to delete there."
		return view
	}
	view := storageNow()
	if freed > 0 {
		view.Cleared = "Cleared " + formatBytes(freed) + " of " + label + "."
	} else {
		view.Cleared = "Nothing to delete."
	}
	return view
}

func clearOldStorage() storageView {
	base, web, pics := storagePaths()
	before := dirSize(cacheDir()) + dirSize(pics)
	_ = os.RemoveAll(cacheDir())
	if pics != "" {
		_ = os.RemoveAll(pics)
	}
	before += dropCacheDirs(web)
	before += dropCacheDirs(filepath.Join(base, "webview"))
	view := storageNow()
	if before > 0 {
		view.Cleared = "Cleared " + formatBytes(before) + "."
	} else {
		view.Cleared = "Nothing old to delete."
	}
	return view
}

func cacheDirs(root string, remove bool) int64 {
	if root == "" {
		return 0
	}
	if _, err := os.Stat(root); err != nil {
		return 0
	}
	var hit []string
	_ = filepath.Walk(root, func(path string, info os.FileInfo, err error) error {
		if err != nil || info == nil || !info.IsDir() {
			return nil
		}
		switch strings.ToLower(info.Name()) {
		case "cache", "code cache", "gpucache", "dawngraphitecache", "dawnwebgpucache", "shadercache", "grshadercache", "cachestorage":
			hit = append(hit, path)
			return filepath.SkipDir
		}
		return nil
	})
	var n int64
	for _, path := range hit {
		n += dirSize(path)
		if remove {
			_ = os.RemoveAll(path)
		}
	}
	return n
}

func dropCacheDirs(root string) int64 { return cacheDirs(root, true) }

func cacheDirsSize(root string) int64 { return cacheDirs(root, false) }
