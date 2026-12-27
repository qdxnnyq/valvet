// First-open game setup probe: on a fresh install a setup popup asks which
// games are played (Valorant, League of Legends) with one slider each, before
// the tutorial. Both sliders start on; the last slider cannot be turned off.
// Picking one game hides the game switch and locks the app to that game (the
// other game disappears), picking both keeps the switch and starts the tour.
// The choice sticks across reloads and can be changed in Settings.
const { launch, BASE, check, summary, clean } = require('./harness.cjs');
const mock = require('./fixture.cjs');

(async () => {
  const browser = await launch();
  const errors = [];

  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  const wire = async (viewport) => {
    const ctx = await browser.newContext({ viewport: viewport || { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
    await page.route('**/api/**', (r) => {
      const u = r.request().url();
      if (/\/api\/art\?/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#ff5fa2"/></svg>' });
      if (/\/api\/state/.test(u)) return json(r, mock.mkState('Menu'));
      if (/\/api\/history/.test(u)) return json(r, { matches: mock.historyRows });
      if (/\/api\/rr/.test(u)) return json(r, mock.rr);
      if (/\/api\/league\/champimg/.test(u)) return r.fulfill({ status: 404, body: '' });
      return json(r, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [], url: '', version: '', champions: [], skins: [], emotes: [], wards: [], chromas: [], friends: [], party: [] });
    });
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(900);
    return { ctx, page };
  };
  const state = (page) => page.evaluate(() => {
    const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    const vis = (id) => { const n = document.getElementById(id); if (!n || n.hidden) return false; const s = getComputedStyle(n); return s.display !== 'none' && s.visibility !== 'hidden' && n.getClientRects().length > 0; };
    const val = document.getElementById('setup-val'), lol = document.getElementById('setup-lol');
    const sw = document.getElementById('game-switch');
    return {
      setup: vis('game-setup'), tour: vis('tour'),
      valOn: !!(val && val.checked), lolOn: !!(lol && lol.checked),
      goDisabled: !!(document.getElementById('setup-go') || {}).disabled,
      note: clean((document.getElementById('setup-note') || {}).textContent || ''),
      title: clean((document.getElementById('setup-title') || {}).textContent || ''),
      kicker: clean((document.getElementById('setup-kicker') || {}).textContent || ''),
      games: document.body.getAttribute('data-games') || '',
      game: document.body.getAttribute('data-game') || '',
      switchShown: !!sw && getComputedStyle(sw).display !== 'none' && sw.getClientRects().length > 0,
      lolNav: vis('lol-nav'),
      valNav: [...document.querySelectorAll('nav.nav')].some((n) => getComputedStyle(n).display !== 'none'),
      saved: localStorage.getItem('valvet-games') || '',
      tourSeen: localStorage.getItem('valvet-tour') || '',
      sliders: document.querySelectorAll('#game-setup input[type="checkbox"][role="switch"]').length,
    };
  });

  // 1. Fresh install: setup comes before the tutorial, both games on.
  const a = await wire();
  const s1 = await state(a.page);
  check('first open: game setup shows before the tutorial with two sliders, both on',
    s1.setup && !s1.tour && s1.sliders === 2 && s1.valOn && s1.lolOn && !s1.goDisabled && s1.title === 'Which games do you play?' && s1.kicker === 'First open' && s1.saved === '',
    JSON.stringify(s1));

  // 2. Sliders: one off shows what will be hidden; the last one cannot go off.
  await a.page.evaluate(() => document.getElementById('setup-lol').click());
  await a.page.waitForTimeout(150);
  const s2 = await state(a.page);
  check('slider off: turning League off names the single-game result', s2.setup && s2.valOn && !s2.lolOn && /Only Valvet \(Valorant\)/.test(s2.note) && !s2.goDisabled, JSON.stringify(s2));
  await a.page.evaluate(() => document.getElementById('setup-val').click());
  await a.page.waitForTimeout(150);
  const s3 = await state(a.page);
  check('slider guard: the last game cannot be switched off', s3.setup && s3.valOn && !s3.lolOn && !s3.goDisabled && /Only Valvet/.test(s3.note), JSON.stringify(s3));

  // 3. Both on -> Continue: the tour starts, the game switch stays.
  await a.page.evaluate(() => document.getElementById('setup-lol').click());
  await a.page.waitForTimeout(120);
  await a.page.evaluate(() => document.getElementById('setup-go').click());
  await a.page.waitForTimeout(700);
  const s4 = await state(a.page);
  check('both games: Continue saves both, closes setup and starts the tutorial with the switch shown',
    !s4.setup && s4.tour && s4.saved === 'both' && s4.games === 'both' && s4.switchShown && s4.game === 'val' && s4.kicker === 'First open',
    JSON.stringify(s4));
  await a.ctx.close();

  // 4. Valorant only: switch disappears, app stays in Valvet, tour starts.
  const b = await wire();
  await b.page.evaluate(() => document.getElementById('setup-lol').click());
  await b.page.waitForTimeout(120);
  await b.page.evaluate(() => document.getElementById('setup-go').click());
  await b.page.waitForTimeout(700);
  const s5 = await state(b.page);
  check('Valorant only: switch is gone, Valvet stays, tutorial starts after setup',
    !s5.setup && s5.saved === 'val' && s5.games === 'val' && s5.game === 'val' && !s5.switchShown && s5.valNav && s5.tour,
    JSON.stringify(s5));
  await b.page.reload({ waitUntil: 'domcontentloaded' });
  await b.page.waitForTimeout(900);
  const s6 = await state(b.page);
  check('Valorant only after reload: no setup again, switch still gone', !s6.setup && s6.games === 'val' && s6.game === 'val' && !s6.switchShown && s6.saved === 'val', JSON.stringify(s6));
  // The hidden switch cannot be flipped by anything clicking it.
  await b.page.evaluate(() => document.getElementById('game-switch').click());
  await b.page.waitForTimeout(300);
  const s7 = await state(b.page);
  check('Valorant only: the locked mode cannot be switched to League', s7.game === 'val' && !s7.switchShown, JSON.stringify(s7));
  await b.ctx.close();

  // 5. League only: League mode straight away, switch gone, no Valvet tour.
  const c = await wire();
  await c.page.evaluate(() => document.getElementById('setup-val').click());
  await c.page.waitForTimeout(150);
  const s8 = await state(c.page);
  check('League only: note names LOLVET before continuing', s8.valOn === false && s8.lolOn && /Only LOLVET \(League of Legends\)/.test(s8.note), JSON.stringify(s8));
  await c.page.evaluate(() => document.getElementById('setup-go').click());
  await c.page.waitForTimeout(900);
  const s9 = await state(c.page);
  check('League only: app is LOLVET with the Valvet switch, nav and tutorial gone',
    !s9.setup && s9.saved === 'lol' && s9.games === 'lol' && s9.game === 'lol' && !s9.switchShown && s9.lolNav && !s9.valNav && !s9.tour && s9.tourSeen === 'done',
    JSON.stringify(s9));
  await c.page.reload({ waitUntil: 'domcontentloaded' });
  await c.page.waitForTimeout(900);
  const s10 = await state(c.page);
  check('League only after reload: opens in LOLVET, no setup, switch still gone', !s10.setup && s10.saved === 'lol' && s10.game === 'lol' && !s10.switchShown && s10.lolNav && s10.tourSeen === 'done', JSON.stringify(s10));

  // 6. Settings > Change games brings the setup back and re-enables Valvet.
  await c.page.evaluate(() => document.getElementById('tab-settings').click());
  await c.page.waitForTimeout(500);
  const hasCard = await c.page.evaluate(() => { const n = document.getElementById('games-card'); return !!n && !n.hidden && /League of Legends only/.test(document.getElementById('set-games-note').textContent); });
  check('settings: games card shows the current choice with a Change games button', hasCard, hasCard ? '' : 'games card missing');
  await c.page.evaluate(() => document.getElementById('set-games-open').click());
  await c.page.waitForTimeout(300);
  const s11 = await state(c.page);
  check('settings: Change games reopens the setup with the saved sliders', s11.setup && s11.kicker === 'Games' && s11.title === 'Change games' && !s11.valOn && s11.lolOn, JSON.stringify(s11));
  await c.page.evaluate(() => document.getElementById('setup-val').click());
  await c.page.waitForTimeout(120);
  await c.page.evaluate(() => document.getElementById('setup-go').click());
  await c.page.waitForTimeout(700);
  const s12 = await state(c.page);
  const note2 = await c.page.evaluate(() => String(document.getElementById('set-games-note').textContent || '').replace(/\s+/g, ' ').trim());
  check('settings: turning Valorant back on brings the game switch back', !s12.setup && s12.saved === 'both' && s12.games === 'both' && s12.switchShown && s12.game === 'lol' && note2 === 'Valorant and League of Legends', JSON.stringify(Object.assign({ note2 }, s12)));
  await c.page.evaluate(() => document.getElementById('game-switch').click());
  await c.page.waitForTimeout(700);
  const s13 = await state(c.page);
  check('settings: with both games the switch works again', s13.game === 'val' && s13.switchShown && s13.valNav, JSON.stringify(s13));
  await c.ctx.close();

  // 7. Phone-sized window: the card fits with room to spare and nothing overflows.
  const d = await wire({ width: 390, height: 844 });
  const fit = await d.page.evaluate(() => {
    const card = document.querySelector('#game-setup .setup-card').getBoundingClientRect();
    const rows = [...document.querySelectorAll('#game-setup .setup-game')].map((n) => { const r = n.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
    return { left: Math.round(card.left), right: Math.round(card.right), top: Math.round(card.top), bottom: Math.round(card.bottom), vw: innerWidth, vh: innerHeight, scrollW: document.documentElement.scrollWidth, rows };
  });
  check('phone: the setup card fits the window and the game rows stay side by side',
    fit.left >= 0 && fit.right <= fit.vw && fit.top >= 0 && fit.bottom <= fit.vh && fit.scrollW <= fit.vw && fit.rows.length === 2 && fit.rows.every((r) => r.w > 280 && r.h <= 90),
    JSON.stringify(fit));
  await d.ctx.close();

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  summary();
})().catch((e) => { console.error('PROBE CRASH', e); process.exit(2); });
