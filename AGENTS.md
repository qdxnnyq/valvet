# Project notes

Valvet is a Windows-only Go + WebView2 desktop app (`local/`, module `valvet`). Frontend is embedded HTML/CSS and JS files concatenated in `local/html.go`.

## Checks

From `local/` (Go 1.25+; on this VM the toolchain can live in `~/.cache/freecode-deps/go/bin`):

```sh
go test ./...
go vet ./...
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -o /tmp/Valvet.exe .
for f in js/*.js; do node --check "$f"; done
node --test js/*.test.cjs
```

## Decisions worth keeping

- Updates verify a SHA-256 from `version.json` (`sha256` field) or the GitHub release asset `digest`; `installUpdate` refuses a missing or mismatched checksum. Release workflow rewrites `sha256` in `version.json` on tag pushes.
- Local API auth: persistent token in `<app data>/api.token`. `/api/*` requires the token header or the HttpOnly `valvet_token` cookie; mutating requests also need the `X-Valvet-Token` header and same-origin. The JS `fetch` wrapper in `00-core.js` adds the header from the `valvet-token` meta tag. `/broadcast?t=<token>` is the only way to open the overlay; it sets the cookie for its own state reads.
- `allowedOpenURL` in `open_url.go` is the only allowlist for `/api/open`; keep it to exact hosts and path shapes, and add test cases for new links.
- Riot local `https://127.0.0.1:<port>` clients use `localRiotTransport` (loopback-only dialer, intentional `InsecureSkipVerify`).
- `version.json` URL, label, version, and a 64-char lowercase `sha256` must match `update.go` constants; `update_version_test.go` enforces this. `update_merge_test.go` points `updateMetaURL`/`updateReleasesURL` at a local server to test offer merging.
- Windows build is `local/build-windows.sh [outdir]` (CI release job calls it). It validates version metadata, substitutes `__VALVET__` in `local/setup/`, checks PE subsystem 2, and prints the `Valvet.exe` SHA-256.
- Party evidence: `partyHint.src` names the first source that established a group (match, presence, local, saved, archive, lookup). `live.go` emits `partySources` counts and a sanitized `party` diagnostic event via `partyEvidenceName`.
- Caps to keep: JSON bodies use `http.MaxBytesReader` (buy/loadout 8 KB, launch 4 KB); `/api/picture` 48 MB with content sniffing; `valvet.log` rotates at 256 KiB; diagnostics captures older than 30 days are pruned; WebM stays `.webm` when ffmpeg is missing.
- `local/js/smoke.test.cjs` concatenates the ten app scripts in `html.go` order and runs them in a fake DOM; run it with `node --test js/*.test.cjs`. Staticcheck `SA*` and govulncheck are clean; the remaining staticcheck findings are unused symbols and error-string style only.
- Local API reference lives in `docs/api.md`; update it when routes change.

- HTTP routes live in `local/routes_*.go` (`registerXxxRoutes(mux, app, token)`); `main.go` only wires them. Keep `/` as the only route needing `token`.
- `live.go` `read()` calls `openPollEnv`, `lobbyPhase`, `clientOnlySnapshot` and `matchBoard`; keep phase behaviour identical.
- Frontend sources are `local/js/*.js` listed in `local/js/manifest.json`; `node js/build.mjs` regenerates embedded `local/js/app.js`. Run it after editing any JS source and commit the bundle (CI checks the diff is empty).
- `data-i18n` keys resolve through `tr(key)` in `local/js/i18n.js` (en-GB/en-US); `announce(text)` writes to `#sr-status`.
- Replay archive caps: `replayKeepAge` (90 days) and `replayMaxBytes` (4 GB) in `replays.go`.
- Staticcheck gate runs for `GOOS=windows` with `-checks='SA*,U1000'` so dead code is caught; run the same locally (`GOOS=windows GOARCH=amd64 CGO_ENABLED=0 staticcheck -checks='SA*,U1000' ./...`).
- CI installs `go-version: stable` (not the go.mod minimum) so govulncheck sees patched stdlib fixes.
