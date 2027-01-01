package main

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
)

func normPresenceKey(k string) string {
	k = strings.ToLower(strings.TrimSpace(k))
	return strings.NewReplacer("_", "", "-", "", " ", "").Replace(k)
}

// pickFold finds a key in a map regardless of case, underscores or dashes.
func pickFold(m map[string]any, keys ...string) any {
	if m == nil {
		return nil
	}
	for _, key := range keys {
		if v, ok := m[key]; ok && v != nil {
			return v
		}
	}
	for k, v := range m {
		if v == nil {
			continue
		}
		nk := normPresenceKey(k)
		for _, key := range keys {
			if nk == normPresenceKey(key) {
				return v
			}
		}
	}
	return nil
}

// presenceNested unwraps a nested presence block. Riot sends these as objects
// on most builds, as a JSON string on some League builds, and occasionally as
// one more layer of base64, so all three forms are accepted.
func presenceNested(v any) map[string]any {
	if sub := asMap(v); sub != nil {
		return sub
	}
	s, ok := v.(string)
	if !ok {
		return nil
	}
	s = strings.TrimSpace(s)
	if len(s) < 2 {
		return nil
	}
	if strings.HasPrefix(s, "{") {
		var sub map[string]any
		if json.Unmarshal([]byte(s), &sub) == nil && sub != nil {
			return sub
		}
		return nil
	}
	if len(s) > 16 && !strings.ContainsAny(s, " \n\t") {
		return decodePrivate(s)
	}
	return nil
}

// presenceFind searches nested objects (playerPresenceData, partyPresenceData,
// matchPresenceData, data, dat, body and any other nested object) for the
// first matching key. Riot ships the same fields flat, split across the
// player/party/match blocks, or wrapped in a token payload depending on client
// version, so a single-level lookup misses in-game state on newer clients.
func presenceFind(m map[string]any, depth int, keys ...string) any {
	if m == nil || depth < 0 {
		return nil
	}
	if v := pickFold(m, keys...); v != nil {
		return v
	}
	for _, nest := range []string{
		"playerPresenceData", "PlayerPresenceData",
		"partyPresenceData", "PartyPresenceData",
		"matchPresenceData", "MatchPresenceData",
		"private", "Private", "data", "Data", "dat", "Dat", "body", "Body",
		"lol", "LoL", "league_of_legends", "game", "Game", "presence", "Presence",
	} {
		if sub := presenceNested(m[nest]); sub != nil {
			if v := presenceFind(sub, depth-1, keys...); v != nil {
				return v
			}
		}
	}
	for _, value := range m {
		if sub := presenceNested(value); sub != nil {
			if v := presenceFind(sub, depth-1, keys...); v != nil {
				return v
			}
		}
	}
	return nil
}

// presenceDetail is everything a presence row knows about the player's game
// state: the row itself plus the decoded private token. Some client builds
// put gameStatus next to product instead of inside private, so both are read.
func presenceDetail(p map[string]any) map[string]any {
	if p == nil {
		return nil
	}
	merged := make(map[string]any, len(p))
	for k, v := range p {
		merged[k] = v
	}
	for k, v := range presenceBlob(p) {
		merged[k] = v
	}
	if _, ok := merged["product"]; !ok {
		if prod := pick(p, "productName", "Product"); prod != nil {
			merged["product"] = prod
		}
	}
	return merged
}

func presencePick(priv map[string]any, keys ...string) any {
	if priv == nil {
		return nil
	}
	return presenceFind(priv, 6, keys...)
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

func loopStateLabel(v any) string {
	s := strings.ToUpper(strings.TrimSpace(str(v)))
	return strings.NewReplacer("_", "", "-", "", " ", "").Replace(s)
}

func activity(priv map[string]any, availability, product string) (state, mode, mapName, score string, idle, owner bool, size, max, tier, level int, card string) {
	if priv == nil {
		if availability == "away" || availability == "idle" {
			return "AFK", "", "", "", true, false, 0, 0, 0, 0, ""
		}
		return "Online", "", "", "", false, false, 0, 0, 0, 0, ""
	}
	loop := loopStateLabel(presencePick(priv, "sessionLoopState", "SessionLoopState", "session_loop_state"))
	if loop == "" {
		loop = loopStateLabel(presencePick(priv, "partyOwnerSessionLoopState", "PartyOwnerSessionLoopState"))
	}
	// Some client builds carry the session state under gameStatus instead.
	if loop == "" {
		loop = loopStateLabel(presencePick(priv, "gameStatus", "GameStatus"))
	}
	partyState := loopStateLabel(presencePick(priv, "partyState", "PartyState", "party_state"))
	mapPath := str(presencePick(priv, "matchMap", "MatchMap"))
	if mapPath == "" {
		mapPath = str(presencePick(priv, "partyOwnerMatchMap", "PartyOwnerMatchMap"))
	}
	ally := num(presencePick(priv, "partyOwnerMatchScoreAllyTeam", "PartyOwnerMatchScoreAllyTeam"))
	enemy := num(presencePick(priv, "partyOwnerMatchScoreEnemyTeam", "PartyOwnerMatchScoreEnemyTeam"))
	// League publishes gameStatus rather than the Valorant session loop, and
	// champion select is already a game in progress. Use it for League rows so
	// an in-game (or champ-select) friend is never shown as Agent select or
	// plain online.
	if leagueProduct(product) || strings.EqualFold(product, "league") {
		if label := leagueGameLabel(priv); label != "" {
			state = label
		} else if packedActive, _ := leaguePackedInGame(priv); packedActive {
			state = "In game"
		}
	}
	switch {
	case state != "":
	case partyState == "MATCHMAKING" || loop == "MATCHMAKING" || loop == "INQUEUE" || loop == "QUEUE" || loop == "SEARCHING":
		state = "In queue"
	case loop == "PREGAME" || loop == "AGENTSELECT" || loop == "CHARACTERSELECT" || loop == "CHAMPIONSELECT":
		state = "Agent select"
	case loop == "INGAME" || loop == "INMATCH" || loop == "PLAYING" || loop == "MATCHSTARTED":
		state = "In game"
	case loop == "MENUS" || loop == "INLOBBY" || loop == "LOBBY" || loop == "PARTY" || loop == "HOME":
		state = "In lobby"
	default:
		state = ""
	}
	if state == "" {
		// Unknown loop state: a live match still carries a map plus a running
		// score or a matched party flag. Otherwise treat the row as online.
		if mapPath != "" && partyState != "CUSTOM" && (ally > 0 || enemy > 0 || partyState == "MATCHED") {
			state = "In game"
		} else {
			state = "Online"
		}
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
	// League carries its queue in gameQueueType (Ranked Solo, ARAM, ...), not
	// the Valorant queue id handled above.
	if leagueProduct(product) {
		_, packedQueue := leaguePackedInGame(priv)
		if league := leagueMode(priv, product); league != "" {
			mode = league
		}
		if packedQueue != "" {
			if qm := prettyLeague(packedQueue); qm != "" {
				mode = qm
			}
		}
		if state != "In game" && state != "In queue" && state != "In lobby" {
			mode = ""
		}
	}
	mapName = prettyMap(mapPath)
	if mapName == "Unknown map" {
		mapName = ""
	}
	if state == "In game" || state == "Agent select" {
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
	if p == "" {
		return false
	}
	k := strings.NewReplacer("_", "", "-", "", " ", "").Replace(p)
	switch k {
	case "leagueoflegends", "leagueclient", "leagueclientux", "league", "lol", "lion", "tft", "teamfighttactics":
		return true
	}
	return strings.Contains(k, "leagueoflegends") || strings.Contains(k, "leagueclient") || strings.Contains(k, "teamfighttactics")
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
	if active, _ := packedInGame(priv); active {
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

func valorantProduct(product string) bool {
	p := strings.ToLower(strings.TrimSpace(product))
	return p != "" && (p == "valorant" || strings.Contains(p, "valorant"))
}

func presenceBucket(p map[string]any) (string, string) {
	if riotMobilePresence(p) {
		return "riot", "Mobile"
	}
	product := strings.ToLower(strings.TrimSpace(str(pick(p, "product", "productName", "Product"))))
	chat := strings.ToLower(str(pick(p, "state", "show")))
	switch {
	case valorantProduct(product) || (valorantPresence(p) && !leagueClient(p)):
		return "valorant", ""
	case leagueClient(p):
		return "league", leagueStatus(p)
	case !valorantProduct(product) && leagueField(presenceDetail(p)) != nil:
		// The Riot Client sometimes labels League rows with an unexpected
		// product string (for example "lol.pvp" or a bare resource name), but
		// the presence detail still carries League's gameStatus. Treat it as
		// League so In game / In queue / In lobby are not lost.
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

func presenceValueEmpty(v any) bool {
	if v == nil {
		return true
	}
	switch t := v.(type) {
	case string:
		return strings.TrimSpace(t) == ""
	case map[string]any:
		return len(t) == 0
	case []any:
		return len(t) == 0
	}
	return false
}

func flattenPresence(p map[string]any) []map[string]any {
	games := asMap(pick(p, "games", "Games"))
	if games == nil {
		return []map[string]any{p}
	}
	parent := map[string]any{}
	for key, value := range p {
		if key == "games" || key == "Games" {
			continue
		}
		parent[key] = value
	}
	out := []map[string]any{}
	for name, raw := range games {
		child := asMap(raw)
		if child == nil {
			continue
		}
		next := map[string]any{}
		for key, value := range parent {
			next[key] = value
		}
		for key, value := range child {
			if presenceValueEmpty(value) && !presenceValueEmpty(next[key]) {
				continue
			}
			next[key] = value
		}
		if str(pick(next, "product", "productName", "Product")) == "" {
			next["product"] = name
		}
		out = append(out, next)
	}
	// Keep the top-level presence too when it carries its own product or
	// presence data: a multi-game payload can list other games while the
	// top-level row is the Valorant session.
	if (str(pick(parent, "product", "productName", "Product")) != "" || presenceBlob(parent) != nil) && !presenceValueEmpty(parent) {
		out = append(out, parent)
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
	for _, key := range []string{"private", "Private", "privateJwt", "private_jwt", "privateData"} {
		raw, ok := p[key]
		if !ok || raw == nil {
			continue
		}
		var blob map[string]any
		switch t := raw.(type) {
		case string:
			blob = decodePrivate(t)
		case map[string]any:
			blob = t
		}
		if blob == nil {
			continue
		}
		if merged == nil {
			merged = map[string]any{}
		}
		for field, value := range blob {
			current, exists := merged[field]
			if !exists || presenceValueEmpty(current) {
				merged[field] = value
			}
		}
	}
	for _, key := range []string{"packedData", "packed_data", "PackedData"} {
		packed := presenceNested(p[key])
		if packed == nil {
			continue
		}
		if merged == nil {
			merged = map[string]any{}
		}
		merged["packedData"] = packed
		break
	}
	return merged
}

// packedInGame reads Riot's packedData social blob that ships next to private.
// League of Legends and Teamfight Tactics rows often keep their match state
// only there while private carries just accountRank: activity.mode is
// game_display_name_queueId_<id>, activity.location is game_map_displayname_<n>
// and a running match adds a START_TIME progress. Without this those friends
// look plainly Online.
func packedInGame(priv map[string]any) (bool, string) {
	if priv == nil {
		return false, ""
	}
	packed := presencePacked(priv)
	if packed == nil {
		return false, ""
	}
	act := asMap(pick(packed, "activity", "Activity"))
	mode := strings.TrimSpace(str(presencePick(act, "mode", "Mode")))
	loc := strings.TrimSpace(str(presencePick(act, "location", "Location")))
	progress := asMap(pick(act, "progress", "Progress"))
	ptype := loopStateLabel(str(presencePick(progress, "type", "Type")))
	queue := packedQueueId(mode)
	phase := loopStateLabel(str(presencePick(asMap(pick(packed, "player", "Player")), "state", "State")))
	if phase == "INGAME" || phase == "INMATCH" || phase == "PLAYING" {
		return true, queue
	}
	if mode == "" && loc == "" && ptype == "" {
		return false, ""
	}
	lowMode := strings.ToLower(mode)
	lowLoc := strings.ToLower(loc)
	active := strings.HasPrefix(lowLoc, "game_map") || strings.HasPrefix(lowLoc, "game_") ||
		strings.Contains(lowMode, "game_display_name") || queue != "" ||
		ptype == "STARTTIME" || ptype == "ELAPSED" || ptype == "SCORE" || ptype == "CUSTOM"
	return active, queue
}

func leaguePackedInGame(priv map[string]any) (bool, string) {
	packed := presencePacked(priv)
	if packed == nil {
		return false, ""
	}
	act := asMap(pick(packed, "activity", "Activity"))
	mode := strings.TrimSpace(str(presencePick(act, "mode", "Mode")))
	progress := asMap(pick(act, "progress", "Progress"))
	ptype := loopStateLabel(str(presencePick(progress, "type", "Type")))
	queue := packedQueueId(mode)
	phase := loopStateLabel(str(presencePick(asMap(pick(packed, "player", "Player")), "state", "State")))
	if phase == "INGAME" || phase == "INMATCH" || phase == "PLAYING" {
		return true, queue
	}
	active := ptype == "STARTTIME" || ptype == "ELAPSED" || ptype == "SCORE" || ptype == "CUSTOM"
	return active, queue
}

func presencePacked(priv map[string]any) map[string]any {
	if priv == nil {
		return nil
	}
	if m := asMap(priv["packedData"]); m != nil {
		return m
	}
	for _, key := range []string{"packed_data", "PackedData"} {
		if m := asMap(priv[key]); m != nil {
			return m
		}
	}
	return presenceNested(priv["packedData"])
}

// packedQueueId pulls the numeric queue id out of Riot's localized activity
// mode token, for example game_display_name_queueId_1090 -> 1090.
func packedQueueId(mode string) string {
	i := strings.LastIndex(strings.ToLower(mode), "queueid_")
	if i < 0 {
		return ""
	}
	digits := ""
	for _, r := range mode[i+len("queueid_"):] {
		if r < '0' || r > '9' {
			break
		}
		digits += string(r)
	}
	return digits
}

func leagueField(priv map[string]any) any {
	if priv == nil {
		return nil
	}
	if v := presencePick(priv, "gameStatus", "GameStatus", "gameStatusString", "GameStatusString", "championSelectState", "ChampionSelectState", "champSelect", "ChampSelect"); v != nil {
		return v
	}
	for _, nest := range []string{"dat", "data", "body", "player", "private"} {
		m := asMap(priv[nest])
		if m == nil {
			// Some payloads carry "dat" as a JSON string or base64 blob.
			if s, ok := priv[nest].(string); ok {
				if decoded := decodePrivate(s); decoded != nil {
					m = decoded
				}
			}
		}
		if m != nil {
			if v := presencePick(m, "gameStatus", "GameStatus", "gameStatusString", "GameStatusString", "championSelectState", "ChampionSelectState"); v != nil {
				return v
			}
		}
	}
	return nil
}

// leagueGameLabel turns the League game status into "In game", "In queue" or
// "In lobby". Champion select counts as in game: the player is locked into a
// match. Spellings are normalised first (in_game, InGame, in-game, ...), and
// hosting statuses are lobbies, not matches.
func leagueGameLabel(priv map[string]any) string {
	status := strings.ToLower(strings.TrimSpace(str(leagueField(priv))))
	key := strings.NewReplacer("_", "", "-", "", " ", "").Replace(status)
	switch key {
	case "ingame", "inmatch", "playing", "inprogress", "started", "gamestart", "gamestarted", "reconnect", "reconnecting", "reconnected", "spectating":
		if size, _ := leagueParty(priv); size > 0 {
			if active, _ := leaguePackedInGame(priv); !active {
				return "In lobby"
			}
		}
		return "In game"
	case "championselect", "champselect", "select", "inchampionselect", "inchampselect":
		return "In game"
	case "inqueue", "queue", "queued", "matchmaking", "checkedin", "searching", "insearch":
		return "In queue"
	case "lobby", "inlobby", "party", "hosting", "hostinglobby", "hostinggame", "hostinglobbygame", "hostingparty":
		return "In lobby"
	}
	if size, _ := leagueParty(priv); size > 0 {
		return "In lobby"
	}
	return ""
}

func leaguePartyMembers(row, priv map[string]any) []string {
	members := []string{}
	seen := map[string]bool{}
	for _, source := range []map[string]any{row, priv} {
		if source == nil {
			continue
		}
		body := jsonObject(presencePick(source, "pty", "party", "Party", "partyInfo", "partyPresence"))
		if body != nil {
			for _, listKey := range []string{"summoners", "members", "partyMembers", "players", "Members", "Summoners"} {
				for _, item := range asArr(body[listKey]) {
					id := str(item)
					if m := asMap(item); m != nil {
						id = str(pick(m, "puuid", "Puuid", "PUUID", "subject", "Subject"))
					}
					id = strings.ToLower(id)
					if looksUUID(id) && !seen[id] {
						seen[id] = true
						members = append(members, id)
					}
				}
			}
		}
	}
	return members
}

func presenceState(priv map[string]any) string {
	state, _, _, _, _, _, _, _, _, _, _ := activity(priv, "", "valorant")
	return state
}

func friendFromPresence(p map[string]any, self string, icons map[int]string) (friend, string) {
	priv := presenceBlob(p)
	product := strings.ToLower(strings.TrimSpace(str(pick(p, "product", "productName", "Product"))))
	state, mode, mapName, score, idle, owner, size, max, tier, level, card := activity(priv, strings.ToLower(str(pick(p, "state", "show"))), product)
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
		Product:   product,
	}
	if leagueProduct(product) {
		person.PartySize, person.MaxParty = leagueParty(priv)
		person.partyMembers = leaguePartyMembers(p, priv)
	}
	if person.Product == "" && valorantPresence(p) {
		person.Product = "valorant"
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

func presenceRank(p map[string]any) int {
	state := strings.ToLower(str(pick(p, "state", "show")))
	product := strings.ToLower(strings.TrimSpace(str(pick(p, "product", "productName", "Product"))))
	score := 0
	if state != "offline" && state != "" {
		score = 20
	}
	switch {
	case valorantProduct(product) || product == "":
		score += 5
	case leagueProduct(product):
		if leagueClient(p) {
			score += 8
		}
	default:
		score++
	}
	// A row carrying real session state must beat a bare row for the same
	// person; otherwise a friend in a match is shown as plain online when
	// their client lists more than one presence row.
	if priv := presenceDetail(p); priv != nil {
		if str(presencePick(priv, "sessionLoopState", "SessionLoopState", "partyOwnerSessionLoopState", "PartyOwnerSessionLoopState", "queueId", "queueID", "QueueID", "gameStatus", "GameStatus", "gameQueueType", "GameQueueType", "championId", "ChampionId")) != "" {
			score += 12
		} else if str(presencePick(priv, "matchMap", "MatchMap", "partyOwnerMatchMap", "PartyOwnerMatchMap")) != "" {
			score += 4
		}
	}
	// A row whose match state lives in packedData (League / TFT) must beat the
	// bare Riot Client row for the same friend as well.
	if active, _ := packedInGame(presenceDetail(p)); active {
		score += 10
	}
	return score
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
	// TFT presence often carries both a queue family and the active set name.
	// The Riot Client shows the set (for example, "Tocker's Trials"), which is
	// more useful than the generic "TFT Ranked" queue label.
	if tft {
		gameMode := strings.TrimSpace(str(presencePick(priv, "gameMode", "GameMode")))
		if mode := prettyLeague(gameMode); mode != "" && !strings.EqualFold(mode, "TFT") {
			return mode
		}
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
	case "KIWI":
		return "ARAM: Mayhem"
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
	chat := strings.ToLower(str(pick(p, "state", "show")))
	priv := presenceDetail(p)
	// A real match, queue or lobby always wins over the idle flag: clients
	// leave isIdle set while a player is loading into or playing a game.
	if label := leagueGameLabel(priv); label != "" {
		return label
	}
	if active, _ := leaguePackedInGame(priv); active {
		return "In game"
	}
	idle, _ := presencePick(priv, "isIdle", "IsIdle").(bool)
	if chat == "away" || chat == "idle" || chat == "afk" || idle {
		return "AFK"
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
	// A friend actually playing League must show In game even when the Riot
	// Client also lists a Valorant row that is only Online (the Riot Client
	// keeps a second product row around). A live Valorant game still wins.
	league := bestPresence(rows, func(row map[string]any) bool {
		if strings.ToLower(str(pick(row, "state", "show"))) == "offline" {
			return false
		}
		bucket, _ := presenceBucket(row)
		return bucket == "league"
	})
	if league != nil {
		label := leagueStatus(league)
		leagueActive := label == "In game" || label == "In queue" || label == "In lobby" || label == "In champ select"
		valActive := false
		if valorant != nil {
			if person, _ := friendFromPresence(valorant, "", nil); person.State == "In game" || person.State == "Agent select" || person.State == "In champ select" {
				valActive = true
			}
			// A Valorant lobby row carries the party membership used for
			// party rosters, so keep it when it has a party ID.
			if presencePartyKey(valorant) != "" {
				valActive = true
			}
		}
		if leagueActive && !valActive {
			bucket, lbl := presenceBucket(league)
			return bucket, lbl, league
		}
	}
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
			member.partyMembers = append([]string(nil), prev.partyMembers...)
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
	size := num(presencePick(priv, "partySize", "PartySize", "party_size", "summonerCount", "SummonerCount", "partyMemberCount", "memberCount", "numPlayers"))
	max := num(presencePick(priv, "maxPartySize", "MaxPartySize", "max_party_size", "maxSummoners", "partyMaxSize"))
	// Riot carries the League party in "pty" (sometimes "party"), either as a
	// JSON string or as an already decoded object, with the members listed
	// under summoners/members. Count them when no partySize field is present.
	if raw := presencePick(priv, "pty", "party", "Party", "partyInfo", "partyPresence"); raw != nil {
		var body map[string]any
		switch t := raw.(type) {
		case map[string]any:
			body = t
		case string:
			body = jsonObject(t)
			if body == nil {
				body = decodePrivate(t)
			}
		}
		if body != nil {
			if n := len(asArr(pick(body, "summoners", "members", "partyMembers", "players", "Members", "Summoners"))); n > size {
				size = n
			}
			if n := num(pick(body, "partySize", "PartySize", "party_size", "summonerCount", "SummonerCount", "memberCount", "partyMemberCount", "numPlayers")); n > size {
				size = n
			}
			if n := num(pick(body, "maxPartySize", "MaxPartySize", "max_party_size", "maxSummoners", "partyMaxSize")); n > 0 {
				max = n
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
	product := str(pick(p, "product", "productName", "Product"))
	if valorantProduct(product) {
		return true
	}
	// League rows share generic field names such as queueId; they must never
	// be treated as Valorant presences.
	if leagueProduct(product) {
		return false
	}
	priv := presenceDetail(p)
	if priv == nil {
		return false
	}
	return str(presencePick(priv, "sessionLoopState", "SessionLoopState", "partyOwnerSessionLoopState", "PartyOwnerSessionLoopState", "queueId", "queueID", "QueueID")) != ""
}
