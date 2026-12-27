package main

// League endpoints that are loaded on demand rather than in the live
// snapshot: store, collection, Clash, replays on disk, champion builds from
// saved games, and proxied game-data images (icons, skin tiles, runes).

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

type leagueSale struct {
	ID       int    `json:"id"`
	Name     string `json:"name"`
	Kind     string `json:"kind,omitempty"`
	Champion string `json:"champion,omitempty"`
	Price    int    `json:"price"`
	Original int    `json:"original,omitempty"`
	Discount int    `json:"discount,omitempty"`
	Ends     string `json:"ends,omitempty"`
	Tile     string `json:"tile,omitempty"`
}

type leagueLootRow struct {
	Name   string `json:"name"`
	Type   string `json:"type,omitempty"`
	Rarity string `json:"rarity,omitempty"`
	Count  int    `json:"count"`
	Value  int    `json:"value,omitempty"`
	Desc   string `json:"desc,omitempty"`
	Tile   string `json:"tile,omitempty"`
}

// leagueFlairItem is one owned League collectible (emote, ward skin or
// chroma) shown on the Collection page instead of Valorant sprays and flex.
type leagueFlairItem struct {
	ID         string `json:"id,omitempty"`
	Name       string `json:"name"`
	Type       string `json:"type,omitempty"`
	Rarity     string `json:"rarity,omitempty"`
	Icon       string `json:"icon,omitempty"`
	Champion   string `json:"champion,omitempty"`
	ChampionID int    `json:"championId,omitempty"`
}

// leagueSkinCard is one skin in a champion's wardrobe, owned or not, with
// Data Dragon splash art so it keeps loading without the League client.
type leagueSkinCard struct {
	ID     int    `json:"id"`
	Num    int    `json:"num"`
	Name   string `json:"name"`
	Rarity string `json:"rarity,omitempty"`
	Owned  bool   `json:"owned,omitempty"`
	Base   bool   `json:"base,omitempty"`
	Art    string `json:"art,omitempty"`
}

type leagueStoreInfo struct {
	OK           bool            `json:"ok"`
	Error        string          `json:"error,omitempty"`
	Stale        bool            `json:"stale,omitempty"`
	CachedAt     string          `json:"cachedAt,omitempty"`
	RP           int             `json:"rp"`
	BlueEssence  int             `json:"blueEssence"`
	Sales        []leagueSale    `json:"sales"`
	Loot         []leagueLootRow `json:"loot"`
	Chests       int             `json:"chests"`
	Keys         int             `json:"keys"`
	SkinPerms    int             `json:"skinPerms"`
	ChampPerms   int             `json:"champPerms"`
	Orange       int             `json:"orangeEssence"`
	Mythic       int             `json:"mythicEssence"`
	EventTokens  int             `json:"eventTokens"`
	ChampionBlue int             `json:"championBlue"` // blue essence value of champion shards
}

type leagueCollection struct {
	OK          bool                        `json:"ok"`
	Error       string                      `json:"error,omitempty"`
	Stale       bool                        `json:"stale,omitempty"`
	CachedAt    string                      `json:"cachedAt,omitempty"`
	Champions   []leagueCollChamp           `json:"champions"`
	Skins       []leagueOwnedSkin           `json:"skins"`
	ChampSkins  map[string][]leagueSkinCard `json:"champSkins,omitempty"`
	Emotes      []leagueFlairItem           `json:"emotes,omitempty"`
	Wards       []leagueFlairItem           `json:"wards,omitempty"`
	Chromas     []leagueFlairItem           `json:"chromas,omitempty"`
	OwnedChamps int                         `json:"ownedChamps"`
	TotalChamps int                         `json:"totalChamps"`
	OwnedSkins  int                         `json:"ownedSkins"`
	TotalSkins  int                         `json:"totalSkins"`
	RunePages   []leagueRunePage            `json:"runePages,omitempty"`
}

// leagueStoreCached returns the last saved store read after the League client
// closes, marked stale with the time it was saved.
func leagueStoreCached(msg string) leagueStoreInfo {
	var saved leagueStoreInfo
	at, ok := leagueSideLoad("store", &saved)
	if !ok || !saved.OK {
		return leagueStoreInfo{Error: msg, Sales: []leagueSale{}, Loot: []leagueLootRow{}}
	}
	saved.Stale, saved.CachedAt, saved.Error = true, at, ""
	if saved.Sales == nil {
		saved.Sales = []leagueSale{}
	}
	if saved.Loot == nil {
		saved.Loot = []leagueLootRow{}
	}
	return saved
}

// leagueCollectionCached is leagueStoreCached for the Collection page.
func leagueCollectionCached(msg string) leagueCollection {
	var saved leagueCollection
	at, ok := leagueSideLoad("collection", &saved)
	hasData := len(saved.Champions) > 0 || len(saved.ChampSkins) > 0 || len(saved.Emotes) > 0 || len(saved.Wards) > 0 || len(saved.Chromas) > 0
	if !ok || !saved.OK || !hasData {
		return leagueCollection{Error: msg, Champions: []leagueCollChamp{}, Skins: []leagueOwnedSkin{}}
	}
	saved.Stale, saved.CachedAt, saved.Error = true, at, ""
	if saved.Champions == nil {
		saved.Champions = []leagueCollChamp{}
	}
	if saved.Skins == nil {
		saved.Skins = []leagueOwnedSkin{}
	}
	return saved
}

// leagueSkinCards builds every champion's full skin list from the client's
// skin catalog, with Data Dragon splash art for each. The champion key is the
// numeric champion id as text, matching the "champ-<id>" wardrobe ids.
func leagueSkinCards(ctx context.Context, catalog map[int]leagueOwnedSkin, champs map[int]leagueChampion, owned map[int]bool) map[string][]leagueSkinCard {
	out := map[string][]leagueSkinCard{}
	ids := make([]int, 0, len(catalog))
	for id := range catalog {
		ids = append(ids, id)
	}
	sort.Ints(ids)
	for _, id := range ids {
		sk := catalog[id]
		if sk.ChampionID <= 0 || sk.Name == "" {
			continue
		}
		num := id % 1000
		if num <= 0 {
			num = 1
		}
		alias := ""
		if c, ok := champs[sk.ChampionID]; ok {
			alias = c.Alias
		}
		card := leagueSkinCard{
			ID: id, Num: num, Name: sk.Name, Rarity: sk.Rarity,
			Owned: owned[id] && !sk.Base, Base: sk.Base,
			Art: leagueDDChampArt(ctx, alias, "splash", num),
		}
		if card.Art == "" && sk.Splash != "" {
			card.Art = leagueAssetPath(sk.Splash)
		}
		key := strconv.Itoa(sk.ChampionID)
		out[key] = append(out[key], card)
	}
	return out
}

// leagueFlairAsset turns a client asset path into the app-proxied URL.
func leagueFlairAsset(p string) string {
	p = strings.TrimSpace(p)
	if p == "" || strings.Contains(p, "..") {
		return ""
	}
	if !strings.HasPrefix(p, "/lol-game-data/assets/") {
		if strings.HasPrefix(p, "/") {
			p = "/lol-game-data/assets" + p
		} else {
			p = "/lol-game-data/assets/" + p
		}
	}
	if len(p) > 290 {
		return ""
	}
	return leagueAssetPath(p)
}

// lolInventoryRows normalises the shapes the client's inventory endpoints
// answer with: a plain list, a list wrapped in an object, or a map keyed by
// item id.
func lolInventoryRows(v any) []map[string]any {
	out := []map[string]any{}
	if m, ok := v.(map[string]any); ok {
		for _, k := range []string{"data", "inventory", "items", "inventoryItems"} {
			if list, ok := m[k]; ok {
				for _, raw := range asList(list) {
					if row := asMap(raw); row != nil {
						out = append(out, row)
					}
				}
				if len(out) > 0 {
					return out
				}
			}
		}
		for _, raw := range m {
			if row := asMap(raw); row != nil {
				out = append(out, row)
			}
		}
		return out
	}
	for _, raw := range asList(v) {
		if row := asMap(raw); row != nil {
			out = append(out, row)
		}
	}
	return out
}

// lolInventoryOwned says whether an inventory entry is actually owned. The
// client marks unowned entries with ownershipType NONE or ownership.owned
// false; entries that carry neither are kept.
func lolInventoryOwned(m map[string]any) bool {
	if m == nil {
		return false
	}
	if strings.EqualFold(strings.TrimSpace(str(m["ownershipType"])), "NONE") {
		return false
	}
	if own := asMap(m["ownership"]); own != nil {
		if v, ok := own["owned"]; ok && v != true {
			return false
		}
	}
	return true
}

// lolFirstAsset returns the first of the given fields that holds an asset path.
func lolFirstAsset(m map[string]any, keys ...string) string {
	for _, k := range keys {
		if p := leagueFlairAsset(str(m[k])); p != "" {
			return p
		}
	}
	return ""
}

// lolChromaName builds "Champion — Skin · Chroma" from whatever parts the
// client gave us, without repeating the skin name twice.
func lolChromaName(champName, skinName, chromaName string) string {
	name := chromaName
	if name == "" {
		name = skinName + " Chroma"
	} else if skinName != "" && !strings.Contains(strings.ToLower(name), strings.ToLower(skinName)) {
		name = skinName + " · " + name
	}
	if champName != "" {
		name = champName + " — " + name
	}
	return name
}

// lolOwnedEmotes reads the emote inventory (both endpoint shapes) and joins
// it with the game-data emote catalog for names and icons.
func lolOwnedEmotes(ctx context.Context, port, password string) (out []leagueFlairItem) {
	var list []map[string]any
	if v, err := lolStore.get(ctx, port, password, "/lol-inventory/v1/inventory/emotes"); err == nil {
		list = lolInventoryRows(v)
	}
	if len(list) == 0 {
		if v, err := lolStore.get(ctx, port, password, "/lol-inventory/v1/inventory?inventoryTypes=EMOTE"); err == nil {
			list = lolInventoryRows(v)
		}
	}
	names := map[int]string{}
	icons := map[int]string{}
	if cat, err := lolStore.get(ctx, port, password, "/lol-game-data/assets/v1/summoner-emotes.json"); err == nil {
		for _, raw := range asList(cat) {
			m := asMap(raw)
			if m == nil {
				continue
			}
			id := asInt(m["id"])
			if id <= 0 {
				continue
			}
			names[id] = strings.TrimSpace(str(m["name"]))
			if p := lolFirstAsset(m, "inventoryIcon", "iconPath", "icon", "image"); p != "" {
				icons[id] = p
			}
		}
	}
	seen := map[int]bool{}
	for _, m := range list {
		id := asInt(m["itemId"])
		if id <= 0 {
			id = asInt(m["id"])
		}
		if id <= 0 || seen[id] || !lolInventoryOwned(m) {
			continue
		}
		seen[id] = true
		name := names[id]
		if name == "" {
			name = strings.TrimSpace(str(m["name"]))
		}
		if name == "" {
			name = "Emote " + strconv.Itoa(id)
		}
		icon := lolFirstAsset(m, "inventoryIcon", "iconPath", "tilePath")
		if icon == "" {
			icon = icons[id]
		}
		out = append(out, leagueFlairItem{ID: strconv.Itoa(id), Name: name, Type: "EMOTE", Icon: icon})
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

// lolOwnedWards reads the owned ward skins: first from the collection
// endpoint, then from the ward-skin inventory joined with the game-data
// ward-skin catalog (which carries the name and image).
func lolOwnedWards(ctx context.Context, port, password string, summonerID int) (out []leagueFlairItem) {
	catalogName := map[int]string{}
	catalogIcon := map[int]string{}
	if cat, err := lolStore.get(ctx, port, password, "/lol-game-data/assets/v1/ward-skins.json"); err == nil {
		for _, raw := range asList(cat) {
			m := asMap(raw)
			if m == nil {
				continue
			}
			id := asInt(m["id"])
			if id <= 0 {
				continue
			}
			catalogName[id] = strings.TrimSpace(str(m["name"]))
			if p := lolFirstAsset(m, "wardImagePath", "tilePath", "splashPath", "image"); p != "" {
				catalogIcon[id] = p
			}
		}
	}
	seen := map[int]bool{}
	add := func(list []map[string]any) {
		for _, m := range list {
			id := asInt(m["id"])
			if id <= 0 {
				id = asInt(m["itemId"])
			}
			if id <= 0 || seen[id] || !lolInventoryOwned(m) {
				continue
			}
			seen[id] = true
			name := strings.TrimSpace(str(m["name"]))
			if name == "" {
				name = catalogName[id]
			}
			if name == "" {
				name = "Ward skin " + strconv.Itoa(id)
			}
			icon := lolFirstAsset(m, "wardImagePath", "tilePath", "splashPath")
			if icon == "" {
				icon = catalogIcon[id]
			}
			out = append(out, leagueFlairItem{ID: strconv.Itoa(id), Name: name, Type: "WARD_SKIN", Icon: icon})
		}
	}
	if summonerID > 0 {
		path := fmt.Sprintf("/lol-collections/v1/inventories/%d/ward-skins", summonerID)
		if v, err := lolStore.get(ctx, port, password, path); err == nil {
			add(lolInventoryRows(v))
		}
	}
	if len(out) == 0 {
		if v, err := lolStore.get(ctx, port, password, "/lol-inventory/v1/inventory?inventoryTypes=WARD_SKIN"); err == nil {
			add(lolInventoryRows(v))
		}
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

// lolInventoryChromas picks the owned chromas out of the champion inventory:
// every owned skin lists the chromas the player owns right on it.
func lolInventoryChromas(ctx context.Context, port, password string, summonerID int, champs map[int]leagueChampion) (out []leagueFlairItem) {
	if summonerID <= 0 {
		return nil
	}
	v, err := lolStore.get(ctx, port, password, fmt.Sprintf("/lol-champions/v1/inventories/%d/champions", summonerID))
	if err != nil {
		return nil
	}
	seen := map[int]bool{}
	for _, craw := range asList(v) {
		c := asMap(craw)
		if c == nil {
			continue
		}
		cid := asInt(c["id"])
		champName := strings.TrimSpace(str(c["name"]))
		if champName == "" {
			if ch, ok := champs[cid]; ok {
				champName = ch.Name
			}
		}
		for _, sraw := range asList(c["skins"]) {
			sk := asMap(sraw)
			if sk == nil {
				continue
			}
			skinName := strings.TrimSpace(str(sk["name"]))
			for _, hraw := range asList(sk["chromas"]) {
				ch := asMap(hraw)
				if ch == nil {
					continue
				}
				id := asInt(ch["id"])
				if id <= 0 || seen[id] || !lolInventoryOwned(ch) {
					continue
				}
				seen[id] = true
				icon := lolFirstAsset(ch, "chromaPath", "tilePath", "splashPath")
				out = append(out, leagueFlairItem{ID: strconv.Itoa(id), Name: lolChromaName(champName, skinName, strings.TrimSpace(str(ch["name"]))), Type: "CHROMA", Icon: icon, Champion: champName, ChampionID: cid})
			}
		}
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

// leagueFlairFromClient collects the emotes, ward skins and chromas you own
// from the client's real collection endpoints: the emote inventory, the ward
// skin collection and inventory, and the chromas on owned skins. The loot tab
// does not list owned collectibles, so it is only a fallback.
func leagueFlairFromClient(ctx context.Context, port, password string, summonerID int, catalog map[int]leagueOwnedSkin, champs map[int]leagueChampion, owned map[int]bool) (emotes, wards, chromas []leagueFlairItem) {
	// Emotes, wards and the chroma inventory are independent reads: fetch
	// them side by side so the slower chroma fan-out gets the full request
	// budget instead of whatever is left after the other two.
	var wg sync.WaitGroup
	wg.Add(3)
	go func() { defer wg.Done(); emotes = lolOwnedEmotes(ctx, port, password) }()
	go func() { defer wg.Done(); wards = lolOwnedWards(ctx, port, password, summonerID) }()
	go func() { defer wg.Done(); chromas = lolInventoryChromas(ctx, port, password, summonerID, champs) }()
	wg.Wait()
	// Chromas: ask for each owned non-base skin (capped, a few at a time).
	// When the inventory already listed chromas this only tops them up.
	if summonerID > 0 {
		type skinRef struct {
			champID int
			skinID  int
			skin    string
		}
		capRefs := 48
		if len(chromas) > 0 {
			capRefs = 12
		}
		refs := make([]skinRef, 0, capRefs)
		ownedIDs := make([]int, 0, len(owned))
		for id := range owned {
			ownedIDs = append(ownedIDs, id)
		}
		sort.Ints(ownedIDs)
		for _, id := range ownedIDs {
			sk, ok := catalog[id]
			if !ok || sk.ChampionID <= 0 || sk.Base || id%1000 == 0 {
				continue
			}
			refs = append(refs, skinRef{champID: sk.ChampionID, skinID: id, skin: sk.Name})
			if len(refs) >= capRefs {
				break
			}
		}
		type chromaRes struct {
			idx  int
			rows []leagueFlairItem
		}
		jobs := make(chan int)
		results := make(chan chromaRes, len(refs))
		workers := 6
		if len(refs) < workers {
			workers = len(refs)
		}
		for w := 0; w < workers; w++ {
			go func() {
				for i := range jobs {
					ref := refs[i]
					path := fmt.Sprintf("/lol-champions/v1/inventories/%d/champions/%d/skins/%d/chromas", summonerID, ref.champID, ref.skinID)
					v, err := lolStore.get(ctx, port, password, path)
					if err != nil {
						results <- chromaRes{idx: i}
						continue
					}
					var rows []leagueFlairItem
					champName := ""
					if c, ok := champs[ref.champID]; ok {
						champName = c.Name
					}
					list := asList(v)
					if len(list) == 0 {
						// Some client builds wrap the chroma list in an object.
						if m := asMap(v); m != nil {
							for _, key := range []string{"chromas", "items", "data"} {
								if inner := asList(m[key]); len(inner) > 0 {
									list = inner
									break
								}
							}
						}
					}
					for _, raw := range list {
						m := asMap(raw)
						if m == nil || !lolInventoryOwned(m) {
							continue
						}
						id := asInt(m["id"])
						if id <= 0 {
							continue
						}
						icon := lolFirstAsset(m, "chromaPath", "tilePath", "splashPath")
						rows = append(rows, leagueFlairItem{ID: strconv.Itoa(id), Name: lolChromaName(champName, ref.skin, strings.TrimSpace(str(m["name"]))), Type: "CHROMA", Icon: icon, Champion: champName, ChampionID: ref.champID})
					}
					results <- chromaRes{idx: i, rows: rows}
				}
			}()
		}
		go func() {
			for i := range refs {
				jobs <- i
			}
			close(jobs)
		}()
		byIdx := make([][]leagueFlairItem, len(refs))
		for range refs {
			r := <-results
			byIdx[r.idx] = r.rows
		}
		seen := map[string]bool{}
		for _, item := range chromas {
			seen[item.ID] = true
		}
		for _, rows := range byIdx {
			for _, item := range rows {
				if seen[item.ID] {
					continue
				}
				seen[item.ID] = true
				chromas = append(chromas, item)
			}
		}
		if len(chromas) > 0 {
			sort.SliceStable(chromas, func(i, j int) bool { return chromas[i].Name < chromas[j].Name })
		}
	}
	return emotes, wards, chromas
}

// leagueFlairFromLoot collects the emotes, ward skins and chromas you own
// from the client's loot inventory.
func leagueFlairFromLoot(ctx context.Context, port, password string) (emotes, wards, chromas []leagueFlairItem) {
	v, err := lolStore.get(ctx, port, password, "/lol-loot/v1/player-loot")
	if err != nil {
		return nil, nil, nil
	}
	seen := map[string]bool{}
	for _, raw := range asList(v) {
		m := asMap(raw)
		if m == nil || asInt(m["count"]) <= 0 {
			continue
		}
		typ := strings.ToUpper(str(m["type"]))
		name := strings.TrimSpace(str(m["localizedName"]))
		if name == "" {
			name = strings.TrimSpace(str(m["itemDesc"]))
		}
		if name == "" {
			continue
		}
		id := str(m["lootId"])
		if id == "" {
			id = str(m["lootName"])
		}
		item := leagueFlairItem{
			ID: id, Name: name, Type: typ,
			Rarity: strings.TrimPrefix(strings.TrimSpace(str(m["rarity"])), "k"),
			Icon:   leagueAssetPath(str(m["tilePath"])),
		}
		key := typ + "|" + id + "|" + name
		if seen[key] {
			continue
		}
		seen[key] = true
		switch typ {
		case "EMOTE":
			emotes = append(emotes, item)
		case "WARD_SKIN":
			wards = append(wards, item)
		case "CHROMA":
			chromas = append(chromas, item)
		}
	}
	return emotes, wards, chromas
}

type leagueClash struct {
	OK           bool     `json:"ok"`
	Error        string   `json:"error,omitempty"`
	Enabled      bool     `json:"enabled"`
	Banned       bool     `json:"banned,omitempty"`
	Tier         int      `json:"tier"`
	Tickets      int      `json:"tickets"`
	Primary      string   `json:"primary,omitempty"`
	Secondary    string   `json:"secondary,omitempty"`
	TournamentID []string `json:"tournamentIds,omitempty"`
	Summary      string   `json:"summary,omitempty"`
}

type leagueReplay struct {
	Name string `json:"name"`
	Size int64  `json:"size"`
	At   int64  `json:"at"`
}

type leagueReplays struct {
	Dir   string         `json:"dir,omitempty"`
	Files []leagueReplay `json:"files"`
	Error string         `json:"error,omitempty"`
}

type leagueBuildItem struct {
	ID    int    `json:"id"`
	Name  string `json:"name"`
	Count int    `json:"count"`
	Price int    `json:"price,omitempty"`
	Total int    `json:"total,omitempty"`
	Icon  string `json:"icon,omitempty"`
	Desc  string `json:"desc,omitempty"`
}

type leagueBuild struct {
	ChampionID int               `json:"championId"`
	Champion   string            `json:"champion,omitempty"`
	Games      int               `json:"games"`
	Wins       int               `json:"wins,omitempty"`
	WinRate    int               `json:"winRate,omitempty"`
	CoreCost   int               `json:"coreCost,omitempty"`
	Core       []leagueBuildItem `json:"core"`
	Starters   []leagueBuildItem `json:"starters"`
	Boots      []leagueBuildItem `json:"boots"`
	Trinkets   []leagueBuildItem `json:"trinkets"`
	Note       string            `json:"note,omitempty"`
}

// leagueItemText turns the client's item description markup into one plain
// line, short enough for a list row. The full text stays in the tooltip.
func leagueItemText(raw string) string {
	if strings.TrimSpace(raw) == "" {
		return ""
	}
	text := leagueTagRE.ReplaceAllString(raw, " ")
	text = strings.Join(strings.Fields(text), " ")
	if r := []rune(text); len(r) > 180 {
		text = strings.TrimSpace(string(r[:177])) + "…"
	}
	return text
}

func leagueStoreRead(ctx context.Context) leagueStoreInfo {
	out := leagueStoreInfo{Sales: []leagueSale{}, Loot: []leagueLootRow{}}
	port, password, ok := leagueLockfile()
	if !ok {
		return leagueStoreCached("League client is not open")
	}
	champs := lolStore.championsSnapshot()
	catalog := lolStore.skinCatalog(ctx, port, password, champs)
	var wallet map[string]any
	for _, path := range []string{"/lol-store/v1/wallet", "/lol-inventory/v1/wallet"} {
		if w, err := lolStore.getMap(ctx, port, password, path); err == nil && w != nil {
			wallet = w
			break
		}
	}
	if wallet != nil {
		out.OK = true
		out.RP = asInt(wallet["rp"])
		out.BlueEssence = asInt(wallet["ip"])
		if out.BlueEssence == 0 {
			out.BlueEssence = asInt(wallet["lol_blue_essence"])
		}
	} else {
		out.Error = "Store wallet is not available right now"
	}
	var salesList any
	for _, path := range []string{"/lol-store/v1/catalog/sales", "/lol-sales/v1/sales"} {
		if v, err := lolStore.get(ctx, port, password, path); err == nil {
			salesList = v
			break
		}
	}
	if v := salesList; v != nil {
		out.OK = true
		for _, raw := range asList(v) {
			row := asMap(raw)
			if row == nil || row["active"] == false {
				continue
			}
			item := asMap(row["item"])
			sale := asMap(row["sale"])
			if item == nil || sale == nil {
				continue
			}
			id := asInt(item["itemId"])
			s := leagueSale{ID: id, Kind: str(item["inventoryType"]), Ends: str(sale["endDate"])}
			for _, p := range asList(sale["prices"]) {
				pm := asMap(p)
				if pm == nil {
					continue
				}
				if strings.EqualFold(str(pm["currency"]), "RP") || s.Price == 0 {
					s.Price = asInt(pm["cost"])
					if d := asFloat(pm["discount"]); d > 0 {
						s.Discount = int((1 - d) * 100)
					}
				}
			}
			if s.Kind == "CHAMPION_SKIN" {
				if sk, ok := catalog[id]; ok {
					s.Name, s.Champion = sk.Name, sk.Champion
					// Prefer Data Dragon splash art (public, works offline)
					// over the client-only asset path.
					alias := ""
					if c, ok := champs[sk.ChampionID]; ok {
						alias = c.Alias
					}
					if num := id % 1000; num > 0 {
						s.Tile = leagueDDChampArt(ctx, alias, "splash", num)
					}
					if s.Tile == "" && sk.Tile != "" {
						s.Tile = leagueAssetPath(sk.Tile)
					}
				}
			}
			if s.Name == "" {
				if c, ok := champs[id]; ok {
					s.Name = c.Name
				}
			}
			if s.Name == "" {
				s.Name = "Store item " + strconv.Itoa(id)
			}
			out.Sales = append(out.Sales, s)
		}
	}
	if v, err := lolStore.get(ctx, port, password, "/lol-loot/v1/player-loot"); err == nil {
		out.OK = true
		for _, raw := range asList(v) {
			m := asMap(raw)
			if m == nil || asInt(m["count"]) <= 0 {
				continue
			}
			typ := strings.ToUpper(str(m["type"]))
			loot := strings.ToUpper(str(m["lootName"]))
			name := strings.TrimSpace(str(m["localizedName"]))
			if name == "" {
				name = strings.TrimSpace(str(m["itemDesc"]))
			}
			if name == "" {
				name = strings.TrimSpace(str(m["lootName"]))
			}
			row := leagueLootRow{
				Name: name, Type: typ, Rarity: strings.TrimPrefix(str(m["rarity"]), "k"),
				Count: asInt(m["count"]), Value: asInt(m["disenchantValue"]),
				Desc: strings.TrimSpace(str(m["localizedDescription"])),
			}
			if tp := strings.TrimSpace(str(m["tilePath"])); tp != "" {
				row.Tile = leagueAssetPath(tp)
			}
			status := strings.ToUpper(str(m["itemStatus"]))
			permanent := status == "NONE" || status == ""
			if permanent {
				switch typ {
				case "CHEST":
					out.Chests += row.Count
				case "KEY":
					out.Keys += row.Count
				case "SKIN":
					out.SkinPerms += row.Count
				case "CHAMPION":
					out.ChampPerms += row.Count
				}
			}
			if typ == "MATERIAL" || strings.Contains(loot, "ESSENCE") || strings.Contains(loot, "TOKEN") {
				switch {
				case strings.Contains(loot, "ORANGE"):
					out.Orange += row.Count
				case strings.Contains(loot, "MYTHIC"):
					out.Mythic += row.Count
				case strings.Contains(loot, "BLUE"):
					out.BlueEssence += row.Count
				}
				if strings.Contains(loot, "TOKEN") {
					out.EventTokens += row.Count
				}
			}
			if typ == "CHAMPION_RENTAL" {
				out.ChampionBlue += row.Value * row.Count
			}
			out.Loot = append(out.Loot, row)
		}
	}
	if out.OK {
		saved := out
		saved.Stale, saved.CachedAt = false, ""
		leagueSideSave("store", saved)
	}
	return out
}

func leagueCollectionRead(ctx context.Context) leagueCollection {
	out := leagueCollection{Champions: []leagueCollChamp{}, Skins: []leagueOwnedSkin{}}
	port, password, ok := leagueLockfile()
	if !ok {
		return leagueCollectionCached("League client is not open")
	}
	summonerID := 0
	if v, err := lolStore.getMap(ctx, port, password, "/lol-summoner/v1/current-summoner"); err == nil {
		summonerID = asInt(v["summonerId"])
	}
	champs := lolStore.champions(ctx, port, password)
	if len(champs) == 0 {
		if cached := leagueCollectionCached("League client is not answering yet"); cached.OK {
			return cached
		}
		out.Error = "League client is not answering yet"
		return out
	}
	out.OK = true
	inv, owned := leagueChampionsInventory(ctx, port, password, summonerID, champs)
	catalog := lolStore.skinCatalog(ctx, port, password, champs)
	// Collectibles (emotes, ward skins, chromas) depend on the catalog and
	// are the slowest part of this read: start them now so they run beside
	// the mastery, skin-card and rune-page reads instead of after them.
	type flairResult struct{ emotes, wards, chromas []leagueFlairItem }
	flairCh := make(chan flairResult, 1)
	go func() {
		e, w, c := leagueFlairFromClient(ctx, port, password, summonerID, catalog, champs, owned)
		flairCh <- flairResult{e, w, c}
	}()
	masteries := lolStore.masteries(ctx, port, password, strconv.Itoa(summonerID), champs)
	// Every champion in the catalog, with ownership and mastery folded in.
	ids := make([]int, 0, len(champs))
	for id := range champs {
		ids = append(ids, id)
	}
	sort.Ints(ids)
	for _, id := range ids {
		c := champs[id]
		row := leagueCollChamp{ID: id, Name: c.Name, Alias: c.Alias, Roles: c.Roles}
		if invRow, ok := inv[id]; ok {
			row.Title, row.Owned, row.FreeToPlay = invRow.Title, invRow.Owned, invRow.FreeToPlay
			row.SkinsOwned, row.SkinsTotal, row.UpdatedAt = invRow.SkinsOwned, invRow.SkinsTotal, invRow.UpdatedAt
		}
		if m, ok := masteries[id]; ok {
			row.Mastery, row.Points = m.Level, m.Points
		}
		if row.Owned || row.FreeToPlay {
			out.OwnedChamps++
		}
		out.TotalChamps++
		out.Champions = append(out.Champions, row)
	}
	skinIDs := make([]int, 0, len(catalog))
	for id := range catalog {
		skinIDs = append(skinIDs, id)
	}
	sort.Ints(skinIDs)
	for _, id := range skinIDs {
		sk := catalog[id]
		if sk.Base || sk.Name == "" || sk.Name == "Original" || sk.Name == "Default" {
			continue
		}
		out.TotalSkins++
		if owned[id] {
			sk.Owned = true
			out.OwnedSkins++
			out.Skins = append(out.Skins, sk)
			// Count ownership on the champion row too (catalog covers champs
			// the inventory response may have omitted).
		}
	}
	sort.SliceStable(out.Skins, func(i, j int) bool {
		if out.Skins[i].Champion != out.Skins[j].Champion {
			return out.Skins[i].Champion < out.Skins[j].Champion
		}
		return out.Skins[i].ID < out.Skins[j].ID
	})
	for i := range out.Champions {
		row := &out.Champions[i]
		if row.SkinsOwned == 0 && row.Owned {
			for _, sk := range out.Skins {
				if sk.ChampionID == row.ID {
					row.SkinsOwned++
				}
			}
		}
	}
	if v, err := lolStore.get(ctx, port, password, "/lol-perks/v1/pages"); err == nil {
		perks := lolStore.runeData(ctx, port, password)
		for _, raw := range asList(v) {
			m := asMap(raw)
			if m == nil {
				continue
			}
			page := leagueRunePage{ID: leagueInt64(m["id"]), Name: str(m["name"]), Current: m["current"] == true}
			if st, ok := perks[-asInt(m["primaryStyleId"])]; ok {
				page.Primary = st.Name
			}
			if st, ok := perks[-asInt(m["subStyleId"])]; ok {
				page.Secondary = st.Name
			}
			for _, id := range asList(m["selectedPerkIds"]) {
				if r, ok := perks[asInt(id)]; ok && r.Name != "" {
					page.Runes = append(page.Runes, r.Name)
				}
			}
			if len(page.Runes) > 9 {
				page.Runes = page.Runes[:9]
			}
			out.RunePages = append(out.RunePages, page)
		}
	}
	// Full skin lists for every champion's wardrobe (owned and not owned),
	// plus the League collectibles that replace Valorant sprays and flex.
	out.ChampSkins = leagueSkinCards(ctx, catalog, champs, owned)
	fr := <-flairCh
	out.Emotes, out.Wards, out.Chromas = fr.emotes, fr.wards, fr.chromas
	if len(out.Emotes)+len(out.Wards)+len(out.Chromas) == 0 {
		out.Emotes, out.Wards, out.Chromas = leagueFlairFromLoot(ctx, port, password)
	}
	saved := out
	saved.Stale, saved.CachedAt = false, ""
	leagueSideSave("collection", saved)
	return out
}

func leagueClashRead(ctx context.Context) leagueClash {
	out := leagueClash{}
	port, password, ok := leagueLockfile()
	if !ok {
		out.Error = "League client is not open"
		return out
	}
	if v, err := lolStore.getMap(ctx, port, password, "/lol-clash/v1/player"); err == nil {
		out.OK = true
		out.Banned = v["isClashBanned"] == true
		out.Tier = asInt(v["tier"])
		out.Tickets = asInt(v["tickets"])
		out.Primary = leaguePositionLabel(strings.ToUpper(str(v["primaryPos"])))
		out.Secondary = leaguePositionLabel(strings.ToUpper(str(v["secondaryPos"])))
	} else {
		out.Error = "Clash info is not available right now"
	}
	if v, err := lolStore.get(ctx, port, password, "/lol-clash/v1/enabled"); err == nil {
		out.Enabled = v == true
	}
	if ids, err := lolStore.get(ctx, port, password, "/lol-clash/v1/currentTournamentIds"); err == nil {
		for _, raw := range asList(ids) {
			out.TournamentID = append(out.TournamentID, str(raw))
		}
		if len(out.TournamentID) > 0 {
			out.Summary = "Checked into a Clash tournament"
		}
	}
	return out
}

// leagueReplayDirs lists where the League client keeps recorded replays.
func leagueReplayDirs() []string {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil
	}
	dirs := []string{
		filepath.Join(home, "Documents", "League of Legends", "Replays"),
		filepath.Join(home, "OneDrive", "Documents", "League of Legends", "Replays"),
	}
	if base := os.Getenv("LOCALAPPDATA"); base != "" && home == "" {
		dirs = append(dirs, filepath.Join(base, "Valvet"))
	}
	return dirs
}

func leagueReplaysRead() leagueReplays {
	out := leagueReplays{Files: []leagueReplay{}}
	for _, dir := range leagueReplayDirs() {
		entries, err := os.ReadDir(dir)
		if err != nil {
			continue
		}
		out.Dir = dir
		for _, e := range entries {
			if e.IsDir() || !strings.EqualFold(filepath.Ext(e.Name()), ".rofl") {
				continue
			}
			info, err := e.Info()
			if err != nil {
				continue
			}
			out.Files = append(out.Files, leagueReplay{Name: e.Name(), Size: info.Size(), At: info.ModTime().UnixMilli()})
		}
		if len(out.Files) > 0 {
			break
		}
	}
	sort.SliceStable(out.Files, func(i, j int) bool { return out.Files[i].At > out.Files[j].At })
	if len(out.Files) > 60 {
		out.Files = out.Files[:60]
	}
	if out.Dir == "" {
		out.Error = "No replay folder found"
	}
	return out
}

// leagueBuildForFamily builds the recommended items for one champion, limited
// to one mode family (rift, aram, arena, brawl...) so the items can be shown
// per game mode. An empty family or "all" uses every saved game.
func leagueBuildForFamily(champID int, family string, rows []leagueMatch, items map[int]leagueItem, champs map[int]leagueChampion) leagueBuild {
	family = strings.ToLower(strings.TrimSpace(family))
	out := leagueBuild{ChampionID: champID, Champion: leagueChampName(champs, champID), Core: []leagueBuildItem{}, Starters: []leagueBuildItem{}, Boots: []leagueBuildItem{}, Trinkets: []leagueBuildItem{}}
	counts := map[int]int{}
	for _, m := range rows {
		if m.ChampID != champID {
			continue
		}
		if family != "" && family != "all" && leagueModeFamily(m.QueueID, m.GameMode, "", m.Queue) != family {
			continue
		}
		out.Games++
		if m.Win {
			out.Wins++
		}
		seen := map[int]bool{}
		for _, id := range m.Items {
			if id <= 0 || seen[id] {
				continue
			}
			seen[id] = true
			counts[id]++
		}
	}
	if len(items) == 0 {
		if len(counts) > 0 {
			out.Note = "Open the League client to load item names and icons"
		}
		return out
	}
	makeItem := func(id, n int) leagueBuildItem {
		it := items[id]
		return leagueBuildItem{ID: id, Name: it.Name, Count: n, Price: it.Price, Total: it.Total, Icon: it.Icon, Desc: leagueItemText(it.Desc)}
	}
	ids := make([]int, 0, len(counts))
	for id := range counts {
		if _, ok := items[id]; ok {
			ids = append(ids, id)
		}
	}
	sort.SliceStable(ids, func(i, j int) bool {
		if counts[ids[i]] != counts[ids[j]] {
			return counts[ids[i]] > counts[ids[j]]
		}
		return items[ids[i]].Total > items[ids[j]].Total
	})
	for _, id := range ids {
		it := items[id]
		row := makeItem(id, counts[id])
		switch {
		case leagueItemHasTag(it, "Trinket") || id == 3340 || id == 3363 || id == 3364 || id == 2055:
			out.Trinkets = append(out.Trinkets, row)
		case leagueItemHasTag(it, "Boots"):
			out.Boots = append(out.Boots, row)
		case it.Total > 0 && it.Total <= 1100:
			out.Starters = append(out.Starters, row)
		default:
			out.Core = append(out.Core, row)
		}
	}
	cut := func(list []leagueBuildItem, n int) []leagueBuildItem {
		if len(list) > n {
			return list[:n]
		}
		return list
	}
	out.Core, out.Starters, out.Boots, out.Trinkets = cut(out.Core, 6), cut(out.Starters, 4), cut(out.Boots, 2), cut(out.Trinkets, 2)
	for _, it := range out.Core {
		out.CoreCost += it.Total
	}
	if out.Games > 0 {
		out.WinRate = out.Wins * 100 / out.Games
	}
	if out.Games == 0 {
		out.Note = "No saved games on this champion yet"
	}
	return out
}

func leagueItemHasTag(it leagueItem, tag string) bool {
	for _, t := range it.Tags {
		if strings.EqualFold(t, tag) {
			return true
		}
	}
	return false
}

func registerLeagueExtraRoutes(mux *http.ServeMux) {
	writeJSON := func(w http.ResponseWriter, v any) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(v)
	}
	mux.HandleFunc("/api/league/collection", func(w http.ResponseWriter, r *http.Request) {
		// The full collection read fans out to the local client for skins and
		// chromas; give it the same budget as /api/loadout so chromas aren't
		// cut off when the client answers slowly.
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		writeJSON(w, leagueCollectionRead(ctx))
	})
	mux.HandleFunc("/api/league/store", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
		defer cancel()
		writeJSON(w, leagueStoreRead(ctx))
	})
	mux.HandleFunc("/api/league/clash", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
		defer cancel()
		writeJSON(w, leagueClashRead(ctx))
	})
	mux.HandleFunc("/api/league/replays", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, leagueReplaysRead())
	})
	mux.HandleFunc("/api/league/build", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
		defer cancel()
		champID := asInt(r.URL.Query().Get("champ"))
		family := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("family")))
		rows := readLeagueHistory()
		champs := lolStore.championsSnapshot()
		items := map[int]leagueItem{}
		if port, password, ok := leagueLockfile(); ok {
			champs = lolStore.champions(ctx, port, password)
			items = lolStore.items(ctx, port, password)
		}
		writeJSON(w, leagueBuildForFamily(champID, family, rows, items, champs))
	})
	registerLeagueChampRoutes(mux)
	mux.HandleFunc("/api/league/asset", func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Query().Get("p")
		if !strings.HasPrefix(path, "/lol-game-data/assets/") || strings.Contains(path, "..") || len(path) > 300 {
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		// Every asset the pages load (profile icons, champion icons, skin
		// tiles, ward skins, emotes, chromas) is cached on disk, so pictures
		// saved while the client was open keep showing after it closes.
		mime, body, fromDisk := readLeagueAsset(path)
		if port, password, ok := leagueLockfile(); ok {
			ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
			defer cancel()
			if a, err := lolStore.asset(ctx, port, password, path); err == nil && len(a.Body) > 0 {
				mime, body = a.Type, a.Body
				if mime == "" {
					mime = leagueAssetMime(path)
				}
				saveLeagueAsset(path, a.Body)
			}
		}
		if len(body) == 0 {
			// The client did not have this picture (closed, or not cached):
			// fetch the same game-data file from CommunityDragon and keep it
			// on disk so it loads instantly next time.
			if m, b, ok := fetchLeagueCDN(r.Context(), path); ok {
				mime, body, fromDisk = m, b, false
				saveLeagueAsset(path, b)
			}
		}
		if len(body) == 0 {
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", mime)
		if fromDisk {
			w.Header().Set("Cache-Control", "private, max-age=86400")
		} else {
			w.Header().Set("Cache-Control", "private, max-age=3600")
		}
		_, _ = w.Write(body)
	})
}
