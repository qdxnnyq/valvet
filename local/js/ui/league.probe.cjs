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
    friends: [
      { name: 'Kai', tag: 'mid', online: true, inGame: true, game: 'ingame', gameLabel: 'In game · ARAM: Mayhem · Ornn', status: 'climbing', queue: 'ARAM: Mayhem', rank: 'Gold II', lp: 42, level: 180, lastSeen: 0 },
      { name: 'Rin', tag: 'sup', online: true, game: 'lobby', gameLabel: 'In lobby · ARAM', status: '', level: 305 },
      { name: 'OldPal', tag: 'x', online: false, lastSeen: ago(86400000), status: 'back later' },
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
      { name: 'Kai', tag: 'mid', online: true, inGame: true, game: 'ingame', gameLabel: 'In game · Ranked Solo · Ahri', queue: 'Ranked Solo', level: 180, lastSeen: 0 },
      { name: 'Rin', tag: 'sup', online: true, game: 'outofgame', gameLabel: 'Online', lastSeen: 0 },
      { name: 'OldPal', tag: 'x', online: false, lastSeen: ago(86400000) },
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
    pane: !document.getElementById('pane-lol-live').hidden, live: clean(document.getElementById('lol-live').textContent).slice(0, 500),
    you: clean(document.getElementById('you-name').textContent), title: document.title,
  }));
  check('click flips branding to LOLVET', after.game === 'lol' && after.word === 'LOLVET' && /mark-lol\.svg/.test(after.img) && after.title.startsWith('LOLVET'), JSON.stringify({ w: after.word, img: after.img, t: after.title }));
  check('League nav shown, Valvet nav hidden, League pane shown', after.lolNavHidden === false && after.valNavShown === 'none' && after.pane === true);
  check('live shows Mayhem, champion select, pick helper', /Mayhem/.test(after.live) && /Champion select/.test(after.live) && /Ornn/.test(after.live) && /no tank/.test(after.live), after.live.slice(0, 200));
  check('sidebar identity is the summoner', /Mira#cat/.test(after.you), after.you);

  // Settings is shared between modes: in League mode its panels keep Valvet's
  // own pink palette instead of the League gold.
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
  check('Settings keeps Valvet colours in League mode', palLol.accent === before.pal.accent && palLol.accent === '#ff5fa2' && palLol.panel === before.pal.panel && palLol.bodyBg === before.pal.bodyBg && setCards.n > 0, JSON.stringify({ before: before.pal, lol: palLol, sw: setCards.swColor, panel: setCards.panel }));
  if (setCards.swColor && !/255, 95, 162/.test(setCards.swColor)) check('Settings switches use the Valvet accent in League mode', false, setCards.swColor);
  await page.evaluate(() => window.LOLVET.show('live'));
  await page.waitForTimeout(500);

  await page.evaluate(() => document.getElementById('loltab-history').click());
  await page.waitForTimeout(500);
  const hist = await page.evaluate(() => ({ shown: !document.getElementById('pane-lol-history').hidden, text: clean(document.getElementById('lol-history').textContent).slice(0, 600) }));
  check('history lists saved games with a filter', hist.shown && /Ahri/.test(hist.text) && /Ashe/.test(hist.text) && /All · 2/.test(hist.text), hist.text.slice(0, 200));
  await page.evaluate(() => document.querySelector('#lol-history .lol-match').click());
  await page.waitForTimeout(400);
  const det = await page.evaluate(() => clean(document.querySelector('.lol-match-detail').textContent));
  check('match expands to a scoreboard', /Kai/.test(det) && /Your team/.test(det), det.slice(0, 160));
  const ar = await page.evaluate(() => clean(document.querySelector('#lol-history .lol-detail-outer').textContent));
  check('ARAM match detail is mode-aware: no vision, ARAM rules note, multi-kill shown', /ARAM-family game: there are no dragons, Baron, Herald or inhibitors/.test(ar) && /Damage to champs/.test(ar) && !/Vision score/.test(ar) && /Triple kill/.test(ar) && /First blood/.test(ar) && /27\.8k/.test(ar), ar.slice(0, 260));

  await page.evaluate(() => document.getElementById('loltab-champions').click()); await page.waitForTimeout(700);
  const ch = await page.evaluate(() => ({ text: clean(document.getElementById('lol-champions').textContent), cards: document.querySelectorAll('#lol-champions .lol-champ-pick').length, img: !!document.querySelector('#lol-champions .lol-champ-pick[data-champ="103"] img') }));
  check('champions: every champion from Data Dragon as Agents-style cards with the pool numbers', ch.cards === 3 && /Ahri/.test(ch.text) && /Ashe/.test(ch.text) && /Ornn/.test(ch.text) && /100%/.test(ch.text) && /MAGE · ASSASSIN/.test(ch.text) && ch.img, ch.text.slice(0, 200));
  await page.evaluate(() => document.getElementById('loltab-coach').click()); await page.waitForTimeout(400);
  const co = await page.evaluate(() => clean(document.getElementById('lol-coach').textContent));
  check('coach shows insights and modes', /Best pick: Ahri/.test(co) && /ARAM: Mayhem/.test(co), co.slice(0, 160));
  await page.evaluate(() => document.getElementById('loltab-profile').click()); await page.waitForTimeout(400);
  const pr = await page.evaluate(() => clean(document.getElementById('lol-profile').textContent));
  check('profile shows summoner and stats', /Mira#cat/.test(pr) && /Summoner level 212/.test(pr) && /Most played champion/.test(pr), pr.slice(0, 160));

  // ---- the extra League tabs ----
  const tabText = async (name, wait) => { await page.evaluate((t) => document.getElementById('loltab-' + t).click(), name); await page.waitForTimeout(wait || 450); return page.evaluate((t) => ({ shown: !document.getElementById('pane-lol-' + t).hidden, text: clean(document.getElementById('lol-' + t).textContent), html: document.getElementById('lol-' + t).innerHTML }), name); };

  const fr = await tabText('friends');
  const frCards = await page.evaluate(() => ({ cards: document.querySelectorAll('#lol-friends .pcard').length, pills: [...document.querySelectorAll('#lol-friends .pcard .pill')].map((n) => clean(n.textContent)), bands: [...document.querySelectorAll('#lol-friends .desk-card h2')].map((n) => clean(n.textContent)) }));
  check('friends: Valvet person cards, in-game with queue and champion, rank, online count', fr.shown && /Kai#mid/.test(fr.text) && /In game/.test(fr.text) && /ARAM: Mayhem · Ornn/.test(fr.text) && /Gold II · 42 LP/.test(fr.text) && /2 online/.test(fr.text) && frCards.cards === 2 && frCards.pills.includes('In game') && frCards.pills.includes('In lobby') && frCards.bands.some((b) => /^League · /.test(b)) && /Online · 2/.test(fr.text), JSON.stringify(frCards) + fr.text.slice(0, 200));
  await page.evaluate(() => document.getElementById('lol-fr-offline').click());
  await page.waitForTimeout(300);
  const frOff = await page.evaluate(() => clean(document.getElementById('lol-friends').textContent));
  check('friends: Offline switch narrows to offline people', /OldPal#x/.test(frOff) && !/Kai#mid/.test(frOff) && /Offline · 1/.test(frOff), frOff.slice(0, 200));
  await page.evaluate(() => document.getElementById('lol-fr-online').click());
  await page.waitForTimeout(250);

  // Seen tab: Valvet's orbs (Right now / Last seen) fed by friends and Watch.
  const sn = await tabText('seen');
  const snDom = await page.evaluate(() => ({ orbs: document.querySelectorAll('#lol-seen .seen-orb').length, heads: [...document.querySelectorAll('#lol-seen .seen-split h2')].map((n) => clean(n.textContent)), live: document.querySelectorAll('#lol-seen .seen-orb.live').length }));
  check('seen: Valvet-style orbs for right now and last seen', sn.shown && /Seen/.test(sn.text) && /Right now/.test(sn.text) && /Last seen/.test(sn.text) && /Kai/.test(sn.text) && /OldPal/.test(sn.text) && snDom.orbs >= 3 && snDom.heads.includes('Right now') && snDom.heads.includes('Last seen'), JSON.stringify(snDom) + sn.text.slice(0, 200));

  const wt = await tabText('watch');
  check('watch: LP change, name change and unfriended note', wt.shown && /Kai#mid/.test(wt.text) && /Gained 21 LP \(now 42\)/.test(wt.text) && /Name changed from OldKai#mid to Kai#mid/.test(wt.text) && /Unfriended — still watched/.test(wt.text) && /\+21 LP/.test(wt.text), wt.text.slice(0, 260));

  const qu = await tabText('queues');
  check('queues: LCU queue list with ARAM rules and your record', qu.shown && /ARAM: Mayhem/.test(qu.text) && /no dragons, Baron or inhibitors/.test(qu.text) && /You: 1 saved game · 100% won/.test(qu.text) && /3 queues on this client/.test(qu.text), qu.text.slice(0, 240));

  const rc = await tabText('records');
  check('records: personal bests with champion and line', rc.shown && /Most kills in a game/.test(rc.text) && /Ahri/.test(rc.text) && /7\/4\/15/.test(rc.text), rc.text.slice(0, 200));

  const hl = await tabText('highlights');
  check('highlights: data moments with a jump to the game', hl.shown && /Triple kill on Ahri/.test(hl.text) && /Show game/.test(hl.text) && /does not keep video/.test(hl.text), hl.text.slice(0, 220));

  const cl = await tabText('clutches');
  check('clutches: carried game flagged with kill share', cl.shown && /Carried the team/.test(cl.text) && /71% kill share/.test(cl.text) && /Won/.test(cl.text), cl.text.slice(0, 220));

  const rv = await tabText('rivals');
  check('rivals: head-to-head against you', rv.shown && /Nemesis#euw/.test(rv.text) && /Enemy 3 times · you 1–2/.test(rv.text) && /They lead 2–1/.test(rv.text) && /On Yasuo/.test(rv.text), rv.text.slice(0, 220));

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
  const gmDom = await page.evaluate(() => ({ valInside: !!document.querySelector('#lol-game #game'), copyInside: !!document.querySelector('#lol-game #game-copy'), gamePane: !!document.querySelector('#pane-game #game') }));
  check('game tab: idle state explains mode-aware live view', gm.shown && /No League game is running/.test(gm.text) && /ARAM and Mayhem have no dragons, Baron or inhibitors/.test(gm.text) && /Connected/.test(gm.text), gm.text.slice(0, 240));
  check('game tab: shows Valvet\'s own Game page (sensitivity, DPI) inside the League tab', gmDom.valInside && gmDom.copyInside && !gmDom.gamePane, JSON.stringify(gmDom));
  await page.evaluate(() => document.getElementById('loltab-live').click()); await page.waitForTimeout(400);
  const gmBack = await page.evaluate(() => ({ gamePane: !!document.querySelector('#pane-game #game'), copy: !!document.querySelector('#pane-game #game-copy'), lolGame: !!document.querySelector('#lol-game #game') }));
  check('game tab: Valvet\'s Game page is put back when leaving the League tab', gmBack.gamePane && gmBack.copy && !gmBack.lolGame, JSON.stringify(gmBack));

  const pf = await tabText('profile');
  check('profile: ranked standing, LP log and masteries', /Solo\/Duo · Platinum II/.test(pf.text) && /64 LP/.test(pf.text) && /55% · 41W 33L/.test(pf.text) && /Previous season peak: Diamond IV/.test(pf.text) && /\+21 LP/.test(pf.text) && /Highest masteries/.test(pf.text), pf.text.slice(0, 300));

  await page.evaluate(() => document.getElementById('tab-settings').click()); await page.waitForTimeout(500);
  const st = await page.evaluate(() => ({ set: !document.getElementById('pane-settings').hidden, lolHidden: document.getElementById('pane-lol-profile').hidden }));
  check('Settings is shared in League mode', st.set && st.lolHidden);

  await page.evaluate(() => document.getElementById('game-switch').click()); await page.waitForTimeout(900);
  const back = await page.evaluate(() => ({ game: document.body.getAttribute('data-game'), word: clean(document.querySelector('.logo .word').textContent), img: document.querySelector('.logo img').getAttribute('src'), lolNav: document.getElementById('lol-nav').hidden, lolPane: document.getElementById('pane-lol-live').hidden, anyVal: [...document.querySelectorAll('#main > section')].some((s) => !s.hidden && !s.id.startsWith('pane-lol-')) }));
  check('switch back restores VALVET', back.game === 'val' && back.word === 'VALVET' && /mark\.svg$/.test(back.img) && back.lolNav === true && back.lolPane === true && back.anyVal, JSON.stringify(back));

  // League mode and the last League tab survive a reload.
  await page.evaluate(() => document.getElementById('game-switch').click());
  await page.waitForTimeout(700);
  await page.evaluate(() => document.getElementById('loltab-history').click());
  await page.waitForTimeout(400);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  const rel = await page.evaluate(() => ({ game: document.body.getAttribute('data-game'), word: clean(document.querySelector('.logo .word').textContent), live: !document.getElementById('pane-lol-live').hidden, hist: !document.getElementById('pane-lol-history').hidden }));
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

  await page.evaluate(() => document.getElementById('loltab-history').click()); await page.waitForTimeout(500);
  const h2 = await page.evaluate(() => clean(document.getElementById('lol-history').textContent));
  check('history covers Brawl, Arena and TFT with their own filters', /All · 5/.test(h2) && /Brawl · 1/.test(h2) && /Arena · 1/.test(h2) && /Teamfight Tactics · 1/.test(h2) && /Veigar/.test(h2) && /Sett/.test(h2), h2.slice(0, 260));

  const openMatch = async (name) => {
    await page.evaluate((champ) => {
      const row = [...document.querySelectorAll('#lol-history .lol-match')].find((n) => { const b = n.querySelector('.meta b'); return !!b && String(b.textContent).split(' \u00b7 ')[0].trim() === champ; });
      if (row) row.click();
    }, name);
    await page.waitForTimeout(450);
    return page.evaluate(() => {
      const out = document.querySelector('#lol-history .lol-detail-outer');
      if (!out) return { text: '', labels: [], note: '', family: '' };
      const note = out.querySelector('.lol-mode-note');
      return {
        text: clean(out.textContent),
        labels: [...out.querySelectorAll('.lol-detail-stats small')].map((n) => clean(n.textContent)),
        note: note ? clean(note.textContent) : '',
        family: note && note.dataset ? (note.dataset.family || '') : '',
      };
    });
  };
  const bd2 = await openMatch('Veigar');
  check('Brawl detail: one lane on Butcher\'s Bridge, CS kept, vision left out', bd2.family === 'brawl' && /Brawl game on Butcher's Bridge: one lane, no dragons, Baron, Herald or inhibitors/.test(bd2.note) && bd2.labels.includes('CS') && !bd2.labels.includes('Vision score'), JSON.stringify({ labels: bd2.labels, family: bd2.family }));
  const ad2 = await openMatch('Sett');
  check('Arena detail: no turrets or objectives, CS and vision left out, spree kept', ad2.family === 'arena' && /Arena game: round-based fights with no turrets, inhibitors, dragons, Baron or Herald/.test(ad2.note) && !ad2.labels.includes('CS') && !ad2.labels.includes('Vision score') && ad2.labels.includes('Best spree'), JSON.stringify({ labels: ad2.labels, family: ad2.family }));
  const td2 = await openMatch('Jinx');
  check('TFT entry: its own game, no scoreboard stats', td2.family === 'tft' && /Teamfight Tactics is its own game/.test(td2.note) && !td2.labels.includes('CS') && !td2.labels.includes('Vision score'), JSON.stringify({ labels: td2.labels, note: td2.note.slice(0, 60) }));

  const qu2 = await tabText('queues', 700);
  const qrows = await page.evaluate(() => [...document.querySelectorAll('#lol-queues .lol-queue')].map((n) => ({ cls: n.className, text: clean(n.textContent).slice(0, 120) })));
  const qr = (name) => qrows.find((r) => r.text.indexOf(name) === 0 || r.text.indexOf(name) >= 0);
  check('queues: Brawl, Arena and TFT rows carry their own mode rules tag', qu2.shown && /fam-brawl/.test((qr('Brawl') || {}).cls || '') && /Brawl rules · one lane/.test((qr('Brawl') || {}).text || '') && /fam-arena/.test((qr('Arena') || {}).cls || '') && /Arena rules · no turrets/.test((qr('Arena') || {}).text || '') && /fam-tft/.test((qr('Teamfight Tactics (Normal)') || {}).cls || '') && /Teamfight Tactics · its own game/.test((qr('Teamfight Tactics (Normal)') || {}).text || ''), JSON.stringify(qrows.map((r) => r.text.slice(0, 40))));
  check('queues: rotating Rift modes are marked as rotating rules', /Rotating rules · Rift map, own rules/.test((qr('URF') || {}).text || '') && /Rotating rules · Rift map, own rules/.test((qr('Swiftplay') || {}).text || ''), (qr('URF') || {}).text || '');

  await page.evaluate(() => document.getElementById('loltab-live').click()); await page.waitForTimeout(900);
  const lv2 = await page.evaluate(() => {
    const box = document.querySelector('#lol-live');
    const b = box ? box.querySelector('.lol-build') : null;
    return { text: clean(box ? box.textContent : ''), build: clean(b ? b.textContent : ''), hasCard: !!(box && /Recommended items/.test(box.textContent)) };
  });
  check('champ select: recommended items card for your pick, built on this PC', lv2.hasCard && /Recommended items · Ahri/.test(lv2.text) && /Luden's Companion/.test(lv2.build) && /saved game on Ahri/.test(lv2.build) && /100% won/.test(lv2.build) && /Core build 2,750 gold/.test(lv2.build) && /no website needed/.test(lv2.build) && /Ability power and mana/.test(lv2.build), lv2.build.slice(0, 260));

  // League open, no game running: the Live tab shows the same waiting card
  // as Valvet Live (cat, sweep, four pips, "Waiting for a live game").
  idleNow = true;
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(900);
  const idl = await page.evaluate(() => {
    const box = document.querySelector('#lol-live .lol-wait');
    const val = document.querySelector('#pane-live > .wait');
    return {
      wait: !!box, text: clean(box ? box.textContent : ''),
      gif: !!(box && box.querySelector('.wait-cat img[src="/wait.gif"]')),
      pips: box ? box.querySelectorAll('.wait-pips i').length : 0, scan: !!(box && box.querySelector('.wait-scan')),
      val: val ? { cat: !!val.querySelector('.wait-cat img[src="/wait.gif"]'), pips: val.querySelectorAll('.wait-pips i').length, scan: !!val.querySelector('.wait-scan'), h1: clean((val.querySelector('h1') || {}).textContent || '') } : null,
    };
  });
  check('idle League Live shows the same waiting-for-a-live-game scene as Valvet Live', idl.wait && idl.gif && idl.scan && idl.pips === 4 && /Waiting for a live game/.test(idl.text) && !!idl.val && idl.val.cat && idl.val.scan && idl.val.pips === 4 && idl.val.h1 === 'Waiting for a live game', JSON.stringify({ text: idl.text.slice(0, 120), val: idl.val, pips: idl.pips }));
  idleNow = false;

  closedNow = true;
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(800);
  const shut = await page.evaluate(() => clean(document.getElementById('lol-live').textContent));
  check('closed client falls back gracefully', /League client is not open/.test(shut) && /Waiting for a live game/.test(shut), shut.slice(0, 240));

  // Only the Riot Client open: friends and presence work without League.
  riotNow = true;
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(800);
  await page.evaluate(() => window.LOLVET.show('friends')); await page.waitForTimeout(600);
  const rf = await page.evaluate(() => ({ text: clean(document.getElementById('lol-friends').textContent), rows: document.querySelectorAll('#lol-friends .pcard').length, empty: !!document.querySelector('#lol-friends .lol-empty') }));
  check('Riot Client alone fills Friends without the League client', rf.rows === 2 && /Kai#mid/.test(rf.text) && /In game/.test(rf.text) && /Ranked Solo · Ahri/.test(rf.text) && /Riot Client/.test(rf.text) && !/League client is not open/.test(rf.text) && /2 online/.test(rf.text), rf.text.slice(0, 260));
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(800);
  const rl = await page.evaluate(() => { const box = document.querySelector('#lol-live .lol-wait'); return { wait: !!box, text: clean(document.getElementById('lol-live').textContent), gif: !!(box && box.querySelector('.wait-cat img[src="/wait.gif"]')), pips: box ? box.querySelectorAll('.wait-pips i').length : 0 }; });
  check('Riot-only Live keeps the waiting scene and says League is not open', rl.wait && rl.gif && rl.pips === 4 && /Waiting for a live game/.test(rl.text) && /League client is not open/.test(rl.text), rl.text.slice(0, 200));
  riotNow = false; closedNow = false;

  // League dev simulators (Settings > Developer): fake League states, exit restores the real read.
  await page.evaluate(() => document.getElementById('tab-settings').click()); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('#lol-sim-grid button[data-sim="lol-select"]').click());
  await page.waitForTimeout(500);
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(500);
  const simSel = await page.evaluate(() => ({ key: window.LOLVET.simKey(), on: !!document.querySelector('#lol-sim-grid button[data-sim="lol-select"].on'), exit: !document.getElementById('sim-exit').hidden, text: clean(document.getElementById('lol-live').textContent) }));
  check('simulator: champion select shows a fake League pick phase', simSel.key === 'lol-select' && simSel.on && simSel.exit && /SimTester/.test(simSel.text) && /Champion select/.test(simSel.text) && /Recommended items · Ahri/.test(simSel.text), JSON.stringify({ key: simSel.key, on: simSel.on, exit: simSel.exit }) + simSel.text.slice(0, 160));
  await page.evaluate(() => document.querySelector('#lol-sim-grid button[data-sim="lol-live"]').click());
  await page.waitForTimeout(500);
  const simLive = await page.evaluate(() => clean(document.getElementById('lol-live').textContent));
  check('simulator: live Mayhem game shows the live scoreboard', /Live game/.test(simLive) && /Howling Abyss/.test(simLive) && /Blue side/.test(simLive) && /Objective feed/.test(simLive), simLive.slice(0, 200));
  await page.evaluate(() => document.querySelector('#lol-sim-grid button[data-sim="lol-friends"]').click());
  await page.waitForTimeout(500);
  await page.evaluate(() => window.LOLVET.show('friends')); await page.waitForTimeout(500);
  const simFr = await page.evaluate(() => ({ pills: [...document.querySelectorAll('#lol-friends .pcard .pill')].map((n) => clean(n.textContent)), text: clean(document.getElementById('lol-friends').textContent) }));
  check('simulator: friend states are each their own pill (Mobile, AFK, select, queue, lobby, Valorant)', ['Mobile', 'AFK', 'In champ select', 'In queue', 'In lobby', 'In Valorant'].every((x) => simFr.pills.includes(x)) && /Mobile Mia/.test(simFr.text), JSON.stringify(simFr.pills));
  await page.evaluate(() => document.getElementById('sim-exit').click());
  await page.waitForTimeout(500);
  const simOff = await page.evaluate(() => ({ key: window.LOLVET.simKey(), exit: document.getElementById('sim-exit').hidden, on: document.querySelectorAll('#lol-sim-grid button.on').length }));
  check('simulator: Exit simulator puts the real League read back', simOff.key === '' && simOff.exit && simOff.on === 0, JSON.stringify(simOff));
  check('no page errors', errors.length === 0, errors.join('; ').slice(0, 300));
  await browser.close();
  summary();
})().catch((e) => { console.error('PROBE CRASH', e); process.exit(1); });
