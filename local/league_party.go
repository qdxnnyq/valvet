package main

import (
	"strings"
	"sync"
	"time"
)

// leaguePlayer.Premade is the pre-made party label ("Party A", "Party B", ...)
// for a live/champ-select player. Party ids exist during champion select and
// disappear from the Live Client Data API once the game starts, so the groups
// are remembered here and put back on the live scoreboard rows.
var leaguePartyMemo = struct {
	mu    sync.Mutex
	party map[string]string
	at    map[string]time.Time
}{party: map[string]string{}, at: map[string]time.Time{}}

const leaguePartyTTL = 3 * time.Hour

func leaguePartyKeyPuuid(puuid string) string {
	p := strings.ToLower(strings.TrimSpace(puuid))
	if p == "" {
		return ""
	}
	return "p:" + p
}

func leaguePartyKeyName(name, tag string) string {
	full, _ := leagueNameKey(name, tag)
	if full == "" {
		return ""
	}
	return "n:" + full
}

// leagueRemembersParty notes which players queued together from a party id.
// Only groups of two or more are kept: a solo player has no party chip.
func leagueRememberParty(groups map[string][]leaguePlayer) {
	if len(groups) == 0 {
		return
	}
	now := time.Now()
	leaguePartyMemo.mu.Lock()
	defer leaguePartyMemo.mu.Unlock()
	for label, rows := range groups {
		if len(rows) < 2 || label == "" {
			continue
		}
		for _, p := range rows {
			for _, key := range []string{leaguePartyKeyPuuid(p.Puuid), leaguePartyKeyName(p.Name, p.Tag)} {
				if key == "" {
					continue
				}
				leaguePartyMemo.party[key] = label
				leaguePartyMemo.at[key] = now
			}
		}
	}
}

// leaguePartyApply puts remembered party labels on live/game/champ-select
// rows. Rows already carrying a label are left alone; unknown players stay
// without a party chip instead of being guessed.
func leaguePartyApply(snap *leagueSnapshot) {
	if snap == nil {
		return
	}
	now := time.Now()
	leaguePartyMemo.mu.Lock()
	defer leaguePartyMemo.mu.Unlock()
	lookup := func(p *leaguePlayer) string {
		if p == nil || p.Premade != "" {
			return ""
		}
		for _, key := range []string{leaguePartyKeyPuuid(p.Puuid), leaguePartyKeyName(p.Name, p.Tag)} {
			if key == "" {
				continue
			}
			if at, ok := leaguePartyMemo.at[key]; ok && now.Sub(at) < leaguePartyTTL {
				return leaguePartyMemo.party[key]
			}
		}
		return ""
	}
	apply := func(rows []leaguePlayer) {
		for i := range rows {
			if label := lookup(&rows[i]); label != "" {
				rows[i].Premade = label
			}
		}
	}
	if snap.Live != nil {
		apply(snap.Live.TeamOne)
		apply(snap.Live.TeamTwo)
	}
	if snap.Game != nil {
		apply(snap.Game.TeamOne)
		apply(snap.Game.TeamTwo)
	}
	if snap.ChampSelect != nil {
		apply(snap.ChampSelect.MyTeam)
		apply(snap.ChampSelect.Enemies)
	}
}

// leagueRiotIdentity pulls the Riot ID, PUUID and separate name/tag out of
// the different shapes the client uses: live client data (summonerName,
// riotId, puuid), champ select (gameName, tagLine, puuid) and lobby members.
func leagueRiotIdentity(m map[string]any) (name, tag, puuid string) {
	if m == nil {
		return "", "", ""
	}
	puuid = strings.TrimSpace(str(m["puuid"]))
	name = strings.TrimSpace(str(m["gameName"]))
	if name == "" {
		name = strings.TrimSpace(str(m["summonerName"]))
	}
	tag = strings.TrimSpace(str(m["gameTag"]))
	if tag == "" {
		tag = strings.TrimSpace(str(m["tagLine"]))
	}
	riot := strings.TrimSpace(str(m["riotId"]))
	if riot == "" {
		riot = strings.TrimSpace(str(m["riotIdGameName"]))
	}
	if riot != "" {
		base, t := riot, ""
		if i := strings.LastIndex(riot, "#"); i > 0 {
			base, t = strings.TrimSpace(riot[:i]), strings.TrimSpace(riot[i+1:])
		}
		if name == "" {
			name = base
		}
		if tag == "" {
			tag = t
		}
	}
	if i := strings.LastIndex(name, "#"); i > 0 {
		if tag == "" {
			tag = strings.TrimSpace(name[i+1:])
		}
		name = strings.TrimSpace(name[:i])
	}
	return name, strings.TrimPrefix(tag, "#"), puuid
}

// leagueIdentityMatches reports whether two player identities are the same
// person: PUUID first, then full Riot ID, then a unique bare-name match.
func leagueIdentityMatch(puuid, name, tag, otherPuuid, otherName, otherTag string) bool {
	if puuid != "" && otherPuuid != "" {
		return strings.EqualFold(puuid, otherPuuid)
	}
	full, bare := leagueNameKey(name, tag)
	ofull, obare := leagueNameKey(otherName, otherTag)
	if full != "" && full == ofull {
		return true
	}
	if bare != "" && ofull != "" && (full == ofull || full == obare || bare == ofull) {
		return true
	}
	return bare != "" && bare == obare
}
