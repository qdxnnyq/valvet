package main

import "testing"

func TestAllowedOpenURL(t *testing.T) {
	ok := []string{
		"https://vtl.lol/anything",
		"https://x.com/qdxnnyq",
		"https://twitter.com/qdxnnyq",
		"https://tracker.gg/valorant/profile/riot/Mira%23cat",
		"https://www.tracker.gg/valorant/profile/riot/Mira%23cat",
		"https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-10-08/",
		"https://www.playvalorant.com/en-us/news/announcements/something",
		"https://mail.google.com/mail/?view=cm&fs=1&to=user%40example.com&su=Valvet+backup&body=hello",
		"https://lineupsvalorant.com/?map=Breeze&agent=Jett",
		"https://lineupsvalorant.com/?setup=12345",
		"https://lineupsvalorant.com/?id=67890",
		"https://www.vlr.gg/event/1234",
		"https://blitz.gg/lol/champions/overview",
		"https://blitz.gg/lol/champions/Ahri/build/mid",
		"https://blitz.gg/lol/champions/Rumble/build",
		"https://blitz.gg/lol/champions/Rumble/aram-mayhem",
		"https://blitz.gg/lol/champions/Ahri/aram",
		"https://blitz.gg/lol/champions/Ahri/urf",
	}
	for _, raw := range ok {
		if _, valid := allowedOpenURL(raw); !valid {
			t.Errorf("rejected valid url %q", raw)
		}
	}
	bad := []string{
		"http://x.com/qdxnnyq",
		"https://x.com/other",
		"https://x.com/qdxnnyq?ref=evil",
		"https://tracker.gg/valorant/profile/riot/a/b",
		"https://tracker.gg/valorant/profile/riot/",
		"https://tracker.gg/valorant/match/123",
		"https://tracker.gg/../evil",
		"https://tracker.gg/valorant/profile/riot/%2e%2e",
		"https://playvalorant.com/en-us/news/../../evil",
		"https://playvalorant.com/en-us/other/",
		"https://playvalorant.com.evil.example/en-us/news/x",
		"https://mail.google.com/mail/?view=cm&fs=1&to=a@b.com&bcc=evil@x.com",
		"https://mail.google.com/mail/?view=cm&fs=1&to=not-an-email",
		"https://mail.google.com/mail/u/0/?view=cm&fs=1&to=a@b.com",
		"https://lineupsvalorant.com/other",
		"https://lineupsvalorant.com/?map=x&next=https://evil.example",
		"https://lineupsvalorant.com/?id=abc",
		"https://lineupsvalorant.com/?setup=1%2F..%2Fevil",
		"http://blitz.gg/lol/champions/overview",
		"https://www.blitz.gg/lol/champions/overview",
		"https://evilblitz.gg/lol/champions/overview",
		"https://blitz.gg.evil.example/lol/champions/overview",
		"https://blitz.gg/lol/champions/overview?ref=evil",
		"https://blitz.gg/lol/champions/overview?",
		"https://blitz.gg/lol/champions/overview#top",
		"https://blitz.gg/lol/champions/overview/",
		"https://blitz.gg/lol/champions/overview/extra",
		"https://blitz.gg/lol/champions",
		"https://blitz.gg/lol/champions/ahri",
		"https://blitz.gg/lol/champions/overview/../builds",
		"https://blitz.gg/lol/champions/Ahri/build/mid/extra",
		"https://blitz.gg/lol/champions/Ahri/build/mid?role=x",
		"https://blitz.gg/lol/champions/Ahri/arena",
		"https://blitz.gg/lol/champions/Ahri/build/evil",
		"https://blitz.gg/lol/champions/../Ahri",
		"https://blitz.gg/lol/champions/%6fverview",
		"https://blitz.gg:8443/lol/champions/overview",
		"https://user@blitz.gg/lol/champions/overview",
		"https://www.vlr.gg/event/abc",
		"https://www.vlr.gg/event/12/extra",
		"https://user@x.com/qdxnnyq",
		"https://x.com:8443/qdxnnyq",
		"javascript:alert(1)",
		"",
	}
	for _, raw := range bad {
		if got, valid := allowedOpenURL(raw); valid {
			t.Errorf("accepted unsafe url %q as %q", raw, got)
		}
	}
}
