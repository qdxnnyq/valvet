package main

// Valvet-shaped social book for LOLVET's Watch page. Valvet's own Watch page
// reads /api/social (watch list, unfriended you, name changes); these
// handlers feed the same fields from the League watch list kept by
// leagueWatchTick, and add or remove names from it.

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type leagueSocialView struct {
	Watch     []friendNote `json:"watch"`
	Unfriends []friendNote `json:"unfriends"`
	Renames   []nameChange `json:"renames"`
}

var leagueSocialMu sync.Mutex

func saveLeagueWatch(rows []leagueWatchRow) {
	if rows == nil {
		rows = []leagueWatchRow{}
	}
	st := leagueWatchState{Rows: rows, At: time.Now().UnixMilli()}
	b, err := json.Marshal(st)
	if err != nil {
		return
	}
	path := leagueSidePath("-watch")
	_ = os.MkdirAll(filepath.Dir(path), 0o755)
	_ = os.WriteFile(path, b, 0o600)
}

func leagueSplitID(raw string) (string, string) {
	name, tag, _ := splitRiotID(strings.TrimSpace(raw))
	return strings.TrimSpace(name), strings.TrimSpace(strings.TrimPrefix(tag, "#"))
}

func leagueWhen(at int64) string {
	if at <= 0 {
		return ""
	}
	return time.UnixMilli(at).UTC().Format(time.RFC3339)
}

// leagueRenameParts opens a "Name changed from A to B" note into its halves.
func leagueRenameParts(text string) (string, string, bool) {
	const prefix = "Name changed from "
	if !strings.HasPrefix(text, prefix) {
		return "", "", false
	}
	rest := strings.TrimPrefix(text, prefix)
	from, to, ok := strings.Cut(rest, " to ")
	if !ok {
		return "", "", false
	}
	return strings.TrimSpace(from), strings.TrimSpace(to), true
}

func leagueSplitTag(full string) (string, string) {
	full = strings.TrimSpace(full)
	if i := strings.LastIndex(full, "#"); i > 0 {
		return strings.TrimSpace(full[:i]), strings.TrimSpace(full[i+1:])
	}
	return full, ""
}

// leagueSocialBookView builds the Watch page payload from the League watch
// list. Friends and names you added by hand are the watch list; rows that
// dropped off the friends list go under "Unfriended you"; name changes come
// from the recorded "name" notes.
func leagueSocialBookView() leagueSocialView {
	rows := readLeagueWatch().Rows
	view := leagueSocialView{Watch: []friendNote{}, Unfriends: []friendNote{}, Renames: []nameChange{}}
	for _, r := range rows {
		when := leagueWhen(r.LastAt)
		switch r.Source {
		case "friend", "manual":
			// Carry the live status, rank and LP the watch tick recorded so
			// the Watch rows match Valvet's: status pill, rank and last game.
			// The tick stores the client's GameLabel ("In game · queue ·
			// champion"), so read the queue and champion out of it.
			state, queue, champ := leagueFriendActivity(leagueFriend{Online: r.Online, InGame: r.InGame, GameLabel: r.Game, Queue: r.Queue})
			if r.InGame && (state == "" || state == "Online" || state == "Offline" || state == "Away") {
				// Rows saved before GameLabel was stored only have the flag.
				state = "In game"
			}
			if state == "" && r.Online {
				state = "Online"
			}
			if queue == "" {
				queue = strings.TrimSpace(r.Queue)
			}
			view.Watch = append(view.Watch, friendNote{
				PUUID: r.Puuid, Name: r.Name, Tag: r.Tag, When: when,
				Online: r.Online, InGame: r.InGame, State: state,
				Queue: queue, Champion: champ, Rank: r.Rank, LP: r.LP,
				Delta: r.Delta, Source: r.Source,
			})
		case "unfriended":
			at := int64(0)
			for _, c := range r.Changes {
				if c.Kind == "unfriended" && c.At > at {
					at = c.At
				}
			}
			view.Unfriends = append(view.Unfriends, friendNote{PUUID: r.Puuid, Name: r.Name, Tag: r.Tag, When: leagueWhen(at)})
		}
		for _, c := range r.Changes {
			if c.Kind != "name" {
				continue
			}
			from, to, ok := leagueRenameParts(c.Text)
			if !ok {
				continue
			}
			fromName, fromTag := leagueSplitTag(from)
			toName, toTag := leagueSplitTag(to)
			view.Renames = append(view.Renames, nameChange{PUUID: r.Puuid, From: fromName, FromTag: fromTag, To: toName, ToTag: toTag, When: leagueWhen(c.At)})
		}
	}
	return view
}

func leagueWatchAdd(id string) leagueSocialView {
	leagueSocialMu.Lock()
	defer leagueSocialMu.Unlock()
	name, tag := leagueSplitID(id)
	if name != "" {
		st := readLeagueWatch()
		key := "name:" + strings.ToLower(name) + "#" + strings.ToLower(tag)
		found := false
		for i := range st.Rows {
			r := &st.Rows[i]
			if strings.EqualFold(r.Name, name) && strings.EqualFold(r.Tag, tag) {
				found = true
				if r.Source == "hidden" {
					r.Source = "manual"
				}
				break
			}
		}
		if !found {
			st.Rows = append([]leagueWatchRow{{
				Key: key, Name: name, Tag: tag, Source: "manual",
				Changes: []leagueWatchChange{{At: time.Now().UnixMilli(), Kind: "added", Text: "Added to watch"}},
			}}, st.Rows...)
		}
		saveLeagueWatch(st.Rows)
	}
	return leagueSocialBookView()
}

func leagueWatchRemove(id string) leagueSocialView {
	leagueSocialMu.Lock()
	defer leagueSocialMu.Unlock()
	name, tag := leagueSplitID(id)
	if name != "" {
		st := readLeagueWatch()
		next := make([]leagueWatchRow, 0, len(st.Rows))
		for _, r := range st.Rows {
			if strings.EqualFold(r.Name, name) && strings.EqualFold(r.Tag, tag) {
				// A friend stays hidden until added again; the watch tick
				// leaves hidden rows alone so Remove sticks.
				if r.Source == "friend" {
					r.Source = "hidden"
					r.Changes = nil
					next = append(next, r)
				}
				continue
			}
			next = append(next, r)
		}
		saveLeagueWatch(next)
	}
	return leagueSocialBookView()
}

func registerLeagueSocialRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/league/social", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		q := r.URL.Query().Get("q")
		switch r.Method {
		case http.MethodPost:
			_ = json.NewEncoder(w).Encode(leagueWatchAdd(q))
		case http.MethodDelete:
			_ = json.NewEncoder(w).Encode(leagueWatchRemove(q))
		default:
			_ = json.NewEncoder(w).Encode(leagueSocialBookView())
		}
	})
}
