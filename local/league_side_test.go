package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// leagueSideData points the League data folder at a temp dir and makes sure
// no real League client lockfile is found.
func leagueSideData(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))
	t.Setenv("VALVET_LEAGUE_LOCKFILE", filepath.Join(dir, "no-lockfile"))
	return dir
}

func fakeDDVersion(t *testing.T) {
	t.Helper()
	leagueDD.mu.Lock()
	oldVer, oldAt := leagueDD.ver, leagueDD.verAt
	leagueDD.ver, leagueDD.verAt = "15.24.1", time.Now()
	leagueDD.mu.Unlock()
	t.Cleanup(func() {
		leagueDD.mu.Lock()
		leagueDD.ver, leagueDD.verAt = oldVer, oldAt
		leagueDD.mu.Unlock()
	})
}

func TestLeagueSideCacheRoundTrip(t *testing.T) {
	dir := leagueSideData(t)
	var back map[string]any
	if _, ok := leagueSideLoad("store", &back); ok {
		t.Fatal("empty cache should not load")
	}
	if _, ok := leagueSideSave("../evil", map[string]any{"x": 1}); ok {
		t.Fatal("path-like cache name must be rejected")
	}
	at, ok := leagueSideSave("store", map[string]any{"ok": true, "rp": 1350})
	if !ok || at == "" {
		t.Fatalf("save failed: at=%q ok=%v", at, ok)
	}
	if _, err := os.Stat(filepath.Join(dir, "league-matches-store.json")); err != nil {
		t.Fatalf("side file not written next to the data file: %v", err)
	}
	if _, ok := leagueSideLoad("store", &back); !ok || asInt(back["rp"]) != 1350 {
		t.Fatalf("load = %v ok=%v", back, ok)
	}
}

func TestLeagueStoreCachedWhenClosed(t *testing.T) {
	leagueSideData(t)
	leagueSideSave("store", leagueStoreInfo{
		OK: true, RP: 1350, BlueEssence: 12000,
		Sales: []leagueSale{{ID: 103002, Name: "Goth Annie", Price: 675, Original: 1350, Discount: 50, Tile: "/api/league/champimg?p=x"}},
		Loot:  []leagueLootRow{{Name: "Hextech Chest", Type: "CHEST", Count: 3}},
	})
	st := leagueStoreRead(context.Background())
	if !st.OK || !st.Stale || st.CachedAt == "" || st.Error != "" {
		t.Fatalf("offline store = ok:%v stale:%v at:%q err:%q", st.OK, st.Stale, st.CachedAt, st.Error)
	}
	if st.RP != 1350 || len(st.Sales) != 1 || st.Sales[0].Name != "Goth Annie" || st.Chests != 0 || len(st.Loot) != 1 {
		t.Fatalf("offline store payload = %+v", st)
	}
}

func TestLeagueCollectionCachedWhenClosed(t *testing.T) {
	leagueSideData(t)
	if col := leagueCollectionRead(context.Background()); col.OK || col.Error == "" || col.Champions == nil || col.Skins == nil {
		t.Fatalf("empty offline collection = %+v", col)
	}
	leagueSideSave("collection", leagueCollection{
		OK:        true,
		Champions: []leagueCollChamp{{ID: 103, Name: "Ahri", Owned: true, Mastery: 9, Points: 184300}},
		Skins:     []leagueOwnedSkin{{ID: 103002, ChampionID: 103, Name: "Dynasty Ahri", Owned: true}},
		ChampSkins: map[string][]leagueSkinCard{
			"103": {{ID: 103002, Num: 2, Name: "Dynasty Ahri", Owned: true, Art: "/api/league/champimg?p=x"}},
		},
		Emotes: []leagueFlairItem{{Name: "Braum Wave"}},
		Wards:  []leagueFlairItem{{Name: "Arcade Ward"}},
	})
	col := leagueCollectionRead(context.Background())
	if !col.OK || !col.Stale || col.CachedAt == "" || len(col.Champions) != 1 || len(col.ChampSkins["103"]) != 1 || len(col.Emotes) != 1 {
		t.Fatalf("offline collection = %+v", col)
	}
	lo := leagueLoadoutRead(context.Background())
	if !lo.OK || lo.Title != "" || len(lo.Guns) != 1 || lo.Guns[0].Name != "Ahri" {
		t.Fatalf("loadout from offline collection = %+v", lo)
	}
}

func TestLeagueSkinCardsListEverySkinWithArt(t *testing.T) {
	fakeDDVersion(t)
	champs := map[int]leagueChampion{103: {ID: 103, Name: "Ahri", Alias: "Ahri"}}
	catalog := map[int]leagueOwnedSkin{
		103000: {ID: 103000, ChampionID: 103, Champion: "Ahri", Name: "Original Ahri", Base: true, Splash: "/lol-game-data/assets/v1/x.jpg"},
		103002: {ID: 103002, ChampionID: 103, Champion: "Ahri", Name: "Dynasty Ahri", Rarity: "Epic"},
		103003: {ID: 103003, ChampionID: 103, Champion: "Ahri", Name: "Midnight Ahri", Rarity: "Epic"},
	}
	owned := map[int]bool{103000: true, 103002: true}
	cards := leagueSkinCards(context.Background(), catalog, champs, owned)
	list := cards["103"]
	if len(list) != 3 {
		t.Fatalf("cards = %d, want 3: %+v", len(list), list)
	}
	if !list[0].Base || list[0].Owned || list[0].Num != 1 {
		t.Fatalf("base card = %+v", list[0])
	}
	if !list[1].Owned || list[1].Name != "Dynasty Ahri" || list[1].Num != 2 {
		t.Fatalf("owned card = %+v", list[1])
	}
	if list[2].Owned {
		t.Fatalf("unowned card marked owned: %+v", list[2])
	}
	for _, c := range list {
		if !strings.HasPrefix(c.Art, "/api/league/champimg?p=") {
			t.Errorf("card art = %q, want ddragon proxy", c.Art)
		}
	}
}

func TestLeagueFlairFromLoot(t *testing.T) {
	leagueSideData(t)
	resetLeagueStore(t)
	mux := http.NewServeMux()
	mux.HandleFunc("/lol-loot/v1/player-loot", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[
			{"lootId":"e1","type":"EMOTE","count":1,"localizedName":"Braum Wave","tilePath":"/lol-game-data/assets/v1/e1.png","rarity":"kEpic"},
			{"lootId":"w1","type":"WARD_SKIN","count":2,"localizedName":"Arcade Ward","tilePath":"/lol-game-data/assets/v1/w1.png","rarity":"kRare"},
			{"lootId":"c1","type":"CHROMA","count":1,"localizedName":"Ruby Ahri"},
			{"lootId":"h1","type":"CHEST","count":3,"localizedName":"Hextech Chest"},
			{"lootId":"z1","type":"EMOTE","count":0,"localizedName":"Gone Emote"}
		]`))
	})
	srv := httptest.NewTLSServer(mux)
	defer srv.Close()
	port := strings.TrimPrefix(srv.URL, "https://127.0.0.1:")
	lock := filepath.Join(t.TempDir(), "lockfile")
	if err := os.WriteFile(lock, []byte("LeagueClient:4242:"+port+":pw:https"), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("VALVET_LEAGUE_LOCKFILE", lock)
	emotes, wards := leagueFlairFromLoot(context.Background(), port, "pw:https")
	if len(emotes) != 1 || emotes[0].Name != "Braum Wave" || emotes[0].Rarity != "Epic" {
		t.Fatalf("emotes = %+v", emotes)
	}
	if !strings.HasPrefix(emotes[0].Icon, "/api/league/asset?p=") {
		t.Errorf("emote icon = %q", emotes[0].Icon)
	}
	if len(wards) != 1 || wards[0].Name != "Arcade Ward" {
		t.Fatalf("wards = %+v", wards)
	}
	for _, item := range append(append([]leagueFlairItem(nil), emotes...), wards...) {
		if strings.Contains(strings.ToLower(item.Name), "ruby ahri") || item.Type == "CHROMA" {
			t.Fatalf("chroma leaked into loot collectibles: %+v", item)
		}
	}
}

func TestLeagueFlairAndWardrobeOffline(t *testing.T) {
	leagueSideData(t)
	leagueSideSave("collection", leagueCollection{
		OK: true,
		ChampSkins: map[string][]leagueSkinCard{
			"103": {
				{ID: 103002, Num: 2, Name: "Dynasty Ahri", Owned: true, Art: "/api/league/champimg?p=a"},
				{ID: 103003, Num: 3, Name: "Midnight Ahri", Art: "/api/league/champimg?p=b"},
			},
		},
		Emotes: []leagueFlairItem{{Name: "Braum Wave"}},
		Wards:  []leagueFlairItem{{Name: "Arcade Ward"}},
	})
	flair := leagueFlairRead(context.Background())
	if ok, _ := flair["ok"].(bool); !ok || flair["stale"] != true {
		t.Fatalf("offline flair = %v", flair)
	}
	if _, present := flair["error"]; present {
		t.Fatalf("offline flair should not error: %v", flair)
	}
	if list, _ := flair["emotes"].([]leagueFlairItem); len(list) != 1 || list[0].Name != "Braum Wave" {
		t.Fatalf("emotes = %v", flair["emotes"])
	}
	if list, _ := flair["wards"].([]leagueFlairItem); len(list) != 1 || list[0].Name != "Arcade Ward" {
		t.Fatalf("wards = %v", flair["wards"])
	}
	lo := leagueLoadoutSkins(context.Background(), "champ-103")
	skins, _ := lo["skins"].([]map[string]any)
	if len(skins) != 2 {
		t.Fatalf("wardrobe skins = %v", lo["skins"])
	}
	if skins[0]["owned"] != true || skins[1]["owned"] != false || skins[1]["name"] != "Midnight Ahri" {
		t.Fatalf("wardrobe rows = %v", skins)
	}
}

func TestLeagueLoadoutOfflineCache(t *testing.T) {
	leagueSideData(t)
	leagueSideSave("loadout", leagueLoadout{
		OK: true, Title: "Mira#cat", Level: 212,
		Guns:        []leagueLoadoutGun{{ID: "champ-103", Name: "Ahri", Skin: "1 of 1 skins owned"}},
		Sprays:      []any{},
		Expressions: []any{},
	})
	lo := leagueLoadoutRead(context.Background())
	if !lo.OK || !lo.Stale || lo.CachedAt == "" || lo.Title != "Mira#cat" || lo.Level != 212 || len(lo.Guns) != 1 {
		t.Fatalf("offline loadout = %+v", lo)
	}
}
