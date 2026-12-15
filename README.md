# Valvet

Valvet is a local Windows 10/11 companion for the Valorant session already running on that PC. It does not run on macOS or Linux. It reads the Riot Client lockfile, then uses the local port and token the client already created. It does not ask for a Riot password, it does not inject into the Valorant process, and it is not made by Riot Games.

The file is not bound to an account. Valvet can only see the account signed into the Riot Client on that machine.

![Live board. Each row is the agent, the name, the rank, the peak, and the party.](docs/shots/live.png)

## Install

1. Download [ValvetSetup.exe](https://github.com/qdxnnyq/valvet/releases/latest/download/ValvetSetup.exe).
2. Run it. The installer copies `Valvet.exe` into the folder you pick. The suggested folder is `%LOCALAPPDATA%\Valvet`. It adds Start menu and Desktop shortcuts named Valvet, then opens the app.
3. Keep the Riot Client open on the same PC.

Windows SmartScreen can warn the first time. The build is unsigned. The file to trust is the installer attached to the GitHub release.

Settings, the saved match archive, and custom audio live on this PC. A new install uses `%LOCALAPPDATA%\Valvet`. A PC that already has games keeps that folder. They are not compiled into the exe. A new install with no saved volume starts at 15%.

## Updates

The installer is for the first setup. It asks which folder to use. After that, Valvet reads `version.json` in this repository. A newer build is a pink bar inside the app. That action downloads the app from the matching release, checks its SHA-256 against the published checksum, replaces the installed binary only if they match, and restarts. It does not download the installer again. If the checksum is missing or does not match, the update is refused and the app tells you to download it from GitHub instead.

Valvet's local server only listens on `127.0.0.1`. The app window authenticates with a per-install token stored in `%LOCALAPPDATA%\Valvet\api.token`; state-changing requests also need a matching token header and same-origin check. The broadcast overlay URL includes that token, so copy the address from the overlay window when adding it to OBS. The token can be rotated in Settings → Backup and feedback → Access token; the old token stops working immediately and the broadcast overlay link must be updated to the new one. The token can be rotated in Settings → Backup and feedback → Access token; the old token stops working immediately, and the broadcast overlay link must be updated to the new one.

## How a read works

Startup finds the Riot Client lockfile and keeps a short-lived session from it. Live state is polled from that session: phase, map, mode, server, score, and the current roster.

Settings shows the last synchronous poll duration, request count, and slowest endpoint category. It does not expose request URLs, player IDs, or credentials. Background rank lookups are timed separately.

Competitive rank is a separate MMR request per player. A known rank is cached for several hours. An unknown rank is retried sooner. If the current act has no competitive tier and Riot still returns a peak tier, the row shows that peak with a Not active mark. Peak is not current RR.

Match history uses the same session and the same rank fields as the live board. A name that arrives late stays on the row it was already drawn into, so identities do not swap while the request is in flight.

## Live

During agent select and in game, each row is the agent, the name, the current rank, the peak, and the party. Rank and party are the same bubbles as match history. They pop in when they load. A party is a 2px edge and the letter bubble, not a glow across the row. Live party labels combine grouping evidence: party data in the active match's player rows, nested party data from Riot presence, local party lookups through the Riot Client, and saved same-match evidence from earlier reads or the local archive. Presence and archive evidence only count when they match a player in the current match. Groups with no usable evidence stay marked with ?; Valvet cannot guarantee every party will be identified. The side header is the average competitive tier on that side.

On a ranked agent select, an enemy row also shows the last five shared competitive games, the agent they play most, and whether you have beaten them. Other modes stay the same row.

The phase line shows server, party average, enemy average, and this PC's record on the current map. While you sit in queue, the wait line shows the usual wait for that mode. A custom or Premier lobby shows your map win rates.

## Match history

![Match history with ranks, peak ranks, MVP, and side averages](docs/shots/history.png)

Queues are filterable. Inside a finished match, each side is sorted by KDA, highest first. Highlighting a name highlights the same player in the stat table. MVP is the best KDA on the winning side. SVP is the best KDA on the losing side. Opening a player shows that MVP mark on their older games as well.

History ranks are the same MMR result as the live board, including the Peak label, the Not active mark, and the side average. A finished match shows each round: whether you won it, how it ended, and which side you were on. A finished match can be copied as an image.

The expanded scoreboard keeps HBL and ACS readable; narrow windows can scroll the table horizontally instead of cutting off the stats.

## Profile

![Profile card and saved-game stats](docs/shots/profile.png)

The player card, title, level, and agent mastery come from the local account. Under that, Valvet keeps every decided game from the current act. History, duos, clutches, heat, and records use that same act. When the next act starts, the previous one drops off.

Friend win rate counts only Riot friends, and only after two decided games together. Random teammates are excluded. A rival is an enemy faced at least twice. Each weapon shows finishing kills and headshot percent. Each map shows its win rate. A daily chart tracks HS, ACS, and kills. A new day starts at 6:00 am local time on that PC. History, queues, clutches, spots, and records all use the current act.

## Watch

Trace is not match history. The page is Watch.

- **Watch list.** Any `Name#Tag`, friend or not. If they are in your lobby or your match, the row is marked and the watch-list notification can play. If they finish a match you were not in, Valvet reports that new match id once.
- **Unfriends.** Riot friends present on one read and missing on the next.
- **Name changes.** The previous Riot ID and the new one.
- **Wallet.** Timestamped deltas for VP, Kingdom Credits, and Radianite when the store balance changes.

The wishlist is a pin list across weapon skins and the Kingdom Credits catalog. Open a picture to see it larger. If a pinned item is in the daily store or the night market, it is sorted to the top of Store.

## Locker

Store covers daily offers, Kingdom Credits, and the night market. The featured bundle, esports capsules, equipped collection, agent kits, battle pass, missions, patch notes, and news are separate pages. Esports shows active and upcoming events in a row, moved with Previous and Next. A card opens the event page. Capsules open to the items inside. If Riot ships a free pass, it shows on the Pass page next to the current one, with how long is left in the act. Crosshairs are paste and export only. Valvet does not read a crosshair off the PC.

The Book pages are records, maps, spots, clutches, queues, session time, last seen, and Premier. Queues count Riot friends only. Seen ignores Riot Mobile and shows when Valvet last observed a friend online from fresh presence data; cached or failed reads do not refresh that time. Maps and spots use the minimap. Bigger fits that map in the window. The session clock and the 30-day chart are the length of the games, not only the time the window was open.

Records also includes personal agent/map splits, a local patch journal with 14-day comparisons, weekly practice check-ins, and CSV/JSON exports. Match exports omit Riot IDs, player IDs, and other players' names. You can import aggregate team/scrim round counts from the provided CSV template; extra identity columns are ignored and the data stays on this PC. A screenshot entry uses a locally displayed image as a manual transcription reference. Valvet does not run OCR, save the image, add the entry to official Riot history, or include it in Session totals.

The Game page reads the graphics and sensitivity Valorant is using on this PC. Sensitivity is the slider from RiotUserSettings, not the Unreal default. Copy puts that list on the clipboard.

A background image can recolor the app from the picture. Live-only mode loads Live and Settings and skips the rest.

## Session and shortcuts

Session shows the playtime calendar, the selected day, a Recap card that copies that day's matches as JSON or CSV, and a Weekly digest comparing this week with last week: games, win rate, K/D, top agent, and most-played map.

Friends cards have a Pin duo button. The pinned player sorts first in the lobby and friend lists, is summarized at the top of History, and can be filtered to only their games.

Press `?` outside a text box for the keyboard shortcuts overlay. It lists the sidebar arrow keys and Home/End, `/` to focus player search, and Esc to close panels.

## Share

The public Find Duo board is not in the app. Settings still creates a private id. That id is a second channel between two installs: queue, map, score, shared wishes, and watch-list pings.

## Sounds

Alerts, a friend appearing in your match who is not already in your party, a watched player appearing in your lobby or match, a watched player finishing their own match, wishlist, win, and loss are separate controls. The night market has its own sound. Win and loss play only after the match result is written, not when a round ends. The result card has one thin line across the top. Changing tabs does not play a sound.

Quiet hours mute alerts, including post-match win or loss sounds. Any of those sounds can be replaced with a local file. Preview plays the selected file immediately.

## Install notes

The installer adds Valvet to Windows apps, the Start menu, and the Desktop, then opens Valvet and closes. Uninstall from Apps closes Valvet if it is still open, removes the program and the shortcuts, and asks before deleting saved games and settings.

Agents, patches, the battle pass, and the esports list open from a copy saved on this PC, then refresh when the source changes.

Bug reports and feedback go from Settings. [Twitter](https://x.com/qdxnnyq).

## Developer diagnostics

Click the Valvet logo 10 times within 5 seconds to reveal Developer settings. Start the optional diagnostic writer there; it stops after 20 minutes or at an 8 MiB safety limit. The JSONL file is saved under `%LOCALAPPDATA%\Valvet\diagnostics` and can be downloaded from the same panel.

The capture records local API and allowlisted upstream endpoint categories, elapsed time, HTTP status, sanitized network error classes, UI tab timings, and JavaScript error types. Endpoint labels can identify categories such as party-roster or match data, but never include request paths or IDs. It does not record request URLs or query strings, headers or tokens, response bodies, player names or IDs, or match content. Review the file before sharing it. Locking Developer settings stops an active capture.

Parser fixtures, table tests, and fuzz targets live in `local/parsers_test.go` and `local/testdata/parsers/`. Run a fuzz target from `local/` with `go test -run=^$ -fuzz=FuzzParseLockfile -fuzztime=10s .`.

