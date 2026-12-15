package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

// Fixtures live in testdata/parsers so a parser change shows up as a readable
// diff instead of a wall of inline JSON.

func parserFixture(t *testing.T, name string) []byte {
	t.Helper()
	data, err := os.ReadFile(filepath.Join("testdata", "parsers", name))
	if err != nil {
		t.Fatalf("read fixture %s: %v", name, err)
	}
	return data
}

func TestParseLockfileGolden(t *testing.T) {
	if port, password, ok := parseLockfile(string(parserFixture(t, "lockfile.txt"))); !ok || port != "49761" || password != "kO2mFz9xQ1" {
		t.Fatalf("fixture lockfile = %q %q %v", port, password, ok)
	}
	cases := []struct {
		name, data, port, password string
		ok                         bool
	}{
		{"trimmed newline", "Riot Client:20432:49761:kO2mFz9xQ1:https\r\n", "49761", "kO2mFz9xQ1", true},
		{"short", "Riot Client:20432:49761:secret", "", "", false},
		{"empty port", "Riot Client:20432::secret:https", "", "", false},
		{"empty password", "Riot Client:20432:49761::https", "", "", false},
		{"empty", "", "", "", false},
		{"garbage", "not a lockfile", "", "", false},
		{"extra colon keeps password prefix", "Riot Client:20432:49761:se:cret:https", "49761", "se", true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			port, password, ok := parseLockfile(tc.data)
			if port != tc.port || password != tc.password || ok != tc.ok {
				t.Fatalf("parseLockfile = %q %q %v, want %q %q %v", port, password, ok, tc.port, tc.password, tc.ok)
			}
		})
	}
}

func FuzzParseLockfile(f *testing.F) {
	data, err := os.ReadFile(filepath.Join("testdata", "parsers", "lockfile.txt"))
	if err == nil {
		f.Add(string(data))
	}
	f.Add("Riot Client:20432:49761:kO2mFz9xQ1:https")
	f.Add("::::")
	f.Add("")
	f.Fuzz(func(t *testing.T, raw string) {
		port, password, ok := parseLockfile(raw)
		if ok && (port == "" || password == "") {
			t.Fatalf("ok lockfile with empty fields: %q %q", port, password)
		}
		if !ok && (port != "" || password != "") {
			t.Fatalf("failed lockfile leaked fields: %q %q", port, password)
		}
	})
}

func TestParseChatParticipantsGolden(t *testing.T) {
	want := []chatPart{
		{id: "11111111-1111-1111-1111-111111111111", cid: "muc-ally", name: "Ally One", tag: "EUW"},
		{id: "22222222-2222-2222-2222-222222222222", cid: "muc-enemy", name: "Enemy One", tag: "NA1"},
		{id: "33333333-3333-3333-3333-333333333333", cid: "", name: "NoChannel", tag: "BR"},
	}
	for _, fixture := range []string{"participants_v5.json"} {
		var body map[string]any
		if err := json.Unmarshal(parserFixture(t, fixture), &body); err != nil {
			t.Fatal(err)
		}
		if got := parseChatParticipants(body); !reflect.DeepEqual(got, want) {
			t.Fatalf("%s = %+v, want %+v", fixture, got, want)
		}
	}
	var v4 map[string]any
	if err := json.Unmarshal(parserFixture(t, "participants_v4.json"), &v4); err != nil {
		t.Fatal(err)
	}
	wantV4 := []chatPart{{id: "44444444-4444-4444-4444-444444444444", cid: "muc-ally", name: "Legacy", tag: "000"}}
	if got := parseChatParticipants(v4); !reflect.DeepEqual(got, wantV4) {
		t.Fatalf("v4 participants = %+v, want %+v", got, wantV4)
	}
	if got := parseChatParticipants(nil); len(got) != 0 {
		t.Fatalf("nil body = %+v", got)
	}
	if got := parseChatParticipants(map[string]any{"participants": []any{map[string]any{"puuid": "x"}}}); len(got) != 0 {
		t.Fatalf("invalid uuid should be skipped, got %+v", got)
	}
}

func FuzzParseChatParticipants(f *testing.F) {
	seed, err := os.ReadFile(filepath.Join("testdata", "parsers", "participants_v5.json"))
	if err == nil {
		f.Add(seed)
	}
	f.Add([]byte(`{"Participants":[{"pid":"44444444-4444-4444-4444-444444444444","name":"A#B"}]}`))
	f.Add([]byte(`[]`))
	f.Fuzz(func(t *testing.T, raw []byte) {
		var body map[string]any
		if json.Unmarshal(raw, &body) != nil {
			return
		}
		for _, part := range parseChatParticipants(body) {
			if !looksUUID(part.id) {
				t.Fatalf("participant kept invalid id %q", part.id)
			}
			if part.tag == "" && strings.Contains(part.name, "#") {
				t.Fatalf("participant kept unsplit name %q", part.name)
			}
		}
	})
}

func TestChatNamesSkipsBlankNames(t *testing.T) {
	parts := []chatPart{
		{id: "AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA", name: "Player", tag: "X"},
		{id: "BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB", name: "Hidden", tag: "Y"},
		{id: "CCCCCCCC-CCCC-CCCC-CCCC-CCCCCCCCCCCC", name: "  ", tag: "Z"},
		{id: "DDDDDDDD-DDDD-DDDD-DDDD-DDDDDDDDDDDD", name: "Real", tag: "EUW"},
	}
	want := map[string][2]string{"dddddddd-dddd-dddd-dddd-dddddddddddd": {"Real", "EUW"}}
	if got := chatNames(parts); !reflect.DeepEqual(got, want) {
		t.Fatalf("chatNames = %+v, want %+v", got, want)
	}
}

func TestAddChatPlayers(t *testing.T) {
	self := "11111111-1111-1111-1111-111111111111"
	base := []player{
		{PUUID: self, Name: "Me", Team: "Red"},
		{PUUID: "22222222-2222-2222-2222-222222222222", Name: "Ally", Team: "Red"},
	}
	match := map[string]any{"TeamMUCName": "team-ally", "AllMUCName": "all-chat"}
	parts := []chatPart{
		{id: self, cid: "team-ally", name: "Me", tag: "EUW"},
		{id: "22222222-2222-2222-2222-222222222222", cid: "team-ally", name: "Ally", tag: "EUW"},
		{id: "33333333-3333-3333-3333-333333333333", cid: "TEAM-ALLY", name: "Third", tag: "EUW"},
		{id: "44444444-4444-4444-4444-444444444444", cid: "all-chat", name: "Enemy Chat", tag: "NA1"},
		{id: "55555555-5555-5555-5555-555555555555", cid: "other-chat", name: "Unknown", tag: "NA1"},
		{id: "66666666-6666-6666-6666-666666666666", cid: "team-ally", name: "Player", tag: "NA1"},
		{id: "77777777-7777-7777-7777-777777777777", cid: "", name: "NoCid", tag: "NA1"},
	}
	got := addChatPlayers(base, parts, self, "Red", match)
	teams := map[string]string{}
	names := map[string]string{}
	for _, p := range got {
		teams[p.PUUID] = p.Team
		names[strings.ToLower(p.PUUID)] = p.Name
	}
	if len(got) != 4 {
		t.Fatalf("expected 4 players, got %d: %+v", len(got), got)
	}
	if teams["33333333-3333-3333-3333-333333333333"] != "Red" {
		t.Fatalf("team participant should join the ally side: %+v", got)
	}
	if teams["44444444-4444-4444-4444-444444444444"] != "Blue" {
		t.Fatalf("all-chat participant should join the enemy side: %+v", got)
	}
	for _, p := range got {
		if strings.EqualFold(p.PUUID, "55555555-5555-5555-5555-555555555555") || strings.EqualFold(p.PUUID, "66666666-6666-6666-6666-666666666666") || strings.EqualFold(p.PUUID, "77777777-7777-7777-7777-777777777777") {
			t.Fatalf("participant should have been skipped: %+v", p)
		}
	}
	if names["33333333-3333-3333-3333-333333333333"] != "Third" {
		t.Fatalf("added participant name = %q", names["33333333-3333-3333-3333-333333333333"])
	}

	blue := []player{{PUUID: self, Name: "Me", Team: "Blue"}}
	got = addChatPlayers(blue, parts, self, "Red", match)
	for _, p := range got {
		if strings.EqualFold(p.PUUID, "33333333-3333-3333-3333-333333333333") && p.Team != "Blue" {
			t.Fatalf("ally side should follow self team Blue, got %q", p.Team)
		}
		if strings.EqualFold(p.PUUID, "44444444-4444-4444-4444-444444444444") && p.Team != "Red" {
			t.Fatalf("enemy side should be Red when self is Blue, got %q", p.Team)
		}
	}

	if got := addChatPlayers(base, parts, self, "Red", map[string]any{}); len(got) != len(base) {
		t.Fatalf("no MUC keys should leave the roster alone, got %+v", got)
	}

	same := map[string]any{"TeamMUCName": "shared", "AllMUCName": "shared"}
	sharedParts := []chatPart{
		{id: "33333333-3333-3333-3333-333333333333", cid: "shared", name: "Team Mate", tag: "EUW"},
		{id: "44444444-4444-4444-4444-444444444444", cid: "shared", name: "Chat Only", tag: "EUW"},
	}
	got = addChatPlayers(base, sharedParts, self, "Red", same)
	if len(got) != len(base) {
		t.Fatalf("shared team/all MUC must not add unknown players, got %+v", got)
	}

	var crowd []chatPart
	for i := 0; i < 12; i++ {
		id := strings.Repeat(string(rune('a'+i)), 8) + "-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
		crowd = append(crowd, chatPart{id: id, cid: "team-ally", name: "Extra", tag: "EUW"})
	}
	got = addChatPlayers(base, crowd, self, "Red", match)
	if len(got) != 10 {
		t.Fatalf("roster should stop at ten players, got %d", len(got))
	}
}

func TestSessionPayloadGolden(t *testing.T) {
	var chat riotChatSessionPayload
	if err := json.Unmarshal(parserFixture(t, "chat_session.json"), &chat); err != nil {
		t.Fatal(err)
	}
	if sess := chat.session(); sess.puuid != "11111111-1111-1111-1111-111111111111" || sess.name != "Me" || sess.tag != "EUW" {
		t.Fatalf("chat session = %+v", sess)
	}
	var alt riotChatSessionPayload
	if err := json.Unmarshal(parserFixture(t, "chat_session_alt.json"), &alt); err != nil {
		t.Fatal(err)
	}
	if sess := alt.session(); sess.puuid != "22222222-2222-2222-2222-222222222222" || sess.name != "AltName" || sess.tag != "NA1" {
		t.Fatalf("alternate chat session = %+v", sess)
	}

	var ent riotEntitlementsPayload
	if err := json.Unmarshal(parserFixture(t, "entitlements.json"), &ent); err != nil {
		t.Fatal(err)
	}
	want := riotSession{puuid: "11111111-1111-1111-1111-111111111111", access: "access-1", entitlement: "ent-1"}
	if sess := sessionFrom(ent); sess != want {
		t.Fatalf("entitlement session = %+v, want %+v", sess, want)
	}
	var entAlt riotEntitlementsPayload
	if err := json.Unmarshal(parserFixture(t, "entitlements_alt.json"), &entAlt); err != nil {
		t.Fatal(err)
	}
	wantAlt := riotSession{puuid: "22222222-2222-2222-2222-222222222222", access: "access-2", entitlement: "ent-2"}
	if sess := sessionFrom(entAlt); sess != wantAlt {
		t.Fatalf("alternate entitlement session = %+v, want %+v", sess, wantAlt)
	}
	if sess := sessionFrom(riotEntitlementsPayload{}); sess != (riotSession{}) {
		t.Fatalf("empty entitlements = %+v", sess)
	}
}

func TestParseNamesGolden(t *testing.T) {
	want := map[string][2]string{
		"11111111-1111-1111-1111-111111111111": {"Array One", "EUW"},
		"22222222-2222-2222-2222-222222222222": {"Array Two", "NA1"},
	}
	if got := parseNames(parserFixture(t, "names_array.json")); !reflect.DeepEqual(got, want) {
		t.Fatalf("array names = %+v, want %+v", got, want)
	}
	wantNested := map[string][2]string{
		"11111111-1111-1111-1111-111111111111": {"Nested One", "EUW"},
		"22222222-2222-2222-2222-222222222222": {"Display Two", "NA1"},
	}
	if got := parseNames(parserFixture(t, "names_nested.json")); !reflect.DeepEqual(got, wantNested) {
		t.Fatalf("nested names = %+v, want %+v", got, wantNested)
	}
	if got := parseNames([]byte("not json")); len(got) != 0 {
		t.Fatalf("garbage names = %+v", got)
	}
}

func FuzzParseNames(f *testing.F) {
	seed, err := os.ReadFile(filepath.Join("testdata", "parsers", "names_array.json"))
	if err == nil {
		f.Add(seed)
	}
	f.Add([]byte(`{"a":{"subject":"11111111-1111-1111-1111-111111111111","displayName":"X#Y"}}`))
	f.Add([]byte(`null`))
	f.Fuzz(func(t *testing.T, raw []byte) {
		for id := range parseNames(raw) {
			if id != strings.ToLower(id) {
				t.Fatalf("name map key was not lowercased: %q", id)
			}
		}
		_ = namesFromAliases(raw)
	})
}

func TestParseRegionAndVersionTable(t *testing.T) {
	regionCases := []struct {
		name, text, region, shard string
	}{
		{"eu", "GET https://glz-eu-1.eu.a.pvp.net/parties/v1/players/x", "eu", "eu"},
		{"na", "https://glz-na-1.na.a.pvp.net", "na", "na"},
		{"ap", "https://glz-ap-1.ap.a.pvp.net/match", "ap", "ap"},
		{"kr in caps", "HTTPS://GLZ-KR-1.KR.A.PVP.NET/MATCH", "kr", "kr"},
		{"last occurrence wins", "https://glz-na-1.na.a.pvp.net/a https://glz-eu-1.eu.a.pvp.net/b", "eu", "eu"},
		{"no region", "nothing to see here", "", ""},
		{"no shard suffix", "https://glz-eu-2.eu.a.pvp.net/x", "", ""},
		{"empty region rejected", "glz--1.00.a.pvp.net", "", ""},
	}
	for _, tc := range regionCases {
		t.Run(tc.name, func(t *testing.T) {
			region, shard := parseRegion(tc.text)
			if region != tc.region || shard != tc.shard {
				t.Fatalf("parseRegion = %q %q, want %q %q", region, shard, tc.region, tc.shard)
			}
		})
	}
	versionCases := []struct {
		name, text, want string
	}{
		{"ci server line", "foo\nCi server version: release-10.10-shipping-7-1234567\nbar", "release-10.10-shipping-7-1234567"},
		{"release token", "\tclient version: release-09.08-shipping-4-987654 \"abc\"", "release-09.08-shipping-4-987654"},
		{"quoted token", `version "release-11.01-shipping-2-55",`, "release-11.01-shipping-2-55"},
		{"non shipping release ignored", "client version: release-10.10-pbe-1", ""},
		{"decoration around token", `"release-12.02-shipping-1-42"`, "release-12.02-shipping-1-42"},
		{"invalid utf-8 before token", "\xfe\xfe release-10.10-shipping-7-1", "release-10.10-shipping-7-1"},
		{"empty", "", ""},
	}
	for _, tc := range versionCases {
		t.Run(tc.name, func(t *testing.T) {
			if got := parseClientVersion(tc.text); got != tc.want {
				t.Fatalf("parseClientVersion = %q, want %q", got, tc.want)
			}
		})
	}
}

func FuzzRegionAndVersion(f *testing.F) {
	f.Add("https://glz-eu-1.eu.a.pvp.net/x\nCi server version: release-10.10-shipping-7-1")
	f.Add("glz-a-1.b.a.pvp.net release-1-shipping-2")
	f.Add("00000000glZ--1.00.A.pvp.net")
	f.Add("\xfe\xfe\xfe\xfe\xfereleAse-")
	f.Add("")
	f.Fuzz(func(t *testing.T, logText string) {
		region, shard := parseRegion(logText)
		if (region == "") != (shard == "") {
			t.Fatalf("partial region result: %q %q", region, shard)
		}
		if region != "" && strings.ContainsAny(region, ". ") {
			t.Fatalf("region contains separators: %q", region)
		}
		_ = parseClientVersion(logText)
	})
}

func FuzzPresenceDecoding(f *testing.F) {
	f.Add([]byte(`{"puuid":"11111111-1111-1111-1111-111111111111","product":"valorant","state":"online","private":"eyJzZXNzaW9uTG9vcFN0YXRlIjoiSU5HQU1FIiwicGFydHlJZCI6IjEyMzQ1In0"}`))
	f.Add([]byte(`{"games":{"valorant":{"private":"not base64!"}},"state":"mobile"}`))
	f.Add([]byte(`{}`))
	f.Fuzz(func(t *testing.T, raw []byte) {
		_ = decodePrivate(string(raw))
		obj := map[string]any{"puuid": "11111111-1111-1111-1111-111111111111", "private": string(raw), "product": "valorant"}
		_ = presenceBlob(obj)
		_, _ = friendFromPresence(obj, "11111111-1111-1111-1111-111111111111", nil)
		if json.Unmarshal(raw, &obj) == nil && obj != nil {
			blob := presenceBlob(obj)
			_, _, _, _, _, _, _, _, _, _, _ = activity(blob, "away", "valorant")
			_ = presencePick(blob, "sessionLoopState", "partyId")
			_, _ = presenceBucket(obj)
			_ = flattenPresence(obj)
			_, _, _ = classifyPresences([]map[string]any{obj})
			_ = partyKeyFromPresences(obj, []map[string]any{obj})
			_ = presenceRank(obj)
			_, _ = friendFromPresence(obj, "", nil)
		}
	})
}
