// Add-ons probe: pick advice (ranked vs normal vs other), scouting tab,
// weekly digest, store history, patch "for you", exports, recap image and
// party agent artwork (real draw).
const { launch, BASE, check, summary, clean } = require('./harness.cjs');
const mock = require('./fixture.cjs');

// One extra ranked win on Ascent as Sage, so the Sentinel fill suggestion has a name.
mock.historyRows.push(mock.mkMatch(30, { agent: 'Sage', map: 'Ascent', won: true, kills: 17, deaths: 12 }));
const TOTAL = mock.historyRows.length;

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load/.test(m.text())) errors.push('CONSOLE: ' + m.text().slice(0, 160)); });
  await page.addInitScript(() => {
    localStorage.setItem('valvet-tour', 'done');
    localStorage.setItem('valvet-tour-done', '1');
    localStorage.setItem('valvet-notes', '999');
    localStorage.setItem('valvet-devmode', 'on');
  });
  let liveState = mock.mkState('Menu');
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  await page.route('**/api/**', (r) => {
    const u = r.request().url();
    if (/\/api\/art\?/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#555"/></svg>' });
    if (/\/api\/state/.test(u)) return json(r, liveState);
    if (/\/api\/history/.test(u)) return json(r, { matches: mock.historyRows });
    if (/\/api\/rr/.test(u)) return json(r, mock.rr);
    return json(r, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [] });
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  const hidePanels = () => page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  await hidePanels();
  const setState = async (state) => {
    liveState = state;
    await page.evaluate((s) => { latestState = s; ideasPaintPickAdvice(); }, state);
    await page.waitForTimeout(140);
  };

  // ---- 1+2. Agent select advice ----
  const basePlayers = [
    { name: 'You', tag: 'val', puuid: 'you-puuid', agent: 'Jett', team: 'Attackers', you: true },
    { name: 'Mate1', tag: 'one', puuid: 'mate-1', agent: 'Sova', team: 'Attackers' },
    { name: 'Mate2', tag: 'two', puuid: 'mate-2', agent: 'Omen', team: 'Attackers' },
    { name: 'Foe0', tag: 'e0', puuid: 'foe-0', agent: 'Reyna', team: 'Defenders', enemy: true },
    { name: 'Foe1', tag: 'e1', puuid: 'foe-1', agent: 'Cypher', team: 'Defenders', enemy: true },
  ];
  const sel = (mode, map, players) => ({ ok: true, phase: 'Agent select', map: map || 'Ascent', mode, queue: mode, server: 'Frankfurt', score1: 0, score2: 0, team1: 'Attackers', team2: 'Defenders', players: players || basePlayers, party: [], friends: [], recent: [] });
  const card = () => page.evaluate(() => {
    const c = document.getElementById('pick-advice');
    if (!c) return null;
    return {
      hidden: c.hidden,
      text: c.textContent,
      shown: c.innerText,
      beforeStage: c.nextElementSibling && c.nextElementSibling.id === 'stage',
      table: [...c.querySelectorAll('.pick-table tr')].map((tr) => [...tr.children].map((td) => td.textContent).join(' | ')),
      chips: [...c.querySelectorAll('.pick-chip')].map((x) => x.innerText + (x.classList.contains('on') ? '' : ' (off)')),
    };
  });

  await setState(sel('Competitive', 'Ascent'));
  await page.waitForTimeout(150);
  let c = await card();
  check('pick ranked: card visible above stage with map + Ranked badge', !!c && !c.hidden && c.beforeStage && /Ascent · Competitive/.test(c.text) && /Ranked/.test(c.text), c ? clean(c.shown).slice(0, 90) + ' beforeStage=' + c.beforeStage : 'missing');
  check('pick ranked: comp check names missing Sentinel + Sage suggestion', !!c && /Missing: Sentinel\./.test(c.text) && /Fill Sentinel with Sage \(1–0 here\)\./.test(c.text), c ? (clean(c.text).match(/Missing:[^.]*\.|Fill [^.]*\./g) || []).join(' // ') : '');
  check('pick ranked: chips show covered + missing roles', !!c && c.chips.join(',') === 'Duelist 1,Initiator 1,Controller 1,Sentinel · none (off)', c ? c.chips.join(', ') : '');
  check('pick ranked: map record table from saved ranked games', !!c && c.table.length === 3 && c.table[0] === 'Agent | Games | W–L | K/D' && c.table.slice(1).every((r) => /^\S+ \| \d+ \| \d+–\d+ \| \d+\.\d+$/.test(r)), c ? c.table.join(' // ') : '');
  check('pick ranked: map summary line', !!c && /On Ascent: 2–2 \(50%\) across 4 ranked games\./.test(c.text), c ? (clean(c.text).match(/On Ascent:[^.]*\./) || [''])[0] : '');

  // Sage on our side covers Sentinel
  const withSage = basePlayers.slice();
  withSage[3] = { name: 'Foe0', tag: 'e0', puuid: 'foe-0', agent: 'Sage', team: 'Attackers' };
  await setState(sel('Competitive', 'Ascent', withSage));
  c = await card();
  check('pick ranked: full comp says every role is covered', !!c && /Every role is covered\./.test(c.text) && !/Missing:/.test(c.text) && c.chips.every((x) => !/\(off\)/.test(x)), c ? c.chips.join(', ') : 'missing');

  // Unrated: comp check but no ranked map record
  await setState(sel('Unrated', 'Ascent'));
  c = await card();
  check('pick normal: card visible with Normal badge and comp check', !!c && !c.hidden && /Normal/.test(c.text) && /Ascent · Unrated/.test(c.text) && /Missing: Sentinel\./.test(c.text), c ? clean(c.shown).slice(0, 80) : 'missing');
  check('pick normal: no ranked map record section', !!c && !/Your record here/.test(c.text) && !/ranked games/.test(c.text) && c.table.length === 0, c ? c.table.length + ' rows' : '');

  // Other modes: hidden
  for (const mode of ['Swiftplay', 'Spike Rush', 'Deathmatch', 'Premier', 'Escalation']) {
    await setState(sel(mode, 'Ascent'));
    c = await card();
    check('pick ' + mode + ': hidden', !!c && c.hidden === true, c ? 'hidden=' + c.hidden : 'missing');
  }
  // Not agent select: hidden
  await setState(Object.assign(mock.mkState('In game'), { mode: 'Competitive' }));
  c = await card();
  check('pick In game: hidden', !!c && c.hidden === true);
  // map with no ranked history
  await setState(sel('Competitive', 'Icebox'));
  c = await card();
  check('pick ranked on new map: says no ranked games saved yet', !!c && !c.hidden && /No ranked games saved on Icebox yet\./.test(c.text), c ? (clean(c.text).match(/No ranked games[^.]*\./) || [''])[0] : '');

  // ---- 11. Rivals second tab ----
  liveState = mock.mkState('Menu');
  await page.evaluate((s) => { latestState = s; setTab('rivals'); }, liveState);
  await page.waitForTimeout(700);
  const rv = await page.evaluate(() => {
    const root = document.getElementById('rivals');
    return { tabs: [...root.querySelectorAll('.ideas-tab')].map((b) => b.innerText + (b.classList.contains('on') ? '*' : '')), cards: root.querySelectorAll('.rival-card').length, table: root.querySelectorAll('table.scout-table').length };
  });
  check('rivals: tab bar with Rivals active and cards shown', rv.tabs.join(',') === 'Rivals*,Scouting sheet' && rv.cards > 0 && rv.table === 0, JSON.stringify(rv));
  await page.evaluate(() => document.querySelector('#rivals .ideas-tab[data-idea-tab="scout"]').click());
  await page.waitForTimeout(300);
  const sc = await page.evaluate(() => {
    const root = document.getElementById('rivals');
    const rows = [...root.querySelectorAll('table.scout-table tr')];
    return { tabs: [...root.querySelectorAll('.ideas-tab')].map((b) => b.innerText + (b.classList.contains('on') ? '*' : '')), head: rows[0] ? rows[0].innerText.replace(/\t/g, '|') : '', rows: rows.length - 1, first: rows[1] ? rows[1].innerText.replace(/\t/g, '|').replace(/\s+/g, ' ').trim() : '', imgs: root.querySelectorAll('.scout-agent').length, cards: root.querySelectorAll('.rival-card').length };
  });
  check('scouting tab: active tab, table with headers + rows', sc.tabs.join(',') === 'Rivals,Scouting sheet*' && /Player\|Met\|W–L\|Win %/i.test(sc.head) && sc.rows === 5 && sc.cards === 0, `rows=${sc.rows} head=${sc.head}`);
  check('scouting tab: rows carry record and usual agent art', /\d+–\d+/.test(sc.first) && sc.imgs === 5, `first=${sc.first} imgs=${sc.imgs}`);
  await page.evaluate(() => document.querySelector('#rivals .ideas-tab[data-idea-tab="rivals"]').click());
  await page.waitForTimeout(400);
  const rv2 = await page.evaluate(() => ({ cards: document.querySelectorAll('#rivals .rival-card').length, tabs: document.querySelectorAll('#rivals .ideas-tab').length, table: document.querySelectorAll('#rivals table.scout-table').length }));
  check('rivals: switching back restores cards + tab bar', rv2.cards > 0 && rv2.tabs === 2 && rv2.table === 0, JSON.stringify(rv2));

  // ---- 12. Coach weekly digest ----
  await page.evaluate(() => setTab('coach'));
  await page.waitForTimeout(700);
  const dg = await page.evaluate(() => { const d = document.getElementById('coach-digest'); const root = document.getElementById('coach'); return d ? { first: root.firstElementChild.id, text: d.innerText, cells: d.querySelectorAll('.digest-cell').length, items: d.querySelectorAll('li').length } : null; });
  check('coach digest: card is first child with 4 cells + lines', !!dg && dg.first === 'coach-digest' && dg.cells === 4 && dg.items === 4, dg ? clean(dg.text).slice(0, 200) : 'missing');
  check('coach digest: record + best agent/map/game lines', !!dg && /8–5/.test(dg.text) && /13 games/.test(dg.text) && /Best agent: Sova \(3–0 over 3 games\)/.test(dg.text) && /Best map: Lotus \(3–0\)/.test(dg.text) && /Best game: 26 kills on Lotus as Sova/.test(dg.text) && /Best map: Haven/.test(dg.text) === false, dg ? clean(dg.text).slice(0, 260) : '');

  // ---- 4. Store history (second tab inside the Store page) ----
  await page.evaluate(() => {
    localStorage.setItem('valvet-wish', JSON.stringify(['Reaver Vandal', 'Prime Classic', 'Kuronami Vandal']));
    lastShop = { offers: [{ name: 'Reaver Vandal' }, { name: 'Prime Classic' }, { name: 'Mystbloom' }, { name: 'Luna' }], night: [{ name: 'Reaver Vandal' }, { name: 'Sovereign' }], vp: 500, kc: 100, radianite: 10 };
    ideasStoreLog();
    setTab('store');
    ideasStoreHistoryPaint();
  });
  await page.waitForTimeout(500);
  const st0 = await page.evaluate(() => {
    const bar = document.getElementById('store-tabs'), pane = document.getElementById('pane-store');
    const bundle = document.getElementById('store-bundle'), store = document.getElementById('store'), h = document.getElementById('store-history');
    return { tabs: bar ? [...bar.querySelectorAll('.ideas-tab')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')) : [], barBeforeStore: !!(bar && store && (bar.compareDocumentPosition(store) & Node.DOCUMENT_POSITION_FOLLOWING)), storeShown: !store.hidden, bundleShown: !bundle.hidden, histHidden: h ? h.hidden : null, inPane: !!(h && h.parentElement === pane) };
  });
  check('store tabs: Store tab active by default, store + bundle shown, history hidden', st0.tabs.join(',') === 'Store*,Store history' && st0.barBeforeStore && st0.storeShown && st0.bundleShown && st0.histHidden === true && st0.inPane, JSON.stringify(st0));
  await page.evaluate(() => document.querySelector('#store-tabs .ideas-tab[data-idea-tab="history"]').click());
  await page.waitForTimeout(250);
  const sh = await page.evaluate(() => {
    const h = document.getElementById('store-history');
    const log = JSON.parse(localStorage.getItem('valvet-store-log') || '{}');
    return { tabs: [...document.querySelectorAll('#store-tabs .ideas-tab')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')), text: h.innerText, shown: !h.hidden, storeHidden: document.getElementById('store').hidden, bundleHidden: document.getElementById('store-bundle').hidden, days: Object.keys(log.days || {}) };
  });
  check('store history tab: tab active, history shown, store + bundle hidden', sh.tabs.join(',') === 'Store,Store history*' && sh.shown && sh.storeHidden && sh.bundleHidden && sh.days.length === 1, JSON.stringify({ tabs: sh.tabs, shown: sh.shown, storeHidden: sh.storeHidden, bundleHidden: sh.bundleHidden, days: sh.days }));
  check('store history: wishlist appearances counted', /Reaver Vandal/.test(sh.text) && /1 day in the shop · 1 in night market/.test(sh.text) && /Not seen yet/.test(sh.text), clean(sh.text).slice(0, 240));
  check('store history: recent days list shows offers + night market', /Night market: Reaver Vandal, Sovereign/.test(sh.text) && /Mystbloom/.test(sh.text), clean(sh.text).slice(-140));
  await page.evaluate(() => {
    const log = JSON.parse(localStorage.getItem('valvet-store-log') || '{}');
    log.days['2026-12-01'] = { offers: ['Luna'], night: ['Sovereign', 'Prime Classic'] };
    localStorage.setItem('valvet-store-log', JSON.stringify(log));
    ideasStoreHistoryPaint();
  });
  await page.waitForTimeout(200);
  const sh2 = await page.evaluate(() => document.getElementById('store-history').textContent);
  check('store history: night market repeat detected', /Seen 2 times/.test(sh2) && /SovereignSeen 2 times/.test(sh2) && /Night market: Sovereign, Prime Classic/.test(sh2) && /No night-market skin has come back twice yet/.test(sh2) === false, (sh2.match(/SovereignSeen[^N]*/) || [''])[0]);
  await page.evaluate(() => document.querySelector('#store-tabs .ideas-tab[data-idea-tab="shop"]').click());
  await page.waitForTimeout(200);
  const st1 = await page.evaluate(() => ({ tabs: [...document.querySelectorAll('#store-tabs .ideas-tab')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')), storeShown: !document.getElementById('store').hidden, bundleShown: !document.getElementById('store-bundle').hidden, histHidden: document.getElementById('store-history').hidden }));
  check('store tabs: switching back restores store + bundle and hides history', st1.tabs.join(',') === 'Store*,Store history' && st1.storeShown && st1.bundleShown && st1.histHidden, JSON.stringify(st1));

  // ---- 5. Patch for you ----
  await page.evaluate(() => setTab('patches'));
  await page.waitForTimeout(900);
  const pf = await page.evaluate(() => {
    paintPatchList([{ title: 'Patch 10.01', body: 'JETT\n- Updraft now lasts longer.\nSOVA\n- Recon Dart reveals for a shorter time.\nBrimstone\n- Incendiary cost changed.' }, { title: 'Patch 10.00', body: 'Nothing' }]);
    const c = document.getElementById('patch-for-you');
    return c ? { first: document.getElementById('patches').firstElementChild.id, text: c.textContent, items: [...c.querySelectorAll('li')].map((li) => li.textContent) } : null;
  });
  check('patch for you: card first, Jett line kept, non-picked agent left out', !!pf && pf.first === 'patch-for-you' && /What changed for you in Patch 10\.01/.test(pf.text) && pf.items.length === 1 && /^Jett: - Updraft now lasts longer\.$/.test(pf.items[0]) && !/Recon Dart/.test(pf.text), pf ? clean(pf.text).slice(0, 220) + ' items=' + JSON.stringify(pf.items).slice(0, 160) : 'missing');
  check('patch for you: unrelated line left out', !!pf && !/Incendiary/.test(pf.text));
  const pf2 = await page.evaluate(() => { paintPatchList([{ title: 'Patch 10.02', body: 'Weapon balance only.' }]); return document.getElementById('patch-for-you').textContent; });
  check('patch for you: says when nothing mentions your agents', /Nothing in this patch mentions Jett, Reyna by name\./.test(pf2), clean(pf2).slice(-110));
  const pf3 = await page.evaluate(() => { paintPatchList([{ title: 'Patch 10.03', blurb: "Jett's Updraft now lasts longer. Brimstone's Incendiary cost changed." }]); const c = document.getElementById('patch-for-you'); return { items: [...c.querySelectorAll('li')].map((li) => li.textContent) }; });
  check('patch for you: inline blurb sentence matched, other sentence left out', pf3.items.length === 1 && /^Jett: /.test(pf3.items[0]) && /Updraft/.test(pf3.items[0]) && !/Incendiary/.test(pf3.items[0]), JSON.stringify(pf3.items).slice(0, 170));

  // ---- 7. Exports ----
  const ex = await page.evaluate(() => {
    window.__dls = [];
    const orig = ideasDownload;
    ideasDownload = (name, text, type) => { window.__dls.push({ name, text, type }); return true; };
    const histLen = history.length;
    const nCsv = ideasExportCsv();
    const nJson = ideasExportJson();
    ideasDownload = orig;
    const csv = window.__dls[0], js = window.__dls[1];
    const lines = csv.text.trim().split(/\r?\n/);
    const parsed = JSON.parse(js.text);
    return { histLen, nCsv, nJson, csvName: csv.name, csvType: csv.type, header: lines[0], row: lines[1], rows: lines.length - 1, text: csv.text, jsonName: js.name, count: parsed.count, matches: parsed.matches.length, first: parsed.matches[0] };
  });
  check('export: history bar has CSV, JSON and Recap buttons', await page.evaluate(() => !!document.querySelector('#pane-history .hist-bar .ideas-export #ideas-csv') && !!document.querySelector('#ideas-json') && !!document.querySelector('#ideas-recap')));
  const csvWhy = [];
  if (!(ex.nCsv === ex.histLen && ex.histLen === TOTAL)) csvWhy.push(`n=${ex.nCsv} hist=${ex.histLen} total=${TOTAL}`);
  if (ex.rows !== TOTAL) csvWhy.push('rows=' + ex.rows);
  if (!/^valvet-matches-\d{4}-\d{2}-\d{2}\.csv$/.test(ex.csvName)) csvWhy.push('name=' + ex.csvName);
  if (!/text\/csv/.test(ex.csvType)) csvWhy.push('type=' + ex.csvType);
  if (ex.header !== 'id,played,map,mode,agent,result,score,kills,deaths,assists,hs,adr,acs,rr') csvWhy.push('header=' + ex.header);
  if (!/,Lotus,Competitive,Sova,Win,/.test(ex.text || '')) csvWhy.push('no Sova win row');
  if (!ex.text || !ex.text.endsWith('\r\n') || ex.text.split('\r\n').length !== TOTAL + 2) csvWhy.push('crlf lines=' + (ex.text || '').split('\r\n').length);
  check('export CSV: header + one row per saved match', csvWhy.length === 0, csvWhy.length ? csvWhy.join(' ; ') : `rows=${ex.rows} first=${ex.row}`);
  check('export JSON: count + parsed matches with fields', ex.nJson === TOTAL && ex.count === ex.matches && ex.matches === TOTAL && /^valvet-matches-\d{4}-\d{2}-\d{2}\.json$/.test(ex.jsonName) && ex.first && typeof ex.first.kills === 'number' && ex.first.agent === 'Jett', `${ex.jsonName} count=${ex.count} first=${JSON.stringify(ex.first).slice(0, 110)}`);

  // ---- 3. Session recap image ----
  await page.evaluate(() => setTab('history'));
  await page.waitForTimeout(500);
  const rc = await page.evaluate(() => {
    const model = ideasRecapModel();
    const canvas = ideasRecapCanvas(model);
    return { today: model.date, games: model.games, wins: model.wins, losses: model.losses, w: canvas.width, h: canvas.height, data: canvas.toDataURL('image/png').length, hasBest: !!(model.best && model.best.kills) };
  });
  check('recap: model counts today games only', rc.games === 3 && rc.wins === 0 && rc.losses === 3 && rc.hasBest, `${rc.today} ${rc.games} games ${rc.wins}–${rc.losses}`);
  check('recap: canvas renders 1200x630 PNG', rc.w === 1200 && rc.h === 630 && rc.data > 20000, `${rc.w}x${rc.h} png=${rc.data}`);
  await page.evaluate(() => document.getElementById('ideas-recap').click());
  await page.waitForTimeout(250);
  check('recap: button confirms it saved', (await page.evaluate(() => document.getElementById('ideas-recap').textContent)) === 'Saved');

  // ---- 10. Party artwork (real draw + personCard) ----
  const partyState = { ok: true, phase: 'Menu', you: 'You#val', map: '', mode: '', queue: 'Competitive', server: 'Frankfurt', score1: 0, score2: 0, players: [], recent: [], friends: [],
    party: [
      { name: 'You', tag: 'val', puuid: 'you-puuid', you: true, product: 'valorant', state: 'In lobby', agent: 'Jett' },
      { name: 'Mika', tag: 'mika', puuid: 'sim-m1', product: 'valorant', state: 'In lobby', agent: 'Sova' },
      { name: 'Rin', tag: 'rin', puuid: 'sim-m2', product: 'valorant', state: 'In lobby', agent: 'Omen' },
    ] };
  liveState = partyState;
  await page.evaluate((s) => { draw(s); setTab('live'); }, partyState);
  await page.waitForTimeout(600);
  const pa = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#party .pcard')];
    const imgs = rows.map((r) => r.querySelector('img.p-agent')).filter(Boolean);
    return { cards: rows.length, imgs: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, alts: imgs.map((i) => i.alt), srcs: imgs.map((i) => i.getAttribute('src')) };
  });
  check('party art: each lobby party card shows the agent icon', pa.cards === 3 && pa.imgs === 3 && pa.loaded === 3 && pa.alts.join(',') === 'Jett,Sova,Omen', JSON.stringify(pa).slice(0, 220));
  check('party art: icon uses agent art URL', pa.srcs.length === 3 && pa.srcs.every((s) => /\/api\/art\?u=.*displayicon\.png/i.test(s || '')), clean(pa.srcs[0]).slice(0, 120));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' || '));
  await browser.close();
  summary();

})().catch((e) => { console.error('probe crashed:', e); process.exit(2); });
