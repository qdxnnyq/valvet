package main

import "strings"

// leagueNameKey normalises a Riot ID ("Kai#mid") or a bare summoner name for
// matching live-game players against the League client's friend list and your
// own account. It returns the full "name#tag" key (when a tag is known) and
// the bare lower-case name.
func leagueNameKey(name, tag string) (full, bare string) {
	n := strings.ToLower(strings.TrimSpace(name))
	t := strings.ToLower(strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(tag), "#")))
	if i := strings.LastIndex(n, "#"); i >= 0 {
		if t == "" {
			t = strings.TrimSpace(n[i+1:])
		}
		n = strings.TrimSpace(n[:i])
	}
	if n == "" {
		return "", ""
	}
	if t == "" {
		return n, n
	}
	return n + "#" + t, n
}

// leagueStampLiveRanks fills Rank/Lp (and the PUUID/name when they were
// missing) on the players of the live game, the gameData lobby and champion
// select from the League client's friend list and your own ranked stats. It
// only uses League data from this PC; a player whose rank is unknown stays
// empty instead of being guessed.
func leagueStampLiveRanks(snap *leagueSnapshot, friends []leagueFriend, you leagueYou) {
	if snap == nil {
		return
	}
	byPUUID := map[string]leagueFriend{}
	byName := map[string]leagueFriend{}
	byBare := map[string]leagueFriend{}
	bareCount := map[string]int{}
	for _, f := range friends {
		full, bare := leagueNameKey(f.Name, f.Tag)
		if bare != "" {
			bareCount[bare]++
		}
		if f.Puuid != "" && f.Rank != "" {
			byPUUID[strings.ToLower(f.Puuid)] = f
		}
		if full != "" && f.Rank != "" {
			byName[full] = f
		}
	}
	for _, f := range friends {
		_, bare := leagueNameKey(f.Name, f.Tag)
		if bare != "" && f.Rank != "" && bareCount[bare] == 1 {
			byBare[bare] = f
		}
	}
	youRank := ""
	if snap.Ranked.TopTier != "" {
		youRank = leagueTierLabel(snap.Ranked.TopTier, snap.Ranked.TopDivision)
	}
	youFull, youBare := leagueNameKey(you.Name, you.Tag)
	stampRow := func(p *leaguePlayer) {
		if p == nil || p.Rank != "" {
			return
		}
		if p.Puuid != "" {
			if f, ok := byPUUID[strings.ToLower(p.Puuid)]; ok {
				p.Rank, p.Lp = f.Rank, f.LP
				if p.Name == "" {
					p.Name = f.Name
				}
				if p.Tag == "" {
					p.Tag = f.Tag
				}
				return
			}
		}
		full, bare := leagueNameKey(p.Name, p.Tag)
		if full != "" {
			if f, ok := byName[full]; ok {
				p.Rank, p.Lp = f.Rank, f.LP
				if p.Puuid == "" {
					p.Puuid = f.Puuid
				}
				return
			}
		}
		if bare != "" {
			if f, ok := byBare[bare]; ok {
				p.Rank, p.Lp = f.Rank, f.LP
				if p.Puuid == "" {
					p.Puuid = f.Puuid
				}
				if p.Tag == "" {
					p.Tag = f.Tag
				}
				return
			}
		}
		// Your own row: the ranked stats endpoint is the source for your rank.
		isSelf := (you.Puuid != "" && strings.EqualFold(p.Puuid, you.Puuid)) ||
			full != "" && full == youFull || bare != "" && (bare == youBare || bare == youFull)
		if isSelf && youRank != "" {
			p.Local = true
			p.Rank, p.Lp = youRank, snap.Ranked.TopLP
			if p.Puuid == "" {
				p.Puuid = you.Puuid
			}
		}
	}
	stamp := func(rows []leaguePlayer) {
		for i := range rows {
			stampRow(&rows[i])
		}
	}
	if snap.Live != nil {
		stamp(snap.Live.TeamOne)
		stamp(snap.Live.TeamTwo)
	}
	if snap.Game != nil {
		stamp(snap.Game.TeamOne)
		stamp(snap.Game.TeamTwo)
	}
	if snap.ChampSelect != nil {
		stamp(snap.ChampSelect.MyTeam)
		stamp(snap.ChampSelect.Enemies)
	}
	if snap.Lobby != nil {
		stamp(snap.Lobby.Members)
	}
}
