package main

// League friends, presence and your lobby come from Valvet's own Riot Client
// reader (lobby.go: gatherPresences, friendSet, classifyLobbyPresence,
// friendFromPresence, sortFriends, applyCardArt). This file only supplies the
// Riot Client lockfile and chat session and keeps Valvet's most recent
// lobby read, so LOLVET's Friends and Seen pages render the exact objects
// /api/state hands Valvet.

import (
	"context"
	"strings"
	"sync"
	"time"
)

var leagueRiot struct {
	once    sync.Once
	client  *riotClient
	mu      sync.Mutex
	party   []friend
	friends []friend
	at      time.Time
	ok      bool
}

// leagueRiotClient is the Riot Client reader shared by League polls.
func leagueRiotClient() *riotClient {
	leagueRiot.once.Do(func() {
		if leagueRiot.client == nil {
			leagueRiot.client = newRiotClient()
		}
	})
	return leagueRiot.client
}

// leagueRiotLobbyRead runs Valvet's lobby read against the Riot Client.
// fresh is true when Riot answered this poll; open is true when the Riot
// Client lockfile is there. When Riot stops answering, the last good read is
// kept with fresh=false, exactly like Valvet's own lobby cache.
func leagueRiotLobbyRead(ctx context.Context) (party, friends []friend, at time.Time, fresh, open bool) {
	// Riot presence gets its own short deadline detached from the caller's
	// request budget: a slow League client must never starve the Riot read
	// (which is what carries In game for the rest of the friend list).
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 6*time.Second)
	defer cancel()
	c := leagueRiotClient()
	env, ok := c.openPollEnv(ctx)
	if !ok {
		return nil, nil, time.Time{}, false, false
	}
	// Valvet's phase 2 (live.go): the same lobby call, the same cache and
	// the same fresh stamp that /api/state uses.
	nextParty, nextFriends, _, stamp, answered := c.lobbyPhase(ctx, env)
	nextParty = leagueLobbyParty(nextParty)
	leagueRiot.mu.Lock()
	defer leagueRiot.mu.Unlock()
	if answered {
		leagueRiot.party = nextParty
		leagueRiot.friends = nextFriends
		leagueRiot.at = stamp
		leagueRiot.ok = true
	}
	if !leagueRiot.ok {
		return nil, nil, time.Time{}, false, true
	}
	party = leagueRiot.party
	if !answered {
		party = leagueLobbySelf(party)
	}
	return append([]friend(nil), party...), append([]friend(nil), leagueRiot.friends...), leagueRiot.at, answered, true
}

func leagueLobbySelf(rows []friend) []friend {
	for _, row := range rows {
		if row.You {
			row.partyMembers = nil
			row.PartySize = 0
			row.MaxParty = 0
			return []friend{row}
		}
	}
	return nil
}

func leagueLobbyParty(rows []friend) []friend {
	var self *friend
	for i := range rows {
		if rows[i].You {
			self = &rows[i]
			break
		}
	}
	if self == nil {
		return nil
	}
	if self.PUUID == "" {
		return []friend{*self}
	}
	members := map[string]bool{strings.ToLower(self.PUUID): true}
	for _, id := range self.partyMembers {
		members[strings.ToLower(id)] = true
	}
	max := self.MaxParty
	if max <= 0 {
		max = 5
	}
	if (self.PartySize > 0 && len(members) > self.PartySize) || len(members) > max {
		members = map[string]bool{strings.ToLower(self.PUUID): true}
	}
	out := make([]friend, 0, len(members))
	for _, row := range rows {
		if members[strings.ToLower(row.PUUID)] {
			out = append(out, row)
		}
	}
	return out
}

// leagueWatchFriendsFrom turns Valvet's friend rows into Watch list rows for
// the Riot-only path (the League client adds rank and LP when it is open).
func leagueWatchFriendsFrom(rows []friend) []leagueFriend {
	out := make([]leagueFriend, 0, len(rows))
	for _, f := range rows {
		if f.You {
			continue
		}
		state := f.State
		low := strings.ToLower(state)
		row := leagueFriend{
			Name: f.Name, Tag: f.Tag, Puuid: f.PUUID,
			Online:    low != "offline" && low != "",
			InGame:    low == "in game" || low == "in champ select",
			GameLabel: state,
			Queue:     f.Mode,
		}
		switch low {
		case "in game":
			row.Game = "ingame"
		case "in champ select":
			row.Game = "championselect"
		case "in queue":
			row.Game = "inqueue"
		case "in lobby":
			row.Game = "lobby"
		}
		out = append(out, row)
	}
	return out
}
