package main

import (
	"encoding/base64"
	"encoding/json"
	"testing"
)

func leagueRow(t *testing.T, puuid, state string, private any) map[string]any {
	t.Helper()
	return map[string]any{"puuid": puuid, "product": "league_of_legends", "state": state, "private": private}
}

func TestLeagueNestedGameStatusBeatsRootQueueType(t *testing.T) {
	// Newer League clients wrap the status under dat while the queue type sits
	// at the top level. The in-game status must win over the queue field.
	row := leagueRow(t, "11111111-1111-1111-1111-111111111111", "chat", `{"dat":{"gameStatus":"inGame","gameQueueType":"ARAM"},"gameQueueType":"ARAM"}`)
	bucket, label, p := classifyPresences(flattenPresence(row))
	if bucket != "league" || label != "In game" {
		t.Fatalf("bucket=%q label=%q, want league / In game", bucket, label)
	}
	person, _ := friendFromPresence(p, "self", nil)
	if person.State != "In game" || person.Mode != "ARAM" {
		t.Fatalf("state=%q mode=%q, want In game / ARAM", person.State, person.Mode)
	}
	if b, l, _ := classifyLobbyPresence(flattenPresence(row)); b != "league" || l != "In game" {
		t.Fatalf("lobby bucket=%q label=%q, want league / In game", b, l)
	}
	// Queue type alone must not hide the game status.
	if want := presenceBlob(row); presenceRank(row) <= presenceRank(map[string]any{"state": "dnd", "product": "league_of_legends"}) {
		t.Fatalf("queue-only league row should outrank a bare online row (blob=%v)", want)
	}
}

func TestLeagueChampionSelectCountsAsInGame(t *testing.T) {
	blob, _ := json.Marshal(map[string]any{"dat": map[string]any{"gameStatus": "championSelect", "gameQueueType": "RANKED_SOLO_5x5"}, "gameQueueType": "RANKED_SOLO_5x5"})
	for _, private := range []any{string(blob), base64.StdEncoding.EncodeToString(blob)} {
		row := leagueRow(t, "22222222-2222-2222-2222-222222222222", "chat", private)
		_, label, p := classifyPresences(flattenPresence(row))
		if label != "In game" {
			t.Fatalf("champion select label=%q, want In game (private=%T)", label, private)
		}
		person, _ := friendFromPresence(p, "self", nil)
		if person.State != "In game" || person.Mode != "Ranked Solo" {
			t.Fatalf("state=%q mode=%q, want In game / Ranked Solo", person.State, person.Mode)
		}
	}
}

func TestLeagueInQueue(t *testing.T) {
	blob, _ := json.Marshal(map[string]any{"gameStatus": "inQueue", "gameQueueType": "RANKED_FLEX_SR"})
	row := leagueRow(t, "33333333-3333-3333-3333-333333333333", "dnd", base64.StdEncoding.EncodeToString(blob))
	_, label, p := classifyPresences(flattenPresence(row))
	person, _ := friendFromPresence(p, "self", nil)
	if label != "In queue" || person.State != "In queue" || person.Mode != "Ranked Flex" {
		t.Fatalf("label=%q state=%q mode=%q, want In queue / In queue / Ranked Flex", label, person.State, person.Mode)
	}
}

func TestLeagueOnlineStaysOnline(t *testing.T) {
	row := leagueRow(t, "44444444-4444-4444-4444-444444444444", "chat", `{"dat":{"gameStatus":"outOfGame"},"gameQueueType":"ARAM"}`)
	_, label, p := classifyPresences(flattenPresence(row))
	if label != "Online" {
		t.Fatalf("label=%q, want Online", label)
	}
	person, _ := friendFromPresence(p, "self", nil)
	if person.State != "Online" || person.Mode != "" {
		t.Fatalf("out-of-game friend retained a current game mode: %+v", person)
	}
	plain := leagueRow(t, "55555555-5555-5555-5555-555555555555", "dnd", "")
	if _, label, _ := classifyPresences(flattenPresence(plain)); label != "Online" {
		t.Fatalf("plain label=%q, want Online", label)
	}
}

func TestTFTPresenceUsesCurrentSetNameInsteadOfQueueFamily(t *testing.T) {
	row := map[string]any{
		"puuid":   "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		"product": "tft", "state": "chat",
		"private": `{"gameStatus":"inGame","gameQueueType":"RANKED_TFT","gameMode":"Tocker's Trials"}`,
	}
	bucket, label, p := classifyPresences(flattenPresence(row))
	if bucket != "league" || label != "In game" {
		t.Fatalf("bucket=%q label=%q, want league / In game", bucket, label)
	}
	person, _ := friendFromPresence(p, "self", nil)
	if person.State != "In game" || person.Product != "tft" || person.Mode != "Tocker's Trials" {
		t.Fatalf("TFT presence = state:%q product:%q mode:%q, want In game / tft / Tocker's Trials", person.State, person.Product, person.Mode)
	}
}

func TestLeaguePresenceShowsARAMMayhemQueueLabel(t *testing.T) {
	row := leagueRow(t, "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb", "chat", `{"gameStatus":"inGame","gameQueueType":"KIWI"}`)
	_, label, p := classifyPresences(flattenPresence(row))
	if label != "In game" {
		t.Fatalf("label=%q, want In game", label)
	}
	person, _ := friendFromPresence(p, "self", nil)
	if person.State != "In game" || person.Mode != "ARAM: Mayhem" {
		t.Fatalf("Mayhem presence = state:%q mode:%q, want In game / ARAM: Mayhem", person.State, person.Mode)
	}
}

func TestLeaguePresenceDistinguishesPartyLobbyFromMatch(t *testing.T) {
	const self = "11111111-1111-1111-1111-111111111111"
	const kai = "22222222-2222-2222-2222-222222222222"
	const rin = "33333333-3333-3333-3333-333333333333"
	party := map[string]any{"partyId": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "summoners": []any{
		map[string]any{"puuid": self}, map[string]any{"puuid": kai}, map[string]any{"puuid": rin},
	}}
	lobby := leagueRow(t, self, "chat", map[string]any{
		"gameStatus": "inGame", "gameQueueType": "KIWI", "pty": party,
		"packedData": map[string]any{"activity": map[string]any{
			"mode": "game_display_name_queueId_2400", "location": "game_map_displayname_22",
		}},
	})
	if _, label, _ := classifyPresences(flattenPresence(lobby)); label != "In lobby" {
		t.Fatalf("party presence label=%q, want In lobby", label)
	}
	person, _ := friendFromPresence(flattenPresence(lobby)[0], self, nil)
	if person.State != "In lobby" || person.PartySize != 3 || len(person.partyMembers) != 3 {
		t.Fatalf("party presence = %+v members=%v, want a 3-person lobby", person, person.partyMembers)
	}

	match := leagueRow(t, self, "chat", map[string]any{
		"gameStatus": "inGame", "gameQueueType": "KIWI", "pty": party,
		"packedData": map[string]any{"activity": map[string]any{
			"mode": "game_display_name_queueId_2400", "location": "game_map_displayname_22",
			"progress": map[string]any{"type": "START_TIME", "value": "1798377894000"},
		}},
	})
	if _, label, _ := classifyPresences(flattenPresence(match)); label != "In game" {
		t.Fatalf("active match label=%q, want In game", label)
	}
	online := leagueRow(t, self, "chat", `{"gameStatus":"outOfGame"}`)
	if _, label, _ := classifyPresences(flattenPresence(online)); label != "Online" {
		t.Fatalf("online presence label=%q, want Online", label)
	}
}

func TestLeaguePresenceWrappedStatusAndIdle(t *testing.T) {
	// A JSON-encoded nested block inside the private token.
	wrapped, _ := json.Marshal(map[string]any{"dat": `{"gameStatus":"inGame","gameQueueType":"ARAM"}`})
	row := leagueRow(t, "66666666-6666-6666-6666-666666666666", "chat", base64.StdEncoding.EncodeToString(wrapped))
	if _, label, _ := classifyPresences(flattenPresence(row)); label != "In game" {
		t.Fatalf("string-wrapped status label=%q, want In game", label)
	}
	// Status next to product, with no private token at all.
	top := map[string]any{"puuid": "77777777-7777-7777-7777-777777777777", "product": "league_of_legends_live", "state": "chat", "gameStatus": "hostingGame", "gameQueueType": "ARAM"}
	if bucket, label, _ := classifyPresences(flattenPresence(top)); bucket != "league" || label != "In lobby" {
		t.Fatalf("top-level hosting bucket=%q label=%q, want league / In lobby", bucket, label)
	}
	// isIdle is left set while loading into a game: the match must win.
	idleGame := leagueRow(t, "88888888-8888-8888-8888-888888888888", "away", `{"isIdle":true,"gameStatus":"inGame","gameQueueType":"RANKED_SOLO_5x5"}`)
	if _, label, _ := classifyPresences(flattenPresence(idleGame)); label != "In game" {
		t.Fatalf("idle in-game label=%q, want In game", label)
	}
	idleOnly := leagueRow(t, "99999999-9999-9999-9999-999999999999", "chat", `{"isIdle":true,"gameStatus":"outOfGame"}`)
	if _, label, _ := classifyPresences(flattenPresence(idleOnly)); label != "AFK" {
		t.Fatalf("idle out-of-game label=%q, want AFK", label)
	}
}

func TestLeaguePresenceWithQueueIdStaysLeague(t *testing.T) {
	// League rows can carry a non-empty queueId; that must not reroute them
	// through the Valorant session loop.
	blob, _ := json.Marshal(map[string]any{"queueId": "RANKED_SOLO_5x5", "gameStatus": "championSelect", "gameQueueType": "RANKED_SOLO_5x5"})
	row := leagueRow(t, "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "chat", base64.StdEncoding.EncodeToString(blob))
	bucket, label, _ := classifyLobbyPresence(flattenPresence(row))
	if bucket != "league" || label != "In game" {
		t.Fatalf("bucket=%q label=%q, want league / In game", bucket, label)
	}
	if valorantPresence(row) {
		t.Fatal("League presence must not count as a Valorant presence")
	}
}

func TestLeagueMergeDoesNotFlattenRiotGameState(t *testing.T) {
	friends := []friend{{Name: "Kai", Tag: "mid", PUUID: "kai", Product: "league", State: "In game", Mode: "ARAM", Map: "Ornn", Champion: "Ornn"}}
	// The League client row lags behind and knows nothing about the match.
	merged := leagueMergeFriendStatus(append([]friend(nil), friends...), []leagueFriend{{Puuid: "kai", Name: "Kai", Online: true, GameLabel: ""}})
	if len(merged) != 1 || merged[0].State != "In game" || merged[0].Mode != "ARAM" {
		t.Fatalf("merge flattened Riot state: %+v", merged)
	}
	// A fresh League client state still wins.
	merged = leagueMergeFriendStatus(append([]friend(nil), friends...), []leagueFriend{{Puuid: "kai", Name: "Kai", Online: true, InGame: true, GameLabel: "In game · Ranked Solo · Ahri"}})
	if len(merged) != 1 || merged[0].State != "In game" || merged[0].Mode != "Ranked Solo" || merged[0].Map != "Ahri" {
		t.Fatalf("League client state was not applied: %+v", merged)
	}
}
