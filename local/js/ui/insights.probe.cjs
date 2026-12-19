// Coach insights probe: the pattern card under the weekly digest must explain
// losses from real evidence only (opening duels, K/D in losses, streaks,
// after-loss games, map/agent records, session length) and list what works
// (best agent, map, duo, streaks, close losses). Small samples must stay gated.
const { launch, BASE, check, summary, clean } = require('./harness.cjs');
const mock = require('./fixture.cjs');

const now = Date.now();
// Anchor both days at local noon so "first three games of a day" never flips
// when the suite runs late at night.
const noon = (daysAgo) => { const d = new Date(now - daysAgo * 86400000); d.setHours(12, 0, 0, 0); return d.getTime(); };
const day1 = noon(3);
const day2 = noon(2);

function mk(i, o) {
  const won = !!o.won;
  const total = won ? 22 : 20;
  const rounds = [];
  for (let n = 1; n <= total; n++) {
    let rw = n % 2 === 0 ? won : !won;
    if (o.roundWon && o.roundWon[n] !== undefined) rw = o.roundWon[n];
    rounds.push({ n, side: n <= 12 ? 'Attackers' : 'Defenders', won: rw, you: rw });
  }
  const players = [
    { name: 'You', tag: 'val', puuid: 'you-puuid', agent: o.agent, team: 'Attackers', you: true, kills: String(o.kills), deaths: String(o.deaths), assists: '3' },
  ];
  if (o.mate !== false) players.push({ name: 'Mina', tag: 'one', puuid: 'mate-1', agent: 'Killjoy', team: 'Attackers', kills: '12', deaths: '12' });
  players.push({ name: 'Rin', tag: 'two', puuid: 'mate-2', agent: 'Omen', team: 'Attackers', kills: '10', deaths: '13' });
  for (let k = 0; k < 5; k++) players.push({ name: 'Foe' + k, tag: 'e' + k, puuid: 'foe-' + k, agent: ['Reyna', 'Cypher', 'Raze', 'Sage', 'Neon'][k], team: 'Defenders', enemy: true, kills: '10', deaths: '12' });
  const edges = (o.edges || []).map((e) => e);
  return {
    id: 'ins-' + i, started: o.ts, when: new Date(o.ts).toISOString(), map: o.map, mode: 'Competitive', agent: o.agent,
    score1: won ? 13 : o.s1, score2: won ? o.s2 || 9 : 13, team1: 'Attackers', team2: 'Defenders', won, players, rounds, edges,
  };
}
const wonRounds = (first, death) => { const m = {}; for (let n = 1; n <= first; n++) m[n] = true; if (death) m[death] = false; return m; };
const fbEdges = (n) => { const list = []; for (let r = 1; r <= n; r++) list.push({ round: r, kid: 'you-puuid', killer: 'You', vid: 'foe-' + (r - 1), victim: 'Foe' + (r - 1), first: true }); return list; };
const fdEdges = (rounds) => rounds.map((r) => ({ round: r, kid: 'foe-1', killer: 'Foe1', vid: 'you-puuid', victim: 'You', first: true }));
const jettWin = (i, ts, s2) => mk(i, { ts, map: 'Ascent', agent: 'Jett', won: true, s2, kills: 20, deaths: 10, roundWon: wonRounds(4, 5), edges: fbEdges(4).concat(fdEdges([5])) });
const sovaLoss = (i, ts, s1, extra) => mk(i, Object.assign({ ts, map: 'Bind', agent: 'Sova', won: false, s1, kills: 8, deaths: 15, roundWon: { 1: false, 2: false, 3: false }, edges: fdEdges([1, 2, 3]) }, extra || {}));

// A: 11 games. Six Jett wins on Ascent, five Sova losses on Bind where every
// opening duel is lost, kills < deaths, two losses in a row at the end, four
// losses by three rounds or fewer, and 1 win in the four games after a loss.
const A = [
  jettWin(1, day1 + 1 * 1800000, 9), jettWin(2, day1 + 2 * 1800000, 8), jettWin(3, day1 + 3 * 1800000, 7),
  sovaLoss(4, day1 + 4 * 1800000, 9), sovaLoss(5, day1 + 5 * 1800000, 10), sovaLoss(6, day1 + 6 * 1800000, 11),
  jettWin(7, day2 + 1 * 1800000, 10), jettWin(8, day2 + 2 * 1800000, 8), jettWin(9, day2 + 3 * 1800000, 9),
  sovaLoss(10, day2 + 4 * 1800000, 12), sovaLoss(11, day2 + 5 * 1800000, 10),
];

// C: no opening-duel edges and no low-K/D losses, so the map, agent and
// session-length lines fit under the four-reason cap. Three games on day one
// are won with Jett and Mina, the next four are lost on Sova without her, and
// the three opening games of day two are won again: six wins on the first three
// games of a day, none after.
const C = [
  mk(21, { ts: day1 + 1 * 1800000, map: 'Ascent', agent: 'Jett', won: true, kills: 18, deaths: 12 }),
  mk(22, { ts: day1 + 2 * 1800000, map: 'Ascent', agent: 'Jett', won: true, kills: 19, deaths: 11 }),
  mk(23, { ts: day1 + 3 * 1800000, map: 'Ascent', agent: 'Jett', won: true, kills: 21, deaths: 10 }),
  sovaLoss(24, day1 + 4 * 1800000, 5, { kills: 15, deaths: 12, mate: false, edges: [] }),
  sovaLoss(25, day1 + 5 * 1800000, 6, { kills: 14, deaths: 13, mate: false, edges: [] }),
  sovaLoss(26, day1 + 6 * 1800000, 7, { kills: 13, deaths: 12, mate: false, edges: [] }),
  sovaLoss(27, day1 + 7 * 1800000, 8, { kills: 12, deaths: 12, mate: false, edges: [] }),
  mk(28, { ts: day2 + 1 * 1800000, map: 'Ascent', agent: 'Jett', won: true, kills: 20, deaths: 9 }),
  mk(29, { ts: day2 + 2 * 1800000, map: 'Ascent', agent: 'Jett', won: true, kills: 17, deaths: 10 }),
  mk(30, { ts: day2 + 3 * 1800000, map: 'Ascent', agent: 'Jett', won: true, kills: 22, deaths: 8 }),
];

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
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
  let served = A;
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (/\/api\/art\?/.test(url)) return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#ff5fa2"/></svg>' });
    if (/\/api\/state/.test(url)) return json(mock.mkState('Menu'));
    if (/\/api\/history/.test(url)) return json({ matches: served });
    if (/\/api\/rr/.test(url)) return json({ week: 0, points: [] });
    return json({ ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [], url: '', version: '' });
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2600);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });

  // ---- DOM: the card sits under the weekly digest on the Coach tab ----
  await page.evaluate(() => document.getElementById('tab-coach').click());
  await page.waitForTimeout(900);
  const dom = await page.evaluate(() => {
    const card = document.getElementById('coach-insights');
    const digest = document.getElementById('coach-digest');
    if (!card) return { missing: true };
    const rows = [...card.querySelectorAll('.insight-row')].map((li) => ({ tone: li.classList.contains('bad') ? 'bad' : 'good', pill: cleanText((li.querySelector('.insight-pill') || {}).textContent), text: cleanText((li.querySelector('p') || {}).textContent) }));
    function cleanText(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
    return {
      missing: false,
      afterDigest: !!digest && digest.nextElementSibling === card,
      heading: cleanText((card.querySelector('h2') || {}).textContent),
      eyebrow: cleanText((card.querySelector('.eyebrow') || {}).textContent),
      sections: [...card.querySelectorAll('h3')].map((h) => cleanText(h.textContent)),
      rows,
      foot: cleanText((card.querySelector('.insight-foot') || {}).textContent),
      visible: card.getBoundingClientRect().height > 0,
    };
  });
  check('coach: insights card is rendered and visible', !dom.missing && dom.visible, JSON.stringify({ missing: dom.missing, visible: dom.visible }));
  check('coach: card sits right after the weekly digest', dom.afterDigest === true);
  check('coach: heading and both sections', dom.heading === 'Why you lose, and what works' && dom.sections.join('|') === 'Plays against you|Plays for you', JSON.stringify({ h: dom.heading, s: dom.sections }));
  const bad = (dom.rows || []).filter((r) => r.tone === 'bad');
  const good = (dom.rows || []).filter((r) => r.tone === 'good');
  check('coach: four loss patterns capped at four', bad.length === 4, bad.map((r) => r.text).join(' / '));
  check('coach: opening duels line with 0% vs 100%', bad[0] && bad[0].text === 'Your team wins 0% of rounds when you die first, 100% when you get the first kill' && bad[0].pill === '0%', JSON.stringify(bad[0]));
  check('coach: fewer kills than deaths in 5 of 5 losses', bad[1] && bad[1].text === 'You had fewer kills than deaths in 5 of your 5 losses' && bad[1].pill === '5/5', JSON.stringify(bad[1]));
  check('coach: two-game losing streak', bad[2] && bad[2].text === 'You are on a 2-game losing streak' && bad[2].pill === '×2', JSON.stringify(bad[2]));
  check('coach: after-loss line 25% over 4 games', bad[3] && bad[3].text === 'You win 25% right after a loss (4 games)' && bad[3].pill === '25%', JSON.stringify(bad[3]));
  check('coach: three strengths (agent, map, close losses)', good.length === 3
    && good[0].text === 'Jett is your best agent at 100% (6–0)' && good[0].pill === '100%'
    && good[1].text === 'Ascent is your best map at 100% (6–0)' && good[1].pill === '100%'
    && good[2].text === '4 of your 5 losses were by three rounds or fewer' && good[2].pill === '4/5', good.map((r) => r.text).join(' / '));
  check('coach: footer admits the sample size', dom.foot === 'From 11 saved games on this PC. Small samples can lie.', dom.foot);

  // ---- Model: session length, hardest map, below-average agent, duo ----
  const modelC = await page.evaluate((rows) => {
    const saved = history;
    history = rows;
    try {
      const m = ideasInsightModel();
      return { games: m.games, wins: m.wins, ready: m.ready, reasons: m.lossReasons, strengths: m.strengths };
    } finally { history = saved; }
  }, C);
  check('model C: 10 games, 6 wins, ready', modelC.games === 10 && modelC.wins === 6 && modelC.ready === true, JSON.stringify({ g: modelC.games, w: modelC.wins, r: modelC.ready }));
  const cReasons = modelC.reasons.map((r) => r.text);
  const cStrength = modelC.strengths.map((r) => r.text);
  check('model C: hardest map Bind (0–4, 0%)', cReasons.includes('Bind is your hardest map at 0% (0–4)'), cReasons.join(' / '));
  check('model C: Sova below average (0–4, 0%)', cReasons.includes('Sova is below your average at 0% (0–4)'), cReasons.join(' / '));
  check('model C: session-length line 100% → 0%', cReasons.includes('You win 100% in your first three games of a day, 0% after that'), cReasons.join(' / '));
  check('model C: after-loss line still included (capped list keeps order)', cReasons[0] === 'You win 25% right after a loss (4 games)' && modelC.reasons[0].pill === '25%', cReasons.join(' / '));
  check('model C: strengths include duo line with Mina', cStrength.includes('You win 100% with Mina (6–0)'), cStrength.join(' / '));
  check('model C: no first-death or low-K/D lines without evidence', !cReasons.some((t) => /die first|fewer kills|win streak/.test(t)), cReasons.join(' / '));
  const sessionRow = modelC.reasons.find((r) => /first three games/.test(r.text));
  check('model C: session pill shows both rates', sessionRow && sessionRow.pill === '100% → 0%', sessionRow && sessionRow.pill);

  // ---- Model: gating with a small sample, and the no-pattern case ----
  const small = await page.evaluate((rows) => {
    const saved = history;
    history = rows;
    try {
      const m = ideasInsightModel();
      return { games: m.games, ready: m.ready, reasons: m.lossReasons.length, strengths: m.strengths.length };
    } finally { history = saved; }
  }, A.slice(0, 3));
  check('small sample: not ready, no lines', small.games === 3 && small.ready === false && small.reasons === 0 && small.strengths === 0, JSON.stringify(small));
  const flat = await page.evaluate(() => {
    const saved = history;
    const base = saved[0];
    const rows = [];
    for (let i = 0; i < 6; i++) {
      rows.push(Object.assign({}, base, {
        id: 'flat-' + i, map: ['Ascent', 'Bind', 'Haven', 'Lotus', 'Ascent', 'Bind'][i], agent: ['Jett', 'Reyna', 'Sova', 'Omen', 'Killjoy', 'Cypher'][i],
        won: i % 2 === 0, started: Date.now() - (6 - i) * 86400000, edges: [], rounds: [],
        players: base.players.map((p) => (p.you ? p : Object.assign({}, p, { puuid: 'other-' + i + '-' + p.puuid }))),
      }));
    }
    history = rows;
    try {
      const m = ideasInsightModel();
      return { ready: m.ready, reasons: m.lossReasons.length, strengths: m.strengths.length };
    } finally { history = saved; }
  });
  check('flat sample: ready but no patterns claimed', flat.ready === true && flat.reasons === 0 && flat.strengths === 0, JSON.stringify(flat));

  // ---- DOM: gated card with a small sample, repainted on the Coach tab ----
  served = A.slice(0, 2);
  await page.evaluate((rows) => {
    history = rows;
    const root = document.getElementById('coach');
    root.dataset.sig = '';
    paintCoach();
  }, A.slice(0, 2));
  await page.waitForTimeout(300);
  const gated = await page.evaluate(() => {
    const card = document.getElementById('coach-insights');
    return card ? card.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  check('gated card: explains how many games are needed', /Insights unlock after 5 saved games with a clear result\. You have 2 so far\./.test(gated) && !/Plays against you/.test(gated), gated.slice(0, 160));

  // ---- DOM: no saved matches at all means no card ----
  const none = await page.evaluate(() => {
    const saved = history;
    history = [];
    try {
      const card = ideasCoachInsights();
      return card === null;
    } finally { history = saved; }
  });
  check('no saved games: no insights card', none === true);

  check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 240));
  await browser.close();
  summary();
})();
