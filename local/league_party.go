package main

import (
	"sort"
	"strings"
	"sync"
	"time"
)

type leaguePartyMember struct {
	Name  string
	Tag   string
	Puuid string
}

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

func leagueFriendPartyInfo(f, lol map[string]any) (string, []leaguePartyMember) {
	group := ""
	members := map[string]leaguePartyMember{}
	read := func(raw any) {
		party := asMap(raw)
		if party == nil {
			if text, ok := raw.(string); ok {
				party = decodePrivate(text)
			}
		}
		if party == nil {
			return
		}
		id := strings.TrimSpace(str(pick(party, "partyId", "partyID")))
		if id == "" || (group != "" && group != id) {
			return
		}
		group = id
		for _, key := range []string{"summoners", "members", "partyMembers", "players", "Members", "Summoners"} {
			for _, rawMember := range asList(party[key]) {
				m := asMap(rawMember)
				name, tag, puuid := leagueRiotIdentity(m)
				member := leaguePartyMember{Name: name, Tag: tag, Puuid: puuid}
				memberKey := leaguePartyKeyPuuid(puuid)
				if memberKey == "" {
					memberKey = leaguePartyKeyName(name, tag)
				}
				if memberKey != "" {
					members[memberKey] = member
				}
			}
		}
	}
	for _, source := range []map[string]any{lol, f} {
		for _, key := range []string{"party", "pty", "Party", "partyInfo", "partyPresence"} {
			if source != nil {
				read(source[key])
			}
		}
	}
	if group == "" || len(members) < 2 {
		return "", nil
	}
	out := make([]leaguePartyMember, 0, len(members))
	for _, member := range members {
		out = append(out, member)
	}
	return group, out
}

func leagueRememberFriendParties(friends []leagueFriend) {
	byGroup := map[string]map[string]leaguePlayer{}
	add := func(group string, member leaguePartyMember) {
		if group == "" {
			return
		}
		key := leaguePartyKeyPuuid(member.Puuid)
		if key == "" {
			key = leaguePartyKeyName(member.Name, member.Tag)
		}
		if key == "" {
			return
		}
		if byGroup[group] == nil {
			byGroup[group] = map[string]leaguePlayer{}
		}
		byGroup[group][key] = leaguePlayer{Name: member.Name, Tag: member.Tag, Puuid: member.Puuid}
	}
	for _, friend := range friends {
		if friend.partyGroup == "" {
			continue
		}
		for _, member := range friend.partyMembers {
			add(friend.partyGroup, member)
		}
		add(friend.partyGroup, leaguePartyMember{Name: friend.Name, Tag: friend.Tag, Puuid: friend.Puuid})
	}
	groups := make([]string, 0, len(byGroup))
	for group, members := range byGroup {
		if len(members) >= 2 {
			groups = append(groups, group)
		}
	}
	sort.Strings(groups)
	if len(groups) == 0 {
		return
	}
	now := time.Now()
	leaguePartyMemo.mu.Lock()
	defer leaguePartyMemo.mu.Unlock()
	used := map[string]bool{}
	for key, label := range leaguePartyMemo.party {
		if at := leaguePartyMemo.at[key]; now.Sub(at) < leaguePartyTTL {
			used[label] = true
		}
	}
	nextLabel := func() string {
		for n := 0; ; n++ {
			label := "Party " + string(rune('A'+n))
			if !used[label] {
				used[label] = true
				return label
			}
		}
	}
	for _, group := range groups {
		members := byGroup[group]
		labels := map[string]bool{}
		for _, member := range members {
			for _, key := range []string{leaguePartyKeyPuuid(member.Puuid), leaguePartyKeyName(member.Name, member.Tag)} {
				if key != "" {
					if label := leaguePartyMemo.party[key]; label != "" && now.Sub(leaguePartyMemo.at[key]) < leaguePartyTTL {
						labels[label] = true
					}
				}
			}
		}
		label := ""
		if len(labels) == 1 {
			for existing := range labels {
				label = existing
			}
		} else {
			label = nextLabel()
		}
		for _, member := range members {
			for _, key := range []string{leaguePartyKeyPuuid(member.Puuid), leaguePartyKeyName(member.Name, member.Tag)} {
				if key != "" {
					leaguePartyMemo.party[key] = label
					leaguePartyMemo.at[key] = now
				}
			}
		}
	}
}

// leaguePartyApply puts remembered party labels on live/game/champ-select
// rows. Rows already carrying a label are left alone; unknown players stay
// without a party chip instead of being guessed.
func leaguePartyApply(snap *leagueSnapshot, friends []leagueFriend) {
	if snap == nil {
		return
	}
	leagueRememberFriendParties(friends)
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
