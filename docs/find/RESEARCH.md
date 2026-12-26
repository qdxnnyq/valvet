# Finder research: Riot / League data + LFG patterns

Research notes for the public Finder board (`docs/find/`), which is a static
GitHub Pages app that keeps cards in ntfy.sh topics (Riot ID, rank, roles,
languages, hours) and has no backend.

**Hard rule:** the static site never holds a Riot API key. Cards written by the
Valvet / LOLVET app can carry Riot and League-client (LCU) fields; cards typed
straight into the browser stay typed-data plus CDN art.

## 1. Riot API (key stays in the desktop app)

- `account-v1` — Riot ID → PUUID (the lookup key for everything else).
- `league-v4` — ranked entries per queue (`RANKED_SOLO_5x5`, `RANKED_FLEX_SR`):
  tier, division, LP, wins, losses, hot streak.
- `match-v5` — recent match IDs + match detail (champion, KDA, win, queue).
- `champion-mastery-v4/top?count=3` — top champions with level and points.
- `lol-status-v4` — regional maintenance / incidents for a status banner.
- Routing: regional routes (`europe`, `americas`, `asia`, `sea`) for account
  and match calls; platform routes (`euw1`, `na1`, …) for league and mastery.
- Rate limits: cache responses in the app (30 min for rank, longer for match
  history) and never call Riot from the browser.

## 2. League client (LCU) endpoints and fields

- `GET /lol-summoner/v1/current-summoner` — `gameName`, `tagLine`,
  `profileIconId`, `summonerLevel`.
- `GET /lol-ranked/v1/current-ranked-stats` or
  `/lol-league-session/v1/league-session` — queue map with tier, division, LP.
- `GET /lol-champion-mastery/v1/local-player/champion-mastery` — mastery list.
- `GET /lol-gameflow/v1/gameflow-phase` — None / Lobby / Matchmaking / ReadyCheck
  / InProgress (live availability for a card).
- `GET /lol-lobby/v2/lobby` — party size and members.
- `GET /lol-chat/v1/friends` — friend list and presence.
- `GET /lol-clash/v1/player`, `/lol-clash/v1/all-tournaments` — Clash tier and
  the next Clash window.
- `GET /lol-challenges/v1/summary-player-data/local-player` and
  `/lol-regalia/v2/current-summoner/regalia` — challenge title and banner.
- `GET /lol-summoner/v1/current-summoner/autofill` — autofill positions.
- Assets: `/lol-game-data/assets/v1/profile-icons/<id>.jpg`,
  `/lol-game-data/assets/v1/champion-icons/<id>.png`.

## 3. Key-free card data and client-derived signals

- **Data Dragon:** `https://ddragon.leagueoflegends.com/api/versions.json` →
  `{ver}`; champion square `.../cdn/{ver}/img/champion/{Key}.png`; splash
  `.../cdn/img/champion/splash/{Name}_0.jpg`; profile icon
  `.../cdn/{ver}/img/profileicon/{id}.png`.
- **Community Dragon:** profile icons from `v1/summoner-icons.json` →
  `imagePath`, rendered at
  `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/profile-icons/{id}.jpg`.
  Ranked emblem:
  `.../plugins/rcp-fe-lol-static-assets/global/default/ranked-emblem/emblem-{tier}.png`
  (lowercase tier: `iron` … `challenger`).
- **Signals the app can stamp onto a card:** `profileIconId` /
  `summonerLevel`, ranked queue map, top-3 mastery, owned champion and skin
  count, unopened loot, `lft` / positions, honor level, challenge title, party
  size, friend count. Mark them `verifiedVia: "lcu"` with a timestamp — they
  are self-reported snapshots, not proof.

## 4. LFG patterns worth borrowing

- **Live availability** — "In lobby / In queue / In game" beats stale posts.
- **Role-first cards + Fill flag** — players filter by role before rank.
- **Rank bands** ("Bronze–Gold, no smurfs") — sets expectations without
  exposing MMR.
- **Freshness** — "Posted 8m ago" and auto-expiry removes ghost listings.
- **One-tap contact** — copy Riot ID, region, Discord handle.
- **Language + voice** — spoken language and VC yes/no/mic matter in EU/SEA.
- **Playstyle tags** — chill vs competitive, learning-friendly, Clash team.
- **Vouches** — "played 3 games with Valvet users" is stronger than a bio.
- **Schedule** — days/hours and timezone help cross-timezone matching.

## 5. Prioritized Finder features

| # | Feature | What it does | Source | Effort |
|---|---|---|---|---|
| 1 | Verified profile autofill | App fills icon, level, rank, top-3 champions, roles when posting; site shows "LCU-verified · date" | LCU: `current-summoner`, `current-ranked-stats`, `champion-mastery/top`, `current-summoner/autofill` | S |
| 2 | Live status heartbeat | App posts `lobby/queue/inGame/online` + party size every 2 min while open; site shows "Online now" if beat < 6 min | LCU: `gameflow-phase`, `lobby/v2/lobby`, `chat/v1/friends`; ntfy update to existing card | M |
| 3 | Riot-verified rank & form | App resolves stored Riot ID, refreshes solo/flex tier, LP, W/L and last-5 results every 30 min; emblem via Community Dragon | Riot API: `account-v1`, `league-v4`, `match-v5` (key stays in app) | M |
| 4 | Expiry + "Still looking" bump | Cards carry `postedAt` / `expiresAt`; site dims > 48 h, hides > 7 d; button republishes with new timestamp | Client-side + ntfy publish | S |
| 5 | Finder filters | Filter cards by role, rank band, region, mode, language, "online now", "LCU-verified", playstyle | Client-side index over cached card JSON | S |
| 6 | Clash / LFT badge | "LF Clash team", primary/secondary position and Clash tier; next Clash window | LCU: `lol-clash/v1/player`, `all-tournaments`, `tournament-summary` | S |
| 7 | Champion-pool strip | Three champion icons with mastery level/points; optional "plays this champ" filter | LCU top mastery or Riot `champion-mastery-v4/top?count=3`; DDragon icons | S |
| 8 | Recent-form strip | Last five games as W/L pills with KDA, champion and queue; no win-rate claims | Riot `match-v5` IDs + detail, fetched by app and cached | M |
| 9 | Contact block | Buttons: copy Riot ID, copy Discord handle, open profile; card schema gets optional `discord` field | Client-side + card JSON | S |
| 10 | Vouch counter | After a match, app checks LCU recent match history for Finder players and lets the user add a vouch event; card shows count and last date | LCU match history + ntfy vouch topic; needs rate limiting | L |
| 11 | Card art picker | Choose profile icon, champion splash backdrop, ranked emblem and challenge title | DDragon / Community Dragon images; LCU `lol-challenges/.../local-player`, `lol-regalia/.../regalia` | S |
| 12 | Patch + server status banner | Current patch and regional maintenance/incidents; flags cards posted on an old patch | DDragon `versions.json`; Riot `lol-status-v4` via app or cached JSON | S |

**Constraint:** the static site must never hold a Riot key. App-written cards
can carry Riot / LCU fields; browser-only cards stay typed-data plus CDN art.
