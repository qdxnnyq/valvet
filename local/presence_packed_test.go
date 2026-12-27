package main

import (
	"encoding/base64"
	"encoding/json"
	"strings"
	"testing"
)

// Teamfight Tactics puts the match state in the packedData blob (base64 social
// payload) while private only carries the account rank. The friend must still
// show In game with the TFT queue label, and never plain Online, as long as a
// match is running.
func TestTFTInGameFromPackedData(t *testing.T) {
	packed := map[string]any{
		"activity": map[string]any{
			"actors":   []any{},
			"location": "game_map_displayname_22",
			"mode":     "game_display_name_queueId_1090",
			"progress": map[string]any{"type": "START_TIME", "value": "1798377894000"},
			"spectate": "",
		},
		"player": map[string]any{"state": ""},
		"region": "EUW1",
	}
	packedJSON, _ := json.Marshal(packed)
	row := map[string]any{
		"puuid":      "bd513887-fb7e-5336-b5b7-acf3efc9e4e6",
		"game_name":  "Celestia",
		"game_tag":   "2275",
		"state":      "dnd",
		"product":    "teamfighttactics",
		"private":    base64.StdEncoding.EncodeToString([]byte(`{"accountRank":"UNRANKED,,"}`)),
		"packedData": base64.StdEncoding.EncodeToString(packedJSON),
	}
	person, _ := friendFromPresence(row, "self", map[int]string{})
	if person.State != "In game" {
		t.Fatalf("TFT in-game state = %q, want In game", person.State)
	}
	if person.Mode != "TFT" {
		t.Fatalf("TFT mode = %q, want TFT", person.Mode)
	}
	bucket, label, picked := classifyPresences([]map[string]any{
		row,
		{"state": "chat", "product": "riot_client", "puuid": row["puuid"], "game_name": "Celestia", "game_tag": "2275"},
	})
	if bucket != "league" || label != "In game" || picked == nil {
		t.Fatalf("bucket=%q label=%q, want league / In game", bucket, label)
	}
	if leagueStatus(row) != "In game" {
		t.Fatalf("leagueStatus = %q, want In game", leagueStatus(row))
	}

	// Ranked TFT keeps its queue label instead of the generic TFT fallback.
	row["packedData"] = base64.StdEncoding.EncodeToString([]byte(strings.Replace(string(packedJSON), "queueId_1090", "queueId_1100", 1)))
	if got, _ := friendFromPresence(row, "self", nil); got.Mode != "TFT Ranked" || got.State != "In game" {
		t.Fatalf("ranked TFT = %+v, want In game / TFT Ranked", got)
	}

	// A packedData blob with no running activity stays plain Online.
	row["private"] = ""
	row["packedData"] = base64.StdEncoding.EncodeToString([]byte(`{"player":{"state":""},"region":"EUW1"}`))
	if got, _ := friendFromPresence(row, "self", nil); got.State != "Online" {
		t.Fatalf("idle TFT state = %q, want Online", got.State)
	}
}

// League rows that carry the match state only in packedData (no gameStatus in
// private) must also be picked as League in game over the bare Riot Client row.
func TestLeaguePackedDataInGame(t *testing.T) {
	packed, _ := json.Marshal(map[string]any{
		"activity": map[string]any{
			"location": "game_map_displayname_1",
			"mode":     "game_display_name_queueId_420",
			"progress": map[string]any{"type": "START_TIME", "value": "1798377894000"},
		},
	})
	row := map[string]any{
		"puuid":      "11111111-2222-3333-4444-555555555555",
		"game_name":  "Ranked",
		"game_tag":   "EUW",
		"state":      "dnd",
		"product":    "league_of_legends",
		"packedData": base64.StdEncoding.EncodeToString(packed),
	}
	got, _ := friendFromPresence(row, "self", nil)
	if got.State != "In game" || got.Mode != "Ranked Solo" {
		t.Fatalf("packed League row = %+v, want In game / Ranked Solo", got)
	}
}
