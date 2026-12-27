package main

import (
	"encoding/base64"
	"encoding/json"
	"testing"
)

// The Riot Client can label a League presence row with a product string that
// is not "league_of_legends" while the private blob still carries League's
// gameStatus. That row must still land in the League band as In game.
func TestLeaguePresenceWithUnexpectedProduct(t *testing.T) {
	blob, _ := json.Marshal(map[string]any{
		"dat": map[string]any{"gameStatus": "inGame", "gameQueueType": "ARAM"},
	})
	row := map[string]any{
		"product": "lol.pvp",
		"puuid":   "11111111-1111-1111-1111-111111111111",
		"state":   "dnd",
		"private": base64.StdEncoding.EncodeToString(blob),
	}
	bucket, label := presenceBucket(row)
	if bucket != "league" || label != "In game" {
		t.Fatalf("bucket=%q label=%q, want league / In game", bucket, label)
	}
}
