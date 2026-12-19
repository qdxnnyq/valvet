// First-run probe: the Live wait area shows a three-step card until it is
// dismissed or a real match arrives; "Preview with sample data" paints the
// made-up Agent-select board without the tour, keeps it through real polls,
// clears itself on a real match, and can be exited back to the wait area.
const { launch, BASE, check, summary, clean } = require('./harness.cjs');
const mock = require('./fixture.cjs');

const CLOSED = { ok: false, phase: '', error: 'Start the Riot Client, then leave this window open.', players: [], party: [], friends: [], friendIds: [], recent: [], store: {}, diagnostics: {} };

(async () => {
  const browser = await launch();
  const errors = [];

  const hide = (page) => page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  const open = async (state, opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 160)); });
    await page.addInitScript((o) => {
      if (o.fresh && !sessionStorage.getItem('probe-fresh-done')) { localStorage.removeItem('valvet-first-run'); sessionStorage.setItem('probe-fresh-done', '1'); }
      localStorage.setItem('valvet-tour', 'done');
      localStorage.setItem('valvet-tour-done', '1');
      localStorage.setItem('valvet-notes', '999');
      localStorage.setItem('valvet-polling', 'responsive');
      if (!o.fresh) localStorage.setItem('valvet-first-run', 'done');
    }, opts);
    const box = { state };
    await page.route('**/api/**', (route) => {
      const url = route.request().url();
      const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
      if (/\/api\/art\?/.test(url)) return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#ff5fa2"/></svg>' });
      if (/\/api\/state/.test(url)) return json(box.state);
      if (/\/api\/history/.test(url)) return json({ matches: [] });
      if (/\/api\/rr/.test(url)) return json({ week: 0, points: [] });
      return json({ ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [], url: '', version: '' });
    });
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForTimeout(2600);
    await hide(page);
    return { ctx, page, box };
  };
  const snap = (page) => page.evaluate(() => {
    const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    const vis = (id) => { const n = document.getElementById(id); if (!n) return false; const r = n.getBoundingClientRect(); return !n.hidden && r.width > 0 && r.height > 0; };
    const pane = document.getElementById('pane-live');
    const wait = document.getElementById('wait');
    const scene = wait && wait.querySelector('.wait-scene');
    return {
      wait: vis('wait'), firstRun: vis('first-run'), riotAsk: vis('riot-ask'),
      scene: !!scene && !scene.hidden, demoExit: vis('demo-exit'),
      match: !!pane && pane.classList.contains('match'),
      rows: document.querySelectorAll('#board .row').length,
      teams: document.querySelectorAll('#board .team').length,
      map: clean((document.getElementById('map') || {}).textContent),
      mode: clean((document.getElementById('mode') || {}).textContent),
      phase: clean((document.getElementById('phase') || {}).textContent),
      status: vis('status'),
      steps: document.querySelectorAll('#first-run .first-run-steps li').length,
      text: clean((document.getElementById('first-run') || {}).textContent).slice(0, 400),
      demoText: clean((document.getElementById('demo-exit') || {}).textContent),
      done: localStorage.getItem('valvet-first-run'),
      sample: document.getElementById('board') ? document.getElementById('board').dataset.sample || '' : '',
    };
  });
  const tick = async (page) => { await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(700); };
  const reload = async (page) => { await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2600); await hide(page); };

  // 1. Fresh install with the Riot Client closed: the card replaces the sign-in ask.
  {
    const { ctx, page, box } = await open(CLOSED, { fresh: true });
    let s = await snap(page);
    check('fresh + client closed: first-run card is visible', s.firstRun && s.wait, JSON.stringify({ firstRun: s.firstRun, wait: s.wait }));
    check('fresh + client closed: sign-in ask and wait scene yield to the card', !s.riotAsk && !s.scene, JSON.stringify({ riot: s.riotAsk, scene: s.scene }));
    check('fresh: three numbered steps, headline and both buttons', s.steps === 3 && /Three steps and Valvet is live/.test(s.text) && /Keep the Riot Client open/.test(s.text) && /Preview with sample data/.test(s.text) && /Skip/.test(s.text), s.text.slice(0, 160));

    // 2. Preview: sample board shows without the tour, and survives real polls.
    await page.click('#first-run-preview');
    await page.waitForTimeout(500);
    s = await snap(page);
    check('preview: sample board is live (match layout, 10 sample rows)', s.match && s.rows >= 10 && s.status && !s.wait, JSON.stringify({ match: s.match, rows: s.rows, wait: s.wait, status: s.status }));
    check('preview: Ascent / Competitive / Agent select example', s.map === 'Ascent' && s.mode === 'Competitive' && /Agent select/.test(s.phase) && /example/.test(s.phase), [s.map, s.mode, s.phase].join(' | '));
    check('preview: exit bar visible and first-run remembered', s.demoExit && /Exit preview/.test(s.demoText) && s.done === 'done' && !s.firstRun, JSON.stringify({ bar: s.demoExit, done: s.done }));
    await tick(page); await tick(page); await tick(page);
    s = await snap(page);
    check('preview: still on the sample board after three real polls', s.match && s.rows >= 10 && !s.wait && s.demoExit && /example/.test(s.phase), JSON.stringify({ match: s.match, rows: s.rows, wait: s.wait, phase: s.phase }));

    // 3. Exit preview returns to the wait area and the sign-in ask.
    await page.click('#demo-exit-btn');
    await page.waitForTimeout(500);
    s = await snap(page);
    check('exit preview: wait area back, sample board cleared', s.wait && !s.match && s.rows === 0 && !s.demoExit && !s.firstRun, JSON.stringify({ wait: s.wait, match: s.match, rows: s.rows, bar: s.demoExit }));
    check('exit preview: sign-in ask shows again while the client is closed', s.riotAsk && !s.scene, JSON.stringify({ riot: s.riotAsk, scene: s.scene }));
    await tick(page);
    s = await snap(page);
    check('exit preview: card stays dismissed after a poll', !s.firstRun && s.wait && !s.match, JSON.stringify({ firstRun: s.firstRun, wait: s.wait }));

    // 4. Reload remembers the dismissal.
    await reload(page);
    s = await snap(page);
    check('reload: onboarding does not come back', !s.firstRun && s.riotAsk && s.wait && !s.match, JSON.stringify({ firstRun: s.firstRun, riot: s.riotAsk, wait: s.wait }));

    // 5. A real match arriving during the preview clears the sample.
    await page.evaluate(() => localStorage.removeItem('valvet-first-run'));
    await reload(page);
    s = await snap(page);
    check('second fresh load: card shows again', s.firstRun, JSON.stringify({ firstRun: s.firstRun }));
    await page.click('#first-run-preview');
    await page.waitForTimeout(500);
    s = await snap(page);
    check('second preview: sample board again', s.match && s.rows >= 10, 'rows=' + s.rows);
    box.state = mock.mkState('Agent select');
    await tick(page); await tick(page);
    s = await snap(page);
    check('real match: sample board replaced by the real lobby', s.match && s.rows === 5 && !/example/.test(s.phase) && !s.demoExit && s.sample === '', JSON.stringify({ rows: s.rows, phase: s.phase, bar: s.demoExit, sample: s.sample }));
    check('real match: first-run card hidden and remembered', !s.firstRun && s.done === 'done', JSON.stringify({ firstRun: s.firstRun, done: s.done }));
    await ctx.close();
  }

  // 6. Fresh install with the Riot Client open: skip reveals the normal wait scene.
  {
    const { ctx, page } = await open(mock.mkState('Menu'), { fresh: true });
    let s = await snap(page);
    check('fresh + client open: card shows instead of the wait scene', s.firstRun && s.wait && !s.riotAsk && !s.scene, JSON.stringify({ firstRun: s.firstRun, scene: s.scene, riot: s.riotAsk }));
    await page.click('#first-run-skip');
    await page.waitForTimeout(500);
    s = await snap(page);
    check('skip: wait scene shows, card gone, dismissal stored', !s.firstRun && s.scene && s.wait && !s.riotAsk && s.done === 'done', JSON.stringify({ firstRun: s.firstRun, scene: s.scene, done: s.done }));
    await tick(page); await tick(page);
    s = await snap(page);
    check('skip: stays dismissed after polls', !s.firstRun && s.scene && s.wait, JSON.stringify({ firstRun: s.firstRun, scene: s.scene }));
    await ctx.close();
  }

  // 7. Returning user (already done): nothing changes from before.
  {
    const { ctx, page } = await open(mock.mkState('Menu'));
    const s = await snap(page);
    check('returning user: no card, normal wait scene', !s.firstRun && s.scene && s.wait && !s.match, JSON.stringify({ firstRun: s.firstRun, scene: s.scene }));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 240));
  await browser.close();
  summary();
})();
