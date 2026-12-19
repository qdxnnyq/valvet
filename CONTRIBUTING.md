# Contributing to Valvet

Thanks for taking a look. Valvet is a small project maintained by one person, so the most useful contributions are clear bug reports and focused pull requests.

## Bugs and ideas

- Open an issue with the matching template. For bugs, include the Valvet version (Settings → About), your Windows version, and what you did right before it went wrong.
- Screenshots help. Remove or blur player names if you would rather not share them.
- Never paste your Riot password, your Riot session, or `api.token`.
- For anything security related, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
- Ideas are welcome as issues. Not every idea fits the app's scope (a companion that shows information and never touches the game), and that is the first thing a new feature is checked against.

## Getting set up

You need Go 1.26 or newer and Node 24. Building the Windows app also needs `local/build-windows.sh`, which the release workflow runs on `windows-latest`.

```sh
cd local
go build -o valvet .          # Linux/macOS dev server for the UI and local API
go test ./...
go vet ./...
for f in js/*.js; do node --check "$f"; done
node --test js/*.test.cjs
```

The server listens on `127.0.0.1:47823`. Browser tests use Playwright:

```sh
cd local
npm install --no-save --no-package-lock playwright@1.56.1
npx playwright install chromium
node js/ui/run-all.cjs        # every probe in js/ui/
node js/ui/run-all.cjs ideas  # one probe, matched by name
```

CI runs the same checks: `go vet`, `go test`, `go test -race`, staticcheck, govulncheck, the JavaScript build check and tests, a Windows cross-build, and the browser probes.

## How the code is laid out

- `local/*.go` is the Go backend: Riot Client session handling, the local API, stored matches, updates, and the window.
- `local/js/*.js` are the frontend sources. They are joined into `local/js/app.js` by `node js/build.mjs`. Edit the sources, run the build, and commit both. Never edit `app.js` by hand.
- `local/js/ui/*.probe.cjs` are the browser checks, one file per area.
- `artifacts/i18n/` and `artifacts/i18n-build.py` hold the translation patterns for text that is translated at runtime.
- `docs/` is the website, press kit, and legal pages served by GitHub Pages from the `main` branch.
- `AGENTS.md` has short notes on conventions that are easy to break.

## Pull requests

- Keep one pull request to one change. Small and focused is easier to review and to say yes to.
- Say what changed and how you checked it. The PR template has a short checklist.
- Match the surrounding code: plain Go and plain JavaScript with no new dependencies unless there is a real need.
- Topics that change behaviour, files, or network traffic should update `CHANGELOG.md` and the privacy or third-party pages if what they say stops being true.
- Version bumps, releases, and `version.json` are handled by the maintainer with the release workflow. Pull requests do not need to touch them.

## Licence

By contributing, you agree that your contribution is released under the MIT License, the same as the rest of Valvet.
