# Valvet local API

Valvet serves its UI from `http://127.0.0.1:<port>/` on the first free port in 47823–47830. The server only listens on loopback. Every response carries a strict Content-Security-Policy, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: no-referrer`.

## Authentication

- `GET /` sets an HttpOnly, SameSite=Strict cookie named `valvet_token` and embeds the token in a `valvet-token` meta tag.
- `/api/*` requires the token either as the `X-Valvet-Token` header or as that cookie. The bundled frontend adds the header automatically on same-origin non-GET requests.
- State-changing requests (anything other than GET, HEAD, OPTIONS) also require the `X-Valvet-Token` header, a same-origin `Sec-Fetch-Site`, and an `Origin` that matches the server's own host and port. Cookie-only POSTs are rejected.
- Requests whose `Host` is not `127.0.0.1:<port>` or `localhost:<port>` are rejected with 403.
- The token is persistent per install, stored in `<app data>/api.token` (mode 0600).
- `/broadcast?t=<token>` is the only way to open the OBS overlay; it checks the query token, sets the cookie and serves the overlay page.

## Routes

Most routes return JSON with `Cache-Control: no-store`. Failures use `{"ok": false, "error": "..."}` when the handler supports it.

### State and live

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/state?poll=balanced\|responsive\|low-impact&live=1&asleep=1&store=0&book=0` | Snapshot: phase, map, score, players (with `party`, `partyN`, `source`), recent matches, presence, store, diagnostics. Includes `partySources` counts in live phases. |
| GET | `/api/rr` | RR / rank summary. |
| GET | `/api/rank?id=<puuid>` | Single rank lookup. |
| GET | `/api/player?...` | Player detail. |
| GET | `/api/replay?...` | Replay metadata. |
| GET, POST | `/api/loadout` | GET returns current loadout, or `?weapon=<id>` wardrobe, or `?weapon=flair` flair options. POST equips; JSON body capped at 8 KB. |
| GET | `/api/owned` | Owned items. |
| POST | `/api/pause` | Toggle lookup pause (`{"on": bool}`). |
| GET, POST | `/api/prefs` | Read/write preferences. |
| GET | `/api/presence` | (POST also accepted) Presence snapshot. |

### History and records

`/api/history`, `/api/search`, `/api/storage` (POST to rescan), `/api/replays` (POST with `{"name": ...}` to open a replay), `/api/game`, `/api/social` (POST with `?q=name#tag` to look up; DELETE to remove), `/api/notify` (POST desktop notification).

### Store, collection and content

`/api/agents`, `/api/gear`, `/api/card`, `/api/news`, `/api/patches`, `/api/patch`, `/api/premier`, `/api/acts`, `/api/esports`, `/api/esports/items`, `/api/kc`, `/api/pass`, `/api/crosshairs`, `/api/buy` (POST; JSON capped at 8 KB), `/api/discord` (POST), `/api/lights` (POST; JSON capped at 64 KB).

### Updates and system

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/update?fresh=1` | Returns the update offer, including `sha256` when published. |
| POST | `/api/update` | Downloads the offer, verifies its SHA-256, then replaces the binary and restarts. Refuses updates without a checksum. |
| POST | `/api/open?url=...` | Opens an allowlisted https URL in the system browser (see `local/open_url.go`). |
| POST | `/api/folder?which=rounds\|videos` | Reveals the app data or video folder. |
| POST | `/api/launch` | Set launch-at-startup mode (`{"mode": ...}`). |
| POST | `/api/room` | Post to the ntfy-backed room card. |
| POST | `/api/rate` | Publish a player rating. |
| POST | `/api/picture` | Save a data-URL picture or video. Request capped at 48 MB; decoded bytes must sniff as PNG/JPEG/GIF/WebP (or MP4/WebM for video). WebM is transcoded to MP4 only when ffmpeg is available; otherwise it stays `.webm`. |
| GET, POST, DELETE | `/api/media?kind=...` | Read, upload (2 MB, 6 MB for `background`) or delete custom media. |
| POST | `/api/feedback` | Send feedback. |
| GET | `/api/log` | Tail of `valvet.log` (rotates at 256 KiB, keeps one previous file). |

### Static assets

`/`, `/app.css`, `/app-live.css`, `/app-history.css`, `/app-maps.css`, `/app.js`, `/pack/*`, `/sounds/*`, `/brand/*`, `/api/art`, `/wait.gif`, `/yippee.gif`, `/cry.gif`, `/broadcast`.

### Developer diagnostics

`/api/devtools` (GET status; POST `unlock`, `lock`, `start`, `stop`), `/api/devtools/download` (requires developer unlock). Capture files older than 30 days are pruned when a new capture starts.
