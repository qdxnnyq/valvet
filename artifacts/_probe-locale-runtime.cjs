const { chromium } = require('/opt/freecode-tools/node_modules/playwright');
const fs = require('fs');
const src = fs.readFileSync('/home/ubuntu/project/artifacts/test-full.cjs', 'utf8');
const head = src.slice(0, src.indexOf('const results = [];'));
const mock = new Function(head.slice(head.indexOf('const now = Date.now();')) + '; return { mkState, historyRows, rr };')();
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/lib/chromium/chromium-headless-shell', args: ['--no-sandbox'] });
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  let failed = 0;
  for (const locale of ['el', 'pl']) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.addInitScript((loc) => {
      localStorage.setItem('valvet-tour', 'done'); localStorage.setItem('valvet-notes', '999'); localStorage.setItem('valvet-locale', loc);
    }, locale);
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
    await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
    const tabs = await page.evaluate(() => [...document.querySelectorAll('aside nav button[id^="tab-"]')].map((b) => b.id.replace('tab-', '')));
    const found = new Set();
    for (const t of tabs) {
      await page.evaluate((id) => document.getElementById('tab-' + id).click(), t);
      await page.waitForTimeout(['history', 'maps', 'records', 'session', 'queues', 'highlights', 'store'].includes(t) ? 1300 : 450);
      const texts = await page.evaluate(() => {
        const out = new Set(); const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
        while ((n = walker.nextNode())) {
          const el = n.parentElement; if (!el || !el.offsetParent) continue;
          if (el.closest('script,style,#whats-new,#tour,#thanks')) continue;
          const tx = n.textContent.replace(/\s+/g, ' ').trim(); if (tx.length < 3 || tx.length > 90) continue;
          if (/^[\d\s.,:;+\-–—%()/|·←→›‹]+$/.test(tx) || !/[A-Za-z]{3}/.test(tx)) continue;
          out.add(tx);
        }
        return [...out];
      });
      for (const tx of texts) found.add(tx);
    }
    const list = [...found];
    // Names (You #val), product names and words spelled the same in the locale
    // ("online", the tab announcement) are not translation leaks.
    const leaks = list.filter((tx) => /\b(games?|played|week|rounds?|saved|your|with|best|average|today|yesterday|wins?|losses|streak)\b/i.test(tx)
      && !/K\/D|RR|ATK|DEF|HS\b|You #|Valorant|^Tab |^Καρτέλα |^Karta /.test(tx));
    console.log(locale, 'visible nodes:', list.length, 'english leaks:', leaks.length, 'errors:', errs.length);
    for (const l of leaks.slice(0, 12)) console.log('   leak:', l);
    if (leaks.length || errs.length) failed++;
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? 'FAILED ' + failed : 'ALL PASS');
})();
