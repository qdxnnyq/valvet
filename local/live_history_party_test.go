package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"
)

func historyResponse(ids ...string) string {
	rows := make([]map[string]any, 0, len(ids))
	for i, id := range ids {
		rows = append(rows, map[string]any{"MatchID": id, "GameStartTime": 1700000000000 + int64(i)*1000})
	}
	raw, _ := json.Marshal(map[string]any{"History": rows})
	return string(raw)
}

func matchDetailResponse(parties map[string]string) string {
	rows := []map[string]any{}
	for id, party := range parties {
		rows = append(rows, map[string]any{"subject": id, "partyId": party})
	}
	raw, _ := json.Marshal(map[string]any{"players": rows})
	return string(raw)
}

func jsonHTTP(req *http.Request, body string) *http.Response {
	return &http.Response{
		StatusCode: http.StatusOK,
		Header:     make(http.Header),
		Body:       io.NopCloser(strings.NewReader(body)),
		Request:    req,
	}
}

func statusHTTP(req *http.Request, status int) *http.Response {
	return &http.Response{
		StatusCode: status,
		Header:     make(http.Header),
		Body:       io.NopCloser(strings.NewReader("{}")),
		Request:    req,
	}
}

func TestHistoryPartyHintsGroupsPastTeammates(t *testing.T) {
	const (
		a1    = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		a2    = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		e1    = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		e2    = "dddddddd-dddd-dddd-dddd-dddddddddddd"
		s1    = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee"
		s2    = "ffffffff-ffff-ffff-ffff-ffffffffffff"
		m1    = "10000000-0000-0000-0000-000000000001"
		m2    = "10000000-0000-0000-0000-000000000002"
		pastA = "11111111-1111-1111-1111-111111111111"
		pastB = "22222222-2222-2222-2222-222222222222"
		pastC = "33333333-3333-3333-3333-333333333333"
		pastD = "44444444-4444-4444-4444-444444444444"
		pastE = "55555555-5555-5555-5555-555555555555"
	)
	histories := map[string]string{
		a1: historyResponse(m1),
		a2: historyResponse(m1),
		e1: historyResponse(m2),
		e2: historyResponse(m2),
		s1: historyResponse(m2),
		s2: historyResponse(m2),
	}
	details := map[string]string{
		// a1 and a2 partied together; the enemy walked in with a different
		// party on that same team so the cross-team id must not link anyone.
		m1: matchDetailResponse(map[string]string{a1: pastA, a2: pastA, e1: pastB}),
		// e1 and e2 partied together. s1 and s2 were in the match but in
		// their own past parties.
		m2: matchDetailResponse(map[string]string{e1: pastC, e2: pastC, s1: pastD, s2: pastE}),
	}
	c := &riotClient{remote: &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
		path := req.URL.Path
		if strings.HasPrefix(path, "/match-history/v1/history/") {
			id := strings.TrimPrefix(path, "/match-history/v1/history/")
			body, ok := histories[id]
			if !ok {
				return statusHTTP(req, http.StatusNotFound), nil
			}
			return jsonHTTP(req, body), nil
		}
		if strings.HasPrefix(path, "/match-details/v1/matches/") {
			mid := strings.TrimPrefix(path, "/match-details/v1/matches/")
			body, ok := details[mid]
			if !ok {
				return statusHTTP(req, http.StatusNotFound), nil
			}
			return jsonHTTP(req, body), nil
		}
		return statusHTTP(req, http.StatusNotFound), nil
	})}}
	sess := riotSession{region: "na", shard: "na", access: "access", entitlement: "entitlement", version: "release-11.00-shipping-1"}
	players := []player{
		{PUUID: a1, Team: "Blue", You: true},
		{PUUID: a2, Team: "Blue"},
		{PUUID: e1, Team: "Red"},
		{PUUID: e2, Team: "Red"},
		{PUUID: s1, Team: "Red"},
		{PUUID: s2, Team: "Red"},
	}
	hints, complete := c.historyPartyHints(context.Background(), sess, players)
	if !complete {
		t.Fatalf("lookup should be complete, got %+v", hints)
	}
	if hints[a1].id == "" || hints[a1].id != hints[a2].id {
		t.Fatalf("past teammates a1/a2 not grouped: %+v", hints)
	}
	if hints[e1].id == "" || hints[e1].id != hints[e2].id {
		t.Fatalf("past teammates e1/e2 not grouped: %+v", hints)
	}
	if hints[e1].id == hints[a1].id {
		t.Fatalf("separate past parties share a label: %+v", hints)
	}
	if hints[s1].id != "" || hints[s2].id != "" {
		t.Fatalf("players in different past parties were grouped: %+v", hints)
	}
}

func TestHistoryPartyHintsNeverLinksOppositeTeams(t *testing.T) {
	const (
		a1 = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		e1 = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		m1 = "10000000-0000-0000-0000-000000000001"
		p1 = "11111111-1111-1111-1111-111111111111"
	)
	c := &riotClient{remote: &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
		if strings.HasPrefix(req.URL.Path, "/match-history/v1/history/") {
			return jsonHTTP(req, historyResponse(m1)), nil
		}
		if strings.HasPrefix(req.URL.Path, "/match-details/v1/matches/") {
			return jsonHTTP(req, matchDetailResponse(map[string]string{a1: p1, e1: p1})), nil
		}
		return statusHTTP(req, http.StatusNotFound), nil
	})}}
	sess := riotSession{region: "na", shard: "na", access: "access", entitlement: "entitlement", version: "release-11.00-shipping-1"}
	players := []player{{PUUID: a1, Team: "Blue"}, {PUUID: e1, Team: "Red"}}
	hints, complete := c.historyPartyHints(context.Background(), sess, players)
	if !complete {
		t.Fatalf("lookup should be complete")
	}
	if len(hints) != 0 {
		t.Fatalf("opposite teams were grouped from a past party: %+v", hints)
	}
}

func TestHistoryPartyHintsRetriesAfterFailedRequest(t *testing.T) {
	const (
		a1 = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		a2 = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		m1 = "10000000-0000-0000-0000-000000000001"
		p1 = "11111111-1111-1111-1111-111111111111"
	)
	var mu sync.Mutex
	failures := 1
	calls := 0
	c := &riotClient{remote: &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
		path := req.URL.Path
		if strings.HasPrefix(path, "/match-history/v1/history/") {
			mu.Lock()
			calls++
			fail := failures > 0 && strings.HasSuffix(path, a2)
			if fail {
				failures--
			}
			mu.Unlock()
			if fail {
				return statusHTTP(req, http.StatusServiceUnavailable), nil
			}
			return jsonHTTP(req, historyResponse(m1)), nil
		}
		if strings.HasPrefix(path, "/match-details/v1/matches/") {
			return jsonHTTP(req, matchDetailResponse(map[string]string{a1: p1, a2: p1})), nil
		}
		return statusHTTP(req, http.StatusNotFound), nil
	})}}
	sess := riotSession{region: "na", shard: "na", access: "access", entitlement: "entitlement", version: "release-11.00-shipping-1"}
	players := []player{{PUUID: a1, Team: "Blue"}, {PUUID: a2, Team: "Blue"}}
	hints, complete := c.historyPartyHints(context.Background(), sess, players)
	if complete {
		t.Fatalf("a failed history request must mark the lookup incomplete")
	}
	if len(hints) != 0 {
		t.Fatalf("no parties expected while a history is missing: %+v", hints)
	}
	hints, complete = c.historyPartyHints(context.Background(), sess, players)
	if !complete {
		t.Fatalf("retry should complete")
	}
	if hints[a1].id == "" || hints[a1].id != hints[a2].id {
		t.Fatalf("retry did not group the past teammates: %+v", hints)
	}
	if calls < 3 {
		t.Fatalf("failed history was not retried (calls=%d)", calls)
	}
}

func TestKickHistoryPartiesFeedsLiveHints(t *testing.T) {
	const (
		a1 = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		a2 = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
		e1 = "cccccccc-cccc-cccc-cccc-cccccccccccc"
		e2 = "dddddddd-dddd-dddd-dddd-dddddddddddd"
		s1 = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee"
		m1 = "10000000-0000-0000-0000-000000000001"
		p1 = "11111111-1111-1111-1111-111111111111"
		p2 = "22222222-2222-2222-2222-222222222222"
		p3 = "33333333-3333-3333-3333-333333333333"
	)
	histories := map[string]string{
		a1: historyResponse(m1),
		a2: historyResponse(m1),
		e1: historyResponse(m1),
		e2: historyResponse(m1),
		s1: historyResponse(m1),
	}
	client := &http.Client{Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
		path := req.URL.Path
		if strings.HasPrefix(path, "/match-history/v1/history/") {
			id := strings.TrimPrefix(path, "/match-history/v1/history/")
			if body, ok := histories[id]; ok {
				return jsonHTTP(req, body), nil
			}
			return statusHTTP(req, http.StatusNotFound), nil
		}
		if strings.HasPrefix(path, "/match-details/v1/matches/") {
			return jsonHTTP(req, matchDetailResponse(map[string]string{a1: p1, a2: p1, e1: p2, e2: p2, s1: p3})), nil
		}
		return statusHTTP(req, http.StatusNotFound), nil
	})}
	c := &riotClient{remote: client, local: client}
	sess := riotSession{region: "na", shard: "na", access: "access", entitlement: "entitlement", version: "release-11.00-shipping-1"}
	players := []player{
		{PUUID: a1, Team: "Blue", You: true},
		{PUUID: a2, Team: "Blue"},
		{PUUID: e1, Team: "Red"},
		{PUUID: e2, Team: "Red"},
		{PUUID: s1, Team: "Red"},
	}
	c.kickHistoryParties("current-match", sess, players, map[string]partyHint{})

	deadline := time.Now().Add(8 * time.Second)
	for len(c.pastPartyHints("current-match")) == 0 && time.Now().Before(deadline) {
		time.Sleep(25 * time.Millisecond)
	}
	// The match token often carries one shared PartyID for the whole lobby;
	// it must never block the past-match evidence.
	const wrong = "99999999-9999-9999-9999-999999999999"
	weak := map[string]partyHint{}
	for _, id := range []string{a1, a2, e1, e2, s1} {
		weak[id] = partyHint{id: wrong, src: "match"}
	}
	hints := c.completeLivePartyHintsWithLocal(context.Background(), sess, "current-match", players, weak, "", "", nil)
	markActiveParties(players, hints)
	if players[0].Party == "?" || players[0].Party != players[1].Party {
		t.Fatalf("ally past-party not shown on the live board: %+v", players[:2])
	}
	if players[2].Party == "?" || players[2].Party != players[3].Party || players[2].Party == players[0].Party {
		t.Fatalf("enemy past-party not shown as its own group: %+v", players[2:4])
	}
	if players[4].Party != "?" {
		t.Fatalf("enemy who was in a different past party joined the stack: %+v", players[4])
	}
}
