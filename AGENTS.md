# Project notes

Valvet is a Windows-only Go + WebView2 desktop app (`local/`, module `redwire`). Frontend is embedded HTML/CSS and JS files concatenated in `local/html.go`.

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
- `version.json` URL, label, and version must match `update.go` constants; `update_version_test.go` enforces this.
