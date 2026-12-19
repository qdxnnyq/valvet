const { launch, BASE, check, summary } = require('./harness.cjs');
const mock = require('./fixture.cjs');
const BAD = /win rate|winrate|expected|opening duels|avoid:|also solid/i;
(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 160)); });
  await page.addInitScript(() => { localStorage.setItem('valvet-tour', 'done'); localStorage.setItem('valvet-tour-done', '1'); localStorage.setItem('valvet-notes', '999'); localStorage.setItem('valvet-bell-seen', String(Date.now() - 8 * 3600000)); });
  let phase = 'Menu';
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (/\/api\/art\?/.test(url)) return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#ff5fa2"/></svg>' });
    if (/\/api\/state/.test(url)) return json(mock.mkState(phase));
    if (/\/api\/history/.test(url)) return json({ matches: mock.historyRows });
    if (/\/api\/rr/.test(url)) return json(mock.rr);
    return json({ ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [] });
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(4200);
  const snap = (label) => page.evaluate(() => {
    const pane = document.getElementById('pane-live');
    return {
      text: pane.innerText.replace(/\s+/g, ' ').slice(0, 900),
      advice: !!document.getElementById('agent-advice'), adviceInBundle: typeof paintAdvice,
      expect: pane.querySelectorAll('.expect').length,
      week: (pane.querySelector('.week-bar') || {}).innerText || '',
      rows: pane.querySelectorAll('#board .row').length,
      sampleExpect: document.querySelectorAll('.sample-board .expect').length,
      pct: (pane.innerText.match(/\d+\s*%/g) || []),
    };
  });
  let s = await snap('menu');
  check('menu: This week has no map win percentage', /THIS WEEK/i.test(s.week) && !/%/.test(s.week) && /Jett/.test(s.week), s.week.replace(/\n/g, ' '));
  check('menu: no win-rate text anywhere on live', !BAD.test(s.text) && s.pct.every((p) => /^(27%|44%)$/.test(p)), s.pct.join(','));
  check('menu: advice banner element removed from page', s.advice === false && s.adviceInBundle === 'undefined', `el=${s.advice} fn=${s.adviceInBundle}`);

  phase = 'Agent select';
  await page.waitForTimeout(5200);
  s = await snap('select');
  check('agent select: advice card gone', s.advice === false && !BAD.test(s.text), s.text.slice(0, 200));
  check('agent select: no expected win % on the board', s.expect === 0 && s.rows >= 5 && s.pct.length === 0, `rows=${s.rows} pct=${s.pct.join(',')}`);

  phase = 'In game';
  await page.waitForTimeout(5200);
  s = await snap('ingame');
  check('in game: no win-rate / expected text', !BAD.test(s.text) && s.expect === 0, s.text.slice(0, 200));
  check('in game: liveness intact (rows rendered)', s.rows >= 5, 'rows=' + s.rows);

  await page.evaluate(() => document.getElementById('tab-settings').click());
  await page.waitForTimeout(1200);
  s = await page.evaluate(() => ({ sampleExpect: document.querySelectorAll('.sample-board .expect').length, sampleRows: document.querySelectorAll('.sample-board .sample-row').length, txt: (document.querySelector('.sample-board') || {}).innerText || '' }));
  check('settings: Look preview sample no longer shows 62% expected', s.sampleExpect === 0 && s.sampleRows === 1 && !/%/.test(s.txt), s.txt.replace(/\s+/g, ' ').slice(0, 80));
  check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 200));
  await browser.close();
  summary();
})();
