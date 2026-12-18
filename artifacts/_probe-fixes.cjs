// Verifies three fixes: Alerts header card gone, Shortcuts repaint in English
// after el -> en-US, and simulator board rows carry agent artwork.
const { chromium } = require('/opt/freecode-tools/node_modules/playwright');
const fs = require('fs');
const src = fs.readFileSync('/home/ubuntu/project/artifacts/test-full.cjs', 'utf8');
const head = src.slice(0, src.indexOf('const results = [];'));
const mock = new Function(head.slice(head.indexOf('const now = Date.now();')) + '; return { mkState, historyRows, rr };')();
const results = [];
const check = (name, ok, extra = '') => results.push((ok ? 'PASS ' : 'FAIL ') + name + (extra !== '' ? ' — ' + extra : ''));
const GREEK = /[\u0370-\u03ff]/;

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/lib/chromium/chromium-headless-shell', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 160)); });
  await page.addInitScript(() => {
    localStorage.setItem('valvet-tour', 'done');
    localStorage.setItem('valvet-tour-done', '1');
    localStorage.setItem('valvet-notes', '999');
    localStorage.setItem('valvet-devmode', 'on');
    localStorage.setItem('valvet-locale', 'el');
  });
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  await page.route('**/api/**', (r) => {
    const u = r.request().url();
    if (/\/api\/art\?/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#555"/></svg>' });
    if (/\/api\/state/.test(u)) return json(r, mock.mkState('Menu'));
    if (/\/api\/history/.test(u)) return json(r, { matches: mock.historyRows });
    if (/\/api\/rr/.test(u)) return json(r, mock.rr);
    return json(r, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [] });
  });
  await page.goto('http://127.0.0.1:47823/', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  const hidePanels = () => page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  await hidePanels();

  // ---- 1. Alerts settings: no redundant "Where alerts go" card ----
  await page.evaluate(() => document.getElementById('tab-settings').click());
  await page.waitForTimeout(250);
  await page.evaluate(() => { const b = document.querySelector('button[role="tab"][data-set="alerts"]'); if (b) b.click(); });
  await page.waitForTimeout(350);
  const alerts = await page.evaluate(() => {
    const vis = (id) => { const n = document.getElementById(id); return !!n && !n.hidden && n.getBoundingClientRect().height > 0; };
    const card = document.getElementById('alerts-card');
    const pane = [...document.querySelectorAll('[id^="set-"]')].find((n) => n.querySelector && n.querySelector('#discord-card'));
    return { card: card ? card.innerText : null, discord: vis('discord-card'), webhooks: vis('webhooks-card'), text: (pane || document.body).innerText };
  });
  check('alerts: header card removed', alerts.card === null, String(alerts.card && alerts.card.slice(0, 40)));
  check('alerts: Discord and webhooks cards still shown', alerts.discord && alerts.webhooks, `discord=${alerts.discord} webhooks=${alerts.webhooks}`);
  check('alerts: no "Where alerts go" text', !/Where alerts go/.test(alerts.text) && !/Discord and webhook URL alerts are both/.test(alerts.text));

  // ---- 2. Shortcuts: Greek -> English leaves no Greek behind ----
  await page.evaluate(() => { const b = document.querySelector('button[role="tab"][data-set="keys"]'); if (b) b.click(); });
  await page.waitForTimeout(400);
  const el = await page.evaluate(() => ({
    list: document.getElementById('keys-list').innerText,
    card: document.getElementById('keys-card').innerText,
    help: document.getElementById('shortcuts').innerText,
    rows: document.querySelectorAll('#keys-list .key-row').length,
  }));
  check('keys: Greek locale translates the list', GREEK.test(el.list) && el.rows > 5, `rows=${el.rows} greek=${GREEK.test(el.list)}`);
  check('keys: Greek locale translates card + help', GREEK.test(el.card) && GREEK.test(el.help));

  await page.evaluate(() => { const s = document.getElementById('set-locale'); s.value = 'en-US'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(500);
  const en = await page.evaluate(() => ({
    locale: I18N.locale(),
    list: document.getElementById('keys-list').innerText,
    note: (document.getElementById('keys-note') || {}).textContent || '',
    card: document.getElementById('keys-card').innerText,
    help: document.getElementById('shortcuts').innerText,
    rows: document.querySelectorAll('#keys-list .key-row').length,
    htmlLang: document.documentElement.lang,
  }));
  check('keys: locale is en-US after switch', en.locale === 'en-US' && en.htmlLang === 'en-US', `${en.locale} / ${en.htmlLang}`);
  check('keys: English after switch (list)', !GREEK.test(en.list) && /built-in keys/i.test(en.list) && /Command palette/.test(en.list), en.list.replace(/\n/g, ' | ').slice(-140));
  check('keys: English after switch (card)', !GREEK.test(en.card) && /Keyboard shortcuts/.test(en.card), en.card.replace(/\n/g, ' | ').slice(0, 80));
  check('keys: English after switch (help panel)', !GREEK.test(en.help), (en.help.match(/[\u0370-\u03ff]+/g) || []).join(',').slice(0, 60));
  check('keys: note empty + list intact', en.note === '' && en.rows === el.rows, `note="${en.note}" rows=${en.rows}`);

  // ---- 3. Simulator: Live board rows carry agent artwork ----
  const openDeck = async () => {
    await page.evaluate(() => document.getElementById('tab-settings').click());
    await page.waitForTimeout(250);
    await page.evaluate(() => { const b = document.getElementById('developer-tab'); if (b) b.click(); });
    await page.waitForTimeout(250);
  };
  await openDeck();
  await page.evaluate(() => { const b = document.querySelector('#sim-deck button[data-sim="live"]'); if (b) b.click(); });
  await page.waitForTimeout(1300);
  await hidePanels();
  const board = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#board .row')];
    const imgs = rows.map((r) => r.querySelector('img.agent')).filter(Boolean);
    return {
      rows: rows.length,
      imgs: imgs.length,
      loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
      srcs: imgs.slice(0, 2).map((i) => i.getAttribute('src')),
      washes: rows.filter((r) => (r.style.getPropertyValue('--wash') || '').includes('/api/art?u=')).length,
      agents: rows.map((r) => (r.querySelector('.live-agent') || {}).textContent || '').filter(Boolean).length,
      live: !document.getElementById('pane-live').hidden,
    };
  });
  check('sim live: board renders 10 rows', board.live && board.rows === 10, `live=${board.live} rows=${board.rows}`);
  check('sim live: every row has an agent image', board.imgs === board.rows && board.loaded === board.rows, `imgs=${board.imgs} loaded=${board.loaded}`);
  check('sim live: images point at agent art', board.srcs.length > 0 && board.srcs.every((s) => /\/api\/art\?u=.*agents%2F.*displayicon\.png/.test(s)), board.srcs.join(' '));
  check('sim live: row wash uses agent art', board.washes === board.rows, `washes=${board.washes}`);
  check('sim live: agent names shown', board.agents >= 9, `agents=${board.agents}`);

  await openDeck();
  await page.evaluate(() => { const b = document.getElementById('sim-exit'); if (b) b.click(); });
  await page.waitForTimeout(400);

  // ---- 4. Agent select scenario (partly locked agents) ----
  await openDeck();
  await page.evaluate(() => { const b = document.querySelector('#sim-deck button[data-sim="select"]'); if (b) b.click(); });
  await page.waitForTimeout(4200);
  await hidePanels();
  const sel = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#board .row')];
    const imgs = rows.map((r) => r.querySelector('img.agent')).filter(Boolean);
    return { rows: rows.length, imgs: imgs.length, withSrc: imgs.filter((i) => i.getAttribute('src')).length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, washes: rows.filter((r) => (r.style.getPropertyValue('--wash') || '').includes('/api/art?u=')).length, picking: rows.filter((r) => /Picking/.test(r.innerText)).length };
  });
  check('sim select: locked agents show art, picking rows do not', sel.rows === 10 && sel.loaded === sel.withSrc && sel.washes === sel.withSrc && sel.withSrc >= 5 && sel.withSrc < 10, JSON.stringify(sel));
  await openDeck();
  await page.evaluate(() => { const b = document.getElementById('sim-exit'); if (b) b.click(); });
  await page.waitForTimeout(400);

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' || '));
  console.log(results.join('\n'));
  const fails = results.filter((r) => r.startsWith('FAIL')).length;
  console.log(`${fails ? 'FAILED ' + fails : 'ALL PASS'} (${results.length})`);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('probe crashed:', e); process.exit(2); });
