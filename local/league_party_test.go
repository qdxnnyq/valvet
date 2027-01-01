package main

import "testing"

func TestLeagueRiotIdentity(t *testing.T) {
	name, tag, puuid := leagueRiotIdentity(map[string]any{
		"summonerName": "Kai#mid", "riotId": "Kai#mid", "puuid": "p-40",
	})
	if name != "Kai" || tag != "mid" || puuid != "p-40" {
		t.Fatalf("live identity = %q/%q/%q", name, tag, puuid)
	}
	name, tag, puuid = leagueRiotIdentity(map[string]any{
		"gameName": "Rin", "tagLine": "sup", "puuid": "p-41",
	})
	if name != "Rin" || tag != "sup" || puuid != "p-41" {
		t.Fatalf("champ select identity = %q/%q/%q", name, tag, puuid)
	}
}

func TestLeagueChampSelectPartyMemo(t *testing.T) {
	cs := map[string]any{
		"localPlayerCellId": 0,
		"myTeam": []any{
			map[string]any{"cellId": 0, "gameName": "Mira", "tagLine": "cat", "puuid": "p-self", "partyId": "party-1", "championId": 103},
			map[string]any{"cellId": 1, "gameName": "Kai", "tagLine": "mid", "puuid": "p-40", "partyId": "party-1", "championId": 1},
			map[string]any{"cellId": 2, "gameName": "Rin", "tagLine": "sup", "puuid": "p-41", "partyId": "party-2", "championId": 412},
		},
		"theirTeam": []any{
			map[string]any{"cellId": 5, "gameName": "Solo", "tagLine": "one", "puuid": "p-99", "partyId": "party-3", "championId": 10},
		},
	}
	out := leagueChampSelectFrom(cs, leagueYou{Name: "Mira", Tag: "cat", Puuid: "p-self"}, nil, nil)
	if len(out.MyTeam) != 3 {
		t.Fatalf("myTeam = %d", len(out.MyTeam))
	}
	if out.MyTeam[0].Premade != "Party A" || out.MyTeam[1].Premade != "Party A" {
		t.Fatalf("party labels = %q, %q", out.MyTeam[0].Premade, out.MyTeam[1].Premade)
	}
	if out.MyTeam[2].Premade != "" {
		t.Fatalf("solo player got party chip %q", out.MyTeam[2].Premade)
	}
	if len(out.Enemies) != 1 || out.Enemies[0].Premade != "" {
		t.Fatalf("enemy solo party = %+v", out.Enemies)
	}
	// The live client API has no party ids: remembered groups fill them in.
	snap := &leagueSnapshot{Live: &leagueLiveGame{
		TeamOne: []leaguePlayer{
			{Name: "Mira", Tag: "cat", Puuid: "p-self"},
			{Name: "Kai", Tag: "mid", Puuid: "p-40"},
			{Name: "Rin", Tag: "sup", Puuid: "p-41"},
		},
	}}
	leaguePartyApply(snap, nil)
	if snap.Live.TeamOne[0].Premade != "Party A" || snap.Live.TeamOne[1].Premade != "Party A" {
		t.Fatalf("live party labels = %q, %q", snap.Live.TeamOne[0].Premade, snap.Live.TeamOne[1].Premade)
	}
	if snap.Live.TeamOne[2].Premade != "" {
		t.Fatalf("live solo player got party chip %q", snap.Live.TeamOne[2].Premade)
	}
}

func TestLeagueFriendPartyRestoresLiveGroupingWithoutChampSelect(t *testing.T) {
	raw := []any{
		map[string]any{
			"gameName": "Mira", "gameTag": "cat", "puuid": "p-self", "availability": "chat",
			"lol": map[string]any{"gameStatus": "inGame", "pty": `{"partyId":"live-party","summoners":[{"puuid":"p-self"},{"puuid":"p-40"}]}`},
		},
		map[string]any{
			"gameName": "Kai", "gameTag": "mid", "puuid": "p-40", "availability": "chat",
			"lol": map[string]any{"gameStatus": "inGame", "pty": `{"partyId":"live-party","summoners":[{"puuid":"p-self"},{"puuid":"p-40"}]}`},
		},
	}
	friends := leagueFriendsFrom(raw, nil)
	snap := &leagueSnapshot{Live: &leagueLiveGame{
		TeamOne: []leaguePlayer{
			{Name: "Mira#cat"},
			{Name: "Kai#mid"},
			{Name: "Solo#one"},
		},
	}}
	leaguePartyApply(snap, friends)
	if snap.Live.TeamOne[0].Premade == "" || snap.Live.TeamOne[0].Premade != snap.Live.TeamOne[1].Premade {
		t.Fatalf("known premade group missing or split: %+v", snap.Live.TeamOne)
	}
	if snap.Live.TeamOne[2].Premade != "" {
		t.Fatalf("unrelated player was assigned a party: %+v", snap.Live.TeamOne[2])
	}
}

func TestLeagueCDNURL(t *testing.T) {
	u, ok := leagueCDNURL("/lol-game-data/assets/ASSETS/Loadouts/SummonerEmotes/TFT/10002_EM_Chibi_Zoe_Inventory.png")
	want := "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/summoneremotes/tft/10002_em_chibi_zoe_inventory.png"
	if !ok || u != want {
		t.Fatalf("cdn url = %q ok=%v", u, ok)
	}
	if _, ok := leagueCDNURL("/lol-game-data/assets/../secret.png"); ok {
		t.Fatal("path traversal accepted")
	}
	if _, ok := leagueCDNURL("https://evil.example/x.png"); ok {
		t.Fatal("external URL accepted")
	}
}
