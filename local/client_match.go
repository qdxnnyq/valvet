package main

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

func liveScores(self map[string]any) (ally, enemy int) {
	ally, enemy, _ = presenceScores(self)
	return ally, enemy
}

func (c *riotClient) selfPresence(ctx context.Context, port, auth, puuid string) map[string]any {
	if puuid == "" {
		return nil
	}
	body, err := c.localJSON(ctx, "GET", "https://127.0.0.1:"+port+"/chat/v4/presences", auth, nil)
	if err != nil {
		return nil
	}
	// A client can list more than one presence row for the same account; merge
	// their blobs so a row without session data cannot hide the real one.
	var merged map[string]any
	for _, item := range asArr(pick(body, "presences")) {
		row := asMap(item)
		if row == nil || !strings.EqualFold(str(pick(row, "puuid", "Puuid", "PUUID", "subject", "Subject")), puuid) {
			continue
		}
		blob := presenceBlob(row)
		if blob == nil {
			continue
		}
		if merged == nil {
			merged = map[string]any{}
		}
		for field, value := range blob {
			if presenceValueEmpty(merged[field]) && !presenceValueEmpty(value) {
				merged[field] = value
			}
		}
	}
	return merged
}

func (c *riotClient) matchDoc(ctx context.Context, port, auth string, sess riotSession, kind string) map[string]any {
	if m := c.localMatch(ctx, port, auth, kind, sess.puuid); m != nil {
		return m
	}
	return c.glzMatch(ctx, sess, kind)
}

func (c *riotClient) localMatch(ctx context.Context, port, auth, kind, puuid string) map[string]any {
	if port == "" || puuid == "" {
		return nil
	}
	body, err := c.localJSON(ctx, "GET", "https://127.0.0.1:"+port+"/"+kind+"/v1/players/"+puuid, auth, nil)
	if err != nil {
		return nil
	}
	id := str(pick(body, "MatchID", "matchID", "MatchId"))
	if id == "" {
		return nil
	}
	match, err := c.localJSON(ctx, "GET", "https://127.0.0.1:"+port+"/"+kind+"/v1/matches/"+id, auth, nil)
	if err != nil || len(match) == 0 {
		return nil
	}
	return match
}

func (c *riotClient) glzMatch(ctx context.Context, sess riotSession, kind string) map[string]any {
	base := "https://glz-" + sess.region + "-1." + sess.shard + ".a.pvp.net/" + kind + "/v1"
	status, payload, err := c.remoteCall(ctx, sess, "GET", base+"/players/"+sess.puuid, nil)
	if err != nil || status == http.StatusNotFound || status >= 400 {
		return nil
	}
	var player map[string]any
	if json.Unmarshal(payload, &player) != nil {
		return nil
	}
	id := str(pick(player, "MatchID", "matchID"))
	if id == "" {
		return nil
	}
	status, payload, err = c.remoteCall(ctx, sess, "GET", base+"/matches/"+id, nil)
	if err != nil || status >= 400 {
		return nil
	}
	var match map[string]any
	if json.Unmarshal(payload, &match) != nil {
		return nil
	}
	return match
}

func (c *riotClient) stampLivePresence(ctx context.Context, port, auth string, players []player) map[string]partyHint {
	hints := map[string]partyHint{}
	c.mu.Lock()
	icons := c.rankIcons
	c.mu.Unlock()
	byID := map[string]int{}
	for i := range players {
		if id := strings.ToLower(players[i].PUUID); id != "" {
			byID[id] = i
		}
	}
	grouped := map[string][]map[string]any{}
	presences, _ := c.gatherPresences(ctx, port, auth)
	for _, p := range presences {
		id := strings.ToLower(str(pick(p, "puuid", "Puuid", "PUUID", "subject", "Subject")))
		if !looksUUID(id) {
			continue
		}
		grouped[id] = append(grouped[id], p)
	}
	for id, list := range grouped {
		idx, ok := byID[id]
		if !ok {
			continue
		}
		for _, row := range list {
			priv := presenceBlob(row)
			if priv == nil {
				continue
			}
			if players[idx].Level == 0 {
				if level := num(presencePick(priv, "accountLevel", "AccountLevel")); level > 0 {
					players[idx].Level = level
				}
			}
			if tier := num(presencePick(priv, "competitiveTier", "CompetitiveTier")); tier >= 3 && players[idx].Tier < 3 {
				applyPresenceTier(&players[idx], tier, icons)
				c.rememberRank(id, tier, 0, 0)
			}
			party, size := findParty(priv)
			if party != "" {
				hints[id] = partyHint{id: strings.ToLower(party), size: size}
			}
		}
	}
	return hints
}

func (c *riotClient) flushRanks() {
	c.mu.Lock()
	if time.Since(c.rankSaved) < 30*time.Second {
		c.mu.Unlock()
		return
	}
	c.rankSaved = time.Now()
	c.mu.Unlock()
	c.saveRanks()
}

func (c *riotClient) foldChat(ctx context.Context, port, auth, self, ourColor string, match map[string]any, players []player) []player {
	parts := c.chatParts(ctx, port, auth)
	tiers := map[string]int{}
	if body, err := c.localJSON(ctx, "GET", "https://127.0.0.1:"+port+"/chat/v4/presences", auth, nil); err == nil {
		for _, item := range asArr(pick(body, "presences")) {
			row := asMap(item)
			id := str(pick(row, "puuid"))
			name := str(pick(row, "game_name", "gameName"))
			tag := str(pick(row, "game_tag", "gameTag"))
			if looksUUID(id) && !blankName(name) {
				parts = append(parts, chatPart{id: id, name: name, tag: tag})
			}
			if priv := decodePrivate(str(pick(row, "private"))); priv != nil && looksUUID(id) {
				if tier := num(presencePick(priv, "competitiveTier", "CompetitiveTier")); tier >= 3 {
					tiers[strings.ToLower(id)] = tier
				}
			}
		}
	}
	stamp := func(list []player) []player { return c.stampPresence(list, tiers) }
	if len(parts) == 0 {
		return stamp(players)
	}
	names := chatNames(parts)
	applyNames(players, names)
	c.rememberNames(names)
	return stamp(addChatPlayers(players, parts, self, ourColor, match))
}

type chatPart struct{ id, cid, name, tag string }

func chatNames(parts []chatPart) map[string][2]string {
	names := map[string][2]string{}
	for _, part := range parts {
		if !blankName(part.name) {
			names[strings.ToLower(part.id)] = [2]string{part.name, part.tag}
		}
	}
	return names
}

// addChatPlayers is the pure half of foldChat: it knows which team each chat
// participant belongs to and fills the roster up to ten when the match document
// is missing someone the local chat service knows about.
func addChatPlayers(players []player, parts []chatPart, self, ourColor string, match map[string]any) []player {
	teamMUC := strings.ToLower(str(pick(match, "TeamMUCName", "teamMUCName", "MUCName", "mucName")))
	allMUC := strings.ToLower(str(pick(match, "AllMUCName", "allMUCName")))
	if teamMUC == "" && allMUC == "" {
		return players
	}
	ally := ourColor
	for _, p := range players {
		if self != "" && strings.EqualFold(p.PUUID, self) && p.Team != "" {
			ally = p.Team
		}
	}
	enemy := "Red"
	if strings.EqualFold(ally, "Red") {
		enemy = "Blue"
	}
	have := map[string]bool{}
	for _, p := range players {
		have[strings.ToLower(p.PUUID)] = true
	}
	var extra []player
	for _, part := range parts {
		id := strings.ToLower(part.id)
		cid := strings.ToLower(part.cid)
		if id == "" || have[id] || blankName(part.name) || cid == "" {
			continue
		}
		team := ""
		switch cid {
		case allMUC:
			if allMUC == "" || allMUC == teamMUC {
				continue
			}
			team = enemy
		case teamMUC:
			team = ally
		default:
			continue
		}
		if team == "" {
			continue
		}
		extra = append(extra, player{PUUID: part.id, Name: part.name, Tag: part.tag, Team: team, Agent: "Picking"})
		have[id] = true
		if len(players)+len(extra) >= 10 {
			break
		}
	}
	return mergePlayers(players, extra)
}

func parseChatParticipants(body map[string]any) []chatPart {
	rows := asArr(pick(body, "participants", "Participants"))
	out := []chatPart{}
	for _, item := range rows {
		row := asMap(item)
		id := str(pick(row, "puuid", "pid"))
		if !looksUUID(id) {
			continue
		}
		name := str(pick(row, "game_name", "gameName", "name"))
		tag := str(pick(row, "game_tag", "gameTag"))
		if tag == "" && strings.Contains(name, "#") {
			name, tag = splitDisplay(name)
		}
		out = append(out, chatPart{id: id, cid: str(pick(row, "cid")), name: name, tag: tag})
	}
	return out
}

func (c *riotClient) chatParts(ctx context.Context, port, auth string) []chatPart {
	for _, path := range []string{"/chat/v5/participants", "/chat/v4/participants", "/chat/v6/participants"} {
		body, err := c.localJSON(ctx, "GET", "https://127.0.0.1:"+port+path, auth, nil)
		if err != nil {
			continue
		}
		if out := parseChatParticipants(body); len(out) > 0 {
			return out
		}
	}
	return nil
}

func (c *riotClient) kickHistory(sess riotSession) {
	if sess.shard == "" || sess.puuid == "" {
		return
	}
	c.mu.Lock()
	if c.histBusy || (!c.histAt.IsZero() && time.Since(c.histAt) < 3*time.Minute) {
		c.mu.Unlock()
		return
	}
	agents := c.agents
	c.histBusy = true
	c.mu.Unlock()
	go func() {
		defer func() {
			c.mu.Lock()
			c.histBusy = false
			c.mu.Unlock()
		}()
		ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
		defer cancel()
		rows := c.fetchMatches(ctx, sess, agents, c.matchIDs(ctx, sess, 20))
		c.mu.Lock()
		merged := mergeMatches(c.recent, rows)
		if len(merged) > 0 {
			c.recent = merged
			c.histAt = time.Now()
		} else {
			c.histAt = time.Now().Add(-12 * time.Second)
		}
		c.mu.Unlock()
		if len(merged) > 0 {
			saveMatchArchive(merged)
		}
		if len(rows) > 0 {
			storeRecords(gamesFrom(rows))
		}
		growCtx, growCancel := context.WithTimeout(context.Background(), 50*time.Second)
		c.growArchive(growCtx, sess, agents)
		c.growRecords(growCtx, sess, agents)
		growCancel()
	}()
}

func (c *riotClient) history(ctx context.Context, sess riotSession, agents map[string]agentInfo, queue string, limit int) []recentMatch {
	end := limit + 2
	if end < 8 {
		end = 8
	}
	if end > 20 {
		end = 20
	}
	url := "https://pd." + sess.shard + ".a.pvp.net/match-history/v1/history/" + sess.puuid + "?startIndex=0&endIndex=" + strconv.Itoa(end)
	if queue != "" {
		url += "&queue=" + queue
	}
	status, payload, err := c.remoteCall(ctx, sess, "GET", url, nil)
	if err != nil || status >= 400 {
		return nil
	}
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return nil
	}
	type job struct{ id string }
	jobs := []job{}
	for _, item := range asArr(pick(body, "History", "history")) {
		id := str(pick(asMap(item), "MatchID", "matchId"))
		if id != "" {
			jobs = append(jobs, job{id})
		}
	}
	if len(jobs) > limit {
		jobs = jobs[:limit]
	}
	out := make([]*recentMatch, len(jobs))
	var wg sync.WaitGroup
	sem := make(chan struct{}, 4)
	for i, job := range jobs {
		wg.Add(1)
		go func(i int, id string) {
			defer wg.Done()
			defer func() { _ = recover() }()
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
		}(i, job.id)
	}
	wg.Wait()
	rows := []recentMatch{}
	for _, row := range out {
		if row == nil {
			continue
		}
		rows = append(rows, *row)
	}
	c.fillRosterNames(ctx, sess, matchPlayers(rows))
	for i := range rows {
		relabelEdges(&rows[i])
	}
	return rows
}
