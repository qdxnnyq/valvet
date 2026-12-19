## What changed

<!-- One or two sentences. Link the issue if there is one. -->

## How it was checked

<!-- Commands you ran, probes that cover it, or what you clicked in the app. -->

## Checklist

- [ ] One change per pull request; unrelated edits are left out
- [ ] `cd local && go test ./...` and `node --test js/*.test.cjs` pass
- [ ] Frontend edits are in `local/js/*.js` sources, with `node js/build.mjs` run and `js/app.js` rebuilt
- [ ] Browser probes in `local/js/ui/` pass for the area touched, or there is a new one
- [ ] No Riot password, session, `api.token`, or personal player data in the diff or screenshots
- [ ] `CHANGELOG.md` and the privacy or third-party pages updated if behaviour or network traffic changed
