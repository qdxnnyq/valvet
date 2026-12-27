package main

// Friend presence diagnostics: collects the raw data the Riot Client and the
// League client hand to Valvet, next to what Valvet and LOLVET computed from
// it, so a report can be sent back when someone's League friends are not
// showing "In game". Shown as a button in Settings > Developer.

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"regexp"
	"sort"
	"strings"
	"time"
)

func fdRegistry(ctx context.Context, app *riotClient) map[string]any {
	raw := map[string]any{"generated": time.Now().Format(time.RFC3339)}

	// ---------- Riot Client raw ----------
	riotSection := map[string]any{}
	if port, password, err := readLockfile(); err != nil {
		riotSection["error"] = "Riot Client lockfile not found (is the Riot Client open?)"
	} else {
		auth := "Basic " + base64.StdEncoding.EncodeToString([]byte("riot:"+password))
		base := "https://127.0.0.1:" + port
		if sess, err := app.localJSON(ctx, "GET", base+"/chat/v1/session", auth, nil); err == nil {
			riotSection["session"] = sess
		} else {
			riotSection["session_error"] = err.Error()
		}
		var friends []map[string]any
		for _, path := range []string{"/chat/v4/friends", "/chat/v5/friends", "/chat/v6/friends"} {
			body, err := app.localJSON(ctx, "GET", base+path, auth, nil)
			if err != nil {
				continue
			}
			if rows := asArr(pick(body, "friends", "Friends")); rows != nil {
				for _, it := range rows {
					if m := asMap(it); m != nil {
						friends = append(friends, m)
					}
				}
				riotSection["friends_path"] = path
				break
			}
		}
		riotSection["friends"] = friends
		var presences []map[string]any
		for _, path := range []string{"/chat/v4/presences", "/chat/v5/presences", "/chat/v6/presences"} {
			body, err := app.localJSON(ctx, "GET", base+path, auth, nil)
			if err != nil {
				continue
			}
			if rows := asArr(pick(body, "presences", "Presences")); rows != nil {
				for _, it := range rows {
					if m := asMap(it); m != nil {
						presences = append(presences, m)
					}
				}
				riotSection["presences_path"] = path
				break
			}
		}
		riotSection["presences"] = presences
	}
	raw["riot"] = riotSection

	// ---------- League client raw ----------
	leagueSection := map[string]any{}
	if port, password, ok := leagueLockfile(); !ok {
		leagueSection["error"] = "League client lockfile not found (is the League client open?)"
	} else {
		if me, err := lolStore.get(ctx, port, password, "/lol-chat/v1/me"); err == nil {
			leagueSection["me"] = me
		} else {
			leagueSection["me_error"] = err.Error()
		}
		if list, err := fdLeagueFriends(ctx, port, password, "/lol-chat/v1/friends"); err == nil {
			leagueSection["friends_v1"] = list
		} else {
			leagueSection["friends_v1_error"] = err.Error()
		}
		if list, err := fdLeagueFriends(ctx, port, password, "/lol-chat/v2/friends"); err == nil {
			leagueSection["friends_v2"] = list
		} else {
			leagueSection["friends_v2_error"] = err.Error()
		}
	}
	raw["league"] = leagueSection

	// ---------- Valvet + LOLVET computed views ----------
	valvetSection := map[string]any{}
	lolvetSection := map[string]any{}
	type stateRes struct {
		friends, party []map[string]any
		err            error
	}
	valvetCh := make(chan stateRes, 1)
	go func() {
		defer func() {
			if r := recover(); r != nil {
				valvetCh <- stateRes{err: fmt.Errorf("state panic: %v", r)}
			}
		}()
		snap := app.state(ctx, "balanced")
		snap.Friends = leagueOverlayFriends(ctx, snap.Friends)
		snap.Party = leagueOverlayFriends(ctx, snap.Party)
		valvetCh <- stateRes{friends: fdRowsOf(snap.Friends), party: fdRowsOf(snap.Party)}
	}()
	lolCh := make(chan stateRes, 1)
	go func() {
		defer func() {
			if r := recover(); r != nil {
				lolCh <- stateRes{err: fmt.Errorf("league state panic: %v", r)}
			}
		}()
		snap := leagueRead(ctx)
		lolCh <- stateRes{friends: fdRowsOf(snap.Friends), party: fdRowsOf(snap.Party)}
	}()
	if res := <-valvetCh; res.err != nil {
		valvetSection["error"] = res.err.Error()
	} else {
		valvetSection["friends"] = fdSmall(res.friends)
		valvetSection["party"] = fdSmall(res.party)
		raw["valvet_friends"] = res.friends
		raw["valvet_party"] = res.party
	}
	if res := <-lolCh; res.err != nil {
		lolvetSection["error"] = res.err.Error()
	} else {
		lolvetSection["friends"] = fdSmall(res.friends)
		lolvetSection["party"] = fdSmall(res.party)
		raw["lolvet_friends"] = res.friends
		raw["lolvet_party"] = res.party
	}
	raw["valvet"] = valvetSection
	raw["lolvet"] = lolvetSection
	return raw
}

func fdLeagueFriends(ctx context.Context, port, password, path string) ([]map[string]any, error) {
	v, err := lolStore.get(ctx, port, password, path)
	if err != nil {
		return nil, err
	}
	if m := asMap(v); m != nil {
		for _, k := range []string{"friends", "Friends", "data"} {
			if inner, ok := m[k]; ok {
				return fdMaps(inner), nil
			}
		}
	}
	return fdMaps(v), nil
}

func fdRowsOf[T any](rows []T) []map[string]any {
	b, err := json.Marshal(rows)
	if err != nil {
		return nil
	}
	var out []map[string]any
	_ = json.Unmarshal(b, &out)
	return out
}

func fdMaps(v any) []map[string]any {
	var out []map[string]any
	switch t := v.(type) {
	case []map[string]any:
		return t
	case []any:
		for _, item := range t {
			if m := asMap(item); m != nil {
				out = append(out, m)
			}
		}
	case map[string]any:
		for _, k := range []string{"friends", "party", "data", "items"} {
			if inner, ok := t[k]; ok {
				if got := fdMaps(inner); len(got) > 0 {
					return got
				}
			}
		}
	}
	return out
}

func fdSmall(rows []map[string]any) []map[string]any {
	out := make([]map[string]any, 0, len(rows))
	for _, row := range rows {
		small := map[string]any{}
		for _, k := range []string{"name", "tag", "puuid", "state", "mode", "product", "you", "online", "inGame", "game", "gameLabel", "queue", "availability", "status", "champion"} {
			if v, ok := row[k]; ok {
				small[k] = v
			}
		}
		out = append(out, small)
	}
	return out
}

// ---------- cross reference ----------

type fdRow struct {
	key            string
	label          string
	riotFriend     map[string]any
	presences      []map[string]any
	leagueFriend   map[string]any
	leagueFriendV2 map[string]any
	valvet         []map[string]any
	lolvet         []map[string]any
	names          map[string]bool
	display        string
}

var fdUUIDRe = regexp.MustCompile(`(?i)^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

func fdPuuid(m map[string]any) string {
	for _, k := range []string{"puuid", "PUUID", "id"} {
		v := strings.ToLower(strings.TrimSpace(str(m[k])))
		if fdUUIDRe.MatchString(v) {
			return v
		}
	}
	if pid := str(m["pid"]); strings.Contains(pid, "@") {
		head := strings.ToLower(strings.TrimSpace(strings.SplitN(pid, "@", 2)[0]))
		if fdUUIDRe.MatchString(head) {
			return head
		}
	}
	return ""
}

func fdDisplayName(m map[string]any) string {
	name := strings.TrimSpace(str(pick(m, "game_name", "gameName", "summonerName", "displayName", "name")))
	tag := strings.TrimSpace(str(pick(m, "game_tag", "tagLine", "tag")))
	if name == "" {
		return ""
	}
	if tag != "" {
		return name + "#" + tag
	}
	return name
}

func fdBuildIndex(raw map[string]any) []*fdRow {
	rows := map[string]*fdRow{}
	get := func(key string) *fdRow {
		if key == "" {
			return nil
		}
		r := rows[key]
		if r == nil {
			r = &fdRow{key: key, names: map[string]bool{}}
			rows[key] = r
		}
		return r
	}
	riot := asMap(raw["riot"])
	league := asMap(raw["league"])
	note := func(r *fdRow, m map[string]any) {
		if n := fdDisplayName(m); n != "" {
			r.names[strings.ToLower(n)] = true
			if r.display == "" {
				r.display = n
			}
		}
	}
	for _, f := range fdMaps(riot["friends"]) {
		if r := get(fdPuuid(f)); r != nil {
			r.riotFriend = f
			note(r, f)
		}
	}
	for _, p := range fdMaps(riot["presences"]) {
		key := fdPuuid(p)
		if key == "" {
			key = "presence:" + str(p["product"]) + ":" + str(p["name"])
		}
		if r := get(key); r != nil {
			r.presences = append(r.presences, p)
		}
	}
	for _, f := range fdMaps(league["friends_v1"]) {
		key := fdPuuid(f)
		if key == "" {
			key = "league:" + fdDisplayName(f)
		}
		if r := get(key); r != nil {
			if r.leagueFriend == nil {
				r.leagueFriend = f
			}
			note(r, f)
		}
	}
	for _, f := range fdMaps(league["friends_v2"]) {
		key := fdPuuid(f)
		if key == "" {
			key = "league:" + fdDisplayName(f)
		}
		if r := get(key); r != nil {
			r.leagueFriendV2 = f
			note(r, f)
		}
	}
	findRow := func(m map[string]any) *fdRow {
		if key := fdPuuid(m); key != "" && rows[key] != nil {
			return rows[key]
		}
		if n := strings.ToLower(fdDisplayName(m)); n != "" {
			for _, r := range rows {
				if r.names[n] {
					return r
				}
			}
		}
		if key := fdPuuid(m); key != "" {
			return get(key)
		}
		if n := fdDisplayName(m); n != "" {
			return get("league:" + n)
		}
		return nil
	}
	for _, m := range fdMaps(raw["valvet_friends"]) {
		if r := findRow(m); r != nil {
			r.valvet = append(r.valvet, m)
		}
	}
	for _, m := range fdMaps(raw["valvet_party"]) {
		if r := findRow(m); r != nil {
			r.valvet = append(r.valvet, m)
		}
	}
	for _, key := range []string{"lolvet_friends", "lolvet_party"} {
		for _, m := range fdMaps(raw[key]) {
			if r := findRow(m); r != nil {
				r.lolvet = append(r.lolvet, m)
			}
		}
	}
	out := make([]*fdRow, 0, len(rows))
	for _, r := range rows {
		r.label = r.key
		if r.display != "" {
			r.label = r.display
			if !strings.HasPrefix(r.key, "league:") && !strings.HasPrefix(r.key, "presence:") {
				r.label = r.label + " (" + r.key + ")"
			}
		}
		out = append(out, r)
	}
	sort.Slice(out, func(i, j int) bool { return strings.ToLower(out[i].label) < strings.ToLower(out[j].label) })
	return out
}

func fdDecodePrivate(raw string) map[string]any {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil
	}
	if strings.HasPrefix(raw, `"`) && strings.HasSuffix(raw, `"`) {
		var unq string
		if json.Unmarshal([]byte(raw), &unq) == nil && strings.TrimSpace(unq) != "" {
			raw = strings.TrimSpace(unq)
		}
	}
	if strings.HasPrefix(raw, "{") {
		var out map[string]any
		if json.Unmarshal([]byte(raw), &out) == nil {
			return out
		}
	}
	var pieces []string
	if strings.Count(raw, ".") >= 2 {
		pieces = append(pieces, strings.Split(raw, ".")...)
	}
	pieces = append(pieces, raw)
	for _, piece := range pieces {
		for _, enc := range []*base64.Encoding{base64.StdEncoding, base64.RawStdEncoding, base64.URLEncoding, base64.RawURLEncoding} {
			if b, err := enc.DecodeString(piece); err == nil && len(b) > 0 {
				var out map[string]any
				if json.Unmarshal(b, &out) == nil {
					return out
				}
			}
		}
	}
	return nil
}

var fdSecretKey = regexp.MustCompile(`(?i)token|password|passwd|authorization|secret|cookie|jwt|auth|^ssid$`)

func fdRedact(v any) any {
	switch t := v.(type) {
	case map[string]any:
		out := make(map[string]any, len(t))
		for k, val := range t {
			if fdSecretKey.MatchString(k) {
				out[k] = "[redacted]"
				continue
			}
			out[k] = fdRedact(val)
		}
		return out
	case []any:
		out := make([]any, len(t))
		for i, val := range t {
			out[i] = fdRedact(val)
		}
		return out
	case []map[string]any:
		out := make([]any, len(t))
		for i, val := range t {
			out[i] = fdRedact(val)
		}
		return out
	default:
		return v
	}
}

func fdCompact(m map[string]any) string {
	if m == nil {
		return "{}"
	}
	b, err := json.Marshal(m)
	if err != nil {
		return fmt.Sprint(m)
	}
	return string(b)
}

func fdText(raw map[string]any, now time.Time) string {
	var b strings.Builder
	fmt.Fprintf(&b, "Valvet friend presence diagnostic\n")
	fmt.Fprintf(&b, "Time: %s (%s)\n\n", now.Format(time.RFC3339), now.Format("2006-01-02 15:04:05 MST"))

	riot := asMap(raw["riot"])
	fmt.Fprintf(&b, "== Riot Client ==\n")
	if e := str(riot["error"]); e != "" {
		fmt.Fprintf(&b, "%s\n", e)
	} else {
		if sess := asMap(riot["session"]); sess != nil {
			fmt.Fprintf(&b, "Signed in as: %s#%s (puuid %s)\n", str(sess["game_name"]), str(sess["game_tag"]), str(sess["puuid"]))
		}
		fmt.Fprintf(&b, "Friends rows: %d (%s)\n", len(fdMaps(riot["friends"])), str(riot["friends_path"]))
		fmt.Fprintf(&b, "Presences rows: %d (%s)\n", len(fdMaps(riot["presences"])), str(riot["presences_path"]))
	}
	league := asMap(raw["league"])
	fmt.Fprintf(&b, "\n== League client ==\n")
	if e := str(league["error"]); e != "" {
		fmt.Fprintf(&b, "%s\n", e)
	} else {
		if me := asMap(league["me"]); me != nil {
			fmt.Fprintf(&b, "Account: %s (availability %s, lol %s)\n",
				str(pick(me, "gameName", "summonerName", "displayName")), str(me["availability"]), fdCompact(asMap(me["lol"])))
		}
		fmt.Fprintf(&b, "/lol-chat/v1/friends rows: %d\n", len(fdMaps(league["friends_v1"])))
		fmt.Fprintf(&b, "/lol-chat/v2/friends rows: %d\n", len(fdMaps(league["friends_v2"])))
	}
	if v := asMap(raw["valvet"]); v != nil {
		fmt.Fprintf(&b, "\n== Valvet /api/state ==\n")
		if e := str(v["error"]); e != "" {
			fmt.Fprintf(&b, "error: %s\n", e)
		} else {
			fmt.Fprintf(&b, "friends: %d, party: %d\n", len(fdMaps(v["friends"])), len(fdMaps(v["party"])))
		}
	}
	if v := asMap(raw["lolvet"]); v != nil {
		fmt.Fprintf(&b, "\n== LOLVET /api/league/state ==\n")
		if e := str(v["error"]); e != "" {
			fmt.Fprintf(&b, "error: %s\n", e)
		} else {
			fmt.Fprintf(&b, "friends: %d, party: %d\n", len(fdMaps(v["friends"])), len(fdMaps(v["party"])))
		}
	}

	b.WriteString("\n== Friends: raw client data vs Valvet ==\n")
	idx := fdBuildIndex(raw)
	if len(idx) == 0 {
		b.WriteString("No friends or presences found.\n")
	}
	for _, r := range idx {
		fmt.Fprintf(&b, "\n--- %s ---\n", r.label)
		if r.riotFriend != nil {
			fmt.Fprintf(&b, "Riot friend: %s\n", fdCompact(r.riotFriend))
		} else {
			fmt.Fprintf(&b, "Riot friend: (not in /chat/v4/friends)\n")
		}
		if len(r.presences) == 0 {
			fmt.Fprintf(&b, "Riot presences: none\n")
		}
		for i, p := range r.presences {
			packed := fdDecodePrivate(str(p["packedData"]))
			packedText := ""
			if packed != nil {
				if act := asMap(packed["activity"]); act != nil {
					packedText = " activity=" + fdCompact(act)
				}
				if pl := asMap(packed["player"]); pl != nil && str(pl["state"]) != "" {
					packedText += " player.state=" + str(pl["state"])
				}
			}
			fmt.Fprintf(&b, "Riot presence[%d]: product=%q state=%q private=%s%s\n", i, str(p["product"]), str(p["state"]), fdCompact(fdDecodePrivate(str(p["private"]))), packedText)
		}
		if r.leagueFriend != nil {
			fmt.Fprintf(&b, "League v1 friend: availability=%s gameStatus=%s lol=%s full=%s\n",
				str(r.leagueFriend["availability"]), str(r.leagueFriend["gameStatus"]),
				fdCompact(asMap(r.leagueFriend["lol"])), fdCompact(r.leagueFriend))
		} else {
			fmt.Fprintf(&b, "League v1 friend: (not in /lol-chat/v1/friends)\n")
		}
		if r.leagueFriendV2 != nil {
			fmt.Fprintf(&b, "League v2 friend: availability=%s gameStatus=%s lol=%s full=%s\n",
				str(r.leagueFriendV2["availability"]), str(r.leagueFriendV2["gameStatus"]),
				fdCompact(asMap(r.leagueFriendV2["lol"])), fdCompact(r.leagueFriendV2))
		}
		if len(r.valvet) > 0 {
			for _, v := range r.valvet {
				fmt.Fprintf(&b, "Valvet /api/state: %s\n", fdCompact(v))
			}
		} else {
			fmt.Fprintf(&b, "Valvet /api/state: (no row)\n")
		}
		if len(r.lolvet) > 0 {
			for _, v := range r.lolvet {
				fmt.Fprintf(&b, "LOLVET /api/league/state: %s\n", fdCompact(v))
			}
		} else {
			fmt.Fprintf(&b, "LOLVET /api/league/state: (no row)\n")
		}
	}

	b.WriteString("\n\n== Raw Riot (redacted) ==\n")
	fdWriteJSON(&b, fdRedact(riot))
	b.WriteString("\n== Raw League (redacted) ==\n")
	fdWriteJSON(&b, fdRedact(league))
	b.WriteString("\n== Valvet computed friends/party (redacted) ==\n")
	fdWriteJSON(&b, fdRedact(map[string]any{"friends": raw["valvet_friends"], "party": raw["valvet_party"], "lolvet_friends": raw["lolvet_friends"], "lolvet_party": raw["lolvet_party"]}))
	return b.String()
}

func fdWriteJSON(b *strings.Builder, v any) {
	enc := json.NewEncoder(b)
	enc.SetIndent("", "  ")
	enc.SetEscapeHTML(false)
	_ = enc.Encode(v)
}
