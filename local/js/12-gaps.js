// Gap pass: enemy read (#3), squad chemistry (#9), saved smart views (#10),
// trend graphs with draw-in (#13/#27), Highlights page (#19), esports schedule
// (#21), skeleton polish (#28). Same pattern as the other late modules: only
// its own elements, shared state read through the globals every module sees.

function gapsTry(fn, fallback) {
  try { return fn(); } catch (error) { return fallback; }
}

function gapsNum(value, fallback) {
  const n = parseFloat(String(value == null ? "" : value).replace("%", ""));
  return Number.isFinite(n) ? n : (fallback || 0);
}

function gapsYou(match) {
  if (typeof youOf === "function") return gapsTry(() => youOf(match), null);
  return ((match && match.players) || []).find((player) => player && player.you) || null;
}

function gapsWon(match) {
  const out = gapsTry(() => resultOf(match), null);
  return out === true || out === false ? out : null;
}

function gapsIsComp(match) {
  const modeName = String((match && (match.mode || match.queue)) || "").toLowerCase();
  return !modeName || /competitive/.test(modeName);
}

// ---------- #3 Enemy read ----------
// Richer scouting line for an enemy during ranked agent select: how many times
// you've met, your record, their usual agent and role, K/D, aim, last result.
function gapsEnemyRead(player) {
  const id = String((player && player.puuid) || "").toLowerCase();
  if (!id) return "";
  const games = [];
  for (const match of history || []) {
    if (!gapsIsComp(match)) continue;
    if (!gapsWonFresh(match)) { /* still counts as a meeting */ }
    const them = (match.players || []).find((row) => String((row && row.puuid) || "").toLowerCase() === id);
    if (!them) continue;
    const you = gapsYou(match);
    if (you && them.team && you.team && them.team === you.team) continue;
    games.push({ match, them });
    if (games.length >= 12) break;
  }
  if (!games.length) return "";
  const agents = {};
  let wins = 0, losses = 0, kdSum = 0, kdN = 0, hsSum = 0, hsN = 0, clash = 0;
  for (const g of games) {
    if (g.them.agent && g.them.agent !== "Picking") agents[g.them.agent] = (agents[g.them.agent] || 0) + 1;
    const res = gapsWon(g.match);
    if (res === true) wins += 1;
    else if (res === false) losses += 1;
    const k = gapsNum(g.them.kills, NaN), d = gapsNum(g.them.deaths, NaN);
    if (Number.isFinite(k) && Number.isFinite(d)) { kdSum += k / Math.max(1, d); kdN += 1; }
    const hs = gapsNum(g.them.hs, NaN);
    if (Number.isFinite(hs)) { hsSum += hs; hsN += 1; }
    if (String(g.them.agent || "") === String((player && player.agent) || "")) clash += 1;
  }
  const main = Object.entries(agents).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const role = main && typeof studioRole === "function" ? gapsTry(() => studioRole(main[0]), "") : "";
  const bits = [];
  bits.push(games.length === 1 ? "Met once" : "Met " + games.length + " times");
  if (wins + losses) bits.push("you " + wins + "–" + losses + " vs them");
  if (main) bits.push("plays " + main[0] + (main[1] > 1 ? " ×" + main[1] : "") + (role ? " (" + role + ")" : ""));
  if (kdN) bits.push("their K/D " + (kdSum / kdN).toFixed(2));
  if (hsN && hsSum / hsN >= 1) bits.push("HS " + Math.round(hsSum / hsN) + "%");
  const lastRes = gapsWon(games[0].match);
  const ts = matchStart(games[0].match);
  if (lastRes != null && ts) {
    const when = gapsWhen(ts);
    bits.push((lastRes ? "you won" : "you lost") + " " + when);
  }
  void clash;
  return bits.join(" · ");
}

// Kept separate so the enemy read never depends on the result helper's edge cases.
function gapsWonFresh(match) { return gapsWon(match) !== null; }

function gapsWhen(ts) {
  if (!ts) return "";
  try {
    const days = Math.floor((Date.now() - ts) / 86400000);
    if (days <= 0) return "today";
    if (days === 1) return "yesterday";
    if (days < 14) return days + " days ago";
    return fmtDate(new Date(ts), { month: "short", day: "numeric" });
  } catch (error) { return ""; }
}

// ---------- #9 Squad chemistry ----------
function gapsSquadChemistry() {
  const rows = typeof duoRows === "function" ? gapsTry(duoRows, []) : [];
  const friendIds = new Set(rows.map((row) => String((row && row.puuid) || "").toLowerCase()).filter(Boolean));
  if (!friendIds.size) return null;
  let stack = 0, stackWins = 0, since = 0;
  const people = new Map();
  const pairs = {};
  const trios = {};
  for (const match of history || []) {
    const you = gapsYou(match);
    const res = gapsWon(match);
    if (!you || res === null) continue;
    const mates = (match.players || []).filter((player) => {
      if (!player || player.you || player.enemy) return false;
      if (!friendIds.has(String(player.puuid || "").toLowerCase())) return false;
      if (you.team && player.team && player.team !== you.team) return false;
      return true;
    });
    if (!mates.length) continue;
    stack += 1;
    if (res) stackWins += 1;
    const ts = matchStart(match);
    if (ts && (!since || ts < since)) since = ts;
    const keys = [];
    for (const mate of mates) {
      const key = String(mate.puuid || "").toLowerCase();
      if (!key || keys.includes(key)) continue;
      keys.push(key);
      const row = people.get(key) || { name: mate.name || "Friend", tag: mate.tag || "", games: 0, wins: 0 };
      row.games += 1;
      if (res) row.wins += 1;
      people.set(key, row);
    }
    keys.sort();
    for (let a = 0; a < keys.length; a++) {
      for (let b = a + 1; b < keys.length; b++) {
        const key = keys[a] + "+" + keys[b];
        const row = pairs[key] || (pairs[key] = { ids: [keys[a], keys[b]], games: 0, wins: 0 });
        row.games += 1;
        if (res) row.wins += 1;
      }
      for (let b = a + 1; b < keys.length; b++) {
        for (let c = b + 1; c < keys.length; c++) {
          const key = keys[a] + "+" + keys[b] + "+" + keys[c];
          const row = trios[key] || (trios[key] = { ids: [keys[a], keys[b], keys[c]], games: 0, wins: 0 });
          row.games += 1;
          if (res) row.wins += 1;
        }
      }
    }
  }
  if (!stack) return null;
  const winPct = Math.round((stackWins / stack) * 100);
  const score = Math.max(1, Math.min(100, Math.round(100 * (0.55 * (stackWins / stack) + 0.25 * Math.min(1, stack / 10) + 0.2 * Math.min(1, people.size / 4)))));
  const nameOf = (id) => { const row = people.get(id); return row ? row.name + (row.tag ? " #" + row.tag : "") : "Friend"; };
  const best = (book) => Object.values(book).filter((row) => row.games >= 1).sort((a, b) => (b.wins / b.games) - (a.wins / a.games) || b.games - a.games)[0] || null;
  const bestPair = best(pairs);
  const bestTrio = best(trios);
  const card = el("article", "chem-card");
  const head = el("div", "chem-head");
  const titleBox = el("div");
  titleBox.append(el("div", "eyebrow", "Squad chemistry"));
  const scoreLine = el("div", "chem-score-line");
  scoreLine.append(el("b", "chem-score", String(score)), el("span", "sub", "/ 100 with friends"));
  titleBox.append(scoreLine);
  const meter = el("div", "chem-meter");
  const fill = document.createElement("span");
  fill.style.width = score + "%";
  meter.append(fill);
  titleBox.append(meter);
  head.append(titleBox);
  const grade = score >= 75 ? "Locked in" : score >= 55 ? "Solid duo" : "Still gelling";
  head.append(el("span", "chem-grade", grade));
  card.append(head);
  const cells = el("div", "chem-cells");
  const cell = (value, label) => {
    const node = el("div", "chem-cell");
    node.append(el("b", null, value), el("span", null, label));
    return node;
  };
  cells.append(
    cell(stack + (stack === 1 ? " game" : " games"), "Queued together"),
    cell(score, "Chemistry"),
    cell(bestPair ? nameOf(bestPair.ids[0]) + " + you · " + Math.round((bestPair.wins / bestPair.games) * 100) + "%" : "—", "Best pair"),
    cell(bestTrio ? nameOf(bestTrio.ids[0]) + " + " + nameOf(bestTrio.ids[1]) + " · " + Math.round((bestTrio.wins / bestTrio.games) * 100) + "%" : "Not yet", "Best trio"),
    cell(String(people.size), "Friends queued with"),
    cell(since ? gapsWhen(since).replace(" ago", "") : "—", "Queued since")
  );
  card.append(cells);
  return card;
}

// ---------- #10 Saved smart views ----------
const GAPS_VIEWS_KEY = "valvet-hist-views";

function gapsViewsRead() {
  try {
    const list = JSON.parse(localStorage.getItem(GAPS_VIEWS_KEY) || "[]");
    return Array.isArray(list) ? list.filter((view) => view && view.name).slice(0, 12) : [];
  } catch (error) { return []; }
}

function gapsViewsWrite(list) {
  try { localStorage.setItem(GAPS_VIEWS_KEY, JSON.stringify(list.slice(0, 12))); } catch (error) {}
}

function gapsViewState() {
  const smartSel = document.getElementById("hist-smart");
  const query = (document.getElementById("match-query") || {}).value || "";
  return {
    smart: smartSel ? smartSel.value : (localStorage.getItem("valvet-hist-smart") || ""),
    map: typeof histMap !== "undefined" ? histMap : "",
    agent: typeof histAgent !== "undefined" ? histAgent : "",
    party: typeof histParty !== "undefined" ? histParty : "",
    with: typeof histWith !== "undefined" ? histWith : "",
    queue: typeof modeQueue !== "undefined" ? modeQueue : "",
    q: query.trim(),
  };
}

function gapsViewName(view) {
  const parts = [];
  const smartSel = document.getElementById("hist-smart");
  if (view.smart && smartSel) {
    const opt = [...smartSel.options].find((o) => o.value === view.smart);
    parts.push(opt ? String(opt.dataset.label || opt.textContent).replace(/^Smart filter:\s*/, "") : view.smart);
  }
  if (view.map) parts.push(view.map);
  if (view.agent) parts.push(view.agent);
  if (view.party) parts.push(view.party === "stack" ? "Stacked" : "Solo");
  if (view.queue) {
    const selects = document.querySelectorAll("#hist-picks select");
    const first = selects[0];
    const opt = first && [...first.options].find((o) => o.value === view.queue);
    parts.push(opt ? opt.textContent : view.queue);
  }
  if (view.with) parts.push("with " + view.with);
  if (view.q) parts.push('"' + view.q + '"');
  return parts.length ? parts.slice(0, 3).join(" · ") : "All games";
}

function gapsViewsRender() {
  const host = document.getElementById("hist-views");
  if (!host) return;
  const select = host.querySelector("select");
  const del = host.querySelector(".view-del");
  if (!select) return;
  const list = gapsViewsRead();
  const picked = select.value;
  select.replaceChildren();
  const head = document.createElement("option");
  head.value = "";
  head.textContent = list.length ? "Saved views (" + list.length + ")" : "Saved views";
  select.append(head);
  for (const view of list) {
    const opt = document.createElement("option");
    opt.value = view.name;
    opt.textContent = view.name;
    select.append(opt);
  }
  select.value = list.some((view) => view.name === picked) ? picked : "";
  select.classList.toggle("on", !!select.value);
  if (del) del.hidden = !select.value;
}

function gapsApplyView(view) {
  const smartSel = document.getElementById("hist-smart");
  try { localStorage.setItem("valvet-hist-smart", view.smart || ""); } catch (error) {}
  if (smartSel) {
    smartSel.value = view.smart || "";
    smartSel.dispatchEvent(new Event("change"));
  }
  try {
    if (typeof histMap !== "undefined") { histMap = view.map || ""; localStorage.setItem("valvet-hist-map", histMap); }
    if (typeof histAgent !== "undefined") { histAgent = view.agent || ""; localStorage.setItem("valvet-hist-agent", histAgent); }
    if (typeof histParty !== "undefined") { histParty = view.party || ""; localStorage.setItem("valvet-hist-party", histParty); }
    if (typeof histWith !== "undefined") histWith = view.with || "";
    if (typeof histFilterSig !== "undefined") histFilterSig = "";
    if (typeof recentKey !== "undefined") recentKey = "";
  } catch (error) {}
  const query = document.getElementById("match-query");
  if (query) query.value = view.q || "";
  const queue = view.queue || "";
  let current = "";
  try { current = typeof modeQueue !== "undefined" ? modeQueue : ""; } catch (error) {}
  const finish = () => {
    gapsTry(() => { if (typeof recentKey !== "undefined") recentKey = ""; if (typeof histFilterSig !== "undefined") histFilterSig = ""; });
    gapsTry(() => drawRecent(queue ? (typeof modeMatches !== "undefined" && modeMatches) || [] : history));
    gapsTry(() => gapsViewsRender());
  };
  if (queue !== current && typeof pickMode === "function") {
    let label = queue;
    const first = document.querySelector("#hist-picks select");
    const opt = first && [...first.options].find((o) => o.value === queue);
    if (opt) label = opt.textContent;
    Promise.resolve(gapsTry(() => pickMode(label, queue), null)).then(finish, finish);
  } else {
    finish();
  }
}

function gapsViewsInit() {
  const smartSel = document.getElementById("hist-smart");
  if (!smartSel || document.getElementById("hist-views")) return;
  const host = el("div", "hist-views");
  host.id = "hist-views";
  const select = document.createElement("select");
  select.className = "hist-pick view-pick";
  select.setAttribute("aria-label", "Saved views");
  select.onchange = () => {
    const view = gapsViewsRead().find((row) => row.name === select.value);
    gapsViewsRender();
    if (view) { gapsApplyView(view); if (typeof polishToast === "function") polishToast("View: " + view.name); }
  };
  const save = el("button", "tiny view-save", "Save view");
  save.type = "button";
  save.id = "hist-view-save";
  save.onclick = () => {
    const state = gapsViewState();
    const name = gapsViewName(state);
    const list = gapsViewsRead().filter((view) => view.name !== name);
    list.unshift({ name, ...state });
    gapsViewsWrite(list);
    gapsViewsRender();
    if (typeof polishToast === "function") polishToast("Saved view: " + name);
  };
  const del = el("button", "tiny view-del", "Remove");
  del.type = "button";
  del.id = "hist-view-del";
  del.hidden = true;
  del.onclick = () => {
    const name = select.value;
    if (!name) return;
    gapsViewsWrite(gapsViewsRead().filter((view) => view.name !== name));
    select.value = "";
    gapsViewsRender();
    if (typeof polishToast === "function") polishToast("Removed view: " + name);
  };
  host.append(select, save, del);
  const clearBtn = document.getElementById("hist-smart-clear");
  smartSel.parentNode.insertBefore(host, clearBtn && clearBtn.parentNode === smartSel.parentNode ? clearBtn : smartSel.nextSibling);
  gapsViewsRender();
}

// Used by the command palette: saves the current filter as a view.
function gapsSaveCurrentView() {
  gapsViewsInit();
  const button = document.getElementById("hist-view-save");
  if (button) button.click();
}

// ---------- #13 / #27 Trend graphs with a draw-in line ----------
function gapsSparkSvg(values, tone) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 320 84");
  svg.setAttribute("class", "trend-graph");
  svg.setAttribute("role", "img");
  const nums = values.map((value) => Number(value) || 0);
  if (nums.length < 2) return svg;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = Math.max(0.01, max - min);
  const coords = nums.map((value, index) => [10 + (index / (nums.length - 1)) * 300, 68 - ((value - min) / span) * 52]);
  const line = coords.map((pair, index) => (index ? "L" : "M") + pair[0].toFixed(1) + " " + pair[1].toFixed(1)).join(" ");
  const fill = document.createElementNS(NS, "path");
  fill.setAttribute("class", "trend-fill");
  fill.setAttribute("d", line + " L" + coords[coords.length - 1][0].toFixed(1) + " 76 L" + coords[0][0].toFixed(1) + " 76 Z");
  const stroke = document.createElementNS(NS, "path");
  stroke.setAttribute("class", "trend-line" + (tone ? " " + tone : ""));
  stroke.setAttribute("d", line);
  const base = document.createElementNS(NS, "line");
  base.setAttribute("x1", "10"); base.setAttribute("x2", "310"); base.setAttribute("y1", "76"); base.setAttribute("y2", "76");
  base.setAttribute("class", "trend-base");
  svg.append(fill, stroke, base);
  coords.forEach((pair, index) => {
    const dot = document.createElementNS(NS, "circle");
    dot.setAttribute("class", "trend-dot" + (index === coords.length - 1 ? " last" : ""));
    dot.setAttribute("cx", pair[0].toFixed(1));
    dot.setAttribute("cy", pair[1].toFixed(1));
    dot.setAttribute("r", index === coords.length - 1 ? "3.4" : "2.2");
    const title = document.createElementNS(NS, "title");
    title.textContent = "#" + (index + 1) + " · " + (Math.round(nums[index] * 100) / 100);
    dot.append(title);
    svg.append(dot);
  });
  return svg;
}

function gapsTrendCard(title, values, opts) {
  const card = el("article", "trend-card");
  card.append(el("h3", null, title));
  const latest = values.length ? values[values.length - 1] : 0;
  const fmt = (value) => (opts && opts.pct ? Math.round(value * 100) + "%" : opts && opts.whole ? Math.round(value) + "%" : (Math.round(value * 100) / 100).toFixed(2));
  const shown = fmt(latest);
  card.append(el("div", "trend-now", shown));
  card.append(gapsSparkSvg(values, opts && opts.tone));
  const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  const avgShown = fmt(avg);
  card.append(el("p", "sub", (opts && opts.note ? opts.note + " · " : "") + "avg " + avgShown + " over " + values.length + " games"));
  return card;
}

function gapsCoachExtras() {
  const root = document.getElementById("coach");
  if (!root || root.querySelector(".trend-grid")) return;
  const games = (history || [])
    .filter((match) => match && gapsYou(match) && gapsWon(match) !== null)
    .sort((a, b) => matchStart(a) - matchStart(b))
    .slice(-10);
  if (games.length < 2) return;
  const kd = [], hs = [], kills = [], wr = [];
  let wins = 0;
  for (const match of games) {
    const you = gapsYou(match);
    const k = gapsNum(you.kills, 0), d = gapsNum(you.deaths, 0);
    kd.push(k / Math.max(1, d));
    kills.push(k);
    if (you.hs != null && String(you.hs) !== "") hs.push(gapsNum(you.hs, 0));
    if (gapsWon(match)) wins += 1;
    wr.push(wins / (kd.length));
  }
  const grid = el("div", "trend-grid");
  const head = el("div", "trend-head");
  head.append(el("div", "eyebrow", "Trends"), el("p", "sub", "Your last " + games.length + " saved games, oldest to newest. Hover a dot for the game value."));
  grid.append(head);
  const cards = el("div", "trend-cards");
  cards.append(
    gapsTrendCard("K/D per game", kd, { note: "last " + games.length }),
    gapsTrendCard("Kills per game", kills, { note: "last " + games.length })
  );
  if (hs.length >= 2) cards.append(gapsTrendCard("Headshot %", hs, { whole: true, note: "last " + hs.length + " with aim data" }));
  cards.append(gapsTrendCard("Win rate so far", wr, { pct: true, note: "running total" }));
  grid.append(cards);
  root.append(grid);
}

// ---------- #19 Highlights ----------
function gapsRoundTags(round) {
  const tags = [];
  if (!round) return tags;
  const kills = gapsNum(round.kills, NaN);
  if (round.ace === true || kills === 5 || round.fivek === true) tags.push({ key: "ace", label: "Ace" });
  if (Number(round.vs) > 0 && round.you) tags.push({ key: "clutch", label: Number(round.vs) === 1 ? "1v1 clutch" : "1v" + Number(round.vs) + " clutch" });
  else if (kills >= 3) tags.push({ key: "multi", label: kills + "k round" });
  if (round.first === true || round.firstkill === true || round.fk === true) tags.push({ key: "first", label: "First blood" });
  return tags;
}

function gapsHighlightsModel() {
  const list = (history || []).filter((match) => match && (match.players || []).length);
  const model = { list, topKills: null, topKd: null, topHs: null, topClutch: null, topStreak: 0, lossStreak: 0, aces: 0, roundsSaved: 0, best: [], rounds: [] };
  if (!list.length) return model;
  const ordered = list.slice().sort((a, b) => matchStart(b) - matchStart(a));
  let run = 0, runRes = null, best = 0, worst = 0, lossRun = 0;
  for (const match of ordered) {
    const res = gapsWon(match);
    if (res === null) continue;
    if (res === runRes) run += 1; else { runRes = res; run = 1; }
    if (res) { best = Math.max(best, run); lossRun = 0; } else { lossRun = run; }
    worst = Math.max(worst, res ? 0 : lossRun);
    const you = gapsYou(match);
    if (!you) continue;
    const k = gapsNum(you.kills, 0), d = gapsNum(you.deaths, 0), a = gapsNum(you.assists, 0);
    const kd = k / Math.max(1, d);
    // League scores a game by KDA ((kills + assists) / deaths), not kills/deaths.
    const league = !!(match && match.league);
    const kda = (k + a) / Math.max(1, d);
    const scoreVal = league ? kda : kd;
    const hs = gapsNum(you.hs, NaN);
    if (!model.topKills || k > model.topKills.value) model.topKills = { value: k, match, you };
    if (k >= 8 && (!model.topKd || scoreVal > model.topKd.value)) model.topKd = { value: scoreVal, match, you, k, d, a, league };
    if (Number.isFinite(hs) && hs > 0 && (!model.topHs || hs > model.topHs.value)) model.topHs = { value: hs, match, you };
    let clutches = 0;
    for (const round of match.rounds || []) {
      const tags = gapsRoundTags(round);
      model.roundsSaved += 1;
      if (tags.some((tag) => tag.key === "ace")) model.aces += 1;
      if (round.vs > 0 && round.you) clutches += 1;
      for (const tag of tags) {
        if (tag.key === "ace" || tag.key === "clutch") model.rounds.push({ match, round, tag, kd });
      }
    }
    if (clutches && (!model.topClutch || clutches > model.topClutch.value)) model.topClutch = { value: clutches, match };
    const score = k + kd * 8 + (Number.isFinite(hs) ? hs / 8 : 0) + (gapsWon(match) ? 6 : 0);
    if (league) model.topKdLeague = true;
    model.best.push({ match, you, k, d, a, kd, kda, hs, score });
  }
  model.topStreak = best;
  model.lossStreak = worst;
  model.best.sort((a, b) => b.score - a.score);
  model.best = model.best.slice(0, 5);
  model.rounds.sort((a, b) => {
    const rank = (tag) => (tag.key === "ace" ? 0 : tag.key === "clutch" ? 1 : 2);
    return rank(a.tag) - rank(b.tag) || (Number(b.round.vs) || 0) - (Number(a.round.vs) || 0) || (b.kd || 0) - (a.kd || 0);
  });
  model.rounds = model.rounds.slice(0, 8);
  return model;
}

function gapsOpenRound(match, round) {
  gapsTry(() => { if (VALVET_EXTRA && VALVET_EXTRA.openReview) VALVET_EXTRA.openReview(match); });
  setTimeout(() => {
    gapsTry(() => {
      const chips = [...document.querySelectorAll("#review-ws .rv-chip")];
      const chip = chips.find((node) => node.textContent.trim() === String(round.n));
      if (chip) chip.click();
    });
  }, 60);
}

function gapsPaintHighlights() {
  const root = document.getElementById("highlights");
  if (!root) return;
  const model = gapsHighlightsModel();
  const sig = model.list.length + "|" + model.list.map((match) => (match.id || "") + (gapsWon(match) ? "w" : "l")).join(",");
  if (root.dataset.sig === sig && root.children.length) return;
  root.dataset.sig = sig;
  root.replaceChildren();
  root.className = model.list.length ? "" : "empty";
  if (!model.list.length) {
    root.append(el("div", "empty", lolPick("Play a few games and your best moments show up here. Aces, clutches, streaks, and your best K/D games all collect on this page.", "Play a few League games and your best moments show up here. Pentakills, multikills, carry games and win streaks all collect on this page.")));
    return;
  }
  const mapOf = (match) => {
    const raw = (match && match.map) || "";
    return gapsTry(() => (typeof mapName === "function" ? mapName(raw) : ""), "") || raw || (match && match.mode) || "Game";
  };
  const scoreOf = (match) => (match && match.score1 != null && match.score2 != null ? match.score1 + "–" + match.score2 : "");
  const stats = el("div", "hl-stats");
  const stat = (value, label, sub, match) => {
    const tile = el("button", "hl-stat");
    tile.type = "button";
    tile.append(el("b", null, value), el("span", "hl-label", label), el("small", null, sub));
    tile.onclick = () => gapsTry(() => openMatchSheet(match));
    return tile;
  };
  if (model.topKills) stats.append(stat(String(model.topKills.value), "Most kills in a game", mapOf(model.topKills.match) + " · " + scoreOf(model.topKills.match), model.topKills.match));
  if (model.topKd) stats.append(stat(model.topKd.value.toFixed(2), lolPick("Best K/D (8+ kills)", "Best KDA (8+ kills)"), (model.topKd.league ? model.topKd.k + "/" + model.topKd.d + "/" + model.topKd.a : model.topKd.k + "/" + model.topKd.d) + " on " + mapOf(model.topKd.match), model.topKd.match));
  if (model.topHs) {
    const aim = model.topHs;
    const aimK = gapsNum(aim.you.kills, 0);
    const aimD = gapsNum(aim.you.deaths, 0);
    const aimLine = [mapOf(aim.match), scoreOf(aim.match), aimK + "/" + aimD + " K/D"].filter(Boolean).join(" · ");
    stats.append(stat(Math.round(aim.value) + "%", "Sharpest aim", aimLine, aim.match));
  }
  if (model.roundsSaved > 0) {
    stats.append(stat(String(model.topClutch ? model.topClutch.value : 0), "Clutches in one game", model.topClutch ? mapOf(model.topClutch.match) : "Rounds you were last alive", model.topClutch ? model.topClutch.match : model.list[0]));
    stats.append(stat(String(model.aces), model.aces === 1 ? "Ace round" : "Ace rounds", "From saved round details", model.list[0]));
  }
  stats.append(stat("W" + model.topStreak, "Best win streak", model.lossStreak ? "now: " + model.lossStreak + (model.lossStreak === 1 ? " loss" : " losses") + " in a row" : "now: no losing run", model.list[0]));
  root.append(stats);
  if (model.roundsSaved === 0) root.append(el("p", "sub hl-rounds-note", lolPick("Clutches and aces show up here once games with round details are saved.", "League games have no round-by-round details, so this page is built from your saved match history.")));

  const gamesHead = el("h2", null, "Best games");
  root.append(gamesHead);
  const games = el("div", "hl-games");
  model.best.forEach((row, index) => {
    const item = el("button", "hl-game");
    item.type = "button";
    const won = gapsWon(row.match);
    item.classList.toggle("w", won === true);
    item.classList.toggle("l", won === false);
    item.append(el("span", "hl-rank", String(index + 1)));
    const main = el("span", "hl-main");
    main.append(el("b", null, mapOf(row.match) + (scoreOf(row.match) ? " · " + scoreOf(row.match) : "")));
    const when = matchStart(row.match);
    main.append(el("small", null, [row.you.agent && row.you.agent !== "Picking" ? row.you.agent : "", when ? gapsWhen(when) : ""].filter(Boolean).join(" · ")));
    item.append(main);
    const nums = el("span", "hl-nums");
    if (row.match && row.match.league) {
      nums.append(el("b", null, row.k + "/" + row.d + "/" + (row.a || 0)), el("span", null, row.kda.toFixed(2) + " KDA"));
    } else {
      nums.append(el("b", null, row.k + "/" + row.d), el("span", null, row.kd.toFixed(2) + " K/D" + (Number.isFinite(row.hs) ? " · " + Math.round(row.hs) + "% HS" : "")));
    }
    item.append(nums);
    item.onclick = () => gapsTry(() => openMatchSheet(row.match));
    games.append(item);
  });
  root.append(games);

  root.append(el("h2", null, lolPick("Standout rounds", "Standout moments")));
  if (!model.rounds.length) {
    root.append(el("div", "empty", lolPick("Aces and clutches from your saved round history show up here.", "Multikills, aces and clutches show up here when the saved games include round details.")));
  } else {
    const rounds = el("div", "hl-rounds");
    for (const row of model.rounds) {
      const chip = el("button", "hl-round " + row.tag.key);
      chip.type = "button";
      chip.append(el("b", null, row.tag.label), el("span", null, mapOf(row.match) + " · Round " + (row.round.n != null ? row.round.n : "?")));
      chip.onclick = () => gapsOpenRound(row.match, row.round);
      rounds.append(chip);
    }
    root.append(rounds);
  }
}

// ---------- #21 Esports schedule extras ----------
function gapsEventRange(text) {
  const raw = String(text || "");
  if (!raw) return null;
  const months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const now = Date.now();
  const found = [];
  const re = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/gi;
  let m;
  while ((m = re.exec(raw)) && found.length < 2) {
    const month = months[m[1].slice(0, 3).toLowerCase()];
    const day = Number(m[2]);
    if (month == null || !day) continue;
    found.push([month, day]);
  }
  const out = [];
  const year = new Date().getFullYear();
  for (const [month, day] of found) {
    let ts = new Date(year, month, day, 23, 59).getTime();
    if (ts < now - 180 * 86400000) ts = new Date(year + 1, month, day, 23, 59).getTime();
    out.push(ts);
  }
  if (!out.length) {
    const iso = raw.match(/\d{4}-\d{2}-\d{2}/g);
    if (iso) iso.slice(0, 2).forEach((part) => out.push(new Date(part + "T23:59:00").getTime()));
  }
  if (!out.length) return null;
  return [out[0], out[1] || out[0] + 3 * 86400000];
}

function gapsLeft(ms) {
  if (ms <= 0) return "soon";
  const hours = ms / 3600000;
  if (hours < 1) return Math.max(1, Math.round(ms / 60000)) + " min";
  if (hours < 24) return Math.round(hours) + "h";
  const days = Math.round(hours / 24);
  return days + (days === 1 ? " day" : " days");
}

function gapsEventWhen(event) {
  const status = String((event && event.status) || "").toLowerCase();
  const liveNow = /ongo|live|progress|running/.test(status) || status === "active";
  const range = gapsEventRange(event && event.dates);
  const now = Date.now();
  if (liveNow) return range && range[1] > now ? { state: "live", text: "Live · ends in " + gapsLeft(range[1] - now) } : { state: "live", text: "Live now" };
  if (range) {
    if (range[0] <= now && range[1] > now) return { state: "live", text: "Running now · ends in " + gapsLeft(range[1] - now) };
    if (range[0] > now) return { state: "upcoming", text: "Starts in " + gapsLeft(range[0] - now) };
    if (range[1] <= now) return { state: "ended", text: "Finished" };
  }
  if (/upcom|soon|not started/.test(status)) return { state: "upcoming", text: "Upcoming" };
  return { state: "upcoming", text: "" };
}

function gapsEsportsExtras(root, data) {
  if (!root || !root.querySelector) return;
  const cards = [...root.querySelectorAll(".event-card")];
  const events = (data && data.events) || [];
  const rows = [];
  cards.forEach((card) => {
    const box = card.querySelector("div");
    const name = ((card.querySelector("b") || {}).textContent || "").trim();
    const event = events.find((row) => row && String(row.name || "").trim() === name) || { name };
    const when = gapsEventWhen(event);
    card.dataset.when = when.state;
    if (when.text) {
      let chip = box.querySelector(".event-when");
      if (!chip) { chip = el("span", "event-when"); box.append(chip); }
      chip.textContent = when.text;
      chip.className = "event-when " + when.state;
    }
    rows.push({ name, state: when.state, event });
  });
  if (rows.length && !root.querySelector(".sport-hero")) {
    const live = rows.filter((row) => row.state === "live").length;
    const upcoming = rows.filter((row) => row.state === "upcoming").length;
    const next = rows.find((row) => row.state === "upcoming");
    const hero = el("div", "sport-hero");
    const box = (value, label, sub) => {
      const cell = el("div", "sport-hero-cell");
      cell.append(el("b", null, value), el("span", null, label));
      if (sub) cell.append(el("small", null, sub));
      return cell;
    };
    hero.append(
      box(String(live), live === 1 ? "event live now" : "events live now", live ? "Watch on the cards below" : "Nothing live at the moment"),
      box(String(upcoming), upcoming === 1 ? "event coming up" : "events coming up", next ? next.name + (next.event && next.event.dates ? " · " + next.event.dates : "") : "Check back later")
    );
    const firstHead = root.querySelector("h2");
    if (firstHead) root.insertBefore(hero, firstHead); else root.append(hero);
  }
}

// ---------- Init ----------
function gapsInit() {
  gapsTry(gapsViewsInit);
  const searchBtn = document.getElementById("search-open");
  if (searchBtn) {
    searchBtn.onclick = () => {
      if (typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.openPalette) VALVET_EXTRA.openPalette();
    };
  }
  // The history bar can arrive after this module runs.
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    if (document.getElementById("hist-views") || tries > 20) clearInterval(timer);
    else gapsTry(gapsViewsInit);
  }, 150);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", gapsInit);
else gapsInit();
