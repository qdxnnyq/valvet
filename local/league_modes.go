package main

import "strings"

// League ships a long list of queues. They fall into a handful of mode
// families, and each family tracks different things: Summoner's Rift has
// dragons, Baron, Herald and inhibitors; ARAM has none of those; Arena has no
// turrets at all; Brawl is one lane on Butcher's Bridge; Swarm is PvE; TFT is
// its own game. LOLVET reads the family so every page hides what a mode does
// not have.
const (
	modeRift     = "rift"
	modeAram     = "aram"
	modeBrawl    = "brawl"
	modeArena    = "arena"
	modeBlitz    = "blitz"
	modeSwarm    = "swarm"
	modeTFT      = "tft"
	modeTutorial = "tutorial"
)

type leagueModeRules struct {
	Family     string `json:"family"`
	Label      string `json:"label"`
	Note       string `json:"note"`
	CS         bool   `json:"cs"`
	Vision     bool   `json:"vision"`
	Towers     bool   `json:"towers"`
	Objectives bool   `json:"objectives"`
	Inhibitors bool   `json:"inhibitors"`
}

func leagueModeRulesFor(family string) leagueModeRules {
	switch family {
	case modeAram:
		return leagueModeRules{
			Family: modeAram, Label: "ARAM rules",
			Note: "One lane on the Howling Abyss: no dragons, Baron, Herald or inhibitors. Turrets and minions still count; vision is left out.",
			CS:   true, Towers: true,
		}
	case modeBrawl:
		return leagueModeRules{
			Family: modeBrawl, Label: "Brawl rules",
			Note: "One lane on Butcher's Bridge: no dragons, Baron, Herald or inhibitors. Turrets and minions still count; vision is left out.",
			CS:   true, Towers: true,
		}
	case modeArena:
		return leagueModeRules{
			Family: modeArena, Label: "Arena rules",
			Note: "Round-based fights: no turrets, inhibitors, dragons, Baron or Herald, and no CS or vision score to track.",
		}
	case modeBlitz:
		return leagueModeRules{
			Family: modeBlitz, Label: "Nexus Blitz rules",
			Note: "Nexus Blitz: no dragons, Baron, Herald or inhibitors. Turrets and minions still count; vision is left out.",
			CS:   true, Towers: true,
		}
	case modeSwarm:
		return leagueModeRules{
			Family: modeSwarm, Label: "Swarm rules",
			Note: "Swarm is a PvE mode: no lanes, turrets, inhibitors, dragons, Baron or Herald to track.",
		}
	case modeTFT:
		return leagueModeRules{
			Family: modeTFT, Label: "Teamfight Tactics",
			Note: "Teamfight Tactics is its own game — League's scoreboard does not carry rounds for it, so match stats are left out.",
		}
	case modeTutorial:
		return leagueModeRules{
			Family: modeTutorial, Label: "Tutorial rules",
			Note: "Tutorial game on Summoner's Rift: no dragons, Baron or inhibitors. Vision is left out.",
			CS:   true, Towers: true,
		}
	}
	return leagueModeRules{
		Family: modeRift, Label: "Summoner's Rift rules",
		Note: "Summoner's Rift game: damage, gold, CS, vision, sprees and multi-kills come from the scoreboard the client reported when the game ended.",
		CS:   true, Vision: true, Towers: true, Objectives: true, Inhibitors: true,
	}
}

// leagueModeFamily classifies a game from whatever the client reported: queue
// id, internal game mode (CLASSIC, ARAM, KIWI, CHERRY, BRAWL…), map name or
// the queue name shown to players.
func leagueModeFamily(queueID int, gameMode, mapName, queue string) string {
	mode := strings.ToUpper(strings.TrimSpace(gameMode))
	byQueue := strings.ToLower(strings.TrimSpace(queue))
	byMap := strings.ToLower(strings.TrimSpace(mapName))
	switch mode {
	case "TFT":
		return modeTFT
	case "SWARM":
		return modeSwarm
	case "CHERRY":
		return modeArena
	case "NEXUSBLITZ":
		return modeBlitz
	case "BRAWL":
		return modeBrawl
	case "KIWI", "ARAM", "POROKING":
		return modeAram
	case "TUTORIAL":
		return modeTutorial
	}
	switch {
	case strings.Contains(byQueue, "teamfight tactics") || strings.Contains(byQueue, "tft"):
		return modeTFT
	case strings.Contains(byQueue, "swarm"):
		return modeSwarm
	case strings.Contains(byQueue, "arena"):
		return modeArena
	case strings.Contains(byQueue, "nexus blitz"):
		return modeBlitz
	case strings.Contains(byQueue, "brawl"):
		return modeBrawl
	case strings.Contains(byQueue, "aram") || strings.Contains(byQueue, "poro king") || strings.Contains(byQueue, "mayhem"):
		return modeAram
	case strings.Contains(byQueue, "tutorial"):
		return modeTutorial
	}
	switch {
	case strings.Contains(byMap, "butcher"):
		return modeBrawl
	case strings.Contains(byMap, "howling abyss"):
		return modeAram
	case strings.Contains(byMap, "rings of wuju") || strings.Contains(byMap, "progress days") || strings.Contains(byMap, "arena"):
		return modeArena
	case strings.Contains(byMap, "nexus blitz"):
		return modeBlitz
	case strings.Contains(byMap, "teamfight tactics"):
		return modeTFT
	}
	switch {
	case queueID >= 2300 && queueID <= 2305:
		return modeBrawl
	case queueID == 450 || queueID == 300 || queueID == 301 || queueID == 860 || queueID == 861 ||
		queueID == 920 || queueID == 921 || queueID == 930 || queueID == 931 || queueID == 3250 ||
		(queueID >= 2400 && queueID <= 2410) || queueID == 2450 || queueID == 3240 || queueID == 3270 || queueID == 3280:
		return modeAram
	case queueID == 1700 || queueID == 1701 || queueID == 1704 || queueID == 1710 || queueID == 1720 ||
		queueID == 1731 || queueID == 1732 || queueID == 1740 || queueID == 1750:
		return modeArena
	case queueID == 1200 || queueID == 1201 || queueID == 1300 || queueID == 1301:
		return modeBlitz
	case queueID == 1810 || queueID == 1820 || queueID == 1830 || queueID == 1840:
		return modeSwarm
	case queueID >= 2000 && queueID <= 2020:
		return modeTutorial
	case (queueID >= 1090 && queueID <= 1199) || (queueID >= 1210 && queueID <= 1235) ||
		queueID == 2200 || (queueID >= 3000 && queueID <= 3020) || (queueID >= 6000 && queueID <= 6142):
		return modeTFT
	}
	return modeRift
}

// leagueTFTQueue reports whether a queue id belongs to Teamfight Tactics.
func leagueTFTQueue(queueID int) bool {
	return (queueID >= 1090 && queueID <= 1199) || (queueID >= 1210 && queueID <= 1235) ||
		queueID == 2200 || (queueID >= 3000 && queueID <= 3020) || (queueID >= 6000 && queueID <= 6142)
}
