// League probe: the Valorant/League switch flips Valvet into LOLVET — logo,
// palette, League tabs fed by /api/league/state — and back again.
const { launch, BASE, check, summary, clean } = require('./harness.cjs');
const mock = require('./fixture.cjs');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
  await page.addInitScript(() => {
    window.clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    localStorage.setItem('valvet-tour', 'done'); localStorage.setItem('valvet-notes', '999'); localStorage.setItem('valvet-devmode', 'on');
    // Start every run on Valvet, but leave the saved game mode alone across the reload check.
    if (!sessionStorage.getItem('lol-probe-seen')) { sessionStorage.setItem('lol-probe-seen', '1'); localStorage.removeItem('valvet-game'); localStorage.removeItem('valvet-lol-tab'); }
  });
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  const lol = {
    ok: true, phase: 'ChampSelect', phaseLabel: 'Champion select', queueId: 2400, queue: 'ARAM: Mayhem', gameMode: 'KIWI', map: 'Howling Abyss', modeLabel: 'Mayhem',
    you: { name: 'Mira', tag: 'cat', level: 212 },
    champSelect: { localCell: 1, timer: 21, myPick: 'Ahri', locked: false,
      myTeam: [{ champion: 'Ahri', name: 'Mira', position: 'Mid', local: true, picking: true }, { champion: '', name: 'Kai', picking: true }, { champion: 'Ornn', name: 'Rin' }],
      enemies: [], bench: ['Ashe', 'Ornn'] },
    history: [
      { id: 9001, at: Date.now() - 3600000, duration: 1320, queue: 'ARAM: Mayhem', champion: 'Ahri', kills: 7, deaths: 4, assists: 15, win: true, players: [{ champion: 'Ahri', name: 'Mira', local: true, team: 100, kills: 7, deaths: 4, assists: 15 }, { champion: 'Ashe', name: 'Kai', team: 100, kills: 3, deaths: 6, assists: 9 }] },
      { id: 9002, at: Date.now() - 7200000, duration: 1100, queue: 'ARAM', champion: 'Ashe', kills: 2, deaths: 8, assists: 10, win: false, players: [] },
    ],
    stats: { games: 2, wins: 1, winRate: 50, kda: 2.1, form: 'WL', streak: 'L', streakN: 1,
      champions: [{ championId: 103, champion: 'Ahri', games: 1, wins: 1, winRate: 100, kda: 5.5, roles: ['MAGE'] }, { championId: 22, champion: 'Ashe', games: 1, wins: 0, winRate: 0, kda: 1.5, roles: ['MARKSMAN'] }],
      modes: [{ mode: 'ARAM: Mayhem', games: 1, wins: 1, winRate: 100 }, { mode: 'ARAM', games: 1, wins: 0, winRate: 0 }] },
    insights: [{ title: 'Best pick: Ahri', detail: '100% wins in 1 game', tone: 'good' }],
    suggest: [{ championId: 79, champion: 'Ornn', reason: 'Your team has no tank yet', winRate: 0, games: 0 }],
  };
  const ago = (ms) => Date.now() - ms;
  Object.assign(lol, {
    friendsOnline: 2,
    presenceAt: new Date().toISOString(), presenceFresh: true,
    friends: [
      { puuid: 'p-40', name: 'Kai', tag: 'mid', online: true, inGame: true, game: 'ingame', gameLabel: 'In game · ARAM: Mayhem · Ornn', status: 'climbing', queue: 'ARAM: Mayhem', rank: 'Gold II', lp: 42, level: 180, lastSeen: 0 },
      { puuid: 'p-41', name: 'Rin', tag: 'sup', online: true, game: 'lobby', gameLabel: 'In lobby · ARAM', status: '', level: 305 },
      { puuid: 'p-42', name: 'OldPal', tag: 'x', online: false, lastSeen: ago(86400000), status: 'back later' },
    ],
    ranked: { entries: [{ queue: 'RANKED_SOLO_5x5', label: 'Solo/Duo', tier: 'PLATINUM', division: 'II', lp: 64, wins: 41, losses: 33, winRate: 55, hotStreak: true }], topQueue: 'RANKED_SOLO_5x5', topTier: 'PLATINUM', topDivision: 'II', topLp: 64, peakTier: 'DIAMOND', peakDivision: 'IV' },
    lpLog: [{ at: ago(600000), queue: 'RANKED_SOLO_5x5', label: 'Solo/Duo', tier: 'PLATINUM', division: 'II', lp: 64, delta: 21, text: '+21 LP' }],
    masteries: [{ championId: 103, champion: 'Ahri', level: 9, points: 184300, grade: 'S+' }],
    rivals: [{ key: 'puuid:r1', name: 'Nemesis', tag: 'euw', games: 3, wins: 1, losses: 2, champion: 'Yasuo', lastAt: ago(3600000) }],
    clutches: [{ matchId: 9001, at: ago(3600000), champion: 'Ahri', championId: 103, kind: 'carry', title: 'Carried the team', detail: '7/4/15 · 71% kill share · 22 min · Won', win: true, kills: 7, deaths: 4, assists: 15 }],
    highlights: [{ id: 'multi:9001', matchId: 9001, at: ago(3600000), kind: 'multi', title: 'Triple kill on Ahri', detail: 'Won · 22 min', champion: 'Ahri', championId: 103, win: true, score: 45 }],
    records: [{ label: 'Most kills in a game', value: '7', detail: '7/4/15', champion: 'Ahri', championId: 103 }],
    watch: [
      { key: 'puuid:k1', name: 'Kai', tag: 'mid', source: 'friend', online: true, inGame: true, queue: 'ARAM: Mayhem', game: 'In game', rank: 'Gold II', lp: 42, delta: 21, peakLp: 80, changes: [{ at: ago(300000), kind: 'lp', text: 'Gained 21 LP (now 42)', delta: 21 }, { at: ago(900000), kind: 'name', text: 'Name changed from OldKai#mid to Kai#mid' }] },
      { key: 'name:oldpal#x', name: 'OldPal', tag: 'x', source: 'unfriended', changes: [{ at: ago(7200000), kind: 'unfriended', text: 'OldPal is no longer on your friends list' }] },
    ],
    queues: [
      { id: 2400, name: 'ARAM: Mayhem', description: 'Chaos on the Howling Abyss.', availability: 'Available', aramLike: true, map: 'Howling Abyss', teamSize: 5, type: 'KIWI' },
      { id: 450, name: 'ARAM', description: 'One lane, no retreat.', availability: 'Available', aramLike: true, map: 'Howling Abyss', teamSize: 5 },
      { id: 420, name: 'Ranked Solo/Duo', description: 'Climb the ladder.', availability: 'Available', ranked: true, map: "Summoner's Rift", teamSize: 5 },
    ],
  });
  lol.history[0].players.push({ champion: 'Yasuo', name: 'Nemesis', tag: 'euw', team: 200, kills: 5, deaths: 6, assists: 4 }, { champion: 'Lux', name: 'FoeTwo', team: 200, kills: 2, deaths: 5, assists: 7 });
  lol.history[0].queueId = 2400; lol.history[0].damage = 27800; lol.history[0].cs = 42; lol.history[0].vision = 19; lol.history[0].tripleKills = 1; lol.history[0].spree = 5; lol.history[0].firstBlood = true;
  const feeds = {
    patches: [{ title: 'League of Legends Patch 26.24 Notes', blurb: 'Balance changes and fixes.', date: 'Dec 9, 2026', category: 'Game Updates', url: 'https://www.leagueoflegends.com/en-us/news/game-updates/patch-26-24-notes/', kind: 'patch' }],
    news: [{ title: 'Dev: Ranked Rush', blurb: 'A look at the new ranked cadence.', date: 'Dec 7, 2026', category: 'Dev', url: 'https://www.leagueoflegends.com/en-us/news/dev/ranked-rush/', kind: 'news' }],
    esports: [{ title: 'Red Bull League of Its Own: Tune In Now!', blurb: 'Tune in.', date: 'Dec 5, 2026', category: 'Esports', url: 'https://www.leagueoflegends.com/en-us/news/esports/red-bull/', kind: 'esports' }],
    at: new Date().toISOString(),
  };
  const store = {
    ok: true, rp: 1350, blueEssence: 48210, orangeEssence: 900, mythicEssence: 10, chests: 3, keys: 1, skinPerms: 4, champPerms: 12, eventTokens: 250, championBlue: 3200,
    sales: [{ id: 103000, name: 'Goth Annie', champion: 'Annie', kind: 'CHAMPION_SKIN', price: 675, discount: 50, tile: '' }],
    loot: [{ name: 'Hextech Chest', type: 'CHEST', count: 3 }, { name: 'Mystery Skin', type: 'SKIN_RENTAL', count: 1 }],
  };
  const collection = {
    ok: true, ownedChamps: 41, totalChamps: 171, ownedSkins: 1, totalSkins: 1500,
    champions: [
      { id: 103, name: 'Ahri', title: 'the Nine-Tailed Fox', roles: ['MAGE'], owned: true, mastery: 9, points: 184300, skinsOwned: 1 },
      { id: 22, name: 'Ashe', title: 'the Frost Archer', roles: ['MARKSMAN'], owned: false, freeToPlay: true },
      { id: 79, name: 'Ornn', title: 'The Fire below the Mountain', roles: ['TANK'], owned: false },
    ],
    skins: [{ id: 103002, championId: 103, champion: 'Ahri', name: 'Dynasty Ahri', tile: '' }],
    runePages: [{ id: 1, name: 'Ahri Mid', primary: 'Domination', secondary: 'Inspiration', current: true, runes: ['Electrocute'] }],
  };
  const clash = { ok: true, enabled: true, banned: false, tier: 2, tickets: 1, primary: 'Mid', secondary: 'Bot', tournamentIds: ['t1'], summary: 'Checked into a Clash tournament' };
  const champs = { ok: true, version: '16.24.1', source: 'ddragon', champions: [
    { id: 103, key: 'Ahri', name: 'Ahri', title: 'the Nine-Tailed Fox', blurb: 'A vastaya who can reshape raw magical energy.', roles: ['MAGE', 'ASSASSIN'], difficulty: 5, image: '/api/league/champimg?p=Ahri.png', mastery: 9, owned: true },
    { id: 22, key: 'Ashe', name: 'Ashe', title: 'the Frost Archer', blurb: 'Ice-born archer.', roles: ['MARKSMAN', 'SUPPORT'], difficulty: 4, image: '/api/league/champimg?p=Ashe.png', freeToPlay: true },
    { id: 79, key: 'Ornn', name: 'Ornn', title: 'The Fire below the Mountain', blurb: 'Forged in fire.', roles: ['TANK'], difficulty: 9, image: '/api/league/champimg?p=Ornn.png' },
  ] };
  const build = { championId: 103, champion: 'Ahri', games: 1, wins: 1, winRate: 100, coreCost: 2750, core: [{ id: 6655, name: "Luden's Companion", count: 1, total: 2750, desc: 'Ability power and mana: your abilities deal more damage.' }], starters: [], boots: [{ id: 3020, name: 'Boots of Speed', count: 1, total: 1100 }], trinkets: [], note: '' };
  const state = mock.mkState('Menu');
  const closed = { ok: false, error: 'League client is not open', history: [], stats: { games: 0, champions: [], modes: [] }, you: {}, friends: [], watch: [], queues: [], ranked: { entries: [] } };
  // Only the Riot Client is open: League is closed, presence still arrives.
  const riotOnly = {
    ok: false, riotClient: true, friendsFrom: 'riot', error: 'League client is not open',
    history: lol.history, stats: lol.stats, you: {},
    friendsOnline: 2,
    friends: [
      { puuid: 'p-98', name: 'Kai', tag: 'mid', online: true, inGame: true, game: 'ingame', gameLabel: 'In game · Ranked Solo · Ahri', queue: 'Ranked Solo', level: 180, lastSeen: 0 },
      { puuid: 'p-99', name: 'Rin', tag: 'sup', online: true, game: 'outofgame', gameLabel: 'Online', lastSeen: 0 },
      { puuid: 'p-100', name: 'OldPal', tag: 'x', online: false, lastSeen: ago(86400000) },
    ],
    watch: [], rivals: [], ranked: { entries: [] }, queues: [],
  };
  // League open, sitting in the client with no game: the Live tab should idle.
  const idle = {
    ok: true, phase: 'None', phaseLabel: 'None', friendsFrom: 'league', you: lol.you,
    history: lol.history, stats: lol.stats, friends: lol.friends, friendsOnline: lol.friendsOnline,
    watch: [], rivals: [], ranked: { entries: [] }, queues: lol.queues,
  };
  let closedNow = false;
  let riotNow = false;
  let idleNow = false;
  await page.route('**/api/**', (r) => {
    const u = r.request().url();
    if (/\/api\/art\?/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"></svg>' });
    if (/\/api\/league\/state/.test(u)) return json(r, idleNow ? idle : (riotNow ? riotOnly : (closedNow ? closed : lol)));
    if (/\/api\/league\/history/.test(u)) return json(r, { matches: [], stats: { games: 0, champions: [], modes: [] } });
    if (/\/api\/league\/feeds/.test(u)) return json(r, feeds);
    if (/\/api\/league\/store/.test(u)) return json(r, store);
    if (/\/api\/league\/collection/.test(u)) return json(r, collection);
    if (/\/api\/league\/clash/.test(u)) return json(r, clash);
    if (/\/api\/league\/champions/.test(u)) return json(r, champs);
    if (/\/api\/league\/champimg/.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') });
    if (/\/api\/league\/build/.test(u)) {
      const fam = (u.match(/[?&]family=([^&]+)/) || [])[1] || 'all';
      if (fam !== 'all' && fam !== 'aram') return json(r, { championId: 103, champion: 'Ahri', games: 0, wins: 0, winRate: 0, core: [], starters: [], boots: [], note: 'No saved ' + fam + ' games on Ahri yet.' });
      return json(r, build);
    }
    if (/\/api\/league\/asset/.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from([0x89, 0x50, 0x4e, 0x47]) });
    if (/\/api\/state/.test(u)) return json(r, state);
    if (/\/api\/history/.test(u)) return json(r, { matches: mock.historyRows });
    if (/\/api\/rr/.test(u)) return json(r, mock.rr);
    return json(r, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [] });
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });

  const before = await page.evaluate(() => {
    const cs = getComputedStyle(document.getElementById('pane-settings'));
    return { sw: !!document.getElementById('game-switch'), word: clean(document.querySelector('.logo .word').textContent), lolNavHidden: document.getElementById('lol-nav').hidden,
      pal: { accent: cs.getPropertyValue('--accent').trim(), panel: cs.getPropertyValue('--panel').trim(), ink: cs.getPropertyValue('--ink').trim(), bodyBg: getComputedStyle(document.body).backgroundColor } };
  });
  check('switch is in the sidebar, app starts on VALVET', before.sw && before.word === 'VALVET' && before.lolNavHidden);

  await page.evaluate(() => document.getElementById('game-switch').click());
  await page.waitForTimeout(900);
  const after = await page.evaluate(() => ({
    game: document.body.getAttribute('data-game'), word: clean(document.querySelector('.logo .word').textContent), img: document.querySelector('.logo img').getAttribute('src'),
    lolNavHidden: document.getElementById('lol-nav').hidden, valNavShown: getComputedStyle(document.querySelector('nav.nav')).display,
    pane: !document.getElementById('pane-live').hidden, live: clean(document.getElementById('status').textContent + ' ' + document.getElementById('board').textContent).slice(0, 500), match: document.getElementById('pane-live').classList.contains('match'),
    you: clean(document.getElementById('you-name').textContent), title: document.title,
  }));
  check('click flips branding to LOLVET', after.game === 'lol' && after.word === 'LOLVET' && /mark-lol\.svg/.test(after.img) && after.title.startsWith('LOLVET'), JSON.stringify({ w: after.word, img: after.img, t: after.title }));
  check('League nav shown, Valvet nav hidden, League pane shown', after.lolNavHidden === false && after.valNavShown === 'none' && after.pane === true);
  check('live shows Mayhem, champion select, pick helper', after.match && /Mayhem/.test(after.live) && /Champion select/.test(after.live) && /Your pick: Ahri/.test(after.live) && /Ornn/.test(after.live) && /no tank/.test(after.live), after.live.slice(0, 260));
  check('sidebar identity is the summoner', /Mira#cat/.test(after.you), after.you);

  // Settings follows the active game: in League mode it uses the League
  // palette, while Valvet mode keeps Valvet's own pink.
  await page.evaluate(() => document.getElementById('tab-settings').click());
  await page.waitForTimeout(500);
  const palLol = await page.evaluate(() => {
    const cs = getComputedStyle(document.getElementById('pane-settings'));
    return { accent: cs.getPropertyValue('--accent').trim(), panel: cs.getPropertyValue('--panel').trim(), ink: cs.getPropertyValue('--ink').trim(), bodyBg: getComputedStyle(document.body).backgroundColor };
  });
  const setCards = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#pane-settings .set-card')].filter((c) => !c.hidden);
    const sw = document.querySelector('#pane-settings .set-switch button.on');
    return { n: cards.length, swColor: sw ? getComputedStyle(sw).backgroundColor : '', panel: cards[0] ? getComputedStyle(cards[0]).backgroundColor : '' };
  });
  check('Settings uses the League palette in League mode', before.pal.accent === '#ff5fa2' && palLol.accent === '#c8aa6e' && palLol.bodyBg === 'rgb(10, 16, 23)' && setCards.n > 0, JSON.stringify({ before: before.pal, lol: palLol, sw: setCards.swColor, panel: setCards.panel }));
  if (setCards.swColor && /255, 95, 162/.test(setCards.swColor)) check('Settings switches use the League accent in League mode', false, setCards.swColor);
  await page.evaluate(() => window.LOLVET.show('live'));
  await page.waitForTimeout(500);

  await page.evaluate(() => document.getElementById('loltab-history').click());
  await page.waitForTimeout(600);
  // History is Valvet's own #pane-history with its own match cards.
  const hist = await page.evaluate(() => {
    const pane = document.getElementById('pane-history');
    return { shown: !pane.hidden, cards: pane.querySelectorAll('#recent .game').length, text: clean(pane.querySelector('#recent').textContent).slice(0, 600), score: clean((pane.querySelector('#recent .game .score, #recent .game .line') || {}).textContent), wl: [...pane.querySelectorAll('#recent .game .wl')].map((n) => clean(n.textContent)) };
  });
  check('history lists saved games with Valvet\'s own History page', hist.shown && hist.cards === 2 && /Mira/.test(hist.text) && /Kai/.test(hist.text) && /Ahri/.test(hist.text) && hist.wl.join(',') === 'Win,Loss' && hist.score === '10Blue–7Red', hist.text.slice(0, 200) + ' | ' + hist.score);
  await page.evaluate(() => document.querySelector('#recent .game .match').click());
  await page.waitForTimeout(450);
  const det = await page.evaluate(() => { const d = document.querySelector('#recent .game.expanded .game-details'); return { open: !!d, text: clean(d ? d.textContent : ''), rows: d ? d.querySelectorAll('.boardline:not(.head)').length : 0, faces: d ? d.querySelectorAll('.boardline:not(.head) img').length : 0 }; });
  check('history card expands to Valvet\'s scoreboard', det.open && det.rows === 4 && det.faces === 4 && /Nemesis/.test(det.text) && /Kai/.test(det.text) && /KDA/.test(det.text) && /Mira/.test(det.text), det.text.slice(0, 200));

  await page.evaluate(() => document.getElementById('loltab-champions').click()); await page.waitForTimeout(700);
  const ch = await page.evaluate(() => ({ text: clean(document.getElementById('lol-champions').textContent), cards: document.querySelectorAll('#lol-champions .lol-champ-pick').length, img: !!document.querySelector('#lol-champions .lol-champ-pick[data-champ="103"] img') }));
  check('champions: every champion from Data Dragon as Agents-style cards with the pool numbers', ch.cards === 3 && /Ahri/.test(ch.text) && /Ashe/.test(ch.text) && /Ornn/.test(ch.text) && /100%/.test(ch.text) && /MAGE · ASSASSIN/.test(ch.text) && ch.img, ch.text.slice(0, 200));
  await page.evaluate(() => document.getElementById('loltab-coach').click()); await page.waitForTimeout(400);
  const co = await page.evaluate(() => ({ shown: !document.getElementById('pane-coach').hidden, text: clean(document.getElementById('pane-coach').textContent), goals: document.querySelectorAll('#coach .goal, #coach .coach-goal, #coach li').length }));
  check('coach is Valvet\'s own Coach page with League games', co.shown && /Coach/.test(co.text) && /Your week at a glance/.test(co.text) && /Best game: 7 kills/.test(co.text) && /as Ahri/.test(co.text) && /Goals/.test(co.text) && /Win 5 games/.test(co.text) && /Journal/.test(co.text), co.text.slice(0, 260));
  await page.evaluate(() => document.getElementById('loltab-profile').click()); await page.waitForTimeout(400);
  const pr = await page.evaluate(() => clean(document.getElementById('lol-profile').textContent));
  check('profile shows summoner and stats', /Mira#cat/.test(pr) && /Summoner level 212/.test(pr) && /Most played champion/.test(pr), pr.slice(0, 160));

  // ---- the extra League tabs ----
  const SHARED = { live: 'pane-live', friends: 'pane-friends', seen: 'pane-seen', history: 'pane-history', records: 'pane-records', highlights: 'pane-highlights', clutches: 'pane-clutches', coach: 'pane-coach', rivals: 'pane-rivals', queues: 'pane-queues' };
  const tabText = async (name, wait) => { await page.evaluate((t) => document.getElementById('loltab-' + t).click(), name); await page.waitForTimeout(wait || 450); return page.evaluate(([t, sharedId]) => { const pane = document.getElementById(sharedId || ('pane-lol-' + t)); const body = sharedId ? pane : document.getElementById('lol-' + t); return { shown: !pane.hidden, text: clean(body.textContent), html: body.innerHTML }; }, [name, SHARED[name] || '']); };

  await page.evaluate(() => document.getElementById('loltab-friends').click());
  await page.waitForTimeout(450);
  const fr = await page.evaluate(() => ({
    shown: !document.getElementById('pane-friends').hidden,
    liveHidden: document.getElementById('pane-live').hidden,
    text: clean(document.getElementById('pane-friends').textContent),
    cards: document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard').length,
    pills: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard .pill')].map((n) => clean(n.textContent)),
    bands: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) h2')].map((n) => clean(n.textContent)),
    titles: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard b')].map((n) => n.title),
  }));
  check('friends: Valvet Friends page, League card with in-game queue, champion and rank', fr.shown && fr.liveHidden && /In game/.test(fr.text) && /ARAM: Mayhem · Ornn/.test(fr.text) && /Gold II · 42 LP/.test(fr.text) && fr.cards === 2 && fr.pills.includes('In game') && fr.pills.includes('In lobby') && fr.bands.some((b) => /^League · 2 · /.test(b)) && fr.titles.includes('Kai#mid') && /Online/.test(fr.text), JSON.stringify({ cards: fr.cards, pills: fr.pills, bands: fr.bands, titles: fr.titles }).slice(0, 300));
  await page.evaluate(() => document.getElementById('friends-offline').click());
  await page.waitForTimeout(300);
  const frOff = await page.evaluate(() => ({ text: clean(document.getElementById('pane-friends').textContent), titles: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard b')].map((n) => n.title) }));
  check('friends: Offline switch narrows to offline people', frOff.titles.includes('OldPal#x') && !frOff.titles.includes('Kai#mid') && /Offline · 1/.test(frOff.text), JSON.stringify(frOff).slice(0, 200));
  await page.evaluate(() => document.getElementById('friends-online').click());
  await page.waitForTimeout(250);

  // Seen tab: Valvet's own Seen page (orbs for Right now / AFK / Last seen)
  // fed by League presence and the last-seen book it stamps.
  await page.evaluate(() => document.getElementById('loltab-seen').click());
  await page.waitForTimeout(450);
  const sn = await page.evaluate(() => ({ shown: !document.getElementById('pane-seen').hidden, text: clean(document.getElementById('pane-seen').textContent), orbs: document.querySelectorAll('#pane-seen .seen-orb').length, heads: [...document.querySelectorAll('#pane-seen .seen-split h2')].map((n) => clean(n.textContent)), live: document.querySelectorAll('#pane-seen .seen-orb.live').length }));
  check('seen: Valvet Seen page with orbs for right now and a fresh presence note', sn.shown && /Seen/.test(sn.text) && /Right now/.test(sn.text) && /Kai/.test(sn.text) && /Client presence updated/.test(sn.text) && sn.orbs >= 2 && sn.heads.includes('Right now') && !/Mobile Mia/.test(sn.text), JSON.stringify({ orbs: sn.orbs, heads: sn.heads, live: sn.live }) + sn.text.slice(0, 200));

  // Rin goes offline: the next fresh presence read moves her to Last seen.
  await page.evaluate(() => window.LOLVET.show('friends')); await page.waitForTimeout(300);
  lol.friends[1].online = false; lol.friends[1].game = 'outofgame'; lol.friends[1].state = 'Offline';
  lol.presenceAt = new Date().toISOString();
  await page.evaluate(() => window.LOLVET.show('seen')); await page.waitForTimeout(600);
  const snOff = await page.evaluate(() => ({ text: clean(document.getElementById('pane-seen').textContent), heads: [...document.querySelectorAll('#pane-seen .seen-split h2')].map((n) => clean(n.textContent)), last: clean((document.querySelector('#pane-seen .seen-split section:last-child') || {}).textContent || '') }));
  check('seen: a friend who goes offline moves to Last seen', snOff.heads.includes('Last seen') && /Rin/.test(snOff.last) && /Was League/.test(snOff.last), JSON.stringify(snOff.heads) + ' | ' + snOff.last.slice(0, 120));
  lol.friends[1].online = true; lol.friends[1].game = 'lobby'; delete lol.friends[1].state;
  await page.evaluate(() => window.LOLVET.show('friends')); await page.waitForTimeout(300);

  const wt = await tabText('watch');
  check('watch: LP change, name change and unfriended note', wt.shown && /Kai#mid/.test(wt.text) && /Gained 21 LP \(now 42\)/.test(wt.text) && /Name changed from OldKai#mid to Kai#mid/.test(wt.text) && /Unfriended — still watched/.test(wt.text) && /\+21 LP/.test(wt.text), wt.text.slice(0, 260));

  const qu = await tabText('queues');
  check('queues: Valvet\'s own Queues page lists the friends you queued with', qu.shown && /duo-card/.test(qu.html) && /Most games together/.test(qu.text) && /Kai/.test(qu.text) && /1 game together|1 game/.test(qu.text), qu.text.slice(0, 240));

  const rc = await tabText('records');
  check('records: Valvet\'s own Records page from League games', rc.shown && /Record/.test(rc.text) && /Best game/.test(rc.text) && /1–0/.test(rc.text) && /Ahri/.test(rc.text) && /1 game · 1W · 0L/.test(rc.text) && /Your agent and map splits/.test(rc.text), rc.text.slice(0, 240));

  const hl = await tabText('highlights');
  check('highlights: Valvet\'s own Highlights page from League games', hl.shown && /Best games/.test(hl.text) && /Most kills in a game/.test(hl.text) && /Ahri/.test(hl.text) && /7\/4/.test(hl.text) && /1.75 K\/D/.test(hl.text) && /Best win streak/.test(hl.text), hl.text.slice(0, 240));

  const cl = await tabText('clutches');
  check('clutches: Valvet\'s own Clutches page (round-based, empty state without round details)', cl.shown && /Clutches/.test(cl.text) && (/clutch-row/.test(cl.html) || /1vX rounds show up after the next games/.test(cl.text)), cl.text.slice(0, 220));

  const rv = await tabText('rivals');
  check('rivals: Valvet\'s own Rivals page, opponents read from League games', rv.shown && /rival-card/.test(rv.html) && /Nemesis/.test(rv.text) && /FoeTwo/.test(rv.text) && /100%/.test(rv.text) && /1–0/.test(rv.text) && /Usually Yasuo/.test(rv.text), rv.text.slice(0, 240));

  const nw = await tabText('news', 800);
  check('news: patch notes and news with outbound links', nw.shown && /League of Legends Patch 26\.24 Notes/.test(nw.text) && /Dev: Ranked Rush/.test(nw.text) && /Latest: League of Legends Patch 26\.24/.test(nw.text) && /target="_blank"/.test(nw.html) && /rel="noopener noreferrer"/.test(nw.html), nw.text.slice(0, 240));

  const es = await tabText('esports', 500);
  check('esports: Riot esports stories', es.shown && /Red Bull League of Its Own/.test(es.text) && /leagueoflegends\.com/.test(es.text), es.text.slice(0, 200));

  const so = await tabText('store', 800);
  check('store: wallet tiles, sale and loot from the client', so.shown && /1,350/.test(so.text) && /Riot Points/.test(so.text) && /Goth Annie/.test(so.text) && /−50%/.test(so.text) && /675 RP/.test(so.text) && /Hextech Chest ×3/.test(so.text) && /read-only/.test(so.text), so.text.slice(0, 260));

  const co2 = await tabText('collection', 800);
  check('collection: ownership, mastery badge, skins and rune pages', co2.shown && /41 \/ 171 champions/.test(co2.text) && /Dynasty Ahri/.test(co2.text) && /Ahri Mid/.test(co2.text) && /Free rotation/.test(co2.text) && /Not owned/.test(co2.text) && /184k mastery/.test(co2.text), co2.text.slice(0, 260));

  const cx = await tabText('clash', 800);
  check('clash: tier, tickets and check-in state', cx.shown && /Clash tier/.test(cx.text) && /Checked into a Clash tournament/.test(cx.text) && /Primary role/.test(cx.text) && /Mid/.test(cx.text) && /1 tournament/.test(cx.text), cx.text.slice(0, 240));

  // Recommended items: open a champion in Champions.
  await tabText('champions', 700);
  await page.evaluate(() => document.querySelector('#lol-champions .lol-champ-pick[data-champ="103"]').click());
  await page.waitForTimeout(800);
  const bd = await page.evaluate(() => ({ text: clean(document.querySelector('#lol-champions .lol-build') ? document.querySelector('#lol-champions .lol-build').textContent : ''), exp: document.querySelector('#lol-champions .lol-champ-pick[data-champ="103"]').getAttribute('aria-pressed'), panel: !!document.querySelector('#lol-champions .lol-champ-panel[data-champ="103"]'), fams: [...document.querySelectorAll('#lol-champions .lol-champ-fams button')].map((b) => b.dataset.family) }));
  check('champion build: recommended items from saved games in the champion panel', /Luden's Companion/.test(bd.text) && /Core items/.test(bd.text) && /Boots/.test(bd.text) && /1 of 1 game/.test(bd.text) && bd.exp === 'true' && bd.panel && bd.fams.includes('aram') && bd.fams.includes('rift') && bd.fams.includes('arena'), JSON.stringify(bd).slice(0, 260));
  await page.evaluate(() => document.querySelector('#lol-champions .lol-champ-fams button[data-family="aram"]').click());
  await page.waitForTimeout(600);
  const bdAram = await page.evaluate(() => clean(document.querySelector('#lol-champions .lol-build').textContent));
  check('champion build: game-mode chips switch the recommended items', /Only ARAM games/.test(bdAram), bdAram.slice(0, 160));
  await page.evaluate(() => document.querySelector('#lol-champions .lol-champ-fams button[data-family="arena"]').click());
  await page.waitForTimeout(600);
  const bdArena = await page.evaluate(() => clean(document.querySelector('#lol-champions .lol-build').textContent));
  check('champion build: a mode with no saved games says so instead of inventing items', /No saved Arena games on Ahri yet/.test(bdArena) && !/Luden's Companion/.test(bdArena), bdArena.slice(0, 180));
  await page.evaluate(() => document.querySelector('#lol-champions .lol-champ-fams button[data-family="all"]').click());
  await page.waitForTimeout(500);
  await page.evaluate(() => { const i = document.getElementById('lol-champ-query'); i.value = 'ashe'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(350);
  const chFilt = await page.evaluate(() => ({ n: document.querySelectorAll('#lol-champions .lol-champ-pick').length, names: [...document.querySelectorAll('#lol-champions .lol-champ-pick b')].map((n) => clean(n.textContent)) }));
  check('champions: search narrows the roster', chFilt.n === 1 && chFilt.names[0] === 'Ashe', JSON.stringify(chFilt));
  const ch2 = await page.evaluate(() => clean(document.getElementById('lol-champions').textContent));
  check('champions: mastery on the row and top masteries card', /184k mastery/.test(ch2) && /Top masteries/.test(ch2) && /184k pts/.test(ch2) && /Best grade S\+/.test(ch2), ch2.slice(-240));

  const gm = await tabText('game', 700);
  const gmDom = await page.evaluate(() => ({ valInside: !!document.querySelector('#lol-game #game'), copyInside: !!document.querySelector('#lol-game #game-copy'), gamePane: !!document.querySelector('#pane-game #game'), copyPane: !!document.querySelector('#pane-game #game-copy') }));
  check('game tab: idle state explains mode-aware live view', gm.shown && /No League game is running/.test(gm.text) && /ARAM and Mayhem have no dragons, Baron or inhibitors/.test(gm.text) && /Connected/.test(gm.text), gm.text.slice(0, 240));
  check('game tab: never shows Valvet\'s Valorant sensitivity/DPI page in League mode', !gmDom.valInside && !gmDom.copyInside && gmDom.gamePane && gmDom.copyPane && !/sensitivity|DPI/i.test(gm.text), JSON.stringify(gmDom) + ' | ' + gm.text.slice(0, 160));
  await page.evaluate(() => document.getElementById('loltab-live').click()); await page.waitForTimeout(400);
  const gmBack = await page.evaluate(() => ({ gamePane: !!document.querySelector('#pane-game #game'), copy: !!document.querySelector('#pane-game #game-copy'), lolGame: !!document.querySelector('#lol-game #game') }));
  check('game tab: Valvet\'s Game node stays in its own pane', gmBack.gamePane && gmBack.copy && !gmBack.lolGame, JSON.stringify(gmBack));

  const pf = await tabText('profile');
  check('profile: ranked standing, LP log and masteries', /Solo\/Duo · Platinum II/.test(pf.text) && /64 LP/.test(pf.text) && /55% · 41W 33L/.test(pf.text) && /Previous season peak: Diamond IV/.test(pf.text) && /\+21 LP/.test(pf.text) && /Highest masteries/.test(pf.text), pf.text.slice(0, 300));

  await page.evaluate(() => document.getElementById('tab-settings').click()); await page.waitForTimeout(500);
  const st = await page.evaluate(() => ({ set: !document.getElementById('pane-settings').hidden, lolHidden: document.getElementById('pane-lol-profile').hidden }));
  check('Settings is shared in League mode', st.set && st.lolHidden);

  await page.evaluate(() => document.getElementById('game-switch').click()); await page.waitForTimeout(900);
  const back = await page.evaluate(() => ({ game: document.body.getAttribute('data-game'), word: clean(document.querySelector('.logo .word').textContent), img: document.querySelector('.logo img').getAttribute('src'), lolNav: document.getElementById('lol-nav').hidden, lolPane: [...document.querySelectorAll('[id^="pane-lol-"]')].every((s) => s.hidden), anyVal: [...document.querySelectorAll('#main > section')].some((s) => !s.hidden && !s.id.startsWith('pane-lol-')) }));
  check('switch back restores VALVET', back.game === 'val' && back.word === 'VALVET' && /mark\.svg$/.test(back.img) && back.lolNav === true && back.lolPane === true && back.anyVal, JSON.stringify(back));

  // League mode and the last League tab survive a reload.
  await page.evaluate(() => document.getElementById('game-switch').click());
  await page.waitForTimeout(700);
  await page.evaluate(() => document.getElementById('loltab-history').click());
  await page.waitForTimeout(400);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  const rel = await page.evaluate(() => ({ game: document.body.getAttribute('data-game'), word: clean(document.querySelector('.logo .word').textContent), live: !document.getElementById('pane-live').hidden, hist: !document.getElementById('pane-history').hidden }));
  check('League mode survives a reload and LOLVET opens on Live', rel.game === 'lol' && rel.word === 'LOLVET' && rel.live && !rel.hist, JSON.stringify(rel));

  // ---- more mode families: Brawl, Arena, TFT and the queue list ----
  const ago2 = (ms) => Date.now() - ms;
  lol.history.push(
    { id: 9003, at: ago2(10800000), duration: 900, queue: 'Brawl', queueId: 2300, gameMode: 'BRAWL', map: "Butcher's Bridge", family: 'brawl', champion: 'Veigar', kills: 9, deaths: 3, assists: 6, win: true, damage: 21300, gold: 9800, cs: 34, vision: 21, players: [] },
    { id: 9004, at: ago2(14400000), duration: 780, queue: 'Arena', queueId: 1700, gameMode: 'CHERRY', map: 'Rings of Wuju', family: 'arena', champion: 'Sett', kills: 6, deaths: 5, assists: 2, win: false, damage: 15700, gold: 8200, cs: 27, vision: 12, spree: 3, players: [] },
    { id: 9005, at: ago2(18000000), duration: 1500, queue: 'Teamfight Tactics', queueId: 1100, gameMode: 'TFT', map: 'Teamfight Tactics', family: 'tft', champion: 'Jinx', kills: 0, deaths: 0, assists: 0, win: true, cs: 12, vision: 5, players: [] },
  );
  lol.stats.games = 5; lol.stats.wins = 3; lol.stats.winRate = 60;
  lol.queues.push(
    { id: 2300, name: 'Brawl', description: 'One lane on the Butcher\'s Bridge.', availability: 'Available', map: "Butcher's Bridge", teamSize: 5, type: 'BRAWL', family: 'brawl' },
    { id: 1700, name: 'Arena', description: 'Round-based fights.', availability: 'Available', map: 'Rings of Wuju', teamSize: 2, type: 'CHERRY', family: 'arena' },
    { id: 480, name: 'Swiftplay', description: 'Faster Summoner\'s Rift.', availability: 'Available', map: "Summoner's Rift", teamSize: 5, type: 'CLASSIC', family: 'rift', rotating: true },
    { id: 900, name: 'URF', description: 'Low cooldowns, high chaos.', availability: 'Available', map: "Summoner's Rift", teamSize: 5, type: 'URF', family: 'rift', rotating: true },
    { id: 1100, name: 'Teamfight Tactics (Normal)', description: 'Auto-battler.', availability: 'Available', map: 'Teamfight Tactics', teamSize: 8, type: 'TFT', family: 'tft' },
  );
  lol.champSelect.myPickId = 103;
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });

  await page.evaluate(() => document.getElementById('loltab-history').click()); await page.waitForTimeout(600);
  // History is Valvet's own #pane-history and its own match cards, fed League games.
  const h2 = await page.evaluate(() => {
    const pane = document.getElementById('pane-history');
    const pick = (re) => [...pane.querySelectorAll('#hist-picks select')].find((sel) => re.test(sel.getAttribute('aria-label') || ''));
    const queue = pick(/queue/i);
    return {
      shown: !pane.hidden, valHidden: [...document.querySelectorAll('#main > section')].every((x) => x.hidden || x.id === 'pane-history'),
      hero: clean(pane.querySelector('.page-hero .sub').textContent),
      cards: [...pane.querySelectorAll('#recent .game')].map((g) => ({ cls: g.className, map: clean(g.querySelector('.mapname').textContent), sub: clean((g.querySelector('.sub') || {}).textContent), wl: clean(g.querySelector('.wl').textContent), score: clean((g.querySelector('.score, .line') || {}).textContent), persons: g.querySelectorAll('img').length })),
      queueOpts: queue ? [...queue.options].map((o) => o.textContent) : [], queueFirst: queue ? clean(queue.options[0].textContent) : '',
      champFirst: (() => { const c = pick(/champion/i); return c ? clean(c.options[0].textContent) : ''; })(),
      modeShown: (() => { const m = pick(/^Mode$/); return !!m && getComputedStyle(m).display !== 'none'; })(),
      actShown: getComputedStyle(document.getElementById('hist-act')).display !== 'none',
      smart: [...document.getElementById('hist-smart').options].filter((o) => !o.hidden).map((o) => o.textContent),
      ph: document.getElementById('match-query').placeholder,
    };
  });
  check('history is Valvet\'s own History page with League games', h2.shown && h2.valHidden && /League games saved on this PC/.test(h2.hero) && h2.cards.length === 5 && h2.cards[0].map === 'ARAM: Mayhem' && /Ahri/.test(h2.cards[0].sub) && /win/.test(h2.cards[0].cls) && /loss/.test(h2.cards[1].cls) && h2.ph === 'Player, queue, champion, or tag', JSON.stringify({ cards: h2.cards.map((c) => c.map + '|' + c.wl + '|' + c.sub + '|' + c.cls + '|' + c.persons), hero: h2.hero.slice(0, 60), shown: h2.shown, val: h2.valHidden, ph: h2.ph }));
  check('history cards carry Brawl, Arena and TFT games too', h2.cards.some((c) => c.map === 'Brawl' && /Butcher's Bridge/.test(c.sub)) && h2.cards.some((c) => c.map === 'Arena' && /Rings of Wuju/.test(c.sub)) && h2.cards.some((c) => c.map === 'Teamfight Tactics'), JSON.stringify(h2.cards.map((c) => c.map + '|' + c.sub)));
  check('history filters are League worded, Valorant picks hidden', h2.queueFirst === 'Queue' && h2.queueOpts.includes('ARAM: Mayhem') && h2.queueOpts.includes('Brawl') && h2.queueOpts.includes('Arena') && h2.champFirst === 'Champion' && !h2.modeShown && !h2.actShown && h2.smart.includes('Wins') && h2.smart.includes('Big carry games (15+ kills, 1.5+ K/D)') && !h2.smart.some((t) => /13-11|HS|aim/i.test(t)), JSON.stringify({ q: h2.queueOpts, c: h2.champFirst, smart: h2.smart }));

  // Opening a card expands Valvet's own details: the player board with KDA.
  await page.evaluate(() => { const b = document.querySelector('#recent .game .match'); if (b) b.click(); });
  await page.waitForTimeout(450);
  const hd = await page.evaluate(() => {
    const d = document.querySelector('#recent .game.expanded .game-details');
    return d ? { open: true, heads: [...d.querySelectorAll('.boardline.head span')].map((n) => clean(n.textContent)), rows: d.querySelectorAll('.boardline:not(.head)').length, text: clean(d.textContent).slice(0, 300), faces: d.querySelectorAll('.boardline:not(.head) img').length } : { open: false };
  });
  check('history card opens Valvet\'s own details board with champion faces', hd.open && hd.rows === 4 && hd.faces === 4 && hd.heads.includes('KDA') && /Mira/.test(hd.text) && /Kai/.test(hd.text), JSON.stringify(hd).slice(0, 260));

  // Smart filter and queue filter act on the League games through Valvet's code.
  await page.evaluate(() => { const sm = document.getElementById('hist-smart'); sm.value = 'losses'; sm.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(450);
  const hLoss = await page.evaluate(() => ({ n: document.querySelectorAll('#recent .game').length, wl: [...document.querySelectorAll('#recent .game .wl')].map((n) => clean(n.textContent)) }));
  check('smart filter narrows League history (losses)', hLoss.n >= 1 && hLoss.wl.every((t) => t === 'Loss'), JSON.stringify(hLoss));
  await page.evaluate(() => { const sm = document.getElementById('hist-smart'); sm.value = ''; sm.dispatchEvent(new Event('change', { bubbles: true })); const sel = [...document.querySelectorAll('#hist-picks select')].find((s) => /queue/i.test(s.getAttribute('aria-label') || '')); sel.value = 'Arena'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(450);
  const hArena = await page.evaluate(() => [...document.querySelectorAll('#recent .game .mapname')].map((n) => n.textContent));
  check('queue filter narrows League history (Arena)', hArena.length === 1 && hArena[0] === 'Arena', JSON.stringify(hArena));
  await page.evaluate(() => { const sel = [...document.querySelectorAll('#hist-picks select')].find((s) => /queue/i.test(s.getAttribute('aria-label') || '')); sel.value = ''; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(350);

  const qu2 = await tabText('queues', 700);
  check('queues is Valvet\'s own pane, not the old bespoke list', qu2.shown && !/lol-queue/.test(qu2.html) && /duo-card|duo-empty|No Riot friends/.test(qu2.html), qu2.text.slice(0, 160));

  await page.evaluate(() => document.getElementById('loltab-live').click()); await page.waitForTimeout(900);
  const lv2 = await page.evaluate(() => {
    const box = document.querySelector('#pane-live.match #board .lol-cs-extra');
    const b = box ? box.querySelector('.lol-build') : null;
    return { text: clean(document.getElementById('pane-live').textContent), build: clean(b ? b.textContent : ''), hasCard: !!(box && /Recommended items/.test(box.textContent)) };
  });
  check('champ select: recommended items card for your pick, built on this PC', lv2.hasCard && /Recommended items · Ahri/.test(lv2.text) && /Luden's Companion/.test(lv2.build) && /saved game on Ahri/.test(lv2.build) && /100% won/.test(lv2.build) && /Core build 2,750 gold/.test(lv2.build) && /no website needed/.test(lv2.build) && /Ability power and mana/.test(lv2.build), lv2.build.slice(0, 260));

  // League open, no game running: the Live tab shows Valvet's own waiting card
  // (cat, sweep, four pips, "Waiting for a live game") and nothing of the setup card.
  idleNow = true;
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(900);
  const idl = await page.evaluate(() => {
    const wait = document.querySelector('#pane-live > .wait');
    const sub = document.getElementById('wait-sub');
    return {
      wait: !!wait && !wait.hidden && !wait.classList.contains('riot'),
      gif: !!(wait && wait.querySelector('.wait-cat img[src="/wait.gif"]')),
      pips: wait ? wait.querySelectorAll('.wait-pips i').length : 0, scan: !!(wait && wait.querySelector('.wait-scan')),
      h1: clean((wait && wait.querySelector('h1') || {}).textContent || ''),
      askHidden: document.getElementById('riot-ask').hidden, sub: clean(sub ? sub.textContent : ''), subHidden: !sub || sub.hidden,
      match: document.getElementById('pane-live').classList.contains('match'), status: document.getElementById('status').hidden,
    };
  });
  check('idle League Live shows Valvet\'s waiting-for-a-live-game scene', idl.wait && idl.gif && idl.scan && idl.pips === 4 && idl.h1 === 'Waiting for a live game' && idl.askHidden && !idl.subHidden && /League/.test(idl.sub) && !idl.match && idl.status, JSON.stringify(idl));
  idleNow = false;

  closedNow = true;
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(800);
  const shut = await page.evaluate(() => {
    const wait = document.getElementById('wait'), ask = document.getElementById('riot-ask');
    return {
      riot: wait.classList.contains('riot'), askShown: !ask.hidden, sceneHidden: document.querySelector('#wait .wait-scene').hidden,
      subHidden: document.getElementById('wait-sub').hidden,
      ask: clean(ask.textContent), note: clean((ask.querySelector('.lol-setup-note') || {}).textContent || ''),
      steps: ask.querySelectorAll('.lol-setup-steps li').length,
    };
  });
  check('closed client falls back to the League setup card', shut.riot && shut.askShown && shut.sceneHidden && shut.subHidden && /Open the League client to sign in/.test(shut.ask) && /League client is not open/.test(shut.note) && shut.steps === 3, JSON.stringify(shut).slice(0, 300));

  // Only the Riot Client open: friends and presence work without League.
  riotNow = true;
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(800);
  await page.evaluate(() => window.LOLVET.show('friends')); await page.waitForTimeout(600);
  const rf = await page.evaluate(() => ({ text: clean(document.getElementById('pane-friends').textContent), rows: document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard').length, titles: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard b')].map((n) => n.title), shown: !document.getElementById('pane-friends').hidden }));
  check('Riot Client alone fills Friends without the League client', rf.shown && rf.rows === 2 && rf.titles.includes('Kai#mid') && /In game/.test(rf.text) && /Ranked Solo · Ahri/.test(rf.text) && !/League client is not open/.test(rf.text), rf.text.slice(0, 260));
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(800);
  const rl = await page.evaluate(() => { const wait = document.getElementById('wait'), ask = document.getElementById('riot-ask'); return { riot: wait.classList.contains('riot'), askShown: !ask.hidden, text: clean(ask.textContent), note: clean((ask.querySelector('.lol-setup-note') || {}).textContent || '') }; });
  check('Riot-only Live shows the League setup card and says League is not open', rl.riot && rl.askShown && /Open the League client to sign in/.test(rl.text) && /League client is not open/.test(rl.note), rl.text.slice(0, 200) + ' | ' + rl.note);
  riotNow = false; closedNow = false;

  // League dev simulators (Settings > Developer): fake League states, exit restores the real read.
  await page.evaluate(() => document.getElementById('tab-settings').click()); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('#lol-sim-grid button[data-sim="lol-select"]').click());
  await page.waitForTimeout(500);
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(500);
  const simSel = await page.evaluate(() => ({ key: window.LOLVET.simKey(), on: !!document.querySelector('#lol-sim-grid button[data-sim="lol-select"].on'), exit: !document.getElementById('sim-exit').hidden, text: clean(document.getElementById('pane-live').textContent) }));
  check('simulator: champion select shows a fake League pick phase', simSel.key === 'lol-select' && simSel.on && simSel.exit && /SimTester/.test(simSel.text) && /Champion select/.test(simSel.text) && /Recommended items · Ahri/.test(simSel.text), JSON.stringify({ key: simSel.key, on: simSel.on, exit: simSel.exit }) + simSel.text.slice(0, 160));
  await page.evaluate(() => document.querySelector('#lol-sim-grid button[data-sim="lol-live"]').click());
  await page.waitForTimeout(500);
  const simLive = await page.evaluate(() => {
    const pane = document.getElementById('pane-live');
    return { text: clean(pane.textContent), match: pane.classList.contains('match'), phase: clean(document.getElementById('phase').textContent), score: clean(document.getElementById('score').textContent), teams: [...pane.querySelectorAll('#board .team .eyebrow')].map((n) => clean(n.textContent)) };
  });
  check('simulator: live Mayhem game shows the live scoreboard', simLive.match && /In game/.test(simLive.phase) && /Howling Abyss/.test(simLive.text) && /ARAM: Mayhem/.test(simLive.text) && simLive.teams.join('|') === 'Your side|Enemy' && /18/.test(simLive.score) && /12/.test(simLive.score) && /SimTester/.test(simLive.text) && /Ahri/.test(simLive.text), JSON.stringify({ phase: simLive.phase, teams: simLive.teams, score: simLive.score }) + simLive.text.slice(0, 160));
  await page.evaluate(() => document.querySelector('#lol-sim-grid button[data-sim="lol-friends"]').click());
  await page.waitForTimeout(500);
  await page.evaluate(() => window.LOLVET.show('friends')); await page.waitForTimeout(500);
  const simFr = await page.evaluate(() => ({ pills: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard .pill')].map((n) => clean(n.textContent)), all: [...document.querySelectorAll('#pane-friends .pcard .pill')].map((n) => clean(n.textContent)), text: clean(document.getElementById('pane-friends').textContent), bands: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) h2')].map((n) => clean(n.textContent)) }));
  check('simulator: friend states are each their own pill (Mobile, AFK, select, queue, lobby, Valorant)', ['In game', 'In champ select', 'In queue', 'In lobby', 'In Valorant'].every((x) => simFr.pills.includes(x)) && simFr.all.includes('Mobile') && simFr.bands.some((b) => /^Riot Mobile · 1/.test(b)) && /Mobile Mia/.test(simFr.text), JSON.stringify(simFr.pills) + ' | ' + JSON.stringify(simFr.bands));
  await page.evaluate(() => document.getElementById('sim-exit').click());
  await page.waitForTimeout(500);
  const simOff = await page.evaluate(() => ({ key: window.LOLVET.simKey(), exit: document.getElementById('sim-exit').hidden, on: document.querySelectorAll('#lol-sim-grid button.on').length }));
  check('simulator: Exit simulator puts the real League read back', simOff.key === '' && simOff.exit && simOff.on === 0, JSON.stringify(simOff));
  check('no page errors', errors.length === 0, errors.join('; ').slice(0, 300));
  await browser.close();
  summary();
})().catch((e) => { console.error('PROBE CRASH', e); process.exit(1); });
