// Find-tab probe: the public Valvet Find board inside the app. With mocked
// ntfy servers and banned.json, the Valvet Find tab must list only Valorant
// cards (never League cards, banned Riot IDs, tombstones or expired cards),
// post a new Valorant card to every board server, respect the cooldowns, and
// remove a card with a tombstone. LOLVET's Find tab must list and post League
// cards only. Refresh must pick up a newly arrived card.
const { launch, BASE, check, summary, clean } = require('./harness.cjs');
const mock = require('./fixture.cjs');

(async () => {
  const now = Date.now();
  const sec = Math.floor(now / 1000);
  const UID = {
    val: 'valcard000000000001',
    league: 'leecard000000000001',
    mine: 'myfindcard000000001',
    banned: 'bannedcard0000000001',
    gone: 'goner0000000000001',
    expired: 'expiredcard00000001',
  };
  const cards = {
    val: { v: 1, uid: UID.val, game: 'valorant', size: 2, mode: 'Competitive', region: 'NA', age: 22, gender: 'Woman', postedAt: now - 60e3, hours: 6, exp: now + 5 * 3600e3, riot: 'Vera#NA1', note: 'Chill ranked climb' },
    league: { v: 1, uid: UID.league, game: 'league', size: 5, mode: 'Ranked Solo/Duo', region: 'EUW', age: 25, gender: 'Man', postedAt: now - 90e3, hours: 3, exp: now + 2.5 * 3600e3, riot: 'Lee#EUW', note: 'Clash weekend', discord: 'lee_main' },
    mine: { v: 1, uid: UID.mine, game: 'league', size: 2, mode: 'ARAM', region: 'NA', age: 30, gender: 'Prefer not to say', postedAt: now - 120e3, hours: 12, exp: now + 11 * 3600e3, riot: 'QueueKing#NA1' },
    banned: { v: 1, uid: UID.banned, game: 'valorant', size: 3, mode: 'Unrated', region: 'NA', age: 19, gender: 'Man', postedAt: now - 30e3, hours: 6, exp: now + 5 * 3600e3, riot: 'Banned#NA1' },
    gone: { v: 1, uid: UID.gone, game: 'valorant', size: 2, mode: 'Swiftplay', region: 'NA', age: 20, gender: 'Woman', postedAt: now - 40e3, hours: 6, exp: now + 5 * 3600e3, riot: 'Ghost#NA1' },
    expired: { v: 1, uid: UID.expired, game: 'league', size: 2, mode: 'Arena', region: 'NA', age: 23, gender: 'Other', postedAt: now - 3 * 3600e3, hours: 1, exp: now - 60e3, riot: 'OldCard#NA1' },
  };
  // The mock board as ntfy would relay it: one JSON line per message. The
  // same lines are returned by every board server, so dedupe is exercised too.
  let seq = 0;
  const messages = [];
  const push = (obj, at, id) => {
    const t = Math.floor(at / 1000);
    messages.push({ id: id || 'm' + (++seq), time: t, event: 'message', message: JSON.stringify(obj) });
  };
  const recent = now - 120e3;
  push(cards.val, recent - 1000);
  push(cards.league, recent - 2000);
  push(cards.mine, recent - 3000);
  push(cards.banned, recent - 4000);
  push(cards.gone, recent - 5000);
  push(cards.expired, now - 3 * 3600e3);
  push({ t: 'del', uid: UID.gone, at: now - 10e3 }, recent - 6000);
  // An old duplicate of the Valorant card with a different message id: the
  // reader must merge copies by uid and keep the earliest time.
  push(cards.val, recent - 1500, 'm-val-copy2');

  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
  await page.addInitScript((uid) => {
    window.clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    if (!sessionStorage.getItem('find-probe-seen')) {
      sessionStorage.setItem('find-probe-seen', '1');
      localStorage.setItem('valvet-tour', 'done');
      localStorage.setItem('valvet-notes', '999');
      localStorage.setItem('valvet-devmode', 'on');
      localStorage.removeItem('valvet-game'); localStorage.removeItem('valvet-lol-tab');
      localStorage.setItem('valvet-find-mine-uids', JSON.stringify([uid]));
      for (const k of ['valvet-find-mine', 'valvet-find-deleted', 'valvet-find-del-pending', 'valvet-find-last-post', 'valvet-find-last-by-name', 'valvet-find-banned-riots', 'valvet-find-duration', 'valvet-find-me']) localStorage.removeItem(k);
    }
  }, UID.mine);

  const posts = [];
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  const lines = () => messages.map((m) => JSON.stringify(m)).join('\n') + '\n';

  await page.route('**/api/**', (r) => {
    const u = r.request().url();
    if (/\/api\/art\?/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#ff5fa2"/></svg>' });
    if (/\/api\/state/.test(u)) return json(r, mock.mkState('Menu'));
    if (/\/api\/history/.test(u)) return json(r, { matches: mock.historyRows });
    if (/\/api\/rr/.test(u)) return json(r, mock.rr);
    return json(r, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [], url: '', version: '' });
  });
  await page.route('**/valvet-find-lfg-7k3m9q2x**', async (r) => {
    const req = r.request();
    const u = req.url();
    if (req.method() === 'POST') {
      let body = {};
      try { body = JSON.parse(req.postData() || '{}'); } catch {}
      posts.push({ url: u, headers: req.headers(), body });
      if (body && body.t === 'del') {
        const idx = messages.findIndex((m) => { try { return JSON.parse(m.message).uid === body.uid; } catch { return false; } });
        if (idx >= 0) messages.splice(idx, 1);
        push({ t: 'del', uid: body.uid, at: Date.now() }, Date.now());
      } else if (body && body.v === 1) {
        push(body, Date.now());
      }
      return json(r, { id: 'srv' + (++seq), time: Math.floor(Date.now() / 1000) });
    }
    if (/\/json\?/.test(u)) return r.fulfill({ status: 200, contentType: 'application/x-ndjson', body: lines() });
    return r.continue();
  });
  await page.route('**/find/banned.json', (r) => json(r, [{ riotId: 'Banned#NA1', reason: 'spam', at: '2026-12-20' }]));

  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });

  /* ── Valvet Find tab ── */
  await page.evaluate(() => document.getElementById('tab-find').click());
  await page.waitForSelector('#pane-find .fnd-card');
  await page.waitForTimeout(300);
  const val = await page.evaluate(() => {
    const pane = document.getElementById('pane-find');
    const cards = [...pane.querySelectorAll('.fnd-card')];
    const site = pane.querySelector('a.fnd-link');
    return {
      shown: !pane.hidden, hero: clean(pane.querySelector('.page-hero').textContent),
      status: clean((pane.querySelector('[data-ref="status"]') || {}).textContent || ''),
      cards: cards.map((c) => ({ uid: c.dataset.uid, text: clean(c.textContent), mine: c.classList.contains('mine'), chips: [...c.querySelectorAll('.fnd-tag')].map((t) => clean(t.textContent)) })),
      site: { href: site ? site.getAttribute('href') : '', target: site ? site.getAttribute('target') : '', rel: site ? site.getAttribute('rel') : '' },
      detailsClosed: !pane.querySelector('details.fnd-post').open,
      summary: clean((pane.querySelector('details.fnd-post > summary') || {}).textContent || ''),
      emptyHidden: pane.querySelector('[data-ref="empty"]').hidden,
      overflow: pane.scrollWidth > pane.clientWidth + 2,
    };
  });
  const valText = val.cards.map((c) => c.text).join(' | ');
  check('Valvet Find: tab opens with the Valorant board hero and a closed post form', val.shown && /Together/.test(val.hero) && /for Valorant/.test(val.hero) && val.detailsClosed && val.summary === 'Post a card' && !val.overflow, JSON.stringify({ shown: val.shown, hero: val.hero.slice(0, 80), closed: val.detailsClosed, sum: val.summary, ov: val.overflow }));
  const valChips = val.cards[0] ? val.cards[0].chips.join('|') : '';
  check('Valvet Find: lists only live Valorant cards, with the merged copy shown once', val.cards.length === 1 && val.cards[0].uid === UID.val && /Vera#NA1/.test(valText) && valChips === 'Competitive|Duo|NA|Woman · 22' && /Chill ranked climb/.test(valText) && /Posted \d+m ago · \d+(\.\d+)?h left/.test(valText) && /1 card on the Valorant board/.test(val.status), JSON.stringify({ n: val.cards.length, chips: valChips, text: valText.slice(0, 200), status: val.status }));
  check('Valvet Find: hides League cards, banned Riot IDs, tombstoned and expired cards', !/Lee#EUW|QueueKing|Banned#NA1|Ghost#NA1|OldCard/.test(valText), valText.slice(0, 160));
  check('Valvet Find: board site link opens the public Finder in a new tab', val.site.href === 'https://qdxnnyq.github.io/valvet/find/' && val.site.target === '_blank' && /noopener/.test(val.site.rel), JSON.stringify(val.site));

  // Post a Valorant card.
  await page.evaluate(() => { document.querySelector('#find-app details.fnd-post > summary').click(); });
  await page.fill('#find-app [data-ref="riot"]', 'NewPlayer#NA1');
  await page.fill('#find-app [data-ref="age"]', '21');
  await page.fill('#find-app [data-ref="note"]', 'Looking for a duo');
  await page.waitForTimeout(100);
  const beforePosts = posts.length;
  await page.click('#find-app [data-ref="postBtn"]');
  await page.waitForFunction(() => /Posted\./.test((document.querySelector('#find-app [data-ref="msg"]') || {}).textContent || ''));
  await page.waitForTimeout(250);
  const valPost = posts.slice(beforePosts);
  const vp = valPost[0] ? valPost[0].body : {};
  const vpAll = valPost.length === 4 && ['adminforge.de', 'mzte.de', 'hostux.net', 'envs.net'].every((h) => valPost.some((p) => p.url === 'https://ntfy.' + h + '/valvet-find-lfg-7k3m9q2x' && /text\/plain/.test(p.headers['content-type'] || '')));
  check('Valvet Find: Post sends one Valorant card to all four board servers', valPost.length === 4 && vpAll && vp.v === 1 && vp.game === 'valorant' && vp.riot === 'NewPlayer#NA1' && vp.mode === 'Competitive' && vp.size === 2 && vp.region === 'NA' && vp.age === 21 && vp.gender === 'Woman' && vp.note === 'Looking for a duo' && vp.hours === 6 && /^[a-z0-9]{12,32}$/.test(vp.uid || '') && Number.isFinite(vp.postedAt) && vp.exp === vp.postedAt + 6 * 3600 * 1000 && vp.party === undefined && vp.discord === undefined, JSON.stringify({ n: valPost.length, card: vp }));
  const afterPost = await page.evaluate((uid) => {
    const pane = document.getElementById('pane-find');
    const mine = [...pane.querySelectorAll('.fnd-card.mine')];
    return {
      cards: pane.querySelectorAll('.fnd-card').length,
      mine: mine.map((c) => ({ uid: c.dataset.uid, text: clean(c.textContent) })),
      msg: clean((pane.querySelector('[data-ref="msg"]') || {}).textContent || ''),
      storedUids: JSON.parse(localStorage.getItem('valvet-find-mine-uids') || '[]'),
      storedMe: JSON.parse(localStorage.getItem('valvet-find-me') || 'null'),
      storedMine: JSON.parse(localStorage.getItem('valvet-find-mine') || '[]'),
      noteCleared: pane.querySelector('[data-ref="note"]').value === '',
      status: clean((pane.querySelector('[data-ref="status"]') || {}).textContent || ''),
    };
  }, UID.mine);
  check('Valvet Find: the new card shows first as My card, with Remove card and the posted message', afterPost.cards === 2 && afterPost.mine.length === 1 && afterPost.mine[0].uid === vp.uid && /NewPlayer#NA1/.test(afterPost.mine[0].text) && /My card/.test(afterPost.mine[0].text) && /Remove card/.test(afterPost.mine[0].text) && /Posted\. It's live on the board for 6 hours\./.test(afterPost.msg) && /2 cards on the Valorant board/.test(afterPost.status) && afterPost.noteCleared, JSON.stringify({ n: afterPost.cards, mine: afterPost.mine.map((m) => m.uid), msg: afterPost.msg, status: afterPost.status }));
  check('Valvet Find: posting remembers ownership and the poster details', afterPost.storedUids.includes(vp.uid) && afterPost.storedUids.includes(UID.mine) && afterPost.storedMe && afterPost.storedMe.riot === 'NewPlayer#NA1' && afterPost.storedMe.age === 21 && afterPost.storedMe.game === 'valorant' && afterPost.storedMine.length >= 1, JSON.stringify({ uids: afterPost.storedUids.length, me: afterPost.storedMe }));

  // Same Riot ID cannot post again right away (30 minute per-name cooldown).
  const p1 = posts.length;
  await page.fill('#find-app [data-ref="riot"]', 'NewPlayer#NA1');
  await page.fill('#find-app [data-ref="age"]', '21');
  await page.click('#find-app [data-ref="postBtn"]');
  await page.waitForTimeout(250);
  const cool = await page.evaluate(() => ({ msg: clean((document.querySelector('#find-app [data-ref="msg"]') || {}).textContent || ''), invalid: document.querySelector('#find-app [data-ref="riot"]').getAttribute('aria-invalid') }));
  check('Valvet Find: the same Riot ID is blocked for 30 minutes and nothing is posted', /already posted \(NewPlayer#NA1\)/.test(cool.msg) && /30 minutes/.test(cool.msg) && cool.invalid === 'true' && posts.length === p1, JSON.stringify({ msg: cool.msg, posted: posts.length - p1 }));

  // Invalid Riot ID is rejected before any network call.
  const p2 = posts.length;
  await page.fill('#find-app [data-ref="riot"]', 'NoTagHere');
  await page.click('#find-app [data-ref="postBtn"]');
  await page.waitForTimeout(200);
  const bad = await page.evaluate(() => ({ msg: clean((document.querySelector('#find-app [data-ref="msg"]') || {}).textContent || ''), invalid: document.querySelector('#find-app [data-ref="riot"]').getAttribute('aria-invalid') }));
  check('Valvet Find: a Riot ID without # and tag is rejected', /missing a # and tag/.test(bad.msg) && bad.invalid === 'true' && posts.length === p2, JSON.stringify({ msg: bad.msg, posted: posts.length - p2 }));

  /* ── LOLVET Find tab ── */
  await page.evaluate(() => document.getElementById('game-switch').click());
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.LOLVET.show('find'));
  await page.waitForSelector('#pane-find .fnd-card', { timeout: 8000 });
  await page.waitForTimeout(300);
  const lol = await page.evaluate(() => {
    const pane = document.getElementById('pane-find');
    const cards = [...pane.querySelectorAll('.fnd-card')];
    const form = pane.querySelector('form.fnd-form');
    return {
      isLol: window.valvetIsLol(), shown: !pane.hidden, hero: clean(pane.querySelector('.page-hero').textContent),
      title: clean((pane.querySelector('.fnd-title') || {}).textContent || ''),
      status: clean((pane.querySelector('[data-ref="status"]') || {}).textContent || ''),
      cards: cards.map((c) => ({ uid: c.dataset.uid, text: clean(c.textContent), mine: c.classList.contains('mine'), chips: [...c.querySelectorAll('.fnd-tag')].map((t) => clean(t.textContent)) })),
      modes: [...pane.querySelectorAll('[data-ref="mode"] option')].map((o) => o.textContent),
      message: clean((pane.querySelector('[data-ref="msg"]') || {}).textContent || ''),
      overflow: pane.scrollWidth > pane.clientWidth + 2,
    };
  });
  const lolText = lol.cards.map((c) => c.text).join(' | ');
  check('LOLVET Find: the shared pane shows the League hero and League modes', lol.isLol && lol.shown && /for League/.test(lol.hero) && lol.hero.indexOf('Valorant') < 0 && lol.title === 'LOLVET Find' && lol.modes[0] === 'Ranked Solo/Duo' && lol.modes.includes('Ranked Flex') && lol.modes.includes('Arena') && !lol.modes.includes('Competitive') && !lol.overflow, JSON.stringify({ hero: lol.hero.slice(0, 90), title: lol.title, modes: lol.modes.join(',') }));
  const lolLee = lol.cards.find((c) => c.uid === UID.league);
  const lolMine = lol.cards.find((c) => c.uid === UID.mine);
  check('LOLVET Find: lists only live League cards — other modes, banned and expired cards stay hidden', lol.cards.length === 2 && !!lolLee && !lolLee.mine && lolLee.chips.join('|') === 'Ranked Solo/Duo|5-Stack|EUW|Man · 25' && /Lee#EUW/.test(lolText) && /Clash weekend/.test(lolText) && /Discord/.test(lolText) && /lee_main/.test(lolText) && /Copy Riot ID/.test(lolText) && /Copy Discord/.test(lolText) && !!lolMine && lolMine.mine && /My card/.test(lolMine.text) && /Remove card/.test(lolMine.text) && !/Vera#NA1|NewPlayer|OldCard|Banned#NA1/.test(lolText) && /2 cards on the League board/.test(lol.status), JSON.stringify({ n: lol.cards.length, lee: lolLee ? lolLee.chips : null, mine: !!lolMine, text: lolText.slice(0, 260), status: lol.status }));

  // Remove the League card that belongs to this device (QueueKing#NA1) by uid.
  const pDel = posts.length;
  await page.evaluate((uid) => { const b = document.querySelector('#find-app .fnd-card[data-uid="' + uid + '"] .fnd-del'); if (b) b.click(); }, UID.mine);
  await page.waitForTimeout(400);
  const del = posts.slice(pDel);
  const delBody = del[0] ? del[0].body : {};
  check('LOLVET Find: Remove card sends a delete tombstone for the card uid to all four servers', del.length === 4 && delBody.t === 'del' && delBody.uid === UID.mine && !('riot' in delBody) && ['adminforge.de', 'mzte.de', 'hostux.net', 'envs.net'].every((h) => del.some((p) => p.url === 'https://ntfy.' + h + '/valvet-find-lfg-7k3m9q2x')), JSON.stringify({ n: del.length, body: delBody }));

  /* ── refresh + persistence of the removal + League post ── */
  const lol2 = await page.evaluate(() => {
    const pane = document.getElementById('pane-find');
    return {
      uids: [...pane.querySelectorAll('.fnd-card')].map((c) => c.dataset.uid),
      notice: clean((pane.querySelector('[data-ref="notice"]') || {}).textContent || ''),
      deleted: JSON.parse(localStorage.getItem('valvet-find-deleted') || '[]'),
      pending: JSON.parse(localStorage.getItem('valvet-find-del-pending') || '[]'),
      uidsMine: JSON.parse(localStorage.getItem('valvet-find-mine-uids') || '[]'),
    };
  });
  check('LOLVET Find: the removed card disappears at once, the tombstone is remembered and nothing stays pending', !lol2.uids.includes(UID.mine) && lol2.uids.includes(UID.league) && /Card removed/.test(lol2.notice) && lol2.deleted.includes(UID.mine) && !lol2.pending.includes(UID.mine) && !lol2.uidsMine.includes(UID.mine), JSON.stringify({ uids: lol2.uids, notice: lol2.notice.slice(0, 50), pending: lol2.pending }));

  // Clear the short browser cooldown so the League post can be tested now.
  await page.evaluate(() => { localStorage.removeItem('valvet-find-last-post'); localStorage.removeItem('valvet-find-last-by-name'); });
  await page.evaluate(() => { document.querySelector('#find-app details.fnd-post > summary').click(); });
  await page.evaluate(() => {
    const r = document.querySelector('#find-app');
    const set = (k, v) => { const n = r.querySelector('[data-ref="' + k + '"]'); n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); };
    set('riot', 'LeagueNew#EUW'); set('mode', 'Ranked Flex'); set('region', 'EUW'); set('size', '5'); set('age', '27'); set('gender', 'Other');
    set('note', 'Clash weekend'); set('party', 'abcd12'); set('discord', '@new_main');
    r.querySelector('input[name="find-dur"][value="3"]').click();
  });
  const p3 = posts.length;
  await page.click('#find-app [data-ref="postBtn"]');
  await page.waitForFunction(() => /Posted\./.test((document.querySelector('#find-app [data-ref="msg"]') || {}).textContent || ''));
  await page.waitForTimeout(250);
  const lp3 = posts.slice(p3);
  const lp = lp3[0] ? lp3[0].body : {};
  await page.evaluate((uid) => { window.__newUid = uid; }, lp.uid || '');
  check('LOLVET Find: Post sends a League card with every optional field, the picked lifetime and an upper-case party code', lp3.length === 4 && lp.v === 1 && lp.game === 'league' && lp.riot === 'LeagueNew#EUW' && lp.mode === 'Ranked Flex' && lp.region === 'EUW' && lp.size === 5 && lp.age === 27 && lp.gender === 'Other' && lp.note === 'Clash weekend' && lp.party === 'ABCD12' && lp.discord === 'new_main' && lp.hours === 3 && lp.exp === lp.postedAt + 3 * 3600 * 1000 && /^[a-z0-9]{12,32}$/.test(lp.uid || ''), JSON.stringify(lp));
  const lol3 = await page.evaluate(() => {
    const pane = document.getElementById('pane-find');
    return {
      mine: [...pane.querySelectorAll('.fnd-card.mine')].map((c) => ({ uid: c.dataset.uid, text: clean(c.textContent) })),
      count: pane.querySelectorAll('.fnd-card').length,
      duration: localStorage.getItem('valvet-find-duration'),
    };
  });
  const mineNew = lol3.mine.find((m) => m.uid === lp.uid);
  check('LOLVET Find: the posted card shows with Copy Riot ID, Copy code, Copy Discord and Remove card, and the 3 hour pick is remembered', !!mineNew && lol3.count === 2 && /LeagueNew#EUW/.test(mineNew.text) && /My card/.test(mineNew.text) && /Party code/.test(mineNew.text) && /ABCD12/.test(mineNew.text) && /new_main/.test(mineNew.text) && /Copy Riot ID/.test(mineNew.text) && /Copy code/.test(mineNew.text) && /Copy Discord/.test(mineNew.text) && /Remove card/.test(mineNew.text) && lol3.duration === '3', JSON.stringify({ count: lol3.count, mine: mineNew ? mineNew.text.slice(0, 200) : '', dur: lol3.duration }));

  // A card that arrives on the board shows up after Refresh.
  const late = { v: 1, uid: 'latecomer0000000001', game: 'league', size: 3, mode: 'Arena', region: 'KR', age: 24, gender: 'Non-binary', postedAt: Date.now(), hours: 1, exp: Date.now() + 3600e3, riot: 'Late#KR1', party: 'Party99' };
  push(late, Date.now());
  const p4 = posts.length;
  await page.click('#find-app [data-ref="refresh"]');
  await page.waitForSelector('#find-app .fnd-card[data-uid="latecomer0000000001"]');
  await page.waitForTimeout(300);
  const ref = await page.evaluate(() => {
    const pane = document.getElementById('pane-find');
    return {
      uids: [...pane.querySelectorAll('.fnd-card')].map((c) => c.dataset.uid),
      lateText: clean((pane.querySelector('.fnd-card[data-uid="latecomer0000000001"]') || {}).textContent || ''),
      text: clean(pane.textContent),
      status: clean((pane.querySelector('[data-ref="status"]') || {}).textContent || ''),
      mine: JSON.parse(localStorage.getItem('valvet-find-mine-uids') || '[]'),
    };
  });
  const refOk = {
    late: ref.uids.includes('latecomer0000000001'), lee: ref.uids.includes(UID.league), posted: ref.uids.includes(lp.uid), count: ref.uids.length === 3,
    riot: /Late#KR1/.test(ref.text), arena: /Arena/.test(ref.text), trio: /Trio/.test(ref.text), kr: /KR/.test(ref.text),
    who: /Non-binary · 24/.test(ref.text), party: /PARTY99/.test(ref.text), status: /3 cards on the League board/.test(ref.status), noPost: posts.length === p4,
  };
  check('LOLVET Find: Refresh fetches the board again and shows the new card', Object.values(refOk).every(Boolean), JSON.stringify(Object.assign({ uids: ref.uids, status: ref.status, uid: lp.uid, late: ref.lateText }, refOk)));

  // The stored removal holds after a full reload: QueueKing#NA1 stays gone.
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2000);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  await page.evaluate(() => window.LOLVET.show('find'));
  await page.waitForSelector('#pane-find .fnd-card', { timeout: 8000 });
  await page.waitForTimeout(300);
  const afterReload = await page.evaluate(({ uid, newUid }) => {
    const pane = document.getElementById('pane-find');
    const mineUids = JSON.parse(localStorage.getItem('valvet-find-mine-uids') || '[]');
    return { text: clean(pane.textContent), uids: [...pane.querySelectorAll('.fnd-card')].map((c) => c.dataset.uid), stillMine: mineUids.includes(uid), newMine: !!newUid && mineUids.includes(newUid), reloadedMine: pane.querySelectorAll('.fnd-card.mine').length };
  }, { uid: UID.mine, newUid: lp.uid || '' });
  check('LOLVET Find: after a reload the removed card is still gone, and ownership of the new card is kept', afterReload.uids.includes(lp.uid) && afterReload.uids.includes(UID.league) && afterReload.uids.includes('latecomer0000000001') && !afterReload.uids.includes(UID.mine) && !/QueueKing/.test(afterReload.text) && !afterReload.stillMine && afterReload.newMine, JSON.stringify({ uids: afterReload.uids, stillMine: afterReload.stillMine, newMine: afterReload.newMine }));

  // Back to Valvet: the Find tab switches back to Valorant cards and modes.
  await page.evaluate(() => document.getElementById('game-switch').click());
  await page.waitForTimeout(1000);
  await page.evaluate(() => document.getElementById('tab-find').click());
  await page.waitForSelector('#pane-find .fnd-card', { timeout: 8000 });
  await page.waitForTimeout(300);
  const back = await page.evaluate(() => {
    const pane = document.getElementById('pane-find');
    return {
      isLol: window.valvetIsLol(), hero: clean(pane.querySelector('.page-hero').textContent),
      cards: [...pane.querySelectorAll('.fnd-card')].map((c) => c.dataset.uid),
      text: clean(pane.querySelector('.fnd-list').textContent),
      modes: [...pane.querySelectorAll('[data-ref="mode"] option')].map((o) => o.textContent),
      msg: clean((pane.querySelector('[data-ref="msg"]') || {}).textContent || ''),
      detailsClosed: !pane.querySelector('details.fnd-post').open,
      mine: pane.querySelectorAll('.fnd-card.mine').length,
    };
  });
  check('Valvet Find: switching back shows only Valorant cards and modes again', !back.isLol && /for Valorant/.test(back.hero) && back.cards.includes(UID.val) && back.cards.length === 2 && /Vera#NA1/.test(back.text) && /NewPlayer#NA1/.test(back.text) && /Competitive/.test(back.text) && !/Lee#EUW|LeagueNew|Late#KR1/.test(back.text) && back.modes[0] === 'Competitive' && !back.modes.includes('Ranked Solo/Duo') && back.mine === 1 && back.msg === '' && back.detailsClosed, JSON.stringify({ cards: back.cards, hero: back.hero.slice(0, 70), mine: back.mine, msg: back.msg, closed: back.detailsClosed }));

  // Layout: the Find pane must not overflow sideways, and cards stay in the
  // grid at desktop width (two+ columns when there is room).
  const layout = await page.evaluate(() => {
    const pane = document.getElementById('pane-find');
    const cards = [...pane.querySelectorAll('.fnd-card')];
    const tops = new Set(cards.map((c) => Math.round(c.getBoundingClientRect().top)));
    const bar = pane.querySelector('.fnd-bar').getBoundingClientRect();
    const details = pane.querySelector('details.fnd-post');
    details.open = true;
    const fields = [...details.querySelectorAll('.fnd-field')].map((f) => { const r = f.getBoundingClientRect(); return { w: r.width, right: r.right }; });
    const overflowOpen = pane.scrollWidth > pane.clientWidth + 2;
    details.open = false;
    return { cardCols: cards.length, cardRows: tops.size, overflow: pane.scrollWidth > pane.clientWidth + 2, barW: Math.round(bar.width), fields: fields.length, fieldMin: Math.round(Math.min(...fields.map((f) => f.w))), maxRight: Math.round(Math.max(...fields.map((f) => f.right))), paneRight: Math.round(pane.getBoundingClientRect().right), overflowOpen };
  });
  check('Valvet Find: layout holds at desktop width with the post form open and closed', !layout.overflow && !layout.overflowOpen && layout.fields === 9 && layout.fieldMin >= 120 && layout.maxRight <= layout.paneRight + 1 && layout.cardRows === 1 && layout.cardCols === 2, JSON.stringify(layout));

  check('Find: no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
  await browser.close();
  summary();
})().catch((e) => { console.error('probe crashed:', e); process.exit(2); });
