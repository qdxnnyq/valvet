package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"
)

type ability struct {
	Slot string `json:"slot"`
	Name string `json:"name"`
	Icon string `json:"icon,omitempty"`
	Desc string `json:"desc"`
}

type agentCard struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Icon      string    `json:"icon,omitempty"`
	Role      string    `json:"role"`
	Desc      string    `json:"desc"`
	Abilities []ability `json:"abilities"`
}

func aliasFrom(payload []byte) (string, string, string) {
	var body any
	if json.Unmarshal(payload, &body) != nil {
		return "", "", ""
	}
	row := asMap(body)
	if len(row) == 0 {
		if arr := asArr(body); len(arr) > 0 {
			row = asMap(arr[0])
		}
	}
	if nested := asMap(pick(row, "alias", "Alias")); len(nested) > 0 {
		row = nested
	}
	id := str(pick(row, "puuid", "Puuid", "subject", "Subject"))
	name := str(pick(row, "gameName", "GameName"))
	tag := str(pick(row, "tagLine", "TagLine"))
	return name, tag, id
}

// abilitySlotName turns Riot's internal slot keys into labels a player
// recognises from the in-game ability bar.
func abilitySlotName(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "ability1":
		return "Basic · C"
	case "ability2":
		return "Basic · Q"
	case "grenade":
		return "Signature · E"
	case "ultimate":
		return "Ultimate · X"
	case "passive":
		return "Passive"
	default:
		return cleanCopy(raw)
	}
}

func normalizeAgents(cards []agentCard) {
	for i := range cards {
		cards[i].Icon = artPath(cards[i].Icon)
		for j := range cards[i].Abilities {
			ab := &cards[i].Abilities[j]
			ab.Slot = abilitySlotName(ab.Slot)
			ab.Icon = artPath(ab.Icon)
		}
	}
}

func (c *riotClient) playableAgents(ctx context.Context) []agentCard {
	c.mu.Lock()
	if len(c.agentBook) > 0 && time.Since(c.agentBookAt) < 12*time.Hour {
		out := append([]agentCard(nil), c.agentBook...)
		c.mu.Unlock()
		return out
	}
	c.mu.Unlock()
	var disk []agentCard
	if age, ok := readCache("agents", &disk); ok && len(disk) > 0 {
		normalizeAgents(disk)
		c.mu.Lock()
		c.agentBook = disk
		c.agentBookAt = time.Now().Add(-age)
		out := append([]agentCard(nil), disk...)
		c.mu.Unlock()
		if age > 12*time.Hour {
			cacheOnce("agents", func() { c.fetchAgents(context.Background()) })
		}
		return out
	}
	return c.fetchAgents(ctx)
}

func (c *riotClient) fetchAgents(ctx context.Context) []agentCard {
	if _, ok := ctx.Deadline(); !ok {
		var cancel context.CancelFunc
		ctx, cancel = context.WithTimeout(ctx, 20*time.Second)
		defer cancel()
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://valorant-api.com/v1/agents?isPlayableCharacter=true", nil)
	if err != nil {
		return []agentCard{}
	}
	res, err := c.remote.Do(req)
	if err != nil {
		return []agentCard{}
	}
	defer res.Body.Close()
	payload, _ := io.ReadAll(io.LimitReader(res.Body, 8<<20))
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return []agentCard{}
	}
	out := []agentCard{}
	for _, item := range asArr(pick(body, "data")) {
		row := asMap(item)
		if play, ok := row["isPlayableCharacter"].(bool); ok && !play {
			continue
		}
		role := asMap(pick(row, "role"))
		card := agentCard{
			ID:   strings.ToLower(str(pick(row, "uuid"))),
			Name: str(pick(row, "displayName")),
			Icon: artPath(str(pick(row, "displayIcon"))),
			Role: str(pick(role, "displayName")),
			Desc: cleanCopy(str(pick(row, "description"))),
		}
		for _, raw := range asArr(pick(row, "abilities")) {
			ab := asMap(raw)
			card.Abilities = append(card.Abilities, ability{
				Slot: abilitySlotName(str(pick(ab, "slot"))),
				Name: str(pick(ab, "displayName")),
				Icon: artPath(str(pick(ab, "displayIcon"))),
				Desc: cleanCopy(str(pick(ab, "description"))),
			})
		}
		if card.Name != "" {
			out = append(out, card)
		}
	}
	if len(out) > 0 {
		c.mu.Lock()
		c.agentBook = out
		c.agentBookAt = time.Now()
		c.mu.Unlock()
		writeCache("agents", out)
	}
	return out
}

func cosmeticFallback(id, typeID string) (string, string) {
	id = strings.ToLower(id)
	if id == "" {
		return "", ""
	}
	switch strings.ToLower(typeID) {
	case "e7c63390-eda7-46e0-bb7a-a6abdacd2433":
		return "Skin", "https://media.valorant-api.com/weaponskinlevels/" + id + "/displayicon.png"
	case "3ad1b2b2-acdb-4524-852f-954a76ddae0a":
		return "Chroma", "https://media.valorant-api.com/weaponskinchromas/" + id + "/fullrender.png"
	case "dd3bf334-87f3-40bd-b043-682a57a8dc3a":
		return "Buddy", "https://media.valorant-api.com/buddies/" + id + "/displayicon.png"
	case "d5f120f8-ff8c-4aac-92ea-f2b5acbe9475":
		return "Spray", "https://media.valorant-api.com/sprays/" + id + "/fulltransparenticon.png"
	case "3f296c07-64c3-494c-923b-fe692a4fa1bd":
		return "Player card", cardArt(id)
	case "de7caa6b-adf7-4588-bbd1-143831e786c6":
		return "Title", ""
	default:
		return "", "https://media.valorant-api.com/weaponskinlevels/" + id + "/displayicon.png"
	}
}

var markup = regexp.MustCompile(`</?[^<>]*>`)

func cleanCopy(text string) string {
	text = markup.ReplaceAllString(text, "")
	text = strings.ReplaceAll(text, "&nbsp;", " ")
	text = strings.ReplaceAll(text, "&", "&")
	return strings.TrimSpace(text)
}
