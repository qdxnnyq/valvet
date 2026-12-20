package main

// Derived League history data: KDA, MVP/SVP performance score, premade parties
// and ranks for the people in a match. Everything here is computed from real
// LCU / Riot data already on hand; a missing number stays 0 or "".

import (
	"math"
	"strings"
)

// leagueMatchKDA is (kills + assists) / max(1, deaths), rounded to two decimals.
func leagueMatchKDA(kills, deaths, assists int) float64 {
	d := deaths
	if d < 1 {
		d = 1
	}
	return math.Round(float64(kills+assists)/float64(d)*100) / 100
}

// leaguePerfScore is the transparent performance score behind MVP and SVP.
// Raw KDA alone hands awards to supports and low-impact players, so the score
// weighs the real LCU stat line instead:
//
//	score = 3*kills + 2*assists - 1.5*deaths
//	      + 0.0015*damage + 0.0006*gold + 0.02*cs + 0.05*vision
//	      + 8*killParticipation
//
// killParticipation = (kills + assists) / teamKills, where teamKills is the
// summed kills of the participant's own team in this match (0 when the team
// scored no kills). Any stat the LCU payload did not carry is 0 and adds
// nothing.
func leaguePerfScore(p leaguePlayer, teamKills int) float64 {
	kp := 0.0
	if teamKills > 0 {
		kp = float64(p.Kills+p.Assists) / float64(teamKills)
	}
	return 3*float64(p.Kills) + 2*float64(p.Assists) - 1.5*float64(p.Deaths) +
		0.0015*float64(p.Damage) + 0.0006*float64(p.Gold) + 0.02*float64(p.CS) +
		0.05*float64(p.Vision) + 8*kp
}

// leagueAwardTieBreak orders two participants with equal scores: more kills,
// then more assists, then the alphabetically first name, so the pick is
// deterministic.
func leagueAwardTieBreak(a, b leaguePlayer) bool {
	if a.Kills != b.Kills {
		return a.Kills > b.Kills
	}
	if a.Assists != b.Assists {
		return a.Assists > b.Assists
	}
	return strings.ToLower(a.Name) < strings.ToLower(b.Name)
}

// leagueBestPlayer returns the index of the best-scoring participant on team,
// or -1 when the team carries no real stat line at all (damage, CS and gold
// all zero) so a random player is never flagged.
func leagueBestPlayer(players []leaguePlayer, team, teamKills int) int {
	best := -1
	bestScore := 0.0
	hasData := false
	for i, p := range players {
		if p.Team != team {
			continue
		}
		if p.Damage > 0 || p.CS > 0 || p.Gold > 0 {
			hasData = true
		}
		s := leaguePerfScore(p, teamKills)
		switch {
		case best < 0:
			best, bestScore = i, s
		case s > bestScore+1e-9:
			best, bestScore = i, s
		case s > bestScore-1e-9 && leagueAwardTieBreak(p, players[best]):
			best, bestScore = i, s
		}
	}
	if !hasData {
		return -1
	}
	return best
}

// leagueMarkAwards sets MVP on the highest-scoring participant of the winning
// team and SVP on the highest-scoring participant of the losing team. The
// winning team is the local player's team when win is true, otherwise the
// other team. Matches without stat lines are left unflagged.
func leagueMarkAwards(players []leaguePlayer, win bool) {
	for i := range players {
		players[i].MVP = false
		players[i].SVP = false
	}
	localTeam := 0
	for _, p := range players {
		if p.Local && p.Team != 0 {
			localTeam = p.Team
			break
		}
	}
	if localTeam == 0 {
		// Without knowing which side the local player was on there is no
		// honest way to tell the winner.
		return
	}
	winTeam, loseTeam := 0, 0
	if win {
		winTeam = localTeam
		for _, p := range players {
			if p.Team != 0 && p.Team != localTeam {
				loseTeam = p.Team
				break
			}
		}
	} else {
		loseTeam = localTeam
		for _, p := range players {
			if p.Team != 0 && p.Team != localTeam {
				winTeam = p.Team
				break
			}
		}
	}
	teamKills := map[int]int{}
	for _, p := range players {
		teamKills[p.Team] += p.Kills
	}
	if winTeam != 0 {
		if i := leagueBestPlayer(players, winTeam, teamKills[winTeam]); i >= 0 {
			players[i].MVP = true
		}
	}
	if loseTeam != 0 {
		if i := leagueBestPlayer(players, loseTeam, teamKills[loseTeam]); i >= 0 {
			players[i].SVP = true
		}
	}
}

const (
	// leaguePartyWindowMs is how close two games must start to count as the
	// same play session.
	leaguePartyWindowMs = 25 * 60 * 1000
	leaguePartyMax      = 5
	leaguePartyMin      = 2
)

// leaguePartyKey identifies a participant across saved matches: puuid when the
// payload had one, otherwise the lowercased display name.
func leaguePartyKey(p leaguePlayer) string {
	if pu := strings.ToLower(strings.TrimSpace(p.Puuid)); pu != "" {
		return "p:" + pu
	}
	if n := strings.ToLower(strings.TrimSpace(p.Name)); n != "" {
		return "n:" + n
	}
	return ""
}

// leagueMarkParties derives premade parties from the saved match list itself,
// since LCU history payloads carry no party ids.
//
// Two participants are linked when they were on the same team in some saved
// match and both also appear in another saved match that started within 25
// minutes of it (same play session). For each match the linked groups are the
// transitive closure over that match's session (the match itself plus every
// saved match within 25 minutes of it), so a chain me+duo in one game and
// duo+third in the next game is a party of 3 for all of them. A group of
// 2..5 is stored as its size; a lone player, a player with no link in this
// session, or an implausibly large group is stored as 0. Only values that
// actually change are rewritten, and a second pass is a no-op.
func leagueMarkParties(rows []leagueMatch) {
	n := len(rows)
	if n == 0 {
		return
	}
	keys := make([]map[string]bool, n)
	for i := range rows {
		set := make(map[string]bool, len(rows[i].Players))
		for _, p := range rows[i].Players {
			if k := leaguePartyKey(p); k != "" {
				set[k] = true
			}
		}
		keys[i] = set
	}
	near := func(i, j int) bool {
		if i == j || rows[i].At <= 0 || rows[j].At <= 0 {
			return false
		}
		d := rows[j].At - rows[i].At
		if d < 0 {
			d = -d
		}
		return d > 0 && d <= leaguePartyWindowMs
	}
	for i := range rows {
		players := rows[i].Players
		count := len(players)
		if count == 0 {
			continue
		}
		// The session around this match.
		session := []int{i}
		for j := 0; j < n; j++ {
			if near(i, j) {
				session = append(session, j)
			}
		}
		parent := map[string]string{}
		var find func(string) string
		find = func(k string) string {
			root := k
			for {
				p, ok := parent[root]
				if !ok || p == root {
					break
				}
				root = p
			}
			for k != root {
				p, ok := parent[k]
				if !ok || p == k {
					break
				}
				parent[k] = root
				k = p
			}
			return root
		}
		union := func(a, b string) {
			if _, ok := parent[a]; !ok {
				parent[a] = a
			}
			if _, ok := parent[b]; !ok {
				parent[b] = b
			}
			ra, rb := find(a), find(b)
			if ra != rb {
				parent[rb] = ra
			}
		}
		// Links: same team in one session match, together again in another
		// nearby session match.
		for _, k := range session {
			pk := rows[k].Players
			for a := 0; a < len(pk); a++ {
				ka := leaguePartyKey(pk[a])
				if ka == "" || pk[a].Team == 0 {
					continue
				}
				for b := a + 1; b < len(pk); b++ {
					kb := leaguePartyKey(pk[b])
					if kb == "" || kb == ka || pk[b].Team != pk[a].Team {
						continue
					}
					if _, done := parent[ka]; done && find(ka) == find(kb) {
						continue
					}
					linked := false
					for _, j := range session {
						if j == k || !near(k, j) {
							continue
						}
						if keys[j][ka] && keys[j][kb] {
							linked = true
							break
						}
					}
					if linked {
						union(ka, kb)
					}
				}
			}
		}
		sizes := map[string]int{}
		for k := range parent {
			sizes[find(k)]++
		}
		for a := range players {
			party := 0
			if k := leaguePartyKey(players[a]); k != "" {
				if _, ok := parent[k]; ok {
					if size := sizes[find(k)]; size >= leaguePartyMin && size <= leaguePartyMax {
						party = size
					}
				}
			}
			if players[a].Party != party {
				players[a].Party = party
			}
		}
	}
}

// leagueSelfRank is the local player's highest current solo or flex rank as
// text ("Gold II"), or "" when they are unranked. It mirrors the frontend
// tier text via leagueTierLabel.
func leagueSelfRank(r leagueRanked) string {
	best := -1
	bestScore := 0
	for i, e := range r.Entries {
		q := strings.TrimSpace(e.Queue)
		if q != "RANKED_SOLO_5x5" && q != "RANKED_FLEX_SR" {
			continue
		}
		tier := strings.ToUpper(strings.TrimSpace(e.Tier))
		if tier == "" || tier == "NONE" || tier == "UNRANKED" {
			continue
		}
		s := leagueTierRank[tier]*10000 + divisionRank(e.Division)*1000 + e.LP
		// Entries arrive solo-first, so a tie keeps solo.
		if best < 0 || s > bestScore {
			best, bestScore = i, s
		}
	}
	if best >= 0 {
		return leagueTierLabel(r.Entries[best].Tier, r.Entries[best].Division)
	}
	if q := strings.TrimSpace(r.TopQueue); (q == "RANKED_SOLO_5x5" || q == "RANKED_FLEX_SR") && r.TopTier != "" {
		return leagueTierLabel(r.TopTier, r.TopDivision)
	}
	return ""
}

// leagueStampRanks fills leaguePlayer.Rank for the people in the saved history.
//
//   - The local player (Local flag, matching snap.You.Puuid, or matching
//     snap.You name/tag when no puuid is known) gets their current highest
//     solo/flex rank from snap.Ranked.
//   - Everyone else gets the rank string of the matching friend in
//     snap.Friends (matched by puuid, then by lowercased name / name#tag).
//
// Unknown ranks are stored as "" rather than guessed.
func leagueStampRanks(snap *leagueSnapshot) {
	if snap == nil {
		return
	}
	selfRank := leagueSelfRank(snap.Ranked)
	youPuuid := strings.ToLower(strings.TrimSpace(snap.You.Puuid))
	youBase := strings.ToLower(strings.TrimSpace(snap.You.Name))
	youName := youBase
	if youName != "" && strings.TrimSpace(snap.You.Tag) != "" && !strings.Contains(youName, "#") {
		youName += "#" + strings.ToLower(strings.TrimSpace(snap.You.Tag))
	}

	byPuuid := map[string]string{}
	byName := map[string]string{}
	put := func(m map[string]string, k, v string) {
		if k == "" {
			return
		}
		if _, ok := m[k]; !ok {
			m[k] = v
		}
	}
	for _, f := range snap.Friends {
		rank := strings.TrimSpace(f.Rank)
		if rank == "" {
			continue
		}
		put(byPuuid, strings.ToLower(strings.TrimSpace(f.PUUID)), rank)
		name := strings.ToLower(strings.TrimSpace(f.Name))
		tag := strings.ToLower(strings.TrimSpace(f.Tag))
		if name != "" {
			full := name
			if tag != "" && !strings.Contains(name, "#") {
				full = name + "#" + tag
			}
			put(byName, full, rank)
		}
	}
	for mi := range snap.History {
		players := snap.History[mi].Players
		for pi := range players {
			p := &players[pi]
			pu := strings.ToLower(strings.TrimSpace(p.Puuid))
			name := strings.ToLower(strings.TrimSpace(p.Name))
			self := p.Local || (youPuuid != "" && pu != "" && pu == youPuuid)
			if !self && youBase != "" && name != "" && (pu == "" || youPuuid == "" || pu == youPuuid) {
				self = name == youName || name == youBase
			}
			rank := ""
			if self {
				rank = selfRank
			} else {
				if pu != "" {
					rank = byPuuid[pu]
				}
				if rank == "" && name != "" {
					rank = byName[name]
				}
				if rank == "" {
					if i := strings.LastIndex(name, "#"); i > 0 {
						rank = byName[name[:i]]
					}
				}
			}
			// Keep the saved order stable: only rewrite when it changed.
			if p.Rank != rank {
				p.Rank = rank
			}
		}
	}
}
