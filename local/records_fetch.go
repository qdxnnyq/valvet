package main

import (
	"context"
	"encoding/json"
	"strconv"
	"strings"
	"sync"
	"time"
)

func (c *riotClient) withRecords(out snapshot) snapshot {
	live := out.Phase == "In game" || out.Phase == "Loading lobby" || out.Phase == "Agent select"
	c.mu.Lock()
	if live && c.recordsReady && time.Since(c.recordsAt) < 45*time.Second {
		out.Records = c.recordsView
		out.Pings = append([]string(nil), c.recordsPings...)
		if c.recordsAct != nil {
			got := *c.recordsAct
			out.LastAct = &got
		}
		c.mu.Unlock()
		return out
	}
	c.mu.Unlock()
	friends := diskFriendIDs()
	for _, id := range out.FriendIDs {
		if id != "" {
			friends[strings.ToLower(id)] = true
		}
	}
	for _, person := range out.Friends {
		if person.PUUID != "" {
			friends[strings.ToLower(person.PUUID)] = true
		}
	}
	out.Records = buildRecordView(loadRecords(), friends)
	out.Pings = recentPings()
	if brief, ok := loadLastAct(); ok {
		got := brief
		out.LastAct = &got
	}
	c.mu.Lock()
	c.recordsView = out.Records
	c.recordsPings = append([]string(nil), out.Pings...)
	c.recordsAct = nil
	if out.LastAct != nil {
		got := *out.LastAct
		c.recordsAct = &got
	}
	c.recordsAt = time.Now()
	c.recordsReady = true
	c.mu.Unlock()
	return out
}

func (c *riotClient) matchIDs(ctx context.Context, sess riotSession, limit int) []string {
	return c.matchIDsFor(ctx, sess, sess.puuid, limit)
}

func (c *riotClient) matchIDsFor(ctx context.Context, sess riotSession, puuid string, limit int) []string {
	if sess.shard == "" || puuid == "" || limit < 1 {
		return nil
	}
	if limit > 120 {
		limit = 120
	}
	ids := []string{}
	for start := 0; start < limit; start += 20 {
		end := start + 20
		if end > limit {
			end = limit
		}
		page := c.historyPage(ctx, sess, puuid, start, end)
		if len(page) == 0 {
			break
		}
		ids = append(ids, page...)
		if len(ids) >= limit || len(page) < end-start {
			break
		}
	}
	if len(ids) > limit {
		ids = ids[:limit]
	}
	return ids
}

func (c *riotClient) historyPage(ctx context.Context, sess riotSession, puuid string, start, end int) []string {
	hits := c.historyHits(ctx, sess, puuid, start, end)
	out := make([]string, 0, len(hits))
	for _, hit := range hits {
		if hit.ID != "" {
			out = append(out, hit.ID)
		}
	}
	return out
}

func (c *riotClient) fetchMatches(ctx context.Context, sess riotSession, agents map[string]agentInfo, ids []string) []recentMatch {
	if len(ids) == 0 || sess.shard == "" {
		return nil
	}
	out := make([]*recentMatch, len(ids))
	var wg sync.WaitGroup
	sem := make(chan struct{}, 4)
	for i, id := range ids {
		wg.Add(1)
		go func(i int, id string) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()
			status, payload, err := c.remoteCall(ctx, sess, "GET", "https://pd."+sess.shard+".a.pvp.net/match-details/v1/matches/"+id, nil)
			if err != nil || status >= 400 {
				return
			}
			var detail map[string]any
			if json.Unmarshal(payload, &detail) != nil {
				return
			}
			out[i] = finalizeRecent(detail, sess.puuid, agents)
		}(i, id)
	}
	wg.Wait()
	rows := []recentMatch{}
	for _, row := range out {
		if row != nil {
			rows = append(rows, *row)
		}
	}
	if len(rows) > 0 {
		c.fillRosterNames(ctx, sess, matchPlayers(rows))
		for i := range rows {
			relabelEdges(&rows[i])
		}
	}
	return rows
}

func (c *riotClient) replayMatch(ctx context.Context, id string) *recentMatch {
	id = strings.ToLower(strings.TrimSpace(id))
	if !looksUUID(id) {
		return nil
	}
	if pack, ok := loadRoundPack(id); ok && !pack.stale() && pack.Full && edgesHaveLines(pack.Edges) {
		return pack.asMatch()
	}
	c.mu.Lock()
	sess := c.session
	agents := map[string]agentInfo{}
	for key, info := range c.agents {
		agents[key] = info
	}
	c.mu.Unlock()
	if sess.shard == "" || sess.puuid == "" {
		if pack, ok := loadRoundPack(id); ok {
			return pack.usableMatch()
		}
		return nil
	}
	rows := c.fetchMatches(ctx, sess, agents, []string{id})
	if len(rows) == 0 {
		if pack, ok := loadRoundPack(id); ok {
			return pack.usableMatch()
		}
		return nil
	}
	saveRoundPack(rows[0])
	return &rows[0]
}

func (c *riotClient) growRecords(ctx context.Context, sess riotSession, agents map[string]agentInfo) {
	have := map[string]bool{}
	thin := map[string]bool{}
	for _, row := range loadRecords() {
		id := strings.ToLower(strings.TrimSpace(row.ID))
		if id == "" {
			continue
		}
		have[id] = true
		if row.GunHS == "" {
			thin[id] = true
		}
	}
	need := []string{}
	for _, id := range c.matchIDs(ctx, sess, 80) {
		key := strings.ToLower(id)
		if have[key] && !thin[key] {
			continue
		}
		need = append(need, id)
		if len(need) >= 8 {
			break
		}
	}
	if len(need) == 0 {
		return
	}
	rows := c.fetchMatches(ctx, sess, agents, need)
	if len(rows) == 0 {
		return
	}
	storeRecords(gamesFrom(rows))
}

func (c *riotClient) kickWatch(sess riotSession) {
	if sess.shard == "" || sess.puuid == "" {
		return
	}
	book := loadSocial()
	if len(book.Watch) == 0 {
		return
	}
	c.mu.Lock()
	if c.watchBusy || (!c.watchAt.IsZero() && time.Since(c.watchAt) < 8*time.Minute) {
		c.mu.Unlock()
		return
	}
	c.watchBusy = true
	idx := c.watchCursor % len(book.Watch)
	c.watchCursor++
	c.mu.Unlock()
	target := book.Watch[idx]
	go func() {
		defer func() {
			c.mu.Lock()
			c.watchBusy = false
			c.watchAt = time.Now()
			c.mu.Unlock()
		}()
		ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
		defer cancel()
		puuid := target.PUUID
		if puuid == "" {
			if _, _, id := c.knownPlayer(target.Name, target.Tag); id != "" {
				puuid = id
				rememberWatchPUUID(target.Name, target.Tag, id)
			}
		}
		if puuid == "" {
			return
		}
		id := c.latestMatchID(ctx, sess, puuid)
		if id == "" || sawMatch(puuid, id) {
			return
		}
		label := strings.TrimSpace(target.Name + "#" + target.Tag)
		mapName := ""
		var finished int64
		if rows := c.fetchMatches(ctx, sess, c.agents, []string{id}); len(rows) > 0 {
			mapName = rows[0].Map
			finished = rows[0].Started
			if rows[0].Length > 0 && finished > 0 {
				finished += int64(lengthMillis(rows[0].Length))
			}
		}
		if finished == 0 {
			for _, hit := range c.historyHits(ctx, sess, puuid, 0, 1) {
				if strings.EqualFold(hit.ID, id) {
					finished = hit.Start
					if finished > 0 && finished < 1_000_000_000_000 {
						finished *= 1000
					}
				}
			}
		}
		if finished == 0 {
			finished = time.Now().UnixMilli()
		}
		notePing(id, label, mapName, finished)
	}()
}

func (c *riotClient) latestMatchID(ctx context.Context, sess riotSession, puuid string) string {
	ids := c.historyPage(ctx, sess, puuid, 0, 1)
	if len(ids) == 0 {
		return ""
	}
	return ids[0]
}

func (c *riotClient) historyHits(ctx context.Context, sess riotSession, puuid string, start, end int) []histHit {
	if sess.shard == "" || puuid == "" || end <= start {
		return nil
	}
	rawURL := "https://pd." + sess.shard + ".a.pvp.net/match-history/v1/history/" + puuid + "?startIndex=" + strconv.Itoa(start) + "&endIndex=" + strconv.Itoa(end)
	status, payload, err := c.remoteCall(ctx, sess, "GET", rawURL, nil)
	if err != nil || status >= 400 {
		return nil
	}
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return nil
	}
	hits := []histHit{}
	for _, item := range asArr(pick(body, "History", "history")) {
		row := asMap(item)
		id := str(pick(row, "MatchID", "matchId"))
		if id == "" {
			continue
		}
		hits = append(hits, histHit{ID: id, Start: int64(num(pick(row, "GameStartTime", "gameStartTime")))})
	}
	return hits
}

func (c *riotClient) growArchive(ctx context.Context, sess riotSession, agents map[string]agentInfo) {
	if sess.shard == "" || sess.puuid == "" {
		return
	}
	start, _ := c.ensureAct(ctx)
	floor := start.UnixMilli()
	c.mu.Lock()
	if c.archiveDone && c.archiveFloor == floor {
		c.mu.Unlock()
		return
	}
	if c.archiveFloor != floor {
		c.archiveDone = false
		c.archiveAt = 0
		c.archiveFloor = floor
	}
	have := map[string]bool{}
	for _, row := range c.recent {
		if row.ID != "" {
			have[strings.ToLower(row.ID)] = true
		}
	}
	cursor := c.archiveAt
	c.mu.Unlock()
	need := []string{}
	done := false
	for page := 0; page < 1 && len(need) < 4; page++ {
		if floor == 0 && cursor >= 120 {
			done = true
			break
		}
		hits := c.historyHits(ctx, sess, sess.puuid, cursor, cursor+20)
		if len(hits) == 0 {
			done = true
			break
		}
		pageOld := false
		for _, hit := range hits {
			if floor > 0 && hit.Start > 0 && hit.Start < floor {
				pageOld = true
				continue
			}
			key := strings.ToLower(hit.ID)
			if have[key] {
				continue
			}
			have[key] = true
			need = append(need, hit.ID)
		}
		cursor += len(hits)
		if pageOld || len(hits) < 20 {
			done = true
			break
		}
	}
	if len(need) > 12 {
		need = need[:12]
	}
	var rows []recentMatch
	if len(need) > 0 {
		rows = c.fetchMatches(ctx, sess, agents, need)
	}
	c.mu.Lock()
	c.archiveAt = cursor
	if done && len(need) == 0 {
		c.archiveDone = true
		c.archiveFloor = floor
	}
	if len(rows) > 0 {
		c.recent = mergeMatches(c.recent, rows)
	} else if floor > 0 {
		c.recent = mergeMatches(c.recent, nil)
	}
	merged := append([]recentMatch(nil), c.recent...)
	c.mu.Unlock()
	if len(merged) > 0 {
		saveMatchArchive(merged)
	}
	if len(rows) > 0 {
		storeRecords(gamesFrom(rows))
	}
}
