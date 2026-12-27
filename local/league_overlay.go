package main

import (
	"context"
	"errors"
	"strings"
	"sync"
	"time"
)

// The League client's friend list knows who is in a match, champion select,
// queue or lobby even when the Riot Client presence row only says "online".
// Valvet's own /api/state reader does not know about the League client, so its
// League friends used to read as plain Online while they were in a game. This
// overlay folds the League client's status into friends that are already on
// the list (Valvet and LOLVET both call it) without adding or removing anyone.

type leagueOverlayCache struct {
	mu      sync.Mutex
	at      time.Time
	friends []leagueFriend
}

var leagueOverlayState leagueOverlayCache

const leagueOverlayTTL = 900 * time.Millisecond

// leagueOverlayRead returns the League client's friends, cached for about a
// second so the frequent /api/state polls do not each hit the client. When the
// League client is closed (or its lockfile is gone) it returns nil.
func leagueOverlayRead(ctx context.Context) []leagueFriend {
	leagueOverlayState.mu.Lock()
	defer leagueOverlayState.mu.Unlock()
	if !leagueOverlayState.at.IsZero() && time.Since(leagueOverlayState.at) < leagueOverlayTTL {
		return leagueOverlayState.friends
	}
	leagueOverlayState.at = time.Now()
	port, password, ok := leagueLockfile()
	if !ok {
		leagueOverlayState.friends = nil
		return nil
	}
	rctx, cancel := context.WithTimeout(ctx, 800*time.Millisecond)
	defer cancel()
	var list any
	var err error
	for _, path := range []string{"/lol-chat/v1/friends", "/lol-chat/v2/friends"} {
		list, err = lolStore.get(rctx, port, password, path)
		if err == nil {
			break
		}
		if !errors.Is(err, errLeagueNotFound) {
			break
		}
	}
	if err == nil {
		// Newer clients wrap the list in an object; unwrap it so the overlay
		// reads the same rows LOLVET's merge does.
		if m := asMap(list); m != nil {
			if inner := pick(m, "friends", "Friends", "data"); inner != nil {
				list = inner
			}
		}
	}
	if err != nil {
		// A single failed read keeps the previous answer only while the
		// cache is fresh; here it is simply dropped so a closed client does
		// not leave stale "In game" labels behind.
		leagueOverlayState.friends = nil
		return nil
	}
	leagueOverlayState.friends = leagueFriendsFrom(list, lolStore.championsSnapshot())
	return leagueOverlayState.friends
}

// leagueOverlayFriends folds the League client's live game status into
// existing friend cards. Only rows already present are changed; a League
// friend is never added here (LOLVET's own merge does that on its page).
func leagueOverlayFriends(ctx context.Context, friends []friend) []friend {
	if len(friends) == 0 {
		return friends
	}
	lcu := leagueOverlayRead(ctx)
	if len(lcu) == 0 {
		return friends
	}
	return leagueApplyOverlay(friends, lcu)
}

// leagueApplyOverlay is the pure half: the friend list plus a League client
// friend list go in, updated cards come out.
func leagueApplyOverlay(friends []friend, lcu []leagueFriend) []friend {
	if len(friends) == 0 || len(lcu) == 0 {
		return friends
	}
	byPUUID := map[string]int{}
	byName := map[string][]int{}
	for i, f := range friends {
		if f.You || f.Owner {
			continue
		}
		if f.PUUID != "" {
			byPUUID[strings.ToLower(f.PUUID)] = i
		}
		if f.Name != "" {
			key := strings.ToLower(f.Name)
			if f.Tag != "" {
				key += "#" + strings.ToLower(f.Tag)
			}
			byName[key] = append(byName[key], i)
		}
	}
	match := func(lf leagueFriend) int {
		if lf.Puuid != "" {
			if idx, ok := byPUUID[strings.ToLower(lf.Puuid)]; ok {
				return idx
			}
		}
		if lf.Name != "" {
			key := strings.ToLower(lf.Name)
			if lf.Tag != "" {
				if list := byName[key+"#"+strings.ToLower(lf.Tag)]; len(list) == 1 {
					return list[0]
				}
			}
			bare := byName[key]
			if len(bare) == 1 && (friends[bare[0]].Tag == "" || lf.Tag == "") {
				return bare[0]
			}
		}
		return -1
	}
	out := friends
	copied := false
	for _, lf := range lcu {
		if lf.Puuid == "" && lf.Name == "" {
			continue
		}
		idx := match(lf)
		if idx < 0 {
			continue
		}
		state, mode, champ := leagueFriendActivity(lf)
		cur := strings.ToLower(strings.TrimSpace(out[idx].State))
		active := state == "In game" || state == "In champ select" || state == "In queue" || state == "In lobby"
		if !active {
			// Never flatten a Riot-presence match into Online; only show
			// Away for a friend who was plain Online and is now away.
			if state != "Away" || (cur != "" && cur != "online") {
				continue
			}
		}
		if !copied {
			out = append([]friend(nil), friends...)
			copied = true
		}
		f := &out[idx]
		if active {
			f.Product = "league"
			f.State = state
			if mode != "" {
				f.Mode = mode
			}
			f.Map = champ
			f.Champion = champ
			f.Idle = false
			if lf.PartySize > 0 {
				f.PartySize, f.MaxParty = lf.PartySize, lf.MaxParty
			} else if lf.MaxParty > 0 && f.PartySize > 0 {
				f.MaxParty = lf.MaxParty
			}
			if label := leagueFriendRankLabel(lf); label != "" {
				f.Rank = label
			}
			if f.Level == 0 {
				f.Level = lf.Level
			}
			if lf.Icon > 0 {
				f.Card = leagueProfileIconPath(lf.Icon)
			}
		} else {
			f.State = "Away"
			f.Mode, f.Map, f.Champion = "", "", ""
		}
	}
	return out
}
