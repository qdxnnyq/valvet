package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

func gunLabel(id string) string {
	name := weaponName(strings.ToLower(strings.TrimSpace(id)))
	if name == "" || name == "Weapon" {
		return ""
	}
	return name
}

func gunsText(guns map[string]int) string {
	type pair struct {
		name string
		n    int
	}
	rows := []pair{}
	for name, n := range guns {
		name = strings.TrimSpace(name)
		if name == "" || n <= 0 {
			continue
		}
		rows = append(rows, pair{name, n})
	}
	sort.Slice(rows, func(i, j int) bool {
		if rows[i].n != rows[j].n {
			return rows[i].n > rows[j].n
		}
		return rows[i].name < rows[j].name
	})
	parts := make([]string, len(rows))
	for i, row := range rows {
		parts[i] = row.name + ":" + strconv.Itoa(row.n)
	}
	return strings.Join(parts, ",")
}

func plainInt(v string) int {
	n := 0
	any := false
	for _, r := range v {
		if r < '0' || r > '9' {
			if any {
				break
			}
			continue
		}
		any = true
		n = n*10 + int(r-'0')
		if n > 100000000 {
			return n
		}
	}
	return n
}

func parseGuns(text string) map[string]int {
	out := map[string]int{}
	for _, part := range strings.Split(text, ",") {
		name, count, ok := strings.Cut(part, ":")
		name = strings.TrimSpace(name)
		if !ok || name == "" {
			continue
		}
		n := plainInt(count)
		if n <= 0 {
			continue
		}
		out[name] += n
	}
	return out
}

func parseGunHS(text string) map[string][2]int {
	out := map[string][2]int{}
	for _, part := range strings.Split(text, ",") {
		name, rest, ok := strings.Cut(part, ":")
		if !ok {
			continue
		}
		heads, shots, ok := strings.Cut(rest, "/")
		name = strings.TrimSpace(name)
		if !ok || name == "" {
			continue
		}
		pair := out[name]
		pair[0] += plainInt(heads)
		pair[1] += plainInt(shots)
		if pair[1] > 0 {
			out[name] = pair
		}
	}
	return out
}

func guessLength(mode string, rounds int) int {
	m := strings.ToLower(mode)
	switch {
	case strings.Contains(m, "deathmatch"), strings.Contains(m, "escalation"), strings.Contains(m, "replication"):
		return 10 * 60
	case strings.Contains(m, "spike"), strings.Contains(m, "swift"), strings.Contains(m, "snowball"), strings.Contains(m, "hurm"):
		return 14 * 60
	}
	if rounds > 0 {
		return rounds * 100
	}
	return 35 * 60
}

// lengthMillis treats a stored match length as seconds, unless it is already
// milliseconds. Records, duo time, and the session clock all use this.
func lengthMillis(length int) int {
	if length >= 100000 {
		return length
	}
	if length > 0 {
		return length * 1000
	}
	return 0
}

// statDayStart returns local midnight for the day containing t.
func statDayStart(t time.Time) time.Time {
	t = t.In(time.Local)
	y, m, d := t.Date()
	return time.Date(y, m, d, 0, 0, 0, 0, t.Location())
}

func gameFromRecent(row recentMatch) recordGame {
	you := player{}
	for _, p := range row.Players {
		if p.You {
			you = p
			break
		}
	}
	faces := []recordFace{}
	for _, p := range row.Players {
		if p.You || strings.TrimSpace(p.PUUID) == "" {
			continue
		}
		side := "enemy"
		if !p.Enemy && (you.Team == "" || p.Team == "" || strings.EqualFold(p.Team, you.Team)) {
			side = "ally"
		}
		faces = append(faces, recordFace{ID: p.PUUID, Name: p.Name, Tag: p.Tag, Side: side})
	}
	length := row.Length
	if length <= 0 {
		length = guessLength(row.Mode, len(row.Rounds))
	}
	return recordGame{
		ID: row.ID, Map: row.Map, Mode: row.Mode, Agent: you.Agent, Won: row.Won,
		Kills: plainInt(you.Kills), Deaths: plainInt(you.Deaths), ACS: plainInt(you.ACS), HS: plainInt(you.HS),
		Guns: you.Guns, GunHS: you.GunHS, Faces: faces, When: row.When, Length: length,
	}
}

func gamesFrom(rows []recentMatch) []recordGame {
	out := make([]recordGame, 0, len(rows))
	for _, row := range rows {
		if strings.TrimSpace(row.ID) == "" {
			continue
		}
		out = append(out, gameFromRecent(row))
	}
	return out
}

func gameScore(g recordGame) int {
	n := len(g.Faces)
	if g.Map != "" {
		n += 2
	}
	if g.Agent != "" {
		n++
	}
	if g.Guns != "" {
		n++
	}
	if g.GunHS != "" {
		n += 4
	}
	if g.Kills > 0 {
		n++
	}
	if g.Won != nil {
		n++
	}
	return n
}

func preferGame(next, prev recordGame) bool {
	sn, sp := gameScore(next), gameScore(prev)
	if sn != sp {
		return sn > sp
	}
	return next.When > prev.When
}

func mergeRecords(have, add []recordGame) []recordGame {
	by := map[string]recordGame{}
	order := []string{}
	addOne := func(row recordGame) {
		id := strings.ToLower(strings.TrimSpace(row.ID))
		if id == "" {
			return
		}
		prev, ok := by[id]
		if !ok {
			order = append(order, id)
			by[id] = row
			return
		}
		if preferGame(row, prev) {
			by[id] = row
		}
	}
	for _, row := range add {
		addOne(row)
	}
	for _, row := range have {
		addOne(row)
	}
	rows := make([]recordGame, 0, len(order))
	for _, id := range order {
		rows = append(rows, by[id])
	}
	sort.SliceStable(rows, func(i, j int) bool {
		if rows[i].When != rows[j].When {
			return rows[i].When > rows[j].When
		}
		return rows[i].ID > rows[j].ID
	})
	if len(rows) > actSafetyCap {
		rows = rows[:actSafetyCap]
	}
	return trimActRecords(rows)
}

func recordsPath() string {
	return filepath.Join(valvetBase(), "records.json")
}

func migrateTree(prev, next string) {
	info, err := os.Stat(prev)
	if err != nil || !info.IsDir() {
		return
	}
	if _, err := os.Stat(next); os.IsNotExist(err) {
		if os.Rename(prev, next) == nil {
			return
		}
	}
	_ = os.MkdirAll(next, 0o700)
	entries, err := os.ReadDir(prev)
	if err != nil {
		return
	}
	for _, entry := range entries {
		from := filepath.Join(prev, entry.Name())
		to := filepath.Join(next, entry.Name())
		if _, err := os.Stat(to); err == nil {
			continue
		}
		_ = os.Rename(from, to)
	}
	left, _ := os.ReadDir(prev)
	if len(left) == 0 {
		_ = os.Remove(prev)
	}
}

// migrateAppDirs moves data left behind by the app's old "Velvet" name into
// the current "Valvet" folder. Only the source paths keep the old spelling.
func migrateAppDirs() {
	if base := os.Getenv("LOCALAPPDATA"); base != "" {
		migrateTree(filepath.Join(base, "Velvet"), filepath.Join(base, "Valvet"))
	}
	if base := os.Getenv("APPDATA"); base != "" {
		migrateTree(filepath.Join(base, "Velvet"), filepath.Join(base, "Valvet"))
	}
}

func valvetBase() string {
	migrateAppDirs()
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		base = os.TempDir()
	}
	next := filepath.Join(base, "Valvet")
	prev := filepath.Join(base, "Velvet")
	if info, err := os.Stat(next); err == nil && info.IsDir() {
		return next
	}
	if info, err := os.Stat(prev); err == nil && info.IsDir() {
		return prev
	}
	_ = os.MkdirAll(next, 0o700)
	return next
}

var recordsMu sync.Mutex

func readRecordFile() []recordGame {
	raw, err := os.ReadFile(recordsPath())
	if err != nil {
		return nil
	}
	var rows []recordGame
	if json.Unmarshal(raw, &rows) != nil {
		return nil
	}
	return rows
}

func writeRecordFile(rows []recordGame) {
	if len(rows) == 0 {
		return
	}
	raw, err := json.Marshal(rows)
	if err != nil {
		return
	}
	path := recordsPath()
	_ = os.MkdirAll(filepath.Dir(path), 0o755)
	_ = os.WriteFile(path, raw, 0o644)
}

func loadRecords() []recordGame {
	recordsMu.Lock()
	defer recordsMu.Unlock()
	return mergeRecords(nil, readRecordFile())
}

func storeRecords(add []recordGame) {
	if len(add) == 0 {
		return
	}
	recordsMu.Lock()
	defer recordsMu.Unlock()
	writeRecordFile(mergeRecords(readRecordFile(), add))
}

func diskFriendIDs() map[string]bool {
	out := map[string]bool{}
	raw, err := os.ReadFile(socialPath())
	if err != nil {
		return out
	}
	var book socialBook
	if json.Unmarshal(raw, &book) != nil {
		return out
	}
	for id := range book.Seen {
		if id != "" {
			out[strings.ToLower(id)] = true
		}
	}
	return out
}

type histHit struct {
	ID    string
	Start int64
}

func loadMatchArchive() []recentMatch {
	var rows []recentMatch
	if _, ok := readCache("matches", &rows); !ok || len(rows) == 0 {
		return nil
	}
	return mergeMatches(nil, rows)
}

func saveMatchArchive(rows []recentMatch) {
	rows = mergeMatches(nil, rows)
	if len(rows) == 0 {
		return
	}
	writeCache("matches", rows)
	archivePastActs(rows)
}

func archivePastActs(rows []recentMatch) {
	start, _, ok := knownAct()
	if !ok {
		return
	}
	floor := start.UnixMilli()
	var past []recentMatch
	for _, row := range rows {
		got := stampMillis(row.Started, row.When)
		if got > 0 && got < floor {
			past = append(past, row)
		}
	}
	if len(past) == 0 {
		return
	}
	dir := filepath.Join(valvetBase(), "acts")
	if os.MkdirAll(dir, 0o700) != nil {
		return
	}
	name := start.UTC().Format("2006-01-02") + "-before.json"
	path := filepath.Join(dir, name)
	if _, err := os.Stat(path); err == nil {
		return
	}
	raw, err := json.Marshal(past)
	if err != nil {
		return
	}
	_ = os.WriteFile(path, raw, 0o600)
}

func loadPastAct() []recentMatch {
	dir := filepath.Join(valvetBase(), "acts")
	entries, err := os.ReadDir(dir)
	if err != nil || len(entries) == 0 {
		return nil
	}
	name := ""
	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".json") {
			continue
		}
		if entry.Name() > name {
			name = entry.Name()
		}
	}
	if name == "" {
		return nil
	}
	raw, err := os.ReadFile(filepath.Join(dir, name))
	if err != nil {
		return nil
	}
	var rows []recentMatch
	if json.Unmarshal(raw, &rows) != nil {
		return nil
	}
	return rows
}

func mergeMatches(have, add []recentMatch) []recentMatch {
	by := map[string]recentMatch{}
	order := []string{}
	addOne := func(row recentMatch) {
		id := strings.ToLower(strings.TrimSpace(row.ID))
		if id == "" {
			return
		}
		prev, ok := by[id]
		if !ok {
			order = append(order, id)
			by[id] = row
			return
		}
		if matchRicher(row, prev) {
			by[id] = keepParty(row, prev)
			return
		}
		by[id] = keepParty(prev, row)
	}
	for _, row := range add {
		addOne(row)
	}
	for _, row := range have {
		addOne(row)
	}
	rows := make([]recentMatch, 0, len(order))
	for _, id := range order {
		rows = append(rows, by[id])
	}
	sort.SliceStable(rows, func(i, j int) bool {
		if rows[i].Started != rows[j].Started {
			return rows[i].Started > rows[j].Started
		}
		return rows[i].When > rows[j].When
	})
	if len(rows) > actSafetyCap {
		rows = rows[:actSafetyCap]
	}
	noteLastAct(rows)
	rows = trimActMatches(rows)
	parkLines(rows)
	return rows
}

func keepParty(dst, src recentMatch) recentMatch {
	if dst.KnownParty || !src.KnownParty {
		return dst
	}
	by := map[string]player{}
	for _, p := range src.Players {
		id := strings.ToLower(p.PUUID)
		if id != "" && p.Party != "" {
			by[id] = p
		}
	}
	if len(by) == 0 {
		return dst
	}
	for i := range dst.Players {
		id := strings.ToLower(dst.Players[i].PUUID)
		if prev, ok := by[id]; ok {
			dst.Players[i].Party = prev.Party
			dst.Players[i].PartyN = prev.PartyN
		}
	}
	dst.KnownParty = true
	return dst
}

func matchRicher(a, b recentMatch) bool {
	weight := func(m recentMatch) int {
		n := len(m.Players)*2 + len(m.Rounds)*3 + len(m.Edges)
		if len(m.Kills) > 0 || len(m.Deaths) > 0 {
			n += 8
		}
		if m.Won != nil {
			n += 6
		}
		if m.Score1 != nil {
			n += 2
		}
		if m.KnownParty {
			n += 2
		}
		return n
	}
	return weight(a) > weight(b)
}
