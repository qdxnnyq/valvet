package main

import (
	"encoding/json"
	"os"
	"testing"
)

func TestRoundPackRevisionDropsStaleRoundMarks(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	id := "11111111-2222-3333-4444-555555555555"
	row := recentMatch{
		ID:    id,
		Edges: []killEdge{{Round: 1, T: 100}},
		Rounds: []roundBeat{
			{N: 0, You: true, How: "Elimination", Side: "Attackers"},
			{N: 1, You: false, How: "Elimination", Side: "Attackers"},
		},
		Lines: 1,
	}
	saveRoundPack(row)
	pack, ok := loadRoundPack(id)
	if !ok {
		t.Fatal("saved pack did not load")
	}
	if pack.Rev != roundPackRev || pack.stale() {
		t.Fatalf("saved pack rev = %d, want %d", pack.Rev, roundPackRev)
	}
	if got := pack.usableMatch(); len(got.Rounds) != 2 || len(got.Edges) != 1 {
		t.Fatalf("fresh pack lost data: %+v", got)
	}

	// A pack written before the side-swap fix has no rev and must not show
	// its old round marks, but its kill lines are still valid.
	if err := os.WriteFile(roundPackPath(id), mustJSON(t, roundPack{ID: id, Edges: []killEdge{{Round: 1, T: 100}}, Rounds: []roundBeat{{N: 0, You: true}}, Full: true}), 0o600); err != nil {
		t.Fatal(err)
	}
	old, ok := loadRoundPack(id)
	if !ok || !old.stale() {
		t.Fatalf("old pack = %+v ok=%v, want stale", old, ok)
	}
	match := old.usableMatch()
	if len(match.Rounds) != 0 {
		t.Fatalf("stale pack kept wrong round marks: %+v", match.Rounds)
	}
	if len(match.Edges) != 1 || match.ID != id {
		t.Fatalf("stale pack lost kill lines: %+v", match)
	}
}

func mustJSON(t *testing.T, v any) []byte {
	t.Helper()
	raw, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return raw
}
