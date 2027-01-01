package main

import "testing"

// The League client can send the friend's "lol" block as a JSON string with
// camelCase statuses. Before this, asMap returned nil and every friend looked
// plain Online even while in an ARAM game.
func TestLeagueFriendsFromStringLolBlock(t *testing.T) {
	raw := []any{
		map[string]any{
			"gameName": "Kai", "gameTag": "mid", "puuid": "p-40", "availability": "chat", "icon": 29,
			"lol": `{"gameStatus":"inGame","gameQueueType":"KIWI","championId":79,"rankedTier":"GOLD","rankedDivision":"II","rankedLeaguePoints":42}`,
		},
		map[string]any{
			"gameName": "Rin", "gameTag": "sup", "puuid": "p-41", "availability": "online",
			"lol": `{"gameStatus":"championSelect","gameQueueType":"RANKED_SOLO_5X5"}`,
		},
		map[string]any{
			"gameName": "Mira", "gameTag": "cat", "puuid": "p-self", "availability": "chat",
			"lol": `{"gameStatus":"outOfGame","gameQueueType":"ARAM_UNRANKED_5x5"}`,
		},
		map[string]any{
			"gameName": "Val", "gameTag": "v", "puuid": "p-42", "availability": "online",
			"lol": map[string]any{"gameStatus": "in_queue", "gameQueueType": "RANKED_FLEX_SR"},
		},
	}
	champs := map[int]leagueChampion{79: {ID: 79, Name: "Ornn"}}
	out := leagueFriendsFrom(raw, champs)
	if len(out) != 4 {
		t.Fatalf("want 4 friends, got %d", len(out))
	}
	by := map[string]leagueFriend{}
	for _, f := range out {
		by[f.Puuid] = f
	}
	kai := by["p-40"]
	if kai.Game != "ingame" || !kai.InGame || kai.State != "In game" {
		t.Errorf("Kai (string lol, inGame) not parsed: %+v", kai)
	}
	if kai.GameLabel != "In game · ARAM: Mayhem · Ornn" {
		t.Errorf("Kai label=%q, want In game · ARAM: Mayhem · Ornn", kai.GameLabel)
	}
	if kai.Rank != "Gold II" || kai.LP != 42 {
		t.Errorf("Kai rank=%q lp=%d, want Gold II / 42", kai.Rank, kai.LP)
	}
	rin := by["p-41"]
	if rin.State != "In champ select" || rin.Queue != "Ranked Solo/Duo" || !rin.InGame {
		t.Errorf("Rin (championSelect, 5X5) wrong: %+v", rin)
	}
	mira := by["p-self"]
	if mira.State != "Online" || mira.Queue != "ARAM" || mira.InGame {
		t.Errorf("Mira (outOfGame) should be Online / ARAM: %+v", mira)
	}
	val := by["p-42"]
	if val.State != "In queue" || val.Queue != "Ranked Flex" {
		t.Errorf("Val (in_queue, snake case) wrong: %+v", val)
	}
}

func TestLeagueQueueTypeLabelsAreReachable(t *testing.T) {
	cases := map[string]string{
		"RANKED_SOLO_5X5":   "Ranked Solo/Duo",
		"ranked_solo_5x5":   "Ranked Solo/Duo",
		"RANKED_FLEX_SR":    "Ranked Flex",
		"KIWI":              "ARAM: Mayhem",
		"ARAM_UNRANKED_5x5": "ARAM",
	}
	for in, want := range cases {
		if got := leagueQueueTypeLabel(in); got != want {
			t.Errorf("leagueQueueTypeLabel(%q)=%q, want %q", in, got, want)
		}
	}
}

// Riot presence only says "Online" (and often has no tag) while the League
// client knows the friend is in a game. The merge must still fold them
// together so the card shows In game with the mode and champion.
func TestLeagueMergeTaglessPresenceWithInGameClient(t *testing.T) {
	friends := []friend{
		{Name: "Kai", PUUID: "p-40", State: "Online", Product: "league_of_legends"},
		{Name: "Rin", Tag: "sup", PUUID: "p-41", State: "Online", Product: "league"},
	}
	lcu := []leagueFriend{
		{Name: "Kai", Tag: "mid", Puuid: "p-40", Online: true, InGame: true, Game: "ingame", GameLabel: "In game · ARAM: Mayhem · Ornn", Queue: "ARAM: Mayhem", Champion: "Ornn"},
		{Name: "Rin", Tag: "sup", Online: true, Game: "inqueue", Queue: "Ranked Solo/Duo"},
	}
	out := leagueMergeFriendStatus(append([]friend(nil), friends...), lcu)
	if len(out) != 2 {
		t.Fatalf("want 2 friends, got %d: %+v", len(out), out)
	}
	by := map[string]friend{}
	for _, f := range out {
		by[f.PUUID] = f
	}
	if k := by["p-40"]; k.State != "In game" || k.Mode != "ARAM: Mayhem" || k.Champion != "Ornn" || k.Product != "league" {
		t.Errorf("Kai not merged to In game: %+v", k)
	}
	// Rin has no label but a structured inQueue status: that must still be In queue.
	if r := by["p-41"]; r.State != "In queue" || r.Mode != "Ranked Solo/Duo" {
		t.Errorf("Rin not merged to In queue from structured status: %+v", r)
	}
}

// Two people with the same name but different tags must never be merged.
func TestLeagueMergeDoesNotMixSameNameDifferentTag(t *testing.T) {
	friends := []friend{
		{Name: "Kai", Tag: "one", PUUID: "p-1", State: "Online", Product: "league"},
		{Name: "Kai", Tag: "two", PUUID: "p-2", State: "Online", Product: "league"},
	}
	lcu := []leagueFriend{{Name: "Kai", Tag: "two", Puuid: "p-2", Online: true, InGame: true, Game: "ingame", GameLabel: "In game · ARAM · Ornn"}}
	out := leagueMergeFriendStatus(append([]friend(nil), friends...), lcu)
	if len(out) != 2 {
		t.Fatalf("want 2 friends, got %d", len(out))
	}
	for _, f := range out {
		if f.PUUID == "p-1" && f.State != "Online" {
			t.Errorf("Kai#one was changed by Kai#two's game: %+v", f)
		}
		if f.PUUID == "p-2" && f.State != "In game" {
			t.Errorf("Kai#two should be In game: %+v", f)
		}
	}
}

func TestLeagueLiveRanksFromTopLevelFriendFields(t *testing.T) {
	friends := leagueFriendsFrom([]any{
		map[string]any{
			"gameName": "Kai", "gameTag": "mid", "puuid": "p-40",
			"rankedTier": "GOLD", "rankedDivision": "II", "rankedLeaguePoints": 42, "rankedQueue": "RANKED_SOLO_5x5",
		},
	}, nil)
	snap := &leagueSnapshot{
		Live: &leagueLiveGame{TeamOne: []leaguePlayer{{Name: "Kai", Tag: "mid", Puuid: "p-40"}}},
	}
	leagueStampLiveRanks(snap, friends, leagueYou{})
	got := snap.Live.TeamOne[0]
	if got.Rank != "Gold II" || got.Lp != 42 {
		t.Fatalf("rank from top-level friend fields = %q / %d, want Gold II / 42", got.Rank, got.Lp)
	}
}

// The live board players get rank/LP from the League client's friend list and
// your own ranked stats; unknown players stay empty.
func TestLeagueStampLiveRanks(t *testing.T) {
	snap := &leagueSnapshot{
		Live: &leagueLiveGame{
			OK: true,
			TeamOne: []leaguePlayer{
				{Name: "Mira", Local: true, Puuid: "p-self"},
				{Name: "Kai#mid", Puuid: "p-40"},
				{Name: "Stranger#x", Puuid: "p-99"},
			},
			TeamTwo: []leaguePlayer{{Name: "Rin", Tag: "sup", Puuid: "p-41"}},
		},
		Ranked: leagueRanked{TopTier: "PLATINUM", TopDivision: "II", TopLP: 64},
	}
	friends := []leagueFriend{
		{Name: "Kai", Tag: "mid", Puuid: "p-40", Rank: "Gold II", LP: 42},
		{Name: "Rin", Tag: "sup", Puuid: "p-41", Rank: "Diamond IV", LP: 12},
		{Name: "Mira", Tag: "cat", Puuid: "p-self", Rank: ""},
	}
	you := leagueYou{Name: "Mira", Tag: "cat", Puuid: "p-self"}
	leagueStampLiveRanks(snap, friends, you)
	one := snap.Live.TeamOne
	if one[0].Rank != "Platinum II" || one[0].Lp != 64 {
		t.Errorf("local player rank=%q lp=%d, want Platinum II / 64", one[0].Rank, one[0].Lp)
	}
	if one[1].Rank != "Gold II" || one[1].Lp != 42 {
		t.Errorf("Kai rank=%q lp=%d, want Gold II / 42", one[1].Rank, one[1].Lp)
	}
	if one[2].Rank != "" || one[2].Lp != 0 {
		t.Errorf("unknown player must stay empty: %+v", one[2])
	}
	if two := snap.Live.TeamTwo[0]; two.Rank != "Diamond IV" || two.Lp != 12 {
		t.Errorf("Rin rank=%q lp=%d, want Diamond IV / 12", two.Rank, two.Lp)
	}
}
