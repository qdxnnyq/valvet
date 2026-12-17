package main

import (
	"encoding/base64"
	"encoding/json"
	"sort"
	"strconv"
	"strings"
)

func activeMatchHints(match map[string]any, players []player) map[string]partyHint {
	ids := map[string]string{}
	harvestParties(match, ids)
	hints := hintsFromIDs(ids)
	fillGroups(hints, partyHintsFrom(players))
	return tagPartySource(hints, "match")
}

func livePresencePartyIDs(presences map[string][]map[string]any) map[string]string {
	out := make(map[string]string)
	for id, rows := range presences {
		id = strings.ToLower(id)
		if !looksUUID(id) {
			continue
		}
		preferred := bestPresence(rows, func(row map[string]any) bool {
			return strings.ToLower(str(pick(row, "state", "show"))) != "offline" && valorantPresence(row)
		})
		if preferred == nil {
			continue
		}
		if partyID := partyKeyFromPresences(preferred, rows); validPartyID(partyID) {
			out[id] = partyID
		}
	}
	return out
}

func activePresencePartyHints(players []player, livePartyIDs map[string]string) map[string]partyHint {
	ids := make(map[string]string)
	for _, person := range players {
		id := strings.ToLower(person.PUUID)
		if !looksUUID(id) {
			continue
		}
		if partyID := livePartyIDs[id]; validPartyID(partyID) {
			ids[id] = strings.ToLower(partyID)
		}
	}
	return tagPartySource(groupsOf(hintsFromIDs(ids)), "presence")
}

// partyEvidenceName summarizes how many players got their party label from
// each evidence source. It contains counts only, never player IDs, and only
// counts sources that are present so diagnostic lines stay short.
func partyEvidenceName(counts map[string]int) string {
	keys := make([]string, 0, len(counts))
	for key, n := range counts {
		if n > 0 {
			keys = append(keys, key)
		}
	}
	sort.Strings(keys)
	parts := make([]string, 0, len(keys))
	for _, key := range keys {
		parts = append(parts, key+"="+strconv.Itoa(counts[key]))
	}
	if len(parts) == 0 {
		return "none"
	}
	return strings.Join(parts, ",")
}

// isWeakPartyHint reports whether a hint came from unverified match or token
// document fields rather than live presence, local Riot Client state, saved
// evidence or a Riot lookup. Weak hints may be filled in as a fallback but
// must never block a fresh lookup.
func isWeakPartyHint(hint partyHint) bool {
	return hint.src == "" || hint.src == "match"
}

// tagPartySource records which evidence established hints that do not already
// carry a source, so the first (strongest) evidence keeps ownership.
func tagPartySource(hints map[string]partyHint, source string) map[string]partyHint {
	for id, hint := range hints {
		if hint.src == "" {
			hint.src = source
			hints[id] = hint
		}
	}
	return hints
}

func addCurrentPartyIDs(dst map[string]string, members []friend, partyID string) {
	if dst == nil || !validPartyID(partyID) {
		return
	}
	for _, member := range members {
		id := strings.ToLower(member.PUUID)
		if looksUUID(id) {
			dst[id] = strings.ToLower(partyID)
		}
	}
}

func clonePartyHints(in map[string]partyHint) map[string]partyHint {
	out := make(map[string]partyHint, len(in))
	for id, hint := range in {
		out[id] = hint
	}
	return out
}

func cloneStringMap(in map[string]string) map[string]string {
	out := make(map[string]string, len(in))
	for key, value := range in {
		out[key] = value
	}
	return out
}

func sharedHints(in map[string]partyHint) map[string]partyHint {
	count := map[string]int{}
	for _, hint := range in {
		if hint.id != "" {
			count[hint.id]++
		}
	}
	out := map[string]partyHint{}
	for id, hint := range in {
		if count[hint.id] >= 2 {
			out[id] = hint
		}
	}
	return out
}

func groupsOf(in map[string]partyHint) map[string]partyHint {
	count := map[string]int{}
	for _, hint := range in {
		if hint.id != "" {
			count[hint.id]++
		}
	}
	out := map[string]partyHint{}
	for id, hint := range in {
		n := count[hint.id]
		if n >= 2 && n <= 5 {
			out[id] = hint
		}
	}
	return out
}

func overlayParties(dst, src map[string]partyHint) {
	if dst == nil || len(src) == 0 {
		return
	}
	src = groupsOf(src)
	byID := map[string][]string{}
	for id, hint := range src {
		if hint.id == "" {
			continue
		}
		byID[hint.id] = append(byID[hint.id], id)
	}
	for partyID, members := range byID {
		if len(members) < 2 || len(members) > 5 {
			continue
		}
		for _, id := range members {
			source := src[id].src
			if prev := dst[id]; prev.id == partyID && prev.src != "" {
				source = prev.src
			}
			dst[id] = partyHint{id: partyID, size: len(members), src: source}
		}
	}
}

func fillGroups(dst, src map[string]partyHint) {
	if dst == nil || len(src) == 0 {
		return
	}
	src = groupsOf(src)
	byID := map[string][]string{}
	for id, hint := range src {
		byID[hint.id] = append(byID[hint.id], id)
	}
	for partyID, members := range byID {
		blocked := false
		for _, id := range members {
			if prev := dst[id]; prev.id != "" && prev.id != partyID {
				blocked = true
				break
			}
		}
		if blocked {
			continue
		}
		for _, id := range members {
			source := src[id].src
			if prev := dst[id]; prev.id == partyID && prev.src != "" {
				source = prev.src
			}
			dst[id] = partyHint{id: partyID, size: len(members), src: source}
		}
	}
}

// fillStrong merges src as stronger evidence than any weak match/token hint
// already in dst. Members that already carry different non-weak evidence are
// dropped from their src group, and weak hints that only block a src group are
// cleared first. Groups left smaller than two are ignored.
func fillStrong(dst, src map[string]partyHint, source string) {
	if dst == nil || len(src) == 0 {
		return
	}
	src = groupsOf(src)
	if len(src) == 0 {
		return
	}
	pruned := make(map[string]partyHint, len(src))
	for id, hint := range src {
		if prev := dst[id]; prev.id != "" && prev.id != hint.id && !isWeakPartyHint(prev) {
			continue
		}
		pruned[id] = hint
	}
	pruned = groupsOf(pruned)
	if len(pruned) == 0 {
		return
	}
	for id := range pruned {
		if prev := dst[id]; prev.id != "" && isWeakPartyHint(prev) {
			delete(dst, id)
		}
	}
	fillGroups(dst, tagPartySource(pruned, source))
}

func stackHints(nowTeam map[string]string, groups [][]string) map[string]partyHint {
	taken := map[string]bool{}
	out := map[string]partyHint{}
	n := 0
	for _, group := range groups {
		seen := map[string]bool{}
		list := []string{}
		team := ""
		ok := true
		for _, raw := range group {
			id := strings.ToLower(raw)
			if id == "" || seen[id] || taken[id] {
				ok = false
				break
			}
			if nowTeam != nil {
				if nowTeam[id] == "" || (team != "" && nowTeam[id] != team) {
					ok = false
					break
				}
				team = nowTeam[id]
			}
			seen[id] = true
			list = append(list, id)
		}
		if !ok || len(list) < 2 || len(list) > 5 {
			continue
		}
		n++
		label := "stack-" + strconv.Itoa(n)
		for _, id := range list {
			taken[id] = true
			out[id] = partyHint{id: label, size: len(list)}
		}
	}
	return out
}

func markParties(players []player, hints map[string]partyHint) {
	groups := map[string][]int{}
	for i, p := range players {
		hint, ok := hints[strings.ToLower(p.PUUID)]
		if !ok || hint.id == "" {
			continue
		}
		groups[hint.id] = append(groups[hint.id], i)
	}
	ids := make([]string, 0, len(groups))
	for id, idxs := range groups {
		if len(idxs) < 2 || len(idxs) > 5 {
			continue
		}
		ids = append(ids, id)
	}
	sort.Slice(ids, func(i, j int) bool {
		you := func(id string) bool {
			for _, idx := range groups[id] {
				if players[idx].You {
					return true
				}
			}
			return false
		}
		if you(ids[i]) != you(ids[j]) {
			return you(ids[i])
		}
		return ids[i] < ids[j]
	})
	for n, id := range ids {
		label := strconv.Itoa(n + 1)
		if n < 26 {
			label = string(rune('A' + n))
		}
		for _, i := range groups[id] {
			players[i].Party = label
			players[i].PartyN = len(groups[id])
		}
	}
}

func markActiveParties(players []player, hints map[string]partyHint) {
	markParties(players, hints)
	for i := range players {
		if players[i].Party == "" {
			players[i].Party = "?"
			players[i].PartyN = 0
		}
	}
}

func applyPartyHintsToMatch(match *recentMatch, hints map[string]partyHint) bool {
	if match == nil {
		return false
	}
	grouped := groupsOf(hints)
	members := map[string]int{}
	for _, player := range match.Players {
		if hint, ok := grouped[strings.ToLower(player.PUUID)]; ok {
			members[hint.id]++
		}
	}
	for _, count := range members {
		if count >= 2 && count <= 5 {
			previous := make([]string, len(match.Players))
			for i := range match.Players {
				previous[i] = match.Players[i].Party
			}
			wasKnown := match.KnownParty
			markParties(match.Players, grouped)
			match.KnownParty = true
			if !wasKnown {
				return true
			}
			for i := range match.Players {
				if previous[i] != match.Players[i].Party {
					return true
				}
			}
			return false
		}
	}
	return false
}

func harvestParties(node any, acc map[string]string) {
	switch n := node.(type) {
	case []any:
		for _, item := range n {
			harvestParties(item, acc)
		}
	case map[string]any:
		id := strings.ToLower(playerID(n))
		if !looksUUID(id) {
			id = strings.ToLower(str(pick(n, "Subject", "subject", "puuid", "PUUID")))
		}
		if party := partyKey(n); looksUUID(id) && party != "" {
			acc[id] = party
		}
		for _, value := range n {
			switch child := value.(type) {
			case map[string]any, []any:
				harvestParties(child, acc)
			}
		}
	}
}

func hintsFromIDs(ids map[string]string) map[string]partyHint {
	out := map[string]partyHint{}
	for id, party := range ids {
		if party != "" {
			out[id] = partyHint{id: strings.ToLower(party)}
		}
	}
	return sharedHints(out)
}

func partyKey(m map[string]any) string {
	if id, _ := findParty(m); validPartyID(id) {
		return strings.ToLower(id)
	}
	return ""
}

func partyFields(m map[string]any) (string, int) {
	if m == nil {
		return "", 0
	}
	id := str(pick(m, "partyId", "partyID", "PartyID", "PartyId", "CurrentPartyID", "CurrentPartyId", "currentPartyID", "currentPartyId", "party_id"))
	if !validPartyID(id) {
		party := pick(m, "Party", "party", "CurrentParty", "currentParty")
		id = str(party)
		if !validPartyID(id) {
			id = str(pick(asMap(party), "ID", "id", "PartyID", "PartyId", "partyID", "partyId"))
		}
	}
	if !validPartyID(id) {
		return "", 0
	}
	return strings.ToLower(id), num(pick(m, "partySize", "PartySize", "party_size"))
}

func jsonObject(v any) map[string]any {
	if m := asMap(v); m != nil {
		return m
	}
	s, ok := v.(string)
	if !ok {
		return nil
	}
	s = strings.TrimSpace(s)
	if s == "" {
		return nil
	}
	if strings.HasPrefix(s, "{") {
		var out map[string]any
		if json.Unmarshal([]byte(s), &out) == nil {
			return out
		}
	}
	return decodePrivate(s)
}

func findParty(v any) (string, int) {
	if m := jsonObject(v); m != nil {
		for _, key := range []string{"partyPresenceData", "PartyPresenceData"} {
			if id, size := partyFields(jsonObject(m[key])); id != "" {
				return id, size
			}
		}
	}
	return walkParty(v)
}

func walkParty(v any) (string, int) {
	if m := jsonObject(v); m != nil {
		if id, size := partyFields(m); id != "" {
			return id, size
		}
		for _, child := range m {
			if id, size := walkParty(child); id != "" {
				return id, size
			}
		}
	}
	if arr := asArr(v); len(arr) > 0 {
		for _, child := range arr {
			if id, size := walkParty(child); id != "" {
				return id, size
			}
		}
	}
	return "", 0
}

func validPartyID(id string) bool {
	id = strings.TrimSpace(id)
	return looksUUID(id) && !strings.EqualFold(id, "00000000-0000-0000-0000-000000000000")
}

func forceParty(dst map[string]partyHint, partyID string, members []string, roster map[string]bool) {
	if dst == nil || partyID == "" {
		return
	}
	partyID = strings.ToLower(partyID)
	in := make([]string, 0, len(members))
	seen := map[string]bool{}
	for _, id := range members {
		id = strings.ToLower(id)
		if !looksUUID(id) || !roster[id] || seen[id] {
			continue
		}
		seen[id] = true
		in = append(in, id)
	}
	free := make([]string, 0, len(in))
	for _, id := range in {
		if prev := dst[id]; prev.id != "" && prev.id != partyID {
			continue
		}
		free = append(free, id)
	}
	if len(free) < 2 || len(free) > 5 {
		return
	}
	for _, id := range free {
		source := "lookup"
		if prev := dst[id]; prev.id == partyID && prev.src != "" {
			source = prev.src
		}
		dst[id] = partyHint{id: partyID, size: len(free), src: source}
	}
}

func pinMembers(dst map[string]partyHint, partyID string, members []string, roster map[string]bool) {
	if dst == nil || partyID == "" {
		return
	}
	partyID = strings.ToLower(partyID)
	in := make([]string, 0, len(members))
	seen := map[string]bool{}
	for _, id := range members {
		id = strings.ToLower(id)
		if !looksUUID(id) || !roster[id] || seen[id] {
			continue
		}
		if prev := dst[id]; prev.id != "" && prev.id != partyID {
			continue
		}
		seen[id] = true
		in = append(in, id)
	}
	if len(in) < 2 || len(in) > 5 {
		return
	}
	for _, id := range in {
		source := "lookup"
		if prev := dst[id]; prev.id == partyID && prev.src != "" {
			source = prev.src
		}
		dst[id] = partyHint{id: partyID, size: len(in), src: source}
	}
}

func partyMemberIDs(body map[string]any) []string {
	if body == nil {
		return nil
	}
	rows := asArr(pick(body, "Members", "members"))
	if len(rows) == 0 {
		return nil
	}
	out := make([]string, 0, len(rows))
	for _, item := range rows {
		row := asMap(item)
		id := strings.ToLower(str(pick(row, "Subject", "subject", "puuid", "PUUID")))
		if looksUUID(id) {
			out = append(out, id)
		}
	}
	return out
}

func partyHintsFrom(players []player) map[string]partyHint {
	hints := map[string]partyHint{}
	for _, p := range players {
		if p.PUUID == "" || p.PartyID == "" {
			continue
		}
		hints[strings.ToLower(p.PUUID)] = partyHint{id: strings.ToLower(p.PartyID)}
	}
	return hints
}

func decodePrivate(raw string) map[string]any {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil
	}
	if strings.HasPrefix(raw, "\"") && strings.HasSuffix(raw, "\"") {
		var unquoted string
		if json.Unmarshal([]byte(raw), &unquoted) == nil && strings.TrimSpace(unquoted) != "" {
			raw = strings.TrimSpace(unquoted)
		}
	}
	if strings.HasPrefix(raw, "{") {
		var out map[string]any
		if json.Unmarshal([]byte(raw), &out) == nil {
			return out
		}
	}
	if strings.Count(raw, ".") >= 2 {
		parts := strings.Split(raw, ".")
		order := []int{}
		if len(parts) > 1 {
			order = append(order, 1)
		}
		for i := range parts {
			if i != 1 {
				order = append(order, i)
			}
		}
		for _, i := range order {
			if m := decodeB64JSON(parts[i]); m != nil {
				return m
			}
		}
	}
	return decodeB64JSON(raw)
}

func decodeB64JSON(raw string) map[string]any {
	return decodeB64JSONDepth(raw, 0)
}

func decodeB64JSONDepth(raw string, depth int) map[string]any {
	raw = strings.TrimSpace(raw)
	if raw == "" || depth > 2 {
		return nil
	}
	var data []byte
	var err error
	padded := raw
	if m := len(padded) % 4; m != 0 {
		padded += strings.Repeat("=", 4-m)
	}
	for _, dec := range []*base64.Encoding{base64.RawURLEncoding, base64.URLEncoding, base64.RawStdEncoding, base64.StdEncoding} {
		data, err = dec.DecodeString(raw)
		if err == nil {
			break
		}
		data, err = dec.DecodeString(padded)
		if err == nil {
			break
		}
	}
	if err != nil || len(data) == 0 {
		return nil
	}
	if data[0] == '"' {
		// Some clients double-encode the presence payload as a quoted string.
		var inner string
		if json.Unmarshal(data, &inner) == nil && strings.TrimSpace(inner) != "" && strings.TrimSpace(inner) != raw {
			return decodeB64JSONDepth(strings.TrimSpace(inner), depth+1)
		}
		return nil
	}
	if data[0] != '{' {
		return nil
	}
	var out map[string]any
	if json.Unmarshal(data, &out) != nil {
		return nil
	}
	return out
}
