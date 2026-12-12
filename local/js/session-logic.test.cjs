const test = require("node:test");
const assert = require("node:assert/strict");
const logic = require("./session-logic.js");

test("session intervals split at the 6am day boundary", () => {
  const start = new Date(2026, 11, 12, 5, 40).getTime();
  const end = new Date(2026, 11, 12, 6, 20).getTime();
  const rows = logic.splitInterval(start, end);

  assert.equal(rows.length, 2);
  assert.equal(rows[0].end - rows[0].start, 20 * 60000);
  assert.equal(rows[1].end - rows[1].start, 20 * 60000);
  assert.notEqual(rows[0].key, rows[1].key);
});

test("overlapping session and match intervals count once", () => {
  const duration = logic.intervalDuration([
    { start: 1000, end: 5000 },
    { start: 3000, end: 7000 },
  ]);
  assert.equal(duration, 6000);
  assert.deepEqual(logic.subtractIntervals(
    [{ start: 1000, end: 7000 }],
    [{ start: 3000, end: 5000 }],
  ), [{ start: 1000, end: 3000 }, { start: 5000, end: 7000 }]);
});

test("stale open sessions close at the cap instead of spanning downtime", () => {
  const start = 1000;
  const limit = 3 * 60 * 60000;
  const recovered = logic.recoverOpenSession({ start, queue: "Game" }, start + limit * 3, 5 * 60000, limit);
  assert.equal(recovered.closed.end, start + limit);
  assert.equal(recovered.active, null);
});

test("active long sessions remain open while recent observations confirm play", () => {
  const start = 1000;
  const now = start + 4 * 60 * 60000;
  const open = { start, lastObserved: now - 60000, queue: "Game" };
  const recovered = logic.recoverOpenSession(open, now, 5 * 60000, 3 * 60 * 60000);
  assert.equal(recovered.closed, null);
  assert.equal(recovered.active, open);
});

test("stale observed sessions close at the last confirmed activity", () => {
  const start = 1000;
  const lastObserved = start + 2 * 60 * 60000;
  const recovered = logic.recoverOpenSession({ start, lastObserved }, lastObserved + 6 * 60000, 5 * 60000, 3 * 60 * 60000);
  assert.equal(recovered.closed.end, lastObserved);
  assert.equal(recovered.active, null);
});

test("Seen only advances on a new, fresh presence observation", () => {
  const observation = logic.seenObservation({
    ok: true,
    presenceFresh: true,
    presenceAt: new Date(100000).toISOString(),
  }, 105000, 30000);
  assert.equal(logic.isNewSeenObservation(observation, ""), true);
  assert.equal(logic.isNewSeenObservation(observation, observation.token), false);
  assert.equal(logic.isNewSeenObservation({ ...observation, token: new Date(90000).toISOString() }, observation.token), false);
  assert.equal(logic.seenObservation({
    ok: true,
    presenceFresh: false,
    presenceAt: new Date(100000).toISOString(),
  }, 105000, 30000).status, "cached");
  assert.equal(logic.seenObservation({ ok: false }, 105000, 30000).status, "error");
});
