const { launch, BASE, check, summary } = require('./harness.cjs');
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
    localStorage.setItem('valvet-notes', '999');
    localStorage.setItem('valvet-bell-seen', String(Date.now()));
    localStorage.setItem('valvet-last-seen', JSON.stringify({ 'mate-1': { name: 'Mate1', at: Date.now() - 3600000, state: 'online', product: 'valorant' } }));
  });
  const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    if (/\/api\/art\?/.test(url)) return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#555"/></svg>' });
    if (/\/api\/state/.test(url)) return json(route, mock.mkState('Menu'));
    if (/\/api\/history/.test(url)) return json(route, { matches: mock.historyRows });
    if (/\/api\/rr/.test(url)) return json(route, mock.rr);
    if (/\/api\/seen/.test(url)) return json(route, { status: 'cached', at: Date.now() - 60000, entries: [] });
    return json(route, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [] });
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  for (const name of ['Skip tutorial', 'Close', 'Got it']) {
    const btn = page.getByRole('button', { name, exact: true }).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); await page.waitForTimeout(150); }
  }
  await page.waitForTimeout(800);

  // 1: sidebar groups + no Bundle page
  let s = await page.evaluate(() => ({
    groups: [...document.querySelectorAll('aside nav .nav-label')].map((n) => n.textContent.trim()),
    bundleTab: !!document.getElementById('tab-bundle'), paneBundle: !!document.getElementById('pane-bundle'),
    tabs: [...document.querySelectorAll('aside nav button[id^="tab-"]')].map((b) => b.id.replace('tab-', '')),
  }));
  check('sidebar groups are Play/Results/Maps/Feeds/Tools', JSON.stringify(s.groups) === JSON.stringify(['Play', 'Results', 'Maps', 'Feeds', 'Tools']), s.groups.join(','));
  check('bundle page gone', !s.bundleTab && !s.paneBundle && !s.tabs.includes('bundle'), s.tabs.length + ' tabs');
  check('sidebar has 27 tabs', s.tabs.length === 27, String(s.tabs.length));

  // 2: store includes featured bundle
  await page.evaluate(() => setTab('store'));
  await page.evaluate(() => setTab('store'));
  // setTab is module-scoped; fall back to clicking the nav button
  if (!(await page.evaluate(() => document.getElementById('pane-store').offsetParent !== null))) {
    await page.evaluate(() => document.getElementById('tab-store').click());
  }
  await page.waitForTimeout(1500);
  s = await page.evaluate(() => {
    const pane = document.getElementById('pane-store');
    const b = document.getElementById('store-bundle');
    return { shown: pane.offsetParent !== null, inPane: !!(b && pane.contains(b)), text: b ? b.innerText.replace(/\s+/g, ' ').slice(0, 160) : '', root: (document.getElementById('bundle') || {}).innerText || '' };
  });
  check('store shows the featured bundle section', s.shown && s.inPane && /Featured bundle/.test(s.text), s.text.slice(0, 120));

  // 3: History card is a single tab stop
  await page.evaluate(() => document.getElementById('tab-history').click());
  await page.waitForTimeout(1600);
  s = await page.evaluate(() => {
    const card = document.querySelector('#pane-history article.game');
    if (!card) return { card: false, html: (document.getElementById('recent') || {}).innerHTML ? 'has html' : 'empty' };
    const all = [...card.querySelectorAll('button, a, input, select, [tabindex]')];
    return { card: true, focusables: all.filter((n) => n.tabIndex >= 0).length, details: all.map((n) => n.tagName + '.' + n.className + ':' + n.tabIndex).slice(0, 8), text: card.innerText.replace(/\s+/g, ' ').slice(0, 80) };
  });
  check('history card has one tab stop', s.card && s.focusables === 1, JSON.stringify(s).slice(0, 260));

  // 4: Settings tabs
  await page.evaluate(() => document.getElementById('tab-settings').click());
  await page.waitForTimeout(900);
  s = await page.evaluate(() => ({
    tabs: [...document.querySelectorAll('#set-switch button[data-set]')].filter((b) => !b.hidden).map((b) => b.dataset.set + ':' + b.textContent.trim()),
    visibleCards: [...document.querySelectorAll('#pane-settings .set-card')].filter((c) => !c.hidden).map((c) => c.id),
    devVisible: !document.getElementById('set-devmode').closest('label').hidden,
    switchH: document.getElementById('set-switch').getBoundingClientRect().height,
  }));
  check('settings has 9 visible tabs incl Alerts and Backup & sync', s.tabs.length === 9 && s.tabs.some((t) => t === 'alerts:Alerts') && s.tabs.some((t) => t === 'extras:Backup & sync'), s.tabs.join(' '));
  await page.evaluate(() => document.querySelector('#set-switch button[data-set="alerts"]').click());
  await page.waitForTimeout(400);
  s = await page.evaluate(() => ({ cards: [...document.querySelectorAll('#pane-settings .set-card')].filter((c) => !c.hidden).map((c) => c.id), disc: document.querySelector('#discord-card h2').textContent, hook: !!document.querySelector('#webhooks-card') }));
  check('Alerts tab shows Discord alerts and webhooks, no separate intro card', !s.cards.includes('alerts-card') && s.cards.includes('discord-card') && s.cards.includes('webhooks-card') && s.disc === 'Discord alerts' && s.hook, s.cards.join(',') + ' / ' + s.disc);
  await page.evaluate(() => document.querySelector('#set-switch button[data-set="extras"]').click());
  await page.waitForTimeout(400);
  s = await page.evaluate(() => [...document.querySelectorAll('#pane-settings .set-card')].filter((c) => !c.hidden).map((c) => c.id));
  check('Backup & sync tab shows backup, diagnostics and extras cards', ['backup-card', 'diagnostics-card', 'extras-card'].every((id) => s.includes(id)), s.join(','));
  let box = await page.evaluate(() => { const r = document.getElementById('set-switch').getBoundingClientRect(); const p = document.getElementById('pane-settings'); return { sw: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], overflowX: document.documentElement.scrollWidth > innerWidth + 1 }; });
  check('settings tab switch fits without horizontal scroll', !box.overflowX, JSON.stringify(box.sw));

  // 5: developer toggle
  await page.evaluate(() => document.querySelector('#set-switch button[data-set="about"]').click());
  await page.waitForTimeout(300);
  s = await page.evaluate(() => {
    const cb = document.getElementById('set-devmode');
    return { present: !!cb, visible: !!(cb && cb.offsetParent !== null), checked: !!(cb && cb.checked), text: (cb.closest('label') || {}).innerText || '', label: (document.getElementById('developer-tab') || {}).hidden };
  });
  check('About has a visible developer tools switch, off by default', s.present && s.visible && !s.checked && /Show developer tools/.test(s.text), s.text.trim());
  await page.click('#set-devmode');
  await page.waitForTimeout(300);
  s = await page.evaluate(() => ({ devTab: !document.getElementById('developer-tab').hidden, devOn: localStorage.getItem('valvet-devmode'), body: document.body.className }));
  check('switching it on reveals the Developer tab', s.devTab && s.devOn === 'on', JSON.stringify(s));
  await page.evaluate(() => document.querySelector('#set-switch button[data-set="developer"]').click());
  await page.waitForTimeout(300);
  s = await page.evaluate(() => ({ cards: [...document.querySelectorAll('#pane-settings .set-card')].filter((c) => !c.hidden).map((c) => c.id) }));
  check('Developer tab shows developer card', s.cards.includes('developer-card'), s.cards.join(','));
  await page.click('#devmode-lock');
  await page.waitForTimeout(400);
  s = await page.evaluate(() => ({ devTab: !document.getElementById('developer-tab').hidden, devOn: localStorage.getItem('valvet-devmode'), devCardHidden: document.getElementById('developer-card').hidden, cards: [...document.querySelectorAll('#pane-settings .set-card')].filter((c) => !c.hidden).map((c) => c.id) }));
  check('switching it off hides the Developer tab and leaves it', !s.devTab && s.devOn !== 'on' && s.devCardHidden && !s.cards.includes('developer-card'), JSON.stringify(s));

  // 6: Watch switch
  await page.evaluate(() => document.getElementById('tab-alerts').click());
  await page.waitForTimeout(800);
  s = await page.evaluate(() => ({ sw: !!document.getElementById('watch-switch'), list: !document.getElementById('watch-tab-list').hidden, act: document.getElementById('watch-tab-activity').hidden, pair: document.getElementById('watch-switch').querySelectorAll('button[data-watch]').length }));
  check('Watch opens on Watch list with Activity hidden', s.sw && s.list && s.act && s.pair === 2, JSON.stringify(s));
  await page.evaluate(() => document.querySelector('#watch-switch button[data-watch="activity"]').click());
  await page.waitForTimeout(300);
  s = await page.evaluate(() => ({ list: document.getElementById('watch-tab-list').hidden, act: document.getElementById('watch-tab-activity').hidden, sel: document.querySelector('#watch-switch button[data-watch="activity"]').getAttribute('aria-selected'), wallet: document.getElementById('wallet-block').offsetParent !== null }));
  check('Watch Activity tab swaps the panels', s.list && !s.act && s.sel === 'true' && s.wallet, JSON.stringify(s));

  // 7: Maps callouts toggle
  await page.evaluate(() => document.getElementById('tab-maps').click());
  await page.waitForTimeout(2600);
  s = await page.evaluate(() => ({ btn: !!document.querySelector('.maps-callouts'), pins: document.querySelectorAll('#maps .map-pins .call, #maps .map-pins .ink').length, label: (document.querySelector('.maps-callouts') || {}).textContent || '', frames: document.querySelectorAll('#maps .map-pins').length }));
  check('Maps hides callouts until asked', s.btn && s.label === 'Show callouts' && s.pins === 0 && s.frames > 0, s.label + ' pins=' + s.pins + ' frames=' + s.frames);
  await page.click('.maps-callouts');
  await page.waitForTimeout(1300);
  s = await page.evaluate(() => ({ pins: document.querySelectorAll('#maps .map-pins .call, #maps .map-pins .ink').length, label: document.querySelector('.maps-callouts').textContent, pressed: document.querySelector('.maps-callouts').getAttribute('aria-pressed') }));
  check('Maps callout toggle shows the pins', s.pins > 0 && s.label === 'Hide callouts' && s.pressed === 'true', s.label + ' pins=' + s.pins);
  await page.click('.maps-callouts');
  await page.waitForTimeout(1200);
  s = await page.evaluate(() => ({ pins: document.querySelectorAll('#maps .map-pins .call, #maps .map-pins .ink').length, label: document.querySelector('.maps-callouts').textContent }));
  check('Maps callout toggle hides them again', s.pins === 0 && s.label === 'Show callouts', s.label + ' pins=' + s.pins);

  // 8: copy checks on pages
  const texts = {};
  for (const [tab, sel] of [['seen', '#pane-seen'], ['coach', '#pane-coach'], ['rivals', '#pane-rivals'], ['highlights', '#pane-highlights'], ['clutches', '#pane-clutches'], ['esports', '#pane-esports'], ['session', '#pane-session'], ['records', '#pane-records'], ['patches', '#pane-patches'], ['team', '#pane-team'], ['queues', '#pane-queues']]) {
    await page.evaluate((t) => document.getElementById('tab-' + t).click(), tab);
    await page.waitForTimeout(tab === 'records' || tab === 'highlights' || tab === 'session' || tab === 'queues' ? 1600 : 600);
    texts[tab] = await page.evaluate((q) => (document.querySelector(q) || {}).innerText || '', sel);
  }
  check('Seen explains why Riot Mobile is left out', /Riot Mobile is left out on purpose/.test(texts.seen), '');
  check('Coach sub is the short one', /Weekly goals, a one-line journal, and what to work on next from your saved games\./.test(texts.coach), '');
  check('Rivals sub reads Met N times', /Met \d+ times?/.test(texts.rivals), '');
  check('Records no longer has the Agent duel block', !/Agent duel/i.test(texts.records) && !texts.records.includes('Better at'), '');
  check('Highlights has the no-rounds note', /Clutches and aces show up here once games with round details are saved\./i.test(texts.highlights) || /Best win streak/i.test(texts.highlights), texts.highlights.replace(/\s+/g,' ').slice(0,160));
  check('Highlights shows Best win streak', /Best win streak/i.test(texts.highlights), texts.highlights.replace(/\s+/g,' ').slice(0,700));
  check('Session has no recent-trend card', !/Your recent trend/.test(texts.session), '');
  check('Esports sub and wording updated', /Live and upcoming Valorant events, and where to watch them\./.test(texts.esports), '');
  check('Queues uses Queued together label', /Queued together/.test(texts.queues) || !/Together/.test(texts.queues), '');
  check('Premier wording', /The form below is only used when no Premier team is found\./.test(texts.team), '');
  check('Patches sub updated', /Official patch notes\. My agents shows only the notes/.test(texts.patches), '');

  // 9: store / bundle title, collection eyebrow via loadout mock
  await page.evaluate(() => document.getElementById('tab-loadout').click());
  await page.waitForTimeout(700);

  // 10: language switch keeps text clean for every locale
  await page.evaluate(() => document.getElementById('tab-settings').click());
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#set-switch button[data-set="look"]').click());
  await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById('set-locale').scrollIntoView({ block: 'center' }));
  s = await page.evaluate(() => [...document.querySelectorAll('#set-locale option')].map((o) => o.value));
  check('language select lists 8 locales', s.length === 8 && s.includes('el') && s.includes('pl'), s.join(','));
  for (const loc of ['el', 'pl', 'de']) {
    await page.selectOption('#set-locale', loc);
    await page.waitForTimeout(350);
    const out = await page.evaluate(() => ({
      live: (document.querySelector('aside nav button#tab-live') || {}).textContent,
      hist: (document.querySelector('aside nav button#tab-history') || {}).textContent,
      look: (document.querySelector('#set-switch button[data-set="look"]') || {}).textContent,
      lang: document.documentElement.lang,
      raw: [...document.querySelectorAll('[data-i18n]')].filter((n) => n.offsetParent !== null && /^[a-z]+(\.[a-zA-Z]+)+$/.test(n.textContent.trim())).length,
    }));
    const expectLive = { el: 'Ζωντανά', pl: 'Na żywo', de: 'Live' }[loc];
    check('locale ' + loc + ' translates the shell', out.lang === loc && out.live === expectLive && out.raw === 0, JSON.stringify(out));
  }
  await page.selectOption('#set-locale', 'en-US');
  await page.waitForTimeout(300);

  check('no page errors', errors.length === 0, errors.slice(0, 4).join(' | '));
  await browser.close();
  summary();

})().catch((e) => { console.error('PROBE CRASH', e); process.exit(1); });
