// Share probe: the last-game card is a 1200x630 PNG built from the postCard
// model, the Share button on it falls back from the OS share sheet to the
// clipboard to a download, and the duo card computes a teammate's record from
// saved matches only and downloads as valvet-duo-<name>.png.
const fs = require('fs');
const { launch, BASE, check, summary } = require('./harness.cjs');
const mock = require('./fixture.cjs');

const now = Date.now();
const noon = (daysAgo) => { const d = new Date(now - daysAgo * 86400000); d.setHours(12, 0, 0, 0); return d.getTime(); };
function mk(i, o) {
  const players = [
    { name: 'You', tag: 'val', puuid: 'you-puuid', agent: 'Jett', team: 'Attackers', you: true, kills: '20', deaths: '12' },
  ];
  if (o.mate === 'same') players.push({ name: 'Mina', tag: 'one', puuid: 'mate-1', agent: 'Killjoy', team: 'Attackers', kills: '12', deaths: '11' });
  if (o.mate === 'enemy') players.push({ name: 'Mina', tag: 'one', puuid: 'mate-1', agent: 'Killjoy', team: 'Defenders', enemy: true, kills: '12', deaths: '11' });
  players.push({ name: 'Rin', tag: 'two', puuid: 'mate-2', agent: 'Omen', team: 'Attackers', kills: '10', deaths: '13' });
  return {
    id: 'duo-' + i, started: o.ts, when: new Date(o.ts).toISOString(), map: o.map, mode: 'Competitive', agent: 'Jett',
    score1: o.score1, score2: o.score2, won: o.score1 > o.score2, team1: 'Attackers', team2: 'Defenders', players, rounds: [], edges: [],
  };
}
// Chronological: W, W, L, W, W with Mina on the team, plus one win where she
// is an enemy (must be ignored) and one loss on another day (also ignored).
const DUO = [
  mk(1, { ts: noon(6) + 3600000, map: 'Ascent', score1: 13, score2: 9, mate: 'same' }),
  mk(2, { ts: noon(5) + 3600000, map: 'Bind', score1: 13, score2: 7, mate: 'same' }),
  mk(3, { ts: noon(4) + 3600000, map: 'Haven', score1: 10, score2: 13, mate: 'same' }),
  mk(4, { ts: noon(3) + 3600000, map: 'Ascent', score1: 13, score2: 11, mate: 'same' }),
  mk(5, { ts: noon(2) + 3600000, map: 'Lotus', score1: 13, score2: 8, mate: 'same' }),
  mk(6, { ts: noon(6) + 7200000, map: 'Split', score1: 13, score2: 2, mate: 'enemy' }),
  mk(7, { ts: noon(1) + 3600000, map: 'Split', score1: 7, score2: 13, mate: undefined }),
];

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 160)); });
  await page.addInitScript(() => {
    localStorage.setItem('valvet-tour', 'done');
    localStorage.setItem('valvet-tour-done', '1');
    localStorage.setItem('valvet-first-run', 'done');
    localStorage.setItem('valvet-notes', '999');
    localStorage.setItem('valvet-polling', 'responsive');
    localStorage.setItem('valvet-pinned-duo', JSON.stringify({ name: 'Mina', tag: 'one', puuid: 'mate-1' }));
    // Force the deterministic path: no OS share sheet, clipboard refused.
    try { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); } catch (e) {}
    try { Object.defineProperty(navigator, 'clipboard', { value: { write: () => Promise.reject(new Error('blocked')), writeText: () => Promise.reject(new Error('blocked')) }, configurable: true }); } catch (e) {}
  });
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (/\/api\/art\?/.test(url)) return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#ff5fa2"/></svg>' });
    if (/\/api\/state/.test(url)) return json(mock.mkState('Menu'));
    if (/\/api\/history/.test(url)) return json({ matches: DUO });
    if (/\/api\/rr/.test(url)) return json({ week: 0, points: [] });
    return json({ ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [], url: '', version: '' });
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2600);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });

  // ---- Last-game card: 1200x630 PNG, painted (not blank) ----
  const card = await page.evaluate(async () => {
    const rounds = [];
    for (let n = 1; n <= 22; n++) rounds.push({ n, you: n % 3 !== 0, won: n % 3 !== 0 });
    postCard = {
      title: 'Ascent', mode: 'Competitive', agent: 'Jett', kda: '24 / 12 / 5', hs: '38%', acs: '312', adr: '168',
      score: '13–9', won: true, mvp: true, svp: false, rr: '+18', line: '24 / 12 / 5 · 38% HS · 168 ADR · 312 ACS · +18 RR', rounds,
    };
    const blob = await postCardBlob();
    if (!blob) return { blob: false };
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = 200; c.height = 105;
    const pen = c.getContext('2d');
    pen.drawImage(bmp, 0, 0, 200, 105);
    const data = pen.getImageData(0, 0, 200, 105).data;
    const colors = new Set();
    for (let i = 0; i < data.length; i += 4 * 37) colors.add(data[i] + ',' + data[i + 1] + ',' + data[i + 2]);
    return { blob: true, type: blob.type, size: blob.size, w: bmp.width, h: bmp.height, colors: colors.size };
  });
  check('last-game card: 1200x630 PNG blob', card.blob && card.type === 'image/png' && card.w === 1200 && card.h === 630 && card.size > 8000, JSON.stringify(card));
  check('last-game card: painted with many colours (not blank)', card.colors > 12, 'colors=' + card.colors);

  // ---- Share button on the last-game card downloads the new card ----
  const dl1 = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await page.evaluate(() => { const b = document.getElementById('post-share'); b.click(); });
  const got1 = await dl1;
  let fileOk = false;
  let bytes = 0;
  if (got1) {
    const p = await got1.path();
    const buf = fs.readFileSync(p);
    bytes = buf.length;
    fileOk = buf.subarray(0, 8).equals(PNG) && buf.length > 8000;
  }
  check('share button: downloads valvet-last-game.png', !!got1 && got1.suggestedFilename() === 'valvet-last-game.png', got1 ? got1.suggestedFilename() : 'no download');
  check('share button: downloaded file is a real PNG', fileOk, 'bytes=' + bytes);
  check('share button: label exists in the last-game card', await page.evaluate(() => !!document.querySelector('#post-actions #post-share, .post-actions #post-share')));

  // ---- Duo model: only same-team saved games count ----
  const duo = await page.evaluate((rows) => {
    const saved = history;
    history = rows;
    try {
      const savedYou = typeof latestState !== 'undefined' ? latestState : null;
      const m = ideasDuoModel({ name: 'Mina', tag: 'one', puuid: 'mate-1' });
      const none = ideasDuoModel({ name: 'Nobody', tag: 'zzz', puuid: 'nobody' });
      return { m, noneGames: none.games, noneRate: none.rate, noneStreak: none.streak };
    } finally { history = saved; }
  }, DUO);
  const m = duo.m;
  check('duo model: 5 games together, 4–1, 80%', m.games === 5 && m.wins === 4 && m.losses === 1 && m.rate === 80, JSON.stringify({ g: m.games, w: m.wins, l: m.losses, r: m.rate }));
  check('duo model: enemy game and solo game ignored', m.games === 5, 'games=' + m.games);
  check('duo model: average rounds 22.0 and 2-game win streak', Math.abs(m.rounds - 22) < 0.01 && m.streak === 2, JSON.stringify({ rounds: m.rounds, streak: m.streak }));
  check('duo model: last game together is Lotus, win 13–8', m.last && m.last.map === 'Lotus' && m.last.won === true && m.last.score === '13–8', JSON.stringify(m.last));
  check('duo model: unknown teammate has no games and no streak', duo.noneGames === 0 && duo.noneRate === 0 && duo.noneStreak === 0, JSON.stringify(duo));

  // ---- Duo card canvas ----
  const canvas = await page.evaluate((rows) => {
    const saved = history;
    history = rows;
    try {
      const model = ideasDuoModel({ name: 'Mina', tag: 'one', puuid: 'mate-1' });
      const c = ideasDuoCanvas(model);
      const pen = c.getContext('2d');
      const sample = pen.getImageData(0, 0, c.width, c.height).data;
      const colors = new Set();
      for (let i = 0; i < sample.length; i += 4 * 97) colors.add(sample[i] + ',' + sample[i + 1] + ',' + sample[i + 2]);
      return { w: c.width, h: c.height, colors: colors.size, title: model.you + ' + ' + model.name + '#' + model.tag };
    } finally { history = saved; }
  }, DUO);
  check('duo canvas: 1200x630 and painted', canvas.w === 1200 && canvas.h === 630 && canvas.colors > 10, JSON.stringify(canvas));
  check('duo canvas: headline uses both names', /\+ Mina#one/.test(canvas.title), canvas.title);

  // ---- Pinned duo card on History offers Share card and downloads the PNG ----
  await page.evaluate((rows) => { history = rows; }, DUO);
  await page.evaluate(() => document.getElementById('tab-history').click());
  await page.waitForTimeout(900);
  const pin = await page.evaluate(() => {
    const card = document.querySelector('.pinned-duo-card');
    if (!card) return { missing: true };
    const btns = [...card.querySelectorAll('button')].map((b) => b.textContent.replace(/\s+/g, ' ').trim());
    return { missing: false, title: (card.querySelector('h2') || {}).textContent || '', btns };
  });
  check('pinned duo card: has a Share card button', !pin.missing && pin.btns.includes('Share card'), JSON.stringify(pin));
  const dl2 = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await page.evaluate(() => {
    const card = document.querySelector('.pinned-duo-card');
    const btn = card && [...card.querySelectorAll('button')].find((b) => /Share card/.test(b.textContent));
    if (btn) btn.click();
  });
  const got2 = await dl2;
  let duoOk = false;
  let duoBytes = 0;
  if (got2) {
    const p = await got2.path();
    const buf = fs.readFileSync(p);
    duoBytes = buf.length;
    duoOk = buf.subarray(0, 8).equals(PNG) && buf.length > 8000;
  }
  check('pinned duo card: Share card downloads valvet-duo-mina.png', !!got2 && got2.suggestedFilename() === 'valvet-duo-mina.png', got2 ? got2.suggestedFilename() : 'no download');
  check('pinned duo card: downloaded file is a real PNG', duoOk, 'bytes=' + duoBytes);

  check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 240));
  await browser.close();
  summary();
})();
