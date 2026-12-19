// Lineups viewer probe: the Lineups tab and the Live-page Lineups button open
// lineupsvalorant.com inside Valvet (/api/lineups/*) instead of the browser,
// with search, paging, step-by-step detail, error handling and the site link.
const { launch, BASE, check, summary, clean } = require('./harness.cjs');
const mock = require('./fixture.cjs');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  const external = [];
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
  // Only the lineups site and its CDN matter here: the app itself also polls GitHub and valorant-api.
  page.on('request', (r) => { const u = r.url(); if (/lineupsvalorant|b-cdn\.net/i.test(u) && !u.startsWith(BASE.replace(/\/$/, '') + '/api/open')) external.push(u); });
  await page.addInitScript(() => {
    window.clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    localStorage.setItem('valvet-tour', 'done'); localStorage.setItem('valvet-notes', '999'); localStorage.setItem('valvet-devmode', 'on');
  });
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  const PIC = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#ff5fa2"/></svg>';
  const img = (p) => '/api/lineups/img?p=' + encodeURIComponent(p);
  const card = (id, o = {}) => Object.assign({
    id, title: 'Lineup ' + id, map: 'Ascent', start: 'A Lobby', end: 'A Site', abilities: ['Recon Bolt'],
    abilityIcons: [img('/static/abilities/Recon Bolt.webp')], agent: 'Sova', agentIcon: img('/static/agents/Sova.webp'),
    thumb: img('/static/lineup_images_thumbnail/' + id + '/3.webp'), numImages: 3, site: 'https://lineupsvalorant.com/?id=' + id,
  }, o);

  let state = mock.mkState('In game');
  let searches = [];
  let opens = [];
  let mode = 'normal'; // normal | fail | unknown | one
  const pageOne = [];
  for (let i = 1; i <= 24; i++) pageOne.push(card(100 + i, i === 1 ? { title: 'Reveal all of A Site', start: 'A Lobby', end: 'A Site', map: 'Ascent' } : {}));
  const pageTwo = [card(129, { title: 'Second page lineup' }), card(130)];

  await page.route('**/api/**', (r) => {
    const req = r.request(); const u = req.url();
    if (/\/api\/open\?/.test(u)) { opens.push(decodeURIComponent(u.split('url=')[1] || '')); return r.fulfill({ status: 204, body: '' }); }
    if (/\/api\/art\?/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: PIC });
    if (/\/api\/lineups\/img/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: PIC });
    if (/\/api\/lineups\/search/.test(u)) {
      const q = new URL(u).searchParams;
      searches.push({ map: q.get('map') || '', agent: q.get('agent') || '', start: q.get('start') || '0' });
      if (mode === 'fail') return json(r, { ok: false, error: 'lineupsvalorant.com did not answer. Check the connection and try again.' });
      if (mode === 'unknown') return json(r, { ok: true, map: 'Ascent', agent: 'Jett', total: 1602, items: [card(201, { agent: 'Sova' }), card(202, { agent: 'Brimstone', abilities: ['Incendiary'] })], note: 'lineupsvalorant.com has no ability filter for Jett yet, so every lineup on Ascent is shown.' });
      if (mode === 'one') return json(r, { ok: true, map: 'Ascent', agent: 'Sova', total: 1, items: [card(301)] });
      if ((q.get('start') || '0') === '24') return json(r, { ok: true, map: q.get('map') || '', agent: q.get('agent') || '', total: 26, items: pageTwo });
      return json(r, { ok: true, map: q.get('map') || '', agent: q.get('agent') || '', agentKnown: true, total: 26, items: pageOne });
    }
    if (/\/api\/lineups\/item/.test(u)) {
      const id = Number(new URL(u).searchParams.get('id'));
      if (id === 101) return json(r, { ok: true, id: 101, title: 'Reveal all of A Site', map: 'Ascent', start: 'A Lobby', end: 'A Site', abilities: ['Recon Bolt'], agent: 'Sova', author: 'lineupsval', verified: true, views: 213120, likes: 573,
        lines: ['Use this God Average Jonas lineup to reveal the entire of A Site.', '1. Stand against the barrels outside of the ice cream shop.', '2. Aim at the corner.', '3. Fire a 2 Bar 0 Bounce Recon Bolt.'],
        images: [img('/static/lineup_images/101/1.webp'), img('/static/lineup_images/101/2.webp'), img('/static/lineup_images/101/3.webp')], site: 'https://lineupsvalorant.com/?id=101' });
      if (id === 102) return json(r, { ok: true, id: 102, title: 'No text lineup', map: 'Ascent', lines: [], images: [img('/static/lineup_images/102/1.webp')], site: 'https://lineupsvalorant.com/?id=102' });
      return json(r, { ok: false, error: 'lineupsvalorant.com has no lineup with that id.' });
    }
    if (/\/api\/state/.test(u)) return json(r, state);
    if (/\/api\/history/.test(u)) return json(r, { matches: mock.historyRows });
    if (/\/api\/rr/.test(u)) return json(r, mock.rr);
    return json(r, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [] });
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2300);
  const hide = () => page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  await hide();
  const view = () => page.evaluate(() => {
    const v = document.getElementById('lineups-view');
    if (!v) return { there: false };
    const body = v.querySelector('#lineups-view-body');
    const card = v.querySelector('.lu-card');
    const r = card ? card.getBoundingClientRect() : null;
    const imgs = [...v.querySelectorAll('.lu-tile img, .lu-detail img')];
    return {
      there: true, open: !v.hidden, role: v.getAttribute('role'), modal: v.getAttribute('aria-modal'),
      title: clean(v.querySelector('.lu-heading h2').textContent), sub: clean(v.querySelector('#lineups-view-sub').textContent),
      head: v.querySelector('.lu-head') ? clean(v.querySelector('.lu-head').innerText) : '',
      tiles: v.querySelectorAll('.lu-tile').length,
      firstTile: v.querySelector('.lu-tile') ? clean(v.querySelector('.lu-tile').innerText) : '',
      tileImgs: v.querySelectorAll('.lu-tile img').length,
      imgsOk: imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
      more: !!v.querySelector('#lineups-view-more'),
      note: v.querySelector('.lu-note') ? clean(v.querySelector('.lu-note').textContent) : '',
      alert: v.querySelector('[role="alert"]') ? clean(v.querySelector('[role="alert"]').textContent) : '',
      empty: v.querySelector('.lu-empty') ? clean(v.querySelector('.lu-empty').innerText) : '',
      detailTitle: v.querySelector('.lu-detail-title') ? clean(v.querySelector('.lu-detail-title').textContent) : '',
      meta: [...v.querySelectorAll('.lu-detail-meta .lu-chip')].map((n) => clean(n.textContent)),
      steps: [...v.querySelectorAll('.lu-step')].map((n) => clean(n.innerText)),
      paras: [...v.querySelectorAll('.lu-text p')].map((n) => clean(n.textContent)),
      src: v.querySelector('.lu-src') ? clean(v.querySelector('.lu-src').textContent) : '',
      map: v.querySelector('#lineups-view-map').value, agent: v.querySelector('#lineups-view-agent').value,
      overflowX: body ? body.scrollWidth - body.clientWidth : 0,
      rect: r ? { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) } : null,
      active: document.activeElement ? document.activeElement.id : '',
      docOverflowX: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

  // ---- 1. Lineups tab opens the viewer inside Valvet ----
  await page.evaluate(() => document.getElementById('tab-lineups').click());
  await page.waitForTimeout(900); await hide();
  await page.selectOption('#lineup-map', 'Ascent');
  await page.selectOption('#lineup-agent', 'Sova');
  await page.waitForTimeout(350);
  // The Lineups page keeps its own embedded list (it asks for the picked map
  // and agent as soon as the pick changes), so count only the viewer's searches.
  const asked = () => searches.slice(mark);
  const mark = searches.length;
  await page.click('#lineup-open');
  await page.waitForSelector('#lineups-view:not([hidden]) .lu-tile');
  await page.waitForTimeout(400);
  const v1 = await view();
  check('Lineups tab: button opens the in-app viewer (dialog), not the browser', v1.open && v1.role === 'dialog' && v1.modal === 'true' && opens.length === 0 && v1.title === 'Lineups' && /inside Valvet · from lineupsvalorant\.com/.test(clean(await page.evaluate(() => document.querySelector('#lineups-view .lu-kicker').textContent))), JSON.stringify({ open: v1.open, opens }));
  check('viewer asks Valvet\'s own server for that map and agent', asked().length === 1 && asked()[0].map === 'Ascent' && asked()[0].agent === 'Sova' && asked()[0].start === '0', JSON.stringify(searches));
  check('list: 24 tiles with title, position, map and ability; sub and head show 24 of 26', v1.tiles === 24 && /Reveal all of A Site/.test(v1.firstTile) && /From A Lobby to A Site/.test(v1.firstTile) && /Ascent/.test(v1.firstTile) && /Recon Bolt/.test(v1.firstTile) && v1.sub === 'Sova · Ascent · 24 of 26 lineups' && v1.head === 'Top Sova lineups on Ascent Showing 24 of 26' && v1.more, JSON.stringify({ sub: v1.sub, head: v1.head, first: v1.firstTile }));
  check('list: thumbnails, agent and ability icons load through /api/lineups/img', v1.tileImgs === 24 * 3 && v1.imgsOk === v1.tileImgs, JSON.stringify({ n: v1.tileImgs, ok: v1.imgsOk }));
  check('viewer fits the window at 1366px with no sideways scroll', v1.rect && v1.rect.w <= 1366 && v1.rect.w >= 1000 && v1.rect.left >= 0 && v1.rect.right <= 1366 && v1.overflowX === 0 && v1.docOverflowX === 0, JSON.stringify(v1.rect));
  check('viewer takes focus on open (Close button)', v1.active === 'lineups-view-close', v1.active);
  const note1 = clean(await page.evaluate(() => document.getElementById('lineup-note').textContent));
  check('Lineups tab note says it opened inside Valvet', note1 === 'Showing Sova lineups for Ascent inside Valvet.', note1);

  // ---- 2. Show more appends the next page ----
  await page.click('#lineups-view-more');
  await page.waitForFunction(() => document.querySelectorAll('#lineups-view .lu-tile').length === 26);
  const v2 = await view();
  check('Show more appends page two and hides the button at the end', v2.tiles === 26 && !v2.more && /Second page lineup/.test(clean(await page.evaluate(() => document.querySelectorAll('#lineups-view .lu-tile')[24].innerText))) && asked().length === 2 && asked()[1].start === '24' && v2.sub === 'Sova · Ascent · 26 lineups', JSON.stringify({ tiles: v2.tiles, sub: v2.sub }));

  // ---- 3. Detail view ----
  await page.evaluate(() => document.querySelector('#lineups-view .lu-tile').click());
  await page.waitForSelector('#lineups-view .lu-step');
  await page.waitForTimeout(300);
  const d1 = await view();
  check('detail: title, chips (map, position, ability · agent, views, likes, author) and sub', d1.detailTitle === 'Reveal all of A Site' && d1.meta.join('|') === 'Ascent|From A Lobby to A Site|Recon Bolt · Sova|213k views|573 likes|by lineupsval ✓' && d1.sub === 'Sova · Ascent · lineup #101', JSON.stringify({ meta: d1.meta, sub: d1.sub }));
  check('detail: three step pictures with captions, all loaded', d1.steps.length === 3 && /Step 1 of 3/.test(d1.steps[0]) && /Step 3 of 3/.test(d1.steps[2]) && d1.imgsOk === 3, JSON.stringify(d1.steps.map((s) => s.slice(0, 30))));
  check('detail: guide text as plain paragraphs, first line styled as lead', d1.paras.length === 4 && /^Use this God Average Jonas lineup/.test(d1.paras[0]) && /2 Bar 0 Bounce/.test(d1.paras[3]) && !/<|javascript:/i.test(d1.paras.join(' ')), d1.paras.slice(0, 2).join(' || '));
  check('detail: credits the author and lineupsvalorant.com', /from lineupsvalorant\.com \(by lineupsval\)/.test(d1.src) && /read-only/.test(d1.src), d1.src.slice(0, 120));

  // ---- 4. Back returns to the list, second lineup without text shows a note ----
  await page.click('#lineups-view-back');
  await page.waitForSelector('#lineups-view .lu-tile');
  const b1 = await view();
  check('Back returns to the list with the tiles intact', b1.tiles === 26 && !b1.detailTitle && b1.sub === 'Sova · Ascent · 26 lineups', b1.sub);
  await page.evaluate(() => [...document.querySelectorAll('#lineups-view .lu-tile')].find((n) => /Lineup 102/.test(n.innerText)).click());
  await page.waitForSelector('#lineups-view .lu-step');
  const d2 = await view();
  check('detail: a lineup with no written steps says the pictures carry it', /no written steps on lineupsvalorant\.com/.test(d2.paras.join(' ')) && d2.steps.length === 1 && d2.detailTitle === 'No text lineup', d2.paras.join(' ').slice(0, 100));
  await page.click('#lineups-view-back');
  await page.waitForSelector('#lineups-view .lu-tile');

  // ---- 5. Open on site + close ----
  await page.click('#lineups-view-site');
  await page.waitForTimeout(300);
  check('"Open on site" hands the allow-listed lineupsvalorant.com URL to /api/open', opens.length === 1 && opens[0] === 'https://lineupsvalorant.com/?map=Ascent&agent=Sova', JSON.stringify(opens));
  await page.click('#lineups-view-close');
  await page.waitForTimeout(250);
  const c1 = await view();
  check('Close hides the viewer and returns focus to the Lineups button', !c1.open && c1.active === 'lineup-open', JSON.stringify({ open: c1.open, active: c1.active }));

  // ---- 6. Esc closes; the viewer never talks to the internet itself ----
  await page.click('#lineup-open');
  await page.waitForSelector('#lineups-view:not([hidden]) .lu-tile');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('Esc closes the viewer', !(await view()).open);
  check('the viewer made no request to lineupsvalorant.com or its CDN (pictures pass through Valvet)', external.length === 0, external.slice(0, 3).join(', '));

  // ---- 7. Live page Lineups button opens the viewer for the live map and your agent ----
  await page.evaluate(() => document.getElementById('tab-live').click());
  await page.waitForTimeout(900); await hide();
  const liveBtn = await page.evaluate(() => { const b = document.getElementById('lineups'); return { hidden: b.hidden, text: clean(b.textContent) }; });
  await page.click('#lineups');
  await page.waitForSelector('#lineups-view:not([hidden]) .lu-tile');
  const l1 = await view();
  const lastSearch = searches[searches.length - 1];
  check('Live page: Lineups opens the viewer for the live map and your agent, not the browser', liveBtn.hidden === false && l1.open && lastSearch.map === 'Ascent' && lastSearch.agent === 'Jett' && opens.length === 1 && l1.map === 'Ascent' && l1.agent === 'Jett', JSON.stringify({ lastSearch, opens: opens.length }));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);

  // ---- 8. Unknown agent: note explains the site filter, tiles still show ----
  mode = 'unknown';
  await page.evaluate(() => window.openLineups('Ascent', 'Jett'));
  await page.waitForSelector('#lineups-view:not([hidden]) .lu-tile');
  const u1 = await view();
  check('agent without a site filter: shows every lineup with a clear note', /no ability filter for Jett yet, so every lineup on Ascent is shown/.test(u1.note) && u1.tiles === 2 && /Sova/.test(u1.firstTile) === false && u1.sub === 'Jett · Ascent · 2 of 1,602 lineups', JSON.stringify({ note: u1.note.slice(0, 60), sub: u1.sub }));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);

  // ---- 9. Failure and empty states ----
  mode = 'fail';
  await page.evaluate(() => window.openLineups('Bind', 'Sova'));
  await page.waitForSelector('#lineups-view:not([hidden]) .lu-empty');
  const f1 = await view();
  check('site failure: alert note, empty state and a link to the full site', f1.alert === 'lineupsvalorant.com did not answer. Check the connection and try again.' && /No lineups to show here/.test(f1.empty) && /Open lineupsvalorant\.com/.test(f1.empty) && f1.tiles === 0, f1.alert);
  await page.click('#lineups-view-close'); await page.waitForTimeout(200);

  mode = 'one';
  await page.evaluate(() => window.openLineups('', ''));
  await page.waitForSelector('#lineups-view:not([hidden]) .lu-tile');
  const o1 = await view();
  const lastEmpty = searches[searches.length - 1];
  check('no filters: any map and any agent, singular wording, no Show more', lastEmpty.map === '' && lastEmpty.agent === '' && o1.sub === 'All agents · Any map · 1 lineup' && !o1.more && /Top lineups/.test(o1.head), JSON.stringify({ s: lastEmpty, sub: o1.sub, head: o1.head }));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);

  // ---- 10. Narrow phone viewport: full-screen viewer, nothing spills ----
  mode = 'normal';
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.openLineups('Ascent', 'Sova'));
  await page.waitForSelector('#lineups-view:not([hidden]) .lu-tile');
  await page.waitForTimeout(300);
  const m1 = await view();
  check('phone: viewer fills the screen and nothing scrolls sideways', m1.rect.w === 390 && m1.rect.h === 844 && m1.overflowX === 0 && m1.docOverflowX === 0 && m1.tiles === 24, JSON.stringify(m1.rect));
  await page.evaluate(() => document.querySelector('#lineups-view .lu-tile').click());
  await page.waitForSelector('#lineups-view .lu-step');
  const m2 = await view();
  check('phone: detail stacks steps above the text with nothing spilling', m2.steps.length === 3 && m2.paras.length === 4 && m2.overflowX === 0 && m2.docOverflowX === 0, JSON.stringify({ ox: m2.overflowX, dx: m2.docOverflowX }));
  await page.keyboard.press('Escape');

  check('no page errors', errors.length === 0, errors.join('; ').slice(0, 300));
  check('still no request to lineupsvalorant.com or its CDN', external.length === 0, external.slice(0, 3).join(', '));
  await browser.close();
  summary();
})().catch((e) => { console.error('PROBE CRASH', e); process.exit(1); });
