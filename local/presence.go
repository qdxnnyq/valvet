package main

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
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
