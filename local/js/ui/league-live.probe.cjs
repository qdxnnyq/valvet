// League live probe: LOLVET Live tells a League friend who is just online
// apart from one who is in a game, the board carries the League ranks and
// party tags the League side filled in, and the League Live tab stays compact
// (no pane scroll) at 1366x768 and 1280x720.
const { launch, BASE, check, summary, clean } = require('./harness.cjs');
const mock = require('./fixture.cjs');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
  await page.addInitScript(() => {
    window.clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    localStorage.setItem('valvet-tour', 'done'); localStorage.setItem('valvet-notes', '999'); localStorage.setItem('valvet-devmode', 'on');
    localStorage.removeItem('valvet-game'); localStorage.removeItem('valvet-lol-tab');
  });
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const now = () => new Date().toISOString();
  const you = { name: 'Mira', tag: 'cat', level: 212, puuid: 'p-self', state: 'Online' };
  const ranked = { topQueue: 'RANKED_SOLO_5x5', label: 'Ranked Solo/Duo', topTier: 'PLATINUM', topDivision: 'II', topLp: 64, entries: [] };

  // Idle state (League client open, no game yet): a crowded friends band with
  // every League state, one Val friend who belongs in Valvet's band only.
  const idleFriends = [
    { puuid: 'p-1', name: 'Kai', tag: 'mid', state: 'In game', mode: 'ARAM: Mayhem · Ornn', rank: 'Gold II', lp: 42, product: 'league', level: 180 },
    { puuid: 'p-2', name: 'Rin', tag: 'sup', state: 'Online', rank: 'Platinum IV', lp: 22, product: 'league', level: 101 },
    { puuid: 'p-3', name: 'Sora', tag: 's3', state: 'In queue', mode: 'Ranked Solo/Duo', product: 'league' },
    { puuid: 'p-4', name: 'Nell', tag: 'n4', state: 'In champ select', mode: 'ARAM', product: 'league' },
    { puuid: 'p-5', name: 'Taro', tag: 't5', state: 'In lobby', product: 'league' },
    { puuid: 'p-6', name: 'Vex', tag: 'v6', state: 'Online', product: 'league' },
    { puuid: 'p-7', name: 'Yuki', tag: 'y7', state: 'In game', mode: 'Ranked Flex · Ahri', product: 'league' },
    { puuid: 'p-8', name: 'Bram', tag: 'b8', state: 'Online', product: 'league' },
    { puuid: 'p-9', name: 'Oda', tag: 'o9', state: 'Online', product: 'league' },
    { puuid: 'p-42', name: 'Val', tag: 'v', state: 'Online', product: 'valorant' },
  ];
  const base = {
    ok: true, leagueOpen: true, stale: false, presenceAt: now(), presenceFresh: true, friendsOnline: 9, friendCount: 10, you, ranked,
    party: [{ puuid: 'p-self', name: 'Mira', tag: 'cat', state: 'Online', you: true, product: 'league', level: 212 }, { puuid: 'p-2', name: 'Rin', tag: 'sup', state: 'Online', product: 'league', level: 101 }],
    history: [], stats: { games: 0, wins: 0, winRate: 0, kda: 0, champions: [], modes: [] }, masteries: [], lpLog: [], rivals: [], clutches: [], highlights: [], records: [], watch: [], queues: [], insights: [], suggest: [],
  };
  const idleLol = Object.assign({}, base, {
    phase: 'Lobby', phaseLabel: 'Lobby', queueId: 420, queue: 'Ranked Solo/Duo', gameMode: 'CLASSIC', map: "Summoner's Rift", modeLabel: 'Ranked Solo/Duo',
    friends: idleFriends, champSelect: null, live: null, game: null,
    lobby: { queueId: 420, queue: 'Ranked Solo/Duo', mode: 'CLASSIC', map: "Summoner's Rift", members: [{ name: 'Mira', tag: 'cat', local: true, rank: 'Platinum II', lp: 64, party: 1 }] },
  });
  // Live state: an ARAM: Mayhem game. Kai carries the rank/LP the League side
  // stamped on him; FoeTwo's rank is unknown and must stay blank.
  const liveLol = Object.assign({}, base, {
    phase: 'InProgress', phaseLabel: 'In game', queueId: 2400, queue: 'ARAM: Mayhem', gameMode: 'KIWI', map: 'Howling Abyss', modeLabel: 'ARAM: Mayhem',
    friends: [
      { puuid: 'p-1', name: 'Kai', tag: 'mid', state: 'In game', mode: 'ARAM: Mayhem · Ornn', rank: 'Gold II', lp: 42, product: 'league', level: 180 },
      { puuid: 'p-2', name: 'Rin', tag: 'sup', state: 'Online', product: 'league', level: 101 },
      { puuid: 'p-42', name: 'Val', tag: 'v', state: 'Online', product: 'valorant' },
    ],
    lobby: null, champSelect: null, game: null,
    live: {
      ok: true, queue: 'ARAM: Mayhem', map: 'Howling Abyss', scoreOne: 12, scoreTwo: 7, duration: 640,
      teamOne: [
        { name: 'Mira', tag: 'cat', puuid: 'p-self', champion: 'Ahri', championId: 103, kills: 5, deaths: 2, assists: 6, level: 11, local: true, rank: 'Platinum II', lp: 64, party: 1 },
        { name: 'Kai', tag: 'mid', puuid: 'p-1', champion: 'Ornn', championId: 79, kills: 1, deaths: 3, assists: 9, level: 9, rank: 'Gold II', lp: 42, party: 1 },
        { name: 'Rin', tag: 'sup', puuid: 'p-2', champion: 'Lulu', championId: 117, kills: 0, deaths: 4, assists: 11, level: 8, party: 2 },
      ],
      teamTwo: [
        { name: 'FoeOne', tag: 'x', puuid: 'p-90', champion: 'Yasuo', championId: 157, kills: 4, deaths: 4, assists: 2, level: 10, rank: 'Diamond IV', lp: 12, party: 3 },
        { name: 'FoeTwo', tag: 'y', puuid: 'p-91', champion: 'Ashe', championId: 22, kills: 2, deaths: 3, assists: 5, level: 9, party: 3 },
      ],
    },
  });
  let phase = 'idle';
  const state = mock.mkState('Menu');
  await page.route('**/api/**', (r) => {
    const u = r.request().url();
    if (/\/api\/art\?/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"></svg>' });
    if (/\/api\/league\/state/.test(u)) return json(r, phase === 'live' ? liveLol : idleLol);
    if (/\/api\/league\/(asset|champimg|perkimg|augimg)/.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', body: PNG });
    if (/\/api\/league\/history/.test(u)) return json(r, { matches: [], stats: { games: 0, champions: [], modes: [] } });
    if (/\/api\/league\/feeds/.test(u)) return json(r, { patches: [], news: [], esports: [], at: now() });
    if (/\/api\/league\/build/.test(u)) return json(r, { championId: 103, champion: 'Ahri', games: 0, wins: 0, winRate: 0, core: [], starters: [], boots: [], note: '' });
    if (/\/api\/league\/blitz/.test(u)) return json(r, { ok: false, rows: [] });
    if (/\/api\/league\/social|\/api\/social/.test(u)) return json(r, { watch: [], unfriends: [], renames: [] });
    if (/\/api\/state/.test(u)) return json(r, state);
    if (/\/api\/history/.test(u)) return json(r, { matches: [] });
    if (/\/api\/rr/.test(u)) return json(r, mock.rr);
    return json(r, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [] });
  });

  const enterLol = async () => {
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForTimeout(1600);
    await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
    await page.evaluate(() => document.getElementById('game-switch').click());
    await page.waitForTimeout(1400);
    return page.evaluate(() => document.body.getAttribute('data-game'));
  };
  const fitInfo = () => page.evaluate(() => {
    const de = document.documentElement, pane = document.getElementById('pane-live');
    const grid = document.querySelector('#live-league > .friends');
    const r = (n) => (n ? { sh: n.scrollHeight, ch: n.clientHeight, ov: getComputedStyle(n).overflowY } : null);
    return { docH: de.scrollHeight, winH: window.innerHeight, docW: de.scrollWidth, winW: window.innerWidth, pane: r(pane), grid: r(grid),
      board: document.getElementById('board') ? r(document.getElementById('board')) : null };
  });

  // ---------- 1. Idle: crowded League friends band ----------
  const mode = await enterLol();
  check('LOLVET mode is on (idle state)', mode === 'lol', mode);
  const cards = await page.evaluate(() => {
    const root = document.getElementById('live-league');
    if (!root) return [];
    return [...root.querySelectorAll('.pcard')].filter((c) => c.getBoundingClientRect().height > 0).map((c) => {
      const pill = c.querySelector('.pill');
      const ps = pill ? getComputedStyle(pill) : null;
      return {
        text: clean(c.textContent), pill: clean(pill ? pill.textContent : ''), cls: pill ? pill.className : '',
        bg: ps ? ps.backgroundColor : '', img: ps ? ps.backgroundImage : '', color: ps ? ps.color : '', title: pill ? pill.title : '',
        edge: getComputedStyle(c).boxShadow || '',
        rect: c.getBoundingClientRect().toJSON(),
      };
    });
  });
  const card = (n) => cards.find((c) => new RegExp('(^|\\s)' + n).test((c.text.match(/^(\S+)/) || [])[1] || '') || c.text.indexOf(n) === 0 || new RegExp('\\b' + n + '\\b').test(c.text));
  check('friends band is visible and lists the nine League friends (the Val friend stays out)', cards.length === 9 && cards.every((c) => c.rect.height > 0 && c.rect.width > 0) && !cards.some((c) => /\bVal\b/.test(c.text)), JSON.stringify(cards.map((c) => c.pill + ':' + c.text.slice(0, 10))));
  const kai = card('Kai'), rin = card('Rin'), sora = card('Sora'), nell = card('Nell'), taro = card('Taro');
  const pillOf = (c) => (c ? c.pill + ' | ' + c.cls : 'missing');
  check('each League state has its own pill: In game / Online / In queue / In champ select / In lobby',
    !!kai && kai.pill === 'In game' && /\bingame\b/.test(kai.cls) && !!rin && rin.pill === 'Online' && /\bonline\b/.test(rin.cls) && !/\bingame\b/.test(rin.cls) &&
    !!sora && sora.pill === 'In queue' && /\bqueue\b/.test(sora.cls) && !!nell && /champ select/i.test(nell.pill) && /\bselect\b/.test(nell.cls) && !!taro && /in lobby/i.test(taro.pill) && /\binlobby\b/.test(taro.cls),
    JSON.stringify({ kai: pillOf(kai), rin: pillOf(rin), sora: pillOf(sora), nell: pillOf(nell), taro: pillOf(taro) }));
  const onlineCards = cards.filter((c) => /\bonline\b/.test(c.cls));
  check('in-game pill is a gold fill, plain online pills are grey (different colours)', !!kai && /linear-gradient/.test(kai.img) && /230, 205, 148/.test(kai.img) && onlineCards.length >= 3 && onlineCards.every((c) => c.bg === onlineCards[0].bg && !/linear-gradient/.test(c.img)) && (kai.bg !== onlineCards[0].bg || kai.img !== onlineCards[0].img),
    JSON.stringify({ kaiImg: kai && kai.img.slice(0, 60), kaiBg: kai && kai.bg, onlineBg: onlineCards[0] && onlineCards[0].bg }));
  const tones = { ingame: kai && kai.img + kai.bg, online: onlineCards[0] && onlineCards[0].img + onlineCards[0].bg, queue: sora && sora.img + sora.bg, select: nell && nell.img + nell.bg, inlobby: taro && taro.img + taro.bg };
  check('queue, champ select and lobby pills each have a colour of their own', new Set(Object.values(tones)).size === 5, JSON.stringify(Object.keys(tones).map((k) => k + '=' + String(tones[k]).slice(0, 42))));
  check('in-game card carries the mode in its tooltip and a gold edge', !!kai && /ARAM: Mayhem/.test(kai.title) && /200, 170, 110/.test(kai.edge), JSON.stringify({ title: kai && kai.title, edge: kai && kai.edge }));
  const fitIdle1366 = await fitInfo();
  check('idle Live fits 1366x768 without scrolling (pane not scrollable, crowding friends grid fits)', fitIdle1366.docH <= fitIdle1366.winH + 1 && fitIdle1366.pane.ov === 'hidden' && fitIdle1366.pane.sh <= fitIdle1366.pane.ch + 1 && !!fitIdle1366.grid && fitIdle1366.grid.sh <= fitIdle1366.grid.ch + 1 && fitIdle1366.docW <= fitIdle1366.winW + 1,
    JSON.stringify(fitIdle1366));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(500);
  const fitIdle1280 = await fitInfo();
  check('idle Live fits 1280x720 without scrolling', fitIdle1280.docH <= fitIdle1280.winH + 1 && fitIdle1280.pane.ov === 'hidden' && fitIdle1280.pane.sh <= fitIdle1280.pane.ch + 1 && !!fitIdle1280.grid && fitIdle1280.grid.sh <= fitIdle1280.grid.ch + 1,
    JSON.stringify(fitIdle1280));

  // ---------- 2. Live match: ranks, parties, team average ----------
  await page.setViewportSize({ width: 1366, height: 768 });
  phase = 'live';
  const mode2 = await enterLol();
  check('LOLVET mode is on (live match state)', mode2 === 'lol' && await page.evaluate(() => document.getElementById('pane-live').classList.contains('match')), mode2);
  const board = await page.evaluate(() => {
    const b = document.getElementById('board');
    if (!b) return { rows: [], teams: [] };
    return {
      score: clean((document.getElementById('score') || {}).textContent || ''),
      phase: clean((document.getElementById('phase') || {}).textContent || ''),
      rows: [...b.querySelectorAll('.team .row')].map((p) => ({
        name: clean(((p.querySelector('.who') || {}).firstChild || {}).textContent || ''),
        me: p.classList.contains('self'),
        agent: clean(((p.querySelector('.live-agent') || {}).textContent) || ''),
        rank: clean(((p.querySelector('.ranks .hrank') || {}).textContent) || ''),
        party: clean(((p.querySelector('.squad') || {}).textContent) || ''),
      })),
      teams: [...b.querySelectorAll('.team .team-head')].map((n) => clean(n.textContent)),
    };
  });
  const row = (n) => board.rows.find((r) => r.name.indexOf(n) === 0);
  check('live board lists all five players with the kill score', board.rows.length === 5 && /12/.test(board.score) && /7/.test(board.score), JSON.stringify({ score: board.score, rows: board.rows.map((r) => r.name) }));
  const kaiRow = row('Kai'), miraRow = row('Mira'), rinRow = row('Rin'), foeOne = row('FoeOne'), foeTwo = row('FoeTwo');
  check('board shows League ranks from the live data (Kai Gold II, Mira Plat II, FoeOne Diamond IV)',
    !!kaiRow && kaiRow.rank === 'Gold II' && !!miraRow && miraRow.rank === 'Plat II' && !!foeOne && foeOne.rank === 'Diamond IV' && !!rinRow && rinRow.rank === '',
    JSON.stringify({ kai: kaiRow && kaiRow.rank, mira: miraRow && miraRow.rank, rin: rinRow && rinRow.rank, foeOne: foeOne && foeOne.rank }));
  check('unknown rank stays blank on the board (FoeTwo has no rank mark)', !!foeTwo && foeTwo.rank === '', JSON.stringify(foeTwo));
  check('party tags come through: Kai shares your party (PA), Rin is PB, FoeOne & FoeTwo share PC',
    !!kaiRow && kaiRow.party === 'PA' && !!miraRow && miraRow.party === 'PA' && !!rinRow && rinRow.party === 'PB' && !!foeOne && foeOne.party === 'PC' && !!foeTwo && foeTwo.party === 'PC' && !!miraRow && miraRow.me,
    JSON.stringify({ kai: kaiRow && kaiRow.party, mira: miraRow && miraRow.party, rin: rinRow && rinRow.party, foeOne: foeOne && foeOne.party, foeTwo: foeTwo && foeTwo.party }));
  check('team header counts the ranked players (avg of 2 ranked · Platinum 2 / avg of 1 ranked · Ascendant 1)', board.teams.length === 2 && /avg of 2 ranked/.test(board.teams[0]) && /Platinum 2/.test(board.teams[0]) && /avg of 1 ranked/.test(board.teams[1]) && /Ascendant 1/.test(board.teams[1]),
    JSON.stringify(board.teams));
  const fitLive = await fitInfo();
  check('live match fits 1366x768 without a pane scrollbar', fitLive.docH <= fitLive.winH + 1 && fitLive.pane.sh <= fitLive.pane.ch + 1 && fitLive.docW <= fitLive.winW + 1 && !!fitLive.board && fitLive.board.sh <= fitLive.board.ch + 1,
    JSON.stringify(fitLive));
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  summary();
})().catch((e) => { console.error(e); process.exit(1); });
