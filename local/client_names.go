package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

// names.json keeps every puuid -> name#tag Valvet has learned (from match
// history, profiles and live games). Without it a moved name is only known
// while the app is open and a live game shows "Player" until the Riot lookup
// answers, while History already shows the real name from its saved matches.
func namesPath() string { return filepath.Join(valvetBase(), "names.json") }

func (c *riotClient) loadNamesLocked() {
	if c.namesLoaded {
		return
	}
	c.namesLoaded = true
	if c.knownNames == nil {
		c.knownNames = map[string][2]string{}
	}
	raw, err := os.ReadFile(namesPath())
	if err != nil || len(raw) == 0 || len(raw) > 4<<20 {
		return
	}
	saved := map[string][2]string{}
	if json.Unmarshal(raw, &saved) != nil {
		return
	}
	for id, pair := range saved {
		if !blankName(pair[0]) && !blankName(pair[1]) {
			c.knownNames[strings.ToLower(id)] = pair
		}
	}
}

func (c *riotClient) saveNamesLocked() {
	if len(c.knownNames) == 0 {
		return
	}
	raw, err := json.Marshal(c.knownNames)
	if err != nil || len(raw) > 4<<20 {
		return
	}
	_ = os.MkdirAll(valvetBase(), 0o755)
	_ = os.WriteFile(namesPath(), raw, 0o644)
}

func (c *riotClient) rememberNames(book map[string][2]string) {
	if len(book) == 0 {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	c.loadNamesLocked()
	changed := false
	for id, pair := range book {
		if !blankName(pair[0]) {
			key := strings.ToLower(id)
			if c.knownNames[key] != pair {
				c.knownNames[key] = pair
				changed = true
			}
		}
	}
	if changed {
		c.saveNamesLocked()
	}
}

func (c *riotClient) applyKnownNames(players []player) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.loadNamesLocked()
	applyNames(players, c.knownNames)
}

func (c *riotClient) resolveMissingNames(ctx context.Context, sess riotSession, players []player) {
	c.applyKnownNames(players)
	// The poll's session can be thin right after the game starts (the Riot
	// Client briefly answers without a region/shard or a client version).
	// Reuse the last complete session so the name lookup still goes out.
	c.mu.Lock()
	last := c.session
	version := c.version
	c.mu.Unlock()
	if sess.shard == "" {
		sess.shard = last.shard
	}
	if sess.region == "" {
		sess.region = last.region
	}
	if sess.access == "" {
		sess.access = last.access
	}
	if sess.entitlement == "" {
		sess.entitlement = last.entitlement
	}
	if sess.version == "" {
		sess.version = last.version
	}
	if sess.version == "" {
		sess.version = version
	}
	if sess.shard == "" || sess.access == "" || sess.entitlement == "" {
		return
	}
	ids := make([]string, 0, len(players))
	for _, p := range players {
		if blankName(p.Name) && looksUUID(p.PUUID) {
			ids = append(ids, p.PUUID)
		}
	}
	if len(ids) == 0 {
		return
	}
	now := time.Now()
	c.mu.Lock()
	if !c.nameLookupAt.IsZero() && now.Sub(c.nameLookupAt) < 5*time.Second {
		c.mu.Unlock()
		return
	}
	c.nameLookupAt = now
	c.mu.Unlock()

	// The poll request can end early (window hidden, UI timer, handler
	// deadline) while the name lookup is still in flight. Detach so the
	// lookup finishes and its result lands in names.json for the next poll.
	base := context.WithoutCancel(ctx)
	nameCtx, cancel := context.WithTimeout(base, 2500*time.Millisecond)
	book := c.names(nameCtx, sess, ids)
	cancel()
	if len(book) < len(ids) {
		logNameMiss(fmt.Sprintf("name-service resolved %d/%d requested", len(book), len(ids)))
	}
	applyNames(players, book)
	c.rememberNames(book)
	// The name service does not always answer for a live lobby. Fall back to
	// the Riot alias lookup and then vtl.lol, the same chain History uses, so
	// live players get real names.
	left := make([]player, 0, len(players))
	for _, p := range players {
		if blankName(p.Name) && looksUUID(p.PUUID) {
			left = append(left, p)
		}
	}
	if len(left) == 0 {
		return
	}
	fbCtx, fbCancel := context.WithTimeout(base, 3*time.Second)
	c.fillMissingNames(fbCtx, sess, left)
	fbCancel()
	c.applyKnownNames(players)
	leftCount := 0
	for _, q := range players {
		if blankName(q.Name) && looksUUID(q.PUUID) {
			leftCount++
		}
	}
	if leftCount > 0 {
		logNameMiss(fmt.Sprintf("%d/%d live players still unnamed (shard=%s region=%s version=%t ids=%d)", leftCount, len(players), sess.shard, sess.region, sess.version != "", len(ids)))
	}
}

var nameLogMu sync.Mutex
var nameLogAt time.Time

// One line every 30 seconds in valvet.log when live names stay unresolved, so
// a silent name-service refusal is not invisible.
func logNameMiss(what string) {
	nameLogMu.Lock()
	defer nameLogMu.Unlock()
	if time.Since(nameLogAt) < 30*time.Second {
		return
	}
	nameLogAt = time.Now()
	appLog("Live name lookup: " + what)
}

func (c *riotClient) names(ctx context.Context, sess riotSession, ids []string) map[string][2]string {
	clean := make([]string, 0, len(ids))
	seen := map[string]bool{}
	for _, id := range ids {
		if id == "" || seen[id] {
			continue
		}
		seen[id] = true
		clean = append(clean, id)
	}
	if len(clean) == 0 {
		return nil
	}
	status, payload, err := c.remoteCall(ctx, sess, "PUT", "https://pd."+sess.shard+".a.pvp.net/name-service/v2/players", clean)
	if err != nil || status < 200 || status >= 400 {
		logNameMiss(fmt.Sprintf("name-service status=%d err=%v ids=%d body=%.100s", status, err, len(clean), strings.TrimSpace(string(payload))))
		return nil
	}
	book := parseNames(payload)
	if len(book) == 0 {
		logNameMiss(fmt.Sprintf("name-service %d returned no names body=%.100s", status, strings.TrimSpace(string(payload))))
	}
	return book
}

var vtlName = regexp.MustCompile(`(?i)([^\s<>"#|]{2,24})#([A-Za-z0-9]{2,6})`)

func (c *riotClient) fillMissingNames(ctx context.Context, sess riotSession, players []player) {
	missing := []string{}
	for _, p := range players {
		if p.PUUID != "" && blankName(p.Name) {
			missing = append(missing, p.PUUID)
		}
	}
	if len(missing) == 0 {
		return
	}
	ctx, cancel := context.WithTimeout(ctx, 2500*time.Millisecond)
	defer cancel()
	book, aliasTrace := c.aliasNames(ctx, sess, missing)
	applyNames(players, book)
	c.rememberNames(book)
	if aliasTrace != "" {
		logNameMiss("alias lookup: " + aliasTrace)
	}
	still := []int{}
	for i := range players {
		if blankName(players[i].Name) && players[i].PUUID != "" {
			still = append(still, i)
		}
	}
	if len(still) == 0 {
		return
	}
	hits := make([][2]string, len(players))
	var wg sync.WaitGroup
	sem := make(chan struct{}, 5)
	for _, i := range still {
		wg.Add(1)
		go func(i int, id string) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()
			hits[i][0], hits[i][1] = nameFromVTL(ctx, c.remote, id)
		}(i, players[i].PUUID)
	}
	wg.Wait()
	found := map[string][2]string{}
	for _, i := range still {
		if blankName(hits[i][0]) {
			continue
		}
		players[i].Name = hits[i][0]
		players[i].Tag = hits[i][1]
		found[strings.ToLower(players[i].PUUID)] = hits[i]
	}
	c.rememberNames(found)
}

func (c *riotClient) aliasNames(ctx context.Context, sess riotSession, ids []string) (map[string][2]string, string) {
	if sess.access == "" || len(ids) == 0 {
		return nil, "no access token"
	}
	q := url.Values{}
	for _, id := range ids {
		q.Add("puuid", id)
	}
	tries := []struct {
		method, url string
		body        any
	}{
		{"GET", "https://api.account.riotgames.com/aliases/v1/aliases?" + q.Encode(), nil},
		{"POST", "https://api.account.riotgames.com/aliases/v1/aliases", ids},
		{"PUT", "https://api.account.riotgames.com/aliases/v1/aliases", ids},
	}
	var trace []string
	for _, try := range tries {
		status, payload, err := c.accountCall(ctx, sess, try.method, try.url, try.body)
		if err != nil {
			trace = append(trace, fmt.Sprintf("%s err=%v", try.method, err))
			continue
		}
		if status < 200 || status >= 400 {
			trace = append(trace, fmt.Sprintf("%s %d", try.method, status))
			continue
		}
		if book := namesFromAliases(payload); len(book) > 0 {
			return book, ""
		}
		trace = append(trace, fmt.Sprintf("%s %d no names %.60s", try.method, status, strings.TrimSpace(string(payload))))
	}
	return nil, strings.Join(trace, "; ")
}

// accountCall talks to Riot's account API with the same auth headers the PD
// name service needs (bearer, entitlements, client platform, client version).
func (c *riotClient) accountCall(ctx context.Context, sess riotSession, method, url string, body any) (int, []byte, error) {
	var reader io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		reader = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, url, reader)
	if err != nil {
		return 0, nil, err
	}
	req.Header.Set("Authorization", "Bearer "+sess.access)
	if sess.entitlement != "" {
		req.Header.Set("X-Riot-Entitlements-JWT", sess.entitlement)
	}
	req.Header.Set("X-Riot-ClientPlatform", clientPlatform)
	if sess.version != "" {
		req.Header.Set("X-Riot-ClientVersion", sess.version)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := c.remote.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer res.Body.Close()
	payload, _ := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	return res.StatusCode, payload, nil
}

func nameFromVTL(ctx context.Context, client *http.Client, id string) (string, string) {
	req, err := http.NewRequestWithContext(ctx, "GET", "https://vtl.lol/id/"+id, nil)
	if err != nil {
		return "", ""
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
	req.Header.Set("Accept", "text/html,application/json")
	res, err := client.Do(req)
	if err != nil {
		return "", ""
	}
	defer res.Body.Close()
	if res.StatusCode >= 400 {
		return "", ""
	}
	payload, _ := io.ReadAll(io.LimitReader(res.Body, 200<<10))
	if book := namesFromAliases(payload); len(book) > 0 {
		for _, pair := range book {
			if !blankName(pair[0]) {
				return pair[0], pair[1]
			}
		}
	}
	if m := vtlName.FindSubmatch(payload); len(m) == 3 {
		return string(m[1]), string(m[2])
	}
	return "", ""
}

func matchPlayers(rows []recentMatch) []profileMatch {
	out := make([]profileMatch, len(rows))
	for i := range rows {
		out[i].Players = rows[i].Players
	}
	return out
}

func (c *riotClient) fillRosterNames(ctx context.Context, sess riotSession, matches []profileMatch) {
	// Remember names History shows for players not in the book yet. Some
	// players hide their name in a live game (Riot returns nothing for them),
	// but a saved match where the name was visible keeps it available for the
	// live board later. Known names are never overwritten by cached rows.
	c.mu.Lock()
	c.loadNamesLocked()
	have := make(map[string]bool, len(c.knownNames))
	for id := range c.knownNames {
		have[id] = true
	}
	c.mu.Unlock()
	learned := map[string][2]string{}
	for _, match := range matches {
		for _, p := range match.Players {
			id := strings.ToLower(p.PUUID)
			if looksUUID(id) && !blankName(p.Name) && !have[id] {
				if _, ok := learned[id]; !ok {
					learned[id] = [2]string{p.Name, p.Tag}
					have[id] = true
				}
			}
		}
	}
	c.rememberNames(learned)
	c.mu.Lock()
	known := c.knownNames
	c.mu.Unlock()
	if len(known) > 0 {
		for i := range matches {
			applyNames(matches[i].Players, known)
		}
	}
	missing := []string{}
	seen := map[string]bool{}
	for _, match := range matches {
		for _, p := range match.Players {
			id := strings.ToLower(p.PUUID)
			if id == "" || seen[id] || !blankName(p.Name) {
				continue
			}
			seen[id] = true
			missing = append(missing, p.PUUID)
		}
	}
	if len(missing) == 0 {
		return
	}
	book := c.names(ctx, sess, missing)
	if len(book) > 0 {
		for i := range matches {
			applyNames(matches[i].Players, book)
		}
		c.rememberNames(book)
	}
	left := []player{}
	index := map[string][][2]int{}
	for i := range matches {
		for j := range matches[i].Players {
			p := matches[i].Players[j]
			id := strings.ToLower(p.PUUID)
			if id == "" || !blankName(p.Name) {
				continue
			}
			index[id] = append(index[id], [2]int{i, j})
			if len(left) < 12 {
				left = append(left, p)
			}
		}
	}
	if len(left) == 0 {
		return
	}
	c.fillMissingNames(ctx, sess, left)
	for _, p := range left {
		if blankName(p.Name) {
			continue
		}
		for _, at := range index[strings.ToLower(p.PUUID)] {
			matches[at[0]].Players[at[1]].Name = p.Name
			matches[at[0]].Players[at[1]].Tag = p.Tag
		}
	}
}
