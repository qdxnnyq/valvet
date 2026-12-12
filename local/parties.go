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
	return hints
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
			dst[id] = partyHint{id: partyID, size: len(members)}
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
			dst[id] = partyHint{id: partyID, size: len(members)}
		}
	}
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
	if m == nil {
		return ""
	}
	if id := str(pick(m, "PartyID", "partyId", "PartyId", "CurrentPartyID", "currentPartyID")); looksUUID(id) {
		return strings.ToLower(id)
	}
	for key, value := range m {
		if !strings.Contains(strings.ToLower(key), "party") {
			continue
		}
		if id := str(value); looksUUID(id) {
			return strings.ToLower(id)
		}
		if child := asMap(value); child != nil {
			if id := str(pick(child, "ID", "id", "PartyID", "partyId")); looksUUID(id) {
				return strings.ToLower(id)
			}
		}
	}
	return ""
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
	raw = strings.TrimSpace(raw)
	if raw == "" {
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
	if err != nil || len(data) == 0 || data[0] != '{' {
		return nil
	}
	var out map[string]any
	if json.Unmarshal(data, &out) != nil {
		return nil
	}
	return out
}
