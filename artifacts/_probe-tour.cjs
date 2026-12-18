// Tutorial probe: walks every step of the full tour from the Replay tutorial
// button and checks that each step lands on the right page, highlights a
// visible element, and (for Settings steps) switches to the card's own tab.
const { chromium } = require('/opt/freecode-tools/node_modules/playwright');
const fs = require('fs');
const src = fs.readFileSync('/home/ubuntu/project/artifacts/test-full.cjs', 'utf8');
const head = src.slice(0, src.indexOf('const results = [];'));
const mock = new Function(head.slice(head.indexOf('const now = Date.now();')) + '; return { mkState, historyRows, rr };')();
const results = [];
const check = (name, ok, extra = '') => results.push((ok ? 'PASS ' : 'FAIL ') + name + (extra !== '' ? ' — ' + extra : ''));

// TOUR entries straight from the source, so a step that the app silently drops
// (because its mark no longer exists) still shows up as a mismatch below.
const rest = fs.readFileSync('/home/ubuntu/project/local/js/06-rest.js', 'utf8');
const tourBlock = rest.slice(rest.indexOf('const TOUR = ['), rest.indexOf('let tourAt = 0;'));
const TOUR = [];
for (const m of tourBlock.matchAll(/\{ tab: "([a-z]+)", mark: "([a-z-]+)"(?:, set: "([a-z]+)")?, kicker: "([^"]+)", title: "([^"]+)"/g)) {
  TOUR.push({ tab: m[1], mark: m[2], set: m[3] || '', kicker: m[4], title: m[5] });
}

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
    localStorage.removeItem('valvet-devmode');
  });
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  await page.route('**/api/**', (r) => {
    const u = r.request().url();
    if (/\/api\/art\?/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#555"/></svg>' });
    if (/\/api\/state/.test(u)) return json(r, mock.mkState('Menu'));
    if (/\/api\/history/.test(u)) return json(r, { matches: mock.historyRows });
    if (/\/api\/rr/.test(u)) return json(r, mock.rr);
    return json(r, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [], url: '', version: '' });
  });
  await page.goto('http://127.0.0.1:47823/', { waitUntil: 'load' });
  await page.waitForTimeout(2000);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });

  // Replay tutorial lives on Settings > About, available without developer mode.
  await page.evaluate(() => document.getElementById('tab-settings').click());
  await page.waitForTimeout(300);
  await page.evaluate(() => { const b = document.querySelector('#set-switch button[data-set="about"]'); if (b) b.click(); });
  await page.waitForTimeout(300);
  const again = await page.evaluate(() => {
    const b = document.getElementById('tour-again');
    if (!b) return { ok: false };
    const r = b.getBoundingClientRect();
    const card = b.closest('.set-card');
    return { ok: r.width > 0 && r.height > 0 && !!card && !card.hidden, set: card ? card.dataset.set : '' };
  });
  check('replay button visible on Settings > About (no dev mode)', again.ok && again.set === 'about', JSON.stringify(again));
  await page.evaluate(() => document.getElementById('tour-again').click());
  await page.waitForTimeout(500);
  const opened = await page.evaluate(() => ({ hidden: document.getElementById('tour').hidden, title: document.getElementById('tour-title').textContent, kicker: document.getElementById('tour-kicker').textContent }));
  check('replay opens the tour at step 1', !opened.hidden && opened.title === TOUR[0].title, JSON.stringify(opened));

  // Jump to the full tour.
  const jumps = await page.evaluate(() => [...document.querySelectorAll('#tour-jumps button')].map((b) => b.dataset.part));
  check('tour chapters offered', jumps.includes('all') && jumps.includes('quick'), jumps.join(','));
  await page.evaluate(() => document.querySelector('#tour-jumps button[data-part="all"]').click());
  await page.waitForTimeout(500);

  const count = await page.evaluate(() => document.querySelectorAll('#tour-dots i').length);
  check('full tour lists every step (none silently dropped)', count === TOUR.length, `${count} shown vs ${TOUR.length} in source`);

  const rows = [];
  for (let i = 0; i < count; i += 1) {
    await page.waitForTimeout(380);
    const state = await page.evaluate(() => {
      const tour = document.getElementById('tour');
      const mark = document.querySelector('.tour-mark:not(#tour *):not(.tour-tab-mark)');
      const allMarks = [...document.querySelectorAll('.tour-mark')].map((n) => n.id || n.className);
      const markEls = [...document.querySelectorAll('.tour-mark')];
      const info = { title: document.getElementById('tour-title').textContent, kicker: document.getElementById('tour-kicker').textContent, body: document.getElementById('tour-body').textContent, marks: allMarks };
      const pane = [...document.querySelectorAll('[role="tabpanel"]')].find((p) => !p.hidden && /^pane-/.test(p.id));
      info.pane = pane ? pane.id : '';
      info.tab = (document.querySelector('.rail button[aria-selected="true"],#tabs button[aria-selected="true"],[role="tab"][aria-selected="true"]') || {}).id || '';
      // Is the highlighted target on screen and actually rendered?
      const targets = markEls.filter((n) => !n.closest('#tour'));
      info.targets = targets.map((n) => {
        const r = n.getBoundingClientRect();
        let hiddenAncestor = false;
        for (let p = n; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden') { hiddenAncestor = true; break; } }
        // Sidebar and top-bar targets (your name, Search, the page tab) sit
        // outside every pane on purpose; page targets must be in the active pane.
        const inAnyPane = !!n.closest('[role="tabpanel"]');
        return { id: n.id || n.className, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), hiddenAncestor, inPane: inAnyPane ? (!!pane && pane.contains(n)) : true, inView: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth };
      });
      const setBtn = document.querySelector('#set-switch button.on');
      info.setTab = setBtn ? setBtn.dataset.set : '';
      const cards = [...document.querySelectorAll('#pane-settings .set-card')].filter((c) => !c.hidden);
      info.visibleSet = [...new Set(cards.map((c) => c.dataset.set))].join(',');
      const cardOfTarget = targets.length ? targets[0].closest('.set-card') : null;
      info.targetSet = cardOfTarget ? cardOfTarget.dataset.set : '';
      info.cardVisible = cardOfTarget ? !cardOfTarget.hidden && cardOfTarget.getBoundingClientRect().height > 0 : null;
      return info;
    });
    rows.push({ i, ...state });
    if (i < count - 1) await page.evaluate(() => document.getElementById('tour-next').click());
  }

  let bad = 0;
  for (const row of rows) {
    const want = TOUR[row.i] || {};
    const problems = [];
    if (row.title !== want.title) problems.push(`title "${row.title}" != "${want.title}"`);
    if (row.pane !== 'pane-' + want.tab) problems.push(`pane ${row.pane || 'none'} != pane-${want.tab}`);
    const target = row.targets.find((t) => t.id === want.mark) || row.targets.find((t) => t.inPane) || row.targets[0];
    if (!row.targets.length) problems.push('no highlighted element');
    else if (!target) problems.push(`mark ${want.mark} not highlighted (${row.targets.map((t) => t.id).join(',')})`);
    else {
      if (target.hiddenAncestor) problems.push('target hidden');
      if (target.w <= 0 || target.h <= 0) problems.push('target has no size');
      if (!target.inPane) problems.push('target outside active pane');
      if (!target.inView) problems.push(`target off screen (top ${target.top}, bottom ${target.bottom})`);
    }
    if (want.tab === 'settings') {
      if (!want.set) problems.push('tour step has no set tab');
      else if (row.setTab !== want.set) problems.push(`settings tab ${row.setTab} != ${want.set}`);
      if (want.set && row.visibleSet !== want.set) problems.push(`visible cards "${row.visibleSet}" != "${want.set}"`);
      if (row.targetSet && row.targetSet !== want.set) problems.push(`target card lives on ${row.targetSet}, not ${want.set}`);
      if (row.cardVisible === false) problems.push('target card hidden');
    }
    if (problems.length) { bad += 1; results.push(`FAIL step ${row.i + 1} ${want.tab || '?'}/${want.mark || '?'} (${row.title}): ${problems.join('; ')} [pane=${row.pane} marks=${row.targets.map((t) => t.id + '@' + t.w + 'x' + t.h).join(',')}]`); }
  }
  check(`all ${rows.length} steps land on a visible target`, bad === 0, bad ? `${bad} bad` : 'clean');

  // The highlight must survive a page finishing its (async) repaint: sit on
  // the first Settings step for a while and re-check the marked element.
  await page.evaluate(() => document.querySelector('#tour-jumps button[data-part="settings"]').click());
  await page.waitForTimeout(2600);
  const survive = await page.evaluate(() => {
    const marks = [...document.querySelectorAll('.tour-mark')].map((n) => n.id || n.className);
    return { title: document.getElementById('tour-title').textContent, marks };
  });
  check('highlight survives the page repainting', survive.marks.some((m) => m && m !== '' && !/^tab-/.test(m)), JSON.stringify(survive));
  await page.evaluate(() => document.querySelector('#tour-jumps button[data-part="all"]').click());
  await page.waitForTimeout(300);
  const backToFull = await page.evaluate(() => ({ title: document.getElementById('tour-title').textContent, n: document.querySelectorAll('#tour-dots i').length }));
  check('Full tour button returns to the full list', backToFull.n === count && backToFull.title === TOUR[0].title, JSON.stringify(backToFull));

  // Walk the whole tour with Next to confirm the buttons advance and Done closes it.
  const start = await page.evaluate(() => document.getElementById('tour-title').textContent);
  const lastIdx = await page.evaluate(() => { const d = [...document.querySelectorAll('#tour-dots i')]; return d.findIndex((n) => n.classList.contains('on')); });
  await page.evaluate(() => document.querySelector('#tour-jumps button[data-part="all"]').click());
  await page.waitForTimeout(250);
  let steps = 0;
  for (let n = 0; n < 60; n += 1) {
    const s = await page.evaluate(() => ({ hidden: document.getElementById('tour').hidden, label: document.getElementById('tour-next').textContent }));
    if (s.hidden) break;
    await page.evaluate(() => document.getElementById('tour-next').click());
    steps += 1;
    await page.waitForTimeout(120);
  }
  const closed = await page.evaluate(() => ({ hidden: document.getElementById('tour').hidden, done: localStorage.getItem('valvet-tour'), bodyClass: document.body.classList.contains('touring') }));
  check('Next walks every step and Done closes the tour', steps === count && closed.hidden && !closed.bodyClass, `steps=${steps} count=${count} state=${JSON.stringify(closed)}`);
  void start; void lastIdx;

  // Replay opens the full tour; the Quick start chapter is the short one.
  await page.evaluate(() => document.getElementById('tour-again').click());
  await page.waitForTimeout(350);
  const replayCount = await page.evaluate(() => document.querySelectorAll('#tour-dots i').length);
  check('Replay tutorial opens the full tour', replayCount === count, `replay=${replayCount} full=${count}`);
  await page.evaluate(() => document.querySelector('#tour-jumps button[data-part="quick"]').click());
  await page.waitForTimeout(350);
  const quickCount = await page.evaluate(() => document.querySelectorAll('#tour-dots i').length);
  check('Quick start chapter has the short list', quickCount === 6, `quick=${quickCount}`);
  const jumpParts = await page.evaluate(() => [...document.querySelectorAll('#tour-jumps button')].map((b) => b.dataset.part));
  let jumpOk = true; const jumpInfo = [];
  for (const part of jumpParts) {
    await page.evaluate((p) => document.querySelector('#tour-jumps button[data-part="' + p + '"]').click(), part);
    await page.waitForTimeout(300);
    const j = await page.evaluate(() => ({ title: document.getElementById('tour-title').textContent, hidden: document.getElementById('tour').hidden }));
    jumpInfo.push(part + ':' + j.title);
    if (j.hidden) jumpOk = false;
    // back to the full list for the next chapter button
    if (part !== 'all') { await page.evaluate(() => document.querySelector('#tour-jumps button[data-part="all"]').click()); await page.waitForTimeout(200); }
  }
  check('every chapter jump opens a step', jumpOk, jumpInfo.join(' | '));
  await page.evaluate(() => document.getElementById('tour-skip').click());
  await page.waitForTimeout(250);
  const skipped = await page.evaluate(() => ({ hidden: document.getElementById('tour').hidden, bodyClass: document.body.classList.contains('touring') }));
  check('Close leaves the tour cleanly', skipped.hidden && !skipped.bodyClass, JSON.stringify(skipped));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(results.join('\n'));
  const failed = results.filter((r) => r.startsWith('FAIL')).length;
  console.log(failed ? `\n${failed} FAILED` : `\nALL PASS (${results.length})`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
