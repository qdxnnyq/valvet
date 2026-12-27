package main

import (
	"encoding/base64"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestFriendDiagDecodeAndReport(t *testing.T) {
	const kai = "11111111-1111-1111-1111-111111111111"
	blob, _ := json.Marshal(map[string]any{"dat": map[string]any{"gameStatus": "inGame", "gameQueueType": "ARAM"}})
	raw := map[string]any{
		"riot": map[string]any{
			"friends":   []map[string]any{{"puuid": kai, "game_name": "Kai", "game_tag": "NA"}},
			"presences": []map[string]any{{"puuid": kai, "product": "lol.pvp", "state": "dnd", "private": base64.StdEncoding.EncodeToString(blob)}},
		},
		"league": map[string]any{
			"friends_v1": []map[string]any{{"puuid": kai, "gameName": "Kai", "tagLine": "NA", "availability": "chat", "lol": map[string]any{"gameStatus": "inGame", "gameQueueType": "ARAM"}}},
		},
		"valvet_friends": []map[string]any{{"puuid": kai, "name": "Kai", "tag": "NA", "state": "Online"}},
		"lolvet_friends": []map[string]any{{"puuid": kai, "name": "Kai", "tag": "NA", "state": "Online", "inGame": true, "gameLabel": "In game"}},
	}
	idx := fdBuildIndex(raw)
	if len(idx) != 1 {
		t.Fatalf("rows=%d, want 1", len(idx))
	}
	if got := fdDecodePrivate(str(idx[0].presences[0]["private"])); got == nil || got["dat"] == nil {
		t.Fatalf("private blob did not decode: %#v", got)
	}
	text := fdText(raw, time.Date(2026, 12, 27, 14, 0, 0, 0, time.UTC))
	for _, want := range []string{"Kai#NA", "inGame", "LOLVET /api/league/state", "Raw Riot (redacted)", "Raw League (redacted)"} {
		if !strings.Contains(text, want) {
			t.Fatalf("report missing %q:\n%s", want, text)
		}
	}
	if strings.Contains(text, "password") || strings.Contains(text, "accessToken") {
		t.Fatalf("report leaked a secret key name")
	}
}
