package main

import (
	"strings"
	"testing"
)

func TestLineupsTableParse(t *testing.T) {
	src := "const abilities = [['Gravity Well','Nebula/Dissipate'],['Recon Bolt']];\n" +
		"const agents = ['Astra','Sova'];\n" +
		"const allagents = ['Astra','Jett','Sova'];\n" +
		"const setup_abilities = [['Gravity Well'],['Updraft','Tailwind']];\n" +
		"const setup_agents = ['Astra','Jett'];\n"
	tb := parseLineupsTable(src)
	keys, name, known := tb.abilitiesFor("Sova")
	if !known || name != "Sova" || len(keys) != 1 || keys[0] != "Recon Bolt" {
		t.Fatalf("sova: %v %q %v", keys, name, known)
	}
	keys, _, known = tb.abilitiesFor("jett")
	if !known || len(keys) != 2 || keys[0] != "Updraft" || keys[1] != "Tailwind" {
		t.Fatalf("jett: %v %v", keys, known)
	}
	if _, _, known := tb.abilitiesFor("Nobody"); known {
		t.Fatalf("unknown agent should not be known")
	}
	if got := tb.agentForAbility("Nebula_Dissipate"); got != "Astra" {
		t.Fatalf("ability owner = %q", got)
	}
	if got := tb.agentForAbility("Recon Bolt"); got != "Sova" {
		t.Fatalf("ability owner = %q", got)
	}
	if _, _, known := tb.abilitiesFor(""); known {
		t.Fatalf("empty agent should not be known")
	}
}

func TestLineupsImagePaths(t *testing.T) {
	good := []string{
		"/static/lineup_images/15/1.webp",
		"/static/lineup_images_thumbnail/15/3.webp",
		"/static/setup_images/91/thumbnail.webp",
		"/static/setup_images/91/images/2/step.webp",
		"/static/agents/Sova.webp",
		"/static/abilities/Recon%20Bolt.webp",
		"/static/abilities/Zero_Point.webp",
	}
	for _, p := range good {
		if !lineupsImagePathOK(p) {
			t.Errorf("should accept %q", p)
		}
	}
	bad := []string{
		"",
		"/static/agents/../../etc/passwd",
		"/static/agents/Sova.png",
		"https://evil.example/static/agents/Sova.webp",
		"/static/agents/Sova.webp?x=1",
		"//evil.example/static/agents/Sova.webp",
		"/static/lineup_images/15/1.webp/../x",
		"/static/abilities/a%2fb.webp",
		"/static/abilities/a\\b.webp",
		"/other/Sova.webp",
		"/static/agents/" + strings.Repeat("a", 60) + ".webp",
	}
	for _, p := range bad {
		if lineupsImagePathOK(p) {
			t.Errorf("should reject %q", p)
		}
	}
}

func TestLineupsPlainLines(t *testing.T) {
	raw := "Use this lineup to reveal A Site.<br>1. Stand against the barrels.<br><br>2. Aim at the corner &amp; jump-throw."
	lines := lineupsPlainLines(raw)
	if len(lines) != 3 {
		t.Fatalf("lines = %#v", lines)
	}
	if lines[0] != "Use this lineup to reveal A Site." || lines[1] != "1. Stand against the barrels." || lines[2] != "2. Aim at the corner & jump-throw." {
		t.Fatalf("lines = %#v", lines)
	}
	if got := lineupsPlainLines("None"); len(got) != 0 {
		t.Fatalf("None should be empty: %#v", got)
	}
	if got := lineupsPlainLines("<b>Safe</b> text<br><img src=x onerror=alert(1)>"); len(got) != 1 || strings.Contains(got[0], "<") || strings.Contains(got[0], "onerror") {
		t.Fatalf("markup should not survive: %#v", got)
	}
}

func TestLineupsCleanAgent(t *testing.T) {
	if got := lineupsCleanAgent("  KAY/O "); got != "KAY/O" {
		t.Errorf("KAY/O -> %q", got)
	}
	if got := lineupsCleanAgent("Jett"); got != "Jett" {
		t.Errorf("Jett -> %q", got)
	}
	for _, bad := range []string{"", "<script>", "a&b", strings.Repeat("x", 40)} {
		if got := lineupsCleanAgent(bad); got != "" {
			t.Errorf("%q should be dropped, got %q", bad, got)
		}
	}
}

func TestLineupsSiteURL(t *testing.T) {
	if got := lineupsSiteURL(15, "lineup"); got != "https://lineupsvalorant.com/?id=15" {
		t.Errorf("lineup url = %q", got)
	}
	if got := lineupsSiteURL(91, "setup"); got != "https://lineupsvalorant.com/?setup=91" {
		t.Errorf("setup url = %q", got)
	}
}
