# Valvet Find — moderating the board

Valvet Find is a static, no-login board (`index.html`, `find.css`, `find.js`).
Cards are JSON messages on a public ntfy topic, read by every visitor straight
from the ntfy servers. There is no server of our own; everything below works
with tools you already have.

The Valvet promo strip at the top and the header scroll with the page (nothing
is pinned over the board), and a poll or Refresh patches only the cards that
changed: cards keep their DOM node, an open report panel stays open, and focus
and scroll position are left alone.

## Topics

| What | Topic | Where |
| --- | --- | --- |
| Cards, delete requests (`t: "del"`) | `valvet-find-lfg-7k3m9q2x` | every server in `SERVER_BASES` in `find.js` |
| Reports (`t: "report"`) | `valvet-find-reports-7k3m9q2x` | every server in `SERVER_BASES` in `find.js` |

The servers are `ntfy.adminforge.de`, `ntfy.mzte.de`, `ntfy.hostux.net` and
`ntfy.envs.net`. A browser posts to all of them and reads all of them, so
subscribe to the **reports topic on any one or two** of them and you will see
most reports (subscribing to all four sees everything).

```sh
# live report feed (JSON lines). Ctrl+C to stop.
ntfy subscribe https://ntfy.adminforge.de/valvet-find-reports-7k3m9q2x

# everything currently cached on a server (reports from the last 12 h)
curl -s "https://ntfy.adminforge.de/valvet-find-reports-7k3m9q2x/json?poll=1&since=all"
```

Reports are public to anyone who knows the topic name — the report only
carries what is already on the public card (uid, Riot ID, game, mode, region,
note, party code if any) plus the reason and a timestamp. Reporters are not
identified.

A report looks like:

```json
{"v":1,"t":"report","uid":"ab12cd34ef56gh78","cardId":"ab12cd34ef56gh78","riotId":"Name#EUW","game":"valorant","mode":"Competitive","size":2,"region":"EUW","age":20,"note":"…","party":"","discord":"","reason":"scam","at":1798260000000}
```

`reason` is one of `spam`, `scam`, `offensive`, `underage`, `other`.
Reports go to their own topic, so they never show up on the board. A card
stays visible until it expires, is deleted by its owner, or is banned.

## Banning someone

Bans live in [`banned.json`](banned.json) next to `index.html` — the site
fetches it (`banned.json`, `cache: "no-store"`) on every board load. It is an
array of objects:

```json
[
  { "uid": "ab12cd34ef56gh78", "riotId": "Name#EUW", "reason": "scam", "at": "2026-12-26" }
]
```

- `uid` — the card's uid, taken from a report. Hides that exact card on every
  copy/server. May be `""` if you only want to ban by Riot ID.
- `riotId` — full Riot ID, matched **case-insensitively** (spacing is
  collapsed too). Hides every card on the board with that Riot ID, including
  ones posted earlier or from other devices. May be `""` for a uid-only ban.
- `reason` and `at` — for your own records only; the site ignores them.

To ban: edit `banned.json`, add the entry, commit and push to `main`. GitHub
Pages redeploys in a minute or two. Visitors pick the list up on their next
board load or Refresh (manual refresh or the 25 s poll).

**Re-posting block.** Every browser caches the Riot IDs from the last
`banned.json` it fetched (localStorage `valvet-find-banned-riots`). If someone
whose Riot ID is on the list tries to post from that browser, the form refuses
with "This Riot ID can't post cards here — it was removed by a moderator."
A determined person can clear site data or use another browser — the board
has no accounts, so the public `banned.json` list is the authoritative block
(their new card is hidden for everyone as soon as it appears) and the local
block is a convenience on top. If you remove an entry from `banned.json`, the
block lifts after each browser's next successful fetch.

Note: an empty `banned.json`, a 404, or being offline is treated as "no list
yet"; the previously cached Riot IDs stay blocked.

## Card lifetime and expiry

Cards carry `hours` (1, 3, 6 or 12 — the poster picks) and `exp`, an epoch-ms
expiry timestamp (`postedAt + hours`). Every client hides a card once
`exp` has passed, and ntfy itself drops messages after 12 hours. Cards from
before this change have neither field and keep the old 12-hour lifetime.

## Deleting your own card

The browser that posted a card remembers its uid (`valvet-find-mine-uids`)
and message ids (`valvet-find-mine`). On that browser the card shows a
"Your card" strip with **Remove card**. Removing asks for confirmation, then
posts a small tombstone to the board topic on every server:

```json
{ "t": "del", "uid": "ab12cd34ef56gh78", "at": 1798260000000 }
```

Every client sees the tombstone on its next poll and hides the card with that
uid; tombstones themselves are never rendered as cards. The removing browser
hides the card immediately and keeps the uid in `valvet-find-deleted` so it
stays gone even if the request could not reach a server. Undelivered
tombstones are queued in `valvet-find-del-pending` and retried on the next
board load. The uid is remembered in `valvet-find-deleted` permanently on
that device, so the same card never comes back. Deleting a card does not lift
the 30-minute per-Riot-ID posting cooldown.

## Cooldowns

- Any two cards from the same browser: 20 seconds (`valvet-find-last-post`).
- The same Riot ID (case-insensitive) from the same browser: one new card
  every 30 minutes (`valvet-find-last-by-name`). A party-code-only card is
  keyed by `code:<PARTYCODE>` instead. This is per browser, like the rest of
  the owner features — there are no accounts to enforce it across devices.

## Other localStorage keys

| Key | What |
| --- | --- |
| `valvet-find-mine` | ntfy message ids of cards this browser posted |
| `valvet-find-mine-uids` | uids of cards this browser posted (primary owner key) |
| `valvet-find-hidden` | message ids hidden on this device with the × button |
| `valvet-find-deleted` | uids removed by this device or by a tombstone |
| `valvet-find-del-pending` | tombstones still waiting to be delivered |
| `valvet-find-reported` | cards (uid) this browser already reported |
| `valvet-find-last-post` / `valvet-find-last-by-name` | cooldown timestamps |
| `valvet-find-banned-riots` | Riot IDs from the last fetched `banned.json` |
| `valvet-find-duration` | last picked lifetime in hours |
| `valvet-find-game`, `valvet-find-me` | last game and your own form answers |
