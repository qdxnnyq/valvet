// Command leaguediag dumps what the Riot Client and the League client report
// for every friend, next to what Valvet's own /api/state and /api/league/state
// computed, while friends are in a game. Run it on the PC that is running
// Riot/League (nothing is sent anywhere):
//
//	cd local
//	go run ./cmd/leaguediag
//
// It writes valvet-friend-diag-<time>.txt and .json into the current folder
// and prints the report. Lockfile passwords and tokens are never written.
package main

import (
	"context"
	"crypto/tls"
	"encoding/base64"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"
)

const defaultValvetURL = "http://127.0.0.1:47823"

func main() {
	outDir := flag.String("out", ".", "folder for the report files")
	valvetURL := flag.String("valvet", defaultValvetURL, "running Valvet server URL (empty to skip)")
	riotLock := flag.String("riot-lockfile", "", "path to the Riot Client lockfile (auto-detected when empty)")
	leagueLock := flag.String("league-lockfile", "", "path to the League client lockfile (auto-detected when empty)")
	flag.Parse()

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	now := time.Now()
	var b strings.Builder
	fmt.Fprintf(&b, "Valvet friend presence diagnostic\n")
	fmt.Fprintf(&b, "Time: %s (%s)\n", now.Format(time.RFC3339), now.Format("2006-01-02 15:04:05 MST"))
	fmt.Fprintf(&b, "OS: %s / %s\n\n", osName(), osArch())

	raw := map[string]any{
		"generated": now.Format(time.RFC3339),
		"os":        osName() + "/" + osArch(),
	}

	// ---------- Riot Client ----------
	riotPort, riotPass, riotPath, riotOK := riotLockfile(*riotLock)
	fmt.Fprintf(&b, "== Riot Client ==\n")
	if !riotOK {
		fmt.Fprintf(&b, "Lockfile not found (looked at %s). Is the Riot Client open?\n\n", riotPath)
	} else {
		fmt.Fprintf(&b, "Lockfile: %s\n", riotPath)
		riotSection := map[string]any{}
		session, rawSession, err := localGet(ctx, riotPort, riotPass, "/chat/v1/session")
		if err != nil {
			fmt.Fprintf(&b, "/chat/v1/session: %v\n", err)
		} else {
			riotSection["session"] = session
			if m := asMap(session); m != nil {
				fmt.Fprintf(&b, "Signed in as: %s#%s (puuid %s)\n", str(m["game_name"]), str(m["game_tag"]), str(m["puuid"]))
			}
			_ = rawSession
		}
		friends, _, err := riotFriends(ctx, riotPort, riotPass)
		if err != nil {
			fmt.Fprintf(&b, "friends: %v\n", err)
		} else {
			riotSection["friends"] = friends
			fmt.Fprintf(&b, "Friends rows: %d\n", len(friends))
		}
		presences, presencePath, err := riotPresences(ctx, riotPort, riotPass)
		if err != nil {
			fmt.Fprintf(&b, "presences: %v\n", err)
		} else {
			riotSection["presences"] = presences
			riotSection["presences_path"] = presencePath
			fmt.Fprintf(&b, "Presences rows: %d (from %s)\n", len(presences), presencePath)
		}
		raw["riot"] = riotSection
	}
	b.WriteString("\n")

	// ---------- League client ----------
	leaguePort, leaguePass, leaguePath, leagueOK := leagueLockfile(*leagueLock)
	fmt.Fprintf(&b, "== League client ==\n")
	var leagueFriends, leagueFriendsV2 []map[string]any
	var leagueMe map[string]any
	if !leagueOK {
		fmt.Fprintf(&b, "Lockfile not found. Is the League client open and signed in?\n\n")
	} else {
		fmt.Fprintf(&b, "Lockfile: %s\n", leaguePath)
		leagueSection := map[string]any{}
		if me, _, err := localGet(ctx, leaguePort, leaguePass, "/lol-chat/v1/me"); err != nil {
			fmt.Fprintf(&b, "/lol-chat/v1/me: %v\n", err)
		} else {
			leagueMe = asMap(me)
			leagueSection["me"] = me
			if leagueMe != nil {
				fmt.Fprintf(&b, "Account: %s (gameStatus %s)\n", firstStr(leagueMe, "gameName", "summonerName", "displayName"), firstStr(leagueMe, "availability", "gameStatus"))
			}
		}
		var err error
		leagueFriends, err = localList(ctx, leaguePort, leaguePass, "/lol-chat/v1/friends")
		if err != nil {
			fmt.Fprintf(&b, "/lol-chat/v1/friends: %v\n", err)
		} else {
			leagueSection["friends_v1"] = leagueFriends
			fmt.Fprintf(&b, "/lol-chat/v1/friends rows: %d\n", len(leagueFriends))
		}
		leagueFriendsV2, err = localList(ctx, leaguePort, leaguePass, "/lol-chat/v2/friends")
		if err != nil {
			fmt.Fprintf(&b, "/lol-chat/v2/friends: %v\n", err)
		} else {
			leagueSection["friends_v2"] = leagueFriendsV2
			fmt.Fprintf(&b, "/lol-chat/v2/friends rows: %d\n", len(leagueFriendsV2))
		}
		raw["league"] = leagueSection
	}
	b.WriteString("\n")

	// ---------- Valvet's own computed view ----------
	fmt.Fprintf(&b, "== Valvet server (%s) ==\n", *valvetURL)
	var valvetFriends, lolFriends, lolParty []map[string]any
	if strings.TrimSpace(*valvetURL) == "" {
		fmt.Fprintf(&b, "Skipped (-valvet is empty).\n\n")
	} else {
		valvetSection := map[string]any{}
		state, err := remoteJSON(ctx, strings.TrimRight(*valvetURL, "/")+"/api/state")
		if err != nil {
			fmt.Fprintf(&b, "/api/state: %v (is Valvet running?)\n", err)
		} else {
			if m := asMap(state); m != nil {
				valvetFriends = mapsOf(m["friends"])
				valvetSection["friends"] = pickKeys(valvetFriends, "name", "tag", "puuid", "state", "mode", "product", "you", "inGame", "gameLabel", "game")
				fmt.Fprintf(&b, "/api/state friends: %d\n", len(valvetFriends))
			}
		}
		lolState, err := remoteJSON(ctx, strings.TrimRight(*valvetURL, "/")+"/api/league/state")
		if err != nil {
			fmt.Fprintf(&b, "/api/league/state: %v\n", err)
		} else {
			if m := asMap(lolState); m != nil {
				lolFriends = mapsOf(m["friends"])
				lolParty = mapsOf(m["party"])
				valvetSection["league_friends"] = pickKeys(lolFriends, "name", "tag", "puuid", "online", "inGame", "game", "gameLabel", "queue", "state")
				valvetSection["league_party"] = pickKeys(lolParty, "name", "tag", "puuid", "online", "inGame", "game", "gameLabel", "queue", "state")
				fmt.Fprintf(&b, "/api/league/state friends: %d, party: %d\n", len(lolFriends), len(lolParty))
			}
		}
		raw["valvet"] = valvetSection
	}
	b.WriteString("\n")

	// ---------- Per-friend cross reference ----------
	idx := buildIndex(riotRows(raw), riotPresenceRows(raw), leagueFriends, leagueFriendsV2, valvetFriends, lolFriends, lolParty)
	b.WriteString("== Friends: raw client data vs Valvet ==\n")
	if len(idx) == 0 {
		b.WriteString("No friends or presences found.\n")
	}
	for _, row := range idx {
		fmt.Fprintf(&b, "\n--- %s ---\n", row.label)
		if row.riotFriend != nil {
			fmt.Fprintf(&b, "Riot friend: %s\n", compact(row.riotFriend, "puuid", "game_name", "game_tag", "state", "product"))
		} else {
			fmt.Fprintf(&b, "Riot friend: (not in /chat/v4/friends)\n")
		}
		if len(row.presences) == 0 {
			fmt.Fprintf(&b, "Riot presences: none\n")
		}
		for i, p := range row.presences {
			fmt.Fprintf(&b, "Riot presence[%d]: product=%q state=%q private=%s\n", i, str(p["product"]), str(p["state"]), compact(decodePrivate(str(p["private"])), ""))
		}
		if row.leagueFriend != nil {
			fmt.Fprintf(&b, "League friend: gameName=%s tagLine=%s availability=%s gameStatus=%s lol=%s\n",
				firstAny(row.leagueFriend, "gameName", "summonerName", "name"),
				firstAny(row.leagueFriend, "tagLine", "tag"),
				firstAny(row.leagueFriend, "availability", "state"),
				firstAny(row.leagueFriend, "gameStatus", "statusMessage"),
				compact(asMap(row.leagueFriend["lol"]), ""))
		} else {
			fmt.Fprintf(&b, "League friend: (not in /lol-chat/v1/friends)\n")
		}
		if row.leagueFriendV2 != nil {
			fmt.Fprintf(&b, "League v2 friend: gameName=%s tagLine=%s availability=%s gameStatus=%s lol=%s\n",
				firstAny(row.leagueFriendV2, "gameName", "summonerName", "name"),
				firstAny(row.leagueFriendV2, "tagLine", "tag"),
				firstAny(row.leagueFriendV2, "availability", "state"),
				firstAny(row.leagueFriendV2, "gameStatus", "statusMessage"),
				compact(asMap(row.leagueFriendV2["lol"]), ""))
		}
		if len(row.valvet) > 0 {
			for _, v := range row.valvet {
				fmt.Fprintf(&b, "Valvet /api/state: %s\n", compact(v, ""))
			}
		} else {
			fmt.Fprintf(&b, "Valvet /api/state: (no row)\n")
		}
		if len(row.lol) > 0 {
			for _, v := range row.lol {
				fmt.Fprintf(&b, "Valvet /api/league/state: %s\n", compact(v, ""))
			}
		} else {
			fmt.Fprintf(&b, "Valvet /api/league/state: (no row)\n")
		}
	}

	// ---------- Full raw dumps (redacted) ----------
	b.WriteString("\n\n== Raw Riot presences (redacted) ==\n")
	writeJSONBlock(&b, redact(raw["riot"]))
	b.WriteString("\n== Raw League friends (v1, redacted) ==\n")
	writeJSONBlock(&b, redact(leagueFriends))
	b.WriteString("\n== Raw League friends (v2, redacted) ==\n")
	writeJSONBlock(&b, redact(leagueFriendsV2))

	stamp := now.Format("20060102-150405")
	if err := os.MkdirAll(*outDir, 0o755); err != nil {
		fmt.Fprintln(os.Stderr, "could not create output folder:", err)
		os.Exit(1)
	}
	txtPath := filepath.Join(*outDir, "valvet-friend-diag-"+stamp+".txt")
	jsonPath := filepath.Join(*outDir, "valvet-friend-diag-"+stamp+".json")
	if err := os.WriteFile(txtPath, []byte(b.String()), 0o644); err != nil {
		fmt.Fprintln(os.Stderr, "could not write report:", err)
		os.Exit(1)
	}
	clean, _ := json.MarshalIndent(redact(raw), "", "  ")
	if err := os.WriteFile(jsonPath, append(clean, '\n'), 0o644); err != nil {
		fmt.Fprintln(os.Stderr, "could not write raw JSON:", err)
		os.Exit(1)
	}
	fmt.Print(b.String())
	absTxt, _ := filepath.Abs(txtPath)
	absJSON, _ := filepath.Abs(jsonPath)
	fmt.Fprintf(os.Stderr, "\nReport saved:\n  %s\n  %s\nSend these two files back.\n", absTxt, absJSON)
}

// ---------- lockfiles ----------

func parseLockfile(data string) (port, pass string, ok bool) {
	parts := strings.Split(strings.TrimSpace(data), ":")
	if len(parts) < 5 || parts[2] == "" || parts[3] == "" {
		return "", "", false
	}
	return parts[2], parts[3], true
}

func riotLockfile(explicit string) (port, pass, path string, ok bool) {
	cands := []string{}
	if strings.TrimSpace(explicit) != "" {
		cands = append(cands, explicit)
	}
	if p := strings.TrimSpace(os.Getenv("VALVET_RIOT_LOCKFILE")); p != "" {
		cands = append(cands, p)
	}
	if base := os.Getenv("LOCALAPPDATA"); base != "" {
		cands = append(cands, filepath.Join(base, "Riot Games", "Riot Client", "Config", "lockfile"))
	}
	for _, p := range cands {
		b, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		if port, pass, ok = parseLockfile(string(b)); ok {
			return port, pass, p, true
		}
	}
	if len(cands) > 0 {
		return "", "", cands[len(cands)-1], false
	}
	return "", "", "(no LOCALAPPDATA)", false
}

func leagueLockfile(explicit string) (port, pass, path string, ok bool) {
	if strings.TrimSpace(explicit) != "" {
		return leagueLockFrom(explicit, true)
	}
	if p := strings.TrimSpace(os.Getenv("VALVET_LEAGUE_LOCKFILE")); p != "" {
		return leagueLockFrom(p, true)
	}
	for _, p := range leagueLockCandidates() {
		if port, pass, path, ok = leagueLockFrom(p, false); ok {
			return port, pass, path, true
		}
	}
	if port, pass, ok = leagueProcessLockfile(); ok {
		return port, pass, "running LeagueClientUx.exe process", true
	}
	return "", "", "C:\\Riot Games\\League of Legends\\lockfile (and other install folders)", false
}

func leagueLockFrom(p string, allowAnyProcess bool) (port, pass, path string, ok bool) {
	b, err := os.ReadFile(p)
	if err != nil {
		return "", "", p, false
	}
	text := strings.TrimSpace(string(b))
	if port, pass, ok = parseLockfile(text); !ok {
		return "", "", p, false
	}
	first := strings.SplitN(text, ":", 2)[0]
	if !allowAnyProcess && first != "" && !strings.Contains(strings.ToLower(first), "league") {
		return "", "", p, false
	}
	return port, pass, p, true
}

func leagueLockCandidates() []string {
	var out []string
	seen := map[string]bool{}
	add := func(dir string) {
		dir = strings.TrimSpace(strings.Trim(dir, `"`))
		if dir == "" {
			return
		}
		p := filepath.Join(dir, "lockfile")
		k := strings.ToLower(p)
		if seen[k] {
			return
		}
		seen[k] = true
		out = append(out, p)
	}
	add(`C:\Riot Games\League of Legends`)
	add(`D:\Riot Games\League of Legends`)
	if pd := os.Getenv("ProgramFiles"); pd != "" {
		add(filepath.Join(pd, "Riot Games", "League of Legends"))
	}
	if base := os.Getenv("LOCALAPPDATA"); base != "" {
		manifest := filepath.Join(base, "Riot Games", "Riot Client", "Config", "RiotClientInstalls.json")
		if b, err := os.ReadFile(manifest); err == nil {
			var root map[string]any
			if json.Unmarshal(b, &root) == nil {
				if ac := asMap(root["associated_client"]); ac != nil {
					dirs := make([]string, 0, len(ac))
					for d := range ac {
						dirs = append(dirs, d)
					}
					sort.Strings(dirs)
					for _, d := range dirs {
						if strings.Contains(strings.ToLower(filepath.ToSlash(d)), "league of legends") {
							add(d)
						}
					}
				}
			}
		}
	}
	for _, drive := range []string{`D:\`, `E:\`, `F:\`, `G:\`, `H:\`} {
		add(filepath.Join(drive, "Riot Games", "League of Legends"))
		add(filepath.Join(drive, "Games", "Riot Games", "League of Legends"))
	}
	return out
}

// ---------- local API ----------

func localClient() *http.Client {
	return &http.Client{Transport: &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}}}
}

func localGet(ctx context.Context, port, pass, path string) (any, string, error) {
	cctx, cancel := context.WithTimeout(ctx, 6*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(cctx, http.MethodGet, "https://127.0.0.1:"+port+path, nil)
	if err != nil {
		return nil, "", err
	}
	req.Header.Set("Authorization", "Basic "+base64.StdEncoding.EncodeToString([]byte("riot:"+pass)))
	req.Header.Set("Accept", "application/json")
	res, err := localClient().Do(req)
	if err != nil {
		return nil, "", err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, 8<<20))
	if err != nil {
		return nil, "", err
	}
	if res.StatusCode == http.StatusNotFound {
		return nil, string(body), fmt.Errorf("%s: 404", path)
	}
	if res.StatusCode < 200 || res.StatusCode > 299 {
		return nil, string(body), fmt.Errorf("%s: HTTP %d", path, res.StatusCode)
	}
	var v any
	if err := json.Unmarshal(body, &v); err != nil {
		return nil, string(body), fmt.Errorf("%s: bad JSON: %w", path, err)
	}
	return v, string(body), nil
}

func localList(ctx context.Context, port, pass, path string) ([]map[string]any, error) {
	v, _, err := localGet(ctx, port, pass, path)
	if err != nil {
		return nil, err
	}
	if m := asMap(v); m != nil {
		for _, k := range []string{"friends", "Friends", "data"} {
			if inner, ok := m[k]; ok {
				return mapsOf(inner), nil
			}
		}
	}
	return mapsOf(v), nil
}

func riotFriends(ctx context.Context, port, pass string) ([]map[string]any, string, error) {
	var lastErr error
	for _, path := range []string{"/chat/v4/friends", "/chat/v5/friends", "/chat/v6/friends"} {
		v, _, err := localGet(ctx, port, pass, path)
		if err != nil {
			lastErr = err
			continue
		}
		if m := asMap(v); m != nil {
			for _, k := range []string{"friends", "Friends"} {
				if inner, ok := m[k]; ok {
					return mapsOf(inner), path, nil
				}
			}
		}
		lastErr = fmt.Errorf("%s: no friends list in response", path)
	}
	return nil, "", lastErr
}

func riotPresences(ctx context.Context, port, pass string) ([]map[string]any, string, error) {
	var lastErr error
	for _, path := range []string{"/chat/v4/presences", "/chat/v5/presences", "/chat/v6/presences"} {
		v, _, err := localGet(ctx, port, pass, path)
		if err != nil {
			lastErr = err
			continue
		}
		if m := asMap(v); m != nil {
			for _, k := range []string{"presences", "Presences"} {
				if inner, ok := m[k]; ok {
					return mapsOf(inner), path, nil
				}
			}
		}
		lastErr = fmt.Errorf("%s: no presences in response", path)
	}
	return nil, "", lastErr
}

func remoteJSON(ctx context.Context, url string) (any, error) {
	cctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(cctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json")
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, 8<<20))
	if err != nil {
		return nil, err
	}
	if res.StatusCode < 200 || res.StatusCode > 299 {
		return nil, fmt.Errorf("HTTP %d", res.StatusCode)
	}
	var v any
	if err := json.Unmarshal(body, &v); err != nil {
		return nil, err
	}
	return v, nil
}

// ---------- cross reference ----------

type friendRow struct {
	key            string
	label          string
	riotFriend     map[string]any
	presences      []map[string]any
	leagueFriend   map[string]any
	leagueFriendV2 map[string]any
	valvet         []map[string]any
	lol            []map[string]any
	names          map[string]bool
}

var uuidRe = regexp.MustCompile(`(?i)^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

func riotRows(raw map[string]any) []map[string]any {
	if s := asMap(raw["riot"]); s != nil {
		return mapsOf(s["friends"])
	}
	return nil
}

func riotPresenceRows(raw map[string]any) []map[string]any {
	if s := asMap(raw["riot"]); s != nil {
		return mapsOf(s["presences"])
	}
	return nil
}

func puuidOf(m map[string]any) string {
	for _, k := range []string{"puuid", "PUUID", "summonerId", "id"} {
		v := strings.ToLower(strings.TrimSpace(str(m[k])))
		if uuidRe.MatchString(v) {
			return v
		}
	}
	// Riot's "pid" is <puuid>@<region>.
	if pid := str(m["pid"]); strings.Contains(pid, "@") {
		head := strings.ToLower(strings.TrimSpace(strings.SplitN(pid, "@", 2)[0]))
		if uuidRe.MatchString(head) {
			return head
		}
	}
	return ""
}

func displayName(m map[string]any) string {
	name := firstStr(m, "game_name", "gameName", "summonerName", "displayName", "name")
	tag := firstStr(m, "game_tag", "tagLine", "tag")
	if name == "" {
		return ""
	}
	if tag != "" {
		return name + "#" + tag
	}
	return name
}

func buildIndex(riotFriends, presences, leagueV1, leagueV2, valvetFriends, lolFriends, lolParty []map[string]any) []*friendRow {
	rows := map[string]*friendRow{}
	get := func(key string) *friendRow {
		if key == "" {
			return nil
		}
		r := rows[key]
		if r == nil {
			r = &friendRow{key: key, names: map[string]bool{}}
			rows[key] = r
		}
		return r
	}
	for _, f := range riotFriends {
		if r := get(puuidOf(f)); r != nil {
			r.riotFriend = f
			if n := displayName(f); n != "" {
				r.names[strings.ToLower(n)] = true
			}
		}
	}
	for _, p := range presences {
		key := puuidOf(p)
		if key == "" {
			key = "presence:" + str(p["product"]) + ":" + str(p["name"])
		}
		if r := get(key); r != nil {
			r.presences = append(r.presences, p)
		}
	}
	mergeLeague := func(list []map[string]any, v2 bool) {
		for _, f := range list {
			key := puuidOf(f)
			if key == "" {
				key = "league:" + displayName(f)
			}
			if r := get(key); r != nil {
				if v2 {
					r.leagueFriendV2 = f
				} else if r.leagueFriend == nil {
					r.leagueFriend = f
				}
				if n := displayName(f); n != "" {
					r.names[strings.ToLower(n)] = true
				}
			}
		}
	}
	mergeLeague(leagueV1, false)
	mergeLeague(leagueV2, true)

	findRow := func(m map[string]any) *friendRow {
		if key := puuidOf(m); key != "" && rows[key] != nil {
			return rows[key]
		}
		if n := strings.ToLower(displayName(m)); n != "" {
			for _, r := range rows {
				if r.names[n] {
					return r
				}
			}
		}
		if key := puuidOf(m); key != "" {
			return get(key)
		}
		if n := displayName(m); n != "" {
			return get("league:" + n)
		}
		return nil
	}
	for _, m := range valvetFriends {
		if r := findRow(m); r != nil {
			r.valvet = append(r.valvet, m)
		}
	}
	for _, list := range [][]map[string]any{lolFriends, lolParty} {
		for _, m := range list {
			if r := findRow(m); r != nil {
				r.lol = append(r.lol, m)
			}
		}
	}

	out := make([]*friendRow, 0, len(rows))
	for _, r := range rows {
		r.label = r.key
		for n := range r.names {
			r.label = n
			break
		}
		if r.label == r.key && r.key != "" && !strings.HasPrefix(r.key, "league:") {
			// keep the puuid as label when there is no name
		} else if !strings.HasPrefix(r.label, "league:") && r.label != r.key {
			r.label = r.label + " (" + r.key + ")"
		}
		out = append(out, r)
	}
	sort.Slice(out, func(i, j int) bool { return strings.ToLower(out[i].label) < strings.ToLower(out[j].label) })
	return out
}

// ---------- helpers ----------

func decodePrivate(raw string) map[string]any {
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
		for _, part := range strings.Split(raw, ".") {
			pieces = append(pieces, part)
		}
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

func redact(v any) any {
	switch t := v.(type) {
	case map[string]any:
		out := make(map[string]any, len(t))
		for k, val := range t {
			lk := strings.ToLower(k)
			if strings.Contains(lk, "token") || strings.Contains(lk, "password") || strings.Contains(lk, "passwd") ||
				lk == "ssid" || strings.Contains(lk, "authorization") || strings.Contains(lk, "secret") ||
				strings.Contains(lk, "cookie") || strings.Contains(lk, "jwt") || strings.Contains(lk, "auth") {
				out[k] = "[redacted]"
				continue
			}
			out[k] = redact(val)
		}
		return out
	case []any:
		out := make([]any, len(t))
		for i, val := range t {
			out[i] = redact(val)
		}
		return out
	case []map[string]any:
		out := make([]any, len(t))
		for i, val := range t {
			out[i] = redact(val)
		}
		return out
	default:
		return v
	}
}

func asMap(v any) map[string]any {
	m, _ := v.(map[string]any)
	return m
}

func asArr(v any) []any {
	a, _ := v.([]any)
	return a
}

func mapsOf(v any) []map[string]any {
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
				if got := mapsOf(inner); len(got) > 0 {
					return got
				}
			}
		}
	}
	return out
}

func str(v any) string {
	switch t := v.(type) {
	case string:
		return t
	case nil:
		return ""
	default:
		return fmt.Sprint(t)
	}
}

func firstStr(m map[string]any, keys ...string) string {
	for _, k := range keys {
		if s := strings.TrimSpace(str(m[k])); s != "" {
			return s
		}
	}
	return ""
}

func firstAny(m map[string]any, keys ...string) string {
	return firstStr(m, keys...)
}

func pickKeys(rows []map[string]any, keys ...string) []map[string]any {
	out := make([]map[string]any, 0, len(rows))
	for _, row := range rows {
		small := map[string]any{}
		for _, k := range keys {
			if v, ok := row[k]; ok {
				small[k] = v
			}
		}
		out = append(out, small)
	}
	return out
}

func compact(m map[string]any, keys ...string) string {
	if m == nil {
		return "{}"
	}
	if len(keys) > 0 {
		small := map[string]any{}
		for _, k := range keys {
			small[k] = m[k]
		}
		m = small
	}
	b, err := json.Marshal(m)
	if err != nil {
		return fmt.Sprint(m)
	}
	return string(b)
}

func writeJSONBlock(b *strings.Builder, v any) {
	enc := json.NewEncoder(b)
	enc.SetIndent("", "  ")
	enc.SetEscapeHTML(false)
	_ = enc.Encode(v)
}
