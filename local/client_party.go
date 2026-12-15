package main

import (
	"strings"
	"time"
)

func (c *riotClient) rememberParties(hints map[string]partyHint) {
	if len(hints) == 0 {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.partySeen == nil {
		c.partySeen = map[string]partyHint{}
	}
	for id, hint := range hints {
		if hint.id != "" {
			c.partySeen[strings.ToLower(id)] = hint
		}
	}
}

func (c *riotClient) cachedParties(players []player) map[string]partyHint {
	c.mu.Lock()
	defer c.mu.Unlock()
	out := map[string]partyHint{}
	for _, p := range players {
		id := strings.ToLower(p.PUUID)
		if hint, ok := c.partySeen[id]; ok && hint.id != "" {
			out[id] = hint
		}
	}
	return out
}

func (c *riotClient) lockedStacks(matchID string) map[string]partyHint {
	matchID = strings.ToLower(strings.TrimSpace(matchID))
	if matchID == "" {
		return nil
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.stackLockID != matchID || len(c.stackLock) == 0 {
		return nil
	}
	out := map[string]partyHint{}
	for id, hint := range c.stackLock {
		out[id] = hint
	}
	return out
}

func (c *riotClient) saveLocked(matchID string, hints map[string]partyHint) {
	matchID = strings.ToLower(strings.TrimSpace(matchID))
	if matchID == "" || len(groupsOf(hints)) == 0 {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	out := map[string]partyHint{}
	for id, hint := range hints {
		if hint.id != "" {
			out[strings.ToLower(id)] = hint
		}
	}
	c.stackLockID = matchID
	c.stackLock = out
}

func stacksFromArchive(rows []recentMatch, players []player) map[string]partyHint {
	live := map[string]string{}
	for _, p := range players {
		id := strings.ToLower(p.PUUID)
		if looksUUID(id) {
			live[id] = p.Team
		}
	}
	for _, row := range rows {
		groups := map[string][]string{}
		for _, p := range row.Players {
			id := strings.ToLower(p.PUUID)
			if !looksUUID(id) || p.Party == "" || p.Party == "?" || live[id] == "" {
				continue
			}
			groups[p.Party] = append(groups[p.Party], id)
		}
		out := map[string]partyHint{}
		for label, ids := range groups {
			if len(ids) < 2 || len(ids) > 5 {
				continue
			}
			team := ""
			ok := true
			seen := map[string]bool{}
			for _, id := range ids {
				if seen[id] || live[id] == "" || (team != "" && live[id] != team) {
					ok = false
					break
				}
				seen[id] = true
				team = live[id]
			}
			if !ok {
				continue
			}
			for id := range seen {
				out[id] = partyHint{id: "arch-" + strings.ToLower(label), size: len(seen)}
			}
		}
		if len(out) > 0 {
			return out
		}
	}
	return map[string]partyHint{}
}

func (c *riotClient) archiveStacks(players []player) map[string]partyHint {
	c.mu.Lock()
	if c.stackRows == nil || time.Since(c.stackRowsAt) > 90*time.Second {
		c.mu.Unlock()
		rows := loadMatchArchive()
		if rows == nil {
			rows = []recentMatch{}
		}
		c.mu.Lock()
		c.stackRows = rows
		c.stackRowsAt = time.Now()
	}
	rows := c.stackRows
	c.mu.Unlock()
	return stacksFromArchive(rows, players)
}

type savedPartyPlayer struct {
	PUUID string `json:"puuid"`
	Party string `json:"party,omitempty"`
}

type savedPartyRoster struct {
	Match   string             `json:"match"`
	Players []savedPartyPlayer `json:"players"`
}

func (c *riotClient) saveLivePartyRoster(matchID string, players []player, hints map[string]partyHint) {
	if matchID == "" || len(players) == 0 {
		return
	}
	grouped := groupsOf(hints)
	if len(grouped) == 0 {
		return
	}
	rows := make([]savedPartyPlayer, 0, len(grouped))
	for _, p := range players {
		id := strings.ToLower(p.PUUID)
		if !looksUUID(id) {
			continue
		}
		if hint, ok := grouped[id]; ok {
			rows = append(rows, savedPartyPlayer{PUUID: id, Party: hint.id})
		}
	}
	if len(rows) == 0 {
		return
	}
	matchID = strings.ToLower(matchID)
	var previous savedPartyRoster
	if _, ok := readCache("roster", &previous); ok && strings.EqualFold(previous.Match, matchID) && len(previous.Players) == len(rows) {
		same := true
		for i := range rows {
			if !strings.EqualFold(previous.Players[i].PUUID, rows[i].PUUID) || previous.Players[i].Party != rows[i].Party {
				same = false
				break
			}
		}
		if same {
			return
		}
	}
	writeCache("roster", savedPartyRoster{Match: matchID, Players: rows})
}

func (c *riotClient) restoreSavedParties(matchID string) map[string]partyHint {
	matchID = strings.ToLower(strings.TrimSpace(matchID))
	if matchID == "" {
		return nil
	}
	var saved savedPartyRoster
	if _, ok := readCache("roster", &saved); !ok || !strings.EqualFold(saved.Match, matchID) {
		return nil
	}
	hints := map[string]partyHint{}
	for _, row := range saved.Players {
		id := strings.ToLower(row.PUUID)
		if looksUUID(id) && row.Party != "" {
			hints[id] = partyHint{id: strings.ToLower(row.Party)}
		}
	}
	return hints
}

// Saved evidence is applied only to the exact historical match; live badges never read this cache.
func (c *riotClient) applySavedParties(rows []recentMatch) {
	var saved savedPartyRoster
	if _, ok := readCache("roster", &saved); !ok || saved.Match == "" || len(saved.Players) == 0 {
		return
	}
	hints := map[string]partyHint{}
	for _, row := range saved.Players {
		id := strings.ToLower(row.PUUID)
		if looksUUID(id) && row.Party != "" {
			hints[id] = partyHint{id: strings.ToLower(row.Party)}
		}
	}
	grouped := groupsOf(hints)
	if len(grouped) == 0 {
		return
	}
	matchID := strings.ToLower(saved.Match)
	for i := range rows {
		if !strings.EqualFold(rows[i].ID, matchID) {
			continue
		}
		applyPartyHintsToMatch(&rows[i], grouped)
	}
	c.mu.Lock()
	changed := false
	for i := range c.recent {
		if strings.EqualFold(c.recent[i].ID, matchID) {
			changed = applyPartyHintsToMatch(&c.recent[i], grouped) || changed
		}
	}
	archive := append([]recentMatch(nil), c.recent...)
	c.mu.Unlock()
	if changed {
		saveMatchArchive(archive)
	}
}
