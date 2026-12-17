package main

import (
	"context"
	"encoding/json"
	"sort"
	"strings"
	"sync"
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

// pastPartyState caches the "played together before" party inference for the
// live match. Riot's parties endpoints only reliably expose your own party;
// for everyone else we look at each player's recent completed matches and
// group live players who shared a party in one of them, the same signal
// tracker apps use. Histories and match details are cached across polls.
type pastPartyState struct {
	matchID  string
	roster   string
	hints    map[string]partyHint
	busy     bool
	at       time.Time
	complete bool
	run      uint64
	hist     map[string]pastHistEntry
	detail   map[string]pastDetailEntry
}

type pastHistEntry struct {
	rows []pastMatchRef
	at   time.Time
	ok   bool
}

type pastMatchRef struct {
	ID    string
	Start int64
}

type pastDetailEntry struct {
	parties map[string]string
	at      time.Time
	ok      bool
}

func pastHistorySig(players []player) string {
	parts := make([]string, 0, len(players))
	for _, p := range players {
		parts = append(parts, strings.ToLower(p.PUUID)+"|"+strings.ToLower(p.Team))
	}
	sort.Strings(parts)
	return strings.Join(parts, ",")
}

func (c *riotClient) pastPartyHints(matchID string) map[string]partyHint {
	matchID = strings.ToLower(strings.TrimSpace(matchID))
	if matchID == "" {
		return nil
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.pastParty.matchID != matchID || len(c.pastParty.hints) == 0 {
		return nil
	}
	out := make(map[string]partyHint, len(c.pastParty.hints))
	for id, hint := range c.pastParty.hints {
		out[id] = hint
	}
	return out
}

// kickHistoryParties starts a background lookup for live players that do not
// yet have a trusted party label. Results land in pastParty.hints and are
// merged by the next poll.
func (c *riotClient) kickHistoryParties(matchID string, sess riotSession, players []player, resolved map[string]partyHint) {
	matchID = strings.ToLower(strings.TrimSpace(matchID))
	if matchID == "" || sess.shard == "" || sess.access == "" || sess.entitlement == "" {
		return
	}
	candidates := make([]player, 0, len(players))
	for _, p := range players {
		id := strings.ToLower(p.PUUID)
		if !looksUUID(id) {
			continue
		}
		if hint, ok := resolved[id]; ok && hint.id != "" && !isWeakPartyHint(hint) {
			continue
		}
		candidates = append(candidates, player{PUUID: id, Team: p.Team})
	}
	now := time.Now()
	sig := pastHistorySig(candidates)
	c.mu.Lock()
	pc := &c.pastParty
	if pc.matchID != matchID {
		hist, detail := pc.hist, pc.detail
		*pc = pastPartyState{matchID: matchID, hist: hist, detail: detail}
	}
	if pc.busy {
		c.mu.Unlock()
		return
	}
	if len(candidates) < 2 {
		if pc.roster != sig {
			pc.roster = sig
			pc.hints = map[string]partyHint{}
			pc.complete = true
			pc.at = now
		}
		c.mu.Unlock()
		return
	}
	ttl := 2 * time.Minute
	if !pc.complete {
		ttl = 12 * time.Second
	}
	if pc.roster == sig && !pc.at.IsZero() && now.Sub(pc.at) < ttl {
		c.mu.Unlock()
		return
	}
	pc.busy = true
	pc.roster = sig
	pc.run++
	run := pc.run
	c.mu.Unlock()

	go func() {
		hints := map[string]partyHint{}
		complete := false
		func() {
			defer func() { _ = recover() }()
			ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
			defer cancel()
			hints, complete = c.historyPartyHints(ctx, sess, candidates)
		}()
		c.mu.Lock()
		pc := &c.pastParty
		if pc.matchID == matchID && pc.run == run {
			pc.hints = hints
			pc.complete = complete
			pc.at = time.Now()
			pc.busy = false
		}
		c.mu.Unlock()
	}()
}

// historyPartyHints finds pairs of live players who were in the same party in
// a recent completed match. Only players on the same current team are linked,
// and each group is capped at a party-sized five. The second result is false
// when some request failed and the lookup should be retried.
func (c *riotClient) historyPartyHints(ctx context.Context, sess riotSession, candidates []player) (map[string]partyHint, bool) {
	out := map[string]partyHint{}
	teamOf := map[string]string{}
	for _, p := range candidates {
		id := strings.ToLower(p.PUUID)
		if looksUUID(id) && teamOf[id] == "" {
			teamOf[id] = p.Team
		}
	}
	if len(teamOf) < 2 {
		return out, true
	}
	ids := make([]string, 0, len(teamOf))
	for id := range teamOf {
		ids = append(ids, id)
	}
	sort.Strings(ids)

	type histResult struct {
		id   string
		rows []pastMatchRef
		ok   bool
	}
	results := make([]histResult, len(ids))
	var wg sync.WaitGroup
	sem := make(chan struct{}, 4)
	for i, id := range ids {
		wg.Add(1)
		go func(i int, id string) {
			defer wg.Done()
			defer func() { _ = recover() }()
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
			case <-ctx.Done():
				return
			}
			rows, ok := c.playerMatchHistory(ctx, sess, id)
			results[i] = histResult{id: id, rows: rows, ok: ok}
		}(i, id)
	}
	wg.Wait()

	complete := true
	users := map[string][]string{}
	start := map[string]int64{}
	known := map[string]bool{}
	for _, res := range results {
		if res.id == "" {
			complete = false
			continue
		}
		if !res.ok {
			complete = false
			continue
		}
		known[res.id] = true
		for _, row := range res.rows {
			mid := strings.ToLower(row.ID)
			if mid == "" {
				continue
			}
			users[mid] = append(users[mid], res.id)
			if row.Start > start[mid] {
				start[mid] = row.Start
			}
		}
	}
	shared := make([]string, 0)
	for mid, list := range users {
		if len(list) >= 2 {
			shared = append(shared, mid)
		}
	}
	sort.Slice(shared, func(i, j int) bool {
		if start[shared[i]] != start[shared[j]] {
			return start[shared[i]] > start[shared[j]]
		}
		return shared[i] < shared[j]
	})
	if len(shared) > 12 {
		shared = shared[:12]
	}

	parent := map[string]string{}
	var find func(string) string
	find = func(x string) string {
		root := x
		for parent[root] != "" && parent[root] != root {
			root = parent[root]
		}
		for parent[x] != "" && parent[x] != x {
			next := parent[x]
			parent[x] = root
			x = next
		}
		return root
	}
	union := func(a, b string) {
		ra, rb := find(a), find(b)
		if ra == rb {
			return
		}
		if ra < rb {
			parent[rb] = ra
		} else {
			parent[ra] = rb
		}
	}
	linked := false
	if len(shared) > 0 {
		type detailResult struct {
			parties map[string]string
			ok      bool
		}
		details := make([]detailResult, len(shared))
		var dwg sync.WaitGroup
		dsem := make(chan struct{}, 4)
		for i, mid := range shared {
			dwg.Add(1)
			go func(i int, mid string) {
				defer dwg.Done()
				defer func() { _ = recover() }()
				select {
				case dsem <- struct{}{}:
					defer func() { <-dsem }()
				case <-ctx.Done():
					return
				}
				parties, ok := c.matchPartyIDs(ctx, sess, mid)
				details[i] = detailResult{parties: parties, ok: ok}
			}(i, mid)
		}
		dwg.Wait()
		for _, res := range details {
			if !res.ok {
				complete = false
				continue
			}
			byParty := map[string][]string{}
			for id, party := range res.parties {
				if !known[id] || !validPartyID(party) {
					continue
				}
				byParty[party] = append(byParty[party], id)
			}
			for _, list := range byParty {
				if len(list) < 2 || len(list) > 5 {
					continue
				}
				team := teamOf[list[0]]
				same := team != ""
				for _, id := range list[1:] {
					if teamOf[id] != team {
						same = false
						break
					}
				}
				if !same {
					continue
				}
				for _, id := range list[1:] {
					union(list[0], id)
					linked = true
				}
			}
		}
	}
	if !linked {
		return out, complete
	}
	groups := map[string][]string{}
	for id := range known {
		root := find(id)
		groups[root] = append(groups[root], id)
	}
	for _, members := range groups {
		if len(members) < 2 || len(members) > 5 {
			continue
		}
		sort.Strings(members)
		label := "past-" + members[0]
		for _, id := range members {
			out[id] = partyHint{id: label, size: len(members)}
		}
	}
	return out, complete
}

func (c *riotClient) playerMatchHistory(ctx context.Context, sess riotSession, puuid string) ([]pastMatchRef, bool) {
	puuid = strings.ToLower(puuid)
	now := time.Now()
	c.mu.Lock()
	if entry, ok := c.pastParty.hist[puuid]; ok {
		ttl := 10 * time.Minute
		if !entry.ok {
			ttl = 30 * time.Second
		}
		if now.Sub(entry.at) < ttl {
			rows, good := entry.rows, entry.ok
			c.mu.Unlock()
			return rows, good
		}
	}
	c.mu.Unlock()
	url := "https://pd." + sess.shard + ".a.pvp.net/match-history/v1/history/" + puuid + "?startIndex=0&endIndex=20"
	status, payload, err := c.remoteCall(ctx, sess, "GET", url, nil)
	if err != nil || status >= 400 || len(payload) == 0 {
		return nil, false
	}
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return nil, false
	}
	rows := []pastMatchRef{}
	for _, item := range asArr(pick(body, "History", "history")) {
		row := asMap(item)
		id := strings.ToLower(str(pick(row, "MatchID", "matchId")))
		if id == "" {
			continue
		}
		rows = append(rows, pastMatchRef{ID: id, Start: int64(num(pick(row, "GameStartTime", "gameStartTime")))})
		if len(rows) >= 20 {
			break
		}
	}
	c.mu.Lock()
	if c.pastParty.hist == nil || len(c.pastParty.hist) > 400 {
		c.pastParty.hist = map[string]pastHistEntry{}
	}
	c.pastParty.hist[puuid] = pastHistEntry{rows: rows, at: time.Now(), ok: true}
	c.mu.Unlock()
	return rows, true
}

func (c *riotClient) matchPartyIDs(ctx context.Context, sess riotSession, matchID string) (map[string]string, bool) {
	matchID = strings.ToLower(strings.TrimSpace(matchID))
	if matchID == "" {
		return map[string]string{}, true
	}
	now := time.Now()
	c.mu.Lock()
	if entry, ok := c.pastParty.detail[matchID]; ok {
		ttl := time.Hour
		if !entry.ok {
			ttl = 45 * time.Second
		}
		if now.Sub(entry.at) < ttl {
			parties, good := entry.parties, entry.ok
			c.mu.Unlock()
			return parties, good
		}
	}
	c.mu.Unlock()
	url := "https://pd." + sess.shard + ".a.pvp.net/match-details/v1/matches/" + matchID
	status, payload, err := c.remoteCall(ctx, sess, "GET", url, nil)
	ok := err == nil && status < 400 && len(payload) > 0
	parties := map[string]string{}
	if ok {
		var detail map[string]any
		if json.Unmarshal(payload, &detail) == nil {
			parties = partyIDsFromDetail(detail)
		} else {
			ok = false
		}
	}
	c.mu.Lock()
	if c.pastParty.detail == nil || len(c.pastParty.detail) > 200 {
		c.pastParty.detail = map[string]pastDetailEntry{}
	}
	c.pastParty.detail[matchID] = pastDetailEntry{parties: parties, at: time.Now(), ok: ok}
	c.mu.Unlock()
	return parties, ok
}

func partyIDsFromDetail(detail map[string]any) map[string]string {
	out := map[string]string{}
	for _, item := range asArr(pick(detail, "players", "Players")) {
		row := asMap(item)
		id := strings.ToLower(str(pick(row, "subject", "Subject", "puuid", "PUUID")))
		if !looksUUID(id) {
			continue
		}
		party := strings.ToLower(str(pick(row, "partyId", "PartyId", "partyID", "PartyID")))
		if validPartyID(party) {
			out[id] = party
		}
	}
	return out
}
