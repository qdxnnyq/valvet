package main

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type searchHit struct {
	Name    string `json:"name"`
	Tag     string `json:"tag"`
	PUUID   string `json:"puuid"`
	Error   string `json:"error,omitempty"`
	VTL     string `json:"vtl,omitempty"`
	Tracker string `json:"tracker,omitempty"`
}

func splitRiotID(q string) (string, string, bool) {
	q = strings.TrimSpace(q)
	i := strings.LastIndex(q, "#")
	if i <= 0 || i == len(q)-1 {
		return "", "", false
	}
	name := strings.TrimSpace(q[:i])
	tag := strings.TrimSpace(q[i+1:])
	if name == "" || tag == "" {
		return "", "", false
	}
	return name, tag, true
}

func (c *riotClient) lookupPlayer(ctx context.Context, query string) searchHit {
	name, tag, ok := splitRiotID(query)
	if !ok {
		return searchHit{Error: "Use Name#Tag"}
	}
	if n, t, id := c.knownPlayer(name, tag); id != "" {
		return searchHit{Name: n, Tag: t, PUUID: id}
	}
	port, password, err := readLockfile()
	if err == nil {
		auth := "Basic " + base64.StdEncoding.EncodeToString([]byte("riot:"+password))
		q := url.Values{}
		q.Set("gameName", name)
		q.Set("tagLine", tag)
		paths := []string{
			"/player-account/aliases/v1/lookup?" + q.Encode(),
			"/player-account/aliases/v2/lookup?" + q.Encode(),
			"/riotclient/player-account/aliases/v1/lookup?" + q.Encode(),
		}
		for _, path := range paths {
			status, payload, err := c.do(ctx, c.local, "GET", "https://127.0.0.1:"+port+path, auth, "", nil)
			if err == nil && status < 400 {
				if n, t, id := aliasFrom(payload); id != "" {
					if n == "" {
						n = name
					}
					if t == "" {
						t = tag
					}
					return searchHit{Name: n, Tag: t, PUUID: id}
				}
			}
		}
		body := []map[string]string{{"gameName": name, "tagLine": tag}}
		for _, path := range []string{"/player-account/aliases/v2/lookup", "/player-account/aliases/v1/lookup"} {
			status, payload, err := c.do(ctx, c.local, "PUT", "https://127.0.0.1:"+port+path, auth, "", body)
			if err == nil && status < 400 {
				if n, t, id := aliasFrom(payload); id != "" {
					if n == "" {
						n = name
					}
					if t == "" {
						t = tag
					}
					return searchHit{Name: n, Tag: t, PUUID: id}
				}
			}
		}
	}
	c.mu.Lock()
	sess := c.session
	c.mu.Unlock()
	if sess.access != "" {
		account := "https://api.account.riotgames.com/aliases/v1/lookup?gameName=" + url.QueryEscape(name) + "&tagLine=" + url.QueryEscape(tag)
		if status, payload, err := c.do(ctx, c.remote, "GET", account, "Bearer "+sess.access, "", nil); err == nil && status < 400 {
			if n, t, id := aliasFrom(payload); id != "" {
				if n == "" {
					n = name
				}
				if t == "" {
					t = tag
				}
				return searchHit{Name: n, Tag: t, PUUID: id}
			}
		}
	}
	hit := searchHit{Name: name, Tag: tag, Error: "No local match for " + name + "#" + tag + ". Opened the tracker page."}
	hit.VTL = "https://vtl.lol/"
	hit.Tracker = "https://tracker.gg/valorant/profile/riot/" + url.PathEscape(name+"#"+tag)
	return hit
}

func (c *riotClient) knownPlayer(name, tag string) (string, string, string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	wantN, wantT := strings.ToLower(name), strings.ToLower(tag)
	check := func(n, t, id string) (string, string, string, bool) {
		if id != "" && strings.ToLower(n) == wantN && strings.ToLower(t) == wantT {
			return n, t, id, true
		}
		return "", "", "", false
	}
	for _, person := range c.snap.Friends {
		if n, t, id, ok := check(person.Name, person.Tag, person.PUUID); ok {
			return n, t, id
		}
	}
	for _, person := range c.snap.Party {
		if n, t, id, ok := check(person.Name, person.Tag, person.PUUID); ok {
			return n, t, id
		}
	}
	for _, match := range c.recent {
		for _, person := range match.Players {
			if n, t, id, ok := check(person.Name, person.Tag, person.PUUID); ok {
				return n, t, id
			}
		}
	}
	return "", "", ""
}

func (c *riotClient) ensureBundles(ctx context.Context) {
	c.mu.Lock()
	fresh := len(c.bundleArt) > 0 && time.Since(c.bundleAt) < 12*time.Hour
	c.mu.Unlock()
	if fresh {
		return
	}
	var disk struct {
		Art   map[string]agentInfo `json:"art"`
		Notes map[string]string    `json:"notes"`
	}
	if age, ok := readCache("bundles", &disk); ok && len(disk.Art) > 0 {
		c.mu.Lock()
		if len(c.bundleArt) == 0 {
			c.bundleArt = disk.Art
			c.bundleNote = disk.Notes
			c.bundleAt = time.Now().Add(-age)
		}
		c.mu.Unlock()
		if age > 12*time.Hour {
			cacheOnce("bundles", func() {
				ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
				defer cancel()
				c.fetchBundles(ctx)
			})
		}
		return
	}
	c.fetchBundles(ctx)
}

func (c *riotClient) fetchBundles(ctx context.Context) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://valorant-api.com/v1/bundles", nil)
	if err != nil {
		return
	}
	res, err := c.remote.Do(req)
	if err != nil {
		return
	}
	defer res.Body.Close()
	payload, _ := io.ReadAll(io.LimitReader(res.Body, 8<<20))
	var body map[string]any
	if json.Unmarshal(payload, &body) != nil {
		return
	}
	next := map[string]agentInfo{}
	notes := map[string]string{}
	for _, item := range asArr(pick(body, "data")) {
		row := asMap(item)
		id := strings.ToLower(str(pick(row, "uuid")))
		icon := str(pick(row, "displayIcon"))
		if icon == "" {
			icon = str(pick(row, "verticalPromoImage"))
		}
		if id != "" {
			next[id] = agentInfo{Name: str(pick(row, "displayName")), Icon: icon}
			notes[id] = str(pick(row, "description"))
		}
	}
	if len(next) == 0 {
		return
	}
	c.mu.Lock()
	c.bundleArt = next
	c.bundleNote = notes
	c.bundleAt = time.Now()
	c.mu.Unlock()
	writeCache("bundles", map[string]any{"art": next, "notes": notes})
}

func (c *riotClient) featuredBundles(body map[string]any) []bundleView {
	c.mu.Lock()
	art := c.bundleArt
	c.mu.Unlock()
	raw := bundleRows(body)
	out := []bundleView{}
	seen := map[string]bool{}
	for _, item := range raw {
		row := asMap(item)
		if len(row) == 0 {
			continue
		}
		id := strings.ToLower(str(pick(row, "DataAssetID", "dataAssetID", "ID", "id")))
		if id != "" && seen[id] {
			continue
		}
		if id != "" {
			seen[id] = true
		}
		info := art[id]
		name := info.Name
		if name == "" {
			name = str(pick(row, "DisplayName", "displayName", "Name", "name"))
		}
		if name == "" {
			name = "Featured bundle"
		}
		icon := info.Icon
		if icon == "" && id != "" {
			icon = "https://media.valorant-api.com/bundles/" + id + "/displayicon.png"
		}
		price := vpCost(asMap(pick(row, "TotalDiscountedCost", "totalDiscountedCost")))
		was := vpCost(asMap(pick(row, "TotalBaseCost", "totalBaseCost")))
		items := c.bundleItems(row)
		for _, piece := range items {
			if price == 0 {
				price += piece.Price
			}
		}
		left := resetLabel(num(pick(row, "DurationRemainingInSeconds", "durationRemainingInSeconds")))
		if left == "" {
			featured := asMap(pick(body, "FeaturedBundle", "featuredBundle"))
			left = resetLabel(num(pick(featured, "BundleRemainingDurationInSeconds", "bundleRemainingDurationInSeconds")))
		}
		out = append(out, bundleView{Name: name, Icon: icon, Price: price, Was: was, Left: left, Items: items})
	}
	return out
}

func bundleRows(body map[string]any) []any {
	featured := asMap(pick(body, "FeaturedBundle", "featuredBundle"))
	raw := asArr(pick(featured, "Bundles", "bundles"))
	if one := asMap(pick(featured, "Bundle", "bundle")); len(one) > 0 {
		raw = append([]any{one}, raw...)
	}
	if len(asArr(pick(featured, "Items", "items"))) > 0 || str(pick(featured, "DataAssetID", "dataAssetID")) != "" {
		raw = append(raw, featured)
	}
	if len(raw) == 0 {
		if theme := asMap(pick(body, "FeaturedTheme", "featuredTheme")); len(theme) > 0 {
			raw = append(raw, theme)
		}
	}
	if arr := asArr(pick(body, "FeaturedBundle", "featuredBundle")); len(arr) > 0 {
		raw = append(raw, arr...)
	}
	if len(raw) == 0 {
		for _, plugin := range asArr(pick(body, "PluginStores", "pluginStores")) {
			row := asMap(plugin)
			offers := asMap(pick(row, "PluginOffers", "pluginOffers"))
			list := asArr(pick(offers, "StoreOffers", "storeOffers", "Offers", "offers"))
			if len(list) == 0 {
				list = asArr(pick(row, "Offers", "offers"))
			}
			if len(list) == 0 {
				continue
			}
			raw = append(raw, map[string]any{
				"DisplayName":                "Featured",
				"DurationRemainingInSeconds": num(pick(offers, "RemainingDurationInSeconds", "remainingDurationInSeconds")),
				"ItemOffers":                 list,
			})
		}
	}
	return raw
}

func (c *riotClient) bundleItems(row map[string]any) []storeItem {
	items := []storeItem{}
	seen := map[string]bool{}
	add := func(id, typeID string, cost, base int) {
		id = strings.ToLower(id)
		if id == "" || seen[id] {
			return
		}
		seen[id] = true
		name, icon := c.itemLook(id)
		if name == "" {
			name, icon = cosmeticFallback(id, typeID)
		}
		if name == "" {
			name = "Bundle item"
		}
		items = append(items, storeItem{Name: name, Icon: icon, Price: cost, Was: base})
	}
	for _, rawItem := range asArr(pick(row, "Items", "items")) {
		offer := asMap(rawItem)
		item := asMap(pick(offer, "Item", "item"))
		add(str(pick(item, "ItemID", "itemId")), str(pick(item, "ItemTypeID", "itemTypeId")), num(pick(offer, "DiscountedPrice", "discountedPrice")), num(pick(offer, "BasePrice", "basePrice")))
	}
	for _, rawOffer := range asArr(pick(row, "ItemOffers", "itemOffers")) {
		wrap := asMap(rawOffer)
		offer := asMap(pick(wrap, "Offer", "offer"))
		if len(offer) == 0 {
			offer = wrap
		}
		cost := vpCost(asMap(pick(offer, "Cost", "cost")))
		for _, reward := range asArr(pick(offer, "Rewards", "rewards")) {
			bit := asMap(reward)
			add(str(pick(bit, "ItemID", "itemId")), str(pick(bit, "ItemTypeID", "itemTypeId")), cost, cost)
			cost = 0
		}
	}
	return items
}

func (c *riotClient) ensureAct(ctx context.Context) (time.Time, time.Time) {
	if start, end, ok := knownAct(); ok {
		return start, end
	}
	now := time.Now()
	var start, end time.Time
	for _, row := range c.apiBook(ctx, "https://valorant-api.com/v1/seasons") {
		s, e := parseStamp(str(pick(row, "startTime"))), parseStamp(str(pick(row, "endTime")))
		if s.IsZero() || e.IsZero() || now.Before(s) || !now.Before(e) {
			continue
		}
		if strings.EqualFold(str(pick(row, "type")), "act") {
			start, end = s, e
			break
		}
	}
	if !start.IsZero() && end.After(start) {
		rememberAct(start, end)
	}
	return start, end
}

func (c *riotClient) actEnds(ctx context.Context) string {
	_, end := c.ensureAct(ctx)
	if end.IsZero() {
		return ""
	}
	return end.UTC().Format(time.RFC3339)
}

func (c *riotClient) activeSeason(ctx context.Context) string {
	now := time.Now()
	for id, row := range c.apiBook(ctx, "https://valorant-api.com/v1/seasons") {
		start, end := parseStamp(str(pick(row, "startTime"))), parseStamp(str(pick(row, "endTime")))
		if start.IsZero() || end.IsZero() || now.Before(start) || !now.Before(end) {
			continue
		}
		if strings.EqualFold(str(pick(row, "type")), "act") {
			return id
		}
	}
	return ""
}
