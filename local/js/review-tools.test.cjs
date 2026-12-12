const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync(require.resolve("./08-review.js"), "utf8");
const tools = {};
vm.createContext(tools);
vm.runInContext(source, tools);

test("scrim CSV parser preserves quoted commas and validates aggregate rounds", () => {
  const rows = tools.reviewParseScrims([
    "date,map,attack_won,attack_total,defense_won,defense_total,pistol_won,pistol_total,postplant_won,postplant_total",
    '2026-03-01,"Lotus, Night",4,6,5,7,1,2,3,5',
  ].join("\r\n"), "scrims.csv");

  assert.equal(rows.length, 1);
  assert.equal(rows[0].map, "Lotus, Night");
  assert.equal(rows[0].attackWon, 4);
  assert.equal(rows[0].defenseTotal, 7);
  assert.equal(tools.reviewInt("4rounds", 0, 60), null);
  assert.throws(() => tools.reviewParseScrims([
    "date,map,attack_won,attack_total,defense_won,defense_total,pistol_won,pistol_total,postplant_won,postplant_total",
    '2026-03-01,"Lotus"x,4,6,5,7,1,2,3,5',
  ].join("\n"), "scrims.csv"), /closing quote/);
});

test("scrim imports reject invalid rows and retain no identity columns", () => {
  const json = JSON.stringify({
    matches: [{
      date: "2026-03-01",
      map: "Ascent",
      attackWon: 4,
      attackTotal: 6,
      defenseWon: 5,
      defenseTotal: 7,
      pistolWon: 1,
      pistolTotal: 2,
      postplantWon: 3,
      postplantTotal: 5,
      playerName: "must not be retained",
      puuid: "must not be retained",
    }],
  });
  const rows = tools.reviewParseScrims(json, "scrims.json");
  assert.equal(rows[0].map, "Ascent");
  assert.equal("playerName" in rows[0], false);
  assert.equal("puuid" in rows[0], false);

  const invalid = JSON.stringify([{
    date: "2026-03-01",
    map: "Ascent",
    attackWon: 8,
    attackTotal: 6,
    defenseWon: 1,
    defenseTotal: 2,
    pistolWon: 0,
    pistolTotal: 0,
    postplantWon: 0,
    postplantTotal: 0,
  }]);
  assert.equal(tools.reviewParseScrims(invalid, "scrims.json")[0], null);
});

test("match export is a whitelisted personal summary", () => {
  assert.equal(tools.reviewCSVCell("=1+1"), "'=1+1");
  const exported = tools.reviewExportMatches([{
    date: "2026-03-01T12:00:00.000Z",
    map: "Ascent",
    mode: "Competitive",
    agent: "Sage",
    won: true,
    kills: 18,
    deaths: 12,
    assists: 6,
    hs: 24,
    acs: 230,
    source: "saved match",
    id: "private-match-id",
    puuid: "private-player-id",
    name: "private-name",
  }]);
  assert.deepEqual(JSON.parse(JSON.stringify(exported[0])), {
    date: "2026-03-01T12:00:00.000Z",
    map: "Ascent",
    mode: "Competitive",
    agent: "Sage",
    result: "Win",
    kills: 18,
    deaths: 12,
    assists: 6,
    headshot_percent: 24,
    acs: 230,
    source: "saved match",
  });
});

test("JSON export revalidates local imported datasets before including them", () => {
  const secret = "private-player-id";
  tools.latestState = { records: {} };
  tools.readJSON = (key) => {
    if (key === "valvet-scrim-rounds") return [{
      date: "2026-03-01",
      map: "Ascent",
      attackWon: 4,
      attackTotal: 6,
      defenseWon: 5,
      defenseTotal: 7,
      pistolWon: 1,
      pistolTotal: 2,
      postplantWon: 3,
      postplantTotal: 5,
      puuid: secret,
    }];
    if (key === "valvet-patch-journal") return [{ title: "Patch", date: "2026-03-01", playerName: secret }];
    return null;
  };
  const exported = tools.reviewExportJSON([]);
  assert.equal(exported.includes(secret), false);
  const parsed = JSON.parse(exported);
  assert.equal("puuid" in parsed.scrim_rounds[0], false);
  assert.equal("playerName" in parsed.patch_journal[0], false);
});
