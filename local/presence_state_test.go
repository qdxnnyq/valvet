package main

import (
	"encoding/json"
	"testing"
)

// A friend's Riot presence for someone who is actually playing: the private
// blob says INGAME. Valvet must report "In game", not just "Online".
func TestValorantFriendInGameIsNotJustOnline(t *testing.T) {
	priv := `{"sessionLoopState":"INGAME","partyOwnerSessionLoopState":"INGAME","partyState":"MATCHED","queueId":"competitive","matchMap":"/Game/Maps/Ascent/Ascent","partySize":2,"maxPartySize":5,"isIdle":false,"competitiveTier":12,"accountLevel":150}`
	row := map[string]any{
		"puuid":     "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		"game_name": "Friend",
		"game_tag":  "0000",
		"state":     "online",
		"product":   "valorant",
		"private":   priv,
	}
	person, _ := friendFromPresence(row, "self", map[int]string{})
	if person.State != "In game" {
		t.Fatalf("in-game friend state = %q, want In game", person.State)
	}
	if person.Map != "Ascent" || person.Rank == "" || person.Level != 150 {
		t.Fatalf("in-game friend details missing: %+v", person)
	}
	// Pre-game and menus must stay distinct from plain Online too.
	for loop, want := range map[string]string{"PREGAME": "Agent select", "MENUS": "In lobby", "MATCHMAKING": "In queue"} {
		blob, _ := json.Marshal(map[string]any{"sessionLoopState": loop})
		row["private"] = string(blob)
		got, _ := friendFromPresence(row, "self", map[int]string{})
		if got.State != want {
			t.Fatalf("loop %s state = %q, want %q", loop, got.State, want)
		}
	}
	row["private"] = `{"isIdle":true}`
	got, _ := friendFromPresence(row, "self", map[int]string{})
	if got.State != "AFK" {
		t.Fatalf("idle friend state = %q, want AFK", got.State)
	}
}

// A games-style presence (valorant nested under games) must keep its state
// after flattening, which is what the lobby list reads.
func TestFlattenedGamePresenceKeepsInGameState(t *testing.T) {
	raw := map[string]any{
		"puuid":     "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
		"game_name": "Nested",
		"game_tag":  "0001",
		"state":     "online",
		"games": map[string]any{
			"valorant": map[string]any{
				"state":   "online",
				"private": `{"sessionLoopState":"INGAME","matchMap":"/Game/Maps/Bind/Bind"}`,
			},
		},
	}
	rows := flattenPresence(raw)
	if len(rows) != 1 {
		t.Fatalf("flattened %d rows", len(rows))
	}
	person, _ := friendFromPresence(rows[0], "self", map[int]string{})
	if person.State != "In game" {
		t.Fatalf("nested in-game state = %q (%v), want In game", person.State, rows[0])
	}
}
