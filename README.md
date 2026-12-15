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

### Live — during agent select and matches

See both teams at a glance: agent, name, rank, rank progress (RR), peak rank, and who is queuing together in a party. During a match you also get KDA, headshot percentage, and damage, plus the average rank on each side.

The top of the page tells you the server, how your party and the enemy team compare, how you have done on this map, and roughly how long the queue might take. In ranked agent select, Valvet also points out enemies you have faced before, the agent they play most, and whether you have beaten them.

If you have turned on VCT reminders on the Esports page, a small note appears here when a VCT match is live or starting soon. This is off by default.

### History — every finished match

Valvet saves your finished matches on your PC so you can look back at them. Filter by mode, map, agent, party, or use the **Smart filter** to jump straight to wins, losses, close games, stomps, starred matches, tagged matches, or games with a friend. You can also search and give matches a star or your own tags.

Open a match to see the full scoreboard sorted by KDA, with MVP and SVP marked, each round's result, and a review sheet where you can write notes and export a summary. You can also copy a finished match as an image to share.

![Match history with filters, ranks, and past games](docs/shots/history.png)

### Profile — your record this act

Your player card, level, and agent mastery come from your account. Below that is your record for the current act: win rate, KDA, best agents and maps, weapon finishes and headshot rates, your daily form chart, how you do when queuing with Riot friends, and your rivals (enemies you have faced more than once).

History, Profile, Session, Clutches, and Records all follow the same act. When a new act begins, they start fresh.

![Profile with player card, stats, and top agents](docs/shots/profile.png)

### Friends, Session, and Seen

- **Friends** lists your Riot friends and shows who is online, what they are playing, and who is in your lobby. Pin a friend as your duo and they show up first in your lobby and at the top of History.
- **Session** shows how long you have played, a playtime calendar, a recap of any day you pick, and a weekly digest comparing this week with last week.
- **Seen** shows when each friend was last online. It only updates when Valvet actually sees them come online, so the times are reliable.

![Friends page](docs/shots/friends.png)

![Seen page](docs/shots/seen.png)

### Store, Battle Pass, Collection, and Esports

- **Store** shows today's four offers, the night market when it is open, and Kingdom Credits items. Pin anything you like to your wishlist and it moves to the top when it shows up in your store.
- **Bundle** shows the featured bundle and what is inside it.
- **Pass** shows the current battle pass with a countdown to the end of the act, your missions, and the rewards you have unlocked.
- **Collection** is everything you own: weapons, skins, sprays, buddies, cards, and more.
- **Agents** shows every agent and lets you study their abilities.
- **Esports** shows live and upcoming VCT events and the bundles tied to them. Turn on **Show VCT reminders here** if you want a note on Live when a VCT match is live or starting within two days. It is off unless you tick it.
- **Game** shows the sensitivity and video settings Valvet can find for Valorant on your PC, so you can copy them to a friend or keep them handy.
- **Crosshairs** is a place to save your crosshair codes, name them, and share the list.

![Battle pass with time left in the act and reward tiles](docs/shots/pass.png)

### Records and the Book

The **Book** pages help you spot patterns in your own play:

- **Records** — your best agents and maps, records, and a personal patch journal that compares your results before and after each update. You can also export your stats or import team practice results from a spreadsheet.
- **Maps** — win rates and your record on every map.
- **Spots** — where you tend to die and get kills on the map, shown on the minimap.
- **Clutches** — rounds you won or lost as the last player standing.
- **Queues** — which Riot friends you have queued with and how you did together.
- **Premier** — keep a roster and notes for your team.
- **News** — recent official Valorant news.
- **Patches** — patch notes in the app.

### Watch list

Add any Riot ID (friend or not) to your Watch list. Valvet tells you when they are in your lobby or match, or when they finish a match you were not in. Watch also lists friends who removed you, Riot ID changes, and changes to your VP, Kingdom Credits, and Radianite balance.

## Settings

- **Look** — choose the accent colour, corner style, background picture, motion and glass effects, text size, language and date format, and higher contrast. Shaders add a soft cursor light, a gentle glow on the selected gun, and a light sheen on cards and ranks.
- **Sounds** — pick the sounds for alerts, match found, win and loss, a friend in your match, watched players, and the night market. You can use the built-in sounds, one of your own files, or turn each one off. Adjust volume, set quiet hours, and choose whether sounds play in game only or everywhere.
- **Window** — window size, start with Windows or when the Riot Client opens, how often Valvet refreshes, and which pages appear in the sidebar. **Live only** shows a banner with a Turn off button and pauses background rank lookups while you are on Live. All other pages stay usable.
- **Share** — share Valvet with a friend, or show your queue, map, and score with one other Valvet user. Your status stays hidden until you choose to show it.
- **Discord** — show your map and score on Discord with a webhook, and choose which events Valvet announces there.
- **Backup and feedback** — back up or import settings, watch list, wishes, crosshairs, and sounds as one file. Valvet also keeps automatic restore points so you can undo changes, shows how much storage each part uses, lets you manage the replay archive, and checks for updates. This is also where you report a bug or send feedback.
- **Extras** — streamer mode blurs names and notes on screen and in the broadcast overlay (press `Ctrl+Shift+S` to toggle), the broadcast overlay for OBS, optional webhooks, a session guard that nudges you after a long session or loss streak, compact density, and encrypted folder sync if you use Valvet on more than one PC.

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

Found a bug or have an idea? Use **Settings → Backup and feedback → Report a bug or send feedback**, or reach out on [Twitter](https://x.com/qdxnnyq).

Developers looking for the local API and build notes can check [docs/api.md](docs/api.md).
