package main

import (
	"strings"
	"testing"
)

func TestFillGroupsKeepsFirstEvidenceSource(t *testing.T) {
	dst := map[string]partyHint{}
	a := "11111111-1111-1111-1111-111111111111"
	b := "22222222-2222-2222-2222-222222222222"
	c := "33333333-3333-3333-3333-333333333333"
	party := "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
	other := "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"

	// Match-doc evidence owns a+b.
	fillGroups(dst, tagPartySource(map[string]partyHint{
		a: {id: party}, b: {id: party},
	}, "match"))
	// A slower source agreeing on the same party must not steal ownership.
	fillGroups(dst, tagPartySource(map[string]partyHint{
		a: {id: party}, b: {id: party},
	}, "presence"))
	// A new group from annotations gets its own source.
	fillGroups(dst, tagPartySource(map[string]partyHint{
		b: {id: other}, c: {id: other},
	}, "local"))

	if dst[a].src != "match" || dst[b].src != "match" {
		t.Fatalf("matched group lost source: %+v", dst)
	}
	if hint, ok := dst[c]; ok && hint.id == other {
		t.Fatalf("conflicting group should be blocked, got %+v", hint)
	}
}

func TestFillGroupsTagsNewlyAddedMembers(t *testing.T) {
	dst := map[string]partyHint{}
	a := "11111111-1111-1111-1111-111111111111"
	b := "22222222-2222-2222-2222-222222222222"
	party := "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
	fillGroups(dst, tagPartySource(map[string]partyHint{
		a: {id: party}, b: {id: party},
	}, "archive"))
	if dst[a].src != "archive" || dst[b].src != "archive" {
		t.Fatalf("sources = %q/%q, want archive", dst[a].src, dst[b].src)
	}
}

func TestPartyEvidenceNameIsSanitizedCountsOnly(t *testing.T) {
	got := partyEvidenceName(map[string]int{"unknown": 5, "match": 2, "presence": 1, "local": 0})
	if got != "match=2,presence=1,unknown=5" {
		t.Fatalf("partyEvidenceName = %q", got)
	}
	if partyEvidenceName(nil) != "none" {
		t.Fatal("empty counts should be none")
	}
	if strings.ContainsAny(got, "-") {
		t.Fatalf("unexpected id-like token in %q", got)
	}
}

func TestNormalizeRegionMapsShards(t *testing.T) {
	cases := []struct{ in, region, shard string }{
		{"na", "na", "na"},
		{"eu", "eu", "eu"},
		{"ap", "ap", "ap"},
		{"kr", "kr", "kr"},
		{"br", "br", "na"},
		{"latam", "latam", "na"},
		{"oc", "ap", "ap"},
		{"sg", "ap", "ap"},
		{"unknown", "", ""},
	}
	for _, c := range cases {
		region, shard := normalizeRegion(c.in)
		if region != c.region || shard != c.shard {
			t.Fatalf("normalizeRegion(%q) = (%q, %q), want (%q, %q)", c.in, region, shard, c.region, c.shard)
		}
	}
}
