package main

// Valvet-shaped payloads for LOLVET's remaining Valvet pages. The Collection
// page reads /api/loadout in one shape (a banner, a list of cards, owned
// extras); this file fills that shape from the League collection so the same
// page, search box and layout are reused with League champions and skins.

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"sort"
	"strings"
	"time"
)

type leagueLoadoutGun struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Skin  string `json:"skin"`
	Icon  string `json:"icon,omitempty"`
	Buddy string `json:"buddy,omitempty"`
}

type leagueLoadout struct {
	OK          bool               `json:"ok"`
	Error       string             `json:"error,omitempty"`
	Title       string             `json:"title,omitempty"`
	Level       int                `json:"level,omitempty"`
	Card        string             `json:"card,omitempty"`
	Guns        []leagueLoadoutGun `json:"guns"`
	Sprays      []any              `json:"sprays"`
	Expressions []any              `json:"expressions"`
}

// leagueAssetPath turns a League client asset path into the app's own proxy
// URL so the window never talks to the client or a CDN for pictures.
func leagueAssetPath(p string) string {
	p = strings.TrimSpace(p)
	if p == "" {
		return ""
	}
	return "/api/league/asset?p=" + url.QueryEscape(p)
}

func leagueChampIconPath(id int) string {
	if id <= 0 {
		return ""
	}
	return leagueAssetPath(fmt.Sprintf("/lol-game-data/assets/v1/champion-icons/%d.png", id))
}

// leagueLoadoutRead is the /api/league/loadout payload: your champions as the
// cards, each with how many of its skins you own, and your level and name on
// the banner.
func leagueLoadoutRead(ctx context.Context) leagueLoadout {
	out := leagueLoadout{Guns: []leagueLoadoutGun{}, Sprays: []any{}, Expressions: []any{}}
	col := leagueCollectionRead(ctx)
	if !col.OK {
		out.Error = col.Error
		if out.Error == "" {
			out.Error = "League client is not open"
		}
		// Champions read earlier can still be shown when the client closes.
		if len(col.Champions) == 0 {
			return out
		}
	}
	if port, password, ok := leagueLockfile(); ok {
		if v, err := lolStore.getMap(ctx, port, password, "/lol-summoner/v1/current-summoner"); err == nil {
			name := strings.TrimSpace(str(v["gameName"]))
			tag := strings.TrimSpace(str(v["tagLine"]))
			out.Title = name
			if tag != "" && name != "" {
				out.Title = name + "#" + tag
			}
			out.Level = asInt(v["summonerLevel"])
		}
	}

	// Splash for the banner: the freshest non-default owned skin.
	for _, sk := range col.Skins {
		if strings.TrimSpace(sk.Splash) != "" {
			out.Card = leagueAssetPath(sk.Splash)
			break
		}
	}

	seen := map[int]bool{}
	champs := make([]leagueCollChamp, 0, len(col.Champions))
	for _, c := range col.Champions {
		if seen[c.ID] || c.ID <= 0 {
			continue
		}
		seen[c.ID] = true
		if c.Owned || c.FreeToPlay {
			champs = append(champs, c)
		}
	}
	sort.SliceStable(champs, func(i, j int) bool {
		if champs[i].Mastery != champs[j].Mastery {
			return champs[i].Mastery > champs[j].Mastery
		}
		return champs[i].Name < champs[j].Name
	})
	for _, c := range champs {
		gun := leagueLoadoutGun{
			ID:   fmt.Sprintf("champ-%d", c.ID),
			Name: c.Name,
			Icon: leagueChampIconPath(c.ID),
		}
		switch {
		case c.SkinsTotal > 0:
			gun.Skin = fmt.Sprintf("%d of %d skins owned", c.SkinsOwned, c.SkinsTotal)
		case c.Owned:
			gun.Skin = "Champion owned"
		default:
			gun.Skin = "Free to play this week"
		}
		if c.Mastery > 0 {
			gun.Buddy = fmt.Sprintf("Mastery %d · %s points", c.Mastery, leagueCommas(c.Points))
		}
		out.Guns = append(out.Guns, gun)
	}
	if len(out.Guns) == 0 && out.Error == "" {
		out.Error = "No champions owned on this account yet."
	}
	return out
}

func leagueCommas(n int) string {
	s := fmt.Sprint(n)
	if len(s) <= 3 {
		return s
	}
	var b strings.Builder
	lead := len(s) % 3
	if lead > 0 {
		b.WriteString(s[:lead])
		if len(s) > lead {
			b.WriteString(",")
		}
	}
	for i := lead; i < len(s); i += 3 {
		if i > lead {
			b.WriteString(",")
		}
		b.WriteString(s[i : i+3])
	}
	return b.String()
}

// leagueLoadoutSkins lists the skins you own for one champion as the
// Collection page's skin picker expects them.
func leagueLoadoutSkins(ctx context.Context, weapon string) map[string]any {
	out := map[string]any{"skins": []map[string]any{}, "buddies": []any{}}
	id := 0
	if strings.HasPrefix(weapon, "champ-") {
		id = atoiSafe(strings.TrimPrefix(weapon, "champ-"))
	}
	if id <= 0 {
		return out
	}
	col := leagueCollectionRead(ctx)
	skins := make([]map[string]any, 0)
	seen := map[int]bool{}
	for _, sk := range col.Skins {
		if sk.ChampionID != id || sk.Base || seen[sk.ID] {
			continue
		}
		seen[sk.ID] = true
		row := map[string]any{"id": fmt.Sprint(sk.ID), "name": sk.Name}
		if sk.Tile != "" {
			row["icon"] = leagueAssetPath(sk.Tile)
		}
		skins = append(skins, row)
	}
	out["skins"] = skins
	return out
}

func registerLeaguePaneRoutes(mux *http.ServeMux) {
	writeJSON := func(w http.ResponseWriter, v any) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(v)
	}
	mux.HandleFunc("/api/league/loadout", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
		defer cancel()
		if r.Method == http.MethodPost {
			// The Collection page is read-only in League: changing a skin
			// happens in the League client itself.
			writeJSON(w, map[string]any{"error": "Changing skins happens in the League client, not here."})
			return
		}
		if weapon := strings.TrimSpace(r.URL.Query().Get("weapon")); weapon != "" {
			if weapon == "flair" {
				writeJSON(w, map[string]any{"error": "League has no spray slots.", "slots": []any{}, "sprays": []any{}, "expressions": []any{}})
				return
			}
			writeJSON(w, leagueLoadoutSkins(ctx, weapon))
			return
		}
		writeJSON(w, leagueLoadoutRead(ctx))
	})
}
