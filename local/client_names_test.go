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

func TestHistoryNamesAreRememberedForLiveGames(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	const hidden = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
	client := &riotClient{}
	rows := []profileMatch{{Players: []player{
		{PUUID: hidden, Name: "Quiet", Tag: "hide"},
		{PUUID: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", Name: "Loud", Tag: "one"},
	}}}
	client.fillRosterNames(t.Context(), riotSession{}, rows)
	live := []player{{PUUID: hidden, Name: "Player"}}
	client.applyKnownNames(live)
	if live[0].Name != "Quiet" || live[0].Tag != "hide" {
		t.Fatalf("history name not remembered for live: %+v", live[0])
	}
}
