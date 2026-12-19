# Valvet local API

Valvet serves its UI from `http://127.0.0.1:<port>/` on the first free port in 47823–47830. The server only listens on loopback. Every response carries a strict Content-Security-Policy, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: no-referrer`.

## Authentication

- The token is a random per-install secret generated on first run and stored in `<app data>/api.token` (mode 0600). It is not tied to your Riot account and is never sent anywhere.
- `GET /` sets an HttpOnly, SameSite=Strict cookie named `valvet_token` and embeds the token in a `valvet-token` meta tag.
- `/api/*` requires the token either as the `X-Valvet-Token` header or as that cookie. The bundled frontend adds the header automatically on same-origin non-GET requests. Other local processes do not know the token, and a web page cannot read it back (the cookie is HttpOnly and the meta tag is only served to the app window's own loopback origin), so neither can call `/api/*`.
- State-changing requests (anything other than GET, HEAD, OPTIONS) also require the `X-Valvet-Token` header, a same-origin `Sec-Fetch-Site`, and an `Origin` that matches the server's own host and port. Cookie-only POSTs are rejected.
- Requests whose `Host` is not `127.0.0.1:<port>` or `localhost:<port>` are rejected with 403.
- `GET /api/token` returns `{"ok": true, "file": "<app data>/api.token"}`. `POST /api/token` rotates the token: it writes a new random secret to the file, updates the live request guard and the `valvet_token` cookie, and returns `{"ok": true, "rotated": true, "file": ...}`. The old token stops working immediately, so update any overlay link (`/broadcast?t=<token>`) after rotating. The UI offers the same action in Settings → Backup and feedback → Access token.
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

`/api/history`, `/api/search`, `/api/game`, `/api/social` (POST with `?q=name#tag` to look up; DELETE to remove), `/api/notify` (POST desktop notification).


`/api/storage` — GET returns the storage summary with `items`, one row per category: `history`, `settings`, `cache`, `art`, `diagnostics`, `log`, `media`, `pictures`, plus `webdata` and `videos` when present. Each item has `id`, `label`, `detail`, `bytes`, `size`, `count` and `clearable`. POST `{"clear": "<id>"}` clears a clearable category (`cache`, `art`, `diagnostics`, `pictures`) and returns the refreshed view with `cleared`; any other id answers "Nothing to delete there." POST without a `clear` field runs the bulk clear of cache, artwork cache, diagnostics and pictures and reports the result in `cleared`.

### Store, collection and content

`/api/agents`, `/api/gear`, `/api/card`, `/api/news`, `/api/patches`, `/api/patch`, `/api/premier`, `/api/acts`, `/api/esports`, `/api/esports/items`, `/api/kc`, `/api/pass`, `/api/crosshairs`, `/api/buy` (POST; JSON capped at 8 KB), `/api/discord` (POST), `/api/lights` (POST; JSON capped at 64 KB).

### League and lineups

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/lineups/search?map=&agent=&start=` | Lineups from lineupsvalorant.com for a map and agent, fetched by the server (never the app window). Items carry titles, positions, ability keys and `/api/lineups/img` picture URLs; `total` is the site's full count and `start` pages through it 24 at a time. A response with `ok:false` means the site did not answer. |
| GET | `/api/lineups/item?id=` | One lineup: title, map, position, abilities, author, counts, plain-text guide lines and step picture URLs. |
| GET | `/api/lineups/img?p=/static/...` | Passes through pictures from lineupsvalorant.com and its CDN. Only the fixed image folders are accepted (lineup images, thumbnails, setup images, agent and ability icons under `/static/`); anything else is rejected with 400, and the bytes must sniff as an image. Cached privately for a day. |

LOLVET reads the League client through the existing `/api/league/*` routes; mode families and their rules live in `local/league_modes.go`.

### Updates and system

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/update?fresh=1` | Returns the update offer, including `sha256` when published. |
| POST | `/api/update` | Downloads the offer, verifies its SHA-256, then replaces the binary and restarts. Refuses updates without a checksum. |
| POST | `/api/open?url=...` | Opens an allowlisted https URL in the system browser (see `local/open_url.go`). |
| POST | `/api/folder?which=rounds\|videos` | Reveals the app data folder or the recording folder. |
| GET, POST | `/api/token` | Reads the token file path; POST rotates the token (see Authentication). |
| POST | `/api/launch` | Set launch-at-startup mode (`{"mode": ...}`). |
| POST | `/api/room` | Post to the ntfy-backed room card. |
| POST | `/api/rate` | Publish a player rating. |
| POST | `/api/picture` | Save a data-URL picture or video. Request capped at 48 MB; decoded bytes must sniff as PNG/JPEG/GIF/WebP (or MP4/WebM for video). WebM is transcoded to MP4 only when ffmpeg is available; otherwise it stays `.webm`. |
| GET, POST, DELETE | `/api/media?kind=...` | Read, upload (2 MB, 6 MB for `background`) or delete custom media. |
| POST | `/api/feedback` | Send feedback. |
| GET | `/api/log` | Tail of `valvet.log` (rotates at 256 KiB, keeps one previous file). |
| GET | `/api/report` | Full crash report as JSON `{text}`: system details, previous run without an exit line (if any), exit context, tail of `valvet.log` and `valvet.log.1`, tail of `stderr.log` (stderr/stdout of Valvet: Go crashes, uncaught panics, native unhandled exceptions), recent Windows Application event log crash entries for Valvet / WebView2 and System log sleep / resume / power events (Windows only). |
| POST | `/api/report` | Writes the crash report to `%LOCALAPPDATA%\Valvet\reports\valvet-report-YYYYMMDD-HHMMSS.txt`, logs `crash report saved: <path>`, returns `{ok, path}` (or `{ok:false, error}`). |
| POST | `/api/client-log` | Page error from the UI: `{kind, message, source, line, col, stack}`; logged as `client error: … @ source:line:col · at <top frame>`, capped at 40 lines per run. |

### Static assets

`/`, `/app.css`, `/app-live.css`, `/app-history.css`, `/app-maps.css`, `/app-league.css`, `/app-lineups.css`, `/app.js`, `/pack/*`, `/sounds/*`, `/brand/*`, `/api/art`, `/wait.gif`, `/yippee.gif`, `/cry.gif`, `/broadcast`.

### Developer diagnostics

`/api/devtools` (GET status; POST `unlock`, `lock`, `start`, `stop`), `/api/devtools/download` (requires developer unlock). Capture files older than 30 days are pruned when a new capture starts.
