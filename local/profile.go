package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

type borderBit struct {
	ID    string
	Start int
	Art   string
}

type cardView struct {
	Name   string         `json:"name"`
	Tag    string         `json:"tag"`
	Level  int            `json:"level"`
	Title  string         `json:"title"`
	Card   string         `json:"card"`
	Border string         `json:"border"`
	KC     int            `json:"kc"`
	Agents []masteryAgent `json:"agents"`
	Error  string         `json:"error,omitempty"`
}

func (c *riotClient) offerBook(ctx context.Context, sess riotSession) map[string]string {
	c.mu.Lock()
	if len(c.offerByItem) > 0 && time.Since(c.offerAt) < 6*time.Hour {
		out := c.offerByItem
		c.mu.Unlock()
		return out
	}
	c.mu.Unlock()
	if sess.shard == "" {
		return map[string]string{}
	}
	status, payload, err := c.remoteCall(ctx, sess, "GET", "https://pd."+sess.shard+".a.pvp.net/store/v1/offers/", nil)
	if err != nil || status >= 400 {
		return map[string]string{}
	}
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return map[string]string{}
	}
	out := map[string]string{}
	for _, item := range asArr(pick(body, "Offers", "offers")) {
		offer := asMap(item)
		oid := strings.ToLower(str(pick(offer, "OfferID", "offerId")))
		if kcCost(asMap(pick(offer, "Cost", "cost"))) == 0 || oid == "" {
			continue
		}
		for _, reward := range asArr(pick(offer, "Rewards", "rewards")) {
			id := strings.ToLower(str(pick(asMap(reward), "ItemID", "itemId")))
			if id != "" {
				out[id] = oid
			}
		}
	}
	if len(out) > 0 {
		c.mu.Lock()
		c.offerByItem = out
		c.offerAt = time.Now()
		c.mu.Unlock()
	}
	return out
}

func (c *riotClient) borderBook(ctx context.Context) []borderBit {
	c.mu.Lock()
	if len(c.borders) > 0 && time.Since(c.bordersAt) < 12*time.Hour {
		out := c.borders
		c.mu.Unlock()
		return out
	}
	c.mu.Unlock()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://valorant-api.com/v1/levelborders", nil)
	if err != nil {
		return nil
	}
	res, err := c.remote.Do(req)
	if err != nil {
		return nil
	}
	defer res.Body.Close()
	payload, _ := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return nil
	}
	out := []borderBit{}
	for _, item := range asArr(pick(body, "data")) {
		row := asMap(item)
		art := str(pick(row, "smallPlayerCardAppearance"))
		if art == "" {
			art = str(pick(row, "levelNumberAppearance"))
		}
		out = append(out, borderBit{ID: strings.ToLower(str(pick(row, "uuid"))), Start: num(pick(row, "startingLevel")), Art: art})
	}
	if len(out) > 0 {
		c.mu.Lock()
		c.borders = out
		c.bordersAt = time.Now()
		c.mu.Unlock()
	}
	return out
}

func cardHasMastery(view cardView) bool {
	for _, row := range view.Agents {
		if row.Act > 0 || row.Lifetime > 0 || row.Points > 0 {
			return true
		}
	}
	return false
}

func (c *riotClient) cardProfile(ctx context.Context) cardView {
	c.mu.Lock()
	cached := c.cardSnap
	age := time.Since(c.cardAt)
	busy := c.cardBusy
	has := !c.cardAt.IsZero() && (cached.Name != "" || cached.Level > 0 || cached.Card != "")
	c.mu.Unlock()
	// A cached card without any Agent mastery is refreshed quickly: Riot often
	// answers the mastery part a little later than the card itself.
	if has && age < 45*time.Second && (cardHasMastery(cached) || age < 8*time.Second) {
		return cached
	}
	if has && age < 45*time.Second {
		if !busy {
			go c.refreshCard()
		}
		return cached
	}
	if has {
		if !busy {
			go c.refreshCard()
		}
		return cached
	}
	return c.buildCard(ctx)
}

func (c *riotClient) refreshCard() {
	c.mu.Lock()
	if c.cardBusy {
		c.mu.Unlock()
		return
	}
	c.cardBusy = true
	c.mu.Unlock()
	defer func() {
		c.mu.Lock()
		c.cardBusy = false
		c.mu.Unlock()
	}()
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	_ = c.buildCard(ctx)
}

func (c *riotClient) buildCard(ctx context.Context) cardView {
	c.mu.Lock()
	sess := c.session
	c.mu.Unlock()
	if sess.puuid == "" {
		return cardView{Error: "Open the Riot Client first.", Agents: []masteryAgent{}}
	}
	loadout := c.loadout(ctx)
	borders := c.borderBook(ctx)
	border := ""
	var body map[string]any
	c.mu.Lock()
	raw := append([]byte(nil), c.loadoutBody...)
	c.mu.Unlock()
	if json.Unmarshal(raw, &body) == nil {
		ident := asMap(pick(body, "Identity", "identity"))
		want := strings.ToLower(str(pick(ident, "PreferredLevelBorderID", "preferredLevelBorderID")))
		for _, bit := range borders {
			if want != "" && bit.ID == want {
				border = bit.Art
			}
		}
	}
	if border == "" {
		best := -1
		for _, bit := range borders {
			if bit.Start <= loadout.Level && bit.Start >= best {
				best = bit.Start
				border = bit.Art
			}
		}
	}
	_, _, kc := c.wallet(ctx, sess)
	level := loadout.Level
	if level == 0 {
		level = c.accountXP(ctx, sess)
	}
	agents, masteryErr := c.masteryFor(ctx, sess, "")
	if agents == nil {
		agents = []masteryAgent{}
	}
	if len(agents) == 0 {
		// Keep whatever mastery was already known if this read came back empty.
		c.mu.Lock()
		if len(c.cardSnap.Agents) > 0 {
			agents = append([]masteryAgent(nil), c.cardSnap.Agents...)
			masteryErr = ""
		}
		c.mu.Unlock()
	}
	errText := loadout.Error
	if masteryErr != "" {
		errText = masteryErr
	}
	view := cardView{
		Name: sess.name, Tag: sess.tag, Level: level, Title: loadout.Title,
		Card: loadout.Card, Border: border, KC: kc, Agents: agents, Error: errText,
	}
	if view.Name != "" || view.Card != "" || view.Level > 0 {
		c.mu.Lock()
		c.cardSnap = view
		c.cardAt = time.Now()
		c.mu.Unlock()
	}
	return view
}

func (c *riotClient) buy(ctx context.Context, offerID string, price int, currency string) string {
	c.mu.Lock()
	sess := c.session
	c.mu.Unlock()
	offerID = strings.ToLower(strings.TrimSpace(offerID))
	if sess.shard == "" || sess.puuid == "" {
		return "Open Valorant first."
	}
	if offerID == "" || price <= 0 {
		return "That item can't be bought from here."
	}
	cur := "85ca954a-41f2-ce94-9b45-8ca3dd39a00d"
	if strings.EqualFold(currency, "VP") {
		cur = "85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741"
	}
	body := map[string]any{
		"offerId":            offerID,
		"purchaseCurrencyId": cur,
		"purchasePrice":      price,
		"quantity":           1,
	}
	status, payload, err := c.remoteCall(ctx, sess, "POST", "https://pd."+sess.shard+".a.pvp.net/store/v1/purchase/"+sess.puuid, body)
	if err != nil || status == 404 || status == 405 {
		status, payload, err = c.remoteCall(ctx, sess, "POST", "https://pd."+sess.shard+".a.pvp.net/store/v1/purchase", body)
	}
	if err != nil || status >= 400 {
		msg := "Couldn't buy that."
		if status > 0 {
			msg = fmt.Sprintf("Couldn't buy that (%d).", status)
		}
		text := strings.TrimSpace(string(payload))
		if text != "" && len(text) < 180 {
			msg = text
		}
		return msg
	}
	c.mu.Lock()
	c.shopAt = time.Time{}
	c.masteryAt = time.Time{}
	c.mu.Unlock()
	forgetOwnedCache()
	return ""
}
