(function (root, create) {
  const api = create();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.valvetSessionLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function dayStart(value) {
    const date = new Date(Number(value));
    if (Number.isNaN(date.getTime())) return 0;
    if (date.getHours() < 6) date.setDate(date.getDate() - 1);
    date.setHours(6, 0, 0, 0);
    return date.getTime();
  }

  function dayKeys(now, count) {
    const first = dayStart(now);
    if (!first || !Number.isInteger(count) || count < 1) return [];
    const date = new Date(first);
    const keys = [];
    for (let i = count - 1; i >= 0; i--) {
      const current = new Date(date);
      current.setDate(current.getDate() - i);
      keys.push(current.getTime());
    }
    return keys;
  }

  function splitInterval(start, end) {
    start = Number(start);
    end = Number(end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];
    const rows = [];
    let cursor = start;
    while (cursor < end) {
      const key = dayStart(cursor);
      const boundary = new Date(key);
      boundary.setDate(boundary.getDate() + 1);
      const stop = Math.min(end, boundary.getTime());
      rows.push({ key, start: cursor, end: stop });
      cursor = stop;
    }
    return rows;
  }

  function mergeIntervals(intervals) {
    const sorted = (intervals || [])
      .filter((row) => row && Number.isFinite(Number(row.start)) && Number.isFinite(Number(row.end)) && Number(row.end) > Number(row.start))
      .map((row) => ({ start: Number(row.start), end: Number(row.end) }))
      .sort((a, b) => a.start - b.start);
    const merged = [];
    for (const row of sorted) {
      const last = merged[merged.length - 1];
      if (last && row.start <= last.end) last.end = Math.max(last.end, row.end);
      else merged.push(row);
    }
    return merged;
  }

  function intervalDuration(intervals) {
    return mergeIntervals(intervals).reduce((sum, row) => sum + row.end - row.start, 0);
  }

  function subtractIntervals(intervals, cuts) {
    const sources = mergeIntervals(intervals);
    const exclusions = mergeIntervals(cuts);
    const result = [];
    for (const source of sources) {
      let cursor = source.start;
      for (const cut of exclusions) {
        if (cut.end <= cursor) continue;
        if (cut.start >= source.end) break;
        if (cut.start > cursor) result.push({ start: cursor, end: Math.min(cut.start, source.end) });
        cursor = Math.max(cursor, cut.end);
        if (cursor >= source.end) break;
      }
      if (cursor < source.end) result.push({ start: cursor, end: source.end });
    }
    return result;
  }

  function recoverOpenSession(open, now, staleGap, legacyCap) {
    if (!open || !Number.isFinite(Number(open.start)) || Number(open.start) <= 0) return { closed: null, active: null };
    const start = Number(open.start);
    const end = Number(now);
    const gap = Number(staleGap);
    const cap = Number(legacyCap);
    if (!Number.isFinite(end) || !Number.isFinite(gap) || gap <= 0 || !Number.isFinite(cap) || cap <= 0) return { closed: null, active: open };
    const lastObserved = Number(open.lastObserved);
    if (Number.isFinite(lastObserved) && lastObserved >= start) {
      if (end - lastObserved <= gap) return { closed: null, active: open };
      return { closed: { ...open, end: lastObserved }, active: null };
    }
    if (end - start <= cap) return { closed: null, active: open };
    return {
      closed: { ...open, end: start + cap },
      active: null,
    };
  }

  function seenObservation(data, now, maxAge) {
    if (!data) return { status: "unknown", at: 0, token: "" };
    if (!data.ok) return { status: "error", at: 0, token: "" };
    const token = String(data.presenceAt || "");
    const at = Date.parse(token);
    const age = Number(now) - at;
    const valid = Number.isFinite(at) && age >= -30000;
    if (!valid) return { status: "stale", at: 0, token };
    if (data.presenceFresh === true && age <= Number(maxAge)) return { status: "fresh", at, token };
    return { status: age <= Number(maxAge) ? "cached" : "stale", at, token };
  }

  function isNewSeenObservation(observation, previousToken) {
    if (!observation || observation.status !== "fresh" || !observation.token) return false;
    const at = Date.parse(observation.token);
    const previousAt = Date.parse(previousToken || "");
    return Number.isFinite(at) && (!Number.isFinite(previousAt) || at > previousAt);
  }

  return {
    dayStart,
    dayKeys,
    splitInterval,
    mergeIntervals,
    intervalDuration,
    subtractIntervals,
    recoverOpenSession,
    seenObservation,
    isNewSeenObservation,
  };
});
