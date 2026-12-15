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
	"time"
)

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
