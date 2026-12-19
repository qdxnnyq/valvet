// Performance probe: guards the tab switch cost and idle behaviour.
//   - warm tab switches (panes already built) stay fast and do not force a
//     layout through offsetWidth
//   - the page-in transition runs on the Web Animations API, and is skipped
//     entirely when the user asked for reduced motion
//   - an idle page produces no long tasks and keeps a small JS heap
const fs = require('fs');
const path = require('path');
const { launch, BASE, check, summary } = require('./harness.cjs');
const mock = require('./fixture.cjs');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', '05-rest.js'), 'utf8');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
  await page.addInitScript(() => {
    localStorage.setItem('valvet-tour', 'done');
    localStorage.setItem('valvet-tour-done', '1');
    localStorage.setItem('valvet-first-run', 'done');
    localStorage.setItem('valvet-notes', '999');
    localStorage.setItem('valvet-polling', 'responsive');
    window.__longTasks = [];
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) window.__longTasks.push(Math.round(entry.duration));
      }).observe({ type: 'longtask', buffered: true });
    } catch (err) {}
  });
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (/\/api\/art\?/.test(url)) return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#ff5fa2"/></svg>' });
    if (/\/api\/state/.test(url)) return json(mock.mkState('Menu'));
    if (/\/api\/history/.test(url)) return json({ matches: mock.historyRows });
    if (/\/api\/rr/.test(url)) return json(mock.rr);
    return json({ ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [], url: '', version: '' });
  });
  const hideModals = () => page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2800);
  await hideModals();

  // ---- source: no forced layout on the tab path ----
  const reflowAt = SOURCE.indexOf('void pane.offsetWidth');
  const waapiAt = SOURCE.indexOf('typeof pane.animate === "function"');
  check('source: tab animation uses Element.animate, offsetWidth only in the legacy fallback',
    waapiAt > 0 && reflowAt > waapiAt && SOURCE.split('void pane.offsetWidth').length === 2,
    'waapi@' + waapiAt + ' reflow@' + reflowAt);

  // ---- WAAPI transition replaces the .enter class ----
  const enter = await page.evaluate(() => {
    document.getElementById('tab-history').click();
    const pane = document.getElementById('pane-history');
    const anims = pane.getAnimations();
    return { anims: anims.length, cls: pane.classList.contains('enter'), timing: anims[0] && anims[0].effect.getTiming().duration };
  });
  check('tab switch: pane animates with WAAPI (320ms) and no longer uses the .enter class', enter.anims >= 1 && !enter.cls && enter.timing === 320, JSON.stringify(enter));
  await page.waitForTimeout(500);

  // ---- warm switches (panes already drawn once) ----
  for (const id of ['coach', 'live', 'history', 'coach', 'live']) {
    await page.evaluate((n) => document.getElementById('tab-' + n).click(), id);
    await page.waitForTimeout(450);
  }
  const times = await page.evaluate(() => {
    const out = [];
    for (const id of ['history', 'live', 'coach', 'live', 'history', 'live', 'coach', 'live']) {
      const t0 = performance.now();
      document.getElementById('tab-' + id).click();
      const dt = performance.now() - t0;
      out.push({ id, ms: Math.round(dt * 10) / 10 });
    }
    return out;
  });
  const ms = times.map((t) => t.ms);
  const sorted = ms.slice().sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const max = Math.max(...ms);
  check('tab switch: warm switches stay under the frame budget (median < 25ms, each < 80ms)', median < 25 && max < 80,
    'median=' + median + 'ms max=' + max + 'ms ' + ms.join(','));

  // ---- idle: no long tasks, small heap ----
  await page.waitForTimeout(600);
  await page.evaluate(() => { window.__longTasks = []; });
  await page.waitForTimeout(2500);
  const idle = await page.evaluate(() => ({
    long: window.__longTasks || [],
    heapMb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
  }));
  check('idle: no long tasks over 50ms during 2.5s of quiet polling', idle.long.length === 0, JSON.stringify(idle.long.slice(0, 6)));
  check('idle: JS heap stays under 80 MB', idle.heapMb === null || idle.heapMb < 80, 'heap=' + idle.heapMb + 'MB');

  // ---- reduced motion skips the page-in animation ----
  await page.evaluate(() => localStorage.setItem('valvet-motion', 'still'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2600);
  await hideModals();
  const still = await page.evaluate(() => {
    document.getElementById('tab-history').click();
    const pane = document.getElementById('pane-history');
    return { motion: document.body.dataset.motion, anims: pane.getAnimations().length, cls: pane.classList.contains('enter') };
  });
  check('reduced motion: "still" skips the pane animation entirely', still.motion === 'still' && still.anims === 0 && !still.cls, JSON.stringify(still));

  // put the setting back for whoever shares this profile
  await page.evaluate(() => localStorage.setItem('valvet-motion', 'full'));
  check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 240));
  await browser.close();
  summary();
})();
