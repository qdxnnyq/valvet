# Project notes

Valvet is a Windows-only Go + WebView2 desktop app (`local/`, module `valvet`). Frontend is embedded HTML/CSS and JS files concatenated in `local/html.go`.

## Checks

From `local/` (Go 1.26 or newer, Node 24; see `.github/workflows/ci.yml` for the exact checks CI runs):

```sh
go test ./...
go vet ./...
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -o /tmp/Valvet.exe .
for f in js/*.js; do node --check "$f"; done
node --test js/*.test.cjs
```

## Decisions worth keeping

- Updates verify a SHA-256 from `version.json` (`sha256` field) or the GitHub release asset `digest`; `installUpdate` refuses a missing or mismatched checksum. Release steps: bump `appVersion`/`appLabel` in `local/update.go`, rename the CHANGELOG `## Unreleased` heading to the new label, add the `APP_NOTES` entry, rebuild `js/app.js`, commit, tag `vNNN`, push `main` then the tag. Do NOT edit `version.json` by hand: the release workflow publishes the GitHub release first and only then writes `version.json` (version, label, name, notes from the first CHANGELOG paragraph, url, sha256) on `main` through the GitHub Contents API (four attempts, `[skip ci]`), so `main`'s `version.json` never names a version that cannot be downloaded yet (older builds pair it with the newest published release and reinstalled the old build when it did). `update_version_test.go` and `build-windows.sh` enforce that state: current release with checksum, or previous release while building. Tag check reads `GITHUB_REF_NAME`; tag must equal `v<appVersion>`. Actions are pinned to checkout/setup-go/setup-node v7 and action-gh-release v3.
- Local API auth: persistent token in `<app data>/api.token`. `/api/*` requires the token header or the HttpOnly `valvet_token` cookie; mutating requests also need the `X-Valvet-Token` header and same-origin. The JS `fetch` wrapper in `00-core.js` adds the header from the `valvet-token` meta tag. `/broadcast?t=<token>` is the only way to open the overlay; it sets the cookie for its own state reads.
- `allowedOpenURL` in `open_url.go` is the only allowlist for `/api/open`; keep it to exact hosts and path shapes, and add test cases for new links.
- Riot local `https://127.0.0.1:<port>` clients use `localRiotTransport` (loopback-only dialer, intentional `InsecureSkipVerify`).
- `version.json` must be either the current release (version/label/name/url match `update.go` and a 64-char lowercase `sha256` is present) or the previous release while the next one builds; it must never be ahead of `appVersion`. `update_version_test.go` enforces this. `update_merge_test.go` points `updateMetaURL`/`updateReleasesURL` at a local server to test offer merging; the client never borrows a release asset/checksum from a different version while a release is still building.
- Windows build is `local/build-windows.sh [outdir]` (CI release job calls it). It validates version metadata, substitutes `__VALVET__` in `local/setup/`, checks PE subsystem 2, and prints the `Valvet.exe` SHA-256.
- Party evidence: `partyHint.src` names the first source that established a group (match, presence, local, saved, archive, lookup). `live.go` emits `partySources` counts and a sanitized `party` diagnostic event via `partyEvidenceName`.
- Caps to keep: JSON bodies use `http.MaxBytesReader` (buy/loadout 8 KB, launch 4 KB); `/api/picture` 48 MB with content sniffing; `valvet.log` rotates at 256 KiB; diagnostics captures older than 30 days are pruned; WebM stays `.webm` when ffmpeg is missing.
- `local/js/smoke.test.cjs` concatenates the ten app scripts in `html.go` order and runs them in a fake DOM; run it with `node --test js/*.test.cjs`. Staticcheck `SA*` and govulncheck are clean; the remaining staticcheck findings are unused symbols and error-string style only.
- Local API reference lives in `docs/api.md`; update it when routes change.
- Lineups viewer: `local/lineups.go` talks to lineupsvalorant.com's own JSON endpoints (`/get_results`, `/get_lineup`, `agent_map_const.js`) and passes pictures through `/api/lineups/img`, which only accepts the fixed `/static/...` image folders and image bytes. The app window never requests the site (the probe fails if it does). The agent-to-ability table is read from the site's constants, so agents it has no abilities for yet show every lineup on the map with a note. Frontend: `local/js/17-lineups.js`, `local/app-lineups.css`; entry points are the Lineups tab (`#lineup-open`) and the Live button (`#lineups`), both via `openLineups(map, agent)`.
- LOLVET friends/presence: `local/league_riot.go` reads the Riot Client (`/chat/v4/friends`, `/chat/v4/presences`) exactly like Valvet, so LOLVET friends work with League closed; `leagueRead` returns `riotClient`/`friendsFrom` (`riot` or `league`) and the frontend never asks for the League client on the Friends tab. League client discovery (`leagueLockfilePaths` + `league_platform_windows.go`) checks the Riot Client install manifest, uninstall registry entries, extra drives and the running LeagueClientUx command line. League Live's idle card is `.lol-wait` in `16-league.js` (same scene as Valvet's `#wait`); Settings resets the palette under `body[data-game="lol"] #pane-settings` in `app-league.css`.
- LOLVET: League mode lives in `local/js/16-league.js` (game switch, tabs, `#pane-lol-*`), `local/app-league.css` and `local/league*.go`. Mode families and their per-family rules are in `local/league_modes.go`; the frontend mirrors them in `MODE_RULES`/`queueFamily` in `16-league.js`. League friends on Live use the same band and summary wording as Valorant friends (`friendBandSummary`).

- HTTP routes live in `local/routes_*.go` (`registerXxxRoutes(mux, app, token)`); `main.go` only wires them. Keep `/` as the only route needing `token`.
- `live.go` `read()` calls `openPollEnv`, `lobbyPhase`, `clientOnlySnapshot` and `matchBoard`; keep phase behaviour identical.
- Frontend sources are `local/js/*.js` listed in `local/js/manifest.json`; `node js/build.mjs` regenerates embedded `local/js/app.js`. Run it after editing any JS source and commit the bundle (CI checks the diff is empty).
- `data-i18n` keys resolve through `tr(key)` in `local/js/i18n.js` (en-GB/en-US); `announce(text)` writes to `#sr-status`.
- Replay archive caps: `replayKeepAge` (90 days) and `replayMaxBytes` (4 GB) in `replays.go`.
- Staticcheck gate runs for `GOOS=windows` with `-checks='SA*,U1000'` so dead code is caught; run the same locally (`GOOS=windows GOARCH=amd64 CGO_ENABLED=0 staticcheck -checks='SA*,U1000' ./...`).
- CI installs `go-version: stable` (not the go.mod minimum) so govulncheck sees patched stdlib fixes.

- Replay limits are prefs `valvet-replay-cap` (1/2/4/8 GB, default 4) and `valvet-replay-keep` (30/90/180 days, default 90), read through `currentReplayLimits()`; `pruneReplaysNow()` applies them to `index.json` without rescanning VALORANT folders. `/api/replays` POST accepts `{name}` (open) or `{prune:true}`.
- `/api/storage` GET returns `items` (id, label, detail, bytes, size, count, clearable); POST `{clear:"<id>"}` goes through `clearStorageItem` and only `cache`, `art`, `diagnostics` and `pictures` are clearable. An empty body falls back to the older `clearOldStorage()`.
- API token rotation: `POST /api/token` (`routes_security.go`) calls `rotateAPIToken(dir)` (atomic write, 0600), then updates the token box (`setCurrentAPIToken`), the live `localGuard` via `activeGuard`, and re-sets the cookie; `/` embeds `liveAPIToken(token)` so a reload after rotation keeps working.
- Pinned duo is a local pref `valvet-pinned-duo` `{puuid,name,tag}`; helpers `pinnedDuo/isPinnedDuo/pinnedFirst/pinDuo` live in `js/00-core.js`. Shortcuts overlay is `#shortcuts` in `index.html`; `?` opens it unless a text field has focus or `#tour` is open, Esc closes it.
- Parser tests live in `local/parsers_test.go` with fixtures in `local/testdata/parsers/`. Fuzz targets: `FuzzParseLockfile`, `FuzzParseChatParticipants`, `FuzzParseNames`, `FuzzRegionAndVersion`, `FuzzPresenceDecoding` (`go test -run=^$ -fuzz=^FuzzParseLockfile$ -fuzztime=10s .`). Keep pure helpers (`parseLockfile`, `parseChatParticipants`, `addChatPlayers`) free of network I/O so tests stay fast.
- `parseClientVersion` scans whitespace fields instead of slicing the original line at an index from the lowercased copy (non-ASCII/invalid UTF-8 changes byte length). `parseRegion` rejects an empty region or shard.
- Native form controls follow `--accent` from the tail of `local/app-maps.css`: select arrows use a two-gradient chevron, `#hide-pages` checkboxes are custom pink checks, `.set-row` colour inputs and file buttons are styled, and `accent-color` covers other checkboxes, radios, and ranges. Do not hardcode a hex accent in those rules.
- Extras frontend lives in `local/js/extras.js` (last in the manifest) as `VALVET_EXTRA`; it wraps `paintRR` for the rank planner and exposes hooks `passesSmart/searchBlob/tagBar/reviewButton/syncSidebar/afterTab/broadcastURL` called from `02-history.js`, `05-rest.js`, `06-rest.js`. Prefs: `valvet-match-meta` (stars/tags), `valvet-hist-smart`, `valvet-nav-order`, `valvet-nav-folded`, `valvet-guard*`, `valvet-streamer`, `valvet-density`, `valvet-broadcast-layout`, `valvet-webhook-*`, `valvet-sync-folder`, `valvet-review-notes/rounds`. Settings tab `extras` is allowed in `applySetTab` (`06-rest.js`).
- Extra backend routes registered by `registerExtraRoutes` in `sync.go`: `/api/esports/calendar.ics` (`calendar.go`), `/api/webhook` (`webhook.go`), `/api/ocr` (`ocr.go`, Windows OCR in `ocr_windows.go`), `/api/backups` (`backup.go`, auto loop `startBackupLoop`), `/api/sync` (`sync.go`, PBKDF2 + AES-GCM, no extra deps). Tests in `extras_test.go`.
- Broadcast overlay reads `?layout=full|compact|score` and `?streamer=1` (built by `VALVET_EXTRA.broadcastURL()`).
