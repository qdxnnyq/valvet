package main

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

type career struct {
	HS       string
	ADR      string
	ACS      string
	Was      string
	Rank     string
	RankIcon string
	Tier     int
	Tried    time.Time
}

func withoutCurrent(was, name, tag string) string {
	current := strings.ToLower(name)
	tagged := current
	if tag != "" {
		tagged = strings.ToLower(name + "#" + tag)
	}
	var keep []string
	for _, part := range strings.Split(was, ", ") {
		low := strings.ToLower(strings.TrimSpace(part))
		if low == "" || low == current || low == tagged {
			continue
		}
		keep = append(keep, strings.TrimSpace(part))
	}
	return strings.Join(keep, ", ")
}

func (c *riotClient) decorate(players []player) {
	for i := range players {
		id := strings.ToLower(players[i].PUUID)
		if info, ok := c.career[id]; ok {
			if players[i].HS == "" {
				players[i].HS = info.HS
			}
			if players[i].ADR == "" {
				players[i].ADR = info.ADR
			}
			if players[i].ACS == "" {
				players[i].ACS = info.ACS
			}
			if players[i].Was == "" {
				players[i].Was = withoutCurrent(info.Was, players[i].Name, players[i].Tag)
			}
			if (players[i].Rank == "" || players[i].Rank == "Unranked") && info.Rank != "" {
				players[i].Rank = info.Rank
				players[i].Tier = info.Tier
				players[i].RankIcon = info.RankIcon
			}
		}
		if players[i].RankIcon == "" && players[i].Tier > 0 {
			players[i].RankIcon = c.rankIcons[players[i].Tier]
		}
	}
}

func (c *riotClient) ensureRanks(ctx context.Context) {
	if len(c.rankIcons) > 0 {
		return
	}
	defer func() {
		if len(c.rankIcons) == 0 {
			c.mu.Lock()
			if len(c.rankIcons) == 0 {
				c.rankIcons = localRankIcons()
			}
			c.mu.Unlock()
		}
	}()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://valorant-api.com/v1/competitivetiers", nil)
	if err != nil {
		return
	}
	res, err := c.remote.Do(req)
	if err != nil {
		return
	}
	defer res.Body.Close()
	var body map[string]any
	if json.NewDecoder(res.Body).Decode(&body) != nil {
		return
	}
	tables := asArr(pick(body, "data"))
	if len(tables) == 0 {
		return
	}
	latest := asMap(tables[len(tables)-1])
	icons := map[int]string{}
	for _, item := range asArr(pick(latest, "tiers")) {
		row := asMap(item)
		tier := num(pick(row, "tier"))
		icon := str(pick(row, "largeIcon"))
		if tier > 0 && icon != "" {
			icons[tier] = icon
		}
	}
	if len(icons) > 0 {
		c.rankIcons = icons
	}
}
