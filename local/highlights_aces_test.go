package main

import "testing"

func TestRoundAcesComeFromKillTimeline(t *testing.T) {
	players := []player{{PUUID: "me-1", You: true, Name: "Me"}, {PUUID: "foe-1", Name: "Foe"}}
	rounds := []roundBeat{{N: 1}, {N: 2}, {N: 3}}
	edges := []killEdge{{Round: 1, KID: "me-1", Killer: "You"}, {Round: 1, KID: "me-1", Killer: "You"}, {Round: 1, KID: "me-1", Killer: "You"}, {Round: 1, KID: "me-1", Killer: "You"}, {Round: 1, KID: "me-1", Killer: "You"}}
	// Four kills in round 2 is not an ace.
	for i := 0; i < 4; i++ {
		edges = append(edges, killEdge{Round: 2, KID: "me-1", Killer: "You"})
	}
	edges = append(edges, killEdge{Round: 2, KID: "foe-1", Killer: "Foe"})
	markRoundAces(rounds, edges, players)
	if !rounds[0].Ace || rounds[1].Ace || rounds[2].Ace {
		t.Fatalf("ace flags = %+v, want only round 1", rounds)
	}
	// Round beats loaded from an older pack without the flag get it too.
	pack := roundPack{ID: "m", Edges: edges, Rounds: []roundBeat{{N: 1}, {N: 2}}, Players: players}
	row := pack.asMatch()
	if len(row.Rounds) != 2 || !row.Rounds[0].Ace {
		t.Fatalf("pack ace flags missing: %+v", row.Rounds)
	}
}
