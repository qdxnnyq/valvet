# Valvet

Valvet is a free companion app for Valorant on Windows 10 and 11. It sits on your PC next to the game and shows who you are playing with and against, how your matches went, your stats, and what is in your store and battle pass. It is one clean window, no browser needed.

Valvet is not made by Riot Games. It does not ask for your Riot password and does not touch or modify the game. It simply reads what the Riot Client on your PC already knows, so it only works for the account signed in there.

![Valvet's Live page during a match](docs/shots/live.png)

## Install

1. Download **[ValvetSetup.exe](https://github.com/qdxnnyq/valvet/releases/latest/download/ValvetSetup.exe)**.
2. Run it and pick a folder if you want a different one. It installs Valvet, puts shortcuts on your Desktop and Start menu, and opens the app.
3. Keep the Riot Client open and signed in on the same PC.

Windows may show a SmartScreen warning the first time because the app is not signed with a paid certificate. Choose "More info" and "Run anyway" to continue.

To remove Valvet, uninstall it from Windows Settings → Apps. It closes Valvet if it is open, removes the app and its shortcuts, and asks whether you want to keep your saved matches and settings.

## Updating

You do not need to download the installer again. When a new version is ready, a pink update bar appears inside Valvet. Click it and the app updates itself and restarts. Your settings and saved matches are kept.

## What you can do with Valvet

On first launch, a short card explains the three steps to get going and offers a preview with made-up players, so you can look around before your first real match.

### Live — during agent select and matches

See both teams at a glance: agent, name, rank, rank progress (RR), peak rank, and who is queuing together in a party. During a match you also get KDA, headshot percentage, and damage, plus the average rank on each side. Party and friend cards show each player's agent picture while they are in a lobby or a match.

During agent select in **Competitive** and **Unrated**, a card above the board checks your team's composition: the roles you already have, any role still missing, and which of your own agents fills it. In ranked it also shows your saved record on that map, agent by agent. Other modes and in-game play leave the card hidden.

The strip at the top of Live is your day at a glance: today's wins and losses, headshot share, K/D, RR gained today, your rank, the games you played today, and a line for this week. In ranked agent select, Valvet also points out enemies you have faced before, the agent they play most, and whether you have beaten them.

When a match ends, a last-game card appears on Live with the map artwork, the score, your agent, KDA, headshot share, ADR, and ACS, plus badges such as MVP, SVP, aces, clutches, and a clean sweep. **Details** opens the round strip, and **Copy card** or **Save image** turns it into a picture you can share.

If you have turned on VCT reminders on the Esports page, a small note appears here when a VCT event is live or about to begin. This is off by default.

### History — every finished match

Valvet saves your finished matches on your PC so you can look back at them. Filter by mode, map, agent, party, or use the **Smart filter** to jump straight to wins, losses, close games, stomps, starred matches, tagged matches, or games with a friend. You can also search and give matches a star or your own tags. The toolbar can export every saved match as a CSV or JSON file, and **Recap image** saves a picture of today's games with your record, K/D/A, headshot share, RR and top agent.

Open a match to see the full scoreboard sorted by KDA, with MVP and SVP marked, each round's result, and a review sheet where you can write notes and export a summary. You can also copy a finished match as an image to share.

![Match history with filters, ranks, and past games](docs/shots/history.png)

![Coach insights drawn from saved games](docs/shots/coach.png)

### Profile — your record this act

Your player card, level, and agent mastery come from your account. Below that is your record for the current act: your rank climb, best agents and maps, and how your rounds tend to go, alongside a daily form chart, how you do when queuing with Riot friends, and your rivals (enemies you have faced more than once). You can also copy your act poster as an image.

History, Profile, Session, Clutches, and Records all follow the same act. When a new act begins, they start fresh.

![Profile with player card, stats, and top agents](docs/shots/profile.png)

### Friends, Session, and Seen

- **Friends** lists your Riot friends and shows who is online, what they are playing, and who is in your lobby. Pin a friend as your duo and they show up first in your lobby and at the top of History.
- **Session** shows how long you have played, a playtime calendar, a recap of any day you pick, and a weekly digest comparing this week with last week.
- **Seen** shows when each friend was last online. It only updates when Valvet actually sees them come online, so the times are reliable.

![Friends page](docs/shots/friends.png)

![Seen page](docs/shots/seen.png)

### Store, Battle Pass, Collection, and Esports

- **Store** shows today's offers, the night market when it is open, and Kingdom Credits items. **Wish** pins a skin to the top of the store, and **Hide owned** tucks away what you already have. The featured bundle sits right on this page under today's offers: click the poster to open the items inside, and click again to close it. The second tab, **Store history**, remembers each day's offers and night market on this PC while Valvet is open, counts how often each wishlisted skin has shown up, and spots night-market skins that came back.
- **Pass** shows the current battle pass with a countdown to the end of the act and the rewards you have unlocked.
- **Collection** is everything you own: weapons, skins, sprays, buddies, cards, and more.
- **Agents** shows every agent and lets you study their abilities.
- **Esports** shows live and upcoming VCT events with when each one starts or ends. Tick **Show VCT reminders** to get a note on Live when an event is live or about to begin. It is off unless you tick it.
- **Game** shows the sensitivity and video settings Valvet can find for Valorant on your PC, so you can copy them to a friend or keep them handy.
- **Crosshairs** is a place to save your crosshair codes, name them, and share the list.

![Battle pass with time left in the act and reward tiles](docs/shots/pass.png)

### Records, Maps, and more

The pages under Results and Maps help you spot patterns in your own play:

- **Records** — agent records built from the games saved on this PC, with sorting.
- **Highlights** — your best moments: most kills, best K/D, sharpest aim, aces, clutches, and streaks. Pick one to open it in Match review.
- **Clutches** — rounds you won or lost as the last player standing, with 1v1, 1v2, and 1v3 kept separate.
- **Queues** — which Riot friends you have queued with and how you did together.
- **Coach** — weekly goals, a small journal kept on this PC, and tips built from your saved games. A digest card opens the page with your last seven days: record, RR change, K/D, headshot share, best agent, best map and best game.
- **Rivals** — players you keep meeting in saved games, your record with or against them, and their usual agent. The **Scouting sheet** tab lists every opponent you have met in saved games, newest first, with your record, win percentage, games as a teammate and their usual agent.
- **Maps** — the minimap for each map with your saved notes. **Bigger** opens the full map.
- **Lineups** — lineupsvalorant.com lineups for any map and agent, opened inside Valvet with a map and agent picker, a Show more button, and a step-by-step view with pictures and guide text. Valvet's own server fetches the data and pictures, so the app window never loads the site directly. **Open on site** opens the same search in your browser when you want the full site.

### LOLVET — League of Legends

Flip the switch under the logo and Valvet becomes **LOLVET**, a companion for League of Legends. Everything comes from the League client on this PC, and your League history is saved on this PC like Valorant history.

- **League live and Champion select** — the current queue, your pick, a pick helper built from your saved games, and a Recommended items card for the champion you picked.
- **Friends and Watch** — who is in game, in lobby or offline with their rank, a log of LP changes, name changes and unfriended friends.
- **History and Queues** — saved League games with a queue filter and scoreboard. Each mode family gets the layout it should: Summoner's Rift keeps dragons, Baron, Herald, turrets, inhibitors, CS and vision; ARAM and Brawl drop the objectives and vision; Arena has no turrets, objectives, CS or vision; Nexus Blitz and Tutorial drop the objectives; Swarm is PvE; Teamfight Tactics has no scoreboard stats. Rotating Rift modes are marked as rotating.
- **Champions, Records, Highlights, Clutches, Coach, Rivals** — your champion pool with mastery, recommended items built from your own finished games (item descriptions, win rate and core build cost included), personal bests, big moments, carried games, what your games say, and the players you keep meeting.
- **Profile** — ranked standing, an LP log, previous season peak and your highest masteries.
- **News, Esports, Store, Collection, Clash** — Riot's League stories as outbound links, and what the client reports for your wallet, ownership, rune pages and Clash.

The switch flips back to Valvet at any time; Settings is shared between both modes.
- **Spots** — where your kills and deaths happened on the minimap.
- **Premier** — your Premier team when the client has one, or a roster you type in yourself.
- **News** and **Patches** — official Valorant news and patch notes in the app. **My agents** filters patch notes to the agents you play, and **What changed for you** at the top of Patches pulls out the lines in the latest patch that mention those agents.

### Watch

**Watch** has two pages.

- **Watch list** — add any Riot ID (friend or not). Valvet marks them when they are in your lobby or match, and Watch blinks with the map and time when they finish a game you were not in. Friends who removed you (**Unfriended you**) and Riot ID changes (**Name changes**) are listed on this same page.
- **Activity** — every change to your VP, Kingdom Credits, and Radianite balance, plus your store wishlist.

## Settings

- **Look** — start from a preset or upload a picture and Valvet takes the colours from it. Corner shape, motion (Full, Calm, or Still), liquid glass, text size, language, and higher contrast are on this first card. The rest of the tab covers shaders, mouse light, a background picture, keyboard and room lights, and the broadcast overlay. Valvet speaks English (US and UK), Spanish, French, German, Portuguese (Brazil), Greek, and Polish.
- **Sounds** — alert profiles, then a sound for each moment: match found, a friend in your match, the watch list, a win, a loss, and the night market. Use a built-in sound, one of your own files, or turn each one off. Win and loss have their own volume.
- **Window** — window size, start with Windows or when the Riot Client opens, refresh rate, **Live only**, and which pages appear in the sidebar. **Live only** hides every page except Live and Settings and pauses background lookups; a Turn off button sits at the top of Live.
- **Share** — your id stays hidden until you press Show. Copy the invite to share Valvet with a friend, or paste a friend's id to share your queue, map, and score.
- **Alerts** — Discord alerts through a channel webhook (each switch picks what is sent, and Test Discord sends one message), plus outbound webhooks for your own URL.
- **Storage** — how much space Valvet uses, the round videos folder, your local API token, and restore points: Valvet keeps the newest 12 copies of your matches and settings so you can undo changes.
- **Shortcuts** — every keyboard shortcut in one list. Press Change, then the keys you want; Backspace clears one, Esc cancels, and Reset brings the defaults back.
- **About** — Check for update, the event log, Uninstall Valvet, and **Replay tutorial**. **Show developer tools** adds a Developer tab with a 20-minute diagnostic log and simulators that play fake matches, friend changes, and post-game cards on the real pages.
- **Backup & sync** — save your settings, watch list, wishes, crosshairs, and custom sounds to one file, or restore them on this PC. Streamer mode blurs Riot IDs and notes on screen and in the broadcast overlay, the broadcast overlay is ready for OBS, encrypted folder sync keeps two PCs in step, and the sidebar can be pinned, reordered, and folded.

And a few handy shortcuts everywhere in the app:

- `Ctrl+K` opens a quick search for pages, players, maps, matches, and settings.
- `?` shows all keyboard shortcuts.
- `/` jumps to player search.
- `Esc` closes whatever is open.
- `Ctrl+Shift+S` turns streamer mode on or off.

## Your data stays on your PC

Settings, your saved matches, notes, tags, custom sounds, and backups are stored on your PC in `%LOCALAPPDATA%\Valvet`. Nothing is uploaded to us. The only time Valvet talks to the internet is to load game data (agents, store, esports, news), check for updates, or when you turn on an optional feature like Discord alerts or folder sync.

Valvet is not affiliated with or endorsed by Riot Games.

## Feedback

Found a bug or have an idea? Use **Settings → About → Report a bug or send feedback**, or reach out on [Twitter](https://x.com/qdxnnyq).

Developers looking for the local API and build notes can check [docs/api.md](docs/api.md).

## Links

- Website and screenshots: <https://qdxnnyq.github.io/valvet/>
- Press kit: <https://qdxnnyq.github.io/valvet/press.html>
- [Privacy policy](https://qdxnnyq.github.io/valvet/privacy.html) · [Terms of use](https://qdxnnyq.github.io/valvet/terms.html) · [Riot Games and third parties](https://qdxnnyq.github.io/valvet/third-party.html)
- Changelog: [CHANGELOG.md](CHANGELOG.md)

## Contributing and security

- Want to help or report something? Read [CONTRIBUTING.md](CONTRIBUTING.md) and open an issue. Bug and idea templates are there to make it quick.
- Found a security problem? Report it privately as described in [SECURITY.md](SECURITY.md). Please do not open a public issue for it.

## License

Valvet is released under the [MIT License](LICENSE). The name, logo, and Riot's game artwork are not covered by it; see the [Riot Games and third parties notice](https://qdxnnyq.github.io/valvet/third-party.html).
