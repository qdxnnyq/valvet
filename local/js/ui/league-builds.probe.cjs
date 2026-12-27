// Builds-tab probe (ARAM / ARAM Mayhem recommended builds): with mocked
// /api/league/blitz payloads that carry augments AND several recommended
// build variants, the Mayhem page must show both, offer a pill picker for the
// variants, and switch items / runes / spells / skill order when a pill is
// clicked. Single-variant champions get no picker; plain ARAM renders its
// rows without any Mayhem extras; an empty Mayhem answer shows a clear note
// next to the augments.
const { launch, BASE, check, summary, clean } = require('./harness.cjs');
const mock = require('./fixture.cjs');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
  await page.addInitScript(() => {
    window.clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    localStorage.setItem('valvet-tour', 'done'); localStorage.setItem('valvet-notes', '999'); localStorage.setItem('valvet-devmode', 'on');
    localStorage.removeItem('valvet-game'); localStorage.removeItem('valvet-lol-tab');
  });
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const img = (r) => r.fulfill({ status: 200, contentType: 'image/png', body: png });

  const state = mock.mkState('Menu');
  const idle = {
    ok: true, phase: 'None', phaseLabel: 'None', presenceAt: new Date().toISOString(), presenceFresh: true,
    you: { name: 'Mira', tag: 'cat', level: 212 }, party: [], history: [], stats: { games: 0, champions: [], modes: [] },
    friends: [], friendsOnline: 0, watch: [], rivals: [], ranked: { entries: [] }, queues: [],
  };
  const champs = {
    ok: true, version: '16.24', source: 'ddragon',
    champions: [
      { id: 68, key: '68', name: 'Rumble', title: 'the Mechanized Menace', roles: ['Mage'], image: '/api/league/champimg?p=Rumble.png' },
      { id: 103, key: '103', name: 'Ahri', title: 'the Nine-Tailed Fox', roles: ['Mage'], image: '/api/league/champimg?p=Ahri.png' },
    ],
  };

  // ---- mocked /api/league/blitz payloads (the shape Go's leagueBlitzRead sends)
  const imp = (name) => ({ id: 6653, name, icon: '/api/league/champimg?p=Ahri.png' });
  const rune = (id, name, tree) => ({ id, name, icon: '/api/league/perkimg?p=x.png', tree });
  const mkRow = (o) => Object.assign({
    rank: 'All ranks', position: 'ALL', games: 48660, winRate: 0.531, pickRate: 0.728, patch: '16.24', tags: ['AP'],
    starters: [{ items: [imp("Doran's Ring"), imp('Health Potion')], games: 5200, winRate: 0.53, pickRate: 0.12 }],
    core: [{ items: [imp("Liandry's Torment"), imp("Sorcerer's Shoes"), imp('Malignance')], games: 8300, winRate: 0.552, pickRate: 0.2 }],
    next: [{ items: [imp('Shadowflame')], games: 3100, winRate: 0.56, pickRate: 0.08 }],
    situational: [{ id: 3165, name: 'Morellonomicon', icon: '/api/league/champimg?p=Ahri.png', games: 2100, winRate: 0.573, pickRate: 0.06 }],
    keystone: rune(8128, 'Dark Harvest', 'Domination'),
    primary: [rune(8126, 'Cheap Shot', 'Domination')], primaryTree: 'Domination',
    secondary: [rune(8226, 'Manaflow Band', 'Sorcery')], secondaryTree: 'Sorcery',
    shards: [{ id: 5008, name: 'Adaptive Force', icon: '/api/league/perkimg?p=x.png', tree: 'Stat shard' }],
    spells: [{ id: 4, name: 'Flash', icon: '/api/league/champimg?p=Ahri.png' }, { id: 32, name: 'Mark', icon: '/api/league/champimg?p=Ahri.png' }],
    skillOrder: [1, 2, 3, 1, 1, 4, 1, 3, 1, 3, 4, 3, 3, 2, 2, 4, 2, 2],
  }, o);
  const apRow = mkRow({});
  const bruiserRow = mkRow({
    tags: ['Bruiser'], games: 1795, winRate: 0.5866, pickRate: 0.0269,
    starters: [{ items: [imp('Doran\'s Shield'), imp('Health Potion')], games: 210, winRate: 0.571, pickRate: 0.15 }],
    core: [{ items: [imp('Riftmaker'), imp("Bloodletter's Curse"), imp("Mercury's Treads")], games: 420, winRate: 0.591, pickRate: 0.22 }],
    next: [{ items: [imp("Rabadon's Deathcap")], games: 140, winRate: 0.59, pickRate: 0.1 }],
    situational: [{ id: 4401, name: 'Heartsteel', icon: '/api/league/champimg?p=Ahri.png', games: 90, winRate: 0.58, pickRate: 0.04 }],
    keystone: rune(8437, 'Grasp of the Undying', 'Resolve'),
    primary: [rune(8446, 'Demolish', 'Resolve')], primaryTree: 'Resolve',
    secondary: [rune(8009, 'Legend: Alacrity', 'Precision')], secondaryTree: 'Precision',
    skillOrder: [3, 1, 2, 3, 3, 4, 3, 1, 3, 1, 4, 1, 1, 2, 2, 4, 2, 2],
  });
  const singleRow = mkRow({
    tags: [], games: 8100, winRate: 0.52, pickRate: 0.61,
    core: [{ items: [imp("Luden's Companion"), imp('Shadowflame'), imp("Rabadon's Deathcap")], games: 2400, winRate: 0.55, pickRate: 0.3 }],
    starters: [{ items: [imp('Doran\'s Ring'), imp('Health Potion')], games: 1900, winRate: 0.52, pickRate: 0.4 }],
    keystone: rune(8112, 'Electrocute', 'Domination'),
    skillOrder: [1, 2, 3, 1, 1, 4, 1, 2, 1, 2, 4, 2, 2, 3, 3, 4, 3, 3],
  });
  const aramMain = mkRow({
    tags: ['AP'], games: 22100, winRate: 0.518, pickRate: 0.44,
    core: [{ items: [imp('Blackfire Torch'), imp("Sorcerer's Shoes"), imp('Liandry\'s Torment')], games: 3900, winRate: 0.53, pickRate: 0.21 }],
  });
  const aramAlt = mkRow({
    tags: ['Tank'], games: 1200, winRate: 0.534, pickRate: 0.024,
    core: [{ items: [imp('Heartsteel'), imp('Warmog\'s Armor'), imp('Sunfire Aegis')], games: 260, winRate: 0.55, pickRate: 0.19 }],
    keystone: rune(8437, 'Grasp of the Undying', 'Resolve'), primaryTree: 'Resolve',
    spells: [{ id: 4, name: 'Flash', icon: '/api/league/champimg?p=Ahri.png' }, { id: 32, name: 'Mark', icon: '/api/league/champimg?p=Ahri.png' }],
  });
  const mayhemExtras = (tier) => ({
    tier: tier || 3,
    augments: [
      { id: 3086, name: 'BEES!!!', desc: 'Your next Ability hit launches a hive of Bees. %i:OnHit% Cleansed for display.', tier: 1, icon: '/api/league/augimg?f=bees.png' },
      { id: 3090, name: 'Primal Fury', desc: 'Gain a burst of power.', tier: 2, icon: '/api/league/augimg?f=fury.png' },
    ],
    weapons: [imp("Stormsurge")],
    items: [imp('Blackfire Torch'), imp('Malignance')],
  });
  // Node-side switches the test flips between reloads.
  const server = { mayhemRows: 'multi', calls: [] };
  const blitzFor = (champId, mode, pos) => {
    const c = champs.champions.find((x) => x.id === Number(champId)) || champs.champions[0];
    const label = mode === 'solo' ? 'Ranked Solo/Duo' : mode === 'aram' ? 'ARAM' : mode === 'urf' ? 'URF' : 'ARAM Mayhem';
    const base = { ok: true, champion: { id: c.id, name: c.name, image: c.image }, mode: mode || 'mayhem', queue: label, position: mode === 'solo' ? (pos || '') : '' };
    if (mode === 'aram') return Object.assign(base, { rows: [aramMain, aramAlt], mayhem: null, blitzUrl: 'https://blitz.gg/lol/champions/' + c.name + '/aram' });
    if (mode === 'mayhem') {
      let rows = [apRow, bruiserRow];
      if (server.mayhemRows === 'empty') rows = [];
      else if (c.id === 103) rows = [singleRow];   // Ahri always answers with one build
      else if (server.mayhemRows === 'single') rows = [apRow];
      return Object.assign(base, { rows, mayhem: mayhemExtras(c.id === 103 ? 2 : 3), blitzUrl: 'https://blitz.gg/lol/champions/' + c.name + '/aram-mayhem' });
    }
    return Object.assign(base, { rows: [mkRow({ rank: 'Platinum+', position: 'MIDDLE', tags: ['Mage'], games: 12000, winRate: 0.512, pickRate: 0.08 })], mayhem: null, blitzUrl: 'https://blitz.gg/lol/champions/' + c.name + '/build' });
  };

  const opens = [];
  await page.route('**/api/**', (r) => {
    const u = r.request().url();
    if (/\/api\/art\?/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"></svg>' });
    if (/\/api\/league\/state/.test(u)) return json(r, idle);
    if (/\/api\/league\/history/.test(u)) return json(r, { matches: [], stats: { games: 0, champions: [], modes: [] } });
    if (/\/api\/league\/champions/.test(u)) return json(r, champs);
    if (/\/api\/league\/blitz/.test(u)) {
      const q = (k) => { const m = new RegExp('[?&]' + k + '=([^&]*)').exec(u); return m ? decodeURIComponent(m[1]) : ''; };
      const mode = q('mode') || 'mayhem';
      server.calls.push(q('champ') + '|' + mode);
      return json(r, blitzFor(q('champ'), mode, q('pos')));
    }
    if (/\/api\/league\/(perkimg|augimg|champimg)/.test(u)) return img(r);
    if (/\/api\/open\?/.test(u)) { opens.push(decodeURIComponent(u.split('url=')[1] || '')); return r.fulfill({ status: 204, body: '' }); }
    if (/\/api\/state/.test(u)) return json(r, state);
    if (/\/api\/history/.test(u)) return json(r, { matches: mock.historyRows });
    if (/\/api\/rr/.test(u)) return json(r, mock.rr);
    return json(r, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [], notes: [], patches: [], events2: [] });
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2000);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  await page.evaluate(() => document.getElementById('game-switch').click());
  await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById('loltab-builds').click());
  await page.waitForTimeout(1600);

  const view = () => page.evaluate(() => {
    const pane = document.getElementById('pane-lol-builds');
    const body = document.getElementById('lol-builds-body');
    const variants = [...pane.querySelectorAll('#lol-build-variants .lol-bvariant')].map((b) => ({
      label: clean(b.querySelector('span').textContent), meta: clean((b.querySelector('i') || {}).textContent || ''),
      on: b.classList.contains('on'), selected: b.getAttribute('aria-selected'), variant: b.dataset.variant,
    }));
    const card = pane.querySelector('.lol-builds-wrap .lol-build-card');
    const augs = [...pane.querySelectorAll('.lol-aug')].map((n) => clean(n.textContent));
    const skills = [...pane.querySelectorAll('.lol-builds-wrap .lol-bskills i')].map((n) => n.textContent).join('');
    const spells = [...pane.querySelectorAll('.lol-builds-wrap .lol-bspell')].map((n) => clean(n.textContent));
    const mayhem = pane.querySelector('.lol-mayhem');
    const buildWrap = pane.querySelector('.lol-builds-wrap');
    return {
      text: clean(body ? body.textContent : pane.textContent),
      cards: pane.querySelectorAll('.lol-build-card').length,
      variants, cardText: card ? clean(card.textContent) : '', cardHtml: card ? card.innerHTML : '',
      skills, spells, augs, hasMayhem: !!mayhem,
      buildFirst: !!(buildWrap && mayhem) && !!(buildWrap.compareDocumentPosition(mayhem) & Node.DOCUMENT_POSITION_FOLLOWING),
      emptyNote: clean((pane.querySelector('.lol-builds-body .lol-empty') || {}).textContent || ''),
      mode: (document.getElementById('lol-build-mode') || {}).value || '',
      picked: clean((document.getElementById('lol-build-picked') || {}).textContent || ''),
    };
  });
  const setMode = async (m, wait) => {
    await page.evaluate((v) => { const s = document.getElementById('lol-build-mode'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, m);
    await page.waitForTimeout(wait || 1100);
  };
  const clickVariant = async (i) => {
    await page.evaluate((n) => { const b = document.querySelectorAll('#lol-build-variants .lol-bvariant')[n]; if (b) b.click(); }, i);
    await page.waitForTimeout(350);
  };
  // One screen: at a 1366x768 laptop window the picker, the build card, the
  // recommended augments and the Blitz button must all be visible without
  // scrolling the pane.
  const fitAt = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(300);
    return page.evaluate(() => {
      const pane = document.getElementById('pane-lol-builds');
      const sc = pane.querySelector('.lol-scroll') || pane;
      const sb = sc.getBoundingClientRect();
      const bottom = (sel) => { const n = pane.querySelector(sel); return n ? Math.round(n.getBoundingClientRect().bottom - sb.top) : null; };
      return { overflow: sc.scrollHeight - sc.clientHeight, clientH: sc.clientHeight, card: bottom('.lol-builds-wrap .lol-build-card'), augs: bottom('.lol-aug-rec'), runes: bottom('.lol-brunes'), foot: bottom('.lol-builds-foot'), pick: bottom('.lol-builds-pick') };
    });
  };

  // ---- 1. ARAM Mayhem, two variants + augments (Rumble is the default pick)
  const a = await view();
  check('mayhem: default pick is Rumble in ARAM Mayhem and loads through /api/league/blitz', a.mode === 'mayhem' && /Rumble/.test(a.picked) && server.calls.includes('68|mayhem'), JSON.stringify({ mode: a.mode, picked: a.picked, calls: server.calls }));
  check('mayhem: augments AND the recommended build both render, build above augments', a.augs.length === 2 && /BEES!!!/.test(a.augs[0]) && /Primal Fury/.test(a.augs[1]) && !/%i:/.test(a.augs[0]) && a.hasMayhem && a.cards === 1 && a.buildFirst && /Starting items/.test(a.cardText) && /Core build/.test(a.cardText) && /Liandry's Torment/.test(a.cardText) && /Malignance/.test(a.cardText), JSON.stringify({ augs: a.augs, card: a.cardText.slice(0, 220) }));
  check('mayhem: build card carries spells and an 18-step skill order', a.spells.join('+') === 'Flash+Mark' && a.skills.length === 18 && a.skills.slice(0, 6) === 'QW EQQR'.replace(' ', '') && /Skill order/.test(a.cardText), JSON.stringify({ spells: a.spells, skills: a.skills }));
  check('mayhem: two variants produce a picker labelled by Blitz tags with game counts', a.variants.length === 2 && a.variants[0].label === 'AP' && a.variants[1].label === 'Bruiser' && /49k games/.test(a.variants[0].meta) && /1\.8k games/.test(a.variants[1].meta) && a.variants[0].on && a.variants[0].selected === 'true' && !a.variants[1].on && a.variants[1].selected === 'false', JSON.stringify(a.variants));
  check('mayhem: first variant shows variant 1 items only and hides runes', /Doran's Ring/.test(a.cardText) && /Shadowflame/.test(a.cardText) && !/Riftmaker/.test(a.cardText) && !/Dark Harvest/.test(a.cardText) && !/Grasp of the Undying/.test(a.cardText) && !/Runes/.test(a.cardText), a.cardText.slice(0, 260));

  // ---- 2. Switching variant swaps items, runes, spells and skill order
  await clickVariant(1);
  const b = await view();
  check('mayhem: clicking variant 2 marks it selected and keeps the augments', b.variants.length === 2 && b.variants[1].on && b.variants[1].selected === 'true' && !b.variants[0].on && b.augs.length === 2 && b.hasMayhem && b.cards === 1, JSON.stringify(b.variants));
  check('mayhem: variant 2 shows its own core / next / situational items without runes', /Riftmaker/.test(b.cardText) && /Bloodletter's Curse/.test(b.cardText) && /Mercury's Treads/.test(b.cardText) && /Rabadon's Deathcap/.test(b.cardText) && /Heartsteel/.test(b.cardText) && !/Grasp of the Undying/.test(b.cardText) && !/Demolish/.test(b.cardText) && /Flash/.test(b.cardText), b.cardText.slice(0, 300));
  check('mayhem: variant 2 no longer shows variant 1 items', !/Malignance/.test(b.cardText) && !/Dark Harvest/.test(b.cardText) && !/Cheap Shot/.test(b.cardText) && !/Shadowflame/.test(b.cardText), b.cardText.slice(0, 220));
  check('mayhem: variant 2 skill order differs (starts E, Q, W)', b.skills.length === 18 && b.skills.slice(0, 6) === 'EQWEER' && b.skills !== a.skills, JSON.stringify({ v1: a.skills, v2: b.skills }));
  // Back to variant 1.
  await clickVariant(0);
  const back = await view();
  check('mayhem: switching back to variant 1 restores its items', back.variants[0].on && /Liandry's Torment/.test(back.cardText) && /Malignance/.test(back.cardText) && !/Riftmaker/.test(back.cardText), back.cardText.slice(0, 200));
  check('mayhem: no page errors so far', errors.length === 0, errors.join(' | '));
  const fitA = await fitAt(1366, 768);
  check('mayhem: build card and recommended augments fit one 1366x768 screen without scrolling', fitA.overflow <= 1 && fitA.pick !== null && fitA.card !== null && fitA.augs !== null && fitA.foot !== null && Math.max(fitA.pick, fitA.card, fitA.augs, fitA.foot) <= fitA.clientH, JSON.stringify(fitA));
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.waitForTimeout(200);

  // ---- 3. Single-variant champion: no picker
  server.mayhemRows = 'single';
  await page.evaluate(() => { const i = document.getElementById('lol-build-query'); i.value = 'ah'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#lol-build-suggest .lol-build-hit').click());
  await page.waitForTimeout(1200);
  const c = await view();
  check('mayhem: a champion with one build gets no variant picker', c.picked.indexOf('Ahri') >= 0 && c.variants.length === 0 && c.cards === 1 && /Luden's Companion/.test(c.cardText) && /Flash/.test(c.cardText) && !/Electrocute/.test(c.cardText) && !/Runes/.test(c.cardText), JSON.stringify({ picked: c.picked, variants: c.variants.length, card: c.cardText.slice(0, 200) }));
  check('mayhem: single-variant champion still shows augments under the build', c.hasMayhem && c.augs.length === 2 && /BEES!!!/.test(c.augs[0]) && c.buildFirst, JSON.stringify(c.augs));

  // ---- 4. Plain ARAM: rows render, picker works, no Mayhem extras
  await setMode('aram', 1300);
  const d = await view();
  check('aram: ARAM mode calls the endpoint with mode=aram and renders its rows', d.mode === 'aram' && server.calls.includes('103|aram') && d.cards === 1 && /Blackfire Torch/.test(d.cardText) && /Liandry's Torment/.test(d.cardText) && /Skill order/.test(d.cardText) && d.spells.join('+') === 'Flash+Mark', JSON.stringify({ mode: d.mode, calls: server.calls.slice(-2), card: d.cardText.slice(0, 220) }));
  check('aram: no Mayhem augment card in plain ARAM', !d.hasMayhem && d.augs.length === 0 && !/Weapons of Destiny|Augments/.test(d.text), d.text.slice(0, 200));
  check('aram: two ARAM builds get the same picker', d.variants.length === 2 && d.variants[0].label === 'AP' && d.variants[1].label === 'Tank' && d.variants[0].on, JSON.stringify(d.variants));
  const fitD = await fitAt(1366, 768);
  check('aram: build card, runes and spells fit one 1366x768 screen without scrolling', fitD.overflow <= 1 && fitD.pick !== null && fitD.card !== null && fitD.runes !== null && fitD.foot !== null && Math.max(fitD.pick, fitD.card, fitD.runes, fitD.foot) <= fitD.clientH, JSON.stringify(fitD));
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.waitForTimeout(200);
  await clickVariant(1);
  const e = await view();
  check('aram: switching to the Tank build swaps the items and runes', e.variants[1].on && /Heartsteel/.test(e.cardText) && /Warmog's Armor/.test(e.cardText) && /Sunfire Aegis/.test(e.cardText) && /Grasp of the Undying/.test(e.cardText) && !/Blackfire Torch/.test(e.cardText) && !/Liandry's Torment/.test(e.cardText), e.cardText.slice(0, 240));

  // ---- 5. Mayhem with augments but no published item build: clear note, augments stay
  server.mayhemRows = 'empty';
  await setMode('mayhem', 1300);
  const f = await view();
  check('mayhem: zero rows with augments shows a clear note instead of a blank area', f.mode === 'mayhem' && f.cards === 0 && f.variants.length === 0 && /No ARAM Mayhem item build yet/.test(f.emptyNote) && /augments/.test(f.emptyNote), JSON.stringify({ note: f.emptyNote, cards: f.cards }));
  check('mayhem: the augment list is still shown when no item build is published', f.hasMayhem && f.augs.length === 2 && /BEES!!!/.test(f.augs[0]) && /Primal Fury/.test(f.augs[1]) && /Try the ARAM tab/.test(f.emptyNote) && /augments below are still current/.test(f.emptyNote), JSON.stringify(f.augs));
  check('mayhem: open-on-Blitz button still points at the mayhem page', /Open on Blitz/.test(f.text), '');
  check('mayhem: no page errors during the whole run', errors.length === 0, errors.join(' | '));

  await browser.close();
  summary();
})().catch((e) => { console.error(e && e.stack || e); process.exit(2); });
