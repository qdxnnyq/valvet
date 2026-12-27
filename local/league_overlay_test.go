package main

import "testing"

// Valvet's /api/state friend cards come from Riot presence, which can say
// plain Online for a League friend who is in a match. The League client's
// friend list has the real status and must be folded into those cards.
func TestLeagueApplyOverlayMarksInGame(t *testing.T) {
	friends := []friend{
		{Name: "Kai", Tag: "mid", PUUID: "p-40", State: "Online", Product: "league"},
		{Name: "Rin", Tag: "sup", PUUID: "p-41", State: "In game", Product: "league", Mode: "Ranked Solo/Duo"},
		{Name: "Mira", Tag: "cat", PUUID: "p-self", State: "Online", Product: "league", You: true},
	}
	lcu := []leagueFriend{
		{Name: "Kai", Tag: "mid", Puuid: "p-40", Online: true, InGame: true, Game: "ingame", Queue: "ARAM: Mayhem", Champion: "Ornn", GameLabel: "In game · ARAM: Mayhem · Ornn", Rank: "Gold II", LP: 42, Level: 180, Icon: 29},
		{Name: "Rin", Tag: "sup", Puuid: "p-41", Online: true, Game: "outofgame"},
		{Name: "Mira", Tag: "cat", Puuid: "p-self", Online: true, InGame: true, Game: "ingame", GameLabel: "In game"},
	}
	out := leagueApplyOverlay(friends, lcu)
	if out[0].State != "In game" || out[0].Mode != "ARAM: Mayhem" || out[0].Champion != "Ornn" {
		t.Errorf("Kai not marked in game: %+v", out[0])
	}
	if out[0].Rank != "Gold II · 42 LP" || out[0].Level != 180 {
		t.Errorf("Kai rank/level not filled: %+v", out[0])
	}
	if out[1].State != "In game" || out[1].Mode != "Ranked Solo/Duo" {
		t.Errorf("Rin's Riot-presence match was flattened: %+v", out[1])
	}
	if out[2].State != "Online" {
		t.Errorf("your own card was changed: %+v", out[2])
	}
	// The input slice must not be mutated behind the caller's back.
	if friends[0].State != "Online" {
		t.Errorf("input friends mutated: %+v", friends[0])
	}
}

func TestLeagueFriendsTopLevelGameStatus(t *testing.T) {
	raw := []any{
		map[string]any{"gameName": "Kai", "gameTag": "mid", "puuid": "p-40", "availability": "chat", "gameStatus": "inGame", "gameQueueType": "ARAM_UNRANKED_5x5", "championId": 79},
		map[string]any{"gameName": "Rin", "gameTag": "sup", "puuid": "p-41", "gameStatus": "inGame"},
		map[string]any{"gameName": "Mira", "gameTag": "cat", "puuid": "p-42", "availability": "chat", "lol": map[string]any{"gameStatus": "outOfGame"}, "gameStatus": "championSelect"},
	}
	champs := map[int]leagueChampion{79: {ID: 79, Name: "Ornn"}}
	out := leagueFriendsFrom(raw, champs)
	by := map[string]leagueFriend{}
	for _, f := range out {
		by[f.Puuid] = f
	}
	if kai := by["p-40"]; kai.State != "In game" || kai.Queue != "ARAM" || kai.Champion != "Ornn" {
		t.Errorf("top-level inGame not parsed: %+v", kai)
	}
	if rin := by["p-41"]; !rin.Online || rin.State != "In game" {
		t.Errorf("missing availability with inGame should be online/in game: %+v", rin)
	}
	if mira := by["p-42"]; mira.State != "In champ select" || !mira.InGame {
		t.Errorf("top-level championSelect should win over stale lol outOfGame: %+v", mira)
	}
}

func TestLeagueLolBlockDoubleEncoded(t *testing.T) {
	blk := leagueLolBlock(`"{\"gameStatus\":\"inGame\"}"`)
	if blk == nil || blk["gameStatus"] != "inGame" {
		t.Fatalf("double-encoded lol block not decoded: %#v", blk)
	}
}
