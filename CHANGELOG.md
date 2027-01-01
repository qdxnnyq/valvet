# Changelog

## 1.10.84

- LOLVET's Your Lobby now shows only verified current party members, never the full friend roster or stale party membership.
- League presence distinguishes pre-game lobbies and queues from active matches.

## 1.10.83

- LOLVET's Your Lobby now shows only verified League party members instead of the full online friend roster.
- League presence distinguishes pre-game lobbies from active matches.

## 1.10.82

- Lolvet's sidebar follows Valvet's grouped navigation, with independent League page preferences.
- League Live now shows player ranks and live party groups. League friend cards translate fresh Riot Client presence into current status and game mode, including ARAM: Mayhem, Arena, and TFT modes when available; timestamped saved data remains the fallback when fresh presence is unavailable.

## 1.10.81

- LOLVET Collection: the header card is back to its original card look (same size, copy on the left, picked skin as the card art) with the whole picture fitted on the right instead of being cropped, without the blurred backdrop card added in 1.10.79.

## 1.10.80

- LOLVET Builds: a full recommended build (several item sets, situational items and augments) now fits on one screen without scrolling from 1280x720 up to 1920x1080. Item sections lay out across the card, ARAM Mayhem shares the row with augments, and short windows get a tighter layout.
- League friends now show their game mode and party size (for example 2/5) on friend cards in Valvet and LOLVET, like Valorant friends already do. The count is read from the League client and from Riot's party presence, and a queue or party count the League client does not report no longer wipes the one Riot presence supplied.
- LOLVET Profile header is back to the original identity layout (LOLVET Profile, name, level, pills and summoner icon) with the saved background splash shown whole in its own frame beside it instead of cropped behind it.

## 1.10.79

- League and Teamfight Tactics friends whose Riot presence is "dnd" now show In game (and their queue, such as TFT or TFT Ranked) when the match state is carried in the packedData presence blob. Private presence data for TFT only carries the account rank, so those friends used to look plain Online.
- The Friend presence report now also decodes packedData for each presence, so future reports show where Riot put the game state.
- Lolvet Collection: the picked header card skin is shown large and whole on the right of a taller card, with a blurred copy of the same art filling the rest of the card instead of a tiny image in the corner.

## 1.10.78

- Settings > Developer: a new Friend presence report button saves a file with everything the Riot Client and the League client report about your friends next to what Valvet and Lolvet computed, so friend state problems can be diagnosed from a single file. Tokens and passwords are never included.
- Lolvet Collection: the skin picked for the header card is shown whole on the right of the card instead of being cropped.
- Website: the mode name is written Lolvet (and Valvet) with only the first letter capital everywhere.

## 1.10.77

- League friends now show "In game" again in both Valvet and LOLVET: League presence rows are recognised even when the Riot Client labels their product differently, and the League client friend list is read through both the v1 and v2 endpoints with wrapped responses unwrapped.
- LOLVET now runs the same League-client overlay as Valvet on both party and friend cards, so in-game, queue, champion-select and lobby states match Valvet.
- LOLVET Collection: clicking any owned skin with art now sets it as the Collection header card background and remembers it, even when the skin row has no champion id.

## 1.10.76

- LOLVET Collection: clicking an owned skin now puts that skin's splash on the Collection header card and remembers it as your Collection background; the old skin rail popup is gone.
- LOLVET Collection: chromas are removed completely — no Chroma group, no chroma reads from the League client and no chromas in the collection API.
- LOLVET Builds: every mode fits on one screen with items and recommended augments visible without scrolling.
- LOLVET Live: the live score now shows each team's kills and updates during a game, and the ARAM bench strip shows small champion portraits with the champion name as tooltip instead of a plain text pill.
- League friends now show "In game" when they are in a League game even if the Riot Client also lists a Valorant row that is only online; Riot presence and the League client's friend list are read in parallel with their own timeouts so a slow League client can no longer starve the friend list.
- LOLVET developer simulations: the Live board keeps the bench strip above the players instead of squeezing the teams into a column, champion select no longer clips the roster, and the waiting-screen states show a lobby card again.

## 1.10.75

- First-open game setup: before the tutorial on the first open, a small setup asks which games you play — Valorant and League of Legends, one slider each. Both start on; the last slider can't be turned off. Pick one game and the other disappears completely from the app (the Valvet/LOLVET switch is hidden and the mode is locked); pick both and the switch stays. The choice is remembered and can be changed later in Settings → Look → Change games.
- Site link preview: the social image (og.jpg) is now a 1200×630 card made from the Valvet lobby board, with the wordmark and "Know the lobby before the round starts." so shared links show the app instead of the old picture.
- LOLVET Collection: the champions rail at the bottom is gone; owned skins, emotes, ward skins and chromas are four left/right rail carousels with arrows instead of long grids, and the Collection search box ("Skin, emote, ward or chroma") filters inside those groups, folds empty ones, and shows matched/total counts.
- LOLVET Collection: clicking an owned skin or chroma opens that champion's full horizontal skin rail, the same gesture as clicking a weapon in Valvet's Collection.
- LOLVET chromas now load: emote, ward skin and chroma reads run in parallel, start alongside the rest of the collection read, fan out with 6 workers and get a 20 s budget on `/api/league/collection`.
- LOLVET Builds: ARAM Mayhem splits into two columns on one screen with recommended augments above the items so they show without scrolling.
- Buttons that are scrolled off screen keep scrolling while the pointer is held, and the scrollbar can be grabbed and dragged after it fades in.
- Friends: "last together" shows the right game's history again in both Valvet and LOLVET, and League friends in an active game now show "In game" / their mode instead of only "Online".

## 1.10.74

- League Live panel: friend cards show each friend's rank (tier, division and LP), icon and live state again; live and champion-select games label premade groups (Party A/B) and remember them from champion select into the game. Valvet's own party and rank system is unchanged.
- League pictures: the League summoner icon (yours and your friends'), champion, skin, chroma, emote and ward art now fall back to the public CommunityDragon mirror and are cached on disk when the League client cannot serve them.
- League lobby: friend cards sit in a compact scrolling grid with tidy, clipped names and pills instead of breaking when several friends are in the lobby.
- LOLVET Profile has a League hero card with your summoner icon and the saved profile background skin; last-played in LOLVET comes from League history while Valvet keeps Valorant history.
- ARAM Mayhem builds no longer show runes (the mode has none). Six recommended augments are shown first with a "Show all N augments" toggle that expands into the tier filters, search and full list, like Blitz.
- LOLVET Collection sorts owned items first and folds champions, skins, emotes, ward skins, chromas and rune pages into collapsible groups; owned skins now appear alongside wards, emotes and chromas.
- Valvet Find's "0 logins" pill is replaced with "Free · no account needed".
- Honor counts in match details appear only when the League client reports them.

## 1.10.73

- LOLVET Collection pictures: champion cards load their champion portrait, each champion's wardrobe lists its skins with owned flags and tiles, chromas load from your owned skins, and emotes and ward skins read from the League inventory (with the ward catalog for names) instead of relying on one endpoint. A letter tile is shown only when a picture is genuinely missing.
- Pick helper can-leave hint: outside ranked modes the champion-select helper says when you can leave without an LP loss, and the removed Recommended items card stays gone.
- ARAM and ARAM: Mayhem live games show the champion bench (Bench · 5/…) above the players; it is remembered from champion select and also read from the live game data when the client reports it.
- Valvet Find site: the Valvet promo bar is now a slim strip in the page flow, the header and post panel no longer stick over the board, refresh and the 25 s poll patch cards in place so an open report panel, focus and scroll position stay put, the hero has a new ornament, and a By Danny link (x.com/qdxnnyq) sits in the header and footer.
- Fixes from the previous round: friend presence states refresh reliably, Valvet and LOLVET share the same sidebar with arrow-key navigation, LOLVET's idle background stays continuous, and ARAM: Mayhem build spacing is tidier.

## 1.10.72

- New Find tab in Valvet and LOLVET: the public Valvet Find board inside the app. Valvet shows Valorant cards and LOLVET shows League cards, and you can post a card, copy Riot IDs, party codes and Discord names, then remove cards you posted. It uses the same board servers and "My card" memory as the website, so a card posted on one shows in the other, and expired, removed and moderator-banned cards stay hidden.
- LOLVET's Game tab is gone; Valvet keeps its own Game page, and an old saved Game tab in League falls back to Live.
- Loadout pictures now stay available offline: champion icons, skin tiles, ward skins, emotes and chromas are cached on disk next to your match history, with a portrait or letter fallback where art is missing.
- LOLVET History and Profile: benchmark tiles compare KDA and win rate with your League rank, the History smart filter can be cleared or turned off, the Profile page is rebuilt around your summoner icon, rank crest, key stats and champion art, and Clutches has been removed from LOLVET.
- LOLVET Queues and Sessions: queue cards restyled with win rates and League chemistry, and a Sessions page with the season LP ladder and KDA digest.
- Settings -> Developer adds five more LOLVET simulators: ranked Rift game, Arena game, reconnecting, new account and high-rank climb.
## 1.10.71

- LOLVET Live now tells a League friend who is just online apart from one who is in a game: the League client's friend status is read whether it arrives as an object or as text, Riot's vague "Online" is corrected from the client's real state, and each state has its own pill colour (gold = in game, blue = in queue, violet = champ select, green = lobby, grey = online).
- League games on the live board now show each player's rank, your party tags and a team average built from the League data on your PC; unknown players stay blank and Valvet's own party and rank code is untouched.
- LOLVET's idle Live tab is compact: no pane scrolling at 1366x768 or 1280x720, smaller wait card, party strip and friend cards, and the friends grid only scrolls itself when there are more friends than fit.
- ARAM: Mayhem recommended builds are back alongside the augments, with a variant picker when there is more than one build.

## 1.10.70

- LOLVET's League friend cards now show real player art (Valorant player card or the League summoner icon) instead of the flat blue League logo tile.
- LOLVET's sidebar tabs now match Valvet's: same type, padding, two-column grid and row heights, filling the sidebar without an inner scrollbar.

## 1.10.69

- LOLVET's Watch tab is now a one-to-one copy of Valvet's: it reads and edits the same saved Watch list, Unfriended you and Name changes from Valvet, including last map hits, so adding or removing a player in either mode changes the other. Activity still shows League Points and every saved LP change, and the Store wishlist stays hidden in LOLVET.
- Fixed the Live page order: Valvet puts the Valorant friends band back on top, LOLVET puts the League friends band on top.

## 1.10.68

- Friends now put the people who are actually playing on top: in game, then agent select or queue, then in lobby, then online. Valvet lists the Valorant band first, and LOLVET lists the League band first with in-game friends ahead of people sitting in the client.
- LOLVET's Friends page shows your Valorant friends again below the League band, right away, instead of hiding them until the tab is opened a second time.
- Your own card stays in "Your lobby" on Valvet while the League client holds your presence, because the Riot Client is still signed in behind it.
- LOLVET's Watch tab now matches Valvet's: same Watch list, Unfriended you and Name changes, while Activity shows your League Points and every saved LP change instead of the VP wallet, and the Store wishlist card is left out.

## 1.10.67

- The Weekly digest and Goals cards now translate their recap lines in every language (Greek and Polish were still showing English lines like "2 games · last week Jett" and "0 / 5 wins").

## 1.10.66

- The "League client is not open · showing saved data from …" note no longer shows up on the Live Valorant page. It was parked inside Valvet's shared waiting card and stayed behind after switching back from LOLVET; it is now removed when Valvet returns and can only appear in League mode.
- Lineups open again when you click them in the Lineups tab. Clicking a tile there now pops open the step-by-step lineup view, and Back closes it back to the tab's list. Opening lineups from the Live page works the same as before.
- Champion builds got a rework: a cleaner pick card (captioned Champion, Mode and Role controls with a larger champion portrait), build cards with win/pick/games stat tiles and bars, bigger item icons with pick/win meters, situational items laid out as cards, runes grouped into primary, secondary and shard tiles, and a colour-coded skill order.
- ARAM Mayhem augments are no longer one flat list: they are grouped by tier with tier filter pills (with counts) and a search box, and Tier 5 augments get their own badge. Weapons of Destiny and best items show as their own showcase row.

## 1.10.65

- The automatic vtl.lol lookup is gone for good: Valvet no longer fetches vtl.lol from the background at all, so it cannot get your browser blocked by Cloudflare. The vtl.lol button on a player card still opens the player page in your browser when you click it, and that is the only time vtl.lol is opened.
- Name fallbacks now stop at Riot's own services (name service, then the account alias lookup) plus the names Valvet has saved from History in names.json.

## 1.10.64

- Valvet keeps its own name book now: every name History shows is saved to names.json (without overwriting fresher names). Players who hide their name in a live game (Riot returns nothing for them, which is why 2 of 10 stayed blank) show up on the live board as soon as you have met them in any saved match.
- valvet.log also notes how many of the requested live names the Riot name service actually returned.

## 1.10.63

- Live name lookup keeps going even when the poll request ends early (hidden window, UI timer, handler deadline): the Riot name-service call and its fallbacks run detached and save what they find to names.json, so the next poll shows the names.
- The Riot alias fallback now sends the same auth headers as the PD name service (entitlements JWT, client platform, client version) instead of a bare bearer token.
- valvet.log now records exactly why live names stayed unresolved: name-service status/error/body, each alias attempt, and the session fields used (shard, region, version present).

## 1.10.62

- Live game names: the live name lookup is more stubborn now. When the Riot Client briefly answers without a region/shard or client version at game start, Valvet reuses the last complete session instead of skipping the lookup; the name-service call gets longer to answer, retries on the next poll, then falls back to the Riot alias lookup and vtl.lol. Names learned from History, profiles and earlier live games are reused straight away from names.json.
- If live players are still unnamed after all fallbacks, one line every 30 seconds goes to valvet.log ("Live name lookup: ...") so the actual reason is visible instead of silent.

## 1.10.61

- Live game players now get their real names instead of "Player": the live board falls back to the same Riot alias lookup and vtl.lol lookup that History uses when the PD name service does not answer, and every name Valvet has ever learned from History, profiles or live games is saved to names.json and reloaded on the next start. So puuids already in your saved games show real names in a live game straight away.

## 1.10.60

- Notifications now only cover name changes, unfriends, Watch-list games and wishlist skins hitting the store. Saved games and rank/RR updates no longer appear in the bell; LOLVET's bell only shows Watch-list name changes and unfriends.
- Unknown-party players no longer get a "P?" badge on the Live board or a "Party ?" chip on scoreboards; real party markers stay.
- Switching back from LOLVET Live to Valvet repaints your own Live page straight from the last real Valvet snapshot, and the switch-back steps are individually guarded so a League leftover cannot leave Valvet half-switched.

## 1.10.59

- Fixed the Valorant party still staying half-painted after visiting LOLVET and switching back: League's Live pane had hidden the party hero cards, and Valvet kept skipping the repaint because its last-painted party matched. Switching back now clears those League leftovers and repaints your lobby strip, stage hero cards and Valorant friends from your own snapshot.

## 1.10.58

- Valvet's party code is back to the way it was before LOLVET: the lobby strip, empty-lobby message and the Valorant online card are untouched by League mode again. League's party handling lives only in LOLVET's own code.
- Switching back from LOLVET restores your Valvet snapshot, history and RR before repainting, so the today bar and saved pages do not paint from the League snapshot.

## 1.10.57

- LOLVET builds are now inside the app: a champion search, a mode dropdown (ARAM Mayhem on top, ARAM, Ranked Solo/Duo with a role picker, URF), real item sets, runes, shards, spells, skill order and ARAM Mayhem weapons and augments, with item and rune names written out. The open button sends the exact page (e.g. the champion's ARAM Mayhem page) to your browser. Builds come through Valvet's own server, cached for 30 minutes.
- LOLVET champions open their own page with every skin (default, not owned, owned) and the recommended items, instead of Valvet's Agents page.
- LOLVET Watch rows show what a friend is really doing: In game / In queue / In lobby, the queue, the champion, rank and LP, LP change and last seen. In-game and in-queue friends are listed first on the Live page too, so a friend in a League game no longer reads as just "Online".
- LOLVET Records adds average gold, CS, vision and damage, MVP / SVP, multikills, first bloods and best spree.
- LOLVET Profile no longer shows match history (it lives on History); Store is removed from LOLVET.
- LOLVET Collection puts emotes, ward skins and chromas in a clean grid, and opening a champion's skins scrolls them into view instead of being hidden by the search box.
- LOLVET History smart filters only offer League options, and the scoreboard shows kill participation, damage per minute and gold per minute.
- LOLVET pages no longer move or repaint on their own while idle: the 5 s state poll only repaints when something changed, and Watch only re-reads while you are on the Watch page.

## 1.10.56

- Fixes the random crash about an hour after launch ("fatal error: too many callback functions"). The window tracker built a new Windows callback every 2 seconds and the runtime never frees callback slots; it now creates one callback once and reuses it. The Windows test suite calls the finder 3,000 times to catch regressions.

## 1.10.55

- LOLVET Store is now Valvet's own Store page fed by the League client: wallet with Riot Points, Blue Essence and other essences, sale cards with pictures, discounts and RP prices, a featured offer poster, a loot and crafting grid, and a read-only note. With the League client closed it keeps the last saved store.
- LOLVET Collection shows every skin for a champion when you click them (owned, default and not owned, with splash art), plus Emotes, Ward skins and Chromas instead of Valorant sprays and flex. With the client closed it keeps the last saved collection.
- LOLVET History, Records, Highlights, Clutches, Coach, Rivals, Queues, Review splits and the weekly digest use League stats and wording: KDA instead of K/D, average damage and CS per minute instead of HS and ACS, LP change instead of RR, queues and champions instead of maps and agents.
- New tracker-style stats: the expanded game scoreboard adds kill participation, damage per minute and gold per minute; Profile adds KDA, average damage, CS per minute, kill participation and MVP/SVP counts across your saved games.
- League news feeds keep every bucket filled: news, esports and patches are merged, sorted and capped per bucket.
- Go tests cover the League side caches: store, collection, champion skins, loadout, emotes, wards and chromas all keep working with the League client closed.

## 1.10.54

- LOLVET Seen keeps "Right now" and your own card when only the Riot Client is open and the League client is closed; it no longer shows "Could not refresh client presence" for fresh Riot presence.
- LOLVET History and Queues stay League-only: Valvet's own match history no longer loads into League mode, so no Valorant matches appear and the queue filter only returns League games.
- LOLVET Lineups is replaced by a Builds tab that opens champion builds on blitz.gg in your browser, with chips for your most-played champions.
- The top update bar now says "Release notes are in Notes." instead of repeating the whole release notes.

## 1.10.53

- LOLVET Friends and Seen now run Valvet's own Riot Client lobby reader and Valvet's own Friends/Seen pages end to end, fed by League data. The separate League friends/seen copy in Go and in the frontend is deleted: League's snapshot carries Valvet's lobby party and friends, and Seen, notes, offline, pinned and avoid books are the same books Valvet uses in both modes. When Riot stops answering, the last good lobby is kept and Seen keeps its saved times.
- Windows staticcheck fix: an unused window message helper no longer fails the build.

## 1.10.52

- Crash report now opens with plain run verdicts: whether the last runs were closed on purpose (in-app close button, tray menu Close, the X button, Alt+F4 / taskbar Close window, Windows shutdown or sign-out, an update restart or the uninstaller) or died (Go fatal error / panic line, native exception, WebView2 browser process exit, or no trace at all with the last heartbeat and the gap to the next launch). Every launch also writes one "previous run: ..." verdict line to valvet.log, not only when the exit line is missing.
- Close source is identified properly: the window hook checks whether the cursor was on the close button when WM_CLOSE arrived, WM_SYSCOMMAND SC_CLOSE (Alt+F4, window menu, taskbar Close window) is logged separately, and shutdown is told apart from logoff, a critical shutdown and a cancelled session end. A WebView2 browser exit reads "NOT a user close" with its exit code, crashed WebView2 helper processes are tagged CRASHED, the silent fallback to the default browser leaves a note, the minute heartbeat logs a POWER/SUSPEND line when ticks were dropped for more than 100 seconds, and the report keeps both the head and the tail of stderr.log plus the rotated stderr.log.1 head, so the fatal error line is never cut off.
- LOLVET: Valvet's own state poll no longer runs its draw in League mode, so Valorant friends and history could no longer overwrite League's Friends and Seen pages between League polls.

## 1.10.51

- LOLVET Friends is now a copy of Valvet's Friends page: Valvet's own friend bands and cards, fed from the Riot Client, with League first and then Valorant, Riot, Riot Mobile and Offline. Statuses (In game, In champ select, In queue, In lobby, In Valorant, AFK, Mobile, Offline) come from the Riot Client's presence, so nobody shows online unless they actually are.
- LOLVET Seen now runs Valvet's Seen page as is: it stamps every poll whichever tab is open, and keeps its own last-seen and friend-note books so Valvet and LOLVET never mix their history.
- LOLVET Live always shows Waiting for a live game. When the League client is closed a small note on that card says League client is not open instead of the big setup card, and the HS (headshot) cell is gone from the today bar.
- LOLVET Lobby shows you from the Riot Client when the League client is closed, and everyone sharing your lobby when others are in it, read from Riot's presence. Your own presence no longer appears in your friends list.

## 1.10.50

- Valvet now writes its own error output to stderr.log in its data folder, so a hard crash of the program itself (a Go runtime fatal error, an uncaught panic in any goroutine outside the web server, or an access violation in Go code, which all used to vanish because a windowed app has no console) leaves a full stack trace of every goroutine behind. A crash on a thread that is not running Go code, for example inside a WebView2 callback, is recorded there too with its exception code and fault address. The crash report includes this file.
- On start Valvet notes in the log when the previous run ended without an exit line, with when it started and its last log line, so a silent death is stated outright instead of being guessed from the log.
- The startup log and the crash report also list sleep, resume, power-loss and shutdown events from the Windows System log, so a gap in the log caused by the PC going to sleep is told apart from Valvet dying. The report now says plainly when the Windows crash-event query fails or finds nothing.
- The crash report no longer shows an "exit context" line when nothing has exited, and a second launch that hands over to the running copy now writes an exit line so it is not mistaken for a crash.

## 1.10.49

- Crash logging is much more detailed so a sudden close can be traced next time. valvet.log now records which window message closed the window (close button, tray, Alt+F4, Windows shutdown), tracks Valvet's WebView2 processes from start to exit with their exit codes (for example access violation 0xC0000005), writes a heartbeat line every minute with memory and handle use, logs the Windows build, WebView2 runtime version and RAM at startup, copies any Valvet or WebView2 crash entries from the Windows event log into the log, and records uncaught page errors.
- Settings → Log has a new Save crash report button. It writes one text file to %LOCALAPPDATA%\Valvet\reports\ with the system details, the current and previous log, and the recent Windows crash events, ready to send to the developer.

## 1.10.48

- LOLVET's News, Patches and Esports tabs now run on Valvet's own pages with League data: League news and announcements from Riot's site, League patch notes with My champions filter and the full patch reader, and League esports news and events.
- Champions opens Valvet's Agents page with League champions: passive and Q/W/E/R explained from Riot's Data Dragon, portraits, roles, search and the ability sheet.
- Profile, Collection and Watch use Valvet's own pages: your League card with this season's ranked climb, the champions and skins owned on the account, and the watch list with add and remove.
- LOLVET's Lineups tab uses Valvet's Lineups page, fed the live game or your most played map and champion. Store and Clash keep the League wallet, sales, loot and Clash standing read from the League client.
- Crash logging: Valvet writes start, normal exit and crash lines (with a stack trace) to valvet.log, so a sudden close can be traced from the log next time.
- The after-game card now stays until your next game or five minutes, and pick advice no longer appears while a Swiftplay or other non-ranked queue is filling.

## 1.10.47

- LOLVET now opens on Live every time, with League, Valorant and Riot Mobile people in Valvet-style bands above the live card, champion select, lobby or the Waiting for a live game scene, plus your recent games and stats.
- Friends and Seen are rebuilt on Valvet's own person cards and orbs: Mobile, AFK, In champ select, In queue, In lobby, In game, In Valorant and Offline each stay their own state, with an Online / Offline switch and search. The Seen tab is back in the League nav.
- Champions is now an Agents-style page: every champion comes from Riot's Data Dragon through LOLVET's server, with portraits, roles, search, a played-only filter, your mastery and a champion panel whose recommended items switch between Summoner's Rift, ARAM, Arena, Brawl, Blitz, Swarm and TFT builds. A mode with no saved games says so instead of inventing items.
- Records, Highlights and Clutches use Valvet's layouts: stat tiles, best-game rows with Show game, and a clutch board with win rate and kind filters.
- The League Game tab shows Valvet's own Game page (sensitivity, DPI and local settings) inside the tab and hands the page back to Valvet when you leave it.
- League dev simulators in Settings: champion select, a live Mayhem game, every friend state, and League closed with only the Riot Client open.
- Lineups viewer: the detail view is a solid full page with a clear back-to-lineups button, and Open on site opens the lineup you are looking at.
- Records: longest game and fastest win no longer show the same value.

## 1.10.46

- LOLVET friends come from the Riot Client: the same presence Valvet uses, so Friends, Watch and the Live band fill in with League closed. Rank, mastery and the LP log still come from the League client when it is open.
- League Live shows the same "Waiting for a live game" card as Valvet Live whenever no League game is running, including when the League client is closed.
- Settings is shared between modes and now keeps Valvet's own pink palette in LOLVET mode.
- LOLVET History reads the League client's match history page by page on first sync, so past games load without having played them while LOLVET was running.
- League client discovery: the lockfile is also found through the Riot Client's install manifest, Riot's uninstall entries, extra drives and the running LeagueClientUx process, so a League install outside the default folder works.

## 1.10.45

- LOLVET: a League of Legends mode for Valvet. The switch under the logo flips the whole app into LOLVET with a League look and its own tabs: League live and champion select, Friends, History, Queues, Champions, Records, Highlights, Clutches, Coach, Rivals, Profile, News, Esports, Store, Collection, Clash and Game. Everything League comes from the local League client on this PC and is saved on this PC; nothing is sent anywhere.
- League modes: every mode family has its own layout instead of Rift rules everywhere. Summoner's Rift keeps dragons, Baron, Herald, turrets, inhibitors, CS and vision; ARAM and Brawl (Butcher's Bridge) drop the objectives and vision; Arena has no turrets, objectives, CS or vision; Nexus Blitz and Tutorial drop the objectives; Swarm is PvE; Teamfight Tactics is its own game with no scoreboard stats. Rotating Rift modes such as URF, One for All, Ultimate Spellbook and Swiftplay are marked as rotating.
- League recommended builds stay in the app: core items, boots, starting items and trinkets are built from the items your own finished games bought most, with the win rate, core build cost and a one-line description for every item. Champion select shows a Recommended items card for the champion you picked.
- League tab details: Friends shows who is in game, in lobby or offline with rank; Watch keeps a log of LP changes, name changes and unfriended friends; News and Esports list Riot's own stories; Store, Collection and Clash read what the client reports; Champions shows mastery and top masteries; Profile adds ranked standing, an LP log and the previous season peak.
- Live page: League friends now sit in the same band as Valorant friends, with the same wording and look (League · 4 · 3 in game, 1 online), and friends in a League game sort first.
- Lineups open inside Valvet: the Lineups tab and the Lineups button on a live game now show lineupsvalorant.com lineups in an in-app viewer with map and agent pickers, step-by-step pictures and guide text, and a Show more button. Valvet's own server fetches the data and pictures; the app window never loads the site directly. Open on site opens lineupsvalorant.com in your browser when you want the full site.

## 1.10.44

- First-launch tour, Coach insights from your saved games, shareable last-game and duo cards, League presence fixes, and an accessibility and speed pass across the whole app.
- First launch: a three-step card explains how Valvet reads the Riot Client, with a Preview with sample data button that fills Live with made-up players and a bar to leave the preview. History and Coach fill in on their own after real games.
- Coach: after five saved games, an insights panel names what is costing you rounds and what is working, such as first-death rounds, games after a loss, losing streaks, your hardest map, below-average agents, and long sessions. Every insight shows the sample size behind it.
- Share cards: the last-game card is now a 1200x630 picture with map, score, agent, KDA, headshot share, ACS, ADR, and a round strip, with a Share button beside Copy card. Pairs with a pinned duo get a duo share card from Friends and from the pinned duo card.
- League friends on Live: friends in a League game no longer look idle. Champion select counts as in game, and the queue is used for the mode.
- Accessibility: a Skip to content link, every page labelled for screen readers, arrow-key tab switching that keeps focus, a keyboard-operable profile block, and labels on the history filters, Coach note, and collection search. The page-in animation follows the Still motion setting.
- Performance: switching tabs no longer forces a layout pass, so warm tab changes take a few milliseconds instead of up to a tenth of a second, and idle long tasks stay at zero.
- Project: new website with press kit, privacy policy, terms, and a Riot Games and third parties notice.

## 1.10.43

- Settings > Shortcuts: changing a shortcut now shows a clear listening state with its own Cancel and Turn off buttons, plus Esc and Backspace hints. A key that is already taken keeps listening and warns instead of dropping out, changed rows get a Reset button of their own, and status notes are colour-coded.
- Store history: summary tiles count days saved, wishlist hits, night-market skins and repeats; each day is a card of skin artwork chips with wishlist highlights and a Today badge, and wishlist rows show sighting pips.
- Live: the League band sorts friends who are in game or in queue first and shows an in game / in queue / online split in its header.
- Premier: the client team card and the manual roster card are now separate cards with their own look and proper spacing.

## 1.10.42

- Agent select in Competitive and Unrated: a card above the board checks your team composition, names the role still missing, and suggests one of your own agents to fill it. In ranked it also shows your saved record on that map, agent by agent. Other modes and in-game play leave the card hidden.
- Store: a second tab, Store history, keeps each day's offers and night market on your PC while Valvet is open, counts how often wishlisted skins have shown up, and flags night-market repeats.
- Patches: What changed for you opens the page with the lines in the latest patch that mention the agents you play.
- History: Export CSV, Export JSON and Recap image buttons sit in the toolbar. The first two save every match; Recap image saves a picture of today's games with your record and stats.
- Rivals gains a Scouting sheet tab listing every opponent you have met in saved games. Coach opens with a digest of your last seven days, and party and friend cards show agent artwork while players are in a lobby or match.

## 1.10.41

- Settings > Alerts: the extra "Where alerts go" header card is gone; the Discord alerts and webhooks cards come first.
- Settings > Shortcuts: switching back to English repaints the shortcut list and the shortcut help panel instead of leaving the old language behind.
- Developer simulators: simulated players now carry agent artwork, so the Live board rows show the agent picture and colour wash like a real match.

## 1.10.40

- Live: the Streak cell (W1/L1) is gone from the today bar.
- Watch: the first page now shows Unfriended you and Name changes beside the watch list; Activity keeps the wallet log and store wishlist.
- After-game card: map artwork with the cat reaction and an agent chip, a large score with the Win/Loss pill, a Mode / Agent / RR line, a divided stat strip (KDA, HS, ADR, ACS), and MVP, ace, clutch and clean sweep badges on one row.
- Developer simulators: Overtime win, MVP/ace/clutch card, Watch alerts and wallet, and Riot Client closed; Pause and Next step controls; exiting restores history, RR, the card, the social lists and the wallet.
- Tutorial: the Discord, Backup and Report a bug steps now open the right Settings tabs and the copy matches the current pages; the highlight stays put while pages repaint.
- README and the docs page describe the current app (no Bundle page, grouped sidebar, Watch pages, Settings tabs, languages).

## 1.10.39

- Text written by the scripts after load (cards, tables, empty states, button labels, toasts) now translates with the language picker for es, fr, de, pt-BR, el and pl.
- Lines built from numbers and names, such as game counts, win-loss splits, coach notes, queue stats and rival lines, are translated through pattern keys.
- The Find button follows the language picker.
- Translation build is self-contained: artifacts/i18n-build.py regenerates local/js/i18n.js from artifacts/i18n/ (keys.txt, runtime.json, patterns.json, logic.txt) with no external temp files.

## 1.10.38

- Sidebar is grouped into Play, Results, Maps, Feeds and Tools.
- The Bundle page is gone; the featured bundle now sits on the Store page under today's offers.
- Settings tabs: Look, Sounds, Window, Share, Alerts, Storage, Shortcuts, About, Backup & sync. Discord alerts and outbound webhooks share the new Alerts tab.
- Developer tools are a visible switch on Settings > About (off by default) instead of a hidden logo click. The tutorial button moved next to it.
- Watch is split into Watch list and Activity, with Trail as its kicker.
- Maps: callouts are hidden until Show callouts is pressed.
- History cards are one Tab stop each; the act switch and Smart filter sit in the toolbar.
- Highlights only shows clutch and ace tiles when round details are saved, and shows the win streak as Best win streak.
- Plainer wording across Live, Lobby, Store, Pass, Esports, Patches, News, Agents, Profiles, Rivals, Coach, Session, Queues, Seen, Premier, Collection and Settings. Seen now explains why Riot Mobile is left out.
- Live board averages name how many ranked players they cover. Records loses the Agent duel block; Best weapon replaces Best gun.
- Demo lobby uses the cached map, rank and agent art and the pinned Rival name.
- Greek and Polish added to the language picker, and the static text of the window now follows it.
- Release workflow writes its metadata step as UTF-8 so non-ASCII changelog lines do not break publishing.

## 1.10.37

- Live: removed the win-rate numbers. The agent-pick advice card (Try Jett, 33% win rate on Ascent, Avoid, Also solid), the expected win percentage on the live board, and the map win percentage in This week are gone. This week now shows only the record, RR and agent.

## 1.10.36

- Player profiles: two more pinned portraits — a Sage drawing for pissprinceo&omega;o#o&omega;o and a Raze close-up for Celestia#2275 — stay with the player through renames.
- Opening a game from another player's profile now fills in the real names of everyone in that game, in the side lists and the scoreboard. Names are looked up once and remembered, so repeat opens do not ask again.
- That game sheet is tidied up: no UNRANKED pill for players whose rank is unknown, bigger agent pictures, cleaner rows, a single column on phones, and the scoreboard scrolls inside its own box instead of stretching the sheet.
- Profile: the Act poster button is now a small chip in the top-right corner of your calling card instead of a full-width bar.

## 1.10.35

- Shaders are on and Mouse glow is off by default; Reset look returns to that.
- Look: Soft, Round, Sharp, Full, Calm and Still now visibly change the corners and motion of the whole app, not just the preview card.
- Developer settings: the Stop button only appears while a diagnostic log is actually running.
- Store: removed the white flash sweeping across skin pictures.
- Waiting for a live game: the wave sweeping through the card is back.
- Act poster: the most-played agent is drawn as a portrait in the background.
- Sidebar: fixed the gap above the sidebar and the strip above the top bar when the sidebar was collapsed.
- Player profiles: the picture is still the last-played agent, except for one pinned player who gets a fixed portrait. The card now shows the live name instead of an old name kept in match history.

## 1.10.34

- Shaders: removed the heading sweep and fade everywhere, including the Waiting for a live game heading, and the wait card light sweep. Headings stay fully visible.
- Agents: removed Agent mastery from the agent sheet and the mastery cards from Profile. Agent sheets show role, abilities and bio only and no longer call /api/gear.
- Settings > Extras: Engine diagnostics moved next to Backup in the empty right column, with its Copy system report button.
- Battle pass: title-only rewards now render centred on the same pink glow tile as other rewards.
- Fixed a startup error where the first tab switch could hit VALVET_EXTRA before it was initialised.

## 1.10.33

Bug fixes and polish for the 1.10.32 release.

Friends in game: Live and Friends now show friends in a match, including Swiftplay, with their mode, map, and score instead of just online. Valvet reads the newer Riot presence layout with nested player, party, and match blocks and encoded payloads, and a bare online row can no longer hide the row that carries the match.

Clutches: the page was empty because its list helpers were missing. The list and the 1vX picker are back, and older clutches are loaded from saved round packs.

Profile: the Agent mastery heading, its Act and Lifetime explanation, and the empty and error text are gone. The insight cards and Daily chart from earlier releases are back next to Tendencies.

Live: RR today, Rank, and This week RR only show when you played a ranked game today, and the weekly RR only counts ranked games. Unranked, Swiftplay, and Deathmatch no longer bring them back. The waiting heading no longer fades in and out.

Battlepass: reward cards no longer carry the Free track label.

Collection: weapon videos fill the whole card instead of sitting in a small box.

Look: Shaders gets a Mouse glow switch that turns off only the cursor spotlight and keeps the aurora, headings, and rims.

Settings: engine diagnostics, with poll time and request count, moved from Look to Extras. Page and settings descriptions are rewritten to be clearer and no longer mention Agent mastery on Profile.

Simulator: a three-person party with party stripes in agent select and on the live board, real MVP and SVP picks, and a redesigned post-game card with a round close button, result pills inline with the stats, and automatic close after 20 seconds.

Build: Staticcheck unused-symbol warnings are fixed on Windows and Linux, and party and presence helpers are covered by new unit tests.

## 1.10.32

A big window, Settings and Profile release.

Window: the separate top strip is replaced by a real title bar that is part of the window. It drags from anywhere on the left, minimize, maximize and close sit at the top right, and the sidebar starts directly below it with no seam or floating line. Dragging, double-click to maximize and the button hit areas are DPI-aware, so they land where you click on scaled displays. Valvet reopens at the size, monitor and spot you left it at; picking a size in Settings resizes the window once, and a restart no longer overwrites that saved size with the preset.

Startup: Off, Windows and Riot all work as described. Windows adds a login entry with a quoted path, so an install folder with spaces still starts. Riot starts hidden and waits for Riot to open, for up to 12 hours instead of 8 minutes, and launching Valvet by hand while it waits brings the window up straight away. Also fixed: the installer's Run entry quoting, and the installer now closes a running Valvet before it starts.

Installer: rebuilt flow. Running setup again on a PC that already has Valvet offers Update (keeps your data and launch mode) instead of reinstalling over it, and a newer build already on the PC is reported instead of downgraded.

Settings: reorganized into Look, Sound, Window, Share, Discord, Storage, Shortcuts, About and Extras, plus Developer when developer mode is on. Backup is renamed Storage, the restore-point card moved to the top of Extras, and the access token is a small compact row instead of a wide box. Uninstall moved into About next to the update controls and the log buttons, with a plain note when it is not available.

Restore points: create one by hand at any time and pick a schedule: daily, weekly, monthly, manual or never. Daily is the default and the card explains when the next one runs.

Check frequency: Recommended is new and is the default. It checks every 15 seconds in a live match, every 6 seconds in agent select and menus, and backs off to every 2 minutes while Valvet is hidden. The page explains what each option actually does and why Recommended suits most PCs.

Shaders: remade. Instead of flat effects over the page, the app draws a slow aurora that drifts behind translucent panels, a soft spotlight that follows your cursor across the window, a moving prism sheen on big headings, and lit rims on the selected gun, rank buttons and charts. Still motion pauses all of it, and a custom background keeps its own picture. Also fixed the theme layer that was silently overriding the shader background.

Shortcuts: a new Shortcuts tab lists every shortcut and lets you rebind the ones you own (search, page shortcuts, streamer mode, help and more). Rebind keys are saved on this PC, clashes are flagged before saving, Backspace or Delete turns one off, and Reset returns to the defaults. The ? overlay always shows your current keys.

Sidebar: Edit sidebar opens inside the window as a proper dialog where you can pin, unpin and reorder pages. Reset sidebar now returns to the shipped order instead of the order currently on screen. No separate browser window is opened.

Collection and Battlepass: weapon cards no longer tilt or show the striped screen backgrounds; videos stay, and the gun sits on a still, lit shelf with a hover lift. Battlepass reward cards are rebuilt with the tier, an Earned or Current flag, the item, its name and a Free track label, so nothing clips above the card and the titles read as titles.

Maps and Spots: both pages have a search box. Type a map name, a callout like A Main or B Site, or a rough coordinate to filter the cards; matching callouts light up, the count updates and Clear restores everything. Spots maps now show map callouts too, labelled so they never hide your death or kill spots, and the heat layers stay visible.

Live and Friends: people are shown as In game, Agent select, In queue, In lobby, Online or AFK instead of just online, with a solid highlight for in game and a summary line like "2 · 1 in game, 1 online". Live no longer shows RR today or Rank when you have not played today. The Live page also fits without a scrollbar when the post-game card with result flair is showing.

Developer: a simulator deck for developer mode. It walks through a queue pop, agent select, a live game that ticks round by round, a finished game played out round by round, instant win and loss cards, friends coming online and in game, and RR changes. Simulations feed the real screens, never write to history, and exit restores everything as it was.

Profile: rebuilt around what is only yours: your calling card, how this Act compares with the last, your rank graph, your round tendencies and every Agent's mastery, highest first, with Act and Lifetime levels, MP and the accent tier. The Records, History and Rivals repeats are gone. Tendencies now work: first kill, first death, opening duel win rate and saves are read from the kill-by-kill round timelines, with the round count shown. Agent mastery is kept when a Riot refresh fails, and Profile retries an empty list every few seconds while it is open.

Coach: no more "stick with" calls from a handful of games. An agent needs at least 6 games before any recommendation, small samples are labelled, records are always shown as W-L, and the scrim wording is gone. New clutch round and ace insight, map pool and agent pool rows, a K/D trend, a totals strip (games, W-L, win rate, K/D, average HS, opening duels) and focus chips to filter by duels, sides, aim, maps or agents.

Highlights: Ace rounds now counts aces, worked out from the kill timeline on new games and filled in for older saved round packs. Sharpest aim now shows the K/D behind it, like "Ascent · 13-9 · 26/15 K/D".

Removed: the replay archive list and everything that went with it. Round timelines and the round-by-round viewer remain. Fixed a square corner that could show behind round cards in glass mode, and a few smaller layout edges.

## 1.10.31

Visual cleanup across the sidebar and Records, based on your screenshot.

Sidebar: the VALVET wordmark is level again, VAL and VET on the same line. The big search box is now a small search icon next to the logo that still opens the Ctrl+K search. The bell moved to the same top row, so your name card is clean again and the notifications popover opens under the bell.

Collapse button: the tiny arrow in the corner is replaced with a proper panel icon. Collapsed, the sidebar is a tidy mini-rail with two-letter tiles for every page (Set for Settings) and no cut-off text.

Pages: the thin pink line that drew across the top of every page is gone.

Records: saved match trends got a full redesign. Rows now show rank, name with games and W-L, win rate in green or red, K/D and HS, with a games bar underneath; the top three rows are highlighted. The sort buttons sit in a header next to the list title.

Records cleanup: the Personal notes (patch journal), Weekly check-ins (practice goal), Your data (exports), Screenshot import, and Local import (scrims) cards are removed from Records. Settings backup already covers exports and imports, and the agent and map splits card remains.

Queues: the top line now names the player you have played the most games with, not the best win rate.

## 1.10.30

Enemy read: during ranked agent select each enemy now shows a fuller scouting line: how many times you have met, your record against them, the agent and role they usually play, their K/D, and how your last meeting went. It replaces the shorter line on the live board without adding any height.

New Highlights page: your best saved moments in one place. Tiles for most kills, best K/D, sharpest aim, most clutches in a game, ace rounds, and longest win streak, a ranked list of your five best games, and standout ace and clutch rounds that open straight into Match review on that round.

History saved views: set the smart filter, map, agent, party, mode, and search you like, then press Save view. The whole filter comes back from the Saved views picker, and saved views are searchable from the command palette.

Coach: four trend cards with lines that draw in: K/D per game, kills per game, headshot percentage, and running win rate over your last games. The rank graph line draws in too. Hover any dot for its value.

Queues: a squad chemistry card with a score out of 100, games and win rate with friends, your best pair and best trio, how many friends you queue with, and when you started queuing together.

Esports: a live and upcoming summary at the top, and each event card shows a countdown such as starts in 20 days or live, ends in 12 days.

Search: a Search button sits at the top of the sidebar. Results are ranked so title matches come first, matched text is highlighted, recent searches show first when the box is empty, friends, journal notes, and saved views are searchable, and a search with no results says so.

Loading: empty pages show shimmer bars instead of plain text, and the tour has steps for Highlights, saved views, and search.

## 1.10.29

Live board: the top bar above the window buttons is gone. Minimise, maximise and close now float small in the top-right corner and brighten on hover, and you can drag the window from the Valvet logo.

Live board: the last-game card is compact now. Details opens the round list and death recap, and the x button dismisses it.

Live board: the recommended agent card shows which role your team still needs, a confidence bar, how often you die first on that map, agents to avoid, and other solid picks, all in the same space.

Live board: when you lock your agent, a small banner confirms your pick, your role, your team's picks and the enemy agents already shown. While a game is running the player with the most kills is marked MVP.

Live board: today's row adds your current win or loss streak and the RR you earned today. Three losses in a row today shows a calm one-line nudge you can hide.

Live board: each map leaves a faint colour tint behind the board, and a bell next to your name lists new saved games and RR changes since you last looked.

New Coach page: weekly goals (wins, headshot average, K/D), a daily journal saved on this PC, tips built from your saved games (opening duels, side split, pistol rounds, weak map, best agent, headshot trend), a headshot sparkline and your best games this act.

New Rivals page: opponents you keep meeting, with your record against them, their usual agent, when you last met and their recent form. Teammates stay in Queues.

Queues: a best-win-rate-together line, plus each duo's best map and when you last played together.

History: four new smart filters (big carry games, sharp aim, overtime games, last 30 days).

Looks and controls: six new theme presets (VCT Red, Sunset, Ocean, Forest, Sakura, Mono), a button to collapse the sidebar into a mini-rail, a motion preview in Settings, a copyable system report, Alt+1-9 to jump between sidebar pages, palette actions for common switches, and a new badge on changelog entries you have not seen.

## 1.10.28

Live board: the recommended agent now ignores agents you have only played once on that map; it needs at least two saved games before it suggests a pick, and if no agent has that it shows nothing.

Live board: today's games row no longer stretches out when you play a lot. It shows your five latest games and a "+N more" button that expands the rest, with "Show fewer" to fold it back.

## 1.10.27

Lineups: there is a new Lineups page in the sidebar under Maps. Pick a map and an agent there and it opens lineupsvalorant.com for that combo, whether or not you are in a game. Your last pick is remembered, and if a match is live it starts on your map and agent.

Live board: the recommended agent card shows the agent picture again. Brimstone, Hush, Waylay, Veto and Miks were missing from the built-in agent art list, so a recommendation for one of them came up with no image; the card now also uses the picture saved with your past games.

## 1.10.26

Session guard: the "take a break" nudge is gone. It no longer pops up during long sessions, and the Session guard block in Settings is removed.

Live board: your own row now shows the same agent portrait behind it as every other player's row, with your accent tint kept on top.

## 1.10.25

Live parties: other players in your match now get party groups even when Riot doesn't expose their party directly. Valvet looks at their recent completed games (the same way tracker overlays do) and groups players on the same team who shared a party in one of them, including your own stack. Solo players stay unmarked, and the result is cached so it doesn't slow live polling.

Live board: your own row no longer borrows the sidebar profile styles, so the name and agent text stay the same size and weight as everyone else's instead of turning pink, spaced out, and boxed.

Live board: party stripes are now the same inset line on every row. Rows no longer get a thick left border that made some rows narrower and shifted their text.

## 1.10.24

Session guard: the loss-streak warning is gone. The nudge now only appears after a long session, and the loss streak setting was removed.

Live: the "Agent pick for <map>" suggestion card now only shows during agent select. Once the game starts it leaves, so the scoreboard is no longer pushed down or clipped.

Days now start at local midnight instead of 6:00 am, so a late-night session counts toward the day it was actually played on. Session and daily stats use the same midnight boundary everywhere, and the related wording in Session and on the website says local midnight.

The top window bar is now just 28px tall and holds only the minimise, maximise, and close buttons at the right edge. The logo wordmark and version text are gone from the bar, while the empty part stays draggable as before.

Live: the explanatory helper text under the live game area is gone, including the party evidence note and the "Stays here until a game is found." line. The queue and party summary lines above it are kept, and a blank line is hidden instead of taking space.

Live parties: players who joined through a party other than your own now get grouped more reliably. Party IDs from the match token used to mark players as already resolved, which skipped Riot's per-player party lookup for everyone else; those unverified IDs are now only used as a fallback when a lookup finds nothing. Lookups that fail with a temporary error are retried on the next poll instead of being cached as empty, and Brazil and Latin America now use the correct Riot shard when looking up parties.

## 1.10.23

Sidebar: every group starts expanded each time Valvet opens, so a stray click can never leave a group hidden after a restart. Folding a group still works while the app is open.

Session: the calendar card now shows a full calendar month with previous and next arrows and a "This month" button instead of a rolling "Last 30 days". Next month stops at the current month.

Settings: Update now has its own About tab together with "Report a bug or send feedback" and the build line, so Backup only holds backup and restore points. The bug-report box explains what to write (what happened and what you expected instead).

Diagnostics: the developer log now records more of what is needed to pinpoint a problem: a sequence number on every line, the app version, OS/architecture and limits at the start, the HTTP method, which outside service was called (a fixed label, never the URL), more app routes and page timings, and front-end events for tab switches, button clicks, page visibility and lifecycle, and failed app requests with status code. Values are still fixed labels or short sanitized text; URLs, headers, bodies, tokens, player names, ids, and match content are still never stored.

Update check: while a new release was still building, the check could pair the next version number from `version.json` with the previous release's download link and checksum. Download and install then reinstalled the version you already had and left the update bar showing. It now waits and says the update isn't ready yet until the release for that version is published, and never takes a link or checksum from a different release. Added tests for that merge and for the `/api/update` POST response in that state.

## 1.10.22

Sidebar groups: folding a group no longer hides the group name. The name stays in the sidebar with a small arrow and a count of the hidden pages, and clicking it again (or pressing Enter on it) opens the group. The page you are on stays visible even if its group is folded, and each group name says what clicking it does.

Tooltips: every tooltip now uses the app's own tooltip style instead of the browser's grey box. This covers sidebar group names, the star and tag buttons on matches, player names, your profile box, the update chip, and the rest. The room card sharing question uses an app-styled card instead of the browser's confirm dialog.

## 1.10.21

Round result marks now follow the team that won each round even after the sides swap at halftime, so History and match details show the right wins and losses. Older saved round packs built before this fix are fetched again from Riot, or have their old marks dropped when Riot isn't available.

Settings: wording across all tabs is shorter and plainer.

Visuals: round marks on History and match details now use gradient win/loss tiles, show a gold dot for planted or defused rounds and a gold ring for a won clutch, and add a small round legend. History cards get faint map art from the local map images, a staggered entrance, and crisp tabular numbers. Daily charts in Records and Profile have gradient areas under each line. Empty lists show a small cat badge. The live board highlights your own row with a soft accent halo. Glass mode blurs less and keeps text more readable. Hovering the thin scroll thumb at the window edge widens it and shows the name of the pane you are scrolling. When Riot provides ultimate status for the live match, the live board shows a small gold ULT badge next to that player. The timeline post keeps its spacing.

Code: saved round packs now carry a parser revision, so a pack written before the side-swap fix is refetched from Riot or has its old round marks dropped instead of showing wrong wins. The update check falls back to the last release it saw when GitHub briefly fails instead of reporting "already up to date". Added tests for round pack revisions, the update fallback cache, and `/api/update` POST responses. CI and Release now fail on unformatted Go files.

## 1.10.20

Check for update and Download and install now show the newest release reliably, including from older builds such as 1.10.17. The release workflow records the built checksum in `version.json` on `main` before it publishes the release, so a new version never sits on GitHub without its checksum, and 1.10.19 and newer still fall back to the release's published checksum if the raw version file is briefly stale.

Settings: native controls follow the chosen accent instead of the browser blue. Pages checkboxes are custom pink checks, select arrows are drawn with the accent so themes change them too, colour swatches and file buttons match, and `accent-color` covers any remaining checkbox, radio, or range.

Release workflow: CI and release workflows use actions/checkout@v7, setup-go@v7, setup-node@v7, and action-gh-release@v3. The checksum step records the built SHA-256 in `version.json` on `main` through the GitHub Contents API with retries and a clear error annotation.

## 1.10.19

Fixed Download and install saying Valvet is already up to date when a newer release exists. The update check now uses the release's published checksum when the raw version file is stale or missing it, and says plainly if an update is not ready yet.

## 1.10.18

The tutorial has a Back button and arrow-key navigation. History stars and tags moved inside an opened game so rows stay compact, with a small mark on starred or tagged games. The Game page wording now names Valorant's own video settings. Live only docs updated.

## 1.10.17

The Game tab now lists Valorant's own video settings with Valorant's names: Material, Texture, Detail, and UI quality are Low/Medium/High, plus resolution, display mode, aspect ratio, frame limits, VSync, Reflex, Multithreaded rendering, Vignette, Bloom, Distortion, Anisotropic filtering, and Improve clarity. Live only hides every page except Live and Settings again, with a Turn off button at the top of Live. What's new shows the notes for the version you updated to, the tutorial is refreshed, and the rank-baseline disclaimer on History is gone.

## 1.10.16

Every dropdown in the app now opens the same dark, pink-accented menu used in Sound settings instead of the grey Windows menu. VCT reminders on the Esports page are off by default and only appear after you tick the box. The README and GitHub Pages site were rewritten in plain customer language, and the screenshots were refreshed (sample match data, real game art).

## 1.10.15

Polish: the Shaders toggle is subtler now: a soft cursor glow, a gentle glow on the selected gun, a quiet sheen on cards and ranks, and fine grain instead of heavy noise. Live only no longer hides the sidebar and redirects you to Live; a banner at the top says it is on and has a Turn off button, while every page stays usable. The Pause lookups in a game setting is removed because nothing used it. The History smart filter is a pink pill that matches the other filters and lights up when a filter is active. The VCT calendar download is gone; the Esports page keeps a single Show VCT reminders checkbox with a clearer label.

## 1.10.14

Esports fix follow-up: the VCT calendar button and the one-day reminder checkbox stay in place when the events list refreshes instead of disappearing, and the reminder text is only shown on the Esports page.

## 1.10.13

Esports cleanup: the VCT event reminder is gone from the Live page. It now lives on the Esports page beside the Add VCT calendar button, and both controls are compact pink pills and a custom pink checkbox that match the app instead of the browser's blue link and plain checkbox.

## 1.10.12

Rank and match tools: a rank-up planner shows RR to the next tier, games needed at your recent pace, a per-game RR log beside the RR graph, and the weekly goal meter. History compares HS%, ACS, K/D and win rate against static baselines for your rank ("Top X% for Gold"). Match cards take a star and free-form tags, the search box matches tags and notes, and a smart filter narrows to wins, losses, close games, stomps, starred, tagged, this week, or games with a friend. History loads 40 matches at a time with Show more.

In-game help: agent select suggests your best agent for the current map from saved act stats with the reason, plus two alternatives. A session guard nudges you after a long session or loss streak, offers a 10-minute break timer, and stays quiet during quiet hours. VCT events export to an .ics calendar and upcoming or live events show a reminder on Live.

Review and data: the screenshot import card has a Read screenshot (OCR) button that uses Windows built-in OCR on this PC to prefill map, agent, result and stats (with manual fallback elsewhere). Each match has a review workspace with notes, per-round markers, matching screenshot entries and scrim rows, copyable and exportable as Markdown. Saved matches and settings get automatic restore points every 30 minutes (newest 12 kept) with one-click restore, a safety snapshot, and Undo. Encrypted folder sync writes a passphrase-encrypted file to a folder you pick and merges matches and settings both ways. Outbound webhooks post JSON on match found, match ended, and rank change.

Shell and look: Ctrl+K opens a command palette for pages, players, maps, matches, tags and settings. Sidebar groups fold on click; Edit sidebar pins and reorders pages. The onboarding tour now opens as a 6-step Quick start with chapter buttons; the full tour stays under Help. Settings has a search box and a per-tab Reset this tab button. Charts use theme tokens with a legend and keyboard/mouse tooltips; round scrubbers are keyboard-accessible with Home/End; placeholder skeleton rows show while pages load; compact density is optional. Streamer mode (Ctrl+Shift+S) blurs Riot IDs and notes on screen and in the overlay, and the overlay gained compact and score-only layouts. Full UI strings support Spanish, French, German, and Portuguese (Brazil) with localized dates and numbers. New backend routes: `/api/esports/calendar.ics`, `/api/ocr`, `/api/webhooks`, `/api/backups`, `/api/sync`.

## 1.10.11

Maintenance: dead Go helpers are gone, and the Windows target now runs staticcheck with U1000 so unused code fails the gate. Large Go files were split into topical files. Internal Velvet names were renamed to Valvet; legacy Velvet paths are only read to migrate old installs. A script-bundle freshness check (`node js/build.mjs --check`) runs with the Go tests. The app got a pass on form labels, focus-visible outlines, reduced motion, tab roles, and a language choice with localised date and number formatting.

Storage: Settings → Backup and feedback now shows one storage list with per-category sizes and Clear buttons for cache, artwork, diagnostics, and pictures, while keeping history, settings, replays, media, and logs. The replay archive now has a size cap (1/2/4/8 GB, default 4) and an age limit (30/90/180 days, default 90), a Prune now button, and a shortcut to open the replay folder.

Local API security: the per-install token can be rotated from Settings → Backup and feedback → Access token or `POST /api/token`. Rotation writes a new secret to `api.token` and updates the live guard and cookie; old tokens stop working immediately. `docs/api.md` explains what the token is for.

Session and friends: the Session page can copy a day's recap as JSON or CSV and shows a weekly digest (this week versus last week: games, win rate, K/D, top agent, most-played map). Friends can be pinned as a duo: the pinned player sorts first in lobby and friend lists, appears at the top of History, and can be filtered to only their games. Press `?` for a keyboard shortcuts overlay.

Parser tests: Riot JSON and log parsers have golden fixtures plus table tests, and the lockfile, chat participant, name, region/version, and presence decoders have fuzz targets. Fuzzing fixed an empty-region acceptance in `parseRegion` and a non-ASCII log slicing panic in `parseClientVersion`.

## 1.10.10

Local HTTP routes are split into per-domain route files and `read()` now runs as named phases (Riot Client session, lobby, live match, snapshot) with the same output.

The frontend is assembled from `js/manifest.json` into one `app.js` bundle by `js/build.mjs` (run before builds and checked in CI). A small i18n stub adds en-GB/en-US formatting helpers and a nav strings table.

Archived replays are pruned after 90 days and kept under a 4 GB total cap. Sidebar tabs now expose tablist/tab/tabpanel roles, arrow/Home/End keys, a polite live region for tab changes, and a global reduced-motion rule.

## 1.10.9

Updates are verified against a SHA-256 checksum in `version.json` before the installed binary is replaced; releases without a matching checksum are refused. Tag pushes now build, verify, and publish the GitHub Release automatically, with the checksum written back to `version.json`.

The local API requires a per-install token, checks Host and Origin, enforces small JSON limits on every JSON body including buy, loadout and launch, sniffs uploaded media, and sends CSP and related security headers. The system-browser open allowlist now matches exact hosts and path shapes, including esports and lineup links. Riot's local self-signed transport is loopback-only in one shared helper.

Live party evidence now tracks which source established each group (match, presence, local, saved, archive, lookup) and shows per-source player counts in the live footnote and in diagnostics capture events. The room card asks for confirmation before the first post to the public ntfy relay. WebM clips are saved with a real `.webm` extension when ffmpeg is unavailable. Diagnostics files older than 30 days are pruned on capture start, and `valvet.log` rotates at 256 KiB. The broadcast overlay stops polling while hidden. The Go module is renamed to `valvet` and `golang.org/x/sys` is updated. Adds CI (vet, tests, race, staticcheck, govulncheck, frontend checks), dependabot, a frontend load-order smoke test, updater merge tests, and `docs/api.md`. README and in-app text describe live party evidence accurately. Adds an MIT licence and backfills this changelog.

## 1.10.8

Fixes live party groups not showing in matches. Restores nested presence party parsing, local party lookups, saved same-match party evidence, and resolves the session region before lobby party lookups. Backend only; no visual changes.

## 1.10.7

Live party labels now use party IDs from current Valorant presence and the current party roster, matched only against active-match players. Current-party lookups remain for other active participants. Lookup and presence results do not alter saved history party evidence.

## 1.10.6

Live party groups now resolve from authenticated current-party responses for players in the active match, with bounded parallel requests and match-scoped caching. Match history continues using its own saved evidence; unavailable or ungrouped live responses remain unknown.

## 1.10.5

Fixes live party labels by preserving explicit party IDs embedded in Riot's active-match TeamMatchToken. This remains based solely on current live match data; no historical match party inference is used. Also improves Your lobby membership when current presence omits your party ID.

## 1.10.4

Improves live lobby presence parsing and resolves your active party from Riot's current-party response when presence omits it. Live match party badges remain based on explicit active-match roster data; history is not used as a fallback.

## 1.10.3

Fixes live Valorant lobby membership when a friend is present in multiple games and preserves party-roster members missing from presence results.

## 1.10.2

Restores live party labels for the partyID field casing and resolves missing live player names through the authorized Riot name service.

## 1.10.1

Tightens live party-ID parsing to explicit match evidence and adds privacy-safe upstream endpoint categories to diagnostics.

## 1.10.0

Records adds local trends, patch comparisons, practice goals, and data tools. History keeps HBL and ACS readable. Optional developer diagnostics capture redacted timing and error metadata for up to 20 minutes.

## 1.9.33

The updater reports the installed release version correctly. Expanded match scoreboards keep party labels from saved match history.

## 1.9.32

Expanded match scoreboards keep party labels from saved match history.

## 1.9.31

Sound menus close consistently and quiet-hours controls align. Expanded match details use a compact, stable scoreboard. Customer docs clarify live party limits and current features.

## 1.9.30

Session time and Seen use fresh activity. Live party labels use only active-match evidence. Adds a session calendar, match details, post-game insights, polling presets, alert profiles, and accessibility controls.

## 1.9.29

Settings shows live refresh diagnostics. Release builds run Go and JavaScript checks. Keyboard focus is easier to see.

## 1.9.28

The offline view shows only offline friends. What's new shows only the latest release and scrolls when needed.

## 1.9.27

Offline friends have their own section. Live match polling and lookups are lighter to reduce gameplay lag.

## 1.9.26

First time: ValvetSetup.exe. After that, the pink bar.

The tutorial shows an example lobby until a real match starts. The replay file list is gone. A friend's eDPI sits next to yours.

## 1.9.25

First time: ValvetSetup.exe. After that, the pink bar.

Ranked agent select shows a short note from the last five games. Custom and Premier lobbies show map win rates. The act poster saves rank start, rank end, and the most played duo. Replays group by map and score. Session time is the length of the games.

## 1.9.24

Session time counts the full length of today's games.

## 1.9.23

Live ranks and every party load together, without waiting on each other.

## 1.9.22

The after-game card is cleaned up. Mute is no longer on it.

## 1.9.21

Live board uses the history bubbles, with current rank, peak, and parties.

## 1.9.20

The live board is the 1.8.23 one again.

## 1.9.19

A live game leaves the waiting screen and shows the lobby.

## 1.9.18

A found match leaves the waiting screen and opens the live lobby.

## 1.9.17

The live lobby stays on screen when a match is found.

## 1.9.0

Play the round draws the kill lines again, with a glow on yours.
History stats are one short strip. Empty numbers stay off.
Bundles use the same cards as the store. Heat on the map is lighter.
Your share id stays hidden until you show it.
Each round video is its own file. Older clips are gathered into Videos\Valvet.

## 1.8.44

Parties are a colored line. Shots split into head, body, and legs.
The last act stays in its own folder. A penalty shows the minutes left.
The update check keeps the pink bar up if GitHub is slow to answer.

## 1.8.43

History filters use the dark menu. A name in the search finds that player's games.
Each map shows attack and defense under the minimap. Two players can sit side by side.
A bundle says how many pieces you own. The other team's agents copy as one line.
Drop an mp3 on a sound row. Clutches split into 1v1, 1v2, and 1v3.
Backup is one file: settings, watch list, wishes, crosshairs, and sounds.
Parties, names, and the live board stay on when stat lookups are paused.
The updater still reads the public version file.

## 1.8.42

History shows Win or Loss, and the cat, instead of an empty mark.
A clutch is only a round you were last alive. A lost one says Died.
The daily line is gone. Parties stay on during a match even if lookups are paused.
The wish button sits under the price.
