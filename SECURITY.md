# Security policy

## Supported versions

Only the latest release of Valvet gets fixes. Valvet updates itself from GitHub Releases, so the newest version is always the one to check against.

## Reporting a problem

Please report security issues privately, not in a public issue.

- **Best:** open the repository's **Security** tab and choose **Report a vulnerability**. This starts a private conversation that only you and the maintainer can see.
- **Otherwise:** send a direct message to [@qdxnnyq](https://x.com/qdxnnyq) on X and ask for a private channel before sharing details.

Helpful things to include: the Valvet version (Settings → About), your Windows version, what an attacker could do, and the steps to reproduce it.

Please do not include your Riot password, your Riot session, or the contents of `api.token` in a report or a screenshot. Valvet never needs them, and neither does the maintainer.

## What is in scope

- The Valvet app and installer for Windows (`Valvet.exe`, `ValvetSetup.exe`).
- Valvet's local API on `127.0.0.1:47823`, including its token and origin checks.
- The update check and update install path.
- The website and press kit under `docs/`.
- Ways to make Valvet read, change, or send files outside what it is meant to touch.

## What is out of scope

- Riot Games services, the Riot Client, and Valorant itself. Report those to Riot.
- The "not code-signed" warning Windows shows on first run. That is expected; see the install notes in the README.
- Game artwork and other assets owned by Riot Games.
- Reports that need physical access to an unlocked PC or an already-compromised machine.

## What to expect

You will get an acknowledgement, an honest assessment of whether the issue is in scope, and a note when a fix ships. Credit in the release notes is offered on request. There is no bug bounty.
