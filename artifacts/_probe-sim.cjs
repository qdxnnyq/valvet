// Developer simulator probe: clicks the newer scenarios in Settings > Developer
// and checks what lands on Live, Watch and the post-game card, then exits.
const { chromium } = require('/opt/freecode-tools/node_modules/playwright');
const fs = require('fs');
const src = fs.readFileSync('/home/ubuntu/project/artifacts/test-full.cjs', 'utf8');
const head = src.slice(0, src.indexOf('const results = [];'));
const mock = new Function(head.slice(head.indexOf('const now = Date.now();')) + '; return { mkState, historyRows, rr };')();
const results = [];
const check = (name, ok, extra = '') => results.push((ok ? 'PASS ' : 'FAIL ') + name + (extra !== '' ? ' — ' + extra : ''));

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
    localStorage.setItem('valvet-devmode', 'on');
  });
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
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
  const hidePanels = () => page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  const openDeck = async () => {
    await page.evaluate(() => document.getElementById('tab-settings').click());
    await page.waitForTimeout(250);
    await page.evaluate(() => { const b = document.getElementById('developer-tab'); if (b) b.click(); });
    await page.waitForTimeout(250);
  };
  const clickSim = async (key) => {
    await openDeck();
    await page.evaluate((k) => { const b = document.querySelector('#sim-deck button[data-sim="' + k + '"]'); if (b) b.click(); }, key);
  };
  const exitSim = async () => {
    await openDeck();
    await page.evaluate(() => { const b = document.getElementById('sim-exit'); if (b) b.click(); });
    await page.waitForTimeout(400);
  };
  const card = () => page.evaluate(() => {
    const p = document.getElementById('post');
    const q = (s) => p.querySelector(s);
    const img = q('#post-art-img');
    const catImg = q('#post-cat img');
    return {
      tab: (document.querySelector('#pane-live') || {}).hidden === false,
      hidden: p.hidden, cls: p.className, h: Math.round(p.getBoundingClientRect().height),
      title: q('#post-title').textContent, line: q('#post-line').textContent, score: q('#post-score').innerText.replace(/\n/g, ' '),
      stats: [...p.querySelectorAll('.post-stats > span')].map((n) => n.innerText.replace(/\n/g, ' ')).join(' | '),
      flair: [...p.querySelectorAll('.post-flair .flair-pill')].map((n) => n.textContent).join(', '),
      mapSrc: img.getAttribute('src'), mapShown: !img.hidden && img.naturalWidth > 0,
      cat: catImg ? catImg.getAttribute('src') : '', agent: q('#post-agent').hidden ? '' : q('#post-agent').innerText.trim(),
      postHasMap: q('.post-art').classList.contains('has-map'),
    };
  });

  // ---- 1. Overtime win 14–12 ----
  const historyBefore = await page.evaluate(() => JSON.stringify((history || []).map((m) => m.id)));
  await clickSim('overtime');
  await page.waitForTimeout(5200);
  await hidePanels();
  let c = await card();
  check('overtime: post card visible on Live', !c.hidden && c.cls.includes('win'), `cls=${c.cls} h=${c.h}`);
  check('overtime: Haven 14–12 WIN', c.title === 'Haven' && /14[–-]12/.test(c.score) && /WIN/i.test(c.score), `${c.title} / ${c.score}`);
  check('overtime: map art + yippee cat + agent chip', c.mapShown && c.postHasMap && /Haven\.png/.test(c.mapSrc) && /yippee\.gif/.test(c.cat) && /Jett/i.test(c.agent), `${c.mapSrc} ${c.cat} ${c.agent}`);
  check('overtime: sub line has mode and agent', /Competitive/.test(c.line) && /Jett/.test(c.line), c.line);
  check('overtime: stats strip', /31 \/ 21 \/ 8/.test(c.stats) && /29%/.test(c.stats) && /171/.test(c.stats), c.stats);
  const during = await page.evaluate(() => JSON.stringify((history || []).map((m) => m.id)));
  await exitSim();
  c = await card();
  const after = await page.evaluate(() => JSON.stringify((history || []).map((m) => m.id)));
  check('exit: post card hidden and history restored', c.hidden && historyBefore === after && during !== after, `hidden=${c.hidden} restored=${historyBefore === after} changedDuring=${during !== after}`);

  // ---- 2. MVP / ace / clutch card ----
  await clickSim('ace');
  await page.waitForTimeout(3400);
  await hidePanels();
  c = await card();
  const flairWait = await page.evaluate(() => new Promise((res) => setTimeout(() => res([...document.querySelectorAll('#post .flair-pill')].map((n) => n.textContent).join(', ')), 1700)));
  c = await card();
  check('ace: Sunset 13–0 WIN', !c.hidden && c.title === 'Sunset' && /13[–-]0/.test(c.score) && /WIN/i.test(c.score), `${c.title} / ${c.score}`);
  check('ace: MVP + Ace + Clutch + Clean sweep pills', /MVP/.test(flairWait) && /Ace/.test(flairWait) && /Clutch/.test(flairWait) && /Clean sweep/.test(flairWait), flairWait);
  check('ace: stats 34 / 6 / 7 · 41% · 206 ADR', /34 \/ 6 \/ 7/.test(c.stats) && /41%/.test(c.stats) && /206/.test(c.stats), c.stats);
  check('ace: card height stays compact', c.h <= 135, `h=${c.h}`);
  // open Details: rounds strip appears
  await page.evaluate(() => document.getElementById('post-more').click());
  await page.waitForTimeout(300);
  const open = await page.evaluate(() => ({ open: document.getElementById('post').classList.contains('open'), rounds: document.getElementById('post-rounds').getBoundingClientRect().height }));
  check('details: opens round strip', open.open && open.rounds > 10, JSON.stringify(open));
  await page.evaluate(() => document.getElementById('post-more').click());
  await page.waitForTimeout(200);
  await exitSim();

  // ---- 3. Pause and single-step ----
  await clickSim('win');
  await page.waitForTimeout(350);
  await openDeck();
  await page.evaluate(() => document.getElementById('sim-pause').click());
  await page.waitForTimeout(250);
  const p1 = await page.evaluate(() => ({ st: document.getElementById('sim-status').textContent, pressed: document.getElementById('sim-pause').getAttribute('aria-pressed'), label: document.getElementById('sim-pause').innerText }));
  await page.waitForTimeout(1800);
  const p2 = await page.evaluate(() => document.getElementById('sim-status').textContent);
  check('pause: holds the frame', p1.pressed === 'true' && p1.st === p2 && /paused/i.test(p1.st), p2);
  await page.evaluate(() => document.getElementById('sim-step').click());
  await page.waitForTimeout(250);
  const p3 = await page.evaluate(() => document.getElementById('sim-status').textContent);
  check('step: moves exactly one frame', p3 !== p2 && /step 2 of 3/.test(p3), p3);
  await page.evaluate(() => document.getElementById('sim-pause').click());
  await page.waitForTimeout(3600);
  const p4 = await page.evaluate(() => document.getElementById('sim-status').textContent);
  check('resume: runs to the end', /finished/.test(p4), p4);
  await exitSim();

  // ---- 4. Watch alerts and wallet ----
  const walletBefore = await page.evaluate(() => localStorage.getItem('valvet-wallet'));
  await clickSim('watch');
  await page.waitForTimeout(900);
  await page.evaluate(() => document.getElementById('tab-alerts').click());
  await page.waitForTimeout(200);
  const w1 = await page.evaluate(() => ({
    listShown: !document.getElementById('watch-tab-list').hidden,
    actShown: !document.getElementById('watch-tab-activity').hidden,
    unfriends: document.getElementById('unfriends').innerText.slice(0, 160),
    renames: document.getElementById('renames').innerText.slice(0, 160),
    watch: document.getElementById('watch-list').innerText.slice(0, 120),
    inList: !!document.querySelector('#watch-tab-list #unfriends') && !!document.querySelector('#watch-tab-list #renames'),
  }));
  check('watch: first tab shows unfriend + rename cards', w1.listShown && !w1.actShown && w1.inList && /Vex/.test(w1.unfriends) && /Rook/.test(w1.unfriends) && /Solstice/.test(w1.renames), w1.unfriends.replace(/\n/g, ' / '));
  check('watch: simulated watch list', /Mika#mika/.test(w1.watch) && /Nova#nova/.test(w1.watch), w1.watch.replace(/\n/g, ' / '));
  await page.waitForTimeout(3600);
  await hidePanels();
  const w2 = await page.evaluate(() => ({
    listShown: !document.getElementById('watch-tab-list').hidden,
    actShown: !document.getElementById('watch-tab-activity').hidden,
    wallet: document.getElementById('wallet-now').innerText.replace(/\n/g, ' '),
    log: document.getElementById('wallet-log').innerText.replace(/\n/g, ' ').slice(0, 200),
    unfriendsInAct: !!document.querySelector('#watch-tab-activity #unfriends'),
  }));
  check('watch: Activity tab shows the wallet log', w2.actShown && !w2.listShown && /2125 VP/.test(w2.wallet) && /4200 KC/.test(w2.wallet) && /VP/.test(w2.log) && !w2.unfriendsInAct, `${w2.wallet} :: ${w2.log.slice(0, 110)}`);
  await exitSim();
  await page.waitForTimeout(500);
  const w3 = await page.evaluate(() => ({
    wallet: localStorage.getItem('valvet-wallet'),
    unfriends: document.getElementById('unfriends').innerText.slice(0, 80),
    watch: document.getElementById('watch-list').innerText.slice(0, 60),
  }));
  check('watch exit: wallet log and social lists restored', w3.wallet === walletBefore && !/Vex/.test(w3.unfriends) && !/Mika#mika/.test(w3.watch), JSON.stringify(w3).slice(0, 200));

  // ---- 5. Riot Client closed ----
  await clickSim('closed');
  await page.waitForTimeout(1200);
  await hidePanels();
  const cl = await page.evaluate(() => ({
    waitHidden: document.getElementById('wait').hidden,
    riot: document.getElementById('wait').classList.contains('riot'),
    ask: !document.getElementById('riot-ask').hidden,
    scene: document.querySelector('.wait-scene').hidden,
    sub: document.getElementById('wait-sub').textContent.slice(0, 80),
  }));
  check('closed: sign-in prompt shows, no live cat scene', !cl.waitHidden && cl.riot && cl.ask && cl.scene && /simulated/.test(cl.sub), JSON.stringify(cl));
  await exitSim();
  await page.waitForTimeout(3200);
  const cl2 = await page.evaluate(() => ({ wait: document.getElementById('wait').className, text: document.getElementById('wait').innerText.slice(0, 120).replace(/\n/g, ' / ') }));
  check('closed exit: live page restored', !/riot/.test(cl2.wait), cl2.text);

  // ---- 6. Post card screenshot for the new layout after exit ----
  const simDone = await page.evaluate(() => ({ state: window.devSimActive ? window.devSimActive() : 'n/a', exitHidden: document.getElementById('sim-exit').hidden, pauseHidden: document.getElementById('sim-pause').hidden, stepHidden: document.getElementById('sim-step').hidden }));
  check('exit: deck controls cleared', simDone.state === false && simDone.exitHidden && simDone.pauseHidden && simDone.stepHidden, JSON.stringify(simDone));
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

  console.log(results.join('\n'));
  const failed = results.filter((r) => r.startsWith('FAIL')).length;
  console.log(failed ? `\n${failed} FAILED` : `\nALL PASS (${results.length})`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
