package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

func presencePick(priv map[string]any, keys ...string) any {
	if v := pick(priv, keys...); v != nil {
		return v
	}
	if priv == nil {
		return nil
	}
	for _, nest := range []string{"playerPresenceData", "PlayerPresenceData", "private", "data", "dat", "body"} {
		if m := asMap(priv[nest]); m != nil {
			if v := pick(m, keys...); v != nil {
				return v
			}
		}
	}
	return nil
}

func cardArt(id string) string {
	id = strings.ToLower(strings.TrimSpace(id))
	if strings.HasPrefix(id, "http") {
		return id
	}
	if len(id) < 32 {
		return ""
	}
	return "https://media.valorant-api.com/playercards/" + id + "/wideart.png"
}

func activity(priv map[string]any, availability, product string) (state, mode, mapName, score string, idle, owner bool, size, max, tier, level int, card string) {
	if priv == nil {
		if availability == "away" || availability == "idle" {
			return "AFK", "", "", "", true, false, 0, 0, 0, 0, ""
		}
		return "Online", "", "", "", false, false, 0, 0, 0, 0, ""
	}
	loop := strings.ToUpper(str(presencePick(priv, "sessionLoopState", "SessionLoopState", "session_loop_state")))
	if loop == "" {
		loop = strings.ToUpper(str(presencePick(priv, "partyOwnerSessionLoopState", "PartyOwnerSessionLoopState")))
	}
	partyState := strings.ToUpper(str(presencePick(priv, "partyState", "PartyState", "party_state")))
	switch {
	case partyState == "MATCHMAKING" || loop == "MATCHMAKING":
		state = "In queue"
	case loop == "PREGAME":
		state = "Agent select"
	case loop == "INGAME":
		state = "In game"
	case loop == "MENUS":
		state = "In lobby"
	default:
		state = "Online"
	}
	idle, _ = presencePick(priv, "isIdle", "IsIdle").(bool)
	if (availability == "away" || availability == "idle" || idle) && state != "In game" && state != "Agent select" && state != "In queue" {
		state = "AFK"
	}
	mode = prettyMode(str(presencePick(priv, "queueId", "queueID", "QueueID", "partyOwnerQueueId", "PartyOwnerQueueId")))
	if mode == "Match" {
		flow := strings.ToLower(str(presencePick(priv, "partyOwnerProvisioningFlow", "PartyOwnerProvisioningFlow", "provisioningFlow", "ProvisioningFlow")))
		custom := strings.TrimSpace(str(presencePick(priv, "customGameName", "CustomGameName")))
		if strings.Contains(flow, "custom") || strings.Contains(partyState, "CUSTOM") || custom != "" {
			mode = "Custom"
		} else {
			mode = ""
		}
	}
	mapPath := str(presencePick(priv, "matchMap", "MatchMap"))
	if mapPath == "" {
		mapPath = str(presencePick(priv, "partyOwnerMatchMap", "PartyOwnerMatchMap"))
	}
	mapName = prettyMap(mapPath)
	if mapName == "" || mapName == "Unknown map" {
		mapName = ""
	}
	if state == "In game" || state == "Agent select" {
		ally := num(presencePick(priv, "partyOwnerMatchScoreAllyTeam", "PartyOwnerMatchScoreAllyTeam"))
		enemy := num(presencePick(priv, "partyOwnerMatchScoreEnemyTeam", "PartyOwnerMatchScoreEnemyTeam"))
		if ally > 0 || enemy > 0 {
			score = fmt.Sprintf("%d–%d", ally, enemy)
		}
	} else {
		mapName = ""
	}
	owner, _ = presencePick(priv, "isPartyOwner", "IsPartyOwner").(bool)
	size = num(presencePick(priv, "partySize", "PartySize"))
	max = num(presencePick(priv, "maxPartySize", "MaxPartySize"))
	tier = num(presencePick(priv, "competitiveTier", "CompetitiveTier"))
	level = num(presencePick(priv, "accountLevel", "AccountLevel"))
	card = cardArt(str(presencePick(priv, "playerCardId", "PlayerCardID", "playerCardID")))
	return
}

func leagueProduct(product string) bool {
	p := strings.ToLower(strings.TrimSpace(product))
	switch p {
	case "league_of_legends", "league of legends", "leagueclient", "leagueclientux", "lol", "lion", "tft", "teamfight_tactics", "teamfight tactics":
		return true
	default:
		return false
	}
}

func leagueClient(p map[string]any) bool {
	if p == nil {
		return false
	}
	state := strings.ToLower(str(pick(p, "state", "show")))
	product := strings.ToLower(strings.TrimSpace(str(pick(p, "product", "productName", "Product", "resource", "Resource"))))
	if state == "mobile" || state == "offline" || strings.Contains(product, "mobile") || strings.Contains(product, "wild") {
		return false
	}
	if product == "valorant" || strings.Contains(product, "valorant") {
		return false
	}
	if leagueProduct(product) || strings.Contains(product, "league") || product == "lion" || product == "lol" || strings.Contains(product, "teamfight") || product == "tft" {
		return true
	}
	blob := strings.ToLower(str(pick(p, "pid")) + " " + str(pick(p, "summary")) + " " + str(pick(p, "basic")) + " " + str(pick(p, "details")) + " " + str(pick(p, "msg")))
	if strings.Contains(blob, "lol.pvp") || strings.Contains(blob, "@lol") || strings.Contains(blob, "league of legends") || strings.Contains(blob, "league_of_legends") || strings.Contains(blob, "teamfight") {
		return true
	}
	priv := presenceBlob(p)
	if priv != nil && str(presencePick(priv, "sessionLoopState", "SessionLoopState", "queueId", "queueID", "QueueID")) == "" && leagueField(priv) != nil {
		return true
	}
	return false
}

func riotMobilePresence(p map[string]any) bool {
	if p == nil {
		return false
	}
	chat := strings.ToLower(strings.TrimSpace(str(pick(p, "state", "show"))))
	if chat == "mobile" {
		return true
	}
	product := strings.ToLower(strings.TrimSpace(str(pick(p, "product", "productName", "Product"))))
	switch product {
	case "bacon", "riotmobile", "riot_mobile", "riot-mobile", "riot mobile":
		return true
	}
	if strings.Contains(product, "bacon") || strings.Contains(product, "riotmobile") || strings.Contains(product, "riot-mobile") || strings.Contains(product, "riot_mobile") {
		return true
	}
	plat := strings.ToLower(strings.TrimSpace(str(pick(p, "platform", "Platform"))))
	switch plat {
	case "android", "ios", "iphone", "ipad", "mobile":
		return true
	}
	blob := strings.ToLower(strings.Join([]string{
		str(pick(p, "product", "productName", "Product")),
		str(pick(p, "patchline", "patchLine", "Patchline")),
		str(pick(p, "resource", "Resource")),
		str(pick(p, "pid")),
		plat,
	}, " "))
	return strings.Contains(blob, "mobile")
}

func presenceBucket(p map[string]any) (string, string) {
	if riotMobilePresence(p) {
		return "riot", "Mobile"
	}
	product := strings.ToLower(str(pick(p, "product", "productName", "Product")))
	chat := strings.ToLower(str(pick(p, "state", "show")))
	switch {
	case product == "valorant" || (valorantPresence(p) && !leagueClient(p)):
		return "valorant", ""
	case leagueClient(p):
		return "league", leagueStatus(p)
	default:
		switch {
		case chat == "away" || chat == "idle":
			return "riot", "AFK"
		default:
			return "riot", "In Riot"
		}
	}
}

func flattenPresence(p map[string]any) []map[string]any {
	games := asMap(pick(p, "games", "Games"))
	if games == nil {
		return []map[string]any{p}
	}
	out := []map[string]any{}
	for name, raw := range games {
		child := asMap(raw)
		if child == nil {
			continue
		}
		next := map[string]any{}
		for key, value := range p {
			if key == "games" || key == "Games" {
				continue
			}
			next[key] = value
		}
		for key, value := range child {
			next[key] = value
		}
		if str(pick(next, "product", "productName", "Product")) == "" {
			next["product"] = name
		}
		out = append(out, next)
	}
	if len(out) == 0 {
		return []map[string]any{p}
	}
	return out
}

func classifyPresences(rows []map[string]any) (string, string, map[string]any) {
	type hit struct {
		p     map[string]any
		label string
	}
	var league, val, riot, mobile *hit
	var offline map[string]any
	keep := func(cur *hit, p map[string]any, label string) *hit {
		if cur == nil || presenceRank(p) >= presenceRank(cur.p) {
			return &hit{p: p, label: label}
		}
		return cur
	}
	for _, p := range rows {
		if p == nil {
			continue
		}
		if strings.ToLower(str(pick(p, "state", "show"))) == "offline" {
			if offline == nil {
				offline = p
			}
			continue
		}
		bucket, label := presenceBucket(p)
		switch bucket {
		case "league":
			league = keep(league, p, label)
		case "valorant":
			val = keep(val, p, label)
		default:
			if label == "Mobile" {
				mobile = keep(mobile, p, label)
			} else {
				riot = keep(riot, p, label)
			}
		}
	}
	switch {
	case league != nil:
		return "league", league.label, league.p
	case val != nil:
		return "valorant", "", val.p
	case riot != nil:
		return "riot", riot.label, riot.p
	case mobile != nil:
		return "riot", "Mobile", mobile.p
	}
	if offline != nil {
		return "offline", "Offline", offline
	}
	if len(rows) > 0 && rows[0] != nil {
		return "riot", "In Riot", rows[0]
	}
	return "riot", "In Riot", map[string]any{}
}

func presenceBlob(p map[string]any) map[string]any {
	var merged map[string]any
	for _, key := range []string{"private", "Private", "privateJwt", "private_jwt"} {
		if blob := decodePrivate(str(pick(p, key))); blob != nil {
			if merged == nil {
				merged = map[string]any{}
			}
			for field, value := range blob {
				current, exists := merged[field]
				emptyString, isString := current.(string)
				if !exists || current == nil || (isString && emptyString == "") {
					merged[field] = value
				}
			}
		}
	}
	return merged
}

func leagueField(priv map[string]any) any {
	if priv == nil {
		return nil
	}
	if v := presencePick(priv, "gameStatus", "GameStatus", "championId", "ChampionId", "gameQueueType", "GameQueueType", "rankedLeagueTier", "RankedLeagueTier", "skinname", "SkinName"); v != nil {
		return v
	}
	for _, nest := range []string{"dat", "data", "body", "player", "private"} {
		if m := asMap(priv[nest]); m != nil {
			if v := presencePick(m, "gameStatus", "GameStatus", "championId", "ChampionId", "gameQueueType", "rankedLeagueTier"); v != nil {
				return v
			}
		}
	}
	return nil
}

func presenceState(priv map[string]any) string {
	state, _, _, _, _, _, _, _, _, _, _ := activity(priv, "", "valorant")
	return state
}

func friendFromPresence(p map[string]any, self string, icons map[int]string) (friend, string) {
	priv := presenceBlob(p)
	state, mode, mapName, score, idle, owner, size, max, tier, level, card := activity(priv, strings.ToLower(str(pick(p, "state"))), str(pick(p, "product")))
	puuid := str(pick(p, "puuid", "Puuid", "PUUID", "subject", "Subject"))
	person := friend{
		Name:      str(pick(p, "game_name", "gameName")),
		Tag:       str(pick(p, "game_tag", "gameTag")),
		PUUID:     puuid,
		State:     state,
		You:       self != "" && strings.EqualFold(puuid, self),
		Owner:     owner,
		Idle:      idle,
		Mode:      mode,
		Map:       mapName,
		Score:     score,
		Level:     level,
		Card:      card,
		PartySize: size,
		MaxParty:  max,
		Product:   strings.ToLower(str(pick(p, "product"))),
	}
	if tier > 0 {
		person.Rank = rankName(tier)
		person.RankIcon = icons[tier]
	}
	party := partyKey(priv)
	if party == "" {
		party = partyKey(p)
	}
	return person, party
}

func betterPresence(a, b map[string]any) map[string]any {
	if a == nil {
		return b
	}
	if b == nil {
		return a
	}
	if presenceRank(b) > presenceRank(a) {
		return b
	}
	return a
}

func presenceRank(p map[string]any) int {
	state := strings.ToLower(str(pick(p, "state")))
	product := strings.ToLower(str(pick(p, "product")))
	score := 0
	if state != "offline" && state != "" {
		score = 20
	}
	switch {
	case product == "valorant" || product == "":
		score += 5
	case leagueProduct(product):
		if leagueClient(p) {
			score += 8
		}
	default:
		score++
	}
	return score
}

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
			size, max := leagueParty(presenceBlob(p))
			person.PartySize = size
			person.MaxParty = max
			party = ""
			prod := strings.ToLower(str(pick(p, "product", "productName", "Product")))
			if label == "In game" || label == "In queue" {
				person.Mode = leagueMode(presenceBlob(p), prod)
			}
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

func (c *riotClient) ensureCards(ctx context.Context) {
	c.mu.Lock()
	fresh := len(c.cards) > 0 && time.Since(c.cardsAt) < 12*time.Hour
	c.mu.Unlock()
	if fresh {
		return
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://valorant-api.com/v1/playercards", nil)
	if err != nil {
		return
	}
	res, err := c.remote.Do(req)
	if err != nil {
		return
	}
	defer res.Body.Close()
	payload, _ := io.ReadAll(io.LimitReader(res.Body, 16<<20))
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return
	}
	next := map[string]string{}
	for _, item := range asArr(pick(body, "data")) {
		row := asMap(item)
		id := strings.ToLower(str(pick(row, "uuid")))
		art := str(pick(row, "wideArt"))
		if art == "" {
			art = str(pick(row, "smallArt"))
		}
		if id != "" && art != "" {
			next[id] = art
		}
	}
	if len(next) == 0 {
		return
	}
	c.mu.Lock()
	c.cards = next
	c.cardsAt = time.Now()
	c.mu.Unlock()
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
	if sess.region == "" || sess.shard == "" || !looksUUID(puuid) {
		return ""
	}
	puuid = strings.ToLower(puuid)
	url := "https://glz-" + sess.region + "-1." + sess.shard + ".a.pvp.net/parties/v1/players/" + puuid
	status, payload, err := c.remoteCall(ctx, sess, "GET", url, nil)
	if err != nil || status >= 400 {
		return ""
	}
	var body map[string]any
	if err := json.Unmarshal(payload, &body); err != nil {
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

func (c *riotClient) completeLivePartyHintsWithLocal(ctx context.Context, sess riotSession, matchID string, players []player, hints map[string]partyHint, port, auth string, presenceHints map[string]partyHint) map[string]partyHint {
	out := tagPartySource(c.completeLivePartyHints(ctx, sess, matchID, players, hints), "lookup")
	if len(out) == 0 {
		out = map[string]partyHint{}
	}
	// Restore same-match evidence first so a transient Riot miss does not erase
	// parties already proven for this exact match in a previous poll.
	fillGroups(out, tagPartySource(c.restoreSavedParties(matchID), "saved"))
	fillGroups(out, tagPartySource(c.lockedStacks(matchID), "saved"))
	fillGroups(out, tagPartySource(c.cachedParties(players), "saved"))
	fillGroups(out, tagPartySource(c.archiveStacks(players), "archive"))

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
		fillGroups(out, tagPartySource(presenceHints, "presence"))
	}

	// Try the local Riot Client parties endpoint for anyone still missing.
	// This mirrors the old working path and often succeeds when remote GLZ
	// lookups are unavailable for non-friends.
	if port != "" && auth != "" {
		localCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
		local := map[string]partyHint{}
		for id := range roster {
			if out[id].id != "" {
				continue
			}
			if partyID := c.localPartyID(localCtx, port, auth, id); validPartyID(partyID) {
				local[id] = partyHint{id: strings.ToLower(partyID)}
			}
		}
		cancel()
		if len(local) > 0 {
			fillGroups(out, tagPartySource(local, "local"))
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
				pinMembers(out, job.partyID, job.members, roster)
			}
		}
	}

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
		client = &http.Client{Timeout: 2 * time.Second, Transport: localRiotTransport(2)}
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
	explicitIDs := make(map[string]bool, len(players))
	for _, person := range players {
		id := strings.ToLower(person.PUUID)
		if !looksUUID(id) {
			continue
		}
		activeIDs[id] = true
		if person.PartyID != "" {
			explicitIDs[id] = true
		}
	}
	for id := range hints {
		explicitIDs[strings.ToLower(id)] = true
	}

	ids := make([]string, 0, len(players))
	for id := range activeIDs {
		if explicitIDs[id] {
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
					foundMu.Lock()
					found[id] = livePartyLookup{at: time.Now()}
					foundMu.Unlock()
					return
				}
				playerCtx, cancelPlayer := context.WithTimeout(lookupCtx, 2*time.Second)
				partyID := c.fetchCurrentPartyID(playerCtx, sess, id)
				cancelPlayer()
				foundMu.Lock()
				found[id] = livePartyLookup{id: partyID, at: time.Now()}
				foundMu.Unlock()
			}(id)
		}
		wg.Wait()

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

	out := make(map[string]partyHint, len(hints)+len(activeIDs))
	for id, hint := range hints {
		if activeIDs[strings.ToLower(id)] {
			out[id] = hint
		}
	}
	lookedUp := make(map[string]partyHint, len(activeIDs))
	for id := range activeIDs {
		if result := cache.lookups[id]; result.id != "" {
			lookedUp[id] = partyHint{id: result.id}
		}
	}
	fillGroups(out, lookedUp)
	return out
}

func leagueMode(priv map[string]any, product string) string {
	prod := strings.ToLower(product)
	tft := strings.Contains(prod, "tft") || strings.Contains(prod, "teamfight")
	if priv == nil {
		if tft {
			return "TFT"
		}
		return ""
	}
	raw := strings.TrimSpace(str(presencePick(priv, "gameQueueType", "GameQueueType", "queueType", "QueueType")))
	if raw == "" {
		raw = strings.TrimSpace(str(presencePick(priv, "queueId", "queueID", "QueueID")))
	}
	if raw == "" {
		raw = strings.TrimSpace(str(presencePick(priv, "gameMode", "GameMode")))
	}
	mode := prettyLeague(raw)
	if mode == "" && tft {
		return "TFT"
	}
	return mode
}

func prettyLeague(queue string) string {
	key := strings.ToUpper(strings.ReplaceAll(strings.TrimSpace(queue), " ", "_"))
	switch key {
	case "", "NONE", "0", "INVALID", "CLASSIC", "MATCHED", "PRACTICETOOL", "PRACTICE_TOOL":
		return ""
	case "RANKED_SOLO_5X5", "RANKED_SOLO", "420":
		return "Ranked Solo"
	case "RANKED_FLEX_SR", "RANKED_FLEX", "440":
		return "Ranked Flex"
	case "NORMAL", "NORMAL_DRAFT", "NORMAL_DRAFT_PICK", "400":
		return "Draft"
	case "NORMAL_BLIND", "NORMAL_BLIND_PICK", "430":
		return "Blind"
	case "ARAM", "450", "ARAM_UNRANKED_5X5":
		return "ARAM"
	case "URF", "900", "1900", "ARURF", "ARURF_DOMINION":
		return "URF"
	case "CHERRY", "ARENA", "1700":
		return "Arena"
	case "CLASH", "700":
		return "Clash"
	case "NEXUS_BLITZ", "1300", "2300":
		return "Nexus Blitz"
	case "ONE_FOR_ALL", "1020":
		return "One for All"
	case "ULTBOOK", "ULTIMATE_SPELLBOOK", "1400":
		return "Ultimate Spellbook"
	case "SWIFTPLAY", "480":
		return "Swiftplay"
	case "QUICKPLAY", "490":
		return "Quickplay"
	case "RANKED_TFT", "RANKED_TFT_TURBO", "1100":
		return "TFT Ranked"
	case "RANKED_TFT_DOUBLE_UP", "1160":
		return "TFT Double Up"
	case "NORMAL_TFT", "1090", "TFT", "TEAMFIGHT_TACTICS":
		return "TFT"
	case "HYPER_ROLL", "TFT_HYPER_ROLL", "1130":
		return "TFT Hyper Roll"
	default:
		if strings.Contains(key, "TFT") || strings.Contains(key, "TEAMFIGHT") {
			if strings.Contains(key, "DOUBLE") {
				return "TFT Double Up"
			}
			if strings.Contains(key, "RANKED") {
				return "TFT Ranked"
			}
			if strings.Contains(key, "HYPER") {
				return "TFT Hyper Roll"
			}
			return "TFT"
		}
		if _, err := strconv.Atoi(key); err == nil {
			return ""
		}
		parts := strings.Fields(strings.ReplaceAll(strings.ToLower(key), "_", " "))
		for i, part := range parts {
			if part == "" {
				continue
			}
			parts[i] = strings.ToUpper(part[:1]) + part[1:]
		}
		return strings.Join(parts, " ")
	}
}

func leagueStatus(p map[string]any) string {
	chat := strings.ToLower(str(pick(p, "state")))
	priv := presenceBlob(p)
	idle, _ := presencePick(priv, "isIdle", "IsIdle").(bool)
	if chat == "away" || idle {
		return "AFK"
	}
	status := strings.ToLower(str(leagueField(priv)))
	if status == "" {
		status = strings.ToLower(str(presencePick(priv, "gameStatus", "GameStatus")))
	}
	switch status {
	case "ingame", "in_game", "championselect", "champion_select", "hosting", "gamestart", "spectating", "inchampionselect":
		return "In game"
	case "inqueue", "in_queue", "checkedin", "searching":
		return "In queue"
	}
	if chat == "dnd" {
		return "Online"
	}
	return "Online"
}

func bestPresence(rows []map[string]any, accept func(map[string]any) bool) map[string]any {
	var best map[string]any
	for _, row := range rows {
		if row != nil && accept(row) && (best == nil || presenceRank(row) > presenceRank(best)) {
			best = row
		}
	}
	return best
}

func classifyLobbyPresence(rows []map[string]any) (string, string, map[string]any) {
	valorant := bestPresence(rows, func(row map[string]any) bool {
		return strings.ToLower(str(pick(row, "state", "show"))) != "offline" && valorantPresence(row)
	})
	if valorant != nil {
		bucket, label := presenceBucket(valorant)
		return bucket, label, valorant
	}
	return classifyPresences(rows)
}

func partyKeyFromPresences(preferred map[string]any, rows []map[string]any) string {
	if preferred != nil && valorantPresence(preferred) {
		if id := presencePartyKey(preferred); id != "" {
			return id
		}
	}
	found := ""
	for _, row := range rows {
		if row == nil || !valorantPresence(row) {
			continue
		}
		id := presencePartyKey(row)
		if id == "" {
			continue
		}
		if found != "" && found != id {
			return ""
		}
		found = id
	}
	return found
}

func presencePartyKey(row map[string]any) string {
	if row == nil {
		return ""
	}
	if id, _ := findParty(row); validPartyID(id) {
		return strings.ToLower(id)
	}
	if id := partyKey(presenceBlob(row)); id != "" {
		return id
	}
	if id, _ := findParty(presenceBlob(row)); validPartyID(id) {
		return strings.ToLower(id)
	}
	return partyKey(row)
}

type lobbyPresence struct {
	friend
	party string
}

func mergePartyRoster(roster []friend, rows []lobbyPresence, selfParty string) ([]friend, []friend) {
	presence := make(map[string]lobbyPresence, len(rows))
	for _, row := range rows {
		if id := strings.ToLower(row.PUUID); id != "" {
			presence[id] = row
		}
	}

	party := make([]friend, 0, len(roster))
	inParty := make(map[string]bool, len(roster))
	for _, member := range roster {
		id := strings.ToLower(member.PUUID)
		if id == "" || inParty[id] {
			continue
		}
		inParty[id] = true
		if prev, ok := presence[id]; ok {
			member.State = prev.State
			member.Mode = prev.Mode
			member.Map = prev.Map
			member.Score = prev.Score
			member.Idle = prev.Idle
			member.Owner = member.Owner || prev.Owner
			if prev.PartySize > 0 {
				member.PartySize = prev.PartySize
			}
			if prev.MaxParty > 0 {
				member.MaxParty = prev.MaxParty
			}
			if member.Rank == "" {
				member.Rank, member.RankIcon = prev.Rank, prev.RankIcon
			}
			if member.Level == 0 {
				member.Level = prev.Level
			}
			if member.Card == "" {
				member.Card = prev.Card
			}
			if member.Name == "" || member.Name == "Player" {
				member.Name, member.Tag = prev.Name, prev.Tag
			}
		}
		party = append(party, member)
	}

	online := make([]friend, 0, len(rows))
	for _, row := range rows {
		id := strings.ToLower(row.PUUID)
		if row.party == selfParty || row.You || inParty[id] {
			continue
		}
		online = append(online, row.friend)
	}
	return party, online
}

func leagueParty(priv map[string]any) (int, int) {
	if priv == nil {
		return 0, 0
	}
	size := num(presencePick(priv, "partySize", "PartySize", "summonerCount"))
	max := num(presencePick(priv, "maxPartySize", "MaxPartySize"))
	raw := str(presencePick(priv, "pty", "party"))
	if raw != "" && strings.HasPrefix(strings.TrimSpace(raw), "{") {
		var body map[string]any
		if json.Unmarshal([]byte(raw), &body) == nil {
			if n := len(asArr(pick(body, "summoners", "members", "Members"))); n > size {
				size = n
			}
		}
	}
	if size > 0 && max == 0 {
		max = 5
	}
	if size < 0 {
		size = 0
	}
	return size, max
}

func valorantPresence(p map[string]any) bool {
	if strings.EqualFold(str(pick(p, "product")), "valorant") {
		return true
	}
	priv := presenceBlob(p)
	return str(presencePick(priv, "sessionLoopState", "SessionLoopState")) != "" || str(presencePick(priv, "queueId", "queueID", "QueueID")) != ""
}

func vpCost(cost map[string]any) int {
	for key, value := range cost {
		if strings.EqualFold(key, "85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741") {
			return num(value)
		}
	}
	return 0
}

func kcCost(cost map[string]any) int {
	for key, value := range cost {
		if strings.EqualFold(key, "85ca954a-41f2-ce94-9b45-8ca3dd39a00d") {
			return num(value)
		}
	}
	return 0
}

func resetLabel(seconds int) string {
	if seconds <= 0 {
		return ""
	}
	hours := seconds / 3600
	mins := (seconds % 3600) / 60
	if hours > 0 {
		return fmt.Sprintf("%dh %dm", hours, mins)
	}
	return fmt.Sprintf("%dm", mins)
}

func nightEndsAt(seconds int) int64 {
	if seconds <= 0 {
		return 0
	}
	return time.Now().Add(time.Duration(seconds) * time.Second).Unix()
}

func (c *riotClient) ensureSkins(ctx context.Context) {
	if len(c.skins) > 0 && time.Since(c.skinsAt) < 12*time.Hour {
		return
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://valorant-api.com/v1/weapons/skinlevels", nil)
	if err != nil {
		return
	}
	res, err := c.remote.Do(req)
	if err != nil {
		return
	}
	defer res.Body.Close()
	payload, _ := io.ReadAll(io.LimitReader(res.Body, 12<<20))
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return
	}
	next := map[string]agentInfo{}
	for _, item := range asArr(pick(body, "data")) {
		row := asMap(item)
		id := strings.ToLower(str(pick(row, "uuid")))
		if id == "" {
			continue
		}
		next[id] = agentInfo{Name: str(pick(row, "displayName")), Icon: str(pick(row, "displayIcon"))}
	}
	if len(next) > 0 {
		c.mu.Lock()
		c.skins = next
		c.skinsAt = time.Now()
		c.mu.Unlock()
	}
}

func offerID(offer map[string]any) string {
	for _, reward := range asArr(pick(offer, "Rewards", "rewards")) {
		id := strings.ToLower(str(pick(asMap(reward), "ItemID", "ItemId", "itemId")))
		if id != "" {
			return id
		}
	}
	return strings.ToLower(str(pick(offer, "OfferID", "offerId")))
}

func skinArt(id string, info agentInfo) (string, string) {
	if info.Name == "" {
		return "", ""
	}
	return info.Name, info.Icon
}

func (c *riotClient) storeOffers(panel map[string]any) []storeItem {
	prices := map[string]int{}
	for _, item := range asArr(pick(panel, "SingleItemStoreOffers", "singleItemStoreOffers")) {
		offer := asMap(item)
		id := offerID(offer)
		if id != "" {
			prices[id] = vpCost(asMap(pick(offer, "Cost", "cost")))
		}
	}
	offers := []storeItem{}
	seen := map[string]bool{}
	add := func(id string, price int) {
		if id == "" || seen[id] {
			return
		}
		name, icon := skinArt(id, c.skins[id])
		if name == "" {
			return
		}
		if price == 0 {
			price = prices[id]
		}
		seen[id] = true
		offers = append(offers, storeItem{Name: name, Icon: icon, Price: price})
	}
	for _, item := range asArr(pick(panel, "SingleItemOffers", "singleItemOffers")) {
		switch row := item.(type) {
		case string:
			add(strings.ToLower(row), 0)
		default:
			offer := asMap(item)
			add(offerID(offer), vpCost(asMap(pick(offer, "Cost", "cost"))))
		}
	}
	if len(offers) == 0 {
		for id, price := range prices {
			add(id, price)
			if len(offers) >= 4 {
				break
			}
		}
	}
	return offers
}

func (c *riotClient) itemLook(id string) (string, string) {
	id = strings.ToLower(id)
	if id == "" {
		return "", ""
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if info, ok := c.bundleArt[id]; ok && info.Name != "" {
		icon := info.Icon
		if icon == "" {
			icon = "https://media.valorant-api.com/bundles/" + id + "/displayicon.png"
		}
		return info.Name, icon
	}
	if info, ok := c.skins[id]; ok && info.Name != "" {
		return info.Name, info.Icon
	}
	if info, ok := c.skinLook[id]; ok && info.Name != "" {
		return info.Name, info.Icon
	}
	if info, ok := c.buddies[id]; ok && info.Name != "" {
		icon := info.Icon
		if icon == "" {
			icon = "https://media.valorant-api.com/buddylevels/" + id + "/displayicon.png"
		}
		return info.Name, icon
	}
	if info, ok := c.flair[id]; ok && info.Name != "" {
		icon := info.Icon
		if icon == "" {
			icon = info.Anim
		}
		return info.Name, icon
	}
	if info, ok := c.rewards[id]; ok && info.Name != "" {
		icon := info.Icon
		if info.Anim != "" {
			icon = info.Anim
		}
		return info.Name, icon
	}
	return "", ""
}

func (c *riotClient) kingdomOffers(body map[string]any) ([]storeItem, string) {
	acc := asMap(pick(body, "AccessoryStore", "accessoryStore"))
	rows := asArr(pick(acc, "AccessoryStoreOffers", "accessoryStoreOffers"))
	left := resetLabel(num(pick(acc, "AccessoryStoreRemainingDurationInSeconds", "accessoryStoreRemainingDurationInSeconds")))
	offers := []storeItem{}
	seen := map[string]bool{}
	add := func(row map[string]any) {
		offer := asMap(pick(row, "Offer", "offer"))
		if len(offer) == 0 {
			offer = row
		}
		id := offerID(offer)
		if id == "" || seen[id] {
			return
		}
		price := kcCost(asMap(pick(offer, "Cost", "cost")))
		if price == 0 {
			price = kcCost(asMap(pick(row, "Cost", "cost")))
		}
		name, icon := "", ""
		for _, reward := range asArr(pick(offer, "Rewards", "rewards")) {
			rid := strings.ToLower(str(pick(asMap(reward), "ItemID", "ItemId", "itemId")))
			if rid == "" {
				continue
			}
			n, ic := c.itemLook(rid)
			if n != "" {
				name, icon = n, ic
				break
			}
		}
		if name == "" {
			name, icon = c.itemLook(id)
		}
		if name == "" && price == 0 {
			return
		}
		if name == "" {
			name = "Kingdom offer"
		}
		seen[id] = true
		offers = append(offers, storeItem{Name: name, Icon: icon, Price: price, Currency: "KC", Offer: strings.ToLower(str(pick(offer, "OfferID", "offerId")))})
	}
	for _, item := range rows {
		add(asMap(item))
	}
	if offers == nil {
		offers = []storeItem{}
	}
	return offers, left
}

func skinWishName(name string) string {
	name = strings.TrimSpace(name)
	lower := strings.ToLower(name)
	if strings.HasPrefix(lower, "standard") || strings.HasPrefix(lower, "random") || name == "" {
		return ""
	}
	if i := strings.Index(lower, " level "); i > 0 {
		if _, err := strconv.Atoi(strings.TrimSpace(lower[i+7:])); err == nil {
			return strings.TrimSpace(name[:i])
		}
	}
	return name
}

func (c *riotClient) kcCatalog(ctx context.Context) []storeItem {
	c.ensureCosmetics(ctx)
	c.ensureSkins(ctx)
	c.mu.Lock()
	buddies := c.buddies
	flair := c.flair
	skins := c.skins
	c.mu.Unlock()
	seen := map[string]bool{}
	out := []storeItem{}
	add := func(name, icon, kind string) {
		key := strings.ToLower(strings.TrimSpace(name))
		if key == "" || icon == "" || seen[key] {
			return
		}
		seen[key] = true
		out = append(out, storeItem{Name: name, Icon: icon, Currency: kind})
	}
	for _, info := range skins {
		add(skinWishName(info.Name), info.Icon, "Skin")
	}
	for _, info := range buddies {
		add(info.Name, info.Icon, "KC")
	}
	for _, info := range flair {
		if info.Kind == "Title" {
			continue
		}
		add(info.Name, info.Icon, "KC")
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

func (c *riotClient) dailyStore(ctx context.Context, sess riotSession) shop {
	c.mu.Lock()
	cached := c.shop
	hasOffers := len(cached.Offers) > 0
	hasBundles := len(cached.Bundles) > 0
	age := time.Since(c.shopAt)
	c.mu.Unlock()
	keep := func(msg string) shop {
		if !hasOffers && !hasBundles {
			return shop{Offers: []storeItem{}, Night: []storeItem{}, Bundles: []bundleView{}, Kingdom: []storeItem{}, Error: msg}
		}
		out := cached
		if out.Offers == nil {
			out.Offers = []storeItem{}
		}
		if out.Night == nil {
			out.Night = []storeItem{}
		}
		if out.Bundles == nil {
			out.Bundles = []bundleView{}
		}
		if out.Kingdom == nil {
			out.Kingdom = []storeItem{}
		}
		if msg != "" {
			out.Error = msg
		}
		return out
	}
	if hasOffers && age < 10*time.Minute && (hasBundles || age < 40*time.Second) {
		return cached
	}
	if sess.shard == "" || sess.puuid == "" || sess.access == "" {
		return keep("Open Valorant, then open the store tab again.")
	}
	c.ensureSkins(ctx)
	status, payload, err := c.remoteCall(ctx, sess, "POST", "https://pd."+sess.shard+".a.pvp.net/store/v3/storefront/"+sess.puuid, map[string]any{})
	if err != nil || status == 404 || status == 405 {
		status, payload, err = c.remoteCall(ctx, sess, "GET", "https://pd."+sess.shard+".a.pvp.net/store/v2/storefront/"+sess.puuid, nil)
	}
	if err != nil || status >= 400 {
		msg := "Couldn't read the store."
		if status > 0 {
			msg = fmt.Sprintf("Couldn't read the store (%d).", status)
		}
		return keep(msg)
	}
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return keep("The store response was unreadable.")
	}
	panel := asMap(pick(body, "SkinsPanelLayout", "skinsPanelLayout"))
	offers := c.storeOffers(panel)
	night := []storeItem{}
	bonus := asMap(pick(body, "BonusStore", "bonusStore"))
	for _, item := range asArr(pick(bonus, "BonusStoreOffers", "bonusStoreOffers")) {
		row := asMap(item)
		offer := asMap(pick(row, "Offer", "offer"))
		if len(offer) == 0 {
			offer = row
		}
		price := vpCost(asMap(pick(row, "DiscountCosts", "discountCosts")))
		if price == 0 {
			price = vpCost(asMap(pick(offer, "DiscountCosts", "discountCosts")))
		}
		was := vpCost(asMap(pick(offer, "Cost", "cost")))
		id := offerID(offer)
		name, icon := skinArt(id, c.skins[id])
		if name == "" {
			continue
		}
		night = append(night, storeItem{Name: name, Icon: icon, Price: price, Was: was})
	}
	vp, rad, kc := c.wallet(ctx, sess)
	c.ensureBundles(ctx)
	c.ensureCatalog(ctx)
	c.ensureCosmetics(ctx)
	_ = c.rewardBook(ctx)
	kingdom, kingdomLeft := c.kingdomOffers(body)
	bundles := c.featuredBundles(body)
	esports := c.esportsOffers(body)
	if len(bundles) == 0 && hasBundles {
		bundles = append([]bundleView(nil), cached.Bundles...)
	}
	if len(esports) == 0 && len(cached.Esports) > 0 {
		esports = append([]bundleView(nil), cached.Esports...)
	}
	next := shop{
		Offers:      offers,
		Night:       night,
		Kingdom:     kingdom,
		KingdomLeft: kingdomLeft,
		Bundles:     bundles,
		Esports:     esports,
		Resets:      resetLabel(num(pick(panel, "SingleItemOffersRemainingDurationInSeconds"))),
		NightResets: resetLabel(num(pick(bonus, "BonusStoreRemainingDurationInSeconds"))),
		NightEnds:   nightEndsAt(num(pick(bonus, "BonusStoreRemainingDurationInSeconds"))),
		VP:          vp,
		Radianite:   rad,
		KC:          kc,
	}
	if len(next.Offers) == 0 && len(next.Bundles) == 0 && len(next.Esports) == 0 {
		next.Error = "The store came back empty."
		return keep(next.Error)
	}
	if len(next.Offers) == 0 && hasOffers {
		next.Offers = cached.Offers
		if next.Resets == "" {
			next.Resets = cached.Resets
		}
	}
	c.mu.Lock()
	c.shop = next
	c.shopAt = time.Now()
	c.mu.Unlock()
	return next
}
