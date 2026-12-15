package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"
)

const (
	syncFormat     = "valvet-sync-v1"
	syncIterations = 120000
	syncFileName   = "valvet-sync.vsync"
	syncMaxBytes   = 32 << 20
)

type syncEnvelope struct {
	Format     string `json:"format"`
	Salt       string `json:"salt"`
	Nonce      string `json:"nonce"`
	Iterations int    `json:"iterations"`
	Ciphertext string `json:"ciphertext"`
}

type syncPayload struct {
	Version  int               `json:"version"`
	Created  int64             `json:"created"`
	Records  []json.RawMessage `json:"records"`
	Settings map[string]string `json:"settings"`
}

// pbkdf2SHA256 is a small RFC 8018 PBKDF2-HMAC-SHA256 implementation so the
// optional sync feature needs no extra dependency.
func pbkdf2SHA256(password, salt []byte, iterations, length int) []byte {
	hashLen := sha256.Size
	blocks := (length + hashLen - 1) / hashLen
	out := make([]byte, 0, blocks*hashLen)
	for block := 1; block <= blocks; block++ {
		mac := hmac.New(sha256.New, password)
		mac.Write(salt)
		mac.Write([]byte{byte(block >> 24), byte(block >> 16), byte(block >> 8), byte(block)})
		u := mac.Sum(nil)
		t := append([]byte(nil), u...)
		for i := 1; i < iterations; i++ {
			mac = hmac.New(sha256.New, password)
			mac.Write(u)
			u = mac.Sum(nil)
			for j := range t {
				t[j] ^= u[j]
			}
		}
		out = append(out, t...)
	}
	return out[:length]
}

func deriveSyncKey(passphrase string, salt []byte, iterations int) []byte {
	return pbkdf2SHA256([]byte(passphrase), salt, iterations, 32)
}

func encryptSync(plain []byte, passphrase string, iterations int) (syncEnvelope, error) {
	if len(passphrase) < 6 {
		return syncEnvelope{}, errors.New("Use a passphrase of at least 6 characters")
	}
	if iterations < 1000 {
		iterations = syncIterations
	}
	salt := make([]byte, 16)
	nonce := make([]byte, 12)
	if _, err := io.ReadFull(rand.Reader, salt); err != nil {
		return syncEnvelope{}, err
	}
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return syncEnvelope{}, err
	}
	block, err := aes.NewCipher(deriveSyncKey(passphrase, salt, iterations))
	if err != nil {
		return syncEnvelope{}, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return syncEnvelope{}, err
	}
	sealed := gcm.Seal(nil, nonce, plain, []byte(syncFormat))
	return syncEnvelope{
		Format:     syncFormat,
		Salt:       base64.StdEncoding.EncodeToString(salt),
		Nonce:      base64.StdEncoding.EncodeToString(nonce),
		Iterations: iterations,
		Ciphertext: base64.StdEncoding.EncodeToString(sealed),
	}, nil
}

func decryptSync(env syncEnvelope, passphrase string) ([]byte, error) {
	if env.Format != syncFormat {
		return nil, errors.New("Not a Valvet sync file")
	}
	salt, err1 := base64.StdEncoding.DecodeString(env.Salt)
	nonce, err2 := base64.StdEncoding.DecodeString(env.Nonce)
	sealed, err3 := base64.StdEncoding.DecodeString(env.Ciphertext)
	if err1 != nil || err2 != nil || err3 != nil || len(salt) < 8 || len(nonce) != 12 || env.Iterations < 1000 || env.Iterations > 2000000 {
		return nil, errors.New("Sync file is damaged")
	}
	block, err := aes.NewCipher(deriveSyncKey(passphrase, salt, env.Iterations))
	if err != nil {
		return nil, errors.New("Sync file is damaged")
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, errors.New("Sync file is damaged")
	}
	plain, err := gcm.Open(nil, nonce, sealed, []byte(syncFormat))
	if err != nil {
		return nil, errors.New("Wrong passphrase or damaged sync file")
	}
	return plain, nil
}

func readLocalSyncPayload() (syncPayload, error) {
	payload := syncPayload{Version: 1, Created: time.Now().Unix(), Records: []json.RawMessage{}, Settings: map[string]string{}}
	if raw, err := os.ReadFile(recordsPath()); err == nil && len(raw) > 0 {
		_ = json.Unmarshal(raw, &payload.Records)
	}
	if payload.Records == nil {
		payload.Records = []json.RawMessage{}
	}
	for key, value := range readPrefs() {
		if strings.HasPrefix(key, "valvet-") {
			payload.Settings[key] = value
		}
	}
	return payload, nil
}

func syncRecordKey(raw json.RawMessage) string {
	var row struct {
		ID    string `json:"id"`
		When  string `json:"when"`
		Start int64  `json:"started"`
		Map   string `json:"map"`
	}
	if json.Unmarshal(raw, &row) == nil && strings.TrimSpace(row.ID) != "" {
		return "id:" + strings.TrimSpace(row.ID)
	}
	sum := sha256.Sum256(raw)
	return "raw:" + hex.EncodeToString(sum[:12])
}

// mergeSyncPayload unions saved matches by id and combines settings, letting
// the incoming values win when both PCs changed the same key.
func mergeSyncPayload(local, remote syncPayload) (syncPayload, int, int) {
	out := syncPayload{Version: 1, Created: time.Now().Unix(), Records: []json.RawMessage{}, Settings: map[string]string{}}
	for key, value := range local.Settings {
		if strings.HasPrefix(key, "valvet-") {
			out.Settings[key] = value
		}
	}
	changedSettings := 0
	for key, value := range remote.Settings {
		if !strings.HasPrefix(key, "valvet-") {
			continue
		}
		if out.Settings[key] != value {
			changedSettings++
		}
		out.Settings[key] = value
	}
	index := map[string]json.RawMessage{}
	order := []string{}
	for _, raw := range append(append([]json.RawMessage{}, local.Records...), remote.Records...) {
		key := syncRecordKey(raw)
		if _, seen := index[key]; !seen {
			order = append(order, key)
		}
		index[key] = raw
	}
	sort.Strings(order)
	added := 0
	localKeys := map[string]bool{}
	for _, raw := range local.Records {
		localKeys[syncRecordKey(raw)] = true
	}
	for _, key := range order {
		out.Records = append(out.Records, index[key])
		if !localKeys[key] {
			added++
		}
	}
	return out, added, changedSettings
}

func saveLocalSyncPayload(payload syncPayload) error {
	records := payload.Records
	if records == nil {
		records = []json.RawMessage{}
	}
	raw, err := json.Marshal(records)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(recordsPath()), 0o700); err != nil {
		return err
	}
	tmp := recordsPath() + ".tmp"
	if err := os.WriteFile(tmp, raw, 0o600); err != nil {
		return err
	}
	if err := os.Rename(tmp, recordsPath()); err != nil {
		return err
	}
	bag := readPrefs()
	if bag == nil {
		bag = map[string]string{}
	}
	for key, value := range payload.Settings {
		if strings.HasPrefix(key, "valvet-") {
			bag[key] = value
		}
	}
	return writePrefs(bag)
}

func validSyncFolder(raw string) (string, error) {
	folder := strings.TrimSpace(raw)
	if folder == "" {
		return "", errors.New("Choose a sync folder, such as one inside OneDrive or Google Drive")
	}
	info, err := os.Stat(folder)
	if err != nil || !info.IsDir() {
		return "", errors.New("That sync folder does not exist on this PC")
	}
	return folder, nil
}

func handleSync(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method", http.StatusMethodNotAllowed)
		return
	}
	var body struct {
		Action     string `json:"action"`
		Folder     string `json:"folder"`
		Passphrase string `json:"passphrase"`
	}
	_ = json.NewDecoder(io.LimitReader(r.Body, 8000)).Decode(&body)
	w.Header().Set("Content-Type", "application/json")
	action := strings.ToLower(strings.TrimSpace(body.Action))
	folder, err := validSyncFolder(body.Folder)
	if err != nil {
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	file := filepath.Join(folder, syncFileName)
	if action == "status" {
		info, statErr := os.Stat(file)
		out := map[string]any{"ok": true, "exists": statErr == nil, "file": file, "name": syncFileName}
		if statErr == nil {
			out["size"] = info.Size()
			out["modified"] = info.ModTime().UTC().Format(time.RFC3339)
		}
		_ = json.NewEncoder(w).Encode(out)
		return
	}
	if action != "push" && action != "pull" && action != "sync" {
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "Unknown sync action"})
		return
	}
	if len(body.Passphrase) < 6 {
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": "Use a passphrase of at least 6 characters"})
		return
	}
	local, err := readLocalSyncPayload()
	if err != nil {
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	readRemote := func() (syncPayload, error) {
		raw, err := os.ReadFile(file)
		if err != nil {
			return syncPayload{}, errors.New("No sync file in that folder yet. Push this PC first.")
		}
		if len(raw) > syncMaxBytes {
			return syncPayload{}, errors.New("Sync file is too large")
		}
		var env syncEnvelope
		if err := json.Unmarshal(raw, &env); err != nil {
			return syncPayload{}, errors.New("Sync file is damaged")
		}
		plain, err := decryptSync(env, body.Passphrase)
		if err != nil {
			return syncPayload{}, err
		}
		var payload syncPayload
		if err := json.Unmarshal(plain, &payload); err != nil {
			return syncPayload{}, errors.New("Sync file is damaged")
		}
		return payload, nil
	}
	writeRemote := func(payload syncPayload) error {
		plain, err := json.Marshal(payload)
		if err != nil {
			return err
		}
		env, err := encryptSync(plain, body.Passphrase, syncIterations)
		if err != nil {
			return err
		}
		raw, err := json.MarshalIndent(env, "", "  ")
		if err != nil {
			return err
		}
		tmp := file + ".tmp"
		if err := os.WriteFile(tmp, raw, 0o600); err != nil {
			return err
		}
		return os.Rename(tmp, file)
	}
	switch action {
	case "push":
		if err := writeRemote(local); err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "message": "Encrypted and saved to " + syncFileName + ".", "records": len(local.Records), "settings": len(local.Settings)})
	case "pull":
		remote, err := readRemote()
		if err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		merged, added, settings := mergeSyncPayload(local, remote)
		recordsMu.Lock()
		err = saveLocalSyncPayload(merged)
		recordsMu.Unlock()
		if err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "message": "Merged " + plural(added, "match") + " and " + plural(settings, "setting") + " from the folder.", "added": added, "settings": settings, "records": len(merged.Records)})
	case "sync":
		remote, err := readRemote()
		if err == nil {
			merged, added, settings := mergeSyncPayload(local, remote)
			recordsMu.Lock()
			err = saveLocalSyncPayload(merged)
			recordsMu.Unlock()
			if err != nil {
				_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
				return
			}
			local = merged
			if err := writeRemote(local); err != nil {
				_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
				return
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "message": "Two-way sync done. Added " + plural(added, "match") + " and " + plural(settings, "setting") + ".", "added": added, "settings": settings, "records": len(local.Records)})
			return
		}
		// First sync on a new folder: push this PC's encrypted data.
		if err := writeRemote(local); err != nil {
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "message": "Created the encrypted sync file in that folder.", "added": 0, "settings": 0, "records": len(local.Records)})
	}
}

func plural(n int, word string) string {
	if n == 1 {
		return "1 " + word
	}
	if word == "match" {
		return strings.TrimSpace(strings.Join([]string{strconv.Itoa(n), "matches"}, " "))
	}
	return strings.TrimSpace(strings.Join([]string{strconv.Itoa(n), word + "s"}, " "))
}

func registerExtraRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/esports/calendar.ics", handleCalendarICS)
	mux.HandleFunc("/api/webhook", handleWebhook)
	mux.HandleFunc("/api/ocr", handleOCR)
	mux.HandleFunc("/api/backups", handleBackups)
	mux.HandleFunc("/api/sync", handleSync)
}
