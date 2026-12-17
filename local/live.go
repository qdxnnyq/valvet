package main

import (
	"context"
	"encoding/base64"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

func (c *riotClient) noteIdle(asleep, skipStore, skipBook bool) {
	c.mu.Lock()
	c.asleep = asleep
	c.skipStore = skipStore
	c.skipBook = skipBook
	c.mu.Unlock()
}

func (c *riotClient) state(ctx context.Context, pollMode string) snapshot {
	c.mu.Lock()
	if c.asleep && time.Since(c.last) < 45*time.Second && !c.last.IsZero() && (c.snap.OK || c.snap.Error != "") {
		out := c.snap
		players := append([]player(nil), out.Players...)
		c.mu.Unlock()
		c.applyKnownNames(players)
		c.paintRanks(players)
		out.Players = players
		out.Recent = pollRecent(c.recent)
		return c.withRecords(out)
	}
	minGap := 3 * time.Second
	switch c.snap.Phase {
	case "Loading lobby":
		minGap = 15 * time.Second
	case "In game":
		minGap = 15 * time.Second
	case "Agent select":
		minGap = 6 * time.Second
	}
	switch pollMode {
	case "responsive":
		minGap = 2 * time.Second
		switch c.snap.Phase {
		case "In game", "Loading lobby":
			minGap = 5 * time.Second
		case "Agent select":
			minGap = 3 * time.Second
		}
	case "low-impact":
		minGap = 15 * time.Second
		switch c.snap.Phase {
		case "In game", "Loading lobby":
			minGap = 30 * time.Second
		case "Agent select":
			minGap = 15 * time.Second
		}
	}
	if time.Since(c.last) < minGap && !c.last.IsZero() {
		out := c.snap
		players := append([]player(nil), out.Players...)
		c.mu.Unlock()
		c.applyKnownNames(players)
		c.paintRanks(players)
		out.Players = players
		out.Recent = pollRecent(c.recent)
		return c.withRecords(out)
	}
	c.last = time.Now()
	c.mu.Unlock()

	c.readMu.Lock()
	pollCtx, metrics := withLivePollMetrics(ctx)
	started := time.Now()
	next := c.read(pollCtx)
	next.Diagnostics = metrics.snapshot(time.Since(started))
	c.readMu.Unlock()

	c.mu.Lock()
	if next.OK || c.snap.You == "" {
		if (next.Phase == "In game" || next.Phase == "Loading lobby" || next.Phase == "Agent select") && len(next.Players) == 0 && len(c.snap.Players) > 0 {
			prevLive := c.snap.Phase == "In game" || c.snap.Phase == "Loading lobby" || c.snap.Phase == "Agent select"
			sameMap := next.Map == "" || next.Map == "Unknown map" || next.Map == "Lobby" || c.snap.Map == "" || next.Map == c.snap.Map
			if prevLive && sameMap {
				next.Players = append([]player(nil), c.snap.Players...)
				if next.Map == "" || next.Map == "Unknown map" || next.Map == "Lobby" {
					next.Map = c.snap.Map
				}
				if next.Mode == "" {
					next.Mode = c.snap.Mode
				}
				if next.Score1 == nil {
					next.Score1, next.Score2 = c.snap.Score1, c.snap.Score2
				}
			}
		}
		if next.Level == 0 {
			if c.acctLevel > 0 {
				next.Level = c.acctLevel
			} else if c.snap.Level > 0 {
				next.Level = c.snap.Level
			}
		}
		if len(next.Store.Bundles) == 0 && len(c.snap.Store.Bundles) > 0 {
			next.Store.Bundles = append([]bundleView(nil), c.snap.Store.Bundles...)
		}
		stampSelfLevel(next.Party, next.Level)
		c.snap = next
	} else {
		c.snap.Error = next.Error
		c.snap.OK = false
		c.snap.Phase = ""
		c.snap.Players = []player{}
		if next.You != "" {
			c.snap.You = next.You
		}
		if next.Level > 0 {
			c.snap.Level = next.Level
		}
		if len(next.Party) > 0 || len(next.Friends) > 0 {
			stampSelfLevel(next.Party, c.snap.Level)
			c.snap.Party = next.Party
			c.snap.Friends = next.Friends
		}
		if len(next.Store.Offers) > 0 || next.Store.Error != "" || len(next.Store.Bundles) > 0 {
			if len(next.Store.Bundles) == 0 && len(c.snap.Store.Bundles) > 0 {
				next.Store.Bundles = append([]bundleView(nil), c.snap.Store.Bundles...)
			}
			c.snap.Store = next.Store
		}
	}
	c.snap.Diagnostics = next.Diagnostics
	c.snap.Recent = pollRecent(c.recent)
	c.snap.ReadAt = time.Now().Format(time.RFC3339)
	if c.snap.Players == nil {
		c.snap.Players = []player{}
	}
	if c.snap.Recent == nil {
		c.snap.Recent = []recentMatch{}
	}
	if c.snap.Party == nil {
		c.snap.Party = []friend{}
	}
	if c.snap.Friends == nil {
		c.snap.Friends = []friend{}
	}
	if c.snap.Store.Offers == nil {
		c.snap.Store.Offers = []storeItem{}
	}
	out := c.snap
	c.mu.Unlock()
	return c.withRecords(out)
}

func (c *riotClient) read(ctx context.Context) snapshot {
	env, ok := c.openPollEnv(ctx)
	if !ok {
		appLog("Riot client closed")
		return snapshot{Error: "Open the Riot Client. Friend status works from the client even when Valorant is closed.", Players: []player{}, Recent: c.recent, Party: []friend{}, Friends: []friend{}}
	}
	sess := env.sess
	party, friends, livePartyIDs, presenceAt, presenceFresh := c.lobbyPhase(ctx, env)
	presenceStamp := ""
	if !presenceAt.IsZero() {
		presenceStamp = presenceAt.Format(time.RFC3339)
	}
	if env.entErr != nil || sess.puuid == "" || sess.access == "" || sess.entitlement == "" || sess.region == "" || sess.shard == "" {
		return c.clientOnlySnapshot(env, presenceStamp, presenceFresh, party, friends)
	}
	// Phase 3: seed the session and fetch agents, ranks and the daily store.
	sess.region, sess.shard = env.sess.region, env.sess.shard
	c.mu.Lock()
	c.session = sess
	c.mu.Unlock()
	if !env.hot {
		c.ensureAgents(ctx)
		c.ensureRanks(ctx)
	}
	var store shop
	if env.hot || env.liveOnly || env.skipStore {
		c.mu.Lock()
		store = c.shop
		c.mu.Unlock()
	} else {
		store = c.dailyStore(ctx, sess)
	}
	if store.Offers == nil {
		store.Offers = []storeItem{}
	}
	if store.Night == nil {
		store.Night = []storeItem{}
	}
	if store.Bundles == nil {
		store.Bundles = []bundleView{}
	}
	if store.Kingdom == nil {
		store.Kingdom = []storeItem{}
	}

	// Phase 4: live match and players.
	env.sess = sess
	board := c.matchBoard(ctx, env)
	priv, loop, queue, mapPath, ally, enemy, ourColor, match, phase, players := board.priv, board.loop, board.queue, board.mapPath, board.ally, board.enemy, board.ourColor, board.match, board.phase, board.players
	_, _, _ = loop, mapPath, ourColor
	// Phase 5: party hints, records and snapshot assembly.
	live := phase == "Agent select" || phase == "In game" || phase == "Loading lobby"
	matchID := ""
	if match != nil {
		matchID = strings.ToLower(str(pick(match, "ID", "id", "MatchID", "matchId")))
	}
	c.paintRanks(players)
	if live {
		c.mu.Lock()
		c.rankQuiet = false
		c.mu.Unlock()
		if c.ranksMissing(players) {
			c.kickRanks(sess, players)
		}
	}
	presenceHints := map[string]partyHint{}
	if live && len(players) > 0 {
		pctx, cancelPresence := context.WithTimeout(ctx, 200*time.Millisecond)
		presenceHints = c.stampLivePresence(pctx, env.port, env.auth, players)
		cancelPresence()
		for i := range players {
			if players[i].Tier >= 3 {
				c.rememberRank(players[i].PUUID, players[i].Tier, players[i].RR, 0)
			}
		}
		if live {
			c.flushRanks()
		}
	}
	c.paintRanks(players)
	c.mu.Lock()
	if phase == "In game" || phase == "Loading lobby" {
		if c.snap.Phase != "In game" && c.snap.Phase != "Loading lobby" {
			c.gameAt = time.Now()
		}
	} else if phase != "Agent select" {
		c.gameAt = time.Time{}
	}
	c.mu.Unlock()
	c.mu.Lock()
	recent := append([]recentMatch(nil), c.recent...)
	c.mu.Unlock()
	if live || env.liveOnly {
		recent = nil
	}
	if !live {
		for i := range recent {
			c.decorate(recent[i].Players)
			c.paintRanks(recent[i].Players)
		}
		c.applySavedParties(recent)
	}
	if !live && !env.liveOnly && len(recent) > 0 {
		flat := []player{}
		for i := range recent {
			flat = append(flat, recent[i].Players...)
		}
		c.mu.Lock()
		c.rankQuiet = false
		c.mu.Unlock()
		c.kickRanks(sess, flat)
	}
	if !live && !env.skipBook {
		c.kickHistory(sess)
	}
	if sess.shard != "" && !live {
		c.kickWatch(sess)
	}
	youSide := ""
	for _, p := range players {
		if p.You {
			youSide = p.Team
		}
	}
	server := ""
	if match != nil {
		server = prettyServer(str(pick(match, "GamePodID", "gamePodId", "GamePodId")))
	}
	if match != nil {
		got := map[string]string{}
		harvestParties(match, got)
		for i := range players {
			id := strings.ToLower(players[i].PUUID)
			if players[i].PartyID == "" && got[id] != "" {
				players[i].PartyID = got[id]
			}
		}
	}
	hints := map[string]partyHint{}
	if live && len(players) > 0 {
		documentHints := activeMatchHints(match, players)
		activeHints := clonePartyHints(documentHints)
		fillGroups(activeHints, activePresencePartyHints(players, livePartyIDs))
		hints = c.completeLivePartyHintsWithLocal(ctx, sess, matchID, players, activeHints, env.port, env.auth, presenceHints)
	}
	if live && matchID != "" {
		c.saveLivePartyRoster(matchID, players, hints)
	}
	if live {
		markActiveParties(players, hints)
	} else {
		markParties(players, hints)
	}
	partySources := map[string]int{}
	if live && len(players) > 0 {
		for _, p := range players {
			if p.Party == "" || p.Party == "?" {
				partySources["unknown"]++
				continue
			}
			source := hints[strings.ToLower(p.PUUID)].src
			if source == "" {
				source = "lookup"
			}
			partySources[source]++
		}
		diagnosticLog.record(diagnosticEvent{Category: "party", Name: partyEvidenceName(partySources)})
	}
	if live && matchID != "" {
		c.flushRanks()
	}

	out := snapshot{
		OK:            true,
		Phase:         phase,
		Map:           prettyMap(mapPath),
		Mode:          prettyMode(queue),
		Queue:         strings.ToLower(queue),
		Server:        server,
		You:           labelYou(sess.name, sess.tag),
		Level:         c.playerLevel(ctx, sess, priv, party),
		Players:       players,
		Recent:        recent,
		Party:         []friend{},
		Friends:       []friend{},
		PartySources:  partySources,
		PresenceAt:    presenceStamp,
		PresenceFresh: presenceFresh,
		Store:         shop{Offers: []storeItem{}, Night: []storeItem{}, Bundles: []bundleView{}, Kingdom: []storeItem{}},
	}
	if out.Map == "Unknown map" && phase == "In menu" {
		out.Map = ""
		out.Mode = ""
	}
	if sideMode(queue) && (phase == "In game" || phase == "Loading lobby" || phase == "Agent select") && len(players) > 0 {
		out.Team1, out.Team2 = "Attackers", "Defenders"
		if youSide == "Attackers" {
			out.Score1, out.Score2 = intPtr(ally), intPtr(enemy)
		} else if youSide == "Defenders" {
			out.Score1, out.Score2 = intPtr(enemy), intPtr(ally)
		} else {
			out.Score1, out.Score2 = intPtr(ally), intPtr(enemy)
			out.Team1, out.Team2 = "Your team", "Other team"
		}
	} else if phase == "In game" || phase == "Loading lobby" {
		out.Score1, out.Score2 = intPtr(ally), intPtr(enemy)
		out.Team1, out.Team2 = "Score", ""
	}
	if out.You == "" {
		for _, p := range players {
			if p.You && p.Name != "" && p.Name != "Player" {
				out.You = labelYou(p.Name, p.Tag)
			}
		}
	}
	out.Party = party
	out.Friends = friends
	out.Store = store
	if live {
		c.mu.Lock()
		out.Penalty = c.penalty
		c.mu.Unlock()
	} else {
		out.Penalty = c.penaltyText(ctx)
	}
	stampSelfLevel(out.Party, out.Level)
	c.mu.Lock()
	out.FriendIDs = append([]string(nil), c.friendIDs...)
	c.mu.Unlock()
	nowLive := phase == "Agent select" || phase == "In game" || phase == "Loading lobby"
	wasLive := env.prevPhase == "Agent select" || env.prevPhase == "In game" || env.prevPhase == "Loading lobby"
	if nowLive && !wasLive {
		appLog("match found")
	}
	if !nowLive && wasLive {
		appLog("match lost")
	}
	return out
}

// pollEnv carries the per-poll context from opening the Riot Client through
// the later phases of read().
type pollEnv struct {
	port, auth                         string
	sess                               riotSession
	entErr                             error
	liveOnly, skipStore, skipBook, hot bool
	prevPhase                          string
}

// Phase 1: read the lockfile, ask the local Riot Client for identity and
// entitlements, and work out region, shard and client version.
func (c *riotClient) openPollEnv(ctx context.Context) (pollEnv, bool) {
	port, password, err := readLockfile()
	if err != nil {
		return pollEnv{}, false
	}
	auth := "Basic " + base64.StdEncoding.EncodeToString([]byte("riot:"+password))
	var sess riotSession
	var chat riotChatSessionPayload
	if err := c.localJSONInto(ctx, "GET", "https://127.0.0.1:"+port+"/chat/v1/session", auth, nil, &chat); err == nil {
		sess = chat.session()
	}
	var ent riotEntitlementsPayload
	entErr := c.localJSONInto(ctx, "GET", "https://127.0.0.1:"+port+"/entitlements/v1/token", auth, nil, &ent)
	if entErr == nil {
		got := sessionFrom(ent)
		if got.puuid != "" {
			sess.puuid = got.puuid
		}
		sess.access = got.access
		sess.entitlement = got.entitlement
	}
	// Resolve identity, credentials, region, and shard first. The lobby
	// path calls the GLZ parties service, so it must never receive the
	// freshly constructed (regionless) session from this poll.
	c.mu.Lock()
	liveOnly := c.liveOnly
	skipStore := c.skipStore
	skipBook := c.skipBook
	prevPhase := c.snap.Phase
	prevRegion, prevShard, prevVer := c.session.region, c.session.shard, c.session.version
	logAt := c.logAt
	c.mu.Unlock()
	hot := prevPhase == "In game" || prevPhase == "Loading lobby" || prevPhase == "Agent select" || prevPhase == "In queue"
	region, shard := "", ""
	if (hot || time.Since(logAt) < 3*time.Minute) && prevRegion != "" && prevShard != "" {
		region, shard = prevRegion, prevShard
		if prevVer != "" {
			sess.version = prevVer
		} else {
			if c.version == "" {
				c.ensureVersion(ctx)
			}
			sess.version = c.version
		}
	} else {
		if !hot {
			c.ensureVersion(ctx)
		}
		logText := readTail(filepath.Join(os.Getenv("LOCALAPPDATA"), "VALORANT", "Saved", "Logs", "ShooterGame.log"), 180_000)
		region, shard = parseRegion(logText)
		if region == "" {
			if locale, err := c.localJSON(ctx, "GET", "https://127.0.0.1:"+port+"/riotclient/region-locale", auth, nil); err == nil {
				region, shard = normalizeRegion(str(pick(locale, "region")))
			}
		}
		if ver := parseClientVersion(logText); strings.Contains(ver, "shipping") {
			sess.version = ver
		} else if sess.version == "" {
			sess.version = c.version
		}
		c.mu.Lock()
		c.logAt = time.Now()
		c.mu.Unlock()
	}
	if entErr == nil && sess.access != "" && sess.entitlement != "" && region != "" && shard != "" {
		sess.region, sess.shard = region, shard
		c.mu.Lock()
		c.session = sess
		c.mu.Unlock()
	} else if sess.puuid != "" {
		// Keep the display identity available for the client-only path, but
		// do not overwrite a previously seeded session with an incomplete one.
		c.mu.Lock()
		hadSession := c.session.puuid != "" || c.session.region != ""
		c.mu.Unlock()
		if !hadSession {
			if region != "" && shard != "" {
				sess.region, sess.shard = region, shard
			}
			c.mu.Lock()
			c.session = sess
			c.mu.Unlock()
		}
	}
	return pollEnv{
		port: port, auth: auth, sess: sess, entErr: entErr,
		liveOnly: liveOnly, skipStore: skipStore, skipBook: skipBook,
		hot: hot, prevPhase: prevPhase,
	}, true
}

// Phase 2: build the friend/party list from Riot Client presence or reuse
// a fresh lobby snapshot taken during a live match.
func (c *riotClient) lobbyPhase(ctx context.Context, env pollEnv) ([]friend, []friend, map[string]string, time.Time, bool) {
	party, friends := []friend{}, []friend{}
	livePartyIDs := map[string]string{}
	var presenceAt time.Time
	presenceFresh := false
	c.mu.Lock()
	heldPhase := c.snap.Phase
	useLobby := (heldPhase == "In game" || heldPhase == "Loading lobby" || heldPhase == "Agent select") && c.lobbyOK && time.Since(c.lobbyAt) < 20*time.Second
	if useLobby {
		party = append([]friend(nil), c.lobbyParty...)
		friends = append([]friend(nil), c.lobbyFriends...)
		livePartyIDs = cloneStringMap(c.lobbyIDs)
		presenceAt = c.lobbyAt
		presenceFresh = true
	}
	c.mu.Unlock()
	if !useLobby {
		nextParty, nextFriends, nextPartyIDs, fresh := c.lobby(ctx, env.port, env.auth, env.sess)
		c.mu.Lock()
		if fresh {
			c.lobbyParty = append([]friend(nil), nextParty...)
			c.lobbyFriends = append([]friend(nil), nextFriends...)
			c.lobbyIDs = cloneStringMap(nextPartyIDs)
			c.lobbyAt = time.Now()
			c.lobbyOK = true
			livePartyIDs = cloneStringMap(nextPartyIDs)
			presenceFresh = true
		} else {
			nextParty = append([]friend(nil), c.lobbyParty...)
			nextFriends = append([]friend(nil), c.lobbyFriends...)
		}
		party, friends = nextParty, nextFriends
		presenceAt = c.lobbyAt
		c.mu.Unlock()
	}
	return party, friends, livePartyIDs, presenceAt, presenceFresh
}

// clientOnlySnapshot is the fallback when Valorant is not running or Riot
// did not hand out a full session: friend status still works from the client.
func (c *riotClient) clientOnlySnapshot(env pollEnv, presenceStamp string, presenceFresh bool, party, friends []friend) snapshot {
	_ = env
	snapshot := func() snapshot {
		c.mu.Lock()
		level := selfLevel(party)
		if level == 0 {
			level = c.acctLevel
		}
		bundles := append([]bundleView(nil), c.shop.Bundles...)
		c.mu.Unlock()
		stampSelfLevel(party, level)
		return snapshot{
			OK:            true,
			Phase:         "Riot Client",
			PresenceAt:    presenceStamp,
			PresenceFresh: presenceFresh,
			You:           labelYou(env.sess.name, env.sess.tag),
			Level:         level,
			Players:       []player{},
			Recent:        append([]recentMatch(nil), c.recent...),
			Party:         party,
			Friends:       friends,
			Store:         shop{Offers: []storeItem{}, Night: []storeItem{}, Bundles: bundles, Kingdom: []storeItem{}},
		}
	}
	return snapshot()
}

// matchBoard is the live match state found on this poll.
type matchBoard struct {
	priv                           map[string]any
	loop, queue, mapPath, ourColor string
	ally, enemy                    int
	match                          map[string]any
	phase                          string
	players                        []player
}

// Phase 4: read self presence, find the pregame or core-game match, and
// build the decorated player list.
func (c *riotClient) matchBoard(ctx context.Context, env pollEnv) matchBoard {
	priv := c.selfPresence(ctx, env.port, env.auth, env.sess.puuid)
	loop := loopStateLabel(presencePick(priv, "sessionLoopState", "SessionLoopState"))
	if loop == "" {
		loop = loopStateLabel(presencePick(priv, "partyOwnerSessionLoopState", "PartyOwnerSessionLoopState"))
	}
	if loop == "" {
		loop = loopStateLabel(presencePick(priv, "gameStatus", "GameStatus"))
	}
	queue := str(presencePick(priv, "queueId", "queueID", "QueueID"))
	mapPath := str(presencePick(priv, "matchMap", "MatchMap"))
	if mapPath == "" {
		mapPath = str(presencePick(priv, "partyOwnerMatchMap", "PartyOwnerMatchMap"))
	}
	ally, enemy := liveScores(priv)
	ourColor := str(presencePick(priv, "partyOwnerMatchCurrentTeam", "PartyOwnerMatchCurrentTeam"))

	var match map[string]any
	phase := "In menu"
	switch loop {
	case "PREGAME", "AGENTSELECT", "CHARACTERSELECT", "CHAMPIONSELECT":
		phase = "Agent select"
		match = c.matchDoc(ctx, env.port, env.auth, env.sess, "pregame")
	case "INGAME", "INMATCH", "PLAYING":
		phase = "In game"
		match = c.matchDoc(ctx, env.port, env.auth, env.sess, "core-game")
	default:
		if m := c.matchDoc(ctx, env.port, env.auth, env.sess, "pregame"); m != nil {
			phase = "Agent select"
			match = m
		} else if m := c.matchDoc(ctx, env.port, env.auth, env.sess, "core-game"); m != nil {
			phase = "In game"
			match = m
		}
	}
	if match != nil {
		if q := str(pick(match, "QueueID", "queueID")); q != "" {
			queue = q
		}
		if m := str(pick(match, "MapID", "mapID")); m != "" {
			mapPath = m
		}
		if state := strings.ToLower(str(pick(match, "PregameState", "State"))); state != "" {
			if strings.Contains(state, "character_select_active") {
				phase = "Agent select"
			} else if strings.Contains(state, "provision") || strings.Contains(state, "finished") {
				phase = "Loading lobby"
			}
		}
	}
	if match == nil {
		state, _, _, _, _, _, _, _, _, _, _ := activity(priv, "", "valorant")
		switch state {
		case "In queue":
			phase = "In queue"
		case "In lobby":
			phase = "In lobby"
		case "Agent select":
			phase = "Agent select"
		case "In game":
			phase = "In game"
		}
	}
	players := []player{}
	if match != nil {
		players = namedPlayers(match, c.agents)
		if len(players) < 10 && phase != "In game" && phase != "Loading lobby" {
			players = c.foldChat(ctx, env.port, env.auth, env.sess.puuid, ourColor, match, players)
		}
		c.resolveMissingNames(ctx, env.sess, players)
		if ourColor == "" {
			for _, p := range players {
				if env.sess.puuid != "" && strings.EqualFold(p.PUUID, env.sess.puuid) {
					ourColor = p.Team
				}
			}
		}
		if a, e, ok := matchScores(match); ok && a+e >= ally+enemy {
			ally, enemy = a, e
		}
		rounds := ally + enemy
		if phase == "In game" && rounds == 0 && strings.Contains(strings.ToLower(str(pick(match, "State", "state"))), "provision") {
			phase = "Loading lobby"
		}
		for i := range players {
			raw := players[i].Team
			players[i].Enemy = ourColor != "" && !strings.EqualFold(raw, ourColor)
			if env.sess.puuid != "" && strings.EqualFold(players[i].PUUID, env.sess.puuid) {
				players[i].You = true
				players[i].Enemy = false
			}
			if players[i].Agent == "" {
				players[i].Agent = "Picking"
			}
		}
		labelSides(players, queue, rounds)
		addCombatStats(match, players)
		if ffaQueue(queue) {
			for i := range players {
				players[i].Enemy = false
			}
		}
		c.decorate(players)
		sort.Slice(players, func(i, j int) bool {
			if players[i].You != players[j].You {
				return players[i].You
			}
			if players[i].Enemy != players[j].Enemy {
				return !players[i].Enemy
			}
			return players[i].Name < players[j].Name
		})
	}
	return matchBoard{priv: priv, loop: loop, queue: queue, mapPath: mapPath, ally: ally, enemy: enemy, ourColor: ourColor, match: match, phase: phase, players: players}
}
