package main

import (
	"encoding/json"
	"strings"
	"testing"
)

// League friends should show the queue mode and party size (2/5) like Valvet
// does for Valorant friends. The League client publishes the party count in
// several shapes depending on the build, and Riot presence carries it in pty.
func TestLeagueFriendPartyParsing(t *testing.T) {
	raw := []any{
		map[string]any{
			"gameName": "Kai", "gameTag": "mid", "puuid": "p-1", "availability": "chat",
			"lol": map[string]any{"gameStatus": "inGame", "gameQueueType": "ARAM_UNRANKED_5X5", "partySize": 3, "maxPartySize": 5},
		},
		map[string]any{
			"gameName": "Rin", "gameTag": "sup", "puuid": "p-2", "availability": "chat",
			"lol": map[string]any{"gameStatus": "inGame", "gameQueueType": "RANKED_SOLO_5x5", "pty": `{"partyId":"x","summoners":[{"puuid":"a"},{"puuid":"b"}]}`},
		},
		map[string]any{
			"gameName": "Sol", "gameTag": "top", "puuid": "p-3", "availability": "chat",
			"summonerCount": 4, "maxPartySize": 5, "gameStatus": "inGame",
		},
	}

	out := leagueFriendsFrom(raw, map[int]leagueChampion{})
	by := map[string]leagueFriend{}
	for _, f := range out {
		by[f.Puuid] = f
	}
	if f := by["p-1"]; f.PartySize != 3 || f.MaxParty != 5 || f.Queue != "ARAM" {
		t.Errorf("lol.partySize not parsed: %+v", f)
	}
	if f := by["p-2"]; f.PartySize != 2 || f.MaxParty != 5 || f.Queue != "Ranked Solo/Duo" {
		t.Errorf("pty summoner list not counted: %+v", f)
	}
	if f := by["p-2"]; f.partyGroup != "x" || len(f.partyMembers) != 2 {
		t.Errorf("pty group not retained for the live scoreboard: group=%q members=%+v", f.partyGroup, f.partyMembers)
	}
	if f := by["p-3"]; f.PartySize != 4 || f.MaxParty != 5 || f.Queue != "" {
		t.Errorf("top-level summonerCount not parsed: %+v", f)
	}

	// Riot presence pty may arrive as an already decoded object.
	priv := map[string]any{"pty": map[string]any{"partyId": "x", "summoners": []any{map[string]any{"puuid": "a"}, map[string]any{"puuid": "b"}}}}
	if size, max := leagueParty(priv); size != 2 || max != 5 {
		t.Errorf("leagueParty object pty = %d/%d, want 2/5", size, max)
	}
}

func TestLeagueFriendPartyActivitySeparatesLobbyFromGame(t *testing.T) {
	rows := leagueFriendsFrom([]any{
		map[string]any{"gameName": "Kai", "puuid": "kai", "availability": "chat", "lol": map[string]any{
			"gameStatus": "inGame", "gameQueueType": "KIWI", "partySize": 3, "maxPartySize": 5,
		}},
		map[string]any{"gameName": "Rin", "puuid": "rin", "availability": "chat", "lol": map[string]any{
			"gameStatus": "inGame", "gameQueueType": "KIWI",
		}},
		map[string]any{"gameName": "Sol", "puuid": "sol", "availability": "chat", "lol": map[string]any{
			"gameStatus": "outOfGame",
		}},
	}, nil)
	by := map[string]leagueFriend{}
	for _, row := range rows {
		by[row.Puuid] = row
	}
	if state, _, _ := leagueFriendActivity(by["kai"]); state != "In lobby" || by["kai"].InGame {
		t.Fatalf("party friend = %+v, want lobby (not in game)", by["kai"])
	}
	if state, _, _ := leagueFriendActivity(by["rin"]); state != "In game" || !by["rin"].InGame {
		t.Fatalf("active friend = %+v, want In game", by["rin"])
	}
	if state, _, _ := leagueFriendActivity(by["sol"]); state != "Online" {
		t.Fatalf("online friend = %+v, want Online", by["sol"])
	}
}

func TestLeagueFriendModeAndPartySurviveMerge(t *testing.T) {
	friends := []friend{
		{Name: "Kai", Tag: "mid", PUUID: "p-1", State: "In game", Mode: "ARAM", PartySize: 3, MaxParty: 5, Product: "league"},
	}
	// The League client row has no queue and no party count: keep Riot's.
	lcu := []leagueFriend{{Name: "Kai", Tag: "mid", Puuid: "p-1", Online: true, InGame: true, Game: "ingame", GameLabel: "In game"}}
	out := leagueApplyOverlay(friends, lcu)
	if out[0].Mode != "ARAM" || out[0].PartySize != 3 || out[0].MaxParty != 5 {
		t.Errorf("overlay wiped Riot mode/party: %+v", out[0])
	}
	merged := leagueMergeFriendStatus(friends, lcu)
	if merged[0].Mode != "ARAM" || merged[0].PartySize != 3 || merged[0].MaxParty != 5 {
		t.Errorf("merge wiped Riot mode/party: %+v", merged[0])
	}

	// When the client does report a count, it wins.
	lcu[0].PartySize, lcu[0].MaxParty = 2, 5
	out = leagueApplyOverlay(friends, lcu)
	if out[0].PartySize != 2 || out[0].MaxParty != 5 {
		t.Errorf("overlay did not apply client party size: %+v", out[0])
	}
	merged = leagueMergeFriendStatus(friends, lcu)
	if merged[0].PartySize != 2 || merged[0].MaxParty != 5 {
		t.Errorf("merge did not apply client party size: %+v", merged[0])
	}

	// A friend only the League client knows about keeps the count and mode.
	lcu = []leagueFriend{{Name: "Rin", Tag: "sup", Puuid: "p-2", Online: true, InGame: true, Game: "ingame", Queue: "ARAM", GameLabel: "In game · ARAM", PartySize: 2, MaxParty: 5}}
	merged = leagueMergeFriendStatus(nil, lcu)
	if len(merged) != 1 || merged[0].Mode != "ARAM" || merged[0].PartySize != 2 || merged[0].MaxParty != 5 {
		t.Errorf("LCU-only friend missing mode/party: %+v", merged)
	}
	b, _ := json.Marshal(merged[0])
	for _, part := range []string{`"partySize":2`, `"maxParty":5`, `"mode":"ARAM"`} {
		if !strings.Contains(string(b), part) {
			t.Errorf("friend JSON missing %s: %s", part, b)
		}
	}
}

func TestLeaguePartyMergeKeepsOnlyVerifiedLobbyMembers(t *testing.T) {
	const self = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
	const kai = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
	const rin = "cccccccc-cccc-cccc-cccc-cccccccccccc"
	party := []friend{
		{Name: "Me", PUUID: self, You: true, State: "In lobby"},
		{Name: "Kai", PUUID: kai, Product: "league", State: "In lobby"},
		{Name: "Rin", PUUID: rin, Product: "league", State: "In lobby"},
	}
	lcu := []leagueFriend{
		{Name: "Kai", Puuid: kai, Online: true, GameLabel: "In lobby · ARAM: Mayhem"},
		{Name: "Rin", Puuid: rin, Online: true, GameLabel: "In lobby · ARAM: Mayhem"},
		{Name: "Online friend", Puuid: "dddddddd-dddd-dddd-dddd-000000000001", Online: true, GameLabel: "Online"},
		{Name: "Queue friend", Puuid: "dddddddd-dddd-dddd-dddd-000000000002", Online: true, GameLabel: "In queue"},
		{Name: "AFK friend", Puuid: "dddddddd-dddd-dddd-dddd-000000000003", Online: true, Away: true, GameLabel: "Away"},
	}

	got := leagueMergePartyStatus(party, lcu, true)
	if len(got) != 3 {
		t.Fatalf("lobby has %d cards, want self and two verified party members: %+v", len(got), got)
	}
	want := map[string]bool{self: true, kai: true, rin: true}
	for _, person := range got {
		if !want[person.PUUID] {
			t.Errorf("non-party friend leaked into lobby: %+v", person)
		}
		delete(want, person.PUUID)
	}
	if len(want) != 0 {
		t.Errorf("verified party members missing from lobby: %v", want)
	}
}
