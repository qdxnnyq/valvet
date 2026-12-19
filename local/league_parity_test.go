package main

import "testing"

func TestLeagueMayhemNameFromMode(t *testing.T) {
	if got := leagueQueueName(450, "KIWI"); got != "ARAM: Mayhem" {
		t.Fatalf("queue name = %q, want ARAM: Mayhem", got)
	}
	if got := leagueQueueName(3270, "KIWI"); got != "ARAM: Mayhem" {
		t.Fatalf("queue name = %q, want ARAM: Mayhem", got)
	}
	if got := leagueModeLabel(450, "KIWI", ""); got != "Mayhem" {
		t.Fatalf("mode label = %q, want Mayhem", got)
	}
	if got := leagueQueueName(450, "ARAM"); got != "ARAM" {
		t.Fatalf("plain ARAM name = %q", got)
	}
}

func TestLeagueRecordsLongestAndFastest(t *testing.T) {
	rows := []leagueMatch{
		{ID: 1, Champion: "Ahri", Win: true, Duration: 480, Kills: 2, Deaths: 1, Assists: 3},
		{ID: 2, Champion: "Ashe", Win: false, Duration: 2400, Kills: 5, Deaths: 4, Assists: 9},
		{ID: 3, Champion: "Ornn", Win: true, Duration: 1320, Kills: 1, Deaths: 0, Assists: 8},
	}
	recs := leagueRecordsFrom(rows)
	got := map[string]string{}
	for _, r := range recs {
		got[r.Label] = r.Value
	}
	if got["Longest game"] != "40 min" {
		t.Fatalf("longest game = %q, want 40 min", got["Longest game"])
	}
	if got["Fastest win"] != "8 min" {
		t.Fatalf("fastest win = %q, want 8 min", got["Fastest win"])
	}
}

func TestLeagueParseMatchesMillisecondDuration(t *testing.T) {
	game := map[string]any{
		"gameId": 77, "gameCreation": 1700000000000, "gameDuration": 1320000, "queueId": 2400, "gameMode": "KIWI",
		"participantIdentities": []any{
			map[string]any{"participantId": 1, "player": map[string]any{"puuid": "p-me", "gameName": "Mira", "tagLine": "cat", "accountId": "acc-1"}},
			map[string]any{"participantId": 2, "player": map[string]any{"puuid": "p-2", "gameName": "Kai", "tagLine": "mid"}},
		},
		"participants": []any{
			map[string]any{"participantId": 1, "teamId": 100, "championId": 103, "stats": map[string]any{"win": true, "kills": 7, "deaths": 4, "assists": 15, "item0": 6655}},
			map[string]any{"participantId": 2, "teamId": 100, "championId": 79, "stats": map[string]any{"win": true, "kills": 1, "deaths": 3, "assists": 20}},
		},
		"teams": []any{map[string]any{"teamId": 100, "win": "Win"}},
	}
	rows := leagueParseMatches([]any{game}, leagueYou{}, "acc-1", "p-me", nil)
	if len(rows) != 1 {
		t.Fatalf("rows = %d", len(rows))
	}
	if rows[0].Duration != 1320 {
		t.Fatalf("duration = %d, want 1320 seconds", rows[0].Duration)
	}
	if rows[0].Queue != "ARAM: Mayhem" {
		t.Fatalf("queue = %q", rows[0].Queue)
	}
	if len(rows[0].Players) != 2 {
		t.Fatalf("players = %d, want the full scoreboard", len(rows[0].Players))
	}
}

func TestMergeLeagueHistoryUpgradesThinRows(t *testing.T) {
	existing := []leagueMatch{{ID: 5, At: 10, Duration: 1320000, Champion: "Ahri", Players: []leaguePlayer{{Champion: "Ahri", Local: true}}}}
	fresh := []leagueMatch{{ID: 5, At: 10, Duration: 1320, Champion: "Ahri", Players: []leaguePlayer{{Champion: "Ahri", Local: true}, {Champion: "Kai"}}}}
	merged := mergeLeagueHistory(existing, fresh)
	if len(merged) != 1 || len(merged[0].Players) != 2 || merged[0].Duration != 1320 {
		t.Fatalf("merge did not upgrade the saved row: %+v", merged)
	}
}
