package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// leagueCollectionFixture mimics the League client endpoints the Collection
// page reads: the champion inventory, the game-data skin catalog (which, like
// the real client's, carries no championId on skins), the emote inventory and
// catalog, the ward-skin inventory and catalog (the collection endpoint is
// absent), and per-skin chroma lists.
func leagueCollectionFixture() *httptest.Server {
	mux := http.NewServeMux()
	write := func(w http.ResponseWriter, v any) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(v)
	}
	mux.HandleFunc("/lol-summoner/v1/current-summoner", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{"gameName": "Mira", "tagLine": "cat", "summonerLevel": 212, "summonerId": 555})
	})
	mux.HandleFunc("/lol-game-data/assets/v1/champion-summary.json", func(w http.ResponseWriter, r *http.Request) {
		write(w, []map[string]any{
			{"id": -1, "name": "None"},
			{"id": 103, "name": "Ahri", "alias": "Ahri", "roles": []string{"MAGE"}},
			{"id": 22, "name": "Ashe", "alias": "Ashe", "roles": []string{"MARKSMAN"}},
		})
	})
	mux.HandleFunc("/lol-champions/v1/inventories/555/champions", func(w http.ResponseWriter, r *http.Request) {
		write(w, []map[string]any{
			{"id": 103, "name": "Ahri", "alias": "Ahri", "ownership": map[string]any{"owned": true}, "skins": []map[string]any{
				{"id": 103000, "name": "Ahri", "ownership": map[string]any{"owned": true}},
				{"id": 103002, "name": "Dynasty Ahri", "ownership": map[string]any{"owned": true}, "chromas": []map[string]any{
					{"id": 103003, "name": "Ruby", "chromaPath": "/lol-game-data/assets/ASSETS/UX/Chroma/dynasty-ahri-ruby.png"},
				}},
				{"id": 103004, "name": "Midnight Ahri", "ownership": map[string]any{"owned": false}},
			}},
			{"id": 22, "name": "Ashe", "alias": "Ashe", "ownership": map[string]any{"owned": true}, "skins": []map[string]any{
				{"id": 22000, "name": "Ashe", "ownership": map[string]any{"owned": true}},
			}},
		})
	})
	mux.HandleFunc("/lol-game-data/assets/v1/skins.json", func(w http.ResponseWriter, r *http.Request) {
		write(w, map[string]any{
			"103000": map[string]any{"id": 103000, "name": "Ahri", "uncenteredSplashPath": "/lol-game-data/assets/v1/champion-splashes/103/103000.jpg", "tilePath": "/lol-game-data/assets/v1/champion-tiles/103/103000.jpg"},
			"103002": map[string]any{"id": 103002, "name": "Dynasty Ahri", "uncenteredSplashPath": "/lol-game-data/assets/v1/champion-splashes/103/103002.jpg", "tilePath": "/lol-game-data/assets/v1/champion-tiles/103/103002.jpg"},
			"103004": map[string]any{"id": 103004, "name": "Midnight Ahri", "uncenteredSplashPath": "/lol-game-data/assets/v1/champion-splashes/103/103004.jpg", "tilePath": "/lol-game-data/assets/v1/champion-tiles/103/103004.jpg"},
			"22000":  map[string]any{"id": 22000, "name": "Ashe", "tilePath": "/lol-game-data/assets/v1/champion-tiles/22/22000.jpg"},
		})
	})
	mux.HandleFunc("/lol-inventory/v1/inventory/emotes", func(w http.ResponseWriter, r *http.Request) {
		write(w, []map[string]any{
			{"itemId": 3011, "inventoryType": "EMOTE", "ownershipType": "OWNED"},
			{"itemId": 3012, "inventoryType": "EMOTE", "ownershipType": "NONE"},
		})
	})
	mux.HandleFunc("/lol-game-data/assets/v1/summoner-emotes.json", func(w http.ResponseWriter, r *http.Request) {
		write(w, []map[string]any{
			{"id": 3011, "name": "GGWP", "inventoryIcon": "/lol-game-data/assets/ASSETS/UX/Emotes/ggwp.png"},
			{"id": 3012, "name": "Unused", "inventoryIcon": "/lol-game-data/assets/ASSETS/UX/Emotes/unused.png"},
		})
	})
	mux.HandleFunc("/lol-inventory/v1/inventory", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("inventoryTypes") != "WARD_SKIN" {
			http.NotFound(w, r)
			return
		}
		write(w, []map[string]any{
			{"itemId": 23, "inventoryType": "WARD_SKIN", "ownershipType": "OWNED"},
			{"itemId": 24, "inventoryType": "WARD_SKIN", "ownershipType": "NONE"},
		})
	})
	mux.HandleFunc("/lol-game-data/assets/v1/ward-skins.json", func(w http.ResponseWriter, r *http.Request) {
		write(w, []map[string]any{
			{"id": 23, "name": "Cat Ward", "wardImagePath": "/lol-game-data/assets/ASSETS/UX/WardSkins/cat.png"},
			{"id": 24, "name": "Locked Ward", "wardImagePath": "/lol-game-data/assets/ASSETS/UX/WardSkins/locked.png"},
		})
	})
	mux.HandleFunc("/lol-champions/v1/inventories/555/champions/103/skins/103002/chromas", func(w http.ResponseWriter, r *http.Request) {
		write(w, []map[string]any{
			{"id": 103003, "name": "Ruby", "chromaPath": "/lol-game-data/assets/ASSETS/UX/Chroma/dynasty-ahri-ruby.png", "ownership": map[string]any{"owned": true}},
			{"id": 103005, "name": "Pearl", "chromaPath": "/lol-game-data/assets/ASSETS/UX/Chroma/dynasty-ahri-pearl.png", "ownership": map[string]any{"owned": false}},
		})
	})
	return httptest.NewServer(mux)
}

func TestLeagueCollectionPictures(t *testing.T) {
	resetLeagueStore(t)
	lolStore.mu.Lock()
	lolStore.skins, lolStore.skinsAt = nil, timeZero
	lolStore.mu.Unlock()
	lolInv.mu.Lock()
	lolInv.champs, lolInv.owned, lolInv.at = nil, nil, timeZero
	lolInv.mu.Unlock()

	srv := httptest.NewTLSServer(leagueCollectionFixture().Config.Handler)
	defer srv.Close()
	port := strings.TrimPrefix(srv.URL, "https://127.0.0.1:")
	dir := t.TempDir()
	lock := filepath.Join(dir, "lockfile")
	if err := os.WriteFile(lock, []byte("LeagueClient:4242:"+port+":pw-123:https"), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("VALVET_LEAGUE_LOCKFILE", lock)
	t.Setenv("VALVET_LEAGUE_DATA", filepath.Join(dir, "league-matches.json"))

	// Champion cards: owned champions with asset-proxied portrait icons.
	loadout := leagueLoadoutRead(context.Background())
	if len(loadout.Guns) != 2 {
		t.Fatalf("champion cards = %d, want 2: %+v", len(loadout.Guns), loadout.Guns)
	}
	for _, g := range loadout.Guns {
		if !strings.HasPrefix(g.Icon, "/api/league/asset?p=%2Flol-game-data%2Fassets%2Fv1%2Fchampion-icons%2F") {
			t.Fatalf("champion %s icon = %q", g.ID, g.Icon)
		}
	}

	// Wardrobe: every skin for Ahri, owned or not, each with a picture URL.
	skins := leagueLoadoutSkins(context.Background(), "champ-103")
	rows, _ := skins["skins"].([]map[string]any)
	if len(rows) != 3 {
		t.Fatalf("Ahri skins = %d, want 3 (base, Dynasty, Midnight): %#v", len(rows), rows)
	}
	byID := map[string]map[string]any{}
	for _, row := range rows {
		byID[row["id"].(string)] = row
		if icon, _ := row["icon"].(string); icon == "" {
			t.Fatalf("skin %v has no picture: %#v", row["id"], row)
		}
	}
	if byID["103002"] == nil || byID["103002"]["owned"] != true {
		t.Fatalf("Dynasty Ahri should be owned: %#v", byID["103002"])
	}
	if byID["103004"] == nil || byID["103004"]["owned"] == true {
		t.Fatalf("Midnight Ahri should be listed as not owned: %#v", byID["103004"])
	}

	// Emotes, ward skins and chromas: owned ones only, each with a picture.
	flair := leagueFlairRead(context.Background())
	emotes, _ := flair["emotes"].([]leagueFlairItem)
	wards, _ := flair["wards"].([]leagueFlairItem)
	chromas, _ := flair["chromas"].([]leagueFlairItem)
	if len(emotes) != 1 || emotes[0].Name != "GGWP" || !strings.Contains(emotes[0].Icon, "/api/league/asset?p=") {
		t.Fatalf("emotes = %+v", emotes)
	}
	if len(wards) != 1 || wards[0].Name != "Cat Ward" || !strings.Contains(wards[0].Icon, "/api/league/asset?p=") {
		t.Fatalf("wards = %+v", wards)
	}
	if len(chromas) != 1 || chromas[0].ID != "103003" || !strings.Contains(chromas[0].Name, "Dynasty Ahri") || !strings.Contains(chromas[0].Icon, "/api/league/asset?p=") {
		t.Fatalf("chromas = %+v", chromas)
	}
}
