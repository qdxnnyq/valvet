package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type profileNameGate struct {
	live  bool
	calls int
}

// serveProfileNames fakes the Riot endpoints profile() talks to. The name
// service answers only when live is set; match history is empty.
func serveProfileNames(t *testing.T, id, name, tag string, gate *profileNameGate) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case strings.HasSuffix(r.URL.Path, "/name-service/v2/players"):
			gate.calls++
			if !gate.live {
				w.WriteHeader(http.StatusNotFound)
				_, _ = w.Write([]byte(`{}`))
				return
			}
			_, _ = w.Write([]byte(`[{"Subject":"` + id + `","GameName":"` + name + `","TagLine":"` + tag + `"}]`))
		case strings.Contains(r.URL.Path, "/match-history/v1/history/"):
			_, _ = w.Write([]byte(`{"History":[]}`))
		default:
			_, _ = w.Write([]byte(`{}`))
		}
	}))
}

func TestProfilePrefersLiveNameOverCachedMatchRow(t *testing.T) {
	const id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
	gate := &profileNameGate{live: true}
	srv := serveProfileNames(t, id, "Pyhä Paskannus", "lehmä", gate)
	defer srv.Close()

	c := &riotClient{remote: srv.Client()}
	c.remote.Transport = rewriteHost{base: c.remote.Transport, host: srv.Listener.Addr().String()}
	c.session = riotSession{shard: "eu", access: "access", entitlement: "entitlement", version: "1"}
	// The locally cached match still carries the name from when it was played.
	c.recent = []recentMatch{{
		Map: "Ascent", Mode: "Competitive",
		Players: []player{{PUUID: id, Name: "ankerias", Tag: "1111", Agent: "Jett", AgentIcon: "/api/art?u=jett", You: true}},
	}}

	view := c.profile(context.Background(), id)
	if view.Name != "Pyhä Paskannus" || view.Tag != "lehmä" {
		t.Fatalf("profile name = %q#%q, want the live name Pyhä Paskannus#lehmä", view.Name, view.Tag)
	}
	if view.Agent != "Jett" || view.AgentIcon == "" {
		t.Fatalf("profile agent = %q / %q, want the last-played agent kept", view.Agent, view.AgentIcon)
	}
	if gate.calls == 0 {
		t.Fatal("name service was never asked when a cached name existed")
	}
	if pair := c.knownNames[strings.ToLower(id)]; pair[0] != "Pyhä Paskannus" || pair[1] != "lehmä" {
		t.Fatalf("known names = %v, want the live name remembered", pair)
	}
}

func TestProfileFallsBackToCachedNameWhenNameServiceFails(t *testing.T) {
	const id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
	gate := &profileNameGate{live: false}
	srv := serveProfileNames(t, id, "", "", gate)
	defer srv.Close()

	c := &riotClient{remote: srv.Client()}
	c.remote.Transport = rewriteHost{base: c.remote.Transport, host: srv.Listener.Addr().String()}
	c.session = riotSession{shard: "eu", access: "access", entitlement: "entitlement", version: "1"}
	c.recent = []recentMatch{{
		Map: "Bind", Mode: "Competitive",
		Players: []player{{PUUID: id, Name: "Cached", Tag: "0000", Agent: "Reyna", You: true}},
	}}

	view := c.profile(context.Background(), id)
	if view.Name != "Cached" || view.Tag != "0000" {
		t.Fatalf("profile name = %q#%q, want the cached fallback", view.Name, view.Tag)
	}
}
