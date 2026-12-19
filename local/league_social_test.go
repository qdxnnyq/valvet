package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestLeagueSocialViewAndAddRemove(t *testing.T) {
	if leagueSidePath("-watch") == "" {
		t.Skip("no writable side path")
	}
	// Start from an empty watch file in a temp base.
	t.Setenv("VALVET_LEAGUE_DATA", t.TempDir()+"/league-matches.json")
	saveLeagueWatch(nil)

	mux := http.NewServeMux()
	registerLeagueSocialRoutes(mux)
	call := func(method, path string) leagueSocialView {
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest(method, path, nil))
		if rec.Code != 200 {
			t.Fatalf("%s %s: %d", method, path, rec.Code)
		}
		var v leagueSocialView
		if err := json.Unmarshal(rec.Body.Bytes(), &v); err != nil {
			t.Fatalf("decode: %v (%s)", err, rec.Body.String())
		}
		return v
	}

	// Seed rows the way the watch tick writes them.
	now := time.Now().UnixMilli()
	saveLeagueWatch([]leagueWatchRow{
		{Key: "puuid:a", Name: "Kai", Tag: "EUW", Puuid: "a", Source: "friend", Changes: []leagueWatchChange{
			{At: now - 2000, Kind: "name", Text: "Name changed from OldKai to Kai#EUW"},
			{At: now - 1000, Kind: "lp", Text: "Gained 20 LP (now 40)"},
		}},
		{Key: "puuid:b", Name: "Gone", Tag: "1234", Puuid: "b", Source: "unfriended", Changes: []leagueWatchChange{
			{At: now - 500, Kind: "unfriended", Text: "Gone#1234 is no longer on your friends list"},
		}},
	})
	v := call(http.MethodGet, "/api/league/social")
	if len(v.Watch) != 1 || v.Watch[0].Name != "Kai" || v.Watch[0].Tag != "EUW" {
		t.Fatalf("watch: %+v", v.Watch)
	}
	if len(v.Unfriends) != 1 || v.Unfriends[0].Name != "Gone" || v.Unfriends[0].When == "" {
		t.Fatalf("unfriends: %+v", v.Unfriends)
	}
	if len(v.Renames) != 1 || v.Renames[0].From != "OldKai" || v.Renames[0].To != "Kai" || v.Renames[0].ToTag != "EUW" {
		t.Fatalf("renames: %+v", v.Renames)
	}

	// Add by hand, then confirm the row exists and remove works.
	v = call(http.MethodPost, "/api/league/social?q=WatchMe%23TAG")
	if len(v.Watch) != 2 {
		t.Fatalf("after add: %+v", v.Watch)
	}
	// Removing a friend hides it rather than deleting history.
	v = call(http.MethodDelete, "/api/league/social?q=Kai%23EUW")
	if len(v.Watch) != 1 || v.Watch[0].Name != "WatchMe" {
		t.Fatalf("after remove: %+v", v.Watch)
	}
	// A hidden friend is skipped by the watch tick even while still a friend.
	rows := leagueWatchTick([]leagueFriend{{Name: "Kai", Tag: "EUW", Puuid: "a", Online: true}}, nil, time.Now())
	for _, r := range rows {
		if r.Puuid == "a" && r.Source != "hidden" {
			t.Fatalf("hidden friend came back: %+v", r)
		}
	}
	// Adding again restores it.
	v = call(http.MethodPost, "/api/league/social?q=Kai%23EUW")
	found := false
	for _, w := range v.Watch {
		if w.Name == "Kai" {
			found = true
		}
	}
	if !found {
		t.Fatalf("re-added friend missing: %+v", v.Watch)
	}
}
