package main

// League friends and presence through the Riot Client, the same source Valvet
// uses. The Riot Client is enough to show who is online, in queue or in game
// with League closed; the League client only adds rank, mastery and the store.

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"sort"
	"strings"
	"time"
)

var lolRiotLocal = &http.Client{Timeout: 4 * time.Second, Transport: localRiotTransport(6)}

// leagueFriendState gives every friend the same status label Valvet uses, so
// the League pages can apply Valvet's rules: Mobile, AFK and Offline are their
// own states and never folded into Online.
func leagueFriendState(f *leagueFriend) string {
	switch {
	case !f.Online:
		return "Offline"
	case f.Game == "ingame":
		return "In game"
	case f.Game == "championselect":
		return "In champ select"
	case f.Game == "inqueue":
		return "In queue"
	case f.Game == "lobby", f.Game == "hostinggame":
		return "In lobby"
	case f.Mobile:
		return "Mobile"
	case f.Away || strings.EqualFold(f.GameLabel, "AFK"):
		return "AFK"
	case f.Game == "valorant":
		return "In Valorant"
	}
	return "Online"
}

func sortLeagueFriends(out []leagueFriend) []leagueFriend {
	for i := range out {
		out[i].State = leagueFriendState(&out[i])
	}
	rank := func(r leagueFriend) int {
		if !r.Online {
			return 0
		}
		switch r.Game {
		case "ingame", "championselect":
			return 5
		case "hostinggame":
			return 4
		case "inqueue":
			return 3
		case "lobby":
			return 2
		}
		return 1
	}
	sort.SliceStable(out, func(i, j int) bool {
		ri, rj := rank(out[i]), rank(out[j])
		if ri != rj {
			return ri > rj
		}
		if out[i].Online != out[j].Online {
			return out[i].Online
		}
		if out[i].LastSeen != out[j].LastSeen {
			return out[i].LastSeen > out[j].LastSeen
		}
		return strings.ToLower(out[i].Name) < strings.ToLower(out[j].Name)
	})
	return out
}

// leagueRiotFriends builds the League friend list from what the Riot Client
// knows: /chat/v4/friends (names and tags) and /chat/v4/presences (who is
// online, in queue, in champion select or in a game, and in which queue).
// Rank and mastery are left empty for the League client to fill in when open.
func leagueRiotFriends(presences, friends any, champs map[int]leagueChampion) []leagueFriend {
	grouped := map[string][]map[string]any{}
	for _, raw := range asList(presences) {
		p := asMap(raw)
		if p == nil {
			continue
		}
		for _, flat := range flattenPresence(p) {
			id := strings.ToLower(str(pick(flat, "puuid", "Puuid", "PUUID", "subject", "Subject")))
			if !looksUUID(id) {
				continue
			}
			grouped[id] = append(grouped[id], flat)
		}
	}
	notes := map[string]friendNote{}
	order := []string{}
	for _, raw := range asList(friends) {
		row := asMap(raw)
		if row == nil {
			continue
		}
		id := strings.ToLower(str(pick(row, "puuid")))
		if !looksUUID(id) {
			pid := str(pick(row, "pid"))
			if i := strings.Index(pid, "@"); i > 0 {
				id = strings.ToLower(pid[:i])
			}
		}
		if !looksUUID(id) {
			continue
		}
		name := str(pick(row, "game_name", "gameName", "name"))
		tag := str(pick(row, "game_tag", "gameTag", "tagLine"))
		if i := strings.LastIndex(name, "#"); i > 0 && tag == "" {
			name, tag = name[:i], name[i+1:]
		}
		if _, seen := notes[id]; !seen {
			order = append(order, id)
		}
		notes[id] = friendNote{PUUID: id, Name: strings.TrimSpace(name), Tag: strings.TrimSpace(tag)}
	}
	for id := range grouped {
		if _, ok := notes[id]; !ok {
			order = append(order, id)
			notes[id] = friendNote{PUUID: id}
		}
	}
	sort.Strings(order)
	out := []leagueFriend{}
	for _, id := range order {
		row := leagueFriend{Puuid: id, Name: notes[id].Name, Tag: notes[id].Tag}
		bucket, label, p := classifyLobbyPresence(grouped[id])
		if p == nil {
			bucket, label = "offline", "Offline"
		}
		switch bucket {
		case "offline":
			// Offline friends stay in the list, like the League client does.
		case "league":
			priv := presenceBlob(p)
			prod := strings.ToLower(str(pick(p, "product", "productName", "Product")))
			rawStatus := strings.ToLower(strings.TrimSpace(str(leagueField(priv))))
			queue := leagueMode(priv, prod)
			row.Queue = queue
			row.Status = strings.TrimSpace(str(presencePick(priv, "statusMessage", "StatusMessage")))
			row.Online = true
			row.Availability = "online"
			switch strings.ToLower(str(pick(p, "state", "show"))) {
			case "away", "idle":
				row.Availability, row.Away = "away", true
			case "dnd":
				row.Availability, row.Away = "dnd", true
			}
			row.Level = num(presencePick(priv, "accountLevel", "AccountLevel"))
			switch {
			case strings.Contains(rawStatus, "champ") || strings.Contains(rawStatus, "select"):
				row.Game = "championselect"
				row.InGame = true
				row.GameLabel = "In champ select"
				if queue != "" {
					row.GameLabel += " · " + queue
				}
			case leagueGameLabel(priv) == "In game":
				row.Game = "ingame"
				row.InGame = true
				row.GameLabel = "In game"
				if queue != "" {
					row.GameLabel += " · " + queue
				}
				if cid := asInt(presencePick(priv, "championId", "ChampionId")); cid > 0 {
					row.ChampionID = cid
					row.Champion = leagueChampName(champs, cid)
					if row.Champion != "" {
						row.GameLabel += " · " + row.Champion
					}
				}
			case strings.Contains(rawStatus, "hosting"):
				row.Game = "hostinggame"
				row.GameLabel = "Hosting a game"
			case leagueGameLabel(priv) == "In queue":
				row.Game = "inqueue"
				row.GameLabel = "In queue"
				if queue != "" {
					row.GameLabel += " · " + queue
				}
			case rawStatus == "lobby":
				row.Game = "lobby"
				row.GameLabel = "In lobby"
				if queue != "" {
					row.GameLabel += " · " + queue
				}
			default:
				row.Game = "outofgame"
				row.GameLabel = "Online"
			}
		case "valorant":
			// Riot friends who are in Valorant stay visible in LOLVET too.
			row.Online = true
			row.Availability = "online"
			row.Game = "valorant"
			row.GameLabel = "In Valorant"
			row.Level = num(presencePick(presenceBlob(p), "accountLevel", "AccountLevel"))
		default:
			row.Online = true
			row.Availability = "online"
			if p != nil {
				row.Level = num(presencePick(presenceBlob(p), "accountLevel", "AccountLevel"))
			}
			switch label {
			case "AFK":
				row.Away, row.GameLabel = true, "AFK"
			case "Mobile":
				row.Mobile, row.GameLabel = true, "Mobile"
			default:
				row.GameLabel = "Online"
			}
		}
		out = append(out, row)
	}
	return sortLeagueFriends(out)
}

func leagueRiotLocalGet(ctx context.Context, port, auth, method, path string) (map[string]any, error) {
	req, err := http.NewRequestWithContext(ctx, method, "https://127.0.0.1:"+port+path, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", auth)
	req.Header.Set("Accept", "application/json")
	resp, err := lolRiotLocal.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return nil, io.ErrUnexpectedEOF
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if err != nil {
		return nil, err
	}
	out := map[string]any{}
	if json.Unmarshal(body, &out) != nil {
		return nil, io.ErrUnexpectedEOF
	}
	return out, nil
}

// leagueRiotData is one read of the Riot Client's local API: presence, the
// friend list (names and tags) and the signed-in chat session.
type leagueRiotData struct {
	Presences any
	Friends   any
	Session   riotChatSessionPayload
	HasSess   bool
	OK        bool
}

// leagueRiotRead reads presence, friends and the signed-in account from the
// Riot Client. OK is false when the Riot Client is not running.
func leagueRiotRead(ctx context.Context) leagueRiotData {
	port, password, err := readLockfile()
	if err != nil || port == "" {
		return leagueRiotData{}
	}
	auth := "Basic " + base64.StdEncoding.EncodeToString([]byte("riot:"+password))
	out := leagueRiotData{}
	for _, path := range []string{"/chat/v4/presences", "/chat/v5/presences", "/chat/v6/presences"} {
		body, err := leagueRiotLocalGet(ctx, port, auth, http.MethodGet, path)
		if err != nil {
			continue
		}
		if rows := pick(body, "presences", "Presences"); rows != nil {
			out.Presences = rows
			out.OK = true
			break
		}
	}
	if sess, err := leagueRiotLocalGet(ctx, port, auth, http.MethodGet, "/chat/v1/session"); err == nil {
		out.Session = riotChatSessionPayload{
			PUUID: str(sess["puuid"]), Subject: str(sess["subject"]),
			GameName: str(sess["game_name"]), GameNameAlt: str(sess["gameName"]),
			GameTag: str(sess["game_tag"]), GameTagAlt: str(sess["tagLine"]),
		}
		out.HasSess = out.Session.PUUID != "" || out.Session.Subject != "" || out.Session.GameName != "" || out.Session.GameNameAlt != ""
	}
	if !out.OK {
		return out
	}
	for _, path := range []string{"/chat/v4/friends", "/chat/v5/friends", "/chat/v6/friends"} {
		body, err := leagueRiotLocalGet(ctx, port, auth, http.MethodGet, path)
		if err != nil {
			continue
		}
		if rows := pick(body, "friends", "Friends"); rows != nil {
			out.Friends = rows
			break
		}
	}
	return out
}

// leaguePresenceGrouped indexes flattened presence rows by puuid, keeping the
// order the Riot Client sent them in.
func leaguePresenceGrouped(presences any) (map[string][]map[string]any, []string) {
	grouped := map[string][]map[string]any{}
	order := []string{}
	for _, raw := range asList(presences) {
		p := asMap(raw)
		if p == nil {
			continue
		}
		for _, flat := range flattenPresence(p) {
			id := strings.ToLower(str(pick(flat, "puuid", "Puuid", "PUUID", "subject", "Subject")))
			if !looksUUID(id) {
				continue
			}
			if _, seen := grouped[id]; !seen {
				order = append(order, id)
			}
			grouped[id] = append(grouped[id], flat)
		}
	}
	return grouped, order
}

// leaguePresenceName returns the Riot ID a presence row carries, if any.
func leaguePresenceName(row map[string]any) (string, string) {
	if row == nil {
		return "", ""
	}
	name := strings.TrimSpace(str(pick(row, "game_name", "gameName", "name")))
	tag := strings.TrimSpace(str(pick(row, "game_tag", "gameTag", "tagLine")))
	if i := strings.LastIndex(name, "#"); i > 0 && tag == "" {
		name, tag = name[:i], name[i+1:]
	}
	return name, tag
}

// leaguePartyBlob reads Riot's League party blob ("pty") from a presence: the
// party ID and the puuids of everyone sitting in that lobby.
func leaguePartyBlob(priv map[string]any) (string, []string) {
	raw := strings.TrimSpace(str(presencePick(priv, "pty", "party")))
	if raw == "" || !strings.HasPrefix(raw, "{") {
		return "", nil
	}
	var body map[string]any
	if json.Unmarshal([]byte(raw), &body) != nil {
		return "", nil
	}
	id := str(pick(body, "partyId", "partyID", "PartyID", "PartyId", "id", "ID"))
	if !validPartyID(id) {
		id = ""
	}
	members := []string{}
	for _, item := range asArr(pick(body, "summoners", "members", "Members", "players")) {
		row := asMap(item)
		if row == nil {
			continue
		}
		if pid := strings.ToLower(str(pick(row, "puuid", "PUUID", "Puuid", "subject", "Subject"))); looksUUID(pid) {
			members = append(members, pid)
		}
	}
	return strings.ToLower(id), members
}

// leagueRiotState is the label for a League presence row, using the same
// buckets Valvet uses for friends (Online, In lobby, In queue, In champ
// select, In game, In Valorant, AFK).
func leagueRiotState(row map[string]any) string {
	if row == nil {
		return ""
	}
	chat := strings.ToLower(strings.TrimSpace(str(pick(row, "state", "show"))))
	if chat == "offline" {
		return "Offline"
	}
	if riotMobilePresence(row) {
		return "Mobile"
	}
	prod := strings.ToLower(str(pick(row, "product", "productName", "Product")))
	if !leagueClient(row) {
		if prod == "valorant" {
			return "In Valorant"
		}
		if chat == "away" || chat == "idle" {
			return "AFK"
		}
		return "Online"
	}
	priv := presenceBlob(row)
	rawStatus := strings.ToLower(strings.TrimSpace(str(leagueField(priv))))
	switch {
	case strings.Contains(rawStatus, "champ") || strings.Contains(rawStatus, "select"):
		return "In champ select"
	case leagueGameLabel(priv) == "In game":
		return "In game"
	case strings.Contains(rawStatus, "hosting"):
		return "In lobby"
	case leagueGameLabel(priv) == "In queue":
		return "In queue"
	case rawStatus == "lobby":
		return "In lobby"
	}
	if chat == "away" || chat == "idle" || chat == "dnd" {
		return "AFK"
	}
	return "Online"
}

// leagueRiotSelf picks the signed-in player's own presence: the League one
// when Riot publishes it, otherwise any other live presence.
func leagueRiotSelf(grouped map[string][]map[string]any, puuid string) map[string]any {
	rows := grouped[strings.ToLower(puuid)]
	if len(rows) == 0 {
		return nil
	}
	live := func(row map[string]any) bool {
		return strings.ToLower(str(pick(row, "state", "show"))) != "offline"
	}
	if league := bestPresence(rows, func(row map[string]any) bool { return live(row) && leagueClient(row) }); league != nil {
		return league
	}
	return bestPresence(rows, live)
}

// leagueRiotYou is the signed-in League account as the Riot Client knows it:
// the Riot ID and puuid from /chat/v1/session, and the League level, icon and
// current state from the player's own presence when Riot publishes one.
func leagueRiotYou(d leagueRiotData) leagueYou {
	if !d.HasSess && !d.OK {
		return leagueYou{}
	}
	sess := d.Session.session()
	you := leagueYou{Name: strings.TrimSpace(sess.name), Tag: strings.TrimSpace(sess.tag), Puuid: sess.puuid}
	grouped, _ := leaguePresenceGrouped(d.Presences)
	if self := leagueRiotSelf(grouped, you.Puuid); self != nil {
		priv := presenceBlob(self)
		if you.Level == 0 {
			you.Level = num(presencePick(priv, "accountLevel", "AccountLevel"))
		}
		if you.Icon == 0 {
			you.Icon = asInt(presencePick(priv, "summonerIconId", "profileIconId", "profileIcon"))
		}
		you.State = leagueRiotState(self)
		if you.Name == "" {
			you.Name, you.Tag = leaguePresenceName(self)
		}
	}
	if you.State == "" && you.Puuid != "" {
		you.State = "Online"
	}
	return you
}

// leagueRiotLobby builds the League lobby from Riot presence alone. Your own
// League presence names the party (its "pty" blob lists the summoners, and
// friends whose presence carries the same party ID belong to it too). It is
// nil when nobody else shares the party: the Lobby strip then shows just you.
func leagueRiotLobby(d leagueRiotData, you leagueYou, champs map[int]leagueChampion) *leagueLobby {
	if !d.OK || !looksUUID(you.Puuid) {
		return nil
	}
	grouped, order := leaguePresenceGrouped(d.Presences)
	selfID := strings.ToLower(you.Puuid)
	selfRow := leagueRiotSelf(grouped, selfID)
	if selfRow == nil || !leagueClient(selfRow) {
		return nil
	}
	selfPriv := presenceBlob(selfRow)
	partyID, partyMembers := leaguePartyBlob(selfPriv)
	if partyID == "" {
		partyID = partyKey(selfPriv)
	}
	if !validPartyID(partyID) {
		partyID = ""
	}
	leagueRow := func(id string) map[string]any {
		return bestPresence(grouped[id], func(row map[string]any) bool {
			return strings.ToLower(str(pick(row, "state", "show"))) != "offline" && leagueClient(row)
		})
	}
	names := map[string][2]string{}
	for _, raw := range asList(d.Friends) {
		row := asMap(raw)
		if row == nil {
			continue
		}
		id := strings.ToLower(str(pick(row, "puuid")))
		if !looksUUID(id) {
			if pid := str(pick(row, "pid")); strings.Contains(pid, "@") {
				id = strings.ToLower(pid[:strings.Index(pid, "@")])
			}
		}
		if !looksUUID(id) {
			continue
		}
		name, tag := leaguePresenceName(row)
		names[id] = [2]string{name, tag}
	}
	for _, id := range order {
		if _, ok := names[id]; ok {
			continue
		}
		if name, tag := leaguePresenceName(leagueRow(id)); name != "" {
			names[id] = [2]string{name, tag}
		}
	}
	inParty := map[string]bool{selfID: true}
	order2 := []string{}
	add := func(id string) {
		id = strings.ToLower(id)
		if !looksUUID(id) || inParty[id] {
			return
		}
		inParty[id] = true
		order2 = append(order2, id)
	}
	for _, id := range partyMembers {
		add(id)
	}
	if partyID != "" {
		for _, id := range order {
			if inParty[id] {
				continue
			}
			row := leagueRow(id)
			if row == nil {
				continue
			}
			pr := presenceBlob(row)
			pid, _ := leaguePartyBlob(pr)
			if pid == "" {
				pid = partyKey(pr)
			}
			if strings.EqualFold(pid, partyID) {
				add(id)
			}
		}
	}
	if len(order2) == 0 {
		return nil
	}
	priv := selfPriv
	prod := strings.ToLower(str(pick(selfRow, "product", "productName", "Product")))
	queue := leagueMode(priv, prod)
	out := &leagueLobby{Queue: queue, MaxSize: 5}
	if _, max := leagueParty(priv); max > 0 {
		out.MaxSize = max
	}
	selfMember := leaguePlayer{Name: you.Name, Tag: you.Tag, Puuid: you.Puuid, Level: you.Level, Icon: you.Icon, Local: true, Team: 100}
	out.Members = append(out.Members, selfMember)
	if cid := asInt(presencePick(priv, "championId", "ChampionId")); cid > 0 {
		out.Members[0].ChampionID = cid
		out.Members[0].Champion = leagueChampName(champs, cid)
	}
	for _, id := range order2 {
		name, tag := names[id][0], names[id][1]
		if name == "" {
			continue
		}
		member := leaguePlayer{Name: name, Tag: tag, Puuid: id, Level: num(presencePick(priv, "accountLevel", "AccountLevel")), Team: 100}
		if row := leagueRow(id); row != nil {
			rp := presenceBlob(row)
			member.Level = num(presencePick(rp, "accountLevel", "AccountLevel"))
			if cid := asInt(presencePick(rp, "championId", "ChampionId")); cid > 0 {
				member.ChampionID = cid
				member.Champion = leagueChampName(champs, cid)
			}
		}
		out.Members = append(out.Members, member)
	}
	if out.Members[0].Level == 0 {
		for _, row := range grouped[selfID] {
			if lvl := num(presencePick(presenceBlob(row), "accountLevel", "AccountLevel")); lvl > 0 {
				out.Members[0].Level = lvl
				break
			}
		}
	}
	return out
}
