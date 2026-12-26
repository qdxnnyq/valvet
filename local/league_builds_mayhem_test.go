package main

import (
	"encoding/json"
	"testing"
)

// mayhemFeedFixture is a trimmed copy of Blitz's champion_builds_tags answer
// for Rumble in the mayhem family (queue HOWLING_ABYSS_ARAM): three build
// variants (AP, Bruiser, Tank) in the shape the feed really sends (starting
// items with string ids, core / situational items with loose ids).
const mayhemFeedFixture = `[
  {
    "rank_plus": "ALL", "games": 48660, "win_rate": 0.5310521989313605, "pick_rate": 0.728301378474249,
    "patch": "16.24", "name_tags": ["AP"],
    "startingItems": [
      {"games": 5200, "itemIds": ["1056", "2003"], "win_rate": 0.5301, "pick_rate": 0.12},
      {"games": 4100, "itemIds": ["1001", "1056", "2031"], "win_rate": 0.5412, "pick_rate": 0.084}
    ],
    "coreItems": [
      {"games": 8300, "itemIds": ["6653", "3020", "3118"], "win_rate": 0.5521, "pick_rate": 0.2},
      {"games": 5100, "itemIds": ["6653", "3020", "4645"], "win_rate": 0.5402, "pick_rate": 0.11},
      {"games": 3900, "itemIds": ["6653", "3118", "4645"], "win_rate": 0.5388, "pick_rate": 0.08},
      {"games": 900, "itemIds": ["6653", "3020", "3089"], "win_rate": 0.5201, "pick_rate": 0.02}
    ],
    "itemsAfterCore": {
      "6653,3020,3118": {
        "1": [{"games": 3100, "itemIds": [4645], "win_rate": 0.5601}, {"games": 1200, "itemIds": [3089], "win_rate": 0.551}],
        "2": [{"games": 800, "itemIds": [4645, 3089], "win_rate": 0.58}]
      }
    },
    "situationalItems": [
      {"itemId": 3165, "games": 2100, "win_rate": 0.5731, "pick_rate": 0.06},
      {"itemId": 3135, "games": 980, "win_rate": 0.561, "pick_rate": 0.03},
      {"itemId": 3157, "games": 240, "win_rate": 0.551, "pick_rate": 0.007}
    ],
    "keystone": [{"keystone_id": 8128, "treeId": 8100, "pick_rate": 0.61, "games": 18000}],
    "runes": [
      {"runeId": 8126, "treeId": 8100, "index": 0, "pick_rate": 0.42},
      {"runeId": 8139, "treeId": 8100, "index": 1, "pick_rate": 0.51},
      {"runeId": 8138, "treeId": 8100, "index": 2, "pick_rate": 0.55},
      {"runeId": 8226, "treeId": 8200, "index": 3, "pick_rate": 0.48},
      {"runeId": 8210, "treeId": 8200, "index": 4, "pick_rate": 0.37}
    ],
    "shards": {"offenseShard": [{"shard_id": 5008, "pick_rate": 0.7}], "flexShard": [{"shard_id": 5008, "pick_rate": 0.4}], "defenseShard": [{"shard_id": 5011, "pick_rate": 0.5}]},
    "summonerSpells": [
      {"summonerSpellIds": [4, 32], "pick_rate": 0.77},
      {"summonerSpellIds": [4, 14], "pick_rate": 0.12}
    ],
    "skillOrders": [
      {"skillOrder": [1, 2, 3, 1, 1, 4, 1, 3, 1, 3, 4, 3, 3, 2, 2, 4, 2, 2], "pick_rate": 0.33},
      {"skillOrder": [3, 2, 1, 3, 3, 4], "pick_rate": 0.21}
    ]
  },
  {
    "rank_plus": "ALL", "games": 1795, "win_rate": 0.5866295264623955, "pick_rate": 0.02686602906619969,
    "patch": "16.24", "name_tags": ["Bruiser"],
    "startingItems": [{"games": 210, "itemIds": ["1056", "2003"], "win_rate": 0.571, "pick_rate": 0.15}],
    "coreItems": [
      {"games": 420, "itemIds": ["6653", "3020", "4633"], "win_rate": 0.591, "pick_rate": 0.22},
      {"games": 260, "itemIds": ["6653", "4633", "3116"], "win_rate": 0.578, "pick_rate": 0.13}
    ],
    "itemsAfterCore": {"6653,3020,4633": {"1": [{"games": 140, "itemIds": [3116], "win_rate": 0.59}, {"games": 60, "itemIds": [3135], "win_rate": 0.57}]}},
    "situationalItems": [
      {"itemId": 4401, "games": 90, "win_rate": 0.58, "pick_rate": 0.04},
      {"itemId": 3068, "games": 70, "win_rate": 0.56, "pick_rate": 0.03}
    ],
    "keystone": [{"keystone_id": 8437, "treeId": 8400, "pick_rate": 0.7}],
    "runes": [
      {"runeId": 8446, "treeId": 8400, "index": 1, "pick_rate": 0.6},
      {"runeId": 8444, "treeId": 8400, "index": 2, "pick_rate": 0.5},
      {"runeId": 8451, "treeId": 8400, "index": 3, "pick_rate": 0.4},
      {"runeId": 8009, "treeId": 8000, "index": 4, "pick_rate": 0.4}
    ],
    "summonerSpells": [{"summonerSpellIds": [4, 32], "pick_rate": 0.71}],
    "skillOrders": [{"skillOrder": [1, 2, 3, 1, 1, 4, 1, 3, 1, 3, 4, 3, 3, 2, 2, 4, 2, 2], "pick_rate": 0.4}]
  },
  {
    "rank_plus": "ALL", "games": 310, "win_rate": 0.548, "pick_rate": 0.005, "patch": "16.24", "name_tags": ["Tank"],
    "startingItems": [{"games": 60, "itemIds": ["2031", "2003"], "pick_rate": 0.19}],
    "coreItems": [{"games": 110, "itemIds": ["3068", "3047", "3111"], "win_rate": 0.56, "pick_rate": 0.3}],
    "situationalItems": [{"itemId": 3193, "games": 30, "win_rate": 0.55, "pick_rate": 0.1}],
    "keystone": [{"keystone_id": 8437, "treeId": 8400, "pick_rate": 0.8}],
    "runes": [{"runeId": 8446, "treeId": 8400, "index": 1, "pick_rate": 0.7}],
    "summonerSpells": [{"summonerSpellIds": [4, 32], "pick_rate": 0.8}],
    "skillOrders": [{"skillOrder": [1, 2, 3, 1], "pick_rate": 0.5}]
  }
]`

func mayhemTestCatalog() (map[int]leagueBlitzItem, map[int]leagueBlitzRune, map[int]string, map[int]leagueBlitzItem) {
	items := map[int]leagueBlitzItem{
		6653: {ID: 6653, Name: "Liandry's Torment"}, 3020: {ID: 3020, Name: "Sorcerer's Shoes"},
		3118: {ID: 3118, Name: "Malignance"}, 4645: {ID: 4645, Name: "Shadowflame"},
		3089: {ID: 3089, Name: "Rabadon's Deathcap"}, 3165: {ID: 3165, Name: "Morellonomicon"},
		3135: {ID: 3135, Name: "Void Staff"}, 3157: {ID: 3157, Name: "Zhonya's Hourglass"},
		1056: {ID: 1056, Name: "Doran's Ring"}, 1001: {ID: 1001, Name: "Boots"}, 2003: {ID: 2003, Name: "Health Potion"},
		2031: {ID: 2031, Name: "Refillable Potion"}, 4633: {ID: 4633, Name: "Riftmaker"},
		3116: {ID: 3116, Name: "Rylai's Crystal Scepter"}, 4401: {ID: 4401, Name: "Heartsteel"},
		3068: {ID: 3068, Name: "Sunfire Aegis"}, 3047: {ID: 3047, Name: "Plated Steelcaps"}, 3111: {ID: 3111, Name: "Mercury's Treads"},
		3193: {ID: 3193, Name: "Randuin's Omen"},
	}
	runes := map[int]leagueBlitzRune{
		8128: {ID: 8128, Name: "Dark Harvest", Tree: "Domination"}, 8126: {ID: 8126, Name: "Cheap Shot", Tree: "Domination"},
		8139: {ID: 8139, Name: "Grisly Mementos", Tree: "Domination"}, 8138: {ID: 8138, Name: "Deep Ward", Tree: "Domination"},
		8226: {ID: 8226, Name: "Manaflow Band", Tree: "Sorcery"}, 8210: {ID: 8210, Name: "Transcendence", Tree: "Sorcery"},
		8437: {ID: 8437, Name: "Grasp of the Undying", Tree: "Resolve"}, 8446: {ID: 8446, Name: "Demolish", Tree: "Resolve"},
		8444: {ID: 8444, Name: "Second Wind", Tree: "Resolve"}, 8451: {ID: 8451, Name: "Overgrowth", Tree: "Resolve"},
		8009: {ID: 8009, Name: "Legend: Alacrity", Tree: "Precision"},
	}
	trees := map[int]string{8100: "Domination", 8200: "Sorcery", 8400: "Resolve", 8000: "Precision"}
	spells := map[int]leagueBlitzItem{4: {ID: 4, Name: "Flash"}, 32: {ID: 32, Name: "Mark"}, 14: {ID: 14, Name: "Ignite"}}
	return items, runes, trees, spells
}

func decodeMayhemFeed(t *testing.T) []map[string]any {
	t.Helper()
	var feed []map[string]any
	if err := json.Unmarshal([]byte(mayhemFeedFixture), &feed); err != nil {
		t.Fatalf("fixture is not valid JSON: %v", err)
	}
	if len(feed) != 3 {
		t.Fatalf("fixture rows = %d, want 3", len(feed))
	}
	return feed
}

func itemNames(set leagueBlitzItemSet) []string {
	out := make([]string, 0, len(set.Items))
	for _, it := range set.Items {
		out = append(out, it.Name)
	}
	return out
}

// The mayhem family reads Blitz's ARAM queue feed, which carries several build
// variants per champion; every variant must reach the payload as its own row.
func TestLeagueBlitzMayhemRowsKeepEveryVariant(t *testing.T) {
	mode, ok := leagueBlitzModes["mayhem"]
	if !ok || mode.Queue != "HOWLING_ABYSS_ARAM" || mode.Slug != "aram-mayhem" {
		t.Fatalf("mayhem mode = %+v, want queue HOWLING_ABYSS_ARAM and slug aram-mayhem", mode)
	}
	items, runes, trees, spells := mayhemTestCatalog()
	rows := leagueBlitzRowsFromFeed(decodeMayhemFeed(t), items, runes, trees, spells)
	if len(rows) != 3 {
		t.Fatalf("rows = %d, want 3 build variants", len(rows))
	}
	for i, tag := range []string{"AP", "Bruiser", "Tank"} {
		if got := rows[i].Tags; len(got) != 1 || got[0] != tag {
			t.Errorf("rows[%d].Tags = %v, want [%s]", i, got, tag)
		}
	}
	if rows[0].Games != 48660 || rows[1].Games != 1795 || rows[2].Games != 310 {
		t.Errorf("games order = %d,%d,%d, want 48660,1795,310", rows[0].Games, rows[1].Games, rows[2].Games)
	}

	ap := rows[0]
	if ap.Rank != "All ranks" || ap.Patch != "16.24" {
		t.Errorf("rank/patch = %q/%q, want All ranks/16.24", ap.Rank, ap.Patch)
	}
	if len(ap.Starters) != 2 || ap.Starters[0].Items[0].Name != "Doran's Ring" || ap.Starters[0].Items[1].Name != "Health Potion" {
		t.Errorf("starters = %+v, want Doran's Ring + Health Potion first", ap.Starters)
	}
	if ap.Starters[0].Pick <= ap.Starters[1].Pick {
		t.Errorf("starters not sorted by pick rate: %v vs %v", ap.Starters[0].Pick, ap.Starters[1].Pick)
	}
	if len(ap.Core) != 3 {
		t.Fatalf("core sets = %d, want 3", len(ap.Core))
	}
	if got := itemNames(ap.Core[0]); len(got) != 3 || got[0] != "Liandry's Torment" || got[1] != "Sorcerer's Shoes" || got[2] != "Malignance" {
		t.Errorf("core[0] = %v, want Liandry's Torment, Sorcerer's Shoes, Malignance", got)
	}
	if len(ap.Next) == 0 || ap.Next[0].Items[0].Name != "Shadowflame" {
		t.Errorf("next = %+v, want Shadowflame first", ap.Next)
	}
	if len(ap.Situational) != 3 || ap.Situational[0].Name != "Morellonomicon" {
		t.Errorf("situational = %+v, want 3 items led by Morellonomicon", ap.Situational)
	}
	if ap.Keystone == nil || ap.Keystone.Name != "Dark Harvest" || ap.PrimaryTree != "Domination" || ap.SecondaryT != "Sorcery" {
		t.Errorf("runes = %+v / %q / %q, want Dark Harvest, Domination, Sorcery", ap.Keystone, ap.PrimaryTree, ap.SecondaryT)
	}
	if len(ap.Primary) != 3 || len(ap.Secondary) != 2 || len(ap.Shards) != 3 {
		t.Errorf("primary/secondary/shards = %d/%d/%d, want 3/2/3", len(ap.Primary), len(ap.Secondary), len(ap.Shards))
	}
	if len(ap.Spells) != 2 || ap.Spells[0].Name != "Flash" || ap.Spells[1].Name != "Mark" {
		t.Errorf("spells = %+v, want Flash + Mark", ap.Spells)
	}
	if len(ap.SkillOrder) != 18 || ap.SkillOrder[0] != 1 || ap.SkillOrder[5] != 4 {
		t.Errorf("skill order = %v, want the 18-step Q>W>E>Q>Q>R order", ap.SkillOrder)
	}

	// Variant 2 is a different build, not a copy of variant 1.
	bruiser := rows[1]
	if len(bruiser.Core) != 2 || len(bruiser.Core[0].Items) != 3 || bruiser.Core[0].Items[2].Name != "Riftmaker" {
		t.Errorf("bruiser core = %+v, want Riftmaker as third item", bruiser.Core)
	}
	if bruiser.Keystone == nil || bruiser.Keystone.Name != "Grasp of the Undying" {
		t.Errorf("bruiser keystone = %+v, want Grasp of the Undying", bruiser.Keystone)
	}
	if got := itemNames(rows[0].Core[0]); got[2] == itemNames(bruiser.Core[0])[2] {
		t.Errorf("variants share the same core build: %v", got)
	}
	if rows[2].Core[0].Items[0].Name != "Sunfire Aegis" {
		t.Errorf("tank core = %+v, want Sunfire Aegis first", rows[2].Core[0].Items)
	}
}

// The rows must survive JSON encoding with the field names the Builds tab
// (and the existing league.probe.cjs fixture) already rely on.
func TestLeagueBlitzMayhemRowsJSONShape(t *testing.T) {
	items, runes, trees, spells := mayhemTestCatalog()
	payload := leagueBlitzResult{
		OK: true, Mode: "mayhem", Queue: leagueBlitzModes["mayhem"].Queue,
		Champion: leagueBlitzChamp{ID: 68, Name: "Rumble"},
		Rows:     leagueBlitzRowsFromFeed(decodeMayhemFeed(t), items, runes, trees, spells),
		Mayhem: &leagueBlitzMayhem{Augments: []leagueBlitzAugment{
			{ID: 3086, Name: "BEES!!!", Tier: 1},
			{ID: 3090, Name: "Primal Fury", Tier: 2},
		}},
	}
	body, err := json.Marshal(payload)
	if err != nil {
		t.Fatalf("marshal payload: %v", err)
	}
	var back struct {
		OK    bool   `json:"ok"`
		Mode  string `json:"mode"`
		Queue string `json:"queue"`
		Rows  []struct {
			Rank        string           `json:"rank"`
			Games       int              `json:"games"`
			Tags        []string         `json:"tags"`
			Starters    []map[string]any `json:"starters"`
			Core        []map[string]any `json:"core"`
			Next        []map[string]any `json:"next"`
			Situational []map[string]any `json:"situational"`
			Spells      []struct {
				Name string `json:"name"`
			} `json:"spells"`
			SkillOrder []int `json:"skillOrder"`
		} `json:"rows"`
		Mayhem *struct {
			Augments []leagueBlitzAugment `json:"augments"`
		} `json:"mayhem"`
	}
	if err := json.Unmarshal(body, &back); err != nil {
		t.Fatalf("payload does not decode: %v\n%s", err, body)
	}
	if !back.OK || back.Mode != "mayhem" || back.Queue != "HOWLING_ABYSS_ARAM" {
		t.Fatalf("payload header = %+v", back)
	}
	if len(back.Rows) != 3 {
		t.Fatalf("payload rows = %d, want 3 variants", len(back.Rows))
	}
	for i, row := range back.Rows {
		if len(row.Starters) == 0 || len(row.Core) == 0 || len(row.Spells) != 2 || len(row.SkillOrder) < 4 || len(row.Tags) == 0 || row.Games == 0 {
			t.Errorf("row %d is missing build fields: %+v", i, row)
		}
	}
	if back.Rows[1].Spells[0].Name != "Flash" || back.Rows[1].SkillOrder[0] != 1 {
		t.Errorf("row 1 spells/skill order = %+v / %v", back.Rows[1].Spells, back.Rows[1].SkillOrder)
	}
	if back.Mayhem == nil || len(back.Mayhem.Augments) != 2 {
		t.Errorf("mayhem augments missing from payload: %+v", back.Mayhem)
	}
}

// A single-variant champion keeps a one-row payload (no picker), and an empty
// feed yields an empty, non-nil slice so the frontend can show its note.
func TestLeagueBlitzRowsFromFeedSingleAndEmpty(t *testing.T) {
	items, runes, trees, spells := mayhemTestCatalog()
	feed := decodeMayhemFeed(t)
	one := leagueBlitzRowsFromFeed(feed[:1], items, runes, trees, spells)
	if len(one) != 1 || one[0].Games != 48660 || len(one[0].Core) != 3 {
		t.Fatalf("single-variant feed = %+v", one)
	}
	empty := leagueBlitzRowsFromFeed(nil, items, runes, trees, spells)
	if empty == nil || len(empty) != 0 {
		t.Fatalf("empty feed = %#v, want empty non-nil slice", empty)
	}
	// An item missing from the catalog still gets a stable placeholder name.
	noCat := leagueBlitzRowsFromFeed(feed[2:3], map[int]leagueBlitzItem{}, nil, nil, nil)
	if len(noCat) != 1 || len(noCat[0].Core) != 1 || noCat[0].Core[0].Items[0].Name != "Item 3068" {
		t.Fatalf("catalog-less row = %+v, want placeholder Item 3068", noCat)
	}
}

// Five published variants are trimmed to the four most played, keeping the
// order stable when game counts tie.
func TestLeagueBlitzCapRows(t *testing.T) {
	rows := []leagueBlitzRow{{Games: 10}, {Games: 50}, {Games: 30}, {Games: 40}, {Games: 20}}
	got := leagueBlitzCapRows(rows)
	if len(got) != 4 {
		t.Fatalf("capped rows = %d, want 4", len(got))
	}
	want := []int{50, 40, 30, 20}
	for i, g := range want {
		if got[i].Games != g {
			t.Fatalf("capped order = %v, want %v", got, want)
		}
	}
}
