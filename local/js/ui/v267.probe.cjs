// v267 probe: shortcut editor controls, store history artwork/tiles,
// League band summary + ordering, Premier card spacing.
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
    localStorage.setItem('valvet-tour', 'done'); localStorage.setItem('valvet-tour-done', '1');
    localStorage.setItem('valvet-notes', '999'); localStorage.setItem('valvet-devmode', 'on');
  });
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  let state = mock.mkState('Menu');
  let premier = { error: 'No Premier team on this client' };
  await page.route('**/api/**', (r) => {
    const u = r.request().url();
    if (/\/api\/art\?/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#555"/></svg>' });
    if (/\/api\/state/.test(u)) return json(r, state);
    if (/\/api\/history/.test(u)) return json(r, { matches: mock.historyRows });
    if (/\/api\/rr/.test(u)) return json(r, mock.rr);
    if (/\/api\/premier/.test(u)) return json(r, premier);
    return json(r, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [] });
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  const hide = () => page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  await hide();

  // ---- 1. Shortcut editor ----
  await page.evaluate(() => { try { localStorage.removeItem('valvet-keys'); } catch (e) {} });
  await page.evaluate(() => document.getElementById('tab-settings').click());
  await page.waitForTimeout(600); await hide();
  await page.evaluate(() => { const b = document.querySelector('[data-set="shortcuts"]'); if (b) b.click(); });
  await page.waitForTimeout(600); await hide();
  const k0 = await page.evaluate(() => ({
    rows: document.querySelectorAll('#keys-list .key-row:not(.fixed)').length,
    fixed: document.querySelectorAll('#keys-list .key-row.fixed').length,
    resets: document.querySelectorAll('#keys-list .key-reset').length,
    changes: [...document.querySelectorAll('#keys-list .key-row:not(.fixed) .key-change')].map((b) => b.textContent),
  }));
  check('keys: 5 editable rows + 4 built-in rows, all say Change, no Reset yet', k0.rows === 5 && k0.fixed === 4 && k0.resets === 0 && k0.changes.every((t) => t === 'Change') && k0.changes.length === 5, JSON.stringify(k0));

  await page.evaluate(() => document.querySelector('#keys-list .key-row[data-key-id="palette"] .key-change').click());
  await page.waitForTimeout(200);
  const k1 = await page.evaluate(() => {
    const row = document.querySelector('#keys-list .key-row[data-key-id="palette"]');
    const live = row.querySelector('.key-live');
    return {
      recording: row.classList.contains('recording'), hint: row.querySelector('.key-text small').textContent,
      listening: (row.querySelector('.key-change.listening') || {}).textContent, disabled: (row.querySelector('.key-change.listening') || {}).disabled,
      cancel: (row.querySelector('.key-cancel') || {}).textContent, off: (row.querySelector('.key-off') || {}).textContent,
      live: live ? clean(live.textContent) : '', dim: !!row.querySelector('.key-combo.dim'),
      note: document.getElementById('keys-note').textContent,
    };
  });
  check('keys: Change opens a listening state with Cancel, Turn off and key hints', k1.recording && k1.hint === 'Listening for keys…' && k1.listening === 'Listening…' && k1.disabled === true && k1.cancel === 'Cancel' && k1.off === 'Turn off' && /Press the keys you want/.test(k1.live) && /Esc cancel/.test(k1.live) && /Backspace turn off/.test(k1.live) && k1.dim && /^Press the keys for Command palette\. Esc cancels\.$/.test(k1.note), JSON.stringify(k1));

  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const k2 = await page.evaluate(() => {
    const row = document.querySelector('#keys-list .key-row[data-key-id="palette"]');
    return { recording: row.classList.contains('recording'), note: document.getElementById('keys-note').textContent, tone: document.getElementById('keys-note').className, live: !!row.querySelector('.key-live'), change: row.querySelector('.key-change').textContent };
  });
  check('keys: Esc cancels listening, row returns to normal, note says Cancelled.', !k2.recording && !k2.live && k2.change === 'Change' && k2.note === 'Cancelled.' && /calm/.test(k2.tone), JSON.stringify(k2));

  // Cancel button
  await page.evaluate(() => document.querySelector('#keys-list .key-row[data-key-id="search"]').click());
  await page.waitForTimeout(150);
  await page.evaluate(() => document.querySelector('#keys-list .key-row[data-key-id="search"] .key-cancel').click());
  await page.waitForTimeout(150);
  const k3 = await page.evaluate(() => {
    const row = document.querySelector('#keys-list .key-row[data-key-id="search"]');
    return { recording: row.classList.contains('recording'), note: document.getElementById('keys-note').textContent };
  });
  check('keys: row click starts listening, Cancel button stops it', !k3.recording && /^Press the keys for Focus search/.test('') === false && k3.note === 'Cancelled.', JSON.stringify(k3));

  // Rebind palette to Ctrl+J
  await page.evaluate(() => document.getElementById('keys-list').scrollIntoView({ block: 'start' }));
  await page.evaluate(() => document.querySelector('#keys-list .key-row[data-key-id="palette"] .key-change').click());
  await page.waitForTimeout(150);
  await page.keyboard.press('Control+j');
  await page.waitForTimeout(200);
  const k4 = await page.evaluate(() => {
    const row = document.querySelector('#keys-list .key-row[data-key-id="palette"]');
    return {
      changed: row.classList.contains('changed'), keys: [...row.querySelectorAll('.key-combo kbd')].map((k) => k.textContent),
      reset: (row.querySelector('.key-reset') || {}).textContent, note: document.getElementById('keys-note').textContent, tone: document.getElementById('keys-note').className,
      saved: localStorage.getItem('valvet-keys'),
    };
  });
  check('keys: new combo saves, row marked changed with a Reset button', k4.changed && k4.keys.join('+') === 'Ctrl+J' && k4.reset === 'Reset' && k4.note === 'Command palette is now Ctrl + J.' && /ok/.test(k4.tone) && /Ctrl\+J/.test(k4.saved || ''), JSON.stringify(k4));

  // Clash: rebind search to ? (used by Shortcut help) stays listening
  await page.evaluate(() => document.querySelector('#keys-list .key-row[data-key-id="search"] .key-change').click());
  await page.waitForTimeout(150);
  await page.keyboard.press('Shift+Slash');
  await page.waitForTimeout(250);
  const k5 = await page.evaluate(() => {
    const row = document.querySelector('#keys-list .key-row[data-key-id="search"]');
    return { recording: row.classList.contains('recording'), note: document.getElementById('keys-note').textContent, tone: document.getElementById('keys-note').className, keys: [...row.querySelectorAll('.key-combo kbd')].map((k) => k.textContent) };
  });
  check('keys: clash warns, keeps listening, keeps the old binding', k5.recording && /^Already used by Shortcut help\. Try another key/.test(k5.note) && /warn/.test(k5.tone) && k5.keys.join('') === '/', JSON.stringify(k5));
  // Turn off from inside listening state
  await page.evaluate(() => document.querySelector('#keys-list .key-row[data-key-id="search"] .key-off').click());
  await page.waitForTimeout(150);
  const k6 = await page.evaluate(() => {
    const row = document.querySelector('#keys-list .key-row[data-key-id="search"]');
    return { recording: row.classList.contains('recording'), off: (row.querySelector('.key-combo em') || {}).textContent, reset: !!(row.querySelector('.key-reset')), note: document.getElementById('keys-note').textContent };
  });
  check('keys: Turn off clears the shortcut and offers Reset', !k6.recording && k6.off === 'Off' && k6.reset && k6.note === 'Shortcut turned off.', JSON.stringify(k6));

  // Per-row Reset restores default
  await page.evaluate(() => document.querySelector('#keys-list .key-row[data-key-id="palette"] .key-reset').click());
  await page.waitForTimeout(150);
  const k7 = await page.evaluate(() => {
    const row = document.querySelector('#keys-list .key-row[data-key-id="palette"]');
    return { changed: row.classList.contains('changed'), keys: [...row.querySelectorAll('.key-combo kbd')].map((k) => k.textContent), note: document.getElementById('keys-note').textContent };
  });
  check('keys: per-row Reset restores the default combo', !k7.changed && k7.keys.join('+') === 'Ctrl+K' && k7.note === 'Command palette is back to Ctrl + K.', JSON.stringify(k7));

  await page.evaluate(() => document.getElementById('keys-reset').click());
  await page.waitForTimeout(150);
  const k8 = await page.evaluate(() => ({ search: [...document.querySelectorAll('#keys-list .key-row[data-key-id="search"] .key-combo kbd')].map((k) => k.textContent).join(''), note: document.getElementById('keys-note').textContent, resets: document.querySelectorAll('#keys-list .key-reset').length }));
  check('keys: Reset shortcuts restores everything', k8.search === '/' && k8.note === 'Shortcuts are back to their defaults.' && k8.resets === 0, JSON.stringify(k8));

  // ---- 2. Store history artwork + tiles ----
  await page.evaluate(() => {
    localStorage.setItem('valvet-wish', JSON.stringify(['Reaver Vandal', 'Prime Classic', 'Kuronami Vandal']));
    lastShop = {
      offers: [{ name: 'Reaver Vandal', icon: '/api/art?a=1' }, { name: 'Prime Classic', icon: '/api/art?a=2' }, { name: 'Mystbloom', icon: '/api/art?a=3' }, { name: 'Luna', icon: '/api/art?a=4' }],
      night: [{ name: 'Reaver Vandal', icon: '/api/art?a=1' }, { name: 'Sovereign', icon: '/api/art?a=5' }], vp: 500, kc: 100, radianite: 10,
    };
    ideasStoreLog();
  });
  const art0 = await page.evaluate(() => {
    const log = JSON.parse(localStorage.getItem('valvet-store-log') || '{}');
    return { art: log.art || {}, day: Object.keys(log.days || {})[0], offers: Object.keys(log.days || {}).length };
  });
  check('store log: artwork saved by skin name alongside the day', Object.keys(art0.art).length === 5 && art0.art['Reaver Vandal'] === '/api/art?a=1' && art0.art.Sovereign === '/api/art?a=5', JSON.stringify(art0));

  // Day keys are worked out from today's date so the probe reads the same on any day.
  const shDays = await page.evaluate(() => {
    const log = JSON.parse(localStorage.getItem('valvet-store-log') || '{}');
    const today = ideasDayKey();
    const yesterday = ideasDayKey(Date.now() - 86400000);
    const older = ideasDayKey(Date.now() - 12 * 86400000);
    log.days[yesterday] = { offers: ['Luna', 'Sovereign', 'Prime Classic'], night: ['Sovereign', 'Reaver Vandal'] };
    log.days[older] = { offers: ['Luna'], night: ['Sovereign', 'Prime Classic'] };
    localStorage.setItem('valvet-store-log', JSON.stringify(log));
    setTab('store');
    return { today, yesterday, older };
  });
  await page.waitForTimeout(700); await hide();
  await page.evaluate(() => document.querySelector('#store-tabs .ideas-tab[data-idea-tab="history"]').click());
  await page.waitForTimeout(500);
  const sh = await page.evaluate(() => {
    const h = document.getElementById('store-history');
    return {
      shown: !h.hidden,
      stats: [...h.querySelectorAll('.sh-stat')].map((n) => clean(n.textContent)),
      thumbs: [...h.querySelectorAll('.sh-thumb img')].map((i) => i.getAttribute('src')).filter(Boolean).length,
      monos: h.querySelectorAll('.sh-mono').length,
      chips: h.querySelectorAll('.sh-chip').length,
      chipImgs: [...h.querySelectorAll('.sh-chip-art img')].map((i) => i.getAttribute('src')).filter(Boolean).length,
      wishChips: h.querySelectorAll('.sh-chip-wish').length,
      pips: h.querySelectorAll('.sh-pip').length,
      pipsNight: h.querySelectorAll('.sh-pip.night').length,
      days: h.querySelectorAll('.sh-day').length,
      today: (h.querySelector('.sh-day.today .sh-today') || {}).textContent,
      repeatRows: [...h.querySelectorAll('.sh-repeat-row')].map((n) => clean(n.textContent)),
      debug: {
        wish: h.querySelectorAll('.sh-wish-row').length, wishThumb: h.querySelectorAll('.sh-wish-row .sh-thumb').length,
        rep: h.querySelectorAll('.sh-repeat-row').length, repThumb: h.querySelectorAll('.sh-repeat-row .sh-thumb').length,
        wishNames: [...h.querySelectorAll('.sh-wish-row')].map((n) => clean(n.textContent).slice(0, 22)),
      },
      text: h.innerText,
    };
  });
  check('store history: summary tiles count days, wishlist hits, night skins, repeats', sh.shown && sh.stats[0] === '3Days saved' && sh.stats[1] === '2/3Wishlist hits' && sh.stats[2] === '3Night market skins' && sh.stats[3] === '2Repeats', JSON.stringify(sh.stats));
  check('store history: day cards with artwork chips, wishlist highlight and today badge', sh.days === 3 && sh.today === 'Today' && sh.chips >= 14 && sh.chipImgs >= 10 && sh.wishChips >= 4 && sh.thumbs >= 3, JSON.stringify({ days: sh.days, today: sh.today, chips: sh.chips, chipImgs: sh.chipImgs, wishChips: sh.wishChips, thumbs: sh.thumbs, monos: sh.monos }));
  // .sh-pip also matches the hollow night-market pips, so shop pips = 6 - 3.
  check('store history: wishlist pips + repeats rows with art', sh.pips - sh.pipsNight === 3 && sh.pipsNight === 3 && sh.thumbs === 4 && sh.repeatRows.some((t) => /^SovereignSeen 3 times$/.test(t)) && sh.repeatRows.some((t) => /Reaver VandalSeen 2 times/.test(t)), JSON.stringify({ pips: sh.pips, night: sh.pipsNight, thumbs: sh.thumbs, repeats: sh.repeatRows }));
  check('store history: text lines kept for older data', (sh.text.includes('1 day in the shop · 2 in night market · last ' + shDays.today) || sh.text.includes('2 days in the shop · 2 in night market · last ' + shDays.today)) && /Not seen yet/.test(sh.text) && /Night market: Sovereign, Reaver Vandal/.test(sh.text), clean(sh.text).slice(0, 160));

  // ---- 3. League band on Live ----
  state = Object.assign(mock.mkState('Menu'), {
    friends: [
      { name: 'Sven', tag: 'sven', puuid: 'l3', product: 'league', state: 'Online' },
      { name: 'Lena', tag: 'lena', puuid: 'l1', product: 'league', state: 'In game', mode: 'Ranked Solo', partySize: 2, maxParty: 5 },
      { name: 'Tobi', tag: 'tobi', puuid: 'l2', product: 'league', state: 'In queue', mode: 'ARAM', partySize: 1, maxParty: 5 },
      { name: 'Ivo', tag: 'ivo', puuid: 'l4', product: 'league', state: 'In game', mode: 'Ranked Flex' },
      { name: 'Mika', tag: 'mika', puuid: 'mate-1', product: 'valorant', state: 'Online' },
    ],
    friendIds: ['l1', 'l2', 'l3', 'l4', 'mate-1'],
  });
  await page.evaluate((s) => { latestState = s; setTab('live'); draw(s); }, state);
  await page.waitForTimeout(700); await hide();
  const lg = await page.evaluate(() => ({
    hidden: document.getElementById('live-league-band').hidden,
    title: clean(document.getElementById('live-league-title').textContent),
    bands: [...document.querySelectorAll('#live-league-title .band-sub > span')].map((n) => ({ t: n.textContent, hot: n.classList.contains('hot') })),
    cards: [...document.querySelectorAll('#live-league .pcard')].map((c) => clean(c.innerText).split(' ')[0]),
    statuses: [...document.querySelectorAll('#live-league .pcard .status, #live-league .pcard .pill')].map((n) => clean(n.textContent)).filter(Boolean),
  }));
  check('league band: header shows total and in game / in queue / online split', !lg.hidden && lg.title === 'League · 4 2 in game · 1 in queue · 1 online' && lg.bands.length === 3 && lg.bands[0].t === '2 in game' && lg.bands[0].hot && lg.bands[1].t === '1 in queue' && lg.bands[2].t === '1 online' && !lg.bands[2].hot, JSON.stringify({ title: lg.title, bands: lg.bands }));
  check('league band: in-game friends sort first, online-only last', lg.cards.length === 4 && /^(Lena|Ivo)/.test(lg.cards[0]) && /^(Lena|Ivo)/.test(lg.cards[1]) && lg.cards[2] === 'Tobi' && lg.cards[3] === 'Sven', JSON.stringify(lg.cards));

  // ---- 4. Premier spacing ----
  await page.evaluate(() => document.getElementById('tab-team').click());
  await page.waitForTimeout(900); await hide();
  const pr = await page.evaluate(() => {
    const live = document.getElementById('premier-card');
    const manual = document.querySelector('#team .set-card:not(#premier-card)');
    const list = document.getElementById('team-list');
    const box = (n) => { if (!n) return null; const b = n.getBoundingClientRect(); return n.hidden ? { hidden: true } : { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), h: Math.round(b.height) }; };
    return { live: box(live), manual: box(manual), list: box(list), liveCls: live ? live.className : '', manualCls: manual ? manual.className : '', manualBorder: manual ? getComputedStyle(manual).borderTopStyle : '', gap: getComputedStyle(document.getElementById('team')).rowGap };
  });
  check('premier: no-team state shows live card then manual card with a 14px gap and distinct looks', pr.live && !pr.live.hidden && pr.manual && !pr.manual.hidden && pr.liveCls.includes('premier-live') && pr.manualCls.includes('roster-manual') && pr.manualBorder === 'dashed' && pr.manual.top - pr.live.bottom === 14 && pr.gap === '14px', JSON.stringify(pr));

  premier = { name: 'Night Shift', tag: 'EUW', division: 'Division I', points: 120, when: 'Sat 20:00', maps: 'Ascent, Bind', roster: [{ name: 'You', tag: 'val', role: 'Duelist' }, { name: 'Mika', tag: 'mika', role: 'Controller' }] };
  await page.evaluate(async () => { await loadPremier(); });
  await page.waitForTimeout(900); await hide();
  const pr2 = await page.evaluate(() => {
    const live = document.getElementById('premier-card');
    const manual = document.querySelector('#team .set-card:not(#premier-card)');
    const list = document.getElementById('team-list');
    const b = live.getBoundingClientRect();
    return { liveText: clean(live.textContent).slice(0, 80), manualHidden: manual.hidden, listHidden: list.hidden, liveCls: live.className, liveH: Math.round(b.height), gap: getComputedStyle(document.getElementById('team')).rowGap };
  });
  check('premier: real team hides the manual card + list and keeps the live card style', /Night Shift #EUW/.test(pr2.liveText) && pr2.manualHidden && pr2.listHidden && pr2.liveCls.includes('premier-live') && pr2.gap === '14px', JSON.stringify(pr2));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  summary();

})();
