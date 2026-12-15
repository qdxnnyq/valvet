package main

import (
	"sort"
	"strconv"
	"strings"
	"time"
)

type recordFace struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Tag  string `json:"tag,omitempty"`
	Side string `json:"side"`
}

type recordGame struct {
	ID     string       `json:"id"`
	Map    string       `json:"map"`
	Mode   string       `json:"mode,omitempty"`
	Agent  string       `json:"agent,omitempty"`
	Won    *bool        `json:"won"`
	Kills  int          `json:"kills"`
	Deaths int          `json:"deaths"`
	ACS    int          `json:"acs"`
	HS     int          `json:"hs"`
	Guns   string       `json:"guns,omitempty"`
	GunHS  string       `json:"gunHs,omitempty"`
	Faces  []recordFace `json:"faces,omitempty"`
	When   string       `json:"when,omitempty"`
	Length int          `json:"length,omitempty"`
}

type recordPerson struct {
	ID      string `json:"id,omitempty"`
	Name    string `json:"name"`
	Tag     string `json:"tag,omitempty"`
	PUUID   string `json:"puuid,omitempty"`
	Wins    int    `json:"wins"`
	Losses  int    `json:"losses"`
	Games   int    `json:"games"`
	Minutes int    `json:"minutes,omitempty"`
}

type recordAgent struct {
	Name   string `json:"name"`
	Wins   int    `json:"wins"`
	Losses int    `json:"losses"`
	Games  int    `json:"games"`
	Kills  int    `json:"kills"`
	Deaths int    `json:"deaths"`
	HS     int    `json:"hs"`
	ACS    int    `json:"acs"`
}

type recordMap struct {
	Name   string `json:"name"`
	Wins   int    `json:"wins"`
	Losses int    `json:"losses"`
	Games  int    `json:"games"`
}

type recordGun struct {
	Name  string `json:"name"`
	Kills int    `json:"kills"`
	HS    int    `json:"hs"`
	Shots int    `json:"shots"`
}

type recordDay struct {
	Day   string `json:"day"`
	Label string `json:"label"`
	Games int    `json:"games"`
	HS    int    `json:"hs"`
	ACS   int    `json:"acs"`
	Kills int    `json:"kills"`
}

type recordView struct {
	Games        int            `json:"games"`
	Wins         int            `json:"wins"`
	Losses       int            `json:"losses"`
	Kills        int            `json:"kills"`
	Deaths       int            `json:"deaths"`
	KD           string         `json:"kd"`
	HS           string         `json:"hs"`
	ACS          int            `json:"acs"`
	BestKills    int            `json:"bestKills"`
	BestKillsMap string         `json:"bestKillsMap,omitempty"`
	BestACS      int            `json:"bestACS"`
	BestACSMap   string         `json:"bestACSMap,omitempty"`
	BestGun      string         `json:"bestGun,omitempty"`
	BestMap      string         `json:"bestMap,omitempty"`
	BestMapRate  string         `json:"bestMapRate,omitempty"`
	Friends      []recordPerson `json:"friends"`
	Rival        *recordPerson  `json:"rival,omitempty"`
	Duos         []recordPerson `json:"duos"`
	Agents       []recordAgent  `json:"agents"`
	Maps         []recordMap    `json:"maps"`
	Guns         []recordGun    `json:"guns"`
	Days         []recordDay    `json:"days"`
	Note         string         `json:"note,omitempty"`
}

type faceTally struct {
	id, name, tag, when     string
	wins, losses, games, ms int
}

func takeFace(book map[string]*faceTally, face recordFace, won *bool, length int, when string) {
	id := strings.ToLower(strings.TrimSpace(face.ID))
	if id == "" {
		return
	}
	row := book[id]
	if row == nil {
		row = &faceTally{id: face.ID}
		book[id] = row
	}
	row.games++
	row.ms += lengthMillis(length)
	if won != nil {
		if *won {
			row.wins++
		} else {
			row.losses++
		}
	}
	if when >= row.when && strings.TrimSpace(face.Name) != "" && !blankName(face.Name) {
		row.name = face.Name
		row.tag = face.Tag
		row.when = when
	}
	if row.name == "" {
		row.name = strings.TrimSpace(face.Name)
		if row.name == "" {
			row.name = "Player"
		}
		row.tag = face.Tag
	}
}

func peopleFrom(book map[string]*faceTally, minutes bool) []recordPerson {
	rows := []recordPerson{}
	for _, row := range book {
		if row.games < 2 {
			continue
		}
		item := recordPerson{
			ID: row.id, PUUID: row.id, Name: row.name, Tag: row.tag,
			Wins: row.wins, Losses: row.losses, Games: row.games,
		}
		if minutes {
			item.Minutes = row.ms / 60000
		}
		rows = append(rows, item)
	}
	sort.Slice(rows, func(i, j int) bool {
		if rows[i].Games != rows[j].Games {
			return rows[i].Games > rows[j].Games
		}
		return rows[i].Name < rows[j].Name
	})
	return rows
}

func buildRecordView(rows []recordGame, friends map[string]bool) recordView {
	if friends == nil {
		friends = map[string]bool{}
	}
	known := map[string]bool{}
	for id, ok := range friends {
		if ok && id != "" {
			known[strings.ToLower(id)] = true
		}
	}
	view := recordView{
		Friends: []recordPerson{}, Duos: []recordPerson{}, Agents: []recordAgent{},
		Maps: []recordMap{}, Guns: []recordGun{}, Days: []recordDay{}, KD: "—", HS: "—",
	}
	allies := map[string]*faceTally{}
	enemies := map[string]*faceTally{}
	agents := map[string]*struct {
		wins, losses, games, kills, deaths, hsSum, hsN, acsSum, acsN int
	}{}
	maps := map[string]*recordMap{}
	guns := map[string]*struct{ kills, heads, shots int }{}
	days := map[string]*struct {
		label                                  string
		games, kills, hsSum, hsN, acsSum, acsN int
	}{}
	var hsSum, hsN, acsSum, acsN int
	for _, row := range rows {
		decided := row.Won != nil
		if decided {
			view.Games++
			if *row.Won {
				view.Wins++
			} else {
				view.Losses++
			}
		}
		view.Kills += row.Kills
		view.Deaths += row.Deaths
		if row.Kills > view.BestKills {
			view.BestKills = row.Kills
			view.BestKillsMap = row.Map
		}
		if row.ACS > view.BestACS {
			view.BestACS = row.ACS
			view.BestACSMap = row.Map
		}
		if row.HS > 0 || row.Kills > 0 {
			hsSum += row.HS
			hsN++
		}
		if row.ACS > 0 {
			acsSum += row.ACS
			acsN++
		}
		if row.Agent != "" {
			ag := agents[row.Agent]
			if ag == nil {
				ag = &struct {
					wins, losses, games, kills, deaths, hsSum, hsN, acsSum, acsN int
				}{}
				agents[row.Agent] = ag
			}
			if decided {
				ag.games++
				if *row.Won {
					ag.wins++
				} else {
					ag.losses++
				}
			}
			ag.kills += row.Kills
			ag.deaths += row.Deaths
			if row.HS > 0 || row.Kills > 0 {
				ag.hsSum += row.HS
				ag.hsN++
			}
			if row.ACS > 0 {
				ag.acsSum += row.ACS
				ag.acsN++
			}
		}
		if row.Map != "" && row.Won != nil {
			m := maps[row.Map]
			if m == nil {
				m = &recordMap{Name: row.Map}
				maps[row.Map] = m
			}
			m.Games++
			if *row.Won {
				m.Wins++
			} else {
				m.Losses++
			}
		}
		for name, n := range parseGuns(row.Guns) {
			g := guns[name]
			if g == nil {
				g = &struct{ kills, heads, shots int }{}
				guns[name] = g
			}
			g.kills += n
		}
		for name, pair := range parseGunHS(row.GunHS) {
			g := guns[name]
			if g == nil {
				g = &struct{ kills, heads, shots int }{}
				guns[name] = g
			}
			g.heads += pair[0]
			g.shots += pair[1]
		}
		for _, face := range row.Faces {
			if !decided {
				continue
			}
			id := strings.ToLower(strings.TrimSpace(face.ID))
			if id == "" {
				continue
			}
			if strings.EqualFold(face.Side, "ally") && known[id] {
				takeFace(allies, face, row.Won, row.Length, row.When)
			} else if strings.EqualFold(face.Side, "enemy") && !known[id] {
				takeFace(enemies, face, row.Won, row.Length, row.When)
			}
		}
		if when, err := time.Parse(time.RFC3339, row.When); err == nil {
			start := statDayStart(when)
			key := start.Format("2006-01-02")
			day := days[key]
			if day == nil {
				day = &struct {
					label                                  string
					games, kills, hsSum, hsN, acsSum, acsN int
				}{label: start.Format("Jan 2")}
				days[key] = day
			}
			if decided {
				day.games++
			}
			day.kills += row.Kills
			if row.HS > 0 || row.Kills > 0 {
				day.hsSum += row.HS
				day.hsN++
			}
			if row.ACS > 0 {
				day.acsSum += row.ACS
				day.acsN++
			}
		}
	}
	if view.Deaths > 0 {
		view.KD = strconv.FormatFloat(float64(view.Kills)/float64(view.Deaths), 'f', 2, 64)
	} else if view.Kills > 0 {
		view.KD = strconv.Itoa(view.Kills) + ".00"
	}
	if hsN > 0 {
		view.HS = strconv.Itoa(hsSum/hsN) + "%"
	}
	if acsN > 0 {
		view.ACS = acsSum / acsN
	}
	view.Friends = peopleFrom(allies, false)
	view.Duos = peopleFrom(allies, true)
	rivals := peopleFrom(enemies, false)
	if len(rivals) > 0 {
		top := rivals[0]
		view.Rival = &top
	}
	for name, ag := range agents {
		hs, acs := 0, 0
		if ag.hsN > 0 {
			hs = ag.hsSum / ag.hsN
		}
		if ag.acsN > 0 {
			acs = ag.acsSum / ag.acsN
		}
		view.Agents = append(view.Agents, recordAgent{
			Name: name, Wins: ag.wins, Losses: ag.losses, Games: ag.games,
			Kills: ag.kills, Deaths: ag.deaths, HS: hs, ACS: acs,
		})
	}
	sort.Slice(view.Agents, func(i, j int) bool {
		if view.Agents[i].Games != view.Agents[j].Games {
			return view.Agents[i].Games > view.Agents[j].Games
		}
		return view.Agents[i].Name < view.Agents[j].Name
	})
	for _, m := range maps {
		view.Maps = append(view.Maps, *m)
	}
	sort.Slice(view.Maps, func(i, j int) bool {
		if view.Maps[i].Games != view.Maps[j].Games {
			return view.Maps[i].Games > view.Maps[j].Games
		}
		if view.Maps[i].Wins != view.Maps[j].Wins {
			return view.Maps[i].Wins > view.Maps[j].Wins
		}
		return view.Maps[i].Name < view.Maps[j].Name
	})
	if len(view.Maps) > 0 {
		best := view.Maps[0]
		view.BestMap = best.Name
		if best.Games > 0 {
			view.BestMapRate = strconv.Itoa(best.Wins*100/best.Games) + "%"
		}
	}
	bestKills := 0
	for name, g := range guns {
		if g.kills > bestKills || (g.kills == bestKills && (view.BestGun == "" || name < view.BestGun)) {
			bestKills = g.kills
			view.BestGun = name
		}
		hs := 0
		if g.shots > 0 {
			hs = g.heads * 100 / g.shots
		}
		view.Guns = append(view.Guns, recordGun{Name: name, Kills: g.kills, HS: hs, Shots: g.shots})
	}
	sort.Slice(view.Guns, func(i, j int) bool {
		if view.Guns[i].Kills != view.Guns[j].Kills {
			return view.Guns[i].Kills > view.Guns[j].Kills
		}
		return view.Guns[i].Name < view.Guns[j].Name
	})
	if len(view.Guns) > 8 {
		view.Guns = view.Guns[:8]
	}
	keys := make([]string, 0, len(days))
	for key := range days {
		keys = append(keys, key)
	}
	sort.Strings(keys)
	for _, key := range keys {
		day := days[key]
		hs, acs := 0, 0
		if day.hsN > 0 {
			hs = day.hsSum / day.hsN
		}
		if day.acsN > 0 {
			acs = day.acsSum / day.acsN
		}
		view.Days = append(view.Days, recordDay{Day: key, Label: day.label, Games: day.games, HS: hs, ACS: acs, Kills: day.kills})
	}
	if view.Games > 0 {
		view.Note = "Saved on this PC."
	}
	return view
}
