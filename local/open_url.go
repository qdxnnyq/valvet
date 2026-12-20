package main

import (
	"net/url"
	"strings"
)

// allowedOpenURL decides which https links the UI may hand to the system
// browser. It matches exact hosts and path shapes, because some of these URLs
// are built from upstream data (patch note paths, esports events, tracker links).
func allowedOpenURL(raw string) (string, bool) {
	parsed, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || parsed.Scheme != "https" || parsed.User != nil || parsed.Host == "" {
		return "", false
	}
	if parsed.Port() != "" && parsed.Port() != "443" {
		return "", false
	}
	host := strings.ToLower(parsed.Hostname())
	path := parsed.Path
	if strings.Contains(path, "..") || strings.Contains(path, "\\") || strings.Contains(path, "//") {
		return "", false
	}
	switch host {
	case "vtl.lol":
		return parsed.String(), true
	case "x.com", "www.x.com", "twitter.com", "www.twitter.com":
		if path == "/qdxnnyq" && parsed.RawQuery == "" {
			return parsed.String(), true
		}
	case "tracker.gg", "www.tracker.gg":
		// Matches extras.go: https://tracker.gg/valorant/profile/riot/<name#tag>
		if strings.HasPrefix(path, "/valorant/profile/riot/") {
			rest := strings.TrimPrefix(path, "/valorant/profile/riot/")
			if rest != "" && !strings.Contains(rest, "/") {
				return parsed.String(), true
			}
		}
	case "playvalorant.com", "www.playvalorant.com":
		// Matches news.go: note paths must live under the English news tree.
		if strings.HasPrefix(path, "/en-us/news/") && len(path) > len("/en-us/news/") && parsed.RawQuery == "" {
			return parsed.String(), true
		}
	case "mail.google.com":
		query := parsed.Query()
		if path == "/mail/" && query.Get("view") == "cm" && query.Get("fs") == "1" && looklikeEmail(query.Get("to")) && onlyQueryKeys(query, "view", "fs", "to", "su", "body") {
			return parsed.String(), true
		}
	case "lineupsvalorant.com":
		query := parsed.Query()
		if path == "/" && onlyQueryKeys(query, "map", "agent", "setup", "id") && lineupsQueryOK(query) {
			return parsed.String(), true
		}
	case "blitz.gg":
		// LOLVET's Builds tab can hand a champion's Blitz page to the browser;
		// bare host only, a champion page or one of its game-mode pages, no
		// query and no fragment.
		if blitzLolPathOK(path) && parsed.RawQuery == "" && !parsed.ForceQuery && parsed.Fragment == "" && parsed.RawPath == "" {
			return parsed.String(), true
		}
	case "vlr.gg", "www.vlr.gg":
		// Matches news.go: https://www.vlr.gg/event/<digits>
		if strings.HasPrefix(path, "/event/") {
			id := strings.TrimPrefix(path, "/event/")
			if id != "" && allDigits(id) && parsed.RawQuery == "" {
				return parsed.String(), true
			}
		}
	}
	return "", false
}

// lineupsQueryOK keeps the site's own query values sane: ids and setup
// numbers are digits, map and agent names are short plain words.
func lineupsQueryOK(query url.Values) bool {
	for _, key := range []string{"id", "setup"} {
		if v := query.Get(key); v != "" && !allDigits(v) {
			return false
		}
	}
	for _, key := range []string{"map", "agent"} {
		if v := query.Get(key); len(v) > 40 || strings.ContainsAny(v, "/\\?#&=%") {
			return false
		}
	}
	return true
}

func onlyQueryKeys(values url.Values, keys ...string) bool {
	allowed := map[string]bool{}
	for _, key := range keys {
		allowed[key] = true
	}
	for key := range values {
		if !allowed[key] {
			return false
		}
	}
	return true
}

func allDigits(value string) bool {
	for _, c := range value {
		if c < '0' || c > '9' {
			return false
		}
	}
	return len(value) > 0 && len(value) <= 12
}

func looklikeEmail(value string) bool {
	if value == "" || len(value) > 254 || strings.ContainsAny(value, " \t\r\n,;<>\"") {
		return false
	}
	at := strings.Index(value, "@")
	return at > 0 && at < len(value)-3 && strings.Contains(value[at+1:], ".") && !strings.Contains(value[at+1:], "@")
}

// blitzLolPathOK matches the Blitz pages LOLVET links out to:
// /lol/champions/overview, /lol/champions/<Champion>[/build[/<role>]|/aram|/aram-mayhem|/urf].
func blitzLolPathOK(path string) bool {
	if path == "/lol/champions/overview" {
		return true
	}
	rest, ok := strings.CutPrefix(path, "/lol/champions/")
	if !ok {
		return false
	}
	parts := strings.Split(rest, "/")
	if len(parts) == 1 {
		return blitzChampionNameOK(parts[0])
	}
	if !blitzChampionNameOK(parts[0]) {
		return false
	}
	switch parts[1] {
	case "build":
		if len(parts) == 2 {
			return true
		}
		if len(parts) == 3 {
			switch parts[2] {
			case "top", "jungle", "mid", "bot", "support":
				return true
			}
		}
		return false
	case "aram", "aram-mayhem", "urf":
		return len(parts) == 2
	}
	return false
}

func blitzChampionNameOK(name string) bool {
	if name == "" || len(name) > 24 {
		return false
	}
	for i, r := range name {
		if !(r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9') {
			return false
		}
		// Champion pages are capitalised ("Ahri", "TwistedFate"); lowercase
		// paths are not pages we link to.
		if i == 0 && !(r >= 'A' && r <= 'Z') {
			return false
		}
	}
	return true
}
