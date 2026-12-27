package main

import (
	"encoding/base64"
	"encoding/json"
	"strings"
	"testing"
)

func TestDecodePrivateBase64AndJSON(t *testing.T) {
	blob, _ := json.Marshal(map[string]any{"dat": map[string]any{"gameStatus": "inGame"}})
	enc := base64.StdEncoding.EncodeToString(blob)
	got := decodePrivate(enc)
	if got == nil || got["dat"] == nil {
		t.Fatalf("base64 private did not decode: %#v", got)
	}
	if got := decodePrivate(`{"dat":{"gameStatus":"inGame"}}`); got == nil {
		t.Fatalf("plain JSON private did not decode")
	}
	if got := decodePrivate(`"` + enc + `"`); got == nil {
		t.Fatalf("quoted base64 private did not decode")
	}
}

func TestRedactSecrets(t *testing.T) {
	in := map[string]any{
		"accessToken":         "secret-access",
		"remoting-auth-token": "pw",
		"nested":              []any{map[string]any{"token": "x", "product": "lol"}},
		"game_name":           "Mira",
	}
	out, _ := json.Marshal(redact(in))
	s := string(out)
	for _, bad := range []string{"secret-access", ":pw", `"pw"`} {
		if strings.Contains(s, bad) {
			t.Fatalf("redact leaked %q: %s", bad, s)
		}
	}
	if !strings.Contains(s, "Mira") || !strings.Contains(s, "lol") {
		t.Fatalf("redact dropped harmless data: %s", s)
	}
}

func TestBuildIndexCrossReferences(t *testing.T) {
	const kai = "11111111-1111-1111-1111-111111111111"
	riotFriends := []map[string]any{{"puuid": kai, "game_name": "Kai", "game_tag": "NA"}}
	presences := []map[string]any{{"puuid": kai, "product": "league_of_legends", "state": "dnd"}}
	league := []map[string]any{{"puuid": kai, "gameName": "Kai", "tagLine": "NA", "lol": map[string]any{"gameStatus": "inGame"}}}
	valvet := []map[string]any{{"puuid": kai, "name": "Kai", "tag": "NA", "state": "Online"}}
	rows := buildIndex(riotFriends, presences, league, nil, valvet, nil, nil)
	if len(rows) != 1 {
		t.Fatalf("rows=%d, want 1", len(rows))
	}
	r := rows[0]
	if r.riotFriend == nil || r.leagueFriend == nil || len(r.presences) != 1 || len(r.valvet) != 1 {
		t.Fatalf("missing cross-reference: %+v", r)
	}
	if !strings.Contains(r.label, "kai#na") {
		t.Fatalf("label=%q, want kai#na", r.label)
	}
}
