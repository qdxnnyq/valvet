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

// leagueFriendsFromRiot reads friends and presence from the Riot Client's
// local API. It returns false when the Riot Client is not running.
func leagueFriendsFromRiot(ctx context.Context) ([]leagueFriend, bool) {
	port, password, err := readLockfile()
	if err != nil || port == "" {
		return nil, false
	}
	auth := "Basic " + base64.StdEncoding.EncodeToString([]byte("riot:"+password))
	var presences any
	for _, path := range []string{"/chat/v4/presences", "/chat/v5/presences", "/chat/v6/presences"} {
		body, err := leagueRiotLocalGet(ctx, port, auth, http.MethodGet, path)
		if err != nil {
			continue
		}
		if rows := pick(body, "presences", "Presences"); rows != nil {
			presences = rows
			break
		}
	}
	if presences == nil {
		return nil, false
	}
	var friends any
	for _, path := range []string{"/chat/v4/friends", "/chat/v5/friends", "/chat/v6/friends"} {
		body, err := leagueRiotLocalGet(ctx, port, auth, http.MethodGet, path)
		if err != nil {
			continue
		}
		if rows := pick(body, "friends", "Friends"); rows != nil {
			friends = rows
			break
		}
	}
	return leagueRiotFriends(presences, friends, lolStore.championsSnapshot()), true
}
