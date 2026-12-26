// Accessibility probe: walks every visible tab and checks that
//   - every visible control has an accessible name, every image has alt and
//     every visible form field has a label
//   - clickable blocks are real buttons (keyboard reachable)
//   - every tabpanel points at its tab, the tablist roves focus with the arrow
//     keys, and the active tab reports aria-selected
//   - the skip link is the first focus stop and moves focus to <main>
//   - the polite live region exists and is announced on tab switches
//   - the profile block opens Profile from the keyboard (Enter / Space)
const { launch, BASE, check, summary, clean } = require('./harness.cjs');
const mock = require('./fixture.cjs');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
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
  // The Find tab reads the public board; answer with an empty board so the
  // all-tabs walk does not log failed cross-origin requests.
  await page.route('**/valvet-find-lfg-7k3m9q2x**', (route) => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: '' }));
  await page.route('**/find/banned.json', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2800);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });

  // ---- static structure ----
  const staticInfo = await page.evaluate(() => {
    // Valvet's own panes only: LOLVET adds its own labelled tabpanels under #lol-nav.
    const panes = [...document.querySelectorAll('[role="tabpanel"]:not(.lol-pane)')];
    const unlabelled = panes.filter((p) => !p.getAttribute('aria-labelledby') || !document.getElementById(p.getAttribute('aria-labelledby'))).map((p) => p.id || '(no id)');
    const tabs = [...document.querySelectorAll('aside nav [role="tab"]')].filter((b) => !b.hidden);
    const ids = new Set();
    const dup = [];
    for (const el of document.querySelectorAll('[id]')) { if (ids.has(el.id)) dup.push(el.id); ids.add(el.id); }
    const skip = document.querySelector('.skip-link');
    return {
      panes: panes.length, unlabelled, dup,
      tabs: tabs.length,
      tabsControlsOk: tabs.every((b) => { const pane = document.getElementById(b.getAttribute('aria-controls') || ''); return !!pane && pane.getAttribute('role') === 'tabpanel'; }),
      roving: tabs.filter((b) => b.tabIndex === 0).length === 1,
      selected: tabs.filter((b) => b.getAttribute('aria-selected') === 'true').length === 1,
      skipHref: skip ? skip.getAttribute('href') : null,
      skipText: skip ? skip.textContent.trim() : '',
      skipFirst: skip ? document.body.firstElementChild === skip : false,
      mainId: (document.querySelector('main') || {}).id || '',
      mainFocusable: (document.querySelector('main') || {}).getAttribute('tabindex') === '-1',
      liveRegions: [...document.querySelectorAll('[aria-live]')].map((n) => n.getAttribute('aria-live') + ':' + n.getAttribute('role')),
      lang: document.documentElement.lang || '',
      title: document.title,
    };
  });
  check('tabpanels: all 28 labelled by their tab button', staticInfo.panes === 28 && staticInfo.unlabelled.length === 0, 'panes=' + staticInfo.panes + ' ' + JSON.stringify(staticInfo.unlabelled.slice(0, 4)));
  check('tabs: aria-controls resolve to tabpanels', staticInfo.tabsControlsOk && staticInfo.tabs >= 20, 'tabs=' + staticInfo.tabs);
  check('tabs: roving tabindex and a single aria-selected', staticInfo.roving && staticInfo.selected);
  check('ids: no duplicates', staticInfo.dup.length === 0, staticInfo.dup.slice(0, 5).join(','));
  check('skip link: first element in body, points at main', staticInfo.skipFirst && staticInfo.skipHref === '#main' && staticInfo.skipText === 'Skip to content', JSON.stringify({ href: staticInfo.skipHref, text: staticInfo.skipText }));
  check('main: has id=main and tabindex=-1 for the skip target', staticInfo.mainId === 'main' && staticInfo.mainFocusable);
  check('live region: one polite status region', staticInfo.liveRegions.length === 1 && /polite/.test(staticInfo.liveRegions[0]), staticInfo.liveRegions.join(','));
  check('document: lang set and title present', /^en/.test(staticInfo.lang) && /Valvet/.test(staticInfo.title), staticInfo.lang + ' / ' + staticInfo.title);

  // ---- skip link actually moves focus ----
  await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); document.body.focus(); });
  await page.keyboard.press('Tab');
  const firstStop = await page.evaluate(() => ({ cls: document.activeElement.className || '', text: cleanText(document.activeElement.textContent), top: Math.round(document.activeElement.getBoundingClientRect().top) }));
  function cleanText(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  check('keyboard: first Tab lands on the skip link, pulled on-screen', /skip-link/.test(firstStop.cls) && /Skip to content/.test(firstStop.text) && firstStop.top >= 0 && firstStop.top < 80, JSON.stringify(firstStop));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  const afterSkip = await page.evaluate(() => ({ id: document.activeElement.id, tag: document.activeElement.tagName, hash: location.hash }));
  check('keyboard: activating the skip link focuses <main>', afterSkip.id === 'main' && afterSkip.tag === 'MAIN', JSON.stringify(afterSkip));

  // ---- arrow keys inside the tablist + announcement ----
  await page.evaluate(() => { document.getElementById('tab-live').focus(); document.getElementById('sr-status').textContent = ''; });
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(400);
  const arrow = await page.evaluate(() => ({ focus: document.activeElement.id, selected: [...document.querySelectorAll('aside nav [role="tab"][aria-selected="true"]')].map((b) => b.id).join(','), live: cleanText(document.getElementById('sr-status').textContent), pane: [...document.querySelectorAll('[role="tabpanel"]')].filter((p) => !p.hidden).map((p) => p.id).join(',') }));
  check('keyboard: ArrowDown moves to the next tab and selects it', arrow.focus !== 'tab-live' && arrow.focus === arrow.selected && arrow.pane === 'pane-' + arrow.selected.replace('tab-', ''), JSON.stringify(arrow));
  check('keyboard: tab switch is announced in the live region', arrow.live.length > 0, arrow.live);

  // ---- the profile block opens from the keyboard ----
  const youInfo = await page.evaluate(() => { const y = document.getElementById('you'); return { role: y.getAttribute('role'), tabindex: y.getAttribute('tabindex'), label: y.getAttribute('aria-label') }; });
  check('profile block: exposed as a labelled focusable button', youInfo.role === 'button' && youInfo.tabindex === '0' && !!youInfo.label, JSON.stringify(youInfo));
  await page.evaluate(() => document.getElementById('you').focus());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  const viaEnter = await page.evaluate(() => ({ tab: document.getElementById('tab-profile').getAttribute('aria-selected'), pane: document.getElementById('pane-profile').hidden }));
  check('profile block: Enter opens Profile', viaEnter.tab === 'true' && viaEnter.pane === false, JSON.stringify(viaEnter));
  await page.evaluate(() => { document.getElementById('tab-live').click(); document.getElementById('tab-live').focus(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById('you').focus());
  await page.keyboard.press(' ');
  await page.waitForTimeout(500);
  const viaSpace = await page.evaluate(() => ({ tab: document.getElementById('tab-profile').getAttribute('aria-selected'), focus: document.activeElement.id }));
  check('profile block: Space opens Profile and focus moves to the Profile tab', viaSpace.tab === 'true' && viaSpace.focus === 'tab-profile', JSON.stringify(viaSpace));

  // ---- walk every tab: names, alt text, labels, clickable blocks ----
  const tabs = await page.evaluate(() => [...document.querySelectorAll('aside nav button[id^="tab-"]')].filter((b) => !b.hidden).map((b) => b.id.replace('tab-', '')));
  const unnamed = new Map();
  const noAlt = new Set();
  const unlabeled = new Set();
  const clickable = new Set();
  for (const t of tabs) {
    await page.evaluate((id) => document.getElementById('tab-' + id).click(), t);
    await page.waitForTimeout(['history', 'maps', 'records', 'session', 'queues', 'highlights', 'store', 'coach', 'rivals', 'seen'].includes(t) ? 1100 : 350);
    const found = await page.evaluate(() => {
      const visible = (el) => { const r = el.getBoundingClientRect(); if (r.width <= 0 || r.height <= 0) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[hidden]'); };
      const name = (el) => {
        const aria = el.getAttribute('aria-label');
        if (aria && aria.trim()) return aria.trim();
        const by = el.getAttribute('aria-labelledby');
        if (by) { const t = by.split(/\s+/).map((id) => (document.getElementById(id) || {}).textContent || '').join(' ').trim(); if (t) return t; }
        const text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
        if (text) return text;
        const title = el.getAttribute('title');
        if (title && title.trim()) return title.trim();
        const img = el.querySelector('img[alt]');
        if (img && img.getAttribute('alt')) return img.getAttribute('alt');
        return '';
      };
      const out = { unnamed: [], noAlt: [], unlabeled: [], clickable: [] };
      for (const el of document.querySelectorAll('button, a[href], [role="button"], [role="tab"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="option"], summary')) {
        if (!visible(el) || el.getAttribute('aria-hidden') === 'true') continue;
        if (!name(el)) out.unnamed.push((el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + String(el.className || '').split(' ')[0]) + ' :: ' + (el.outerHTML || '').slice(0, 70));
      }
      for (const img of document.querySelectorAll('img')) if (visible(img) && img.getAttribute('alt') === null) out.noAlt.push(img.getAttribute('src') || img.id || '(no src)');
      for (const el of document.querySelectorAll('input:not([type="hidden"]), select, textarea')) {
        if (!visible(el)) continue;
        const labelled = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || (el.id && document.querySelector('label[for="' + el.id + '"]')) || el.closest('label');
        if (!labelled) out.unlabeled.push(el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + String(el.className || '').split(' ')[0]);
      }
      for (const el of document.querySelectorAll('div, span, li, section, td, img, b, strong')) {
        if (!visible(el)) continue;
        if (el.onclick && !el.closest('[role="button"], button, a[href], [role="tab"], label')) out.clickable.push(el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + String(el.className || '').split(' ')[0]);
      }
      return out;
    });
    found.unnamed.forEach((x) => unnamed.set(x, (unnamed.get(x) || 0) + 1));
    found.noAlt.forEach((x) => noAlt.add(x));
    found.unlabeled.forEach((x) => unlabeled.add(x));
    found.clickable.forEach((x) => clickable.add(x));
  }
  check('controls: every visible button / link / tab has an accessible name', unnamed.size === 0, [...unnamed.keys()].slice(0, 4).join(' | '));
  check('images: every visible image has an alt attribute', noAlt.size === 0, [...noAlt].slice(0, 4).join(' | '));
  check('forms: every visible input / select / textarea has a label', unlabeled.size === 0, [...unlabeled].slice(0, 4).join(' | '));
  check('clickable blocks: none outside real controls (keyboard reachable)', clickable.size === 0, [...clickable].slice(0, 4).join(' | '));

  // ---- focus ring is visible on a keyboard-focused control ----
  await page.evaluate(() => document.getElementById('tab-live').focus());
  const ring = await page.evaluate(() => { const b = document.getElementById('tab-live'); const cs = getComputedStyle(b); return { w: cs.outlineWidth, s: cs.outlineStyle }; });
  check('focus: active tab shows the 2px accent ring', ring.w === '2px' && ring.s === 'solid', JSON.stringify(ring));

  // ---- translated labels travel with the locale ----
  await page.evaluate(() => { try { I18N.setLocale('el'); } catch (e) { localStorage.setItem('valvet-locale', 'el'); } });
  await page.waitForTimeout(600);
  const el = await page.evaluate(() => ({ skip: cleanText(document.querySelector('.skip-link').textContent), you: document.getElementById('you').getAttribute('aria-label') }));
  check('locale: skip link and profile label are translated', el.skip !== 'Skip to content' && el.you !== 'Your profile' && el.skip.length > 0 && el.you.length > 0, JSON.stringify(el));

  check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 240));
  await browser.close();
  summary();
})();
