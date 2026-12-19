// Shared mock-data factory for the UI regression probes.
// Copied verbatim from the original probe factory (artifacts/test-full.cjs) so
// mkState / historyRows / rr / mkMatch keep identical behaviour.
'use strict';

const now = Date.now();
const day = 86400000;
const YOU = 'you-puuid';
const maps = ['Ascent', 'Bind', 'Haven', 'Lotus'];
function mkMatch(i, o = {}) {
  // Matches without an explicit ts sit on earlier days, never on "today":
  // historyRows adds today's three games explicitly via baseToday, and a
  // default anchored only 3 hours back spilled into today whenever a probe
  // ran in the evening.
  const ts = o.ts || (now - 24 * 3600000 - i * 3 * 3600000 - 60000);
  const won = o.won != null ? o.won : i % 3 !== 0;
  const players = [
    { name: 'You', tag: 'val', puuid: YOU, agent: o.agent || ['Jett', 'Reyna', 'Jett', 'Sova'][i % 4], team: 'Attackers', you: true, kills: String(o.kills != null ? o.kills : 18 + (i % 5)), deaths: String(o.deaths != null ? o.deaths : 12), assists: '4', hs: (o.hs != null ? o.hs : [28, 18, 34, 22][i % 4]) + '%', acs: '240', body: '55%', legs: '10%' },
    { name: 'Mate1', tag: 'one', puuid: 'mate-1', agent: 'Sova', team: 'Attackers', kills: '14', deaths: '11' },
    { name: 'Mate2', tag: 'two', puuid: 'mate-2', agent: 'Omen', team: 'Attackers', kills: '10', deaths: '13' },
  ];
  for (let k = 0; k < 5; k++) players.push({ name: 'Foe' + k, tag: 'e' + k, puuid: 'foe-' + k, agent: ['Reyna', 'Cypher', 'Raze', 'Sage', 'Neon'][k], team: 'Defenders', kills: String(8 + k), deaths: '14' });
  const rounds = [];
  const total = won ? 22 : 20;
  for (let n = 1; n <= total; n++) {
    const side = n <= 12 ? 'Attackers' : 'Defenders';
    const youWon = n % 2 === 0 ? won : !won;
    rounds.push({ n, side, won: youWon, you: youWon, team: side === 'Attackers' ? 'Attackers' : 'Defenders' });
  }
  const edges = [
    { round: 1, kid: YOU, vid: 'foe-0', killer: 'You', victim: 'Foe0', first: true, head: true },
    { round: 2, kid: 'foe-1', vid: YOU, killer: 'Foe1', victim: 'You', first: true, head: false },
    { round: 3, kid: YOU, vid: 'foe-2', killer: 'You', victim: 'Foe2', first: true, head: false },
  ];
  return {
    id: 'match-' + i + '-00000000000000000000000000000', started: ts, when: new Date(ts).toISOString(),
    map: o.map || maps[i % 4], mode: 'Competitive', agent: players[0].agent, score1: won ? 13 : 9, score2: won ? 9 : 13,
    team1: 'Attackers', team2: 'Defenders', won, players, rounds, edges,
  };
}
const midnight = new Date(); midnight.setHours(0, 1, 0, 0);
const baseToday = Math.max(midnight.getTime() + 1000, now - 3 * 3600000);
const spanToday = Math.max(0, Math.min(60000, Math.floor((now - baseToday) / 3)));
const historyRows = [
  mkMatch(0, { ts: baseToday + 2 * spanToday, won: false, kills: 12, deaths: 15 }),
  mkMatch(1, { ts: baseToday + spanToday, won: false, kills: 20, deaths: 8 }),
  mkMatch(2, { ts: baseToday, won: false, kills: 11, deaths: 14 }),
  mkMatch(3, { won: true, kills: 26, deaths: 9 }), mkMatch(4, { won: true }), mkMatch(5, { won: false }),
  mkMatch(6, { won: true }), mkMatch(7, { won: true }), mkMatch(8, { won: false }), mkMatch(9, { won: true }),
  mkMatch(10, { won: true, hs: 40 }), mkMatch(11, { won: true }),
];
const rr = { week: 44, points: [
  { tier: 20, rr: 40, rank: 'Ascendant 2', when: now - 5 * day, earned: 18, id: 'a' },
  { tier: 20, rr: 64, rank: 'Ascendant 2', when: now - 4 * 3600000, earned: 24, id: 'b' },
  { tier: 20, rr: 55, rank: 'Ascendant 2', when: now - 2 * 3600000, earned: -9, id: 'c' },
] };
function mkState(phase) {
  const ingame = phase === 'In game';
  return {
    ok: true, phase, map: 'Ascent', mode: 'Competitive', queue: 'Competitive', server: 'Frankfurt', score1: ingame ? 3 : 0, score2: 1, team1: 'Attackers', team2: 'Defenders',
    players: [
      { name: 'You', tag: 'val', puuid: YOU, agent: 'Jett', team: 'Attackers', you: true, kills: ingame ? '6' : '', deaths: ingame ? '2' : '', rank: 'Ascendant 2', level: 120, locked: true },
      { name: 'Mate1', tag: 'one', puuid: 'mate-1', agent: 'Sova', team: 'Attackers', kills: '5', deaths: '3' },
      { name: 'Mate2', tag: 'two', puuid: 'mate-2', agent: ingame ? 'Omen' : 'Picking', team: 'Attackers', kills: '3', deaths: '4' },
      { name: 'Foe0', tag: 'e0', puuid: 'foe-0', agent: 'Reyna', team: 'Defenders', kills: ingame ? '9' : '', deaths: ingame ? '4' : '' },
      { name: 'Foe1', tag: 'e1', puuid: 'foe-1', agent: ingame ? 'Cypher' : 'Picking', team: 'Defenders' },
    ],
    party: [], friends: [{ name: 'Mate1', tag: 'one', puuid: 'mate-1', state: 'online' }, { name: 'Mate2', tag: 'two', puuid: 'mate-2', state: 'online' }], friendIds: ['mate-1', 'mate-2'], recent: [], store: {}, diagnostics: {}, readAt: new Date().toISOString(),
  };
}

module.exports = { mkState, historyRows, rr, mkMatch };
