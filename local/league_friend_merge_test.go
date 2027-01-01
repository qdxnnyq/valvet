package main

import (
	"strings"
	"testing"
)

// The League client is the source of truth for what a friend is doing. Riot
// presence often only says "Online" for someone sitting in the League client,
// so the LCU friend row has to win: In game / In queue / In lobby with the
// queue and champion filled in.
func TestLeagueFriendActivityFromGameLabel(t *testing.T) {
	cases := []struct {
		name  string
		lf    leagueFriend
		state string
		mode  string
		champ string
	}{
		{"in game full label", leagueFriend{Online: true, InGame: true, GameLabel: "In game · ARAM: Mayhem · Ornn"}, "In game", "ARAM: Mayhem", "Ornn"},
		{"in game structured", leagueFriend{Online: true, InGame: true, GameLabel: "In game · Ranked Solo/Duo", Queue: "Ranked Solo/Duo", Champion: "Ahri"}, "In game", "Ranked Solo/Duo", "Ahri"},
		{"in game queue only", leagueFriend{Online: true, GameLabel: "In game · ARAM"}, "In game", "ARAM", ""},
		{"in queue", leagueFriend{Online: true, InGame: true, GameLabel: "In queue · ARAM: Mayhem"}, "In queue", "ARAM: Mayhem", ""},
		{"in lobby", leagueFriend{Online: true, GameLabel: "In lobby · ARAM"}, "In lobby", "ARAM", ""},
		{"hosting", leagueFriend{Online: true, GameLabel: "Hosting ARAM"}, "In lobby", "", ""},
		{"champ select", leagueFriend{Online: true, GameLabel: "In champ select · Ranked Solo/Duo"}, "In champ select", "Ranked Solo/Duo", ""},
		{"left a game", leagueFriend{Online: true, GameLabel: "Left a game"}, "", "", ""},
		{"away", leagueFriend{Online: true, Away: true}, "Away", "", ""},
		{"online", leagueFriend{Online: true}, "Online", "", ""},
		{"offline", leagueFriend{}, "Offline", "", ""},
	}
	for _, tc := range cases {
		state, mode, champ := leagueFriendActivity(tc.lf)
		if state != tc.state || mode != tc.mode || champ != tc.champ {
			t.Errorf("%s: got (%q, %q, %q), want (%q, %q, %q)", tc.name, state, mode, champ, tc.state, tc.mode, tc.champ)
		}
	}
}

func TestLeagueMergeFriendStatusUsesClientActivity(t *testing.T) {
	you := friend{Name: "Mira", Tag: "cat", PUUID: "p-self", State: "Online", You: true, Product: "riot"}
	owner := friend{Name: "Owner", Tag: "own", PUUID: "p-own", State: "Online", Owner: true, Product: "riot"}
	kai := friend{Name: "Kai", Tag: "mid", PUUID: "p-40", State: "Online", Product: "riot"}
	rin := friend{Name: "Rin", Tag: "sup", PUUID: "p-41", State: "Online", Product: "league"}
	old := friend{Name: "OldPal", Tag: "x", PUUID: "p-42", State: "Offline", Product: "riot"}
	in := []friend{you, owner, kai, rin, old}

	lcu := []leagueFriend{
		// Riot presence says "Online"; the client knows Kai is in a game.
		{Name: "Kai", Tag: "mid", Puuid: "p-40", Online: true, InGame: true, GameLabel: "In game · ARAM: Mayhem · Ornn", Rank: "Gold II", Level: 180},
		// Rin matched by name/tag only: Riot presence has no PUUID match here.
		{Name: "Rin", Tag: "sup", Online: true, InGame: true, GameLabel: "In queue · Ranked Solo/Duo", Rank: "Platinum IV"},
		// Offline in the client: must not overwrite anything.
		{Name: "OldPal", Tag: "x", Puuid: "p-42", Online: false, GameLabel: "In game · ARAM · Teemo"},
		// The summoner and the owner are never rewritten by the friend list.
		{Name: "Mira", Tag: "cat", Puuid: "p-self", Online: true, InGame: true, GameLabel: "In game · ARAM · Ahri"},
		{Name: "Owner", Tag: "own", Puuid: "p-own", Online: true, InGame: true, GameLabel: "In game · ARAM · Ahri"},
		// Only the League client knows Nova: added while online.
		{Name: "Nova", Tag: "bot", Puuid: "p-43", Online: true, GameLabel: "In lobby · ARAM", Level: 55, Icon: 29},
		// Ghost is offline and unknown: skipped entirely.
		{Name: "Ghost", Tag: "zz", Puuid: "p-44", Online: false},
	}

	out := leagueMergeFriendStatus(append([]friend(nil), in...), lcu)
	by := map[string]friend{}
	for _, f := range out {
		by[f.PUUID] = f
	}

	if len(out) != 6 {
		t.Fatalf("want 6 friends (5 + Nova), got %d: %+v", len(out), out)
	}
	if by["p-40"].State != "In game" || by["p-40"].Mode != "ARAM: Mayhem" || by["p-40"].Map != "Ornn" || by["p-40"].Champion != "Ornn" || by["p-40"].Product != "league" || by["p-40"].Rank != "Gold II" || by["p-40"].Level != 180 {
		t.Errorf("Kai not merged from client: %+v", by["p-40"])
	}
	if by["p-41"].State != "In queue" || by["p-41"].Mode != "Ranked Solo/Duo" || by["p-41"].Map != "" || by["p-41"].Rank != "Platinum IV" {
		t.Errorf("Rin not merged by name: %+v", by["p-41"])
	}
	if by["p-42"].State != "Offline" {
		t.Errorf("Offline friend was changed: %+v", by["p-42"])
	}
	if by["p-self"].State != "Online" || by["p-self"].You != true {
		t.Errorf("summoner row was rewritten: %+v", by["p-self"])
	}
	if by["p-own"].State != "Online" || by["p-own"].Owner != true {
		t.Errorf("owner row was rewritten: %+v", by["p-own"])
	}
	nova, ok := by["p-43"]
	if !ok {
		t.Fatalf("client-only friend Nova missing: %+v", out)
	}
	if nova.State != "In lobby" || nova.Mode != "ARAM" || nova.Product != "league" || nova.Level != 55 {
		t.Errorf("Nova row wrong: %+v", nova)
	}
	if !strings.HasPrefix(nova.Card, "/api/league/asset?p=") || !strings.Contains(nova.Card, "profile-icons") {
		t.Errorf("Nova should fall back to a League summoner icon when it has no Riot card: %q", nova.Card)
	}
	if _, ok := by["p-44"]; ok {
		t.Errorf("offline client-only friend Ghost should be skipped")
	}
}

func TestLeagueFreshRiotPresenceIsAuthoritativeForFriendActivity(t *testing.T) {
	lcu := []leagueFriend{{
		Name: "Kai", Tag: "mid", Puuid: "p-40", Online: true, InGame: true,
		Game: "ingame", GameLabel: "In game · ARAM: Mayhem · Ornn",
		Queue: "ARAM: Mayhem", Champion: "Ornn", Rank: "Gold II", LP: 42, Level: 180,
	}}

	online := []friend{{Name: "Kai", Tag: "mid", PUUID: "p-40", Product: "league", State: "Online"}}
	got := leagueMergeFriendStatusWithRiotPresence(online, lcu, true)
	if len(got) != 1 || got[0].State != "Online" || got[0].Mode != "" || got[0].Map != "" {
		t.Fatalf("fresh Riot Online state was replaced by stale LCU activity: %+v", got)
	}
	if got[0].Rank != "Gold II · 42 LP" || got[0].Level != 180 {
		t.Errorf("LCU profile details were not retained: %+v", got[0])
	}

	tft := []friend{{Name: "Kai", Tag: "mid", PUUID: "p-40", Product: "tft", State: "In game", Mode: "Tocker's Trials"}}
	got = leagueMergeFriendStatusWithRiotPresence(tft, lcu, true)
	if len(got) != 1 || got[0].State != "In game" || got[0].Mode != "Tocker's Trials" {
		t.Fatalf("fresh Riot TFT game was replaced by stale LCU activity: %+v", got)
	}
}

func TestLeagueStaleRiotPresenceKeepsExistingClientFallback(t *testing.T) {
	friends := []friend{{Name: "Kai", Tag: "mid", PUUID: "p-40", Product: "league", State: "Online"}}
	lcu := []leagueFriend{{
		Name: "Kai", Tag: "mid", Puuid: "p-40", Online: true, InGame: true,
		Game: "ingame", GameLabel: "In game · ARAM: Mayhem · Ornn", Queue: "ARAM: Mayhem", Champion: "Ornn",
	}}
	got := leagueMergeFriendStatusWithRiotPresence(friends, lcu, false)
	if len(got) != 1 || got[0].State != "In game" || got[0].Mode != "ARAM: Mayhem" || got[0].Map != "Ornn" {
		t.Fatalf("unavailable Riot presence should retain the existing League-client fallback: %+v", got)
	}
}

func TestLeagueMergeFriendStatusKeepsRiotDataWithoutClientList(t *testing.T) {
	in := []friend{{Name: "Kai", Tag: "mid", PUUID: "p-40", State: "In game", Mode: "ARAM: Mayhem · Ornn", Product: "riot"}}
	out := leagueMergeFriendStatus(in, nil)
	if len(out) != 1 || out[0].State != "In game" || out[0].Mode != "ARAM: Mayhem · Ornn" {
		t.Errorf("empty client list must leave Riot presence untouched: %+v", out)
	}
}

func TestLeagueSocialBookCarriesLiveWatchFields(t *testing.T) {
	if leagueSidePath("-watch") == "" {
		t.Skip("no writable side path")
	}
	t.Setenv("VALVET_LEAGUE_DATA", t.TempDir()+"/league-matches.json")
	saveLeagueWatch(nil)

	saveLeagueWatch([]leagueWatchRow{
		{Key: "puuid:p-40", Name: "Kai", Tag: "mid", Puuid: "p-40", Source: "friend", Online: true, InGame: true,
			Queue: "ARAM: Mayhem", Game: "In game · ARAM: Mayhem · Ornn", Rank: "Gold II", LP: 42, Delta: 21, LastAt: 1700000000000},
		{Key: "puuid:p-41", Name: "Rin", Tag: "sup", Puuid: "p-41", Source: "friend", Online: true,
			Queue: "Ranked Solo/Duo", Rank: "Platinum IV", LP: 12, LastAt: 1700000000000},
		{Key: "puuid:p-42", Name: "OldPal", Tag: "x", Puuid: "p-42", Source: "unfriended",
			Changes: []leagueWatchChange{{At: 1700000000000, Kind: "unfriended", Text: "Unfriended you"}}},
		{Key: "puuid:p-40", Name: "Kai", Tag: "mid", Puuid: "p-40", Source: "hidden",
			Changes: []leagueWatchChange{{At: 1700000000000, Kind: "name", Text: "Name changed from OldKai#mid to Kai#mid"}}},
	})

	v := leagueSocialBookView()
	if len(v.Watch) != 2 {
		t.Fatalf("want 2 watch rows, got %d: %+v", len(v.Watch), v.Watch)
	}
	k := v.Watch[0]
	if k.Name != "Kai" || k.State != "In game" || !k.Online || !k.InGame || k.Queue != "ARAM: Mayhem" || k.Champion != "Ornn" || k.Rank != "Gold II" || k.LP != 42 || k.Delta != 21 || k.When == "" {
		t.Errorf("Kai watch row lost live fields: %+v", k)
	}
	if k.PUUID != "p-40" {
		t.Errorf("Kai watch row has no PUUID, Profile button would be missing")
	}
	r := v.Watch[1]
	if r.Name != "Rin" || r.State != "Online" || r.InGame || r.Queue != "Ranked Solo/Duo" || r.Rank != "Platinum IV" || r.LP != 12 || r.Champion != "" {
		t.Errorf("Rin watch row wrong: %+v", r)
	}
	if len(v.Unfriends) != 1 || v.Unfriends[0].Name != "OldPal" {
		t.Errorf("unfriended row missing: %+v", v.Unfriends)
	}
	if len(v.Renames) != 1 || v.Renames[0].From != "OldKai" || v.Renames[0].To != "Kai" {
		t.Errorf("rename row missing: %+v", v.Renames)
	}
}
