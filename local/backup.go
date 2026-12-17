package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	backupKeep    = 12
	backupTick    = 20 * time.Minute
	backupMaxFile = 16 << 20
)

// backupEvery is how often an automatic restore point is saved. Zero means
// only the Create restore point button makes one. The choice is the pref
// valvet-backup-every: daily (default), weekly, monthly, manual or off.
func backupEvery() time.Duration {
	switch strings.ToLower(strings.TrimSpace(readPrefs()["valvet-backup-every"])) {
	case "off", "never", "manual":
		return 0
	case "weekly":
		return 7 * 24 * time.Hour
	case "monthly":
		return 30 * 24 * time.Hour
	default:
		return 24 * time.Hour
	}
}

func backupScheduleName() string {
	switch strings.ToLower(strings.TrimSpace(readPrefs()["valvet-backup-every"])) {
	case "off", "never":
		return "off"
	case "manual":
		return "manual"
	case "weekly":
		return "weekly"
	case "monthly":
		return "monthly"
	default:
		return "daily"
	}
}

// backupDue reports whether the newest restore point is older than the chosen
// schedule. A missing or unreadable stamp counts as due.
func backupScheduleName2(value string) string {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "off", "never":
		return "off"
	case "manual":
		return "manual"
	case "weekly":
		return "weekly"
	case "monthly":
		return "monthly"
	default:
		return "daily"
	}
}

func backupDue(rows []backupView, now time.Time, every time.Duration) bool {
	if every <= 0 {
		return false
	}
	if len(rows) == 0 {
		return true
	}
	when, err := time.Parse(time.RFC3339, rows[0].When)
	if err != nil {
		return true
	}
	return now.Sub(when) >= every
}

type backupManifest struct {
	Name   string   `json:"name"`
	Reason string   `json:"reason"`
	When   string   `json:"when"`
	Files  []string `json:"files"`
	Bytes  int64    `json:"bytes"`
}

type backupView struct {
	Name   string   `json:"name"`
	Reason string   `json:"reason"`
	When   string   `json:"when"`
	Files  []string `json:"files"`
	Bytes  int64    `json:"bytes"`
	Auto   bool     `json:"auto"`
}

type backupUndo struct {
	Safety   string `json:"safety"`
	Restored string `json:"restored"`
	At       string `json:"at"`
}

type backupStore struct {
	Base  string
	Prefs string
	Root  string
}

func defaultBackupStore() backupStore {
	base := valvetBase()
	return backupStore{Base: base, Prefs: filepath.Dir(prefsPath()), Root: filepath.Join(base, "backups")}
}

func (s backupStore) sources() map[string]string {
	// Relative entry name -> absolute source path. The namespace keeps prefs
	// (settings.json in APPDATA) separate from files in LOCALAPPDATA.
	out := map[string]string{}
	for _, name := range []string{"records.json", "social.json", "watch-seen.json", "pings.json", "last-act.json"} {
		out["base/"+name] = filepath.Join(s.Base, name)
	}
	out["prefs/settings.json"] = filepath.Join(s.Prefs, "settings.json")
	return out
}

func (s backupStore) dest(entry string) (string, bool) {
	clean := filepath.Clean(filepath.FromSlash(entry))
	if strings.HasPrefix(clean, "base"+string(filepath.Separator)) {
		return filepath.Join(s.Base, strings.TrimPrefix(clean, "base"+string(filepath.Separator))), true
	}
	if strings.HasPrefix(clean, "prefs"+string(filepath.Separator)) {
		return filepath.Join(s.Prefs, strings.TrimPrefix(clean, "prefs"+string(filepath.Separator))), true
	}
	return "", false
}

func copyFileAtomic(from, to string) error {
	info, err := os.Stat(from)
	if err != nil {
		return err
	}
	if info.Size() > backupMaxFile {
		return errors.New("file is too large to back up")
	}
	if err := os.MkdirAll(filepath.Dir(to), 0o700); err != nil {
		return err
	}
	in, err := os.Open(from)
	if err != nil {
		return err
	}
	defer in.Close()
	tmp := to + ".tmp"
	out, err := os.OpenFile(tmp, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, io.LimitReader(in, backupMaxFile+1)); err != nil {
		out.Close()
		os.Remove(tmp)
		return err
	}
	if err := out.Close(); err != nil {
		os.Remove(tmp)
		return err
	}
	return os.Rename(tmp, to)
}

func (s backupStore) uniqueName(now time.Time, reason string) string {
	base := "snap-" + now.Format("20060102-150405")
	if reason != "auto" {
		base += "-" + filepath.Base(reason)
	}
	name := base
	for i := 2; ; i++ {
		if _, err := os.Stat(filepath.Join(s.Root, name)); os.IsNotExist(err) {
			return name
		}
		name = fmt.Sprintf("%s-%d", base, i)
	}
}

// Create copies the small user data files into a timestamped snapshot. Missing
// files are fine (a fresh install may not have records yet).
func (s backupStore) Create(reason string, now time.Time, rotate bool) (backupView, error) {
	if err := os.MkdirAll(s.Root, 0o700); err != nil {
		return backupView{}, err
	}
	if reason == "" {
		reason = "manual"
	}
	name := s.uniqueName(now, reason)
	dir := filepath.Join(s.Root, name)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return backupView{}, err
	}
	manifest := backupManifest{Name: name, Reason: reason, When: now.UTC().Format(time.RFC3339), Files: []string{}}
	for entry, src := range s.sources() {
		info, err := os.Stat(src)
		if err != nil || info.IsDir() || info.Size() > backupMaxFile {
			continue
		}
		dest := filepath.Join(dir, filepath.FromSlash(entry))
		if err := copyFileAtomic(src, dest); err != nil {
			_ = os.RemoveAll(dir)
			return backupView{}, err
		}
		manifest.Files = append(manifest.Files, entry)
		manifest.Bytes += info.Size()
	}
	sort.Strings(manifest.Files)
	raw, _ := json.MarshalIndent(manifest, "", "  ")
	if err := os.WriteFile(filepath.Join(dir, "manifest.json"), raw, 0o600); err != nil {
		_ = os.RemoveAll(dir)
		return backupView{}, err
	}
	if rotate {
		s.rotate(name)
	}
	return backupView{Name: manifest.Name, Reason: manifest.Reason, When: manifest.When, Files: manifest.Files, Bytes: manifest.Bytes, Auto: reason == "auto"}, nil
}

func (s backupStore) rotate(keepName string) {
	entries, err := os.ReadDir(s.Root)
	if err != nil {
		return
	}
	names := []string{}
	for _, entry := range entries {
		if entry.IsDir() && strings.HasPrefix(entry.Name(), "snap-") {
			names = append(names, entry.Name())
		}
	}
	sort.Strings(names)
	for len(names) > backupKeep {
		drop := names[0]
		if drop == keepName {
			drop = names[1]
			names = append(names[1:], names[0])
		}
		_ = os.RemoveAll(filepath.Join(s.Root, drop))
		names = names[1:]
	}
}

func (s backupStore) readManifest(name string) (backupManifest, error) {
	if name == "" || strings.ContainsAny(name, `/\`) || !strings.HasPrefix(name, "snap-") {
		return backupManifest{}, errors.New("restore point not found")
	}
	raw, err := os.ReadFile(filepath.Join(s.Root, name, "manifest.json"))
	if err != nil {
		return backupManifest{}, errors.New("restore point not found")
	}
	var manifest backupManifest
	if err := json.Unmarshal(raw, &manifest); err != nil {
		return backupManifest{}, errors.New("restore point is damaged")
	}
	return manifest, nil
}

func (s backupStore) List() []backupView {
	entries, err := os.ReadDir(s.Root)
	if err != nil {
		return []backupView{}
	}
	out := []backupView{}
	for _, entry := range entries {
		if !entry.IsDir() || !strings.HasPrefix(entry.Name(), "snap-") {
			continue
		}
		manifest, err := s.readManifest(entry.Name())
		if err != nil {
			continue
		}
		out = append(out, backupView{Name: manifest.Name, Reason: manifest.Reason, When: manifest.When, Files: manifest.Files, Bytes: manifest.Bytes, Auto: manifest.Reason == "auto"})
	}
	sort.Slice(out, func(i, j int) bool {
		return out[i].When > out[j].When || (out[i].When == out[j].When && out[i].Name > out[j].Name)
	})
	return out
}

func (s backupStore) restoreFiles(manifest backupManifest, dir string) error {
	for _, entry := range manifest.Files {
		to, ok := s.dest(entry)
		if !ok {
			continue
		}
		from := filepath.Join(dir, filepath.FromSlash(entry))
		if _, err := os.Stat(from); err != nil {
			continue
		}
		if err := copyFileAtomic(from, to); err != nil {
			return err
		}
	}
	return nil
}

func (s backupStore) writeUndo(undo backupUndo) {
	raw, _ := json.MarshalIndent(undo, "", "  ")
	_ = os.WriteFile(filepath.Join(s.Root, "undo.json"), raw, 0o600)
}

func (s backupStore) readUndo() backupUndo {
	var undo backupUndo
	raw, err := os.ReadFile(filepath.Join(s.Root, "undo.json"))
	if err == nil {
		_ = json.Unmarshal(raw, &undo)
	}
	return undo
}

// Restore takes a safety snapshot first, so one click can always be undone.
func (s backupStore) Restore(name string, now time.Time) (backupView, error) {
	manifest, err := s.readManifest(name)
	if err != nil {
		return backupView{}, err
	}
	safety, err := s.Create("before-restore", now, false)
	if err != nil {
		return backupView{}, err
	}
	if err := s.restoreFiles(manifest, filepath.Join(s.Root, name)); err != nil {
		return backupView{}, err
	}
	s.writeUndo(backupUndo{Safety: safety.Name, Restored: name, At: now.UTC().Format(time.RFC3339)})
	return safety, nil
}

func (s backupStore) Undo(now time.Time) (string, error) {
	undo := s.readUndo()
	if undo.Safety == "" {
		return "", errors.New("nothing to undo")
	}
	manifest, err := s.readManifest(undo.Safety)
	if err != nil {
		return "", errors.New("the safety restore point is no longer available")
	}
	if err := s.restoreFiles(manifest, filepath.Join(s.Root, undo.Safety)); err != nil {
		return "", err
	}
	s.writeUndo(backupUndo{})
	return undo.Restored, nil
}

var backupOnce sync.Once

func startBackupLoop() {
	backupOnce.Do(func() {
		go func() {
			store := defaultBackupStore()
			run := func() {
				now := time.Now()
				if !backupDue(store.List(), now, backupEvery()) {
					return
				}
				recordsMu.Lock()
				_, _ = store.Create("auto", now, true)
				recordsMu.Unlock()
			}
			run()
			ticker := time.NewTicker(backupTick)
			defer ticker.Stop()
			for range ticker.C {
				run()
			}
		}()
	})
}

func handleBackups(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	store := defaultBackupStore()
	if r.Method == http.MethodGet {
		undo := store.readUndo()
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "backups": store.List(), "undo": undo.Safety != "", "restored": undo.Restored, "every": backupScheduleName()})
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "method", http.StatusMethodNotAllowed)
		return
	}
	var body struct {
		Action string `json:"action"`
		Name   string `json:"name"`
	}
	_ = json.NewDecoder(io.LimitReader(r.Body, 4000)).Decode(&body)
	recordsMu.Lock()
	defer recordsMu.Unlock()
	now := time.Now()
	switch strings.ToLower(strings.TrimSpace(body.Action)) {
	case "schedule":
		bag := readPrefs()
		bag["valvet-backup-every"] = backupScheduleName2(body.Name)
		_ = writePrefs(bag)
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "every": backupScheduleName(), "backups": store.List()})
	case "create":
		view, err := store.Create("manual", now, true)
		if err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "backup": view, "backups": store.List()})
	case "restore":
		safety, err := store.Restore(body.Name, now)
		if err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "message": "Restored " + body.Name + ". Use Undo to go back.", "safety": safety.Name, "backups": store.List(), "undo": true})
	case "undo":
		restored, err := store.Undo(now)
		if err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "message": "Undid the restore. Back to " + restored + ".", "backups": store.List(), "undo": false})
	default:
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "Unknown backup action"})
	}
}
