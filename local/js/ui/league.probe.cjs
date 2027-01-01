// League probe: the Valorant/League switch flips Valvet into LOLVET — logo,
// palette, League tabs fed by /api/league/state — and back again.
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
    // Start every run on Valvet, but leave the saved game mode alone across the reload check.
    if (!sessionStorage.getItem('lol-probe-seen')) { sessionStorage.setItem('lol-probe-seen', '1'); localStorage.removeItem('valvet-game'); localStorage.removeItem('valvet-lol-tab'); }
  });
  const json = (r, b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  const lol = {
    ok: true, leagueOpen: true, stale: false, phase: 'ChampSelect', phaseLabel: 'Champion select', queueId: 2400, queue: 'ARAM: Mayhem', gameMode: 'KIWI', map: 'Howling Abyss', modeLabel: 'Mayhem',
    you: { name: 'Mira', tag: 'cat', level: 212, icon: 29, background: '/api/league/asset?p=%2Flol-game-data%2Fassets%2Fv1%2Fchampions%2F103%2F103001.jpg' },
    champSelect: { localCell: 1, timer: 21, myPick: 'Ahri', locked: false,
      myTeam: [{ champion: 'Ahri', name: 'Mira', position: 'Mid', local: true, picking: true }, { champion: '', name: 'Kai', picking: true }, { champion: 'Ornn', name: 'Rin' }],
      enemies: [], bench: ['Ashe', 'Ornn'] },
    history: [
      { id: 9001, at: Date.now() - 3600000, duration: 1320, queue: 'ARAM: Mayhem', champion: 'Ahri', kills: 7, deaths: 4, assists: 15, win: true, players: [{ champion: 'Ahri', name: 'Mira', local: true, team: 100, kills: 7, deaths: 4, assists: 15 }, { champion: 'Ashe', name: 'Kai', team: 100, kills: 3, deaths: 6, assists: 9 }] },
      { id: 9002, at: Date.now() - 7200000, duration: 1100, queue: 'ARAM', champion: 'Ashe', kills: 2, deaths: 8, assists: 10, win: false, players: [] },
    ],
    stats: { games: 2, wins: 1, winRate: 50, kda: 2.1, form: 'WL', streak: 'L', streakN: 1,
      champions: [{ championId: 103, champion: 'Ahri', games: 1, wins: 1, winRate: 100, kda: 5.5, roles: ['MAGE'] }, { championId: 22, champion: 'Ashe', games: 1, wins: 0, winRate: 0, kda: 1.5, roles: ['MARKSMAN'] }],
      modes: [{ mode: 'ARAM: Mayhem', games: 1, wins: 1, winRate: 100 }, { mode: 'ARAM', games: 1, wins: 0, winRate: 0 }] },
    insights: [{ title: 'Best pick: Ahri', detail: '100% wins in 1 game', tone: 'good' }],
    suggest: [{ championId: 79, champion: 'Ornn', reason: 'Your team has no tank yet', winRate: 0, games: 0 }],
  };
  const ago = (ms) => Date.now() - ms;
  Object.assign(lol, {
    friendsOnline: 2,
    presenceAt: new Date().toISOString(), presenceFresh: true,
    party: [{ puuid: 'p-self', name: 'Mira', tag: 'cat', state: 'Online', you: true, product: 'riot', level: 212, partySize: 2, maxParty: 5 }],
    friends: [
      { puuid: 'p-40', name: 'Kai', tag: 'mid', state: 'In game', mode: 'ARAM: Mayhem · Ornn', rank: 'Gold II · 42 LP', level: 180, product: 'league', partySize: 2, maxParty: 5, card: 'https://media.valorant-api.com/playercards/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/wideart.png' },
      { puuid: 'p-41', name: 'Rin', tag: 'sup', state: 'In lobby', mode: 'ARAM', level: 305, product: 'league', card: '/api/league/asset?p=%2Flol-game-data%2Fassets%2Fv1%2Fprofile-icons%2F29.jpg' },
      { puuid: 'p-42', name: 'OldPal', tag: 'x', state: 'Offline', product: 'riot' },
      { puuid: 'p-43', name: 'Val', tag: 'v', state: 'Online', product: 'valorant' },
    ],
    ranked: { entries: [{ queue: 'RANKED_SOLO_5x5', label: 'Solo/Duo', tier: 'PLATINUM', division: 'II', lp: 64, wins: 41, losses: 33, winRate: 55, hotStreak: true }], topQueue: 'RANKED_SOLO_5x5', topTier: 'PLATINUM', topDivision: 'II', topLp: 64, peakTier: 'DIAMOND', peakDivision: 'IV' },
    lpLog: [{ at: ago(3600000), queue: 'RANKED_SOLO_5x5', label: 'Solo/Duo', tier: 'PLATINUM', division: 'II', lp: 43, delta: 19, text: '+19 LP' }, { at: ago(600000), queue: 'RANKED_SOLO_5x5', label: 'Solo/Duo', tier: 'PLATINUM', division: 'II', lp: 64, delta: 21, text: '+21 LP' }],
    masteries: [{ championId: 103, champion: 'Ahri', level: 9, points: 184300, grade: 'S+' }],
    rivals: [{ key: 'puuid:r1', name: 'Nemesis', tag: 'euw', games: 3, wins: 1, losses: 2, champion: 'Yasuo', lastAt: ago(3600000) }],
    highlights: [{ id: 'multi:9001', matchId: 9001, at: ago(3600000), kind: 'multi', title: 'Triple kill on Ahri', detail: 'Won · 22 min', champion: 'Ahri', championId: 103, win: true, score: 45 }],
    records: [{ label: 'Most kills in a game', value: '7', detail: '7/4/15', champion: 'Ahri', championId: 103 }],
    watch: [
      { key: 'puuid:k1', name: 'Kai', tag: 'mid', source: 'friend', online: true, inGame: true, queue: 'ARAM: Mayhem', game: 'In game', rank: 'Gold II', lp: 42, delta: 21, peakLp: 80, changes: [{ at: ago(300000), kind: 'lp', text: 'Gained 21 LP (now 42)', delta: 21 }, { at: ago(900000), kind: 'name', text: 'Name changed from OldKai#mid to Kai#mid' }] },
      { key: 'name:oldpal#x', name: 'OldPal', tag: 'x', source: 'unfriended', changes: [{ at: ago(7200000), kind: 'unfriended', text: 'OldPal is no longer on your friends list' }] },
    ],
    queues: [
      { id: 2400, name: 'ARAM: Mayhem', description: 'Chaos on the Howling Abyss.', availability: 'Available', aramLike: true, map: 'Howling Abyss', teamSize: 5, type: 'KIWI' },
      { id: 450, name: 'ARAM', description: 'One lane, no retreat.', availability: 'Available', aramLike: true, map: 'Howling Abyss', teamSize: 5 },
      { id: 420, name: 'Ranked Solo/Duo', description: 'Climb the ladder.', availability: 'Available', ranked: true, map: "Summoner's Rift", teamSize: 5 },
    ],
  });
  Object.assign(lol.history[0].players[0], { championId: 103, level: 11, damage: 27800, gold: 12400, cs: 42, vision: 19, party: 2, mvp: true, rank: 'Platinum II' });
  Object.assign(lol.history[0].players[1], { championId: 22, level: 10, damage: 18400, gold: 10600, cs: 31, vision: 22, party: 2, rank: 'Gold II' });
  lol.history[0].players.push({ champion: 'Yasuo', championId: 157, name: 'Nemesis', tag: 'euw', team: 200, level: 12, damage: 21100, gold: 12900, cs: 38, vision: 14, svp: true, rank: 'Platinum IV', kills: 5, deaths: 6, assists: 4 }, { champion: 'Lux', championId: 99, name: 'FoeTwo', team: 200, level: 9, damage: 9800, gold: 8200, cs: 21, vision: 9, kills: 2, deaths: 5, assists: 7 });
  lol.history[0].kda = 5.5;
  lol.history[0].queueId = 2400; lol.history[0].damage = 27800; lol.history[0].cs = 42; lol.history[0].vision = 19; lol.history[0].tripleKills = 1; lol.history[0].spree = 5; lol.history[0].firstBlood = true;
  const feeds = {
    patches: [{ title: 'League of Legends Patch 26.24 Notes', blurb: 'Balance changes and fixes.', date: 'Dec 9, 2026', category: 'Game Updates', url: 'https://www.leagueoflegends.com/en-us/news/game-updates/patch-26-24-notes/', kind: 'patch' }],
    news: [{ title: 'Dev: Ranked Rush', blurb: 'A look at the new ranked cadence.', date: 'Dec 7, 2026', category: 'Dev', url: 'https://www.leagueoflegends.com/en-us/news/dev/ranked-rush/', kind: 'news' }],
    esports: [{ title: 'Red Bull League of Its Own: Tune In Now!', blurb: 'Tune in.', date: 'Dec 5, 2026', category: 'Esports', url: 'https://www.leagueoflegends.com/en-us/news/esports/red-bull/', kind: 'esports' }],
    at: new Date().toISOString(),
  };
  const store = {
    ok: true, rp: 1350, blueEssence: 48210, orangeEssence: 900, mythicEssence: 10, chests: 3, keys: 1, skinPerms: 4, champPerms: 12, eventTokens: 250, championBlue: 3200,
    sales: [{ id: 103000, name: 'Goth Annie', champion: 'Annie', kind: 'CHAMPION_SKIN', price: 675, discount: 50, tile: '' }],
    loot: [{ name: 'Hextech Chest', type: 'CHEST', count: 3 }, { name: 'Mystery Skin', type: 'SKIN_RENTAL', count: 1 }],
  };
  const collection = {
    ok: true, ownedChamps: 41, totalChamps: 171, ownedSkins: 1, totalSkins: 1500,
    champions: [
      { id: 103, name: 'Ahri', title: 'the Nine-Tailed Fox', roles: ['MAGE'], owned: true, mastery: 9, points: 184300, skinsOwned: 1 },
      { id: 22, name: 'Ashe', title: 'the Frost Archer', roles: ['MARKSMAN'], owned: false, freeToPlay: true },
      { id: 79, name: 'Ornn', title: 'The Fire below the Mountain', roles: ['TANK'], owned: false },
    ],
    skins: [{ id: 103002, championId: 103, champion: 'Ahri', name: 'Dynasty Ahri', tile: '' }],
    runePages: [{ id: 1, name: 'Ahri Mid', primary: 'Domination', secondary: 'Inspiration', current: true, runes: ['Electrocute'] }],
  };
  const clash = { ok: true, enabled: true, banned: false, tier: 2, tickets: 1, primary: 'Mid', secondary: 'Bot', tournamentIds: ['t1'], summary: 'Checked into a Clash tournament' };
  const champs = { ok: true, version: '16.24.1', source: 'ddragon', champions: [
    { id: 103, key: 'Ahri', name: 'Ahri', title: 'the Nine-Tailed Fox', blurb: 'A vastaya who can reshape raw magical energy.', roles: ['MAGE', 'ASSASSIN'], difficulty: 5, image: '/api/league/champimg?p=Ahri.png', mastery: 9, owned: true },
    { id: 22, key: 'Ashe', name: 'Ashe', title: 'the Frost Archer', blurb: 'Ice-born archer.', roles: ['MARKSMAN', 'SUPPORT'], difficulty: 4, image: '/api/league/champimg?p=Ashe.png', freeToPlay: true },
    { id: 79, key: 'Ornn', name: 'Ornn', title: 'The Fire below the Mountain', blurb: 'Forged in fire.', roles: ['TANK'], difficulty: 9, image: '/api/league/champimg?p=Ornn.png' },
  ] };
  const build = { championId: 103, champion: 'Ahri', games: 1, wins: 1, winRate: 100, coreCost: 2750, core: [{ id: 6655, name: "Luden's Companion", count: 1, total: 2750, desc: 'Ability power and mana: your abilities deal more damage.' }], starters: [], boots: [{ id: 3020, name: 'Boots of Speed', count: 1, total: 1100 }], trinkets: [], note: '' };
  // Valvet-shaped payloads for the pages LOLVET shares with Valvet: News,
  // Patches, Esports, Champions (Agents), Collection (Loadout) and Watch.
  const newsNotes = [{ id: feeds.news[0].url, path: feeds.news[0].url, url: feeds.news[0].url, kind: 'News', title: 'Dev: Ranked Rush', date: 'Dec 7, 2026', blurb: 'A look at the new ranked cadence.' }];
  const patchNotes = [{ id: feeds.patches[0].url, path: feeds.patches[0].url, url: feeds.patches[0].url, kind: 'Patch', title: 'League of Legends Patch 26.24 Notes', date: 'Dec 9, 2026', blurb: 'Balance changes and fixes.' }];
  const esportsEvents = [{ name: 'Red Bull League of Its Own: Tune In Now!', status: 'Upcoming', dates: 'Dec 5, 2026', url: feeds.esports[0].url }];
  const agentCards = champs.champions.map((c) => ({
    id: String(c.id), name: c.name, icon: c.image, role: c.roles[0], desc: c.blurb,
    abilities: [
      { slot: 'Passive', name: 'Vastayan Grace', desc: 'Gains movement speed when hitting a champion twice.' },
      { slot: 'Q', name: 'Orb of Deception', desc: 'Throws and pulls back an orb of deception.' },
    ],
  }));
  const loadout = { ok: true, title: 'Mira#cat', level: 212, card: '', sprays: [], expressions: [], guns: [
    { id: 'champ-103', name: 'Ahri', icon: '/api/league/champimg?p=Ahri.png', skin: '1 of 1 skins owned', buddy: 'Mastery 9 · 184,300 points' },
    { id: 'champ-22', name: 'Ashe', icon: '/api/league/champimg?p=Ashe.png', skin: 'Free to play this week' },
  ] };
  const lolSkins = { ok: true, champion: 'Ahri', skins: [
    { id: '103000', name: 'Ahri', base: true, icon: '/api/league/champimg?p=Ahri.png' },
    { id: '103001', name: 'Dynasty Ahri', rarity: 'Epic', icon: '/api/league/champimg?p=Ahri.png' },
    { id: '103002', name: 'Star Guardian Ahri', rarity: 'Legendary', owned: true, icon: '/api/league/champimg?p=Ahri.png' },
  ] };
  const lolFlairBook = { ok: true, stale: false, slots: [], sprays: [], expressions: [],
    skins: [{ id: '103002', name: 'Star Guardian Ahri', champion: 'Ahri', championId: 103, rarity: 'Legendary', type: 'SKIN', icon: '/api/league/champimg?p=Ahri.png' }],
    emotes: [{ name: 'Heart Emote', rarity: 'Rare', type: 'EMOTE', icon: '/api/league/champimg?p=Ahri.png' },
      { name: 'Wave Emote', rarity: 'Rare', type: 'EMOTE', icon: '/api/league/champimg?p=Ahri.png' }],
    wards: [{ name: 'Arcade Ward', rarity: 'Epic', type: 'WARD_SKIN', icon: '/api/league/champimg?p=Ahri.png' }],
    };
  // Valvet's own social book (/api/social): LOLVET's Watch tab reads the very
  // same saved list, so these are Valvet-shaped rows.
  const socialBook = {
    watch: [{ puuid: 'p-40', name: 'Kai', tag: 'mid', when: new Date(Date.now() - 300000).toISOString() },
      { puuid: 'p-97', name: 'Rin', tag: 'sup', when: new Date(Date.now() - 720000).toISOString() }],
    unfriends: [{ puuid: 'p-98', name: 'OldPal', tag: 'x', when: new Date(Date.now() - 86400000).toISOString() }],
    renames: [{ puuid: 'p-98', from: 'OldKai', fromTag: 'mid', to: 'Kai', toTag: 'mid', when: new Date(Date.now() - 3600000).toISOString() }],
  };
  const socialCalls = [];
  // Real Blitz builds fixture: one build row per mode plus Mayhem augments.
  const blitzImp = (name) => ({ id: 6653, name, icon: '/api/league/champimg?p=Ahri.png' });
  const blitzBook = (champId, mode, pos) => {
    const c = champs.champions.find((x) => x.id === Number(champId)) || champs.champions[0];
    const label = mode === 'solo' ? 'Ranked Solo/Duo' : mode === 'aram' ? 'ARAM' : mode === 'urf' ? 'URF' : 'ARAM Mayhem';
    const row = {
      rank: mode === 'solo' ? 'Platinum+' : 'All ranks', position: mode === 'solo' ? (pos || 'ALL') : 'ALL', games: 32533, winRate: 0.531, pickRate: 0.723, patch: '16.24', tags: ['AP'],
      starters: [{ items: [blitzImp('Haunting Guise')], games: 8213, winRate: 0.536, pickRate: 0.25 }],
      core: [{ items: [blitzImp("Liandry's Torment"), blitzImp("Sorcerer's Shoes")], games: 3955, winRate: 0.52, pickRate: 0.12 }],
      next: [{ items: [blitzImp('Shadowflame')], games: 900, winRate: 0.55, pickRate: 0.08 }],
      situational: [{ id: 3116, name: "Rylai's Crystal Scepter", icon: '/api/league/champimg?p=Ahri.png', games: 700, winRate: 0.54, pickRate: 0.07 }],
      keystone: { id: 8128, name: 'Dark Harvest', icon: '/api/league/perkimg?p=x.png', tree: 'Domination' },
      primary: [{ id: 8126, name: 'Cheap Shot', icon: '/api/league/perkimg?p=x.png', tree: 'Domination' }],
      primaryTree: 'Domination',
      secondary: [{ id: 8226, name: 'Manaflow Band', icon: '/api/league/perkimg?p=x.png', tree: 'Sorcery' }],
      secondaryTree: 'Sorcery',
      shards: [{ id: 5008, name: 'Adaptive Force', icon: '/api/league/perkimg?p=x.png', tree: 'Stat shard' }],
      spells: [{ id: 4, name: 'Flash', icon: '/api/league/champimg?p=Ahri.png' }, { id: 32, name: 'Mark', icon: '/api/league/champimg?p=Ahri.png' }],
      skillOrder: [1, 2, 3, 1, 1, 4, 1, 3, 1, 3, 4, 3, 3, 2, 2, 4, 2, 2],
    };
    return {
      ok: true, champion: { id: c.id, name: c.name, image: c.image }, mode: mode || 'mayhem', queue: label, position: mode === 'solo' ? (pos || '') : '', rows: [row],
      blitzUrl: 'https://blitz.gg/lol/champions/' + c.name + (mode === 'solo' ? '/build' : mode === 'mayhem' ? '/aram-mayhem' : mode === 'aram' ? '/aram' : '/urf'),
      mayhem: mode === 'mayhem' || !mode ? { tier: 3, augments: [
        { id: 3086, name: 'BEES!!!', desc: 'Your next Ability hit launches a hive of Bees. %i:OnHit% Cleansed for display.', tier: 1, icon: '/api/league/augimg?f=bees.png' },
        { id: 3090, name: 'Primal Fury', desc: 'Gain a burst of power.', tier: 2, icon: '/api/league/augimg?f=fury.png' },
      ], weapons: [blitzImp("Liandry's Torment")], items: [blitzImp('Blackfire Torch')] } : null,
    };
  };
  const state = mock.mkState('Menu');
  const closed = { ok: false, error: 'League client is not open', history: [], stats: { games: 0, champions: [], modes: [] }, you: {}, party: [], friends: [], watch: [], queues: [], ranked: { entries: [] } };
  // Only the Riot Client is open: League is closed, presence still arrives.
  const riotOnly = {
    ok: false, riotClient: true, error: 'League client is not open',
    presenceAt: new Date().toISOString(), presenceFresh: true,
    history: lol.history, stats: lol.stats,
    you: { name: 'Mira', tag: 'cat', puuid: 'p-self', level: 212, state: 'Online' },
    friendsOnline: 2,
    party: [{ puuid: 'p-self', name: 'Mira', tag: 'cat', state: 'Online', you: true, product: 'riot', level: 212 }],
    friends: [
      { puuid: 'p-98', name: 'Kai', tag: 'mid', state: 'In game', mode: 'Ranked Solo · Ahri', level: 180, product: 'league' },
      { puuid: 'p-99', name: 'Rin', tag: 'sup', state: 'Online', product: 'league' },
      { puuid: 'p-100', name: 'OldPal', tag: 'x', state: 'Offline', product: 'riot' },
    ],
    watch: [], rivals: [], ranked: { entries: [] }, queues: [],
  };
  // League open, sitting in the client with no game: the Live tab should idle.
  const idle = {
    ok: true, phase: 'None', phaseLabel: 'None', presenceAt: new Date().toISOString(), presenceFresh: true, you: lol.you,
    party: lol.party,
    history: lol.history, stats: lol.stats, friends: lol.friends, friendsOnline: lol.friendsOnline,
    watch: [], rivals: [], ranked: { entries: [] }, queues: lol.queues,
  };
  let opens = [];
  let closedNow = false;
  let riotNow = false;
  let idleNow = false;
  await page.route('**/api/**', (r) => {
    const u = r.request().url();
    if (/\/api\/art\?/.test(u)) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"></svg>' });
    if (/\/api\/league\/state/.test(u)) return json(r, idleNow ? idle : (riotNow ? Object.assign({}, riotOnly, { presenceAt: new Date().toISOString() }) : (closedNow ? closed : lol)));
    if (/\/api\/league\/history/.test(u)) return json(r, { matches: [], stats: { games: 0, champions: [], modes: [] } });
    if (/\/api\/league\/feeds/.test(u)) return json(r, feeds);
    if (/\/api\/league\/store/.test(u)) return json(r, store);
    if (/\/api\/league\/collection/.test(u)) return json(r, collection);
    if (/\/api\/league\/clash/.test(u)) return json(r, clash);
    if (/\/api\/league\/champions/.test(u)) return json(r, champs);
    if (/\/api\/league\/blitz/.test(u)) {
      const q = (k) => { const m = new RegExp('[?&]' + k + '=([^&]*)').exec(u); return m ? decodeURIComponent(m[1]) : ''; };
      return json(r, blitzBook(q('champ'), q('mode') || 'mayhem', q('pos')));
    }
    if (/\/api\/league\/perkimg|\/api\/league\/augimg/.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') });
    if (/\/api\/league\/champimg/.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') });
    if (/\/api\/league\/build/.test(u)) {
      const fam = (u.match(/[?&]family=([^&]+)/) || [])[1] || 'all';
      if (fam !== 'all' && fam !== 'aram') return json(r, { championId: 103, champion: 'Ahri', games: 0, wins: 0, winRate: 0, core: [], starters: [], boots: [], note: 'No saved ' + fam + ' games on Ahri yet.' });
      return json(r, build);
    }
    if (/\/api\/league\/asset/.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') });
    if (/\/api\/open\?/.test(u)) { opens.push(decodeURIComponent(u.split('url=')[1] || '')); return r.fulfill({ status: 204, body: '' }); }
    if (/\/api\/league\/news/.test(u)) return json(r, { notes: newsNotes, error: '' });
    if (/\/api\/league\/patches/.test(u)) return json(r, { notes: patchNotes, error: '' });
    if (/\/api\/league\/patch\b/.test(u)) return json(r, { title: 'League of Legends Patch 26.24 Notes', body: '§Summary\n• Balance changes and fixes.' });
    if (/\/api\/league\/esports/.test(u)) return json(r, { events: esportsEvents, offers: [], catalog: [], error: '' });
    if (/\/api\/league\/agents/.test(u)) return json(r, { agents: agentCards });
    if (/\/api\/league\/loadout/.test(u)) {
      const w = decodeURIComponent((u.match(/[?&]weapon=([^&]+)/) || [])[1] || '');
      if (w === 'flair') return json(r, lolFlairBook);
      if (w === 'champ-103') return json(r, lolSkins);
      if (w === 'champ-22') return json(r, { ok: true, champion: 'Ashe', skins: [{ id: '22000', name: 'Ashe', base: true, icon: '/api/league/champimg?p=Ashe.png' }] });
      if (w === 'champ-79') return json(r, { ok: true, champion: 'Ornn', skins: [{ id: '79000', name: 'Ornn', base: true, icon: '/api/league/champimg?p=Ornn.png' }] });
      return json(r, loadout);
    }
    if (/\/api\/social(\?|$)/.test(u)) {
      const call = r.request().method();
      const m = /[?&]q=([^&]*)/.exec(u);
      const q = m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
      socialCalls.push(call + ' ' + (q || 'list'));
      if (call === 'DELETE') socialBook.watch = socialBook.watch.filter((w) => ((w.name + '#' + w.tag).toLowerCase() !== q.toLowerCase()));
      if (call === 'POST' && q) socialBook.watch.unshift({ name: q.split('#')[0], tag: q.split('#')[1] || '', when: new Date().toISOString() });
      return json(r, socialBook);
    }
    if (/\/api\/league\/social/.test(u)) return json(r, { watch: [], unfriends: [], renames: [] });
    if (/\/api\/state/.test(u)) return json(r, state);
    if (/\/api\/history/.test(u)) return json(r, { matches: mock.historyRows });
    if (/\/api\/rr/.test(u)) return json(r, mock.rr);
    return json(r, { ok: true, items: [], articles: [], entries: [], matches: [], agents: [], watch: [], notifications: [], events: [], bundles: [] });
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });

  const before = await page.evaluate(() => {
    const cs = getComputedStyle(document.getElementById('pane-settings'));
    const nb = getComputedStyle(document.getElementById('tab-live'));
    return { sw: !!document.getElementById('game-switch'), word: clean(document.querySelector('.logo .word').textContent), lolNavHidden: document.getElementById('lol-nav').hidden,
      navBtn: { fs: nb.fontSize, pl: nb.paddingLeft, fw: nb.fontWeight },
      pal: { accent: cs.getPropertyValue('--accent').trim(), panel: cs.getPropertyValue('--panel').trim(), ink: cs.getPropertyValue('--ink').trim(), bodyBg: getComputedStyle(document.body).backgroundColor } };
  });
  check('switch is in the sidebar, app starts on VALVET', before.sw && before.word === 'VALVET' && before.lolNavHidden);

  await page.evaluate(() => document.getElementById('game-switch').click());
  await page.waitForTimeout(900);
  const after = await page.evaluate(() => ({
    game: document.body.getAttribute('data-game'), word: clean(document.querySelector('.logo .word').textContent), img: document.querySelector('.logo img').getAttribute('src'),
    lolNavHidden: document.getElementById('lol-nav').hidden, valNavShown: getComputedStyle(document.querySelector('nav.nav')).display,
    pane: !document.getElementById('pane-live').hidden, live: clean(document.getElementById('status').textContent + ' ' + document.getElementById('board').textContent).slice(0, 500), match: document.getElementById('pane-live').classList.contains('match'),
    you: clean(document.getElementById('you-name').textContent), title: document.title,
  }));
  const lolNav = await page.evaluate(() => {
    const nav = document.getElementById('lol-nav'), cs = getComputedStyle(nav), b = getComputedStyle(document.getElementById('loltab-live'));
    return { fs: b.fontSize, pl: b.paddingLeft, fw: b.fontWeight, overflowY: cs.overflowY, rows: cs.gridAutoRows,
      fits: nav.scrollHeight <= nav.clientHeight + 1, cols: cs.gridTemplateColumns.trim().split(/\s+/).length };
  });
  check('nav: League sidebar has Valvet\'s nav type, padding, column layout and row heights, and fits without a scrollbar',
    lolNav.fs === before.navBtn.fs && lolNav.pl === before.navBtn.pl && lolNav.fw === before.navBtn.fw && lolNav.cols === 2 && lolNav.overflowY === 'hidden' && lolNav.fits,
    JSON.stringify({ val: before.navBtn, lol: lolNav }));
  check('click flips branding to Lolvet', after.game === 'lol' && after.word === 'Lolvet' && /mark-lol\.svg/.test(after.img) && after.title.startsWith('Lolvet'), JSON.stringify({ w: after.word, img: after.img, t: after.title }));
  check('League nav shown, Valvet nav hidden, League pane shown', after.lolNavHidden === false && after.valNavShown === 'none' && after.pane === true);
  const lolLiveBands = await page.evaluate(() => [...document.querySelectorAll('#pane-live .friend-band')].map((n) => n.id));
  check('live: LOLVET lists the League friends band above the Valorant band', lolLiveBands.join('|') === 'live-league-band|live-valorant-band', JSON.stringify(lolLiveBands));
  check('live shows Mayhem, champion select, pick helper', after.match && /Mayhem/.test(after.live) && /Champion select/.test(after.live) && /Your pick: Ahri/.test(after.live) && /Ornn/.test(after.live) && /no tank/.test(after.live), after.live.slice(0, 260));
  check('sidebar identity is the summoner', /Mira#cat/.test(after.you), after.you);
  const lvDom = await page.evaluate(() => {
    const root = document.getElementById('live-league');
    return root ? [...root.querySelectorAll('.pcard')].map((c) => ({ text: clean(c.textContent), pill: clean((c.querySelector('.pill') || {}).textContent || ''), cls: (c.querySelector('.pill') || {}).className || '' })) : [];
  });
  check('live: League friends band shows In game with queue and champion (not just Online)', lvDom.length === 2 && lvDom.some((r) => r.pill === 'In game' && /ingame/.test(r.cls) && /ARAM: Mayhem · Ornn/.test(r.text) && /Gold II · 42 LP/.test(r.text)) && lvDom.some((r) => r.pill === 'In lobby' && /ARAM/.test(r.text)), JSON.stringify(lvDom).slice(0, 320));
  const todayCells = await page.evaluate(() => [...document.querySelectorAll('#today .today-cell span')].map((n) => clean(n.textContent)));
  check('Live today bar has no HS cell in League mode', todayCells.length > 0 && !todayCells.includes('HS'), JSON.stringify(todayCells));

  // Settings follows the active game: in League mode it uses the League
  // palette, while Valvet mode keeps Valvet's own pink.
  await page.evaluate(() => document.getElementById('tab-settings').click());
  await page.waitForTimeout(500);
  const palLol = await page.evaluate(() => {
    const cs = getComputedStyle(document.getElementById('pane-settings'));
    return { accent: cs.getPropertyValue('--accent').trim(), panel: cs.getPropertyValue('--panel').trim(), ink: cs.getPropertyValue('--ink').trim(), bodyBg: getComputedStyle(document.body).backgroundColor };
  });
  const setCards = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#pane-settings .set-card')].filter((c) => !c.hidden);
    const sw = document.querySelector('#pane-settings .set-switch button.on');
    return { n: cards.length, swColor: sw ? getComputedStyle(sw).backgroundColor : '', panel: cards[0] ? getComputedStyle(cards[0]).backgroundColor : '' };
  });
  check('Settings uses the League palette in League mode', before.pal.accent === '#ff5fa2' && palLol.accent === '#6fa8ff' && palLol.bodyBg === 'rgb(10, 15, 26)' && setCards.n > 0, JSON.stringify({ before: before.pal, lol: palLol, sw: setCards.swColor, panel: setCards.panel }));
  if (setCards.swColor && /255, 95, 162/.test(setCards.swColor)) check('Settings switches use the League accent in League mode', false, setCards.swColor);
  const valNavPrefs = await page.evaluate(() => ({ order: localStorage.getItem('valvet-nav-order'), hidden: localStorage.getItem('valvet-hide-pages') }));
  await page.evaluate(() => document.getElementById('set-nav-edit').click());
  const lolNavEditor = await page.evaluate(() => ({ open: !document.getElementById('lol-nav-edit').hidden, valOpen: !document.getElementById('nav-edit').hidden, groups: document.querySelectorAll('#lol-nav-edit .nav-edit-group').length }));
  check('Lolvet Settings opens a League-only sidebar editor', lolNavEditor.open && !lolNavEditor.valOpen && lolNavEditor.groups === 5, JSON.stringify(lolNavEditor));
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('#lol-nav-edit .nav-edit-row')].find((r) => clean(r.querySelector('span').textContent) === 'Profile');
    row.querySelectorAll('button')[1].click();
  });
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('#lol-nav-edit .nav-edit-row')].find((r) => clean(r.querySelector('span').textContent) === 'Champions');
    row.querySelectorAll('button')[2].click();
  });
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('#lol-nav-edit .nav-edit-row')].find((r) => clean(r.querySelector('span').textContent) === 'Rivals');
    row.querySelectorAll('button')[0].click();
  });
  const lolNavPrefs = await page.evaluate((before) => {
    const order = JSON.parse(localStorage.getItem('lolvet-nav-order') || '{}');
    const hidden = JSON.parse(localStorage.getItem('lolvet-hide-pages') || '[]');
    return {
      championsBeforeBuild: !!(document.getElementById('loltab-champions').compareDocumentPosition(document.getElementById('loltab-builds')) & Node.DOCUMENT_POSITION_FOLLOWING),
      profilePinned: document.getElementById('loltab-profile').classList.contains('nav-pinned') && order.pins.includes('profile'),
      rivalsHidden: document.getElementById('loltab-rivals').hidden && hidden.includes('rivals'),
      valUnchanged: localStorage.getItem('valvet-nav-order') === before.order && localStorage.getItem('valvet-hide-pages') === before.hidden,
    };
  }, valNavPrefs);
  check('Lolvet sidebar pin, reorder, and hidden-page preferences stay separate from Valvet', lolNavPrefs.championsBeforeBuild && lolNavPrefs.profilePinned && lolNavPrefs.rivalsHidden && lolNavPrefs.valUnchanged, JSON.stringify(lolNavPrefs));
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('#lol-nav-edit .nav-edit-row')].find((r) => clean(r.querySelector('span').textContent) === 'Rivals');
    row.querySelectorAll('button')[0].click();
    document.getElementById('lol-nav-edit-reset').click();
  });
  await page.evaluate(() => document.querySelector('#lol-nav [data-lol-nav-group="results"]').click());
  const lolFolded = await page.evaluate(() => ({ expanded: document.querySelector('#lol-nav [data-lol-nav-group="results"]').getAttribute('aria-expanded'), hidden: [...document.querySelectorAll('#lol-nav [data-lol-nav-group="results"] ~ button')].some((button) => button.hidden) }));
  check('Lolvet sidebar groups fold and expand independently', lolFolded.expanded === 'false' && lolFolded.hidden);
  await page.evaluate(() => document.querySelector('#lol-nav [data-lol-nav-group="results"]').click());
  await page.evaluate(() => window.LOLVET.show('live'));
  await page.waitForTimeout(500);

  await page.evaluate(() => document.getElementById('loltab-history').click());
  await page.waitForTimeout(600);
  // History is Valvet's own #pane-history with its own match cards.
  const hist = await page.evaluate(() => {
    const pane = document.getElementById('pane-history');
    return { shown: !pane.hidden, cards: pane.querySelectorAll('#recent .game').length, text: clean(pane.querySelector('#recent').textContent).slice(0, 600), score: clean((pane.querySelector('#recent .game .score, #recent .game .line') || {}).textContent), wl: [...pane.querySelectorAll('#recent .game .wl')].map((n) => clean(n.textContent)) };
  });
  check('history lists saved games with Valvet\'s own History page', hist.shown && hist.cards === 2 && /MVP/.test(hist.text) && /Platinum II/.test(hist.text) && /Party of 2/.test(hist.text) && /Kai/.test(hist.text) && /Ahri/.test(hist.text) && hist.wl.join(',') === 'Win,Loss' && hist.score === '10Blue–7Red' && /5\.50 KDA/.test(hist.text) && /22:00/.test(hist.text) && /27\.8k dmg/.test(hist.text) && !/HS%|ADR|\bKD\b|ACS/.test(hist.text), hist.text.slice(0, 200) + ' | ' + hist.score);
  const bench = await page.evaluate(() => clean((document.getElementById('bench-card') || {}).textContent || ''));
  check('history benchmark tiles show KDA and win rate in League, never HS% or ACS, against the League rank', /KDA · this act/i.test(bench) && /Win rate · this act/i.test(bench) && !/HS%|ACS|K\/D|Iron players/i.test(bench) && /vs Platinum players/i.test(bench), bench.slice(0, 240));
  const cardBits = await page.evaluate(() => { const g = document.querySelector('#recent .game'); return { text: clean(g.textContent), party: clean((g.querySelector('.lol-party') || {}).textContent || ''), badges: [...g.querySelectorAll('.lol-card-badges > *')].map((n) => clean(n.textContent)) }; });
  check('history card shows party mates, MVP and rank without awarding random people', /Party of 2/.test(cardBits.party) && /Kai/.test(cardBits.party) && !/Nemesis/.test(cardBits.party) && cardBits.badges.includes('MVP') && !cardBits.badges.includes('SVP') && cardBits.badges.includes('Platinum II'), JSON.stringify(cardBits).slice(0, 260));
  await page.evaluate(() => document.querySelector('#recent .game .match').click());
  await page.waitForTimeout(450);
  const det = await page.evaluate(() => { const d = document.querySelector('#recent .game.expanded .game-details'); return { open: !!d, text: clean(d ? d.textContent : ''), rows: d ? d.querySelectorAll('.boardline:not(.head)').length : 0, faces: d ? d.querySelectorAll('.boardline:not(.head) img').length : 0 }; });
  check('history card expands to Valvet\'s scoreboard', det.open && det.rows === 4 && det.faces === 4 && /Nemesis/.test(det.text) && /Kai/.test(det.text) && /KDA/.test(det.text) && /Mira/.test(det.text) && /Kill participation/.test(det.text) && /Damage \/ min/.test(det.text) && /Gold \/ min/.test(det.text), det.text.slice(0, 520));
  const board = await page.evaluate(() => {
    const d = document.querySelector('#recent .game.expanded .game-details');
    const rows = [...d.querySelectorAll('.boardline:not(.head)')].map((r) => ({ who: clean(r.querySelector('.lol-who').textContent), nums: [...r.querySelectorAll('.lol-num')].map((n) => clean(n.textContent)), bars: r.querySelectorAll('.lol-dmgbar i').length, me: r.classList.contains('me'), team: r.closest('.lol-boardstat') ? [...r.closest('.lol-boardstat').querySelectorAll('.boardteam')].indexOf([...r.closest('.lol-boardstat').querySelectorAll('.boardteam')].find((t) => t.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING && r.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_PRECEDING)) : -1 }));
    return { heads: [...d.querySelectorAll('.boardline.head')].map((h) => [...h.querySelectorAll('span')].map((n) => clean(n.textContent))), rows, teams: [...d.querySelectorAll('.boardteam')].map((n) => clean(n.textContent)), me: d.querySelectorAll('.boardline.lol-line.me').length, mvps: d.querySelectorAll('.lol-who .badge.mvp').length, svps: d.querySelectorAll('.lol-who .badge.svp').length, ranks: [...d.querySelectorAll('.lol-rank')].map((n) => clean(n.textContent)), dmg: clean((d.querySelector('.lol-board-sum') || {}).textContent || '') };
  });
  check('expanded League board has every League column, ranks, party, damage bars and server MVP/SVP', board.heads.length === 2 && ['Champion · Player', 'KDA', 'Damage', 'Gold', 'CS', 'Vision'].every((h) => board.heads[0].includes(h)) && board.rows.length === 4 && board.rows.every((r) => r.nums.length === 5 && r.bars === 1) && board.me === 1 && board.mvps === 1 && board.svps === 1 && board.teams.length === 2 && board.teams[0].includes('Your team') && board.teams[1].includes('Enemy team') && board.ranks.includes('Platinum II') && board.ranks.includes('Gold II') && board.ranks.includes('Platinum IV') && board.rows.some((r) => /Mira/.test(r.who) && /Party of 2/.test(r.who) && /MVP/.test(r.who) && /Platinum II/.test(r.who)) && board.rows.some((r) => /Kai/.test(r.who) && /Party of 2/.test(r.who)) && board.rows.some((r) => /Nemesis/.test(r.who) && /SVP/.test(r.who)) && !/Party of/.test(board.rows.find((r) => /Nemesis/.test(r.who)).who) && /27\.8k/.test(board.dmg), JSON.stringify(board).slice(0, 400));

  await page.evaluate(() => document.getElementById('loltab-coach').click()); await page.waitForTimeout(400);
  const co = await page.evaluate(() => ({ shown: !document.getElementById('pane-coach').hidden, text: clean(document.getElementById('pane-coach').textContent), goals: document.querySelectorAll('#coach .goal, #coach .coach-goal, #coach li').length }));
  check('coach is Valvet\'s own Coach page with League games', co.shown && /Coach/.test(co.text) && /Your week at a glance/.test(co.text) && /Best game: 7 kills/.test(co.text) && /as Ahri/.test(co.text) && /Goals/.test(co.text) && /Win 5 games/.test(co.text) && /Journal/.test(co.text), co.text.slice(0, 260));

  // ---- the extra League tabs ----
  const SHARED = { live: 'pane-live', friends: 'pane-friends', seen: 'pane-seen', history: 'pane-history', session: 'pane-session', records: 'pane-records', highlights: 'pane-highlights', coach: 'pane-coach', rivals: 'pane-rivals', queues: 'pane-queues', builds: 'pane-lol-builds', news: 'pane-news', patches: 'pane-patches', esports: 'pane-esports', champions: 'pane-lol-champions', profile: 'pane-profile', collection: 'pane-loadout', watch: 'pane-alerts' };
  const tabText = async (name, wait) => { await page.evaluate((t) => document.getElementById('loltab-' + t).click(), name); await page.waitForTimeout(wait || 450); return page.evaluate(([t, sharedId]) => { const pane = document.getElementById(sharedId || ('pane-lol-' + t)); const body = sharedId ? pane : document.getElementById('lol-' + t); return { shown: !pane.hidden, text: clean(body.textContent), html: body.innerHTML }; }, [name, SHARED[name] || '']); };

  // Put Rin (In lobby) ahead of Kai (In game) in the payload: the League band
  // must still show in-game friends first, then the Valorant band below it.
  const lolFriendsOrder = lol.friends.slice();
  lol.friends.sort((a, b) => (a.name === 'Rin' ? -1 : b.name === 'Rin' ? 1 : 0));
  await page.evaluate(() => document.getElementById('loltab-friends').click());
  await page.waitForTimeout(450);
  const fr = await page.evaluate(() => ({
    shown: !document.getElementById('pane-friends').hidden,
    liveHidden: document.getElementById('pane-live').hidden,
    text: clean(document.getElementById('pane-friends').textContent),
    cards: document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard').length,
    pills: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard .pill')].map((n) => clean(n.textContent)),
    bands: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) h2')].map((n) => clean(n.textContent)),
    titles: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard b')].map((n) => n.title),
  }));
  check('friends: League band on top with in-game friends first, then Valorant friends online below', fr.shown && fr.liveHidden && /In game/.test(fr.text) && /ARAM: Mayhem · Ornn/.test(fr.text) && /Gold II · 42 LP/.test(fr.text) && fr.cards === 3 && fr.pills.includes('In game') && fr.pills.includes('In lobby') && fr.pills.includes('Online') && /^League · 2 · /.test(fr.bands[0]) && /^Valorant · 1 online$/.test(fr.bands[1]) && fr.titles.join('|') === 'Kai#mid|Rin#sup|Val#v' && /Online/.test(fr.text), JSON.stringify({ cards: fr.cards, pills: fr.pills, bands: fr.bands, titles: fr.titles }).slice(0, 300));
  const frArt = await page.evaluate(() => [...document.querySelectorAll('#league .pcard')].map((c) => {
    const img = c.querySelector('img.art');
    return { who: clean((c.querySelector('b') || {}).textContent || ''), src: img ? img.getAttribute('src') : '' };
  }));
  const rin = frArt.find((r) => r.who === 'Rin'), kai = frArt.find((r) => r.who === 'Kai');
  check('friends: League cards use real art (player card or summoner icon), not a blue League logo tile',
    !!kai && /^\/api\/art\?u=/.test(kai.src) && !!rin && /profile-icons/.test(rin.src) && !frArt.some((r) => /brand\/league/.test(r.src)), JSON.stringify(frArt).slice(0, 260));
  await page.evaluate(() => document.getElementById('friends-offline').click());
  await page.waitForTimeout(300);
  const frOff = await page.evaluate(() => ({ text: clean(document.getElementById('pane-friends').textContent), titles: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard b')].map((n) => n.title) }));
  check('friends: Offline switch narrows to offline people', frOff.titles.includes('OldPal#x') && !frOff.titles.includes('Kai#mid') && /Offline · 1/.test(frOff.text), JSON.stringify(frOff).slice(0, 200));
  await page.evaluate(() => document.getElementById('friends-online').click());
  await page.waitForTimeout(250);

  // Valvet's own /api/state poll still ticks (the tray's Settings command
  // rides on it) but in League mode it must never draw Valorant's friends
  // (Mate1, Mate2 in the /api/state fixture) over the League Friends page.
  await page.waitForTimeout(7000);
  const frPoll = await page.evaluate(() => ({ text: clean(document.getElementById('pane-friends').textContent), cards: document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard').length, titles: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard b')].map((n) => n.title) }));
  check('friends: Valvet /api/state poll cannot overwrite League friends with Valorant friends',
    frPoll.cards === 3 && frPoll.titles.includes('Kai#mid') && frPoll.titles.includes('Val#v') && /In game/.test(frPoll.text) && !/Mate1|Mate2/.test(frPoll.text), JSON.stringify(frPoll).slice(0, 220));
  lolFriendsOrder.forEach((row, i) => { lol.friends[i] = row; });

  // Seen tab: Valvet's own Seen page (orbs for Right now / AFK / Last seen)
  // fed by League presence and the last-seen book it stamps.
  await page.evaluate(() => document.getElementById('loltab-seen').click());
  await page.waitForTimeout(450);
  const sn = await page.evaluate(() => ({ shown: !document.getElementById('pane-seen').hidden, text: clean(document.getElementById('pane-seen').textContent), orbs: document.querySelectorAll('#pane-seen .seen-orb').length, heads: [...document.querySelectorAll('#pane-seen .seen-split h2')].map((n) => clean(n.textContent)), live: document.querySelectorAll('#pane-seen .seen-orb.live').length }));
  check('seen: Valvet Seen page with orbs for right now and a fresh presence note', sn.shown && /Seen/.test(sn.text) && /Right now/.test(sn.text) && /Kai/.test(sn.text) && /Client presence updated/.test(sn.text) && sn.orbs >= 2 && sn.heads.includes('Right now') && !/Mobile Mia/.test(sn.text), JSON.stringify({ orbs: sn.orbs, heads: sn.heads, live: sn.live }) + sn.text.slice(0, 200));

  // Rin goes offline: the next fresh presence read moves her to Last seen.
  await page.evaluate(() => window.LOLVET.show('friends')); await page.waitForTimeout(300);
  lol.friends[1].state = 'Offline';
  lol.presenceAt = new Date().toISOString();
  await page.evaluate(() => window.LOLVET.show('seen')); await page.waitForTimeout(600);
  const snOff = await page.evaluate(() => ({ text: clean(document.getElementById('pane-seen').textContent), heads: [...document.querySelectorAll('#pane-seen .seen-split h2')].map((n) => clean(n.textContent)), last: clean((document.querySelector('#pane-seen .seen-split section:last-child') || {}).textContent || '') }));
  check('seen: a friend who goes offline moves to Last seen', snOff.heads.includes('Last seen') && /Rin/.test(snOff.last) && /Was League/.test(snOff.last), JSON.stringify(snOff.heads) + ' | ' + snOff.last.slice(0, 120));
  lol.friends[1].state = 'In lobby';
  await page.evaluate(() => window.LOLVET.show('friends')); await page.waitForTimeout(300);

  // Valvet's trace hits (saved by its own polling) are what Valvet's Watch
  // rows show; LOLVET's Watch tab reads the same list and the same hits.
  await page.evaluate(() => {
    localStorage.setItem('valvet-trace-hits', JSON.stringify({ 'kai#mid': { at: Date.now(), map: 'Ascent', finished: Date.now() - 600000 } }));
    window.__valvetWatchSig = '';
  });
  const wt = await tabText('watch', 800);
  check('watch: Valvet\'s own Watch page with the same saved watch list, unfriends and name changes', wt.shown && /Kai#mid/.test(wt.text) && /Rin#sup/.test(wt.text) && /OldPal#x/.test(wt.text) && /OldKai#mid/.test(wt.text) && /Last map Ascent/.test(wt.text) && /Remove/.test(wt.html) && /Profile/.test(wt.html), wt.text.slice(0, 260));
  const wtDom = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#watch-list .alert-row')];
    return rows.map((row) => ({
      text: clean(row.textContent),
      sub: clean((row.querySelector('.sub') || {}).textContent || ''),
      pill: !!row.querySelector('.pill'),
      remove: !!row.querySelector('button.tiny'),
    }));
  });
  check('watch: LOLVET rows are Valvet rows one to one (name, last map, Remove; no League-only pills) and fetched from /api/social',
    wtDom.length === 2 && wtDom[0].sub.startsWith('Last map Ascent · Finished ') && wtDom[0].remove && !wtDom[0].pill && wtDom[1].text === 'Rin#supRemove' && wtDom[1].sub === '' && !wtDom[1].pill && socialCalls.includes('GET list') && !socialCalls.some((c) => /league/.test(c)), JSON.stringify(wtDom).slice(0, 260) + ' | ' + JSON.stringify(socialCalls));

  await page.evaluate(() => document.querySelector('#watch-list .alert-row button.tiny').click());
  await page.waitForTimeout(400);
  const wtRemoved = await page.evaluate(() => ({ rows: [...document.querySelectorAll('#watch-list .alert-row b')].map((n) => clean(n.textContent)), text: clean(document.getElementById('watch-list').textContent) }));
  check('watch: Remove in LOLVET edits Valvet\'s own watch list (/api/social DELETE)', wtRemoved.rows.join('|') === 'Rin#sup' && socialCalls.includes('DELETE Kai#mid') && !socialCalls.some((c) => /league/.test(c)), JSON.stringify(wtRemoved) + ' | ' + JSON.stringify(socialCalls));
  await page.fill('#watch-q', 'Kai#mid');
  await page.evaluate(() => document.getElementById('watch-form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })));
  await page.waitForTimeout(400);
  const wtAdded = await page.evaluate(() => [...document.querySelectorAll('#watch-list .alert-row b')].map((n) => clean(n.textContent)));
  check('watch: Add in LOLVET saves to Valvet\'s own watch list (/api/social POST)', wtAdded.join('|') === 'Kai#mid|Rin#sup' && socialCalls.includes('POST Kai#mid') && !socialCalls.some((c) => /league/.test(c)), JSON.stringify(wtAdded) + ' | ' + JSON.stringify(socialCalls));

  await page.evaluate(() => document.querySelector('#watch-switch button[data-watch="activity"]').click());
  await page.waitForTimeout(250);
  const wtAct = await page.evaluate(() => ({
    shown: !document.getElementById('watch-tab-activity').hidden,
    heading: clean((document.querySelector('#wallet-block h2') || {}).textContent || ''),
    now: clean(document.getElementById('wallet-now').textContent),
    log: clean(document.getElementById('wallet-log').textContent),
    rows: document.querySelectorAll('#wallet-log .wallet-row').length,
    wishHidden: !!document.getElementById('wishlist-card') && document.getElementById('wishlist-card').hidden,
    wishShown: !!document.getElementById('wish-q') && !!document.getElementById('wish-q').offsetParent,
  }));
  check('watch: LOLVET Activity shows the League Points log and hides the Store wishlist', wtAct.shown && wtAct.heading === 'League Points' && /Platinum II · 64 LP/.test(wtAct.now) && wtAct.rows === 2 && /Solo\/Duo/.test(wtAct.log) && /\+19 LP/.test(wtAct.log) && /\+21 LP/.test(wtAct.log) && wtAct.wishHidden && !wtAct.wishShown, JSON.stringify(wtAct).slice(0, 300));
  await page.evaluate(() => document.querySelector('#watch-switch button[data-watch="list"]').click());
  await page.waitForTimeout(200);

  const qu = await tabText('queues');
  check('queues: Valvet\'s own Queues page lists the friends you queued with', qu.shown && /duo-card/.test(qu.html) && /Most games together/.test(qu.text) && /Kai/.test(qu.text) && /1 game together|1 game/.test(qu.text), qu.text.slice(0, 240));

  await page.evaluate(() => window.LOLVET.show('session'));
  await page.waitForTimeout(1000);
  const ssDom = await page.evaluate(() => {
    const p = document.getElementById('pane-session');
    const txt = (sel) => clean((p.querySelector(sel) || {}).textContent || '');
    return {
      shown: !p.hidden, h1: txt('.page-hero h1'), clock: txt('#queue-clock'), ladder: txt('.ladder'), digest: txt('.weekly-digest'), recap: txt('.session-recap'),
      rows: [...p.querySelectorAll('.day-matches .session-row')].map((n) => clean(n.textContent)), month: !!p.querySelector('.month-calendar .month-day.played'),
      navOn: (document.getElementById('loltab-session') || {}).getAttribute('aria-selected'),
    };
  });
  check('sessions: LOLVET has a Sessions tab using Valvet\'s session page with League wording, a season LP ladder and saved League games', ssDom.shown && ssDom.h1 === 'Sessions' && ssDom.navOn === 'true' && ssDom.month && /This season/.test(ssDom.ladder) && /Platinum II/.test(ssDom.ladder) && /\+21 LP across 2 games/.test(ssDom.ladder) && /Matches: [12]/.test(ssDom.recap) && /Top champion/.test(ssDom.digest) && /Ahri/.test(ssDom.digest) && /Most-played queue/.test(ssDom.digest) && /KDA/.test(ssDom.digest) && !/This act| RR |Top agent|Most-played map|K\/D/.test(ssDom.ladder + ssDom.digest), JSON.stringify({ h1: ssDom.h1, ladder: ssDom.ladder, digest: ssDom.digest.slice(0, 160) }).slice(0, 420));
  check('sessions: League day list shows the saved League games and replaces Valvet\'s queue-pop line', ssDom.rows.length >= 1 && ssDom.rows.length <= 2 && /ARAM: Mayhem/.test(ssDom.rows.join(' ')) && /Saved live sessions|Saved match/.test(ssDom.rows.join(' ')) === false && /Queue pops are tracked in Valvet only/.test(ssDom.clock) && !/Queue pops will land here/.test(ssDom.clock), JSON.stringify(ssDom.rows).slice(0, 320));

  const qs = await page.evaluate(() => {
    const pane = document.getElementById('pane-queues');
    const card = pane.querySelector('.duo-card');
    const css = (n) => (n ? getComputedStyle(n) : null);
    const cs = css(card), mark = css(card && card.querySelector('.duo-mark')), stat = css(card && card.querySelector('.duo-stat b'));
    const bar = css(card && card.querySelector('.duo-bar span')), chem = css(pane.querySelector('.chem-meter span')), chemCard = css(pane.querySelector('.chem-card'));
    return {
      card: cs ? cs.backgroundImage : '', radius: cs ? cs.borderRadius : '', mark: mark ? mark.backgroundImage : '',
      stat: stat ? stat.fontSize : '', bar: bar ? bar.backgroundImage : '', chem: chem ? chem.backgroundImage : '', chemCard: chemCard ? chemCard.backgroundImage : '',
      text: String(pane.innerText || pane.textContent || '').replace(/\s+/g, ' '),
    };
  });
  check('queues: League duo cards use the blue glass look, a big win-rate column and Best queue wording without the yellow chemistry bar', /radial-gradient/.test(qs.card) && qs.radius === '20px' && /linear-gradient/.test(qs.mark) && parseFloat(qs.stat) >= 26 && /111, 168, 255/.test(qs.bar) && /111, 168, 255/.test(qs.chem) && !/255, 212, 94/.test(qs.chem + qs.chemCard) && /Best queue · ARAM: Mayhem/.test(qs.text) && !/Best on ARAM/.test(qs.text), JSON.stringify({ ...qs, text: qs.text.slice(0, 140) }).slice(0, 420));

  const rc = await tabText('records');
  check('records: Valvet\'s own Records page from League games', rc.shown && /Record/.test(rc.text) && /Best game/.test(rc.text) && /1–0/.test(rc.text) && /Ahri/.test(rc.text) && /1 game · 1W · 0L/.test(rc.text) && /Your champion and queue splits/.test(rc.text) && /KDA/.test(rc.text) && /Avg damage/.test(rc.text) && /CS \/ min/.test(rc.text) && !/HS|ACS/.test(rc.text), rc.text.slice(0, 240));

  const rcDom = await page.evaluate(() => [...document.querySelectorAll('#records .lol-rec-extra .rec-stat')].map((n) => clean(n.textContent)));
  check('records: extra League stat cards (gold, CS, vision, damage, MVP, multikills, first blood, spree)', rcDom.length === 8 && /Avg gold/.test(rcDom[0]) && /Avg CS/.test(rcDom[1]) && /Avg vision/.test(rcDom[2]) && /Avg damage/.test(rcDom[3]) && /MVP \/ SVP/.test(rcDom[4]) && /1 \/ 0/.test(rcDom[4]) && /Triple/.test(rcDom[5]) && /First bloods/.test(rcDom[6]) && /1 \/ 2/.test(rcDom[6]) && /Best spree/.test(rcDom[7]) && /5 kills/.test(rcDom[7]), JSON.stringify(rcDom).slice(0, 360));

  const hl = await tabText('highlights');
  check('highlights: Valvet\'s own Highlights page from League games', hl.shown && /Best games/.test(hl.text) && /Most kills in a game/.test(hl.text) && /Ahri/.test(hl.text) && /7\/4\/15/.test(hl.text) && /5.50 KDA/.test(hl.text) && /Best win streak/.test(hl.text) && !/K\/D|HS|ACS/.test(hl.text), hl.text.slice(0, 240));

  // Clutches is a round-based Valorant page, so LOLVET does not have it at all.
  const noCl = await page.evaluate(() => ({ btn: !!document.getElementById('loltab-clutches'), nav: [...document.querySelectorAll('#lol-nav button')].map((b) => b.textContent.trim()) }));
  await page.evaluate(() => window.LOLVET.show('clutches'));
  await page.waitForTimeout(450);
  const noClPane = await page.evaluate(() => ({ clHidden: document.getElementById('pane-clutches').hidden, liveShown: !document.getElementById('pane-live').hidden, sel: ((document.querySelector('#lol-nav button[aria-selected="true"]') || {}).textContent || '').trim(), valTab: !!document.getElementById('tab-clutches') }));
  check('clutches: removed from LOLVET (no nav tab, an old saved Clutches tab falls back to Live) while Valvet keeps its own Clutches tab', !noCl.btn && !noCl.nav.some((t) => /Clutch/i.test(t)) && noClPane.clHidden && noClPane.liveShown && noClPane.sel === 'Live' && noClPane.valTab, JSON.stringify({ noCl, noClPane }).slice(0, 320));

  const rv = await tabText('rivals');
  check('rivals: Valvet\'s own Rivals page, opponents read from League games', rv.shown && /rival-card/.test(rv.html) && /Nemesis/.test(rv.text) && /FoeTwo/.test(rv.text) && /100%/.test(rv.text) && /1–0/.test(rv.text) && /Usually Yasuo/.test(rv.text), rv.text.slice(0, 240));

  const nw = await tabText('news', 1000);
  const nwDom = await page.evaluate(() => ({ shown: !document.getElementById('pane-news').hidden, hero: clean(document.querySelector('#pane-news .page-hero h1').textContent), cards: [...document.querySelectorAll('#news .patch-card b')].map((n) => clean(n.textContent)), text: clean(document.getElementById('news').textContent) }));
  check('news: Valvet\'s own News page with League news from Riot', nw.shown && nwDom.shown && nwDom.hero === 'News' && nwDom.cards.join('|') === 'Dev: Ranked Rush' && /A look at the new ranked cadence\./.test(nwDom.text), JSON.stringify(nwDom).slice(0, 260));
  await page.evaluate(() => document.querySelector('#news .patch-card').click());
  await page.waitForTimeout(400);
  check('news: a story card opens it on leagueoflegends.com', opens.includes(feeds.news[0].url), JSON.stringify(opens));

  await page.evaluate(() => document.getElementById('loltab-patches').click()); await page.waitForTimeout(1000);
  const pt = await page.evaluate(() => ({ shown: !document.getElementById('pane-patches').hidden, hero: clean(document.querySelector('#pane-patches .page-hero h1').textContent), cards: [...document.querySelectorAll('#patches .patch-card b')].map((n) => clean(n.textContent)), text: clean(document.getElementById('patches').textContent) }));
  check('patches: Valvet\'s own Patches page with League patch notes and a My champions filter', pt.shown && pt.hero === 'Patches' && pt.cards.join('|') === 'League of Legends Patch 26.24 Notes' && /My champions/.test(pt.text), JSON.stringify(pt).slice(0, 260));
  await page.evaluate(() => document.querySelector('#patches .patch-card').click()); await page.waitForTimeout(700);
  const ptRead = await page.evaluate(() => ({ title: clean((document.querySelector('#patches .patch-read h2') || {}).textContent || ''), h3: [...document.querySelectorAll('#patches .patch-read h3')].map((n) => clean(n.textContent)), text: clean(document.getElementById('patches').textContent), buttons: [...document.querySelectorAll('#patches .patch-top button')].map((n) => clean(n.textContent)) }));
  check('patches: opening a patch reads it in Valvet with an outbound link', ptRead.title === 'League of Legends Patch 26.24 Notes' && ptRead.h3.includes('Summary') && /Balance changes and fixes\./.test(ptRead.text) && ptRead.buttons.join('|') === 'All patches|Open on leagueoflegends.com', ptRead.text.slice(0, 220));
  await page.evaluate(() => [...document.querySelectorAll('#patches .patch-top button')].find((n) => /Open on/.test(n.textContent)).click()); await page.waitForTimeout(350);
  check('patches: the outbound link opens the patch on leagueoflegends.com', opens.includes(feeds.patches[0].url), JSON.stringify(opens));
  await page.evaluate(() => [...document.querySelectorAll('#patches .patch-top button')].find((n) => /All patches/.test(n.textContent)).click()); await page.waitForTimeout(900);

  const es = await tabText('esports', 1000);
  const esDom = await page.evaluate(() => ({ shown: !document.getElementById('pane-esports').hidden, hero: clean(document.querySelector('#pane-esports .page-hero h1').textContent), text: clean(document.getElementById('esports').textContent) }));
  check('esports: Valvet\'s own Esports page with League events from Riot', es.shown && esDom.shown && esDom.hero === 'Esports' && /Dec 5, 2026/.test(esDom.text) && /Red Bull League of Its Own/.test(esDom.text), esDom.text.slice(0, 260));

  const storeGone = await page.evaluate(() => ({ btn: !!document.getElementById('loltab-store'), pane: !!document.getElementById('pane-lol-store'), nav: clean(document.getElementById('lol-nav').textContent) }));
  check('store: removed from LOLVET (no Store tab, button or pane)', !storeGone.btn && !storeGone.pane && !/\bStore\b/.test(storeGone.nav), JSON.stringify(storeGone));
  await page.evaluate(() => window.LOLVET.show('collection')); await page.waitForTimeout(400);

  const co2 = await tabText('collection', 1000);
  const coDom = await page.evaluate(() => ({ shown: !document.getElementById('pane-loadout').hidden, hero: clean(document.querySelector('#pane-loadout .page-hero h1').textContent), champRail: document.querySelectorAll('#loadout > .scroller .skin.weapon, #loadout > h2').length, groups: [...document.querySelectorAll('#expressions details.collect-group summary b')].map((n) => clean(n.textContent)), name: clean((document.querySelector('#loadout .identity h1') || {}).textContent || ''), level: clean((document.querySelector('#loadout .identity .sub') || {}).textContent || '') }));
  check('collection: Valvet\'s Loadout page as Collection, League collectibles instead of the champion rail', co2.shown && coDom.hero === 'Collection' && coDom.name === 'Mira#cat' && coDom.level === 'Level 212' && coDom.champRail === 0 && coDom.groups.join('|') === 'Owned skins|Emotes|Ward skins', JSON.stringify(coDom).slice(0, 400));
  const coHead = await page.evaluate(() => {
    const b = document.querySelector('#loadout .identity');
    if (!b) return null;
    const cs = getComputedStyle(b), bf = getComputedStyle(b, '::before');
    return { h: Math.round(b.getBoundingClientRect().height), size: cs.backgroundSize, repeat: cs.backgroundRepeat, pos: cs.backgroundPosition, before: bf.content };
  });
  check('collection: header card keeps its original card look with the whole art fitted (no blurred backdrop)', !!coHead && coHead.h <= 180 && /contain/.test(coHead.size) && /no-repeat/.test(coHead.repeat) && /(right|100%)/.test(coHead.pos) && (coHead.before === 'none' || coHead.before === 'normal'), JSON.stringify(coHead));
  await page.evaluate(() => { const i = document.querySelector('#loadout .collect-find input'); i.value = 'arcade'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(350);
  const coFilt = await page.evaluate(() => ({ shown: [...document.querySelectorAll('#expressions .lol-collect')].filter((n) => !n.hidden).map((n) => clean(n.textContent)), hiddenRails: [...document.querySelectorAll('#expressions details.collect-group')].filter((d) => { const s = d.querySelector(':scope > .scroller'); return s && s.hidden; }).length, count: clean((document.getElementById('collect-count') || {}).textContent || '') }));
  check('collection: search box filters skins, emotes and wards', coFilt.shown.length === 1 && /Arcade Ward/.test(coFilt.shown[0]) && coFilt.hiddenRails === 2 && coFilt.count === '1 match', JSON.stringify(coFilt).slice(0, 240));

  // Clicking an owned skin puts its art on the Collection header card and
  // remembers the pick; it no longer opens a skin rail.
  await page.evaluate(() => { const i = document.querySelector('#loadout .collect-find input'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(250);
  const picked = await page.evaluate(() => {
    const c = document.querySelector('#expressions .lol-collect.can-open'); if (c) c.click();
    const b = document.querySelector('#loadout .identity');
    let saved = null; try { saved = JSON.parse(localStorage.getItem('valvet-lol-coll-bg')); } catch (e) {}
    return { bg: b ? b.style.backgroundImage : '', sel: document.querySelectorAll('#expressions .lol-collect.sel').length, saved, armory: !!document.getElementById('armory').querySelector('.lol-skin') };
  });
  check('collection: clicking an owned skin sets the header card background and remembers it', /champimg/.test(picked.bg) && picked.sel === 1 && picked.saved && picked.saved.name === 'Star Guardian Ahri' && /champimg/.test(picked.saved.icon) && !picked.armory, JSON.stringify(picked).slice(0, 300));

  // Emotes and ward skins replace Valorant sprays and flex (no chromas).
  await page.waitForSelector('#expressions .lol-collect', { timeout: 4000 }).catch(() => {});
  const ex = await page.evaluate(() => {
    const root = document.getElementById('expressions');
    return {
      heads: [...root.querySelectorAll('summary b')].map((n) => clean(n.textContent)),
      groups: [...root.querySelectorAll('details.collect-group')].map((n) => ({ open: n.open, title: clean(n.querySelector('summary b').textContent), scroller: !!n.querySelector(':scope > .scroller .rail') })),
      cards: [...root.querySelectorAll('.lol-collect')].map((n) => clean(n.textContent)),
      imgs: root.querySelectorAll('.lol-collect img').length,
      nudgeHidden: root.querySelectorAll('.nudge[hidden]').length,
      nudgeShown: [...root.querySelectorAll('.nudge')].filter((n) => !n.hidden).length,
      text: clean(root.textContent).slice(0, 300),
    };
  });
  check('collection: owned skins, emotes and ward skins replace sprays and flex in left/right rails', /Emotes and wards/.test(ex.text) && ex.heads.join('|') === 'Owned skins|Emotes|Ward skins' && ex.groups.length === 3 && ex.groups.every((g) => g.open && g.scroller) && ex.cards.length === 4 && ex.imgs === 4 && /Star Guardian Ahri/.test(ex.cards[0]) && /Heart Emote/.test(ex.cards[1]) && /Wave Emote/.test(ex.cards[2]) && /Arcade Ward/.test(ex.cards[3]) && /epic \u00b7 ward skin/i.test(ex.cards[3]) && ex.nudgeShown === 6 && !/Sprays|Flex|Chroma/i.test(ex.heads.join('|')), JSON.stringify(ex).slice(0, 500));

  const cx = await tabText('clash', 800);
  check('clash: tier, tickets and check-in state', cx.shown && /Clash tier/.test(cx.text) && /Checked into a Clash tournament/.test(cx.text) && /Primary role/.test(cx.text) && /Mid/.test(cx.text) && /1 tournament/.test(cx.text), cx.text.slice(0, 240));

  // Champions is LOLVET's own champion roster: every champion from Data
  // Dragon, search, and a champion opens its build panel and every skin.
  await page.evaluate(() => document.getElementById('loltab-champions').click()); await page.waitForTimeout(1200);
  const ag = await page.evaluate(() => ({
    shown: !document.getElementById('pane-lol-champions').hidden,
    valAgentsHidden: document.getElementById('pane-agents').hidden,
    hero: clean(document.querySelector('#pane-lol-champions .page-hero h1').textContent),
    cards: [...document.querySelectorAll('#lol-champions .lol-champ-pick')].map((n) => ({ name: clean(n.querySelector('b').textContent), sub: clean((n.querySelector('.sub') || {}).textContent || ''), img: !!n.querySelector('img') })),
  }));
  check('champions: LOLVET champion roster from Data Dragon (not Valvet\'s Agents page)', ag.shown && ag.valAgentsHidden && ag.hero === 'Champions' && ag.cards.length === 3 && ag.cards.map((c) => c.name).join('|') === 'Ahri|Ashe|Ornn' && /MAGE/.test(ag.cards[0].sub) && ag.cards.every((c) => c.img), JSON.stringify(ag).slice(0, 320));
  await page.evaluate(() => document.querySelector('#lol-champions .lol-champ-pick').click()); await page.waitForTimeout(900);
  const sh = await page.evaluate(() => {
    const panel = document.querySelector('#lol-champions .lol-champ-panel');
    return {
      open: !!panel,
      title: clean((panel && panel.querySelector('.lol-champ-hero h3') || {}).textContent || ''),
      meta: clean((panel && panel.querySelector('.lol-champ-meta') || {}).textContent || ''),
      skinsHead: clean((panel && panel.querySelector('.lol-champ-skins h2') || {}).textContent || ''),
      skins: panel ? [...panel.querySelectorAll('.lol-champ-skins .lol-skin')].map((n) => clean(n.textContent)) : [],
      skinImgs: panel ? panel.querySelectorAll('.lol-champ-skins .lol-skin img').length : 0,
      owned: panel ? panel.querySelectorAll('.lol-champ-skins .lol-skin.owned').length : 0,
      build: clean((panel && panel.querySelector('.lol-build') || {}).textContent || ''),
    };
  });
  check('champions: clicking a champion opens its panel with every skin, owned marked', sh.open && /^Ahri/.test(sh.title) && sh.skinsHead === 'Skins · Ahri' && sh.skins.length === 3 && sh.skinImgs === 3 && sh.owned === 1 && /Dynasty Ahri/.test(sh.skins[1]) && /Not owned/.test(sh.skins[1]) && /Star Guardian Ahri/.test(sh.skins[2]) && /Owned/.test(sh.skins[2]), JSON.stringify(sh).slice(0, 420));
  check('champions: the champion panel still shows recommended items', /Luden's Companion/.test(sh.build), sh.build.slice(0, 200));

  const gameGone = await page.evaluate(() => {
    const navTexts = [...document.querySelectorAll('#lol-nav button')].map((b) => b.textContent.trim());
    return { tab: !!document.getElementById('loltab-game'), pane: !!document.getElementById('pane-lol-game'), nav: navTexts, valGame: !!document.querySelector('#pane-game #game'), valCopy: !!document.querySelector('#pane-game #game-copy') };
  });
  check('game tab: removed from LOLVET (no nav button, no pane)', !gameGone.tab && !gameGone.pane && !gameGone.nav.includes('Game'), JSON.stringify(gameGone).slice(0, 300));
  await page.evaluate(() => window.LOLVET.show('game')); await page.waitForTimeout(500);
  const gameFallback = await page.evaluate(() => ({ live: !document.getElementById('pane-live').hidden, sel: ((document.querySelector('#lol-nav button[aria-selected="true"]') || {}).textContent || '').trim(), tab: window.LOLVET.tab(), hasGame: !!document.querySelector('#lol-game') }));
  check('game tab: show("game") falls back to Live', gameFallback.live && gameFallback.sel === 'Live' && gameFallback.tab === 'live' && !gameFallback.hasGame, JSON.stringify(gameFallback));
  check('game tab: Valvet keeps its own Game page (#pane-game #game)', gameGone.valGame && gameGone.valCopy, JSON.stringify({ g: gameGone.valGame, c: gameGone.valCopy }));

  const pf = await tabText('profile', 900);
  const pfDom = await page.evaluate(() => ({ shown: !document.getElementById('pane-profile').hidden, hero: clean(document.querySelector('#pane-profile .page-hero h1').textContent), text: clean(document.getElementById('profile').textContent), poster: !!document.querySelector('#profile .poster-act'), habits: !!document.getElementById('profile-habits') }));
  const pfTitles = await page.evaluate(() => [...document.querySelectorAll('#profile .rr-graph title')].map((n) => n.textContent));
  const pfArt = await page.evaluate(() => {
    const root = document.getElementById('profile');
    const ava = root.querySelector('.lp-ava'), img = root.querySelector('.lp-ava-img');
    const art = [...root.querySelectorAll('.lp-champ-art')];
    const tiles = [...root.querySelectorAll('.lp-tile')].slice(0, 4).map((n) => clean(n.textContent));
    const box = root.querySelector('.lp-box').getBoundingClientRect();
    return { ava: !!ava, src: img ? img.getAttribute('src') : '', w: img ? img.naturalWidth : 0, fallbackShown: ava ? getComputedStyle(ava.querySelector('.lp-ava-fallback')).display !== 'none' : false, lv: clean((root.querySelector('.lp-lv') || {}).textContent || ''), rank: clean((root.querySelector('.lp-hero-tier') || {}).textContent || ''), crest: !!root.querySelector('.lp-hero-rank .lol-crest'), champs: root.querySelectorAll('.lp-box-champs .lp-row').length, arts: art.length, artsLoaded: art.filter((i) => i.naturalWidth > 0).length, tiles, boxes: [...root.querySelectorAll('.lp-box h2')].map((n) => clean(n.textContent)), cols: getComputedStyle(root.querySelector('.lp-grid')).gridTemplateColumns.split(' ').length, overflow: root.scrollWidth > root.clientWidth + 1, boxW: Math.round(box.width) };
  });
  check('profile: League identity banner with the summoner icon, level badge, rank crest and KPI tiles', pfArt.ava && /profile-icons%2F29\.jpg/.test(pfArt.src) && pfArt.w > 0 && !pfArt.fallbackShown && pfArt.lv === '212' && /Platinum II 64 LP/.test(pfArt.rank) && /Solo\/Duo/.test(pfArt.rank) && pfArt.crest && pfArt.boxes.join('|') === 'Ranked|Your games|From your saved games|Top champions|Mastery|League Points' && pfArt.tiles.some((t) => /games saved/.test(t)) && pfArt.tiles.some((t) => /KDA/.test(t)) && pfArt.champs === 2 && pfArt.arts >= 2 && pfArt.artsLoaded === pfArt.arts && pfArt.cols === 2 && !pfArt.overflow && pfArt.boxW > 280, JSON.stringify(pfArt).slice(0, 420));
  check('profile: Valvet\'s own Profile page shows the League profile, ranked and top champions', pf.shown && pfDom.shown && pfDom.hero === 'Profile' && /Mira #cat/.test(pfDom.text) && /Platinum II 64 LP/.test(pfDom.text) && /Level 212/.test(pfDom.text) && /Ranked/.test(pfDom.text) && /Solo\/Duo · 64 LP/.test(pfDom.text) && /41W 33L · 55%/.test(pfDom.text) && /Your games/.test(pfDom.text) && /50% win rate/.test(pfDom.text) && /Top champions/.test(pfDom.text) && /Ahri/.test(pfDom.text) && /Mastery 9/.test(pfDom.text) && /From your saved games/.test(pfDom.text) && /kill participation/.test(pfDom.text) && /MVP ·/.test(pfDom.text) && /League Points/.test(pfDom.text) && /\+19 LP/.test(pfDom.text) && !/Recent League games/.test(pfDom.text) && !/lol-recent/.test(pfDom.html || '') && !/client closed|League client is not open|Ranked climb|Acts|RR|HS%|ADR|ACS/i.test(pfDom.text) && !pfDom.poster && !pfDom.habits, JSON.stringify({ text: pfDom.text.slice(0, 400), titles: pfTitles }).slice(0, 520));

  const lpHero = await (async () => {
    await page.evaluate(() => document.getElementById('loltab-profile').click()); await page.waitForTimeout(900);
    return page.evaluate(() => {
      const hero = document.querySelector('#profile .lp-hero');
      if (!hero) return null;
      const img = hero.querySelector('.lp-ava-img');
      return { hasBg: hero.classList.contains('has-bg'), icon: img ? img.getAttribute('src') : '', bg: getComputedStyle(hero).backgroundImage, title: clean((hero.querySelector('h2') || {}).textContent || '') };
    });
  })();
  check('profile: LOLVET shows its own hero with the League summoner icon and the saved background skin', !!lpHero && lpHero.hasBg && /Mira #cat/.test(lpHero.title) && /profile-icons%2F29\.jpg/.test(lpHero.icon) && /103001\.jpg/.test(lpHero.bg), JSON.stringify(lpHero));

  await page.evaluate(() => document.getElementById('tab-settings').click()); await page.waitForTimeout(500);
  const st = await page.evaluate(() => ({ set: !document.getElementById('pane-settings').hidden, lolHidden: document.getElementById('pane-lol-profile').hidden }));
  check('Settings is shared in League mode', st.set && st.lolHidden);

  // Valvet's own party is in the lobby when League mode hands the Live page back.
  state.party = [
    { name: 'You', tag: 'val', puuid: 'you-puuid', you: true, product: 'valorant', state: 'In lobby', rank: 'Ascendant 2', partySize: 2, maxParty: 5 },
    { name: 'Mika', tag: 'mika', puuid: 'sim-m1', product: 'valorant', state: 'In lobby', rank: 'Diamond 1', partySize: 2, maxParty: 5 },
  ];
  state.friends = [
    { name: 'Lee', tag: 'lol', puuid: 'l-lee', product: 'league', state: 'Online' },
    { name: 'Ace', tag: 'val', puuid: 'v-ace', product: 'valorant', state: 'In game', rank: 'Radiant' },
  ];
  await page.evaluate(() => document.getElementById('game-switch').click()); await page.waitForTimeout(1400);
  const backParty = await page.evaluate(() => {
    const stage = document.getElementById('stage');
    const party = document.getElementById('party');
    return {
      cards: party.querySelectorAll('.pcard').length, names: [...party.querySelectorAll('.pcard b')].map((n) => clean(n.textContent)),
      stageHidden: stage.hidden, stageCards: stage.children.length, stageText: clean(stage.textContent),
      partyLive: document.getElementById('pane-live').classList.contains('party-live'),
    };
  });
  check('switch back repaints Valvet party strip and stage heroes (untouched by League Live)',
    backParty.cards === 2 && backParty.names.join(',') === 'You,Mika' && !backParty.stageHidden && backParty.stageCards === 2 && /Mika/.test(backParty.stageText) && backParty.partyLive,
    JSON.stringify(backParty).slice(0, 220));
  const back = await page.evaluate(() => ({ game: document.body.getAttribute('data-game'), word: clean(document.querySelector('.logo .word').textContent), img: document.querySelector('.logo img').getAttribute('src'), lolNav: document.getElementById('lol-nav').hidden, lolPane: [...document.querySelectorAll('[id^="pane-lol-"]')].every((s) => s.hidden), anyVal: [...document.querySelectorAll('#main > section')].some((s) => !s.hidden && !s.id.startsWith('pane-lol-')) }));
  check('switch back restores VALVET', back.game === 'val' && back.word === 'VALVET' && /mark\.svg$/.test(back.img) && back.lolNav === true && back.lolPane === true && back.anyVal, JSON.stringify(back));
  await page.evaluate(() => document.getElementById('tab-friends').click());
  await page.waitForTimeout(700);
  const vf = await page.evaluate(() => ({
    bands: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) h2')].map((n) => clean(n.textContent)),
    titles: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard b')].map((n) => n.title),
    party: [...document.querySelectorAll('#party .pcard b')].map((n) => clean(n.textContent)),
  }));
  check('Valvet friends put the Valorant band on top, online friends first',
    vf.party.join(',') === 'You,Mika' && /^Valorant · 2 · 1 in game, 1 online$/.test(vf.bands[0]) && /^League · 1 online$/.test(vf.bands[1]) && vf.titles.indexOf('Ace#val') >= 0 && vf.titles.indexOf('Ace#val') < vf.titles.indexOf('Lee#lol'), JSON.stringify(vf).slice(0, 260));
  await page.evaluate(() => document.getElementById('tab-live').click());
  await page.waitForTimeout(700);
  const valLiveBands = await page.evaluate(() => ({
    order: [...document.querySelectorAll('#pane-live .friend-band')].map((n) => n.id),
    shown: [...document.querySelectorAll('#pane-live .friend-band:not([hidden])')].map((n) => n.id),
  }));
  check('live: Valvet lists the Valorant friends band above the League band', valLiveBands.order.join('|') === 'live-valorant-band|live-league-band' && valLiveBands.shown.join('|') === 'live-valorant-band|live-league-band', JSON.stringify(valLiveBands));

  // League mode and the last League tab survive a reload.
  await page.evaluate(() => document.getElementById('game-switch').click());
  await page.waitForTimeout(700);
  await page.evaluate(() => document.getElementById('loltab-history').click());
  await page.waitForTimeout(400);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });
  const rel = await page.evaluate(() => ({ game: document.body.getAttribute('data-game'), word: clean(document.querySelector('.logo .word').textContent), live: !document.getElementById('pane-live').hidden, hist: !document.getElementById('pane-history').hidden }));
  check('League mode survives a reload and Lolvet opens on Live', rel.game === 'lol' && rel.word === 'Lolvet' && rel.live && !rel.hist, JSON.stringify(rel));

  // ---- more mode families: Brawl, Arena, TFT and the queue list ----
  const ago2 = (ms) => Date.now() - ms;
  lol.history.push(
    { id: 9003, at: ago2(10800000), duration: 900, queue: 'Brawl', queueId: 2300, gameMode: 'BRAWL', map: "Butcher's Bridge", family: 'brawl', champion: 'Veigar', kills: 9, deaths: 3, assists: 6, win: true, damage: 21300, gold: 9800, cs: 34, vision: 21, players: [] },
    { id: 9004, at: ago2(14400000), duration: 780, queue: 'Arena', queueId: 1700, gameMode: 'CHERRY', map: 'Rings of Wuju', family: 'arena', champion: 'Sett', kills: 6, deaths: 5, assists: 2, win: false, damage: 15700, gold: 8200, cs: 27, vision: 12, spree: 3, players: [] },
    { id: 9005, at: ago2(18000000), duration: 1500, queue: 'Teamfight Tactics', queueId: 1100, gameMode: 'TFT', map: 'Teamfight Tactics', family: 'tft', champion: 'Jinx', kills: 0, deaths: 0, assists: 0, win: true, cs: 12, vision: 5, players: [] },
  );
  lol.stats.games = 5; lol.stats.wins = 3; lol.stats.winRate = 60;
  lol.queues.push(
    { id: 2300, name: 'Brawl', description: 'One lane on the Butcher\'s Bridge.', availability: 'Available', map: "Butcher's Bridge", teamSize: 5, type: 'BRAWL', family: 'brawl' },
    { id: 1700, name: 'Arena', description: 'Round-based fights.', availability: 'Available', map: 'Rings of Wuju', teamSize: 2, type: 'CHERRY', family: 'arena' },
    { id: 480, name: 'Swiftplay', description: 'Faster Summoner\'s Rift.', availability: 'Available', map: "Summoner's Rift", teamSize: 5, type: 'CLASSIC', family: 'rift', rotating: true },
    { id: 900, name: 'URF', description: 'Low cooldowns, high chaos.', availability: 'Available', map: "Summoner's Rift", teamSize: 5, type: 'URF', family: 'rift', rotating: true },
    { id: 1100, name: 'Teamfight Tactics (Normal)', description: 'Auto-battler.', availability: 'Available', map: 'Teamfight Tactics', teamSize: 8, type: 'TFT', family: 'tft' },
  );
  lol.champSelect.myPickId = 103;
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const id of ['whats-new', 'tour', 'thanks']) { const n = document.getElementById(id); if (n) { n.hidden = true; n.style.display = 'none'; } } });

  await page.evaluate(() => document.getElementById('loltab-history').click()); await page.waitForTimeout(600);
  // History is Valvet's own #pane-history and its own match cards, fed League games.
  const h2 = await page.evaluate(() => {
    const pane = document.getElementById('pane-history');
    const pick = (re) => [...pane.querySelectorAll('#hist-picks select')].find((sel) => re.test(sel.getAttribute('aria-label') || ''));
    const queue = pick(/queue/i);
    return {
      shown: !pane.hidden, valHidden: [...document.querySelectorAll('#main > section')].every((x) => x.hidden || x.id === 'pane-history'),
      hero: clean(pane.querySelector('.page-hero .sub').textContent),
      cards: [...pane.querySelectorAll('#recent .game')].map((g) => ({ cls: g.className, map: clean(g.querySelector('.mapname').textContent), sub: clean((g.querySelector('.sub') || {}).textContent), wl: clean(g.querySelector('.wl').textContent), score: clean((g.querySelector('.score, .line') || {}).textContent), persons: g.querySelectorAll('img').length })),
      queueOpts: queue ? [...queue.options].map((o) => o.textContent) : [], queueFirst: queue ? clean(queue.options[0].textContent) : '',
      champFirst: (() => { const c = pick(/champion/i); return c ? clean(c.options[0].textContent) : ''; })(),
      modeShown: (() => { const m = pick(/^Mode$/); return !!m && getComputedStyle(m).display !== 'none'; })(),
      actShown: getComputedStyle(document.getElementById('hist-act')).display !== 'none',
      smart: [...document.getElementById('hist-smart').options].filter((o) => !o.hidden).map((o) => o.textContent),
      ph: document.getElementById('match-query').placeholder,
    };
  });
  check('history is Valvet\'s own History page with League games', h2.shown && h2.valHidden && /League games saved on this PC/.test(h2.hero) && h2.cards.length === 5 && h2.cards[0].map === 'ARAM: Mayhem' && /Ahri/.test(h2.cards[0].sub) && /win/.test(h2.cards[0].cls) && /loss/.test(h2.cards[1].cls) && h2.ph === 'Player, queue, champion, or tag', JSON.stringify({ cards: h2.cards.map((c) => c.map + '|' + c.wl + '|' + c.sub + '|' + c.cls + '|' + c.persons), hero: h2.hero.slice(0, 60), shown: h2.shown, val: h2.valHidden, ph: h2.ph }));
  check('history never merges Valorant matches into League mode', !h2.cards.some((c) => /Ascent|Bind|Haven|Lotus|Jett|Reyna|Sova/.test(c.map + ' ' + c.sub)) && !h2.cards.some((c) => /Mate|You#val/.test(c.sub)), JSON.stringify(h2.cards.map((c) => c.map + '|' + c.sub)).slice(0, 300));
  check('history cards carry Brawl, Arena and TFT games too', h2.cards.some((c) => c.map === 'Brawl' && /Butcher's Bridge/.test(c.sub)) && h2.cards.some((c) => c.map === 'Arena' && /Rings of Wuju/.test(c.sub)) && h2.cards.some((c) => c.map === 'Teamfight Tactics'), JSON.stringify(h2.cards.map((c) => c.map + '|' + c.sub)));
  check('history smart filters are League only (Valorant options removed from the list)', h2.smart.join('|') === 'Smart filter|Wins|Losses|Starred|Tagged|This week|With a friend|Big carry games (8+ kills, 3.0+ KDA)|Last 30 days', JSON.stringify(h2.smart));
  check('history filters are League worded, Valorant picks hidden', h2.queueFirst === 'Queue' && h2.queueOpts.includes('ARAM: Mayhem') && h2.queueOpts.includes('Brawl') && h2.queueOpts.includes('Arena') && h2.champFirst === 'Champion' && !h2.modeShown && !h2.actShown && h2.smart.includes('Wins') && h2.smart.includes('Big carry games (8+ kills, 3.0+ KDA)') && !h2.smart.some((t) => /15\+ kills|K\/D|13-11|HS|aim/i.test(t)), JSON.stringify({ q: h2.queueOpts, c: h2.champFirst, smart: h2.smart }));

  // Sitting on History across a 5 s state poll must not rebuild the rows.
  await page.evaluate(() => { window.__r0 = document.querySelector('#recent .game'); });
  await page.waitForTimeout(6300);
  const still = await page.evaluate(() => ({ same: !!window.__r0 && window.__r0 === document.querySelector('#recent .game'), n: document.querySelectorAll('#recent .game').length }));
  check('history sits still across the 5 s poll (rows keep their DOM nodes)', still.same && still.n >= 1, JSON.stringify(still));

  // Opening a card expands Valvet's own details: the player board with KDA.
  await page.evaluate(() => { const b = document.querySelector('#recent .game .match'); if (b) b.click(); });
  await page.waitForTimeout(450);
  const hd = await page.evaluate(() => {
    const d = document.querySelector('#recent .game.expanded .game-details');
    return d ? { open: true, heads: [...d.querySelectorAll('.boardline.head span')].map((n) => clean(n.textContent)), rows: d.querySelectorAll('.boardline:not(.head)').length, text: clean(d.textContent).slice(0, 900), faces: d.querySelectorAll('.boardline:not(.head) img').length } : { open: false };
  });
  check('history card opens Valvet\'s own details board with champion faces', hd.open && hd.rows === 4 && hd.faces === 4 && hd.heads.includes('KDA') && /Mira/.test(hd.text) && /Kai/.test(hd.text), JSON.stringify(hd).slice(0, 260));

  // Smart filter and queue filter act on the League games through Valvet's code.
  await page.evaluate(() => { const sm = document.getElementById('hist-smart'); sm.value = 'losses'; sm.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(450);
  const hLoss = await page.evaluate(() => ({ n: document.querySelectorAll('#recent .game').length, wl: [...document.querySelectorAll('#recent .game .wl')].map((n) => clean(n.textContent)) }));
  check('smart filter narrows League history (losses)', hLoss.n >= 1 && hLoss.wl.every((t) => t === 'Loss'), JSON.stringify(hLoss));
  const hClear = await page.evaluate(() => {
    const s = document.getElementById('hist-smart'), c = document.getElementById('hist-smart-clear');
    const before = { shown: !c.hidden, display: getComputedStyle(c).display, on: s.classList.contains('on'), value: s.value };
    c.click();
    return before;
  });
  await page.waitForTimeout(450);
  const hAfter = await page.evaluate(() => {
    const s = document.getElementById('hist-smart'), c = document.getElementById('hist-smart-clear');
    return { hidden: c.hidden, value: s.value, on: s.classList.contains('on'), stored: localStorage.getItem('valvet-hist-smart') || '', n: document.querySelectorAll('#recent .game').length, opts: s.options.length, first: s.options[0].textContent };
  });
  check('history smart filter can be switched off again with Clear filter (and the dropdown has its Smart filter option back)', hClear.shown && hClear.display !== 'none' && hClear.on && hClear.value === 'losses' && hAfter.hidden && hAfter.value === '' && !hAfter.on && hAfter.stored === '' && hAfter.n === 5 && hAfter.first === 'Smart filter' && hAfter.opts === 9, JSON.stringify({ hClear, hAfter }).slice(0, 360));
  await page.evaluate(() => { const sm = document.getElementById('hist-smart'); sm.value = ''; sm.dispatchEvent(new Event('change', { bubbles: true })); const sel = [...document.querySelectorAll('#hist-picks select')].find((s) => /queue/i.test(s.getAttribute('aria-label') || '')); sel.value = 'Arena'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(450);
  const hArena = await page.evaluate(() => [...document.querySelectorAll('#recent .game .mapname')].map((n) => n.textContent));
  check('queue filter narrows League history (Arena)', hArena.length === 1 && hArena[0] === 'Arena', JSON.stringify(hArena));
  await page.evaluate(() => { const sel = [...document.querySelectorAll('#hist-picks select')].find((s) => /queue/i.test(s.getAttribute('aria-label') || '')); sel.value = ''; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(350);

  const qu2 = await tabText('queues', 700);
  check('queues is Valvet\'s own pane, not the old bespoke list', qu2.shown && !/lol-queue/.test(qu2.html) && /duo-card|duo-empty|No Riot friends/.test(qu2.html), qu2.text.slice(0, 160));
  check('queues lists League duos only, no Valorant partners or maps', !/Mate1|Mate2|Ascent|Omen|Jett/.test(qu2.text) && /Kai/.test(qu2.text), qu2.text.slice(0, 240));

  const bl = await tabText('builds', 1200);
  bl.noLineups = await page.evaluate(() => !document.getElementById('loltab-lineups') && !document.getElementById('loltab-builds').hidden);
  const blDom = await page.evaluate(() => {
    const pane = document.getElementById('pane-lol-builds');
    return {
      mode: (document.getElementById('lol-build-mode') || {}).value || '',
      modes: [...((document.getElementById('lol-build-mode') || {}).options || [])].map((o) => o.textContent),
      posHidden: !!(document.getElementById('lol-build-pos') || {}).hidden,
      picked: clean((document.getElementById('lol-build-picked') || {}).textContent || ''),
      cards: pane.querySelectorAll('.lol-build-card').length,
      text: clean(pane.textContent),
      augs: [...pane.querySelectorAll('.lol-aug')].map((n) => clean(n.textContent)),
      go: clean((pane.querySelector('.lol-builds-go') || {}).textContent || ''),
      blitzIframe: pane.querySelectorAll('iframe').length,
    };
  });
  check('builds: in-app Blitz builds pane with champion search and mode dropdown (Mayhem default)', bl.shown && bl.noLineups && /Champion builds/.test(bl.text) && blDom.mode === 'mayhem' && blDom.modes.join('|') === 'ARAM Mayhem|ARAM|Ranked Solo/Duo|URF' && blDom.posHidden && /Ahri/.test(blDom.picked) && blDom.cards === 1 && /Ahri · ARAM Mayhem/.test(blDom.text) && blDom.blitzIframe === 0, JSON.stringify(blDom).slice(0, 420));
  check('builds: rows show items, win/pick rates, spells and skill order, and Mayhem hides runes', /53\.1%/.test(blDom.text) && /72\.3%/.test(blDom.text) && /Starting items/.test(blDom.text) && /Core build/.test(blDom.text) && /Liandry's Torment/.test(blDom.text) && !/Dark Harvest/.test(blDom.text) && !/Runes/.test(blDom.text) && /Flash/.test(blDom.text) && /Mark/.test(blDom.text) && /Skill order/.test(blDom.text) && /Situational/.test(blDom.text), blDom.text.slice(0, 260));
  check('builds: ARAM Mayhem tab shows recommended augments (collapsed) and weapons, expandable to all', /ARAM Mayhem/.test(blDom.text) && /Weapons of Destiny/.test(blDom.text) && /Augments/.test(blDom.text) && /Recommended augments/.test(blDom.text) && /Show all 2 augments/.test(blDom.text), blDom.text.slice(0, 260));
  check('builds: Mayhem augment cards are clean and the expand toggle shows tier filters and search', blDom.augs.length === 2 && /BEES!!!/.test(blDom.augs[0]) && /Primal Fury/.test(blDom.augs[1]) && /Cleansed for display/.test(blDom.augs[0]) && !/%i:/.test(blDom.augs[0]), JSON.stringify(blDom.augs).slice(0, 260));
  const blExp = await page.evaluate(async () => {
    const toggle = document.getElementById('lol-aug-toggle');
    if (!toggle) return { ok: false };
    toggle.click();
    await new Promise((r) => setTimeout(r, 80));
    const pane = document.getElementById('pane-lol-builds');
    const open = { filters: pane.querySelectorAll('.lol-aug-filter').length, search: !!document.getElementById('lol-aug-search'), label: clean((document.getElementById('lol-aug-toggle') || {}).textContent || ''), augs: pane.querySelectorAll('.lol-aug').length };
    document.getElementById('lol-aug-toggle').click();
    await new Promise((r) => setTimeout(r, 80));
    return Object.assign(open, { closedLabel: clean((document.getElementById('lol-aug-toggle') || {}).textContent || '') });
  });
  check('builds: ARAM Mayhem augment list expands to tier filters + search and collapses back to recommended', blExp.filters === 3 && blExp.search && blExp.augs === 2 && /Show all 2 augments/.test(blExp.closedLabel), JSON.stringify(blExp));
  opens.length = 0;
  await page.evaluate(() => document.querySelector('#pane-lol-builds .lol-builds-go').click());
  await page.waitForTimeout(350);
  check('builds: the open button sends the ARAM Mayhem page to the browser', opens.length === 1 && opens[0] === 'https://blitz.gg/lol/champions/Ahri/aram-mayhem', JSON.stringify(opens));
  // Champion search: pick Ashe from the suggestions.
  await page.evaluate(() => { const i = document.getElementById('lol-build-query'); i.value = 'ash'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(300);
  const blHit = await page.evaluate(() => ({ hits: [...document.querySelectorAll('#lol-build-suggest .lol-build-hit')].map((n) => clean(n.querySelector('b').textContent)) }));
  check('builds: champion search suggests matching champions', blHit.hits.join('|') === 'Ashe', JSON.stringify(blHit));
  await page.evaluate(() => document.querySelector('#lol-build-suggest .lol-build-hit').click());
  await page.waitForTimeout(900);
  const blAshe = await page.evaluate(() => ({ picked: clean((document.getElementById('lol-build-picked') || {}).textContent || ''), text: clean(document.getElementById('pane-lol-builds').textContent), q: (document.getElementById('lol-build-query') || {}).value || '' }));
  check('builds: picking a suggestion loads that champion\'s Mayhem build', /Ashe/.test(blAshe.picked) && /Ashe · ARAM Mayhem/.test(blAshe.text) && blAshe.q === '', blAshe.text.slice(0, 200));
  // Mode switch: Ranked Solo/Duo shows the role dropdown and changes the request.
  await page.evaluate(() => { const m = document.getElementById('lol-build-mode'); m.value = 'solo'; m.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(900);
  const blSolo = await page.evaluate(() => ({ posHidden: !!(document.getElementById('lol-build-pos') || {}).hidden, text: clean(document.getElementById('pane-lol-builds').textContent), pick: (document.getElementById('lol-build-mode') || {}).value }));
  check('builds: Ranked Solo/Duo mode shows the role picker and ranked rows', blSolo.pick === 'solo' && !blSolo.posHidden && /Ranked Solo\/Duo/.test(blSolo.text) && /Platinum\+/.test(blSolo.text) && !/Weapons of Destiny/.test(blSolo.text), blSolo.text.slice(0, 260));
  opens.length = 0;
  await page.evaluate(() => document.querySelector('#pane-lol-builds .lol-builds-go').click());
  await page.waitForTimeout(300);
  check('builds: ranked open button points at the champion\'s build page', opens.length === 1 && opens[0] === 'https://blitz.gg/lol/champions/Ashe/build', JSON.stringify(opens));
  await page.evaluate(() => { const m = document.getElementById('lol-build-mode'); m.value = 'mayhem'; m.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(600);

  await page.evaluate(() => document.getElementById('loltab-live').click()); await page.waitForTimeout(900);
  const lv2 = await page.evaluate(() => {
    const box = document.querySelector('#pane-live.match #board .lol-cs-extra');
    const b = box ? box.querySelector('.lol-build') : null;
    return { text: clean(document.getElementById('pane-live').textContent), build: clean(b ? b.textContent : ''), hasCard: !!(box && /Recommended items/.test(box.textContent)) };
  });
  check('champ select: Pick helper shows a Can leave hint and no Recommended items card', !lv2.hasCard && /Pick helper/.test(lv2.text) && /Can leave/.test(lv2.text) && !/Recommended items/.test(lv2.text) && /no LP/.test(lv2.text), lv2.text.slice(0, 260));

  // League open, no game running: the Live tab shows Valvet's own waiting card
  // (cat, sweep, four pips, "Waiting for a live game") and nothing of the setup card.
  idleNow = true;
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(900);
  const idl = await page.evaluate(() => {
    const wait = document.querySelector('#pane-live > .wait');
    const sub = document.getElementById('wait-sub');
    return {
      wait: !!wait && !wait.hidden && !wait.classList.contains('riot'),
      gif: !!(wait && wait.querySelector('.wait-cat img[src="/wait.gif"]')),
      pips: wait ? wait.querySelectorAll('.wait-pips i').length : 0, scan: !!(wait && wait.querySelector('.wait-scan')),
      h1: clean((wait && wait.querySelector('h1') || {}).textContent || ''),
      askHidden: document.getElementById('riot-ask').hidden, sub: clean(sub ? sub.textContent : ''), subHidden: !sub || sub.hidden,
      match: document.getElementById('pane-live').classList.contains('match'), status: document.getElementById('status').hidden,
    };
  });
  check('idle League Live shows Valvet\'s waiting-for-a-live-game scene', idl.wait && idl.gif && idl.scan && idl.pips === 4 && idl.h1 === 'Waiting for a live game' && idl.askHidden && !idl.subHidden && /League/.test(idl.sub) && !idl.match && idl.status, JSON.stringify(idl));
  idleNow = false;

  closedNow = true;
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(800);
  const shut = await page.evaluate(() => {
    const wait = document.getElementById('wait'), ask = document.getElementById('riot-ask'), note = document.getElementById('lol-client-note');
    return {
      waitShown: !wait.hidden, sceneShown: !document.querySelector('#wait .wait-scene').hidden,
      riot: wait.classList.contains('riot'), askShown: !ask.hidden,
      note: clean(note ? note.textContent : ''), noteShown: !!(note && !note.hidden),
      h1: clean(wait.querySelector('h1').textContent),
    };
  });
  check('closed client keeps the waiting scene with a small League client note (no setup card)', shut.waitShown && shut.sceneShown && !shut.riot && !shut.askShown && shut.noteShown && shut.note === 'League client is not open' && shut.h1 === 'Waiting for a live game', JSON.stringify(shut));

  // Only the Riot Client open: friends, presence and your own lobby card work without League.
  riotNow = true;
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(900);
  const rl0 = await page.evaluate(() => {
    const title = document.getElementById('party-title'), party = document.getElementById('party');
    return { title: clean(title.textContent), cards: [...party.querySelectorAll('.pcard')].map((n) => clean(n.textContent)), tit: [...party.querySelectorAll('.pcard b')].map((n) => n.title) };
  });
  check('Lobby shows you from the Riot Client when the League client is closed', /Your lobby/.test(rl0.title) && rl0.cards.length === 1 && /Mira/.test(rl0.cards[0]) && /Online/.test(rl0.cards[0]), JSON.stringify(rl0));
  await page.evaluate(() => window.LOLVET.show('friends')); await page.waitForTimeout(600);
  const rf = await page.evaluate(() => ({ text: clean(document.getElementById('pane-friends').textContent), rows: document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard').length, titles: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard b')].map((n) => n.title), shown: !document.getElementById('pane-friends').hidden }));
  check('Riot Client alone fills Friends without the League client', rf.shown && rf.rows === 2 && rf.titles.includes('Kai#mid') && /In game/.test(rf.text) && /Ranked Solo · Ahri/.test(rf.text) && !/League client is not open/.test(rf.text), rf.text.slice(0, 260));
  await page.evaluate(() => window.LOLVET.show('seen')); await page.waitForTimeout(700);
  const rs = await page.evaluate(() => {
    const p = document.getElementById('pane-seen');
    const t = clean(p.textContent);
    return { shown: !p.hidden, text: t.slice(0, 500), rightNow: /Right now/.test(t), err: /Could not refresh client presence/.test(t), orbs: [...p.querySelectorAll('.seen-split .now .seen-orb')].map((n) => clean(n.textContent)), updated: /Client presence updated/.test(t) };
  });
  check('Riot-only Seen shows Right now with your own card, no refresh error', rs.shown && rs.rightNow && rs.updated && !rs.err && rs.orbs.length === 3 && rs.orbs.some((c) => c.includes('MiraNowRiot Client')) && rs.orbs.some((c) => c.includes('KaiNowLeague')), JSON.stringify(rs).slice(0, 420));
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(900);
  const rl = await page.evaluate(() => {
    const wait = document.getElementById('wait'), ask = document.getElementById('riot-ask'), note = document.getElementById('lol-client-note');
    return {
      waitShown: !wait.hidden, sceneShown: !document.querySelector('#wait .wait-scene').hidden,
      riot: wait.classList.contains('riot'), askShown: !ask.hidden,
      note: clean(note ? note.textContent : ''), noteShown: !!(note && !note.hidden),
      h1: clean(wait.querySelector('h1').textContent),
    };
  });
  check('Riot-only Live keeps the waiting scene with the small League client note', rl.waitShown && rl.sceneShown && !rl.riot && !rl.askShown && rl.noteShown && rl.note === 'League client is not open' && rl.h1 === 'Waiting for a live game', JSON.stringify(rl));
  riotNow = false; closedNow = false;

  // League dev simulators (Settings > Developer): fake League states, exit restores the real read.
  await page.evaluate(() => document.getElementById('tab-settings').click()); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('#lol-sim-grid button[data-sim="lol-select"]').click());
  await page.waitForTimeout(500);
  await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(500);
  const simSel = await page.evaluate(() => ({ key: window.LOLVET.simKey(), on: !!document.querySelector('#lol-sim-grid button[data-sim="lol-select"].on'), exit: !document.getElementById('sim-exit').hidden, text: clean(document.getElementById('pane-live').textContent) }));
  check('simulator: champion select shows a fake League pick phase', simSel.key === 'lol-select' && simSel.on && simSel.exit && /SimTester/.test(simSel.text) && /Champion select/.test(simSel.text) && /Pick helper/.test(simSel.text) && /Can leave/.test(simSel.text) && !/Recommended items/.test(simSel.text), JSON.stringify({ key: simSel.key, on: simSel.on, exit: simSel.exit }) + simSel.text.slice(0, 160));
  await page.evaluate(() => document.querySelector('#lol-sim-grid button[data-sim="lol-live"]').click());
  await page.waitForTimeout(500);
  const simLive = await page.evaluate(() => {
    const pane = document.getElementById('pane-live');
    const board = document.getElementById('board');
    const bench = board.querySelector(':scope > .lol-live-bench');
    const firstTeam = board.querySelector(':scope > .grid');
    return { text: clean(pane.textContent), boardText: clean(board.textContent), rowNodes: [...board.querySelectorAll('.team')].map((team) => ({ text: clean(team.textContent), leaves: [...team.querySelectorAll('*')].filter((node) => !node.children.length && clean(node.textContent)).map((node) => ({ className: String(node.className || ''), text: clean(node.textContent) })).slice(0, 32) })), match: pane.classList.contains('match'), phase: clean(document.getElementById('phase').textContent), score: clean(document.getElementById('score').textContent), teams: [...pane.querySelectorAll('#board .team .eyebrow')].map((n) => clean(n.textContent)),
      bench: bench ? clean(bench.textContent) : '', benchChips: bench ? [...bench.querySelectorAll('.lol-bench-chip')].map((n) => n.title) : [], benchIcons: bench ? bench.querySelectorAll('.lol-bench-chip img.lol-bench-icon').length : 0, benchFirst: !!(bench && firstTeam && (bench.compareDocumentPosition(firstTeam) & Node.DOCUMENT_POSITION_FOLLOWING)) };
  });
  check('simulator: live Mayhem game shows the live scoreboard', simLive.match && /In game/.test(simLive.phase) && /Howling Abyss/.test(simLive.text) && /ARAM: Mayhem/.test(simLive.text) && simLive.teams.join('|') === 'Your side|Enemy' && /18/.test(simLive.score) && /12/.test(simLive.score) && /SimTester/.test(simLive.text) && /Ahri/.test(simLive.text), JSON.stringify({ phase: simLive.phase, teams: simLive.teams, score: simLive.score }) + simLive.text.slice(0, 160));
  const liveRankBadges = simLive.rowNodes.flatMap((team) => team.leaves.filter((leaf) => leaf.className === 'hrank').map((leaf) => leaf.text));
  const livePartyBadges = simLive.rowNodes.flatMap((team) => team.leaves.filter((leaf) => leaf.className.split(/\s+/).includes('squad')).map((leaf) => leaf.text));
  check('simulator: live Mayhem scoreboard shows League rank and party grouping badges', liveRankBadges.includes('Plat II') && liveRankBadges.includes('Gold II') && livePartyBadges.filter((badge) => badge === 'PA').length === 2, JSON.stringify({ ranks: liveRankBadges, parties: livePartyBadges }));
  check('simulator: ARAM Mayhem live game puts the bench strip above the players and marks it Can leave', /Bench · 5/.test(simLive.bench) && simLive.benchChips.length === 5 && simLive.benchChips.includes('Ashe') && simLive.benchChips.includes('Yasuo') && simLive.benchIcons === 5 && simLive.benchFirst && /Can leave/.test(simLive.phase) && /no LP/.test(simLive.phase), JSON.stringify({ bench: simLive.bench, chips: simLive.benchChips, icons: simLive.benchIcons, first: simLive.benchFirst, phase: simLive.phase }));
  await page.evaluate(() => document.querySelector('#lol-sim-grid button[data-sim="lol-friends"]').click());
  await page.waitForTimeout(500);
  await page.evaluate(() => window.LOLVET.show('friends')); await page.waitForTimeout(500);
  const simFr = await page.evaluate(() => ({ pills: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) .pcard .pill')].map((n) => clean(n.textContent)), all: [...document.querySelectorAll('#pane-friends .pcard .pill')].map((n) => clean(n.textContent)), text: clean(document.getElementById('pane-friends').textContent), bands: [...document.querySelectorAll('#pane-friends .desk-card:not([hidden]) h2')].map((n) => clean(n.textContent)) }));
  check('simulator: friend states are each their own pill (Mobile, AFK, select, queue, lobby), League band on top and Valorant friends shown below', ['In game', 'In champ select', 'In queue', 'In lobby', 'AFK'].every((x) => simFr.pills.includes(x)) && simFr.all.includes('Mobile') && simFr.pills.includes('In Valorant') && /^League · 6/.test(simFr.bands[0]) && simFr.bands.some((b) => /^Valorant · 1 online$/.test(b)) && simFr.bands.some((b) => /^Riot Mobile · 1/.test(b)) && /Mobile Mia/.test(simFr.text), JSON.stringify(simFr.pills) + ' | ' + JSON.stringify(simFr.bands));
  // More simulator scenarios: ranked Rift, Arena, reconnecting, new account, high-rank climb.
  const simClick = async (key) => { await page.evaluate((k) => { const b = document.querySelector('#lol-sim-grid button[data-sim="' + k + '"]'); if (b) b.click(); }, key); await page.waitForTimeout(500); };
  const simButtons = await page.evaluate(() => [...document.querySelectorAll('#lol-sim-grid button[data-sim^="lol-"]')].map((b) => b.dataset.sim));
  check('simulator: dev settings list every LOLVET scenario', ['lol-select', 'lol-live', 'lol-friends', 'lol-closed', 'lol-lobby', 'lol-rift', 'lol-arena', 'lol-reconnect', 'lol-new', 'lol-climb'].every((k) => simButtons.includes(k)) && simButtons.length === 10, simButtons.join(','));
  await simClick('lol-rift'); await page.evaluate(() => window.LOLVET.show('live')); await page.waitForTimeout(500);
  const simRift = await page.evaluate(() => {
    const pane = document.getElementById('pane-live'), t = (id) => clean((document.getElementById(id) || {}).textContent || '');
    return { mode: t('mode'), map: t('map'), phase: t('phase'), score: t('score'), text: clean(pane.textContent), teams: [...pane.querySelectorAll('#board .team .eyebrow')].map((n) => clean(n.textContent)) };
  });
  check('simulator: ranked Rift game shows Summoner\'s Rift, its queue, both teams and the 17–11 score', /Ranked Solo\/Duo/.test(simRift.mode) && /Summoner's Rift/.test(simRift.map) && /In game/.test(simRift.phase) && /17/.test(simRift.score) && /11/.test(simRift.score) && simRift.teams.join('|') === 'Your side|Enemy' && /SimTester/.test(simRift.text) && /Yasuo/.test(simRift.text) && /Ally 5/.test(simRift.text) && /Enemy 5/.test(simRift.text), JSON.stringify({ m: simRift.mode, map: simRift.map, ph: simRift.phase, sc: simRift.score, teams: simRift.teams }));
  check('simulator: ranked Rift game shows no Can leave hint and no bench strip', !/Can leave/.test(simRift.phase) && !/Bench ·/.test(simRift.text), simRift.phase);
  await simClick('lol-arena'); await page.waitForTimeout(500);
  const simArena = await page.evaluate(() => {
    const pane = document.getElementById('pane-live'), t = (id) => clean((document.getElementById(id) || {}).textContent || '');
    return { mode: t('mode'), map: t('map'), phase: t('phase'), score: t('score'), text: clean(pane.textContent) };
  });
  check('simulator: Arena game shows The Arena and its round score', /Arena/.test(simArena.mode) && /The Arena/.test(simArena.map) && /In game/.test(simArena.phase) && /2/.test(simArena.score) && /1/.test(simArena.score) && /Player A2/.test(simArena.text) && /Player B2/.test(simArena.text) && /SimTester/.test(simArena.text), JSON.stringify({ m: simArena.mode, map: simArena.map, sc: simArena.score }));
  await simClick('lol-reconnect'); await page.waitForTimeout(500);
  const simRec = await page.evaluate(() => {
    const pane = document.getElementById('pane-live'), t = (id) => clean((document.getElementById(id) || {}).textContent || '');
    return { mode: t('mode'), map: t('map'), phase: t('phase'), text: clean(pane.textContent), teams: [...pane.querySelectorAll('#board .team .eyebrow')].map((n) => clean(n.textContent)) };
  });
  check('simulator: reconnecting keeps both teams on the board while the live feed is not answering', /Ranked Solo\/Duo/.test(simRec.mode) && /Summoner's Rift/.test(simRec.map) && simRec.teams.join('|') === 'Your side|Enemy' && /SimTester/.test(simRec.text) && /Ally 2/.test(simRec.text) && /Enemy 1/.test(simRec.text) && /Enemy 2/.test(simRec.text), JSON.stringify({ m: simRec.mode, ph: simRec.phase, teams: simRec.teams }));
  await simClick('lol-new'); await page.evaluate(() => window.LOLVET.show('history')); await page.waitForTimeout(600);
  const simNew = await page.evaluate(() => { const p = document.getElementById('pane-history'); return { shown: !p.hidden, empty: /No[^.]{0,40}games|No saved|No League|No matches/i.test(clean(p.textContent)) || !!p.querySelector('.empty'), rows: p.querySelectorAll('.match, .game').length, text: clean(p.textContent).slice(0, 400) }; });
  await page.evaluate(() => window.LOLVET.show('profile')); await page.waitForTimeout(600);
  const simNewP = await page.evaluate(() => {
    const r = document.getElementById('profile');
    return { text: clean(r.textContent).slice(0, 400), unranked: !!r.querySelector('.lp-unranked'), name: clean((r.querySelector('.lp-id h2') || {}).textContent || ''), boxes: r.querySelectorAll('.lp-box').length, overflow: r.scrollWidth > r.clientWidth + 1 };
  });
  check('simulator: new account shows empty History and an unranked profile with no stat boxes', simNew.shown && simNew.empty && simNew.rows === 0 && simNewP.name === 'Fresh #new' && simNewP.unranked && /Unranked/.test(simNewP.text) && simNewP.boxes === 0 && !simNewP.overflow, JSON.stringify({ h: simNew.text.slice(0, 140), n: simNewP.name, u: simNewP.unranked, b: simNewP.boxes }));
  await simClick('lol-climb'); await page.evaluate(() => window.LOLVET.show('profile')); await page.waitForTimeout(800);
  const simClimb = await page.evaluate(() => {
    const r = document.getElementById('profile');
    return { tier: clean((r.querySelector('.lp-hero-tier') || {}).textContent || ''), text: clean(r.textContent), img: !!r.querySelector('.lp-ava-img'), lpRows: r.querySelectorAll('.lp-lp-delta').length, rankRows: r.querySelectorAll('.lp-row-rank').length, champs: [...r.querySelectorAll('.lp-box-mastery .lp-row b')].map((n) => clean(n.textContent)), hot: [...r.querySelectorAll('.lp-row-rank em')].map((n) => clean(n.textContent)), overflow: r.scrollWidth > r.clientWidth + 1 };
  });
  check('simulator: high-rank climb shows Diamond I 97 LP, both queues, the mastery list and the LP log', /Diamond I 97 LP/.test(simClimb.tier) && /Solo\/Duo/.test(simClimb.tier) && /Flex 5v5/.test(simClimb.tier) && simClimb.rankRows === 2 && simClimb.lpRows === 3 && /\+21 LP/.test(simClimb.text) && /-18 LP/.test(simClimb.text) && simClimb.champs.join('|') === 'Ahri|Ornn|Ashe' && /S\+/.test(simClimb.text) && simClimb.img && !simClimb.overflow, JSON.stringify({ tier: simClimb.tier, rankRows: simClimb.rankRows, lpRows: simClimb.lpRows, champs: simClimb.champs, img: simClimb.img, overflow: simClimb.overflow }));
  await page.evaluate(() => document.getElementById('sim-exit').click());
  await page.waitForTimeout(500);
  const simOff = await page.evaluate(() => ({ key: window.LOLVET.simKey(), exit: document.getElementById('sim-exit').hidden, on: document.querySelectorAll('#lol-sim-grid button.on').length }));
  check('simulator: Exit simulator puts the real League read back', simOff.key === '' && simOff.exit && simOff.on === 0, JSON.stringify(simOff));
  check('no page errors', errors.length === 0, errors.join('; ').slice(0, 300));
  await browser.close();
  summary();
})().catch((e) => { console.error('PROBE CRASH', e); process.exit(1); });
