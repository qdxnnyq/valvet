package main

import (
	"encoding/base64"
	"encoding/json"
	"testing"
)

func leagueRow(t *testing.T, puuid, state string, private any) map[string]any {
	t.Helper()
	return map[string]any{"puuid": puuid, "product": "league_of_legends", "state": state, "private": private}
}

func TestLeagueNestedGameStatusBeatsRootQueueType(t *testing.T) {
	// Newer League clients wrap the status under dat while the queue type sits
	// at the top level. The in-game status must win over the queue field.
	row := leagueRow(t, "11111111-1111-1111-1111-111111111111", "chat", `{"dat":{"gameStatus":"inGame","gameQueueType":"ARAM"},"gameQueueType":"ARAM"}`)
	bucket, label, p := classifyPresences(flattenPresence(row))
	if bucket != "league" || label != "In game" {
		t.Fatalf("bucket=%q label=%q, want league / In game", bucket, label)
	}
	person, _ := friendFromPresence(p, "self", nil)
	if person.State != "In game" || person.Mode != "ARAM" {
		t.Fatalf("state=%q mode=%q, want In game / ARAM", person.State, person.Mode)
	}
	if b, l, _ := classifyLobbyPresence(flattenPresence(row)); b != "league" || l != "In game" {
		t.Fatalf("lobby bucket=%q label=%q, want league / In game", b, l)
	}
	// Queue type alone must not hide the game status.
	if want := presenceBlob(row); presenceRank(row) <= presenceRank(map[string]any{"state": "dnd", "product": "league_of_legends"}) {
		t.Fatalf("queue-only league row should outrank a bare online row (blob=%v)", want)
	}
}

func TestLeagueChampionSelectCountsAsInGame(t *testing.T) {
	blob, _ := json.Marshal(map[string]any{"dat": map[string]any{"gameStatus": "championSelect", "gameQueueType": "RANKED_SOLO_5x5"}, "gameQueueType": "RANKED_SOLO_5x5"})
	for _, private := range []any{string(blob), base64.StdEncoding.EncodeToString(blob)} {
		row := leagueRow(t, "22222222-2222-2222-2222-222222222222", "chat", private)
		_, label, p := classifyPresences(flattenPresence(row))
		if label != "In game" {
			t.Fatalf("champion select label=%q, want In game (private=%T)", label, private)
		}
		person, _ := friendFromPresence(p, "self", nil)
		if person.State != "In game" || person.Mode != "Ranked Solo" {
			t.Fatalf("state=%q mode=%q, want In game / Ranked Solo", person.State, person.Mode)
		}
	}
}

func TestLeagueInQueue(t *testing.T) {
	blob, _ := json.Marshal(map[string]any{"gameStatus": "inQueue", "gameQueueType": "RANKED_FLEX_SR"})
	row := leagueRow(t, "33333333-3333-3333-3333-333333333333", "dnd", base64.StdEncoding.EncodeToString(blob))
	_, label, p := classifyPresences(flattenPresence(row))
	person, _ := friendFromPresence(p, "self", nil)
	if label != "In queue" || person.State != "In queue" || person.Mode != "Ranked Flex" {
		t.Fatalf("label=%q state=%q mode=%q, want In queue / In queue / Ranked Flex", label, person.State, person.Mode)
	}
}

func TestLeagueOnlineStaysOnline(t *testing.T) {
	row := leagueRow(t, "44444444-4444-4444-4444-444444444444", "chat", `{"dat":{"gameStatus":"outOfGame"},"gameQueueType":"ARAM"}`)
	if _, label, _ := classifyPresences(flattenPresence(row)); label != "Online" {
		t.Fatalf("label=%q, want Online", label)
	}
	plain := leagueRow(t, "55555555-5555-5555-5555-555555555555", "dnd", "")
	if _, label, _ := classifyPresences(flattenPresence(plain)); label != "Online" {
		t.Fatalf("plain label=%q, want Online", label)
	}
}
