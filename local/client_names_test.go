package main

import "testing"

func TestKnownNamesPersistAcrossClients(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	first := &riotClient{}
	first.rememberNames(map[string][2]string{
		"aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee": {"Mate", "one"},
	})
	players := []player{{PUUID: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", Name: "Player"}}
	second := &riotClient{}
	second.applyKnownNames(players)
	if players[0].Name != "Mate" || players[0].Tag != "one" {
		t.Fatalf("saved live name not loaded: %+v", players[0])
	}
}
