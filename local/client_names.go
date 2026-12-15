package main

import (
	"context"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
)

func (c *riotClient) rememberNames(book map[string][2]string) {
	if len(book) == 0 {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.knownNames == nil {
		c.knownNames = map[string][2]string{}
	}
	for id, pair := range book {
		if !blankName(pair[0]) {
			c.knownNames[strings.ToLower(id)] = pair
		}
	}
}

func (c *riotClient) applyKnownNames(players []player) {
	c.mu.Lock()
	book := c.knownNames
	c.mu.Unlock()
	applyNames(players, book)
}

func (c *riotClient) resolveMissingNames(ctx context.Context, sess riotSession, players []player) {
	c.applyKnownNames(players)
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
	if !c.nameLookupAt.IsZero() && now.Sub(c.nameLookupAt) < 10*time.Second {
		c.mu.Unlock()
		return
	}
	c.nameLookupAt = now
	c.mu.Unlock()

	nameCtx, cancel := context.WithTimeout(ctx, 1500*time.Millisecond)
	book := c.names(nameCtx, sess, ids)
	cancel()
	applyNames(players, book)
	c.rememberNames(book)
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
	if err != nil || status >= 400 {
		return nil
	}
	return parseNames(payload)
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
	book := c.aliasNames(ctx, sess, missing)
	applyNames(players, book)
	c.rememberNames(book)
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

func (c *riotClient) aliasNames(ctx context.Context, sess riotSession, ids []string) map[string][2]string {
	if sess.access == "" || len(ids) == 0 {
		return nil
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
	for _, try := range tries {
		status, payload, err := c.do(ctx, c.remote, try.method, try.url, "Bearer "+sess.access, "", try.body)
		if err != nil || status >= 400 {
			continue
		}
		if book := namesFromAliases(payload); len(book) > 0 {
			return book
		}
	}
	return nil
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
