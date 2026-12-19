package main

// Derived League views: rivals (people you keep meeting), clutches, highlight
// moments, personal records, the local player's LP log and the watch list
// (friends' rank/LP changes and name changes, kept across sessions on disk).

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"
)

type leagueRival struct {
	Key        string `json:"key"`
	Name       string `json:"name"`
	Tag        string `json:"tag,omitempty"`
	Puuid      string `json:"puuid,omitempty"`
	Games      int    `json:"games"`
	Wins       int    `json:"wins"`
	Losses     int    `json:"losses"`
	WithGames  int    `json:"withGames,omitempty"`
	WithWins   int    `json:"withWins,omitempty"`
	Champion   string `json:"champion,omitempty"`
	LastAt     int64  `json:"lastAt"`
	Teammate   bool   `json:"teammate,omitempty"`
	Unfriended bool   `json:"unfriended,omitempty"`
}

type leagueClutch struct {
	MatchID    int64  `json:"matchId"`
	At         int64  `json:"at"`
	Champion   string `json:"champion"`
	ChampionID int    `json:"championId"`
	Kind       string `json:"kind"`
	Title      string `json:"title"`
	Detail     string `json:"detail"`
	Win        bool   `json:"win"`
	Kills      int    `json:"kills"`
	Deaths     int    `json:"deaths"`
	Assists    int    `json:"assists"`
	Score      int    `json:"score"`
}

type leagueHighlight struct {
	ID         string `json:"id"`
	MatchID    int64  `json:"matchId"`
	At         int64  `json:"at"`
	Kind       string `json:"kind"`
	Title      string `json:"title"`
	Detail     string `json:"detail"`
	Champion   string `json:"champion"`
	ChampionID int    `json:"championId"`
	Win        bool   `json:"win"`
	Score      int    `json:"score"`
}

type leagueRecord struct {
	Label      string `json:"label"`
	Value      string `json:"value"`
	Detail     string `json:"detail,omitempty"`
	Champion   string `json:"champion,omitempty"`
	ChampionID int    `json:"championId,omitempty"`
}

type leagueLpChange struct {
	At       int64  `json:"at"`
	Queue    string `json:"queue"`
	Label    string `json:"label,omitempty"`
	Tier     string `json:"tier,omitempty"`
	Division string `json:"division,omitempty"`
	LP       int    `json:"lp"`
	Delta    int    `json:"delta,omitempty"`
	Text     string `json:"text,omitempty"`
}

type leagueWatchChange struct {
	At    int64  `json:"at"`
	Kind  string `json:"kind"`
	Text  string `json:"text"`
	Delta int    `json:"delta,omitempty"`
}

type leagueWatchRow struct {
	Key      string              `json:"key"`
	Name     string              `json:"name"`
	Tag      string              `json:"tag,omitempty"`
	Puuid    string              `json:"puuid,omitempty"`
	Source   string              `json:"source"`
	Online   bool                `json:"online,omitempty"`
	InGame   bool                `json:"inGame,omitempty"`
	Queue    string              `json:"queue,omitempty"`
	Game     string              `json:"game,omitempty"`
	Tier     string              `json:"tier,omitempty"`
	Division string              `json:"division,omitempty"`
	Rank     string              `json:"rank,omitempty"`
	LP       int                 `json:"lp,omitempty"`
	Delta    int                 `json:"delta,omitempty"`
	PeakLP   int                 `json:"peakLp,omitempty"`
	LastAt   int64               `json:"lastAt,omitempty"`
	Games    int                 `json:"games,omitempty"`
	Wins     int                 `json:"wins,omitempty"`
	Changes  []leagueWatchChange `json:"changes,omitempty"`
}

func leaguePlayerKey(p leaguePlayer) string {
	if p.Puuid != "" {
		return "puuid:" + p.Puuid
	}
	name := strings.ToLower(strings.TrimSpace(p.Name))
	tag := strings.ToLower(strings.TrimSpace(p.Tag))
	if name == "" {
		return ""
	}
	if tag != "" {
		return "name:" + name + "#" + tag
	}
	return "name:" + name
}

func leagueKDA(k, d, a int) float64 {
	return float64(k+a) / float64(leagueMaxInt(d, 1))
}

// leagueRivalsFrom counts who you keep meeting, on either side.
func leagueRivalsFrom(rows []leagueMatch) []leagueRival {
	type acc struct {
		row leagueRival
	}
	byKey := map[string]*acc{}
	order := []string{}
	for _, m := range rows {
		mine := 0
		for _, p := range m.Players {
			if p.Local {
				mine = p.Team
			}
		}
		if mine == 0 {
			continue
		}
		seenInMatch := map[string]bool{}
		for _, p := range m.Players {
			if p.Local || p.Team == 0 {
				continue
			}
			key := leaguePlayerKey(p)
			if key == "" || seenInMatch[key] {
				continue
			}
			seenInMatch[key] = true
			a := byKey[key]
			if a == nil {
				a = &acc{row: leagueRival{Key: key, Name: p.Name, Tag: p.Tag, Puuid: p.Puuid, LastAt: m.At}}
				byKey[key] = a
				order = append(order, key)
			}
			if p.Name != "" {
				a.row.Name = p.Name
				a.row.Tag = p.Tag
			}
			if p.Team == mine {
				a.row.WithGames++
				if m.Win {
					a.row.WithWins++
				}
				if a.row.Teammate || a.row.Games == 0 {
					a.row.Teammate = true
				}
			} else {
				a.row.Teammate = false
				a.row.Games++
				if m.Win {
					a.row.Wins++
				} else {
					a.row.Losses++
				}
				if p.Champion != "" {
					a.row.Champion = p.Champion
				}
			}
			if m.At > a.row.LastAt {
				a.row.LastAt = m.At
			}
		}
	}
	out := make([]leagueRival, 0, len(byKey))
	for _, key := range order {
		r := byKey[key].row
		if r.Games == 0 {
			continue
		}
		out = append(out, r)
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Games != out[j].Games {
			return out[i].Games > out[j].Games
		}
		return out[i].LastAt > out[j].LastAt
	})
	if len(out) > 12 {
		out = out[:12]
	}
	return out
}

func leagueTeamKills(m leagueMatch, team int) int {
	n := 0
	for _, p := range m.Players {
		if p.Team == team {
			n += p.Kills
		}
	}
	return n
}

func leagueMultiLabel(m leagueMatch) (string, int) {
	switch {
	case m.PentaKills > 0:
		return "Pentakill", 100
	case m.QuadraKills > 0:
		return "Quadra kill", 70
	case m.TripleKills > 0:
		return "Triple kill", 45
	case m.DoubleKills > 0:
		return "Double kill", 22 + 6*(m.DoubleKills-1)
	}
	return "", 0
}

// leagueClutchesFrom picks the games you carried or saved.
func leagueClutchesFrom(rows []leagueMatch) []leagueClutch {
	out := []leagueClutch{}
	for _, m := range rows {
		if m.Deaths < 0 || m.Kills+m.Assists == 0 {
			continue
		}
		mine := 0
		for _, p := range m.Players {
			if p.Local {
				mine = p.Team
			}
		}
		teamKills := 0
		if mine != 0 {
			teamKills = leagueTeamKills(m, mine)
		}
		kp := 0
		if teamKills > 0 {
			kp = leagueMinInt(100, (m.Kills+m.Assists)*100/teamKills)
		}
		kind, title, score := "", "", 0
		switch {
		case m.Deaths == 0 && m.Win && m.Kills+m.Assists >= 8:
			kind, title = "perfect", "Perfect game"
			score = 60 + m.Kills*3 + m.Assists*2
		case m.Win && kp >= 70 && m.Kills+m.Assists >= 12:
			kind, title = "carry", "Carried the team"
			score = 40 + kp/2 + m.Kills
		case m.Win && m.Deaths <= 2 && m.Kills+m.Assists >= 15:
			kind, title = "clean", "Clean fighter"
			score = 45 + m.Kills*2
		case !m.Win && kp >= 60 && m.Kills >= 10 && m.Deaths <= 4:
			kind, title = "unlucky", "Lost despite a big game"
			score = 30 + m.Kills
		case m.FirstBlood && m.Win:
			kind, title = "firstblood", "First blood, first win"
			score = 25 + m.Kills
		}
		if kind == "" {
			continue
		}
		detail := kdaLine(m.Kills, m.Deaths, m.Assists)
		if kp > 0 {
			detail += " · " + strconv.Itoa(kp) + "% kill share"
		}
		if m.Duration > 0 {
			detail += " · " + leagueMatchLength(m.Duration)
		}
		if m.Win {
			detail += " · Won"
		} else {
			detail += " · Lost"
		}
		out = append(out, leagueClutch{
			MatchID: m.ID, At: m.At, Champion: m.Champion, ChampionID: m.ChampID, Kind: kind, Title: title,
			Detail: detail, Win: m.Win, Kills: m.Kills, Deaths: m.Deaths, Assists: m.Assists, Score: score,
		})
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Score != out[j].Score {
			return out[i].Score > out[j].Score
		}
		return out[i].At > out[j].At
	})
	if len(out) > 12 {
		out = out[:12]
	}
	return out
}

func leagueMatchLength(seconds int) string {
	if seconds <= 0 {
		return ""
	}
	mins, secs := seconds/60, seconds%60
	if secs == 0 {
		return strconv.Itoa(mins) + " min"
	}
	return strconv.Itoa(mins) + " min " + strconv.Itoa(secs) + " sec"
}

func kdaLine(k, d, a int) string {
	return strconv.Itoa(k) + "/" + strconv.Itoa(d) + "/" + strconv.Itoa(a)
}

// leagueHighlightsFrom picks the flashiest moments from saved games.
func leagueHighlightsFrom(rows []leagueMatch) []leagueHighlight {
	out := []leagueHighlight{}
	for _, m := range rows {
		add := func(kind, title, detail string, score int) {
			if score <= 0 {
				return
			}
			out = append(out, leagueHighlight{
				ID: kind + ":" + strconv.FormatInt(m.ID, 10), MatchID: m.ID, At: m.At, Kind: kind, Title: title,
				Detail: detail, Champion: m.Champion, ChampionID: m.ChampID, Win: m.Win, Score: score,
			})
		}
		base := m.Champion
		if m.Win {
			base += " · Won"
		} else {
			base += " · Lost"
		}
		if m.Duration > 0 {
			base += " · " + leagueMatchLength(m.Duration)
		}
		if label, score := leagueMultiLabel(m); label != "" {
			add("multi", label+" on "+m.Champion, base, score)
		}
		if m.Spree >= 7 {
			add("spree", "Killing spree of "+strconv.Itoa(m.Spree), base, 20+m.Spree*3)
		}
		if m.Damage >= 25000 {
			add("damage", strconv.Itoa(m.Damage)+" damage to champions", base, 18+m.Damage/2500)
		}
		if m.Duration >= 600 && m.CS > 0 {
			cpm := float64(m.CS) * 60 / float64(m.Duration)
			if cpm >= 8 {
				add("farm", strconv.Itoa(m.CS)+" CS ("+strconv.FormatFloat(cpm, 'f', 1, 64)+"/min)", base, 16+int(cpm)*3)
			}
		}
		if m.FirstBlood {
			add("firstblood", "First blood on "+m.Champion, base, 14)
		}
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Score != out[j].Score {
			return out[i].Score > out[j].Score
		}
		return out[i].At > out[j].At
	})
	if len(out) > 14 {
		out = out[:14]
	}
	return out
}

// leagueRecordsFrom builds the personal-best list.
func leagueRecordsFrom(rows []leagueMatch) []leagueRecord {
	out := []leagueRecord{}
	if len(rows) == 0 {
		return out
	}
	bestKills := leagueRecord{Label: "Most kills in a game", Value: "0"}
	bestDamage := leagueRecord{Label: "Most damage to champions", Value: "0"}
	bestCS := leagueRecord{Label: "Most CS in a game", Value: "0"}
	bestSpree := leagueRecord{Label: "Longest killing spree", Value: "0"}
	bestMulti, bestMultiN := leagueRecord{Label: "Best multi-kill", Value: "None"}, 0
	bestKDA, bestKDAN := leagueRecord{Label: "Best KDA (5+ takedowns)", Value: "—"}, 0.0
	longest := leagueRecord{Label: "Longest game", Value: "0 min"}
	fastest := leagueRecord{Label: "Fastest win", Value: "—"}
	longestSec, fastestSec := 0, 0
	setRec := func(dst *leagueRecord, value string, m leagueMatch, detail string) {
		dst.Value = value
		dst.Detail = detail
		dst.Champion = m.Champion
		dst.ChampionID = m.ChampID
	}
	streak, run := 0, 0
	for i := len(rows) - 1; i >= 0; i-- {
		if rows[i].Win {
			run++
			if run > streak {
				streak = run
			}
		} else {
			run = 0
		}
	}
	for _, m := range rows {
		line := kdaLine(m.Kills, m.Deaths, m.Assists)
		if m.Kills > atoiSafe(bestKills.Value) {
			setRec(&bestKills, strconv.Itoa(m.Kills), m, line)
		}
		if m.Damage > atoiSafe(bestDamage.Value) {
			setRec(&bestDamage, strconv.Itoa(m.Damage), m, line)
		}
		if m.CS > atoiSafe(bestCS.Value) {
			setRec(&bestCS, strconv.Itoa(m.CS), m, line)
		}
		if m.Spree > atoiSafe(bestSpree.Value) {
			setRec(&bestSpree, strconv.Itoa(m.Spree), m, line)
		}
		if _, n := leagueMultiLabel(m); n > bestMultiN {
			bestMultiN = n
			label, _ := leagueMultiLabel(m)
			setRec(&bestMulti, label, m, line)
		}
		if m.Kills+m.Assists >= 5 {
			if v := leagueKDA(m.Kills, m.Deaths, m.Assists); v > bestKDAN || bestKDAN == 0 {
				bestKDAN = v
				setRec(&bestKDA, strconv.FormatFloat(v, 'f', 2, 64), m, line)
			}
		}
		if m.Duration > longestSec {
			longestSec = m.Duration
			setRec(&longest, leagueMatchLength(m.Duration), m, line)
		}
		if m.Win && m.Duration > 0 && (fastestSec == 0 || m.Duration < fastestSec) {
			fastestSec = m.Duration
			setRec(&fastest, leagueMatchLength(m.Duration), m, line)
		}
	}
	if longestSec == 0 {
		longest.Value = "—"
	}
	out = append(out, bestKills, bestDamage, bestCS, bestSpree, bestMulti, bestKDA, longest, fastest)
	if streak > 1 {
		out = append(out, leagueRecord{Label: "Longest win streak", Value: strconv.Itoa(streak)})
	}
	return out
}

func atoiSafe(s string) int {
	n, _ := strconv.Atoi(strings.TrimSpace(s))
	return n
}

// ---- LP log and watch list (on disk next to the saved matches) ----

func leagueSidePath(suffix string) string {
	base := leagueHistoryPath()
	ext := filepath.Ext(base)
	return strings.TrimSuffix(base, ext) + suffix + ext
}

type leagueLpState struct {
	Entries map[string]leagueLpChange `json:"entries"`
	Log     []leagueLpChange          `json:"log"`
}

func readLeagueLpState() leagueLpState {
	st := leagueLpState{Entries: map[string]leagueLpChange{}}
	b, err := os.ReadFile(leagueSidePath("-lp"))
	if err != nil {
		return st
	}
	_ = json.Unmarshal(b, &st)
	if st.Entries == nil {
		st.Entries = map[string]leagueLpChange{}
	}
	return st
}

func leagueLpLog() []leagueLpChange {
	st := readLeagueLpState()
	if st.Log == nil {
		return []leagueLpChange{}
	}
	return st.Log
}

// trackRanked records LP and rank changes for the local player each time the
// ranked stats are read.
func (s *leagueStore) trackRanked(_ any, ranked leagueRanked) []leagueLpChange {
	now := time.Now()
	s.mu.Lock()
	throttled := !s.lpAt.IsZero() && now.Sub(s.lpAt) < 15*time.Second
	s.mu.Unlock()
	if throttled {
		return leagueLpLog()
	}
	st := readLeagueLpState()
	dirty := false
	for _, e := range ranked.Entries {
		if e.Queue == "" || e.Tier == "" {
			continue
		}
		prev, had := st.Entries[e.Queue]
		change := leagueLpChange{At: now.UnixMilli(), Queue: e.Queue, Label: e.Label, Tier: e.Tier, Division: e.Division, LP: e.LP}
		if !had {
			change.Text = "Placed in " + leagueTierLabel(e.Tier, e.Division)
			if e.LP > 0 {
				change.Text += " at " + strconv.Itoa(e.LP) + " LP"
			}
			st.Entries[e.Queue] = change
			continue
		}
		if prev.Tier != e.Tier || prev.Division != e.Division {
			oldLabel, newLabel := leagueTierLabel(prev.Tier, prev.Division), leagueTierLabel(e.Tier, e.Division)
			up := leagueTierRank[e.Tier]*10+divisionRank(e.Division) > leagueTierRank[prev.Tier]*10+divisionRank(prev.Division)
			if up {
				change.Text = "Promoted to " + newLabel
			} else {
				change.Text = "Demoted to " + newLabel
				if oldLabel == newLabel {
					change.Text = "Rank changed to " + newLabel
				}
			}
			st.Entries[e.Queue] = change
			st.Log = append([]leagueLpChange{change}, st.Log...)
			dirty = true
			continue
		}
		if prev.LP != e.LP {
			change.Delta = e.LP - prev.LP
			if change.Delta > 0 {
				change.Text = "+" + strconv.Itoa(change.Delta) + " LP"
			} else {
				change.Text = strconv.Itoa(change.Delta) + " LP"
			}
			st.Entries[e.Queue] = change
			st.Log = append([]leagueLpChange{change}, st.Log...)
			dirty = true
		}
	}
	if dirty {
		if len(st.Log) > 120 {
			st.Log = st.Log[:120]
		}
		if b, err := json.Marshal(st); err == nil {
			_ = os.MkdirAll(filepath.Dir(leagueSidePath("-lp")), 0o755)
			_ = os.WriteFile(leagueSidePath("-lp"), b, 0o600)
		}
	}
	s.mu.Lock()
	s.lpAt = now
	s.mu.Unlock()
	if st.Log == nil {
		return []leagueLpChange{}
	}
	return st.Log
}

type leagueWatchState struct {
	Rows []leagueWatchRow `json:"rows"`
	At   int64            `json:"at"`
}

func readLeagueWatch() leagueWatchState {
	st := leagueWatchState{Rows: []leagueWatchRow{}}
	b, err := os.ReadFile(leagueSidePath("-watch"))
	if err != nil {
		return st
	}
	_ = json.Unmarshal(b, &st)
	// Older builds compared a bare name with "Name#Tag" and saved a rename
	// that only added the tag. Drop those entries so the list stays clean.
	for i := range st.Rows {
		kept := st.Rows[i].Changes[:0]
		for _, c := range st.Rows[i].Changes {
			if leagueBogusRename(c.Text) {
				continue
			}
			kept = append(kept, c)
		}
		st.Rows[i].Changes = kept
	}
	return st
}

// leagueBogusRename reports whether a "Name changed from A to B" note is just
// the same name with its tag added (A == B before the #).
func leagueBogusRename(text string) bool {
	const prefix = "Name changed from "
	if !strings.HasPrefix(text, prefix) {
		return false
	}
	rest := strings.TrimPrefix(text, prefix)
	from, to, ok := strings.Cut(rest, " to ")
	if !ok {
		return false
	}
	base, _, hasTag := strings.Cut(strings.TrimSpace(to), "#")
	return hasTag && strings.EqualFold(strings.TrimSpace(from), base)
}

// leagueWatchTick folds the current friends list into the watch list: LP and
// rank changes, name changes, and games. Rivals from saved matches are added
// as history-only rows so they stay watched after a friend is removed.
func leagueWatchTick(friends []leagueFriend, rivals []leagueRival, now time.Time) []leagueWatchRow {
	st := readLeagueWatch()
	byKey := map[string]int{}
	for i, r := range st.Rows {
		byKey[r.Key] = i
	}
	dirty := false
	push := func(row *leagueWatchRow, c leagueWatchChange) {
		row.Changes = append([]leagueWatchChange{c}, row.Changes...)
		if len(row.Changes) > 14 {
			row.Changes = row.Changes[:14]
		}
		dirty = true
	}
	for _, f := range friends {
		key := "puuid:" + f.Puuid
		if f.Puuid == "" {
			key = "name:" + strings.ToLower(f.Name) + "#" + strings.ToLower(f.Tag)
		}
		idx, ok := byKey[key]
		// Hidden rows were removed from the watch list by hand; keep them out
		// of the list until they are added again.
		if ok && st.Rows[idx].Source == "hidden" {
			continue
		}
		if !ok {
			st.Rows = append(st.Rows, leagueWatchRow{Key: key, Source: "friend", Name: f.Name, Tag: f.Tag, Puuid: f.Puuid})
			idx = len(st.Rows) - 1
			byKey[key] = idx
			full := f.Name
			if f.Tag != "" {
				full += "#" + f.Tag
			}
			push(&st.Rows[idx], leagueWatchChange{At: now.UnixMilli(), Kind: "added", Text: "Added from friends"})
		}
		row := &st.Rows[idx]
		row.Source = "friend"
		full := strings.TrimSpace(f.Name)
		if f.Tag != "" {
			full += "#" + f.Tag
		}
		oldName := strings.TrimSpace(row.Name)
		oldFull := oldName
		if oldName != "" && row.Tag != "" {
			oldFull += "#" + row.Tag
		}
		// Compare like with like: both sides carry the tag when there is one,
		// so a Riot ID never looks "renamed" to the same name with its tag.
		if oldName != "" && full != "" && !strings.EqualFold(oldFull, full) {
			push(row, leagueWatchChange{At: now.UnixMilli(), Kind: "name", Text: "Name changed from " + oldFull + " to " + full})
		}
		if f.Name != "" {
			row.Name, row.Tag = f.Name, f.Tag
		}
		if f.Puuid != "" {
			row.Puuid = f.Puuid
		}
		if row.Online && !f.Online {
			row.LastAt = now.UnixMilli()
		}
		wasInGame := row.InGame
		row.Online, row.InGame, row.Queue, row.Game = f.Online, f.InGame, f.Queue, f.GameLabel
		if f.InGame && !wasInGame {
			text := "Started a game"
			if row.Queue != "" {
				text = "Started " + row.Queue
			}
			push(row, leagueWatchChange{At: now.UnixMilli(), Kind: "game", Text: text})
		}
		if f.Rank != "" {
			newLabel := f.Rank
			newKey := leagueRankKeyFromLabel(newLabel)
			oldKey := leagueRankKeyFromLabel(row.Rank)
			switch {
			case row.Rank == "":
				push(row, leagueWatchChange{At: now.UnixMilli(), Kind: "rank", Text: "Ranked " + newLabel + " at " + strconv.Itoa(f.LP) + " LP"})
				row.Delta = 0
			case oldKey != newKey:
				oldScore, newScore := leagueRankScoreFromLabel(oldKey), leagueRankScoreFromLabel(newKey)
				text := "Rank changed to " + newLabel
				if newScore > oldScore {
					text = "Promoted to " + newLabel
				} else if newScore < oldScore {
					text = "Demoted to " + newLabel
				}
				push(row, leagueWatchChange{At: now.UnixMilli(), Kind: "rank", Text: text})
				row.Delta = 0
			case f.LP != row.LP:
				d := f.LP - row.LP
				row.Delta = d
				word := "Lost"
				if d > 0 {
					word = "Gained"
				}
				push(row, leagueWatchChange{At: now.UnixMilli(), Kind: "lp", Text: word + " " + strconv.Itoa(leagueAbsInt(d)) + " LP (now " + strconv.Itoa(f.LP) + ")", Delta: d})
			}
			row.Rank = newLabel
			row.LP = f.LP
			if f.LP > row.PeakLP {
				row.PeakLP = f.LP
			}
		}
	}
	for _, rv := range rivals {
		if rv.Unfriended {
			continue
		}
		key := rv.Key
		if key == "" {
			continue
		}
		if idx, ok := byKey[key]; ok {
			row := &st.Rows[idx]
			if rv.Name != "" && row.Name == "" {
				row.Name, row.Tag = rv.Name, rv.Tag
			}
			row.Games, row.Wins = rv.Games, rv.Wins
			if rv.LastAt > row.LastAt {
				row.LastAt = rv.LastAt
			}
			continue
		}
		st.Rows = append(st.Rows, leagueWatchRow{
			Key: key, Name: rv.Name, Tag: rv.Tag, Puuid: rv.Puuid, Source: "history",
			Games: rv.Games, Wins: rv.Wins, LastAt: rv.LastAt,
		})
		byKey[key] = len(st.Rows) - 1
		dirty = true
	}
	// Friends who are no longer on the list stay watched (unfriended) with a note.
	friendKeys := map[string]bool{}
	for _, f := range friends {
		if f.Puuid != "" {
			friendKeys["puuid:"+f.Puuid] = true
		} else {
			friendKeys["name:"+strings.ToLower(f.Name)+"#"+strings.ToLower(f.Tag)] = true
		}
	}
	for i := range st.Rows {
		row := &st.Rows[i]
		if row.Source == "friend" && !friendKeys[row.Key] {
			row.Source = "unfriended"
			row.Online, row.InGame, row.Queue, row.Game = false, false, "", ""
			full := row.Name
			if row.Tag != "" {
				full += "#" + row.Tag
			}
			push(row, leagueWatchChange{At: now.UnixMilli(), Kind: "unfriended", Text: full + " is no longer on your friends list"})
		}
	}
	if len(st.Rows) > 80 {
		sort.SliceStable(st.Rows, func(i, j int) bool { return st.Rows[i].LastAt > st.Rows[j].LastAt })
		st.Rows = st.Rows[:80]
	}
	if dirty {
		st.At = now.UnixMilli()
		if b, err := json.Marshal(st); err == nil {
			_ = os.MkdirAll(filepath.Dir(leagueSidePath("-watch")), 0o755)
			_ = os.WriteFile(leagueSidePath("-watch"), b, 0o600)
		}
	}
	return leagueSortWatch(st.Rows)
}

func leagueSortWatch(rows []leagueWatchRow) []leagueWatchRow {
	out := make([]leagueWatchRow, len(rows))
	copy(out, rows)
	rank := func(r leagueWatchRow) int {
		if r.Source == "friend" && r.InGame {
			return 4
		}
		if r.Source == "friend" && r.Online {
			return 3
		}
		if len(r.Changes) > 0 {
			return 2
		}
		if r.Source == "history" {
			return 1
		}
		return 0
	}
	sort.SliceStable(out, func(i, j int) bool {
		if rank(out[i]) != rank(out[j]) {
			return rank(out[i]) > rank(out[j])
		}
		ti, tj := out[i].LastAt, out[j].LastAt
		if len(out[i].Changes) > 0 && out[i].Changes[0].At > ti {
			ti = out[i].Changes[0].At
		}
		if len(out[j].Changes) > 0 && out[j].Changes[0].At > tj {
			tj = out[j].Changes[0].At
		}
		return ti > tj
	})
	return out
}

func leagueAbsInt(v int) int {
	if v < 0 {
		return -v
	}
	return v
}

func leagueRankKeyFromLabel(label string) string {
	parts := strings.Fields(strings.TrimSpace(label))
	if len(parts) == 0 {
		return ""
	}
	return strings.ToUpper(strings.Join(parts, " "))
}

func leagueRankScoreFromLabel(label string) int {
	parts := strings.Fields(strings.TrimSpace(label))
	if len(parts) == 0 {
		return 0
	}
	tier := strings.ToUpper(parts[0])
	div := ""
	if len(parts) > 1 {
		div = parts[1]
	}
	return leagueTierRank[tier]*10 + divisionRank(div)
}
