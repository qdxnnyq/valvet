package main

import (
	"encoding/json"
	"strings"
	"testing"
)

// histTestPlayer is one participant in the LCU-shaped fixture below.
type histTestPlayer struct {
	pid     int
	team    int
	champ   int
	name    string
	tag     string
	puuid   string
	account string
	k, d, a int
	damage  int
	gold    int
	cs      int
	vision  int
	level   int
}

// histTestGame builds a match payload shaped like the LCU match-history
// endpoint (participants + participantIdentities + teams + stats), the same
// shape leagueFixture uses.
func histTestGame(id int, at int64, win bool, players []histTestPlayer) map[string]any {
	parts := []any{}
	ids := []any{}
	for _, p := range players {
		stats := map[string]any{
			"kills": p.k, "deaths": p.d, "assists": p.a,
			"win":                         p.team == 100 && win || p.team == 200 && !win,
			"totalDamageDealtToChampions": p.damage,
			"goldEarned":                  p.gold,
			"totalMinionsKilled":          p.cs,
			"neutralMinionsKilled":        0,
			"visionScore":                 p.vision,
			"champLevel":                  p.level,
		}
		parts = append(parts, map[string]any{
			"participantId": p.pid, "championId": p.champ, "teamId": p.team, "stats": stats,
		})
		ids = append(ids, map[string]any{
			"participantId": p.pid,
			"player":        map[string]any{"accountId": p.account, "puuid": p.puuid, "gameName": p.name, "tagLine": p.tag},
		})
	}
	winStr, loseStr := "Win", "Fail"
	if !win {
		winStr, loseStr = "Fail", "Win"
	}
	return map[string]any{
		"gameId": id, "gameCreation": at, "gameDuration": 1800, "gameMode": "CLASSIC", "queueId": 420,
		"teams":                 []any{map[string]any{"teamId": 100, "win": winStr}, map[string]any{"teamId": 200, "win": loseStr}},
		"participants":          parts,
		"participantIdentities": ids,
	}
}

// histTestFullGame is a 5v5 where "Mira" (pid 3, acc "acc-1") is the local
// player on the winning team: a high-damage mid and a high-KDA support.
func histTestFullGame(id int, at int64, win bool) map[string]any {
	return histTestGame(id, at, win, []histTestPlayer{
		{1, 100, 103, "Mira", "cat", "p-me", "acc-1", 12, 2, 6, 34000, 14500, 230, 18, 17},
		{2, 100, 350, "Support", "sup", "p-sup", "acc-2", 2, 1, 25, 8000, 7000, 20, 90, 13},
		{3, 100, 79, "Tank", "top", "p-tank", "acc-3", 3, 5, 14, 14000, 9500, 150, 22, 15},
		{4, 100, 22, "Archer", "adc", "p-adc", "acc-4", 8, 3, 9, 21000, 12000, 210, 14, 16},
		{5, 100, 103, "Rin", "jung", "p-rin", "acc-5", 4, 4, 11, 12000, 9000, 140, 20, 14},
		{6, 200, 22, "Foe1", "e1", "p-e1", "acc-6", 5, 6, 7, 19000, 10500, 180, 16, 15},
		{7, 200, 350, "Foe2", "e2", "p-e2", "acc-7", 1, 2, 18, 6000, 6200, 15, 80, 12},
		{8, 200, 79, "Foe3", "e3", "p-e3", "acc-8", 9, 5, 5, 25000, 11500, 200, 12, 16},
		{9, 200, 103, "Foe4", "e4", "p-e4", "acc-9", 2, 7, 8, 9000, 7500, 60, 18, 13},
		{10, 200, 22, "Foe5", "e5", "p-e5", "acc-10", 1, 8, 4, 5000, 6000, 30, 10, 11},
	})
}

func TestLeagueKDA(t *testing.T) {
	cases := []struct {
		k, d, a int
		want    float64
	}{
		{12, 2, 6, 9},
		{0, 0, 0, 0},
		{5, 0, 0, 5},
		{2, 3, 1, 1},
		{2, 3, 2, 1.33},
		{1, 6, 9, 1.67},
	}
	for _, c := range cases {
		if got := leagueMatchKDA(c.k, c.d, c.a); got != c.want {
			t.Errorf("leagueMatchKDA(%d,%d,%d) = %v, want %v", c.k, c.d, c.a, got, c.want)
		}
	}
}

func TestLeagueParseMatchesStatsAndKDA(t *testing.T) {
	game := histTestFullGame(501, 1700000000000, true)
	rows := leagueParseMatches([]any{game}, leagueYou{}, "acc-1", "p-me", nil)
	if len(rows) != 1 {
		t.Fatalf("rows = %d, want 1", len(rows))
	}
	m := rows[0]
	if len(m.Players) != 10 {
		t.Fatalf("players = %d, want 10", len(m.Players))
	}
	me := m.Players[0]
	if !me.Local || me.Name != "Mira#cat" {
		t.Fatalf("local player = %+v", me)
	}
	if me.Damage != 34000 || me.Gold != 14500 || me.CS != 230 || me.Vision != 18 || me.Level != 17 {
		t.Fatalf("local stats = damage %d gold %d cs %d vision %d level %d", me.Damage, me.Gold, me.CS, me.Vision, me.Level)
	}
	// Existing local match-level fields keep working.
	if m.Damage != 34000 || m.Gold != 14500 || m.CS != 230 || m.Vision != 18 || m.Level != 17 {
		t.Fatalf("match level stats wrong: %+v", m)
	}
	if m.Kills != 12 || m.Deaths != 2 || m.Assists != 6 || !m.Win {
		t.Fatalf("match = %+v", m)
	}
	if m.KDA != 9 {
		t.Fatalf("match KDA = %v, want 9", m.KDA)
	}
	// A non-local participant carries the same per-player stats.
	sup := m.Players[1]
	if sup.Name != "Support#sup" || sup.Damage != 8000 || sup.Gold != 7000 || sup.CS != 20 || sup.Vision != 90 || sup.Level != 13 {
		t.Fatalf("support = %+v", sup)
	}
	if sup.Local || sup.MVP || sup.SVP {
		t.Fatalf("support flags wrong: %+v", sup)
	}
	// JSON names match the data contract.
	b, _ := json.Marshal(me)
	var raw map[string]any
	_ = json.Unmarshal(b, &raw)
	for _, key := range []string{"damage", "gold", "cs", "vision", "mvp", "level"} {
		if _, ok := raw[key]; !ok {
			t.Errorf("local player JSON missing %q: %s", key, b)
		}
	}
	mb, _ := json.Marshal(m)
	if !strings.Contains(string(mb), `"kda":9`) {
		t.Errorf("match JSON missing kda: %s", mb)
	}
}

func TestLeagueMVPAndSVPPicking(t *testing.T) {
	game := histTestFullGame(502, 1700000000000, true)
	m := leagueParseMatches([]any{game}, leagueYou{}, "acc-1", "p-me", nil)[0]

	mvp, svp := []string{}, []string{}
	for _, p := range m.Players {
		if p.MVP {
			mvp = append(mvp, p.Name)
		}
		if p.SVP {
			svp = append(svp, p.Name)
		}
	}
	// The 12/2/6 mid with 34k damage beats the 2/1/25 support despite the
	// support's far higher raw KDA (27 vs 9).
	if len(mvp) != 1 || mvp[0] != "Mira#cat" {
		t.Fatalf("MVP = %v, want [Mira#cat]", mvp)
	}
	// Losing team: 9/5/5 top with 25k damage and 200 CS over the 1/2/18 support.
	if len(svp) != 1 || svp[0] != "Foe3#e3" {
		t.Fatalf("SVP = %v, want [Foe3#e3]", svp)
	}
	// The local player won, so the SVP must sit on team 200 and MVP on 100.
	for _, p := range m.Players {
		if p.MVP && p.Team != 100 {
			t.Errorf("MVP on wrong team: %+v", p)
		}
		if p.SVP && p.Team != 200 {
			t.Errorf("SVP on wrong team: %+v", p)
		}
	}
}

func TestLeagueSVPLocalTeamWhenLost(t *testing.T) {
	// Flip the result: the local player's team (100) lost, so the winning
	// team is 200 and the local team's best player takes SVP.
	game := histTestFullGame(503, 1700000000000, false)
	m := leagueParseMatches([]any{game}, leagueYou{}, "acc-1", "p-me", nil)[0]
	if m.Win {
		t.Fatal("match should be a loss")
	}
	mvp, svp := "", ""
	for _, p := range m.Players {
		if p.MVP {
			mvp = p.Name
			if p.Team != 200 {
				t.Errorf("MVP on wrong team: %+v", p)
			}
		}
		if p.SVP {
			svp = p.Name
			if p.Team != 100 {
				t.Errorf("SVP on wrong team: %+v", p)
			}
		}
	}
	if mvp != "Foe3#e3" || svp != "Mira#cat" {
		t.Fatalf("mvp = %q svp = %q, want Foe3#e3 / Mira#cat", mvp, svp)
	}
}

func TestLeagueNoAwardsWithoutStats(t *testing.T) {
	// Old / thin payloads: kills exist but damage, CS and gold are all zero.
	game := histTestGame(504, 1700000000000, true, []histTestPlayer{
		{1, 100, 103, "Mira", "cat", "p-me", "acc-1", 5, 2, 9, 0, 0, 0, 0, 0},
		{2, 100, 350, "Support", "sup", "p-sup", "acc-2", 1, 1, 20, 0, 0, 0, 0, 0},
		{3, 200, 22, "Foe1", "e1", "p-e1", "acc-3", 4, 4, 3, 0, 0, 0, 0, 0},
		{4, 200, 79, "Foe2", "e2", "p-e2", "acc-4", 2, 5, 6, 0, 0, 0, 0, 0},
	})
	m := leagueParseMatches([]any{game}, leagueYou{}, "acc-1", "p-me", nil)[0]
	for _, p := range m.Players {
		if p.MVP || p.SVP {
			t.Fatalf("no stat line should mean no awards, got %+v", p)
		}
	}
	// Completely empty stats behave the same.
	empty := []leaguePlayer{{Name: "A", Team: 100, Local: true}, {Name: "B", Team: 100}, {Name: "C", Team: 200}}
	leagueMarkAwards(empty, true)
	for _, p := range empty {
		if p.MVP || p.SVP {
			t.Fatalf("empty stats should not be flagged: %+v", p)
		}
	}
}

func TestLeagueAwardTieBreak(t *testing.T) {
	// Identical scores: more kills wins, then more assists, then name.
	players := []leaguePlayer{
		{Name: "Zed", Team: 100, Local: true, Kills: 5, Deaths: 0, Assists: 0, Damage: 10000, CS: 100, Gold: 9000},
		{Name: "Amy", Team: 100, Kills: 5, Deaths: 0, Assists: 0, Damage: 10000, CS: 100, Gold: 9000},
		{Name: "Foe", Team: 200, Kills: 0, Deaths: 0, Assists: 0, Damage: 5000, CS: 50, Gold: 5000},
	}
	leagueMarkAwards(players, true)
	if !players[1].MVP || players[0].MVP {
		t.Fatalf("tie should go to the alphabetically first name: %+v", players)
	}
	if !players[2].SVP {
		t.Fatalf("lone loser should be SVP: %+v", players)
	}
}

func TestLeagueMarkPartiesConsecutiveGames(t *testing.T) {
	at := int64(1700000000000)
	const minute = int64(60 * 1000)
	row := func(id int64, offset int64, t1, t2 []string) leagueMatch {
		m := leagueMatch{ID: id, At: at + offset*minute}
		for _, k := range t1 {
			m.Players = append(m.Players, leaguePlayer{Name: k, Puuid: "p-" + k, Team: 100, Local: k == "me"})
		}
		for _, k := range t2 {
			m.Players = append(m.Players, leaguePlayer{Name: k, Puuid: "p-" + k, Team: 200})
		}
		return m
	}
	// Newest first. Game A and B are 12 minutes apart (same session): me+duo
	// on team 100, two foes (x, y) together on team 200. Game C is 2 hours
	// earlier and only shares me+duo, so it is a different session. Game D
	// is 5 minutes after A but a different team for duo -> no link there.
	rows := []leagueMatch{
		row(4, 5, []string{"me", "duo", "s1", "s2", "s3"}, []string{"x", "y", "f1", "f2", "f3"}),
		row(3, 0, []string{"me", "duo", "a1", "a2", "a3"}, []string{"x", "y", "e1", "e2", "e3"}),
		row(2, -12, []string{"me", "duo", "b1", "b2", "b3"}, []string{"x", "y", "g1", "g2", "g3"}),
		row(1, -120, []string{"me", "duo", "c1", "c2", "c3"}, []string{"x", "q1", "q2", "q3", "q4"}),
	}
	// Stale party values from an older build must be rewritten.
	for i := range rows {
		for j := range rows[i].Players {
			rows[i].Players[j].Party = 9
		}
	}
	leagueMarkParties(rows)

	party := func(m leagueMatch, name string) int {
		for _, p := range m.Players {
			if p.Name == name {
				return p.Party
			}
		}
		t.Fatalf("player %q missing from match %d", name, m.ID)
		return 0
	}
	for _, m := range rows[:3] {
		for _, n := range []string{"me", "duo"} {
			if got := party(m, n); got != 2 {
				t.Errorf("match %d %s party = %d, want 2", m.ID, n, got)
			}
		}
		for _, n := range []string{"x", "y"} {
			if got := party(m, n); got != 2 {
				t.Errorf("match %d %s party = %d, want 2", m.ID, n, got)
			}
		}
		for _, p := range m.Players {
			switch p.Name {
			case "me", "duo", "x", "y":
				continue
			}
			if p.Party != 0 {
				t.Errorf("match %d %s party = %d, want 0 (solo)", m.ID, p.Name, p.Party)
			}
		}
	}
	// Match 1 is far outside the session window: everyone is solo there even
	// though me and duo repeat.
	for _, p := range rows[3].Players {
		if p.Party != 0 {
			t.Errorf("old session match 1 %s party = %d, want 0", p.Name, p.Party)
		}
	}
	// Match 4's team 200 is a new set of foes, so only x and y link up (they
	// played together in matches 2 and 3 within the window).
	for _, p := range rows[0].Players {
		want := 0
		if p.Name == "me" || p.Name == "duo" || p.Name == "x" || p.Name == "y" {
			want = 2
		}
		if p.Party != want {
			t.Errorf("match 4 %s party = %d, want %d", p.Name, p.Party, want)
		}
	}
}

func TestLeagueMarkPartiesTransitiveAndNoTime(t *testing.T) {
	const minute = int64(60 * 1000)
	at := int64(1700000000000)
	names := func(team int, keys ...string) []leaguePlayer {
		out := make([]leaguePlayer, 0, len(keys))
		for _, k := range keys {
			out = append(out, leaguePlayer{Name: k, Puuid: "p-" + k, Team: team})
		}
		return out
	}
	// A pair only counts as a party when it is seen together in another nearby
	// game: me+duo repeat in matches 2 and 3, duo+third repeat in matches 1
	// and 5 -> the transitive closure makes me+duo+third a party of 3 in all
	// four games, while solo (never repeats with anyone) stays solo.
	m1 := leagueMatch{ID: 3, At: at + 10*minute}
	m1.Players = append(m1.Players, names(100, "me", "duo", "solo")...)
	m1.Players = append(m1.Players, names(200, "e1", "e2")...)
	m2 := leagueMatch{ID: 2, At: at + 4*minute}
	m2.Players = append(m2.Players, names(100, "me", "duo")...)
	m2.Players = append(m2.Players, names(200, "e3", "e4")...)
	m3 := leagueMatch{ID: 1, At: at}
	m3.Players = append(m3.Players, names(100, "duo", "third")...)
	m3.Players = append(m3.Players, names(200, "e5", "e6")...)
	m4 := leagueMatch{ID: 5, At: at + 15*minute}
	m4.Players = append(m4.Players, names(100, "duo", "third")...)
	m4.Players = append(m4.Players, names(200, "e7", "e8")...)
	// A zero-time row never links to anything.
	m0 := leagueMatch{ID: 4, At: 0}
	m0.Players = append(m0.Players, names(100, "me", "duo")...)
	rows := []leagueMatch{m1, m2, m3, m4, m0}
	leagueMarkParties(rows)
	for _, m := range rows[:4] {
		for _, p := range m.Players {
			want := 0
			switch p.Name {
			case "me", "duo", "third":
				want = 3
			case "solo":
				if m.ID == 3 {
					want = 0
				}
			}
			if p.Party != want {
				t.Errorf("match %d %s party = %d, want %d", m.ID, p.Name, p.Party, want)
			}
		}
	}
	for _, p := range rows[4].Players {
		if p.Party != 0 {
			t.Errorf("zero-time row should not have parties: %+v", p)
		}
	}
	// Calling it again is a no-op (values stay identical).
	leagueMarkParties(rows)
	if rows[0].Players[0].Party != 3 || rows[0].Players[0].Name != "me" {
		t.Fatalf("second pass changed parties: %+v", rows[0].Players)
	}
}

func TestLeagueStampRanks(t *testing.T) {
	solo := "RANKED_SOLO_5x5"
	flex := "RANKED_FLEX_SR"
	snap := leagueSnapshot{
		You: leagueYou{Name: "Mira", Tag: "cat", Puuid: "p-me"},
		Ranked: leagueRanked{Entries: []leagueRankEntry{
			{Queue: solo, Tier: "GOLD", Division: "II", LP: 40},
			{Queue: flex, Tier: "SILVER", Division: "I", LP: 10},
			{Queue: "RANKED_TFT", Tier: "CHALLENGER", Division: "", LP: 900},
		}},
		Friends: []friend{
			{Name: "Kai", Tag: "mid", PUUID: "p-kai", Rank: "Diamond IV"},
			{Name: "Rin", Tag: "top", PUUID: "p-other", Rank: "Emerald I"},
			{Name: "Nobody", Tag: "x", PUUID: "p-nobody", Rank: ""},
		},
		History: []leagueMatch{
			{ID: 1, Players: []leaguePlayer{
				{Name: "Mira#cat", Puuid: "p-me", Team: 100, Local: true},
				{Name: "Kai#mid", Puuid: "p-kai", Team: 100},
				{Name: "rin#top", Puuid: "p-rin-unknown", Team: 100},
				{Name: "Nobody#x", Puuid: "p-nobody", Team: 200},
				{Name: "Stranger#eu", Puuid: "p-stranger", Team: 200},
				{Rank: "Stale III", Name: "Mira#cat", Puuid: "p-me", Team: 200},
			}},
			{ID: 2, Players: []leaguePlayer{
				// No Local flag, matched to self by puuid.
				{Name: "SomeoneRenamed", Puuid: "p-me", Team: 100},
			}},
		},
	}
	leagueStampRanks(&snap)
	p := snap.History[0].Players
	want := []string{"Gold II", "Diamond IV", "Emerald I", "", "", "Gold II"}
	for i, w := range want {
		if p[i].Rank != w {
			t.Errorf("player %d (%s) rank = %q, want %q", i, p[i].Name, p[i].Rank, w)
		}
	}
	if got := snap.History[1].Players[0].Rank; got != "Gold II" {
		t.Errorf("puuid self match rank = %q, want Gold II", got)
	}
	// Friends themselves are never rewritten, only the history rows.
	if snap.Friends[0].Rank != "Diamond IV" {
		t.Errorf("friend row mutated: %+v", snap.Friends[0])
	}

	// Unranked self -> "", and flex can be the highest when it beats solo.
	unranked := leagueSnapshot{
		You:     leagueYou{Name: "Mira", Tag: "cat", Puuid: "p-me"},
		Ranked:  leagueRanked{Entries: []leagueRankEntry{{Queue: solo, Tier: "PLATINUM", Division: "IV", LP: 5}, {Queue: flex, Tier: "DIAMOND", Division: "II", LP: 20}}},
		History: []leagueMatch{{ID: 1, Players: []leaguePlayer{{Name: "Mira#cat", Puuid: "p-me", Local: true}}}},
	}
	leagueStampRanks(&unranked)
	if got := unranked.History[0].Players[0].Rank; got != "Diamond II" {
		t.Errorf("flex higher rank = %q, want Diamond II", got)
	}
	empty := leagueSnapshot{
		You:     leagueYou{Name: "Mira", Tag: "cat", Puuid: "p-me"},
		Ranked:  leagueRanked{Entries: []leagueRankEntry{}},
		History: []leagueMatch{{ID: 1, Players: []leaguePlayer{{Name: "Mira#cat", Puuid: "p-me", Local: true}}}},
	}
	leagueStampRanks(&empty)
	if got := empty.History[0].Players[0].Rank; got != "" {
		t.Errorf("unranked self rank = %q, want empty", got)
	}
	leagueStampRanks(nil) // must not panic
}
