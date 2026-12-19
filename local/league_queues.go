package main

// Queue list for League mode: what the client offers right now, straight from
// /lol-game-queues/v1/queues. Cached for ten minutes and re-read when the
// client reopens. The list is static enough that a stale copy is still useful,
// so the last good answer is kept when the client closes.

import (
	"context"
	"sort"
	"strings"
	"time"
)

type leagueQueueInfo struct {
	ID           int    `json:"id"`
	Name         string `json:"name"`
	Short        string `json:"short,omitempty"`
	Description  string `json:"description,omitempty"`
	Category     string `json:"category,omitempty"`
	Type         string `json:"type,omitempty"`
	Map          string `json:"map,omitempty"`
	TeamSize     int    `json:"teamSize,omitempty"`
	Availability string `json:"availability,omitempty"`
	AramLike     bool   `json:"aramLike,omitempty"`
	Bot          bool   `json:"bot,omitempty"`
	Ranked       bool   `json:"ranked,omitempty"`
	Family       string `json:"family,omitempty"`
	Rotating     bool   `json:"rotating,omitempty"`
}

func leagueQueueRead(ctx context.Context, port, password string) []leagueQueueInfo {
	lolStore.mu.Lock()
	if lolStore.queues != nil && time.Since(lolStore.queuesAt) < 10*time.Minute {
		out := lolStore.queues
		lolStore.mu.Unlock()
		return out
	}
	lolStore.mu.Unlock()
	v, err := lolStore.get(ctx, port, password, "/lol-game-queues/v1/queues")
	if err != nil {
		lolStore.mu.Lock()
		out := lolStore.queues
		lolStore.mu.Unlock()
		if out == nil {
			return []leagueQueueInfo{}
		}
		return out
	}
	out := []leagueQueueInfo{}
	for _, raw := range asList(v) {
		m := asMap(raw)
		if m == nil {
			continue
		}
		id := asInt(m["id"])
		name := strings.TrimSpace(str(m["name"]))
		if id <= 0 || name == "" {
			continue
		}
		desc := strings.TrimSpace(str(m["description"]))
		if i := strings.Index(desc, "<br>"); i > 0 {
			desc = desc[:i]
		}
		desc = strings.TrimSpace(leagueTagRE.ReplaceAllString(desc, " "))
		typ := strings.ToUpper(strings.TrimSpace(str(m["type"])))
		cat := strings.ToUpper(strings.TrimSpace(str(m["category"])))
		q := leagueQueueInfo{
			ID: id, Name: name, Short: strings.TrimSpace(str(m["shortName"])), Description: desc,
			Category: cat, Type: typ, Availability: str(m["queueAvailability"]),
			TeamSize: asInt(m["maximumParticipantListSize"]),
		}
		if q.TeamSize == 0 {
			q.TeamSize = asInt(m["maxTeamSize"])
		}
		if n := asInt(m["mapId"]); n > 0 {
			q.Map = leagueMapName(n)
		}
		gm := str(m["gameMode"])
		q.Family = leagueModeFamily(id, gm, q.Map, name)
		q.AramLike = q.Family == modeAram || q.Family == modeBrawl
		q.Bot = strings.Contains(cat, "BOT") || strings.Contains(strings.ToLower(gm), "PRACTICE") || strings.Contains(strings.ToLower(name), "co-op")
		q.Ranked = strings.Contains(strings.ToLower(gm), "RANKED") || typ == "RANKED"
		// Rotating modes sit on Summoner's Rift but follow their own rules.
		upper := strings.ToUpper(gm + " " + typ + " " + name)
		q.Rotating = q.Family == modeRift && (strings.Contains(upper, "URF") || strings.Contains(upper, "ONEFORALL") ||
			strings.Contains(upper, "ONE FOR ALL") || strings.Contains(upper, "ULTBOOK") || strings.Contains(upper, "SPELLBOOK") ||
			strings.Contains(upper, "SWIFTPLAY") || strings.Contains(upper, "NEXUS SIEGE") || strings.Contains(upper, "DOOM BOTS") ||
			strings.Contains(upper, "ONE FOR ALL") || strings.Contains(upper, "ASCENSION") || strings.Contains(upper, "PORO") ||
			strings.Contains(upper, "BLOOD MOON") || strings.Contains(upper, "SNOW"))
		out = append(out, q)
	}
	sort.SliceStable(out, func(i, j int) bool {
		ai, aj := out[i].Availability == "Available", out[j].Availability == "Available"
		if ai != aj {
			return ai
		}
		if out[i].Bot != out[j].Bot {
			return !out[i].Bot
		}
		return out[i].ID < out[j].ID
	})
	if len(out) > 30 {
		out = out[:30]
	}
	if len(out) > 0 {
		lolStore.mu.Lock()
		lolStore.queues = out
		lolStore.queuesAt = time.Now()
		lolStore.mu.Unlock()
	}
	return out
}
