package main

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"
)

func (c *riotClient) friendSet(ctx context.Context, port, auth string) (map[string]bool, bool) {
	for _, path := range []string{"/chat/v4/friends", "/chat/v5/friends", "/chat/v6/friends"} {
		body, err := c.localJSON(ctx, "GET", "https://127.0.0.1:"+port+path, auth, nil)
		if err != nil || pick(body, "friends", "Friends") == nil {
			continue
		}
		ids := map[string]bool{}
		notes := map[string]friendNote{}
		for _, item := range asArr(pick(body, "friends", "Friends")) {
			row := asMap(item)
			id := str(pick(row, "puuid"))
			if !looksUUID(id) {
				pid := str(pick(row, "pid"))
				if i := strings.Index(pid, "@"); i > 0 {
					id = pid[:i]
				}
			}
			id = strings.ToLower(id)
			if !looksUUID(id) {
				continue
			}
			ids[id] = true
			notes[id] = friendNote{
				PUUID: id,
				Name:  str(pick(row, "game_name", "gameName", "name")),
				Tag:   str(pick(row, "game_tag", "gameTag", "tagLine")),
			}
		}
		c.observeFriends(notes)
		c.mu.Lock()
		c.friendNames = notes
		c.mu.Unlock()
		return ids, true
	}
	return nil, false
}

func (c *riotClient) gatherPresences(ctx context.Context, port, auth string) ([]map[string]any, bool) {
	paths := []string{"/chat/v4/presences", "/chat/v5/presences", "/chat/v6/presences"}
	var mu sync.Mutex
	var out []map[string]any
	success := false
	var wg sync.WaitGroup
	for _, path := range paths {
		wg.Add(1)
		go func(path string) {
			defer wg.Done()
			call, cancel := context.WithTimeout(ctx, 2500*time.Millisecond)
			defer cancel()
			body, err := c.localJSON(call, "GET", "https://127.0.0.1:"+port+path, auth, nil)
			if err != nil {
				return
			}
			rows := pick(body, "presences", "Presences")
			if rows == nil {
				return
			}
			mu.Lock()
			success = true
			for _, item := range asArr(rows) {
				if p := asMap(item); p != nil {
					out = append(out, flattenPresence(p)...)
				}
			}
			mu.Unlock()
		}(path)
	}
	wg.Wait()
	return out, success
}

func (c *riotClient) lobby(ctx context.Context, port, auth string, sess riotSession) ([]friend, []friend, map[string]string, bool) {
	grouped := map[string][]map[string]any{}
	presences, presenceFresh := c.gatherPresences(ctx, port, auth)
	for _, p := range presences {
		id := strings.ToLower(str(pick(p, "puuid", "Puuid", "PUUID", "subject", "Subject")))
		if !looksUUID(id) {
			continue
		}
		grouped[id] = append(grouped[id], p)
	}
	livePartyIDs := livePresencePartyIDs(grouped)
	allowed, friendsFresh := c.friendSet(ctx, port, auth)
	if !friendsFresh {
		allowed = map[string]bool{}
		for id := range grouped {
			allowed[id] = true
		}
	}
	if sess.puuid != "" {
		allowed[strings.ToLower(sess.puuid)] = true
	}
	rows := []lobbyPresence{}
	selfParty := ""
	seen := map[string]bool{}
	for id := range allowed {
		if seen[id] {
			continue
		}
		seen[id] = true
		list := grouped[id]
		if len(list) == 0 {
			continue
		}
		bucket, label, p := classifyLobbyPresence(list)
		if p == nil {
			continue
		}
		person, party := friendFromPresence(p, sess.puuid, c.rankIcons)
		if liveParty := partyKeyFromPresences(p, list); liveParty != "" {
			party = liveParty
		}
		switch bucket {
		case "offline":
			person.Product = "riot"
			person.State = "Offline"
			person.Mode = ""
			person.Map = ""
			person.Score = ""
			person.Card = ""
			person.PartySize = 0
			party = ""
		case "league":
			person.Product = "league"
			person.State = label
			person.Mode = ""
			person.Map = ""
			person.Score = ""
			person.Card = ""
			detail := presenceDetail(p)
			size, max := leagueParty(detail)
			person.PartySize = size
			person.MaxParty = max
			party = ""
			prod := strings.ToLower(str(pick(p, "product", "productName", "Product")))
			if label == "In game" || label == "In queue" || label == "In lobby" {
				mode := leagueMode(detail, prod)
				if _, packedQueue := packedInGame(detail); packedQueue != "" {
					if qm := prettyLeague(packedQueue); qm != "" {
						mode = qm
					}
				}
				if mode != "" {
					person.Mode = mode
				}
			}
			person.Idle = label == "AFK"
		case "riot":
			person.Product = "riot"
			person.Card = ""
			person.Map = ""
			person.Score = ""
			person.Mode = ""
			person.PartySize = 0
			party = ""
			if person.Idle && label == "In Riot" {
				label = "AFK"
			}
			person.State = label
			person.Mobile = label == "Mobile"
		default:
			person.Product = "valorant"
		}
		if person.You {
			selfParty = party
			if person.Name == "" {
				person.Name = sess.name
				person.Tag = sess.tag
			}
		}
		if person.Name == "" && person.PUUID == "" {
			continue
		}
		rows = append(rows, lobbyPresence{friend: person, party: party})
	}
	c.mu.Lock()
	namedFriends := c.friendNames
	c.mu.Unlock()
	have := map[string]bool{}
	for _, person := range rows {
		have[strings.ToLower(person.PUUID)] = true
	}
	for id, note := range namedFriends {
		if have[id] || strings.EqualFold(id, sess.puuid) || strings.TrimSpace(note.Name) == "" {
			continue
		}
		rows = append(rows, lobbyPresence{friend: friend{
			Name:    note.Name,
			Tag:     note.Tag,
			PUUID:   id,
			State:   "Offline",
			Product: "riot",
		}})
	}
	if selfParty == "" {
		selfParty = c.currentPartyID(ctx, sess)
	}
	if selfParty != "" {
		if extra := c.partyRoster(ctx, sess, selfParty); len(extra) > 0 {
			addCurrentPartyIDs(livePartyIDs, extra, selfParty)
			party, online := mergePartyRoster(extra, rows, selfParty)
			sortFriends(party)
			sortFriends(online)
			c.applyCardArt(party)
			c.applyCardArt(online)
			return party, online, livePartyIDs, presenceFresh
		}
	}
	party := []friend{}
	online := []friend{}
	for _, person := range rows {
		if person.You || (selfParty != "" && person.party == selfParty) {
			party = append(party, person.friend)
			continue
		}
		online = append(online, person.friend)
	}
	sortFriends(party)
	sortFriends(online)
	c.applyCardArt(party)
	c.applyCardArt(online)
	return party, online, livePartyIDs, presenceFresh
}

func sortFriends(people []friend) {
	rank := func(state string) int {
		switch state {
		case "In game":
			return 0
		case "Agent select":
			return 1
		case "In queue":
			return 2
		case "In lobby":
			return 3
		case "Away":
			return 5
		default:
			return 4
		}
	}
	better := func(a, b friend) bool {
		if a.You != b.You {
			return a.You
		}
		if rank(a.State) != rank(b.State) {
			return rank(a.State) < rank(b.State)
		}
		return a.Name < b.Name
	}
	for i := 1; i < len(people); i++ {
		for j := i; j > 0 && better(people[j], people[j-1]); j-- {
			people[j], people[j-1] = people[j-1], people[j]
		}
	}
}

func (c *riotClient) applyCardArt(people []friend) {
	for i := range people {
		people[i].Card = cardArt(people[i].Card)
	}
}

func (c *riotClient) partyRoster(ctx context.Context, sess riotSession, partyID string) []friend {
	if sess.region == "" || sess.shard == "" || partyID == "" {
		return nil
	}
	status, payload, err := c.remoteCall(ctx, sess, "GET", "https://glz-"+sess.region+"-1."+sess.shard+".a.pvp.net/parties/v1/parties/"+partyID, nil)
	if err != nil || status >= 400 {
		return nil
	}
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return nil
	}
	members := asArr(pick(body, "Members", "members"))
	out := make([]friend, 0, len(members))
	missing := []string{}
	for _, item := range members {
		m := asMap(item)
		id := str(pick(m, "Subject", "subject"))
		name := str(pick(m, "GameName", "gameName"))
		tag := str(pick(m, "TagLine", "tagLine"))
		if name == "" {
			missing = append(missing, id)
		}
		idty := asMap(pick(m, "PlayerIdentity", "playerIdentity"))
		tier := num(pick(m, "CompetitiveTier", "competitiveTier"))
		person := friend{
			Name:  name,
			Tag:   tag,
			PUUID: id,
			State: "In lobby",
			You:   sess.puuid != "" && strings.EqualFold(id, sess.puuid),
			Owner: func() bool { b, _ := pick(m, "IsOwner", "isOwner").(bool); return b }(),
			Level: num(pick(idty, "AccountLevel", "accountLevel")),
			Card:  cardArt(str(pick(idty, "PlayerCardID", "playerCardId"))),
		}
		if tier > 0 {
			person.Rank = rankName(tier)
			person.RankIcon = c.rankIcons[tier]
		}
		out = append(out, person)
	}
	size := num(pick(body, "PartySize", "partySize"))
	if size == 0 {
		size = len(out)
	}
	max := num(pick(body, "MaxPartySize", "maxPartySize"))
	if max == 0 {
		max = 5
	}
	for i := range out {
		out[i].PartySize = size
		out[i].MaxParty = max
	}
	if book := c.names(ctx, sess, missing); book != nil {
		for i := range out {
			if pair, ok := book[strings.ToLower(out[i].PUUID)]; ok && out[i].Name == "" {
				out[i].Name, out[i].Tag = pair[0], pair[1]
			}
		}
	}
	for i := range out {
		if out[i].Name == "" {
			out[i].Name = "Player"
		}
	}
	return out
}

func (c *riotClient) currentPartyID(ctx context.Context, sess riotSession) string {
	if sess.region == "" || sess.shard == "" || !looksUUID(sess.puuid) {
		return ""
	}
	puuid := strings.ToLower(sess.puuid)
	c.mu.Lock()
	if c.partyCache.puuid == puuid && time.Since(c.partyCache.at) < 15*time.Second {
		id := c.partyCache.id
		c.mu.Unlock()
		return id
	}
	c.partyCache.at = time.Now()
	c.partyCache.puuid = puuid
	c.partyCache.id = ""
	c.mu.Unlock()

	id := c.fetchCurrentPartyID(ctx, sess, puuid)
	c.mu.Lock()
	if c.partyCache.puuid == puuid {
		c.partyCache.id = id
	}
	c.mu.Unlock()
	return id
}

func (c *riotClient) fetchCurrentPartyID(ctx context.Context, sess riotSession, puuid string) string {
	id, _ := c.lookupCurrentPartyID(ctx, sess, puuid)
	return id
}

// lookupCurrentPartyID asks the GLZ parties service for one player's current
// party. The second result reports whether Riot gave a definitive answer
// (including "no party" or a 4xx refusal); transient errors, rate limits and
// incomplete sessions return false so the caller retries on the next poll
// instead of caching the failure for the rest of the match.
func (c *riotClient) lookupCurrentPartyID(ctx context.Context, sess riotSession, puuid string) (string, bool) {
	if sess.region == "" || sess.shard == "" || sess.access == "" || sess.entitlement == "" || !looksUUID(puuid) {
		return "", false
	}
	// Without a client version Riot rejects the call; treat its answer as
	// transient so the lookup retries once the version is resolved.
	known := sess.version != ""
	puuid = strings.ToLower(puuid)
	url := "https://glz-" + sess.region + "-1." + sess.shard + ".a.pvp.net/parties/v1/players/" + puuid
	status, payload, err := c.remoteCall(ctx, sess, "GET", url, nil)
	if err != nil {
		return "", false
	}
	if status == http.StatusTooManyRequests || status >= http.StatusInternalServerError {
		return "", false
	}
	if status >= http.StatusBadRequest {
		return "", known
	}
	var body map[string]any
	if err := json.Unmarshal(payload, &body); err != nil {
		return "", false
	}
	if id := partyKey(body); validPartyID(id) {
		return strings.ToLower(id), true
	}
	if id, _ := findParty(body); validPartyID(id) {
		return strings.ToLower(id), true
	}
	return "", known
}

func (c *riotClient) completeLivePartyHintsWithLocal(ctx context.Context, sess riotSession, matchID string, players []player, hints map[string]partyHint, port, auth string, presenceHints map[string]partyHint) map[string]partyHint {
	out := tagPartySource(c.completeLivePartyHints(ctx, sess, matchID, players, hints), "lookup")
	if len(out) == 0 {
		out = map[string]partyHint{}
	}
	// Restore same-match evidence first so a transient Riot miss does not erase
	// parties already proven for this exact match in a previous poll.
	fillStrong(out, c.restoreSavedParties(matchID), "saved")
	fillStrong(out, c.lockedStacks(matchID), "saved")
	fillStrong(out, c.cachedParties(players), "saved")
	fillStrong(out, c.archiveStacks(players), "archive")

	roster := map[string]bool{}
	for _, person := range players {
		id := strings.ToLower(person.PUUID)
		if looksUUID(id) {
			roster[id] = true
		}
	}
	if len(roster) == 0 {
		out = groupsOf(out)
		c.rememberParties(out)
		return out
	}

	// Local presence hints are cheap and cover friends/unknowns announced by
	// the Riot Client, including nested partyPresenceData shapes.
	if len(presenceHints) > 0 {
		fillStrong(out, presenceHints, "presence")
	}

	// Try the local Riot Client parties endpoint for anyone still missing.
	// This mirrors the old working path and often succeeds when remote GLZ
	// lookups are unavailable for non-friends.
	if port != "" && auth != "" {
		localCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
		local := map[string]partyHint{}
		for id := range roster {
			if prev := out[id]; prev.id != "" && !isWeakPartyHint(prev) {
				continue
			}
			if partyID := c.localPartyID(localCtx, port, auth, id); validPartyID(partyID) {
				local[id] = partyHint{id: strings.ToLower(partyID)}
			}
		}
		cancel()
		if len(local) > 0 {
			fillStrong(out, local, "local")
		}
	}

	// Your own stack: prefer chat party participants, then the parties
	// service roster for your current party when we can resolve it locally or
	// remotely. This is the reliable path for "who am I queued with?".
	me := ""
	for _, person := range players {
		if person.You {
			me = strings.ToLower(person.PUUID)
			break
		}
	}
	mine := ""
	if me != "" {
		if hint, ok := out[me]; ok {
			mine = hint.id
		}
		if mine == "" {
			if id := c.localPartyID(ctx, port, auth, me); validPartyID(id) {
				mine = strings.ToLower(id)
			}
		}
		if mine == "" {
			mine = strings.ToLower(c.currentPartyID(ctx, sess))
		}
	}
	members := []string{}
	if me != "" && port != "" && auth != "" {
		chatCtx, cancel := context.WithTimeout(ctx, 400*time.Millisecond)
		members = c.myPartyMembers(chatCtx, port, auth, me)
		cancel()
	}
	if mine != "" && validPartyID(mine) {
		if extra := c.fetchPartyMembers(sess, port, auth, mine); len(extra) >= 2 {
			members = extra
		}
	}
	if mine == "" && len(members) >= 2 {
		mine = "mine"
	}
	if mine != "" && len(members) >= 2 {
		for _, id := range members {
			id = strings.ToLower(id)
			if prev := out[id]; prev.id != "" && !strings.EqualFold(prev.id, mine) && isWeakPartyHint(prev) {
				delete(out, id)
			}
		}
		forceParty(out, mine, members, roster)
	}

	// Pin enemy/ally parties whose roster can be fetched. This reconstructs
	// groups even when only one member's party ID was visible.
	partyIDs := map[string]bool{}
	for _, hint := range out {
		if validPartyID(hint.id) && !strings.EqualFold(hint.id, mine) {
			partyIDs[strings.ToLower(hint.id)] = true
		}
	}
	jobs := make([]string, 0, len(partyIDs))
	for id := range partyIDs {
		jobs = append(jobs, id)
		if len(jobs) >= 6 {
			break
		}
	}
	if len(jobs) > 0 {
		type jobResult struct {
			partyID string
			members []string
		}
		results := make([]jobResult, len(jobs))
		var wg sync.WaitGroup
		for i, partyID := range jobs {
			wg.Add(1)
			go func(i int, partyID string) {
				defer wg.Done()
				results[i] = jobResult{partyID: partyID, members: c.fetchPartyMembers(sess, port, auth, partyID)}
			}(i, partyID)
		}
		wg.Wait()
		for _, job := range results {
			if len(job.members) >= 2 {
				for _, id := range job.members {
					id = strings.ToLower(id)
					if prev := out[id]; prev.id != "" && !strings.EqualFold(prev.id, job.partyID) && isWeakPartyHint(prev) {
						delete(out, id)
					}
				}
				pinMembers(out, job.partyID, job.members, roster)
			}
		}
	}

	// Players we could not resolve from presence, local state or Riot's live
	// party lookup can still be grouped the way other trackers do it: look at
	// their recent matches and see who shared a party with whom. This runs in
	// the background and is merged on the next poll.
	c.kickHistoryParties(matchID, sess, players, out)
	fillStrong(out, c.pastPartyHints(matchID), "history")

	out = groupsOf(out)
	c.rememberParties(out)
	if matchID != "" && len(out) > 0 {
		c.saveLocked(matchID, out)
	}
	return out
}

func (c *riotClient) localPartyID(ctx context.Context, port, auth, puuid string) string {
	if port == "" || auth == "" || !looksUUID(puuid) {
		return ""
	}
	client := c.local
	if client == nil {
		client = newRiotLocalClient(2, 2*time.Second)
	}
	callCtx, cancel := context.WithTimeout(ctx, 400*time.Millisecond)
	defer cancel()
	status, payload, err := c.do(callCtx, client, "GET", "https://127.0.0.1:"+port+"/parties/v1/players/"+strings.ToLower(puuid), auth, "", nil)
	if err != nil || status >= 400 || len(payload) == 0 {
		return ""
	}
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return ""
	}
	if id := partyKey(body); validPartyID(id) {
		return strings.ToLower(id)
	}
	if id, _ := findParty(body); validPartyID(id) {
		return strings.ToLower(id)
	}
	return ""
}

func (c *riotClient) fetchPartyMembers(sess riotSession, port, auth, partyID string) []string {
	partyID = strings.ToLower(partyID)
	if !validPartyID(partyID) {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	if port != "" && auth != "" {
		if body, err := c.localJSON(ctx, "GET", "https://127.0.0.1:"+port+"/parties/v1/parties/"+partyID, auth, nil); err == nil {
			if ids := partyMemberIDs(body); len(ids) >= 2 && len(ids) <= 5 {
				return ids
			}
		}
	}
	if sess.region == "" || sess.shard == "" {
		return nil
	}
	status, payload, err := c.remoteCall(ctx, sess, "GET", "https://glz-"+sess.region+"-1."+sess.shard+".a.pvp.net/parties/v1/parties/"+partyID, nil)
	if err != nil || status >= 400 || len(payload) == 0 {
		return nil
	}
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return nil
	}
	ids := partyMemberIDs(body)
	if len(ids) < 2 || len(ids) > 5 {
		return nil
	}
	return ids
}

func (c *riotClient) myPartyMembers(ctx context.Context, port, auth, me string) []string {
	me = strings.ToLower(me)
	if !looksUUID(me) || port == "" || auth == "" {
		return nil
	}
	groups := map[string][]string{}
	seen := map[string]bool{}
	for _, part := range c.chatParts(ctx, port, auth) {
		id := strings.ToLower(part.id)
		cid := strings.ToLower(part.cid)
		if !looksUUID(id) || cid == "" || seen[id+"|"+cid] {
			continue
		}
		if strings.Contains(cid, "coregame") || strings.Contains(cid, "conference") {
			continue
		}
		if !strings.Contains(cid, "party") && !strings.Contains(cid, "parties") {
			continue
		}
		seen[id+"|"+cid] = true
		groups[cid] = append(groups[cid], id)
	}
	for _, ids := range groups {
		hasMe := false
		for _, id := range ids {
			if id == me {
				hasMe = true
				break
			}
		}
		if hasMe && len(ids) >= 2 && len(ids) <= 5 {
			return ids
		}
	}
	return nil
}

func (c *riotClient) completeLivePartyHints(ctx context.Context, sess riotSession, matchID string, players []player, hints map[string]partyHint) map[string]partyHint {
	if matchID == "" || sess.region == "" || sess.shard == "" || sess.access == "" || sess.entitlement == "" {
		return hints
	}

	now := time.Now()
	c.mu.Lock()
	cache := c.partyCache.match
	if !strings.EqualFold(cache.matchID, matchID) {
		cache = livePartyLookupCache{matchID: matchID, lookups: map[string]livePartyLookup{}}
	} else {
		copied := make(map[string]livePartyLookup, len(cache.lookups))
		for id, result := range cache.lookups {
			copied[id] = result
		}
		cache.lookups = copied
		if cache.lookups == nil {
			cache.lookups = map[string]livePartyLookup{}
		}
	}
	c.mu.Unlock()

	activeIDs := make(map[string]bool, len(players))
	for _, person := range players {
		id := strings.ToLower(person.PUUID)
		if looksUUID(id) {
			activeIDs[id] = true
		}
	}
	// Presence-backed hints are fresh and trusted. TeamMatchToken and match
	// document PartyID values are not: they can be absent, shared across the
	// whole lobby, or stale. Never let them skip the per-player lookup.
	trusted := map[string]partyHint{}
	for id, hint := range hints {
		id = strings.ToLower(id)
		if !activeIDs[id] || hint.id == "" || isWeakPartyHint(hint) {
			continue
		}
		trusted[id] = hint
	}

	ids := make([]string, 0, len(players))
	for id := range activeIDs {
		if _, ok := trusted[id]; ok {
			continue
		}
		cached, ok := cache.lookups[id]
		if ok && ((cached.id != "" && now.Sub(cached.at) < 45*time.Second) ||
			(cached.id == "" && now.Sub(cached.at) < 10*time.Second)) {
			continue
		}
		ids = append(ids, id)
	}
	if len(ids) > 0 {
		found := make(map[string]livePartyLookup, len(ids))
		var foundMu sync.Mutex
		var wg sync.WaitGroup
		limit := make(chan struct{}, 5)
		lookupCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
		defer cancel()
		for _, id := range ids {
			wg.Add(1)
			go func(id string) {
				defer wg.Done()
				select {
				case limit <- struct{}{}:
					defer func() { <-limit }()
				case <-lookupCtx.Done():
					return
				}
				playerCtx, cancelPlayer := context.WithTimeout(lookupCtx, 2*time.Second)
				partyID, definitive := c.lookupCurrentPartyID(playerCtx, sess, id)
				cancelPlayer()
				if partyID == "" && !definitive {
					return
				}
				foundMu.Lock()
				found[id] = livePartyLookup{id: partyID, at: time.Now()}
				foundMu.Unlock()
			}(id)
		}
		wg.Wait()

		if len(found) > 0 {
			c.mu.Lock()
			if !strings.EqualFold(c.partyCache.match.matchID, matchID) {
				c.partyCache.match = livePartyLookupCache{matchID: matchID, lookups: map[string]livePartyLookup{}}
			}
			for id, result := range found {
				c.partyCache.match.lookups[id] = result
			}
			cache = c.partyCache.match
			c.mu.Unlock()
		}
	}

	out := make(map[string]partyHint, len(activeIDs))
	fillGroups(out, trusted)

	lookedUp := make(map[string]partyHint, len(activeIDs))
	for id := range activeIDs {
		if result, ok := cache.lookups[id]; ok && result.id != "" {
			lookedUp[id] = partyHint{id: result.id}
		}
	}
	fillGroups(out, lookedUp)

	// Unverified match/token hints only fill players that neither presence
	// nor a lookup resolved, and cannot override a conflicting real group.
	weak := map[string]partyHint{}
	for id, hint := range hints {
		id = strings.ToLower(id)
		if !activeIDs[id] || hint.id == "" || !isWeakPartyHint(hint) {
			continue
		}
		weak[id] = hint
	}
	fillGroups(out, weak)
	return out
}
