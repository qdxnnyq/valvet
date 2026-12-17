// Studio: Coach, Rivals and a few finishing touches. Everything here only reads
// the saved matches in `history` and writes to its own panes, so the live and
// party code stays untouched.

const STUDIO_ROLES = {
  Jett: "Duelist", Reyna: "Duelist", Raze: "Duelist", Phoenix: "Duelist", Yoru: "Duelist", Neon: "Duelist", Iso: "Duelist", Waylay: "Duelist",
  Sova: "Initiator", Breach: "Initiator", Skye: "Initiator", "KAY/O": "Initiator", Fade: "Initiator", Gekko: "Initiator", Tejo: "Initiator",
  Brimstone: "Controller", Omen: "Controller", Astra: "Controller", Viper: "Controller", Harbor: "Controller", Clove: "Controller",
  Sage: "Sentinel", Cypher: "Sentinel", Killjoy: "Sentinel", Chamber: "Sentinel", Deadlock: "Sentinel", Vyse: "Sentinel",
};
const STUDIO_ROLE_NAMES = ["Duelist", "Initiator", "Controller", "Sentinel"];

function studioRole(agent) {
  return STUDIO_ROLES[String(agent || "").trim()] || "";
}

function studioDayKey(ts) {
  const d = new Date(ts == null ? Date.now() : ts);
  const two = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
}

function studioWeekStart() {
  const d = new Date(dayStart(Date.now()));
  const dow = (d.getDay() + 6) % 7;
  return d.getTime() - dow * 86400000;
}

function studioYou(match) {
  return ((match && match.players) || []).find((player) => player && player.you) || null;
}

// ---------- Coach: numbers for a window of saved games ----------
function studioPeriodStats(since) {
  const out = {
    games: 0, wins: 0, losses: 0, hsSum: 0, hsN: 0, kills: 0, deaths: 0,
    firstK: 0, firstD: 0, atkW: 0, atkL: 0, defW: 0, defL: 0, pistolW: 0, pistolL: 0,
    maps: {}, agents: {},
  };
  for (const match of history || []) {
    const when = matchStart(match);
    if (!when || when < since) continue;
    const you = studioYou(match);
    if (!you) continue;
    const won = resultOf(match);
    if (won !== true && won !== false) continue;
    out.games += 1;
    if (won) out.wins += 1; else out.losses += 1;
    const hs = hsPercent(you.hs);
    if (Number.isFinite(hs)) { out.hsSum += hs; out.hsN += 1; }
    out.kills += Number(you.kills) || 0;
    out.deaths += Number(you.deaths) || 0;
    const map = (typeof mapName === "function" ? mapName(match.map || "") : "") || match.map || "";
    if (map) {
      const row = out.maps[map] || (out.maps[map] = { games: 0, wins: 0 });
      row.games += 1;
      if (won) row.wins += 1;
    }
    const agent = you.agent && you.agent !== "Picking" && you.agent !== "Locked" ? you.agent : "";
    if (agent) {
      const row = out.agents[agent] || (out.agents[agent] = { games: 0, wins: 0 });
      row.games += 1;
      if (won) row.wins += 1;
    }
    const id = String(you.puuid || "").toLowerCase();
    for (const edge of match.edges || []) {
      if (!edge || !edge.first) continue;
      if (!id) continue;
      if (String(edge.kid || "").toLowerCase() === id) out.firstK += 1;
      if (String(edge.vid || "").toLowerCase() === id) out.firstD += 1;
    }
    const rounds = match.rounds || [];
    const zero = rounds.some((round) => Number(round.n) === 0);
    const p1 = zero ? 0 : 1;
    const p2 = zero ? 12 : 13;
    for (const round of rounds) {
      if (round.you !== true && round.you !== false) continue;
      if (round.side === "Attackers") { if (round.you) out.atkW += 1; else out.atkL += 1; }
      else if (round.side === "Defenders") { if (round.you) out.defW += 1; else out.defL += 1; }
      const n = Number(round.n);
      if (n === p1 || n === p2) { if (round.you) out.pistolW += 1; else out.pistolL += 1; }
    }
  }
  return out;
}

function studioPct(a, b) {
  return b ? Math.round((a / b) * 100) : 0;
}

function studioCoachInsights() {
  const out = [];
  const all = studioPeriodStats(0);
  if (!all.games) return out;
  // Opening duels.
  const fb = all.firstK + all.firstD;
  if (fb >= 6) {
    const share = studioPct(all.firstK, fb);
    out.push({
      title: share >= 50 ? "You win the opening duel" : "You lose the opening duel too often",
      text: "You get the first kill in " + share + "% of rounds that have one (" + all.firstK + " first kills, " + all.firstD + " first deaths). " +
        (share < 50 ? "Play the first few seconds with your team or hold an off-angle instead of peeking alone." : "Keep taking those duels early."),
      query: "",
    });
  }
  // Side split.
  const atkN = all.atkW + all.atkL;
  const defN = all.defW + all.defL;
  if (atkN >= 10 && defN >= 10) {
    const atk = studioPct(all.atkW, atkN);
    const def = studioPct(all.defW, defN);
    const gap = atk - def;
    if (Math.abs(gap) >= 8) {
      out.push({
        title: gap > 0 ? "Attack is your stronger half" : "Defense is your stronger half",
        text: "Attack rounds: " + atk + "% won (" + all.atkW + "–" + all.atkL + "). Defense rounds: " + def + "% won (" + all.defW + "–" + all.defL + "). " +
          (gap > 0 ? "Work on retakes and holding sites on defense." : "Work on entry and mid-round defaults on attack."),
        query: "",
      });
    }
  }
  // Pistol rounds.
  const pisN = all.pistolW + all.pistolL;
  if (pisN >= 4) {
    const pct = studioPct(all.pistolW, pisN);
    out.push({
      title: pct >= 50 ? "Pistol rounds are going your way" : "Pistol rounds are slipping",
      text: "You win " + pct + "% of pistol rounds (" + all.pistolW + "–" + all.pistolL + "). " +
        (pct < 50 ? "Buy armour on pistol rounds and group up for the first fight." : "Keep the same pistol buys."),
      query: "",
    });
  }
  // Maps.
  const maps = Object.entries(all.maps).filter(([, row]) => row.games >= 3).sort((a, b) => (a[1].wins / a[1].games) - (b[1].wins / b[1].games));
  if (maps.length >= 2) {
    const [worstName, worst] = maps[0];
    const [bestName, best] = maps[maps.length - 1];
    out.push({
      title: "Weak map: " + worstName,
      text: worstName + " is " + studioPct(worst.wins, worst.games) + "% across " + worst.games + " games, your lowest. " + bestName + " is your best at " + studioPct(best.wins, best.games) + "% (max " + best.games + "). Open Lineups for " + worstName + " before you queue it.",
      query: worstName,
    });
  }
  // Agents.
  const agents = Object.entries(all.agents).filter(([, row]) => row.games >= 2).sort((a, b) => (b[1].wins / b[1].games) - (a[1].wins / a[1].games));
  if (agents.length >= 2) {
    const [bestName, best] = agents[0];
    const [worstName, worst] = agents[agents.length - 1];
    if ((best.wins / best.games) - (worst.wins / worst.games) >= 0.25) {
      out.push({
        title: "Stick with " + bestName,
        text: bestName + " is " + studioPct(best.wins, best.games) + "% over " + best.games + " games. " + worstName + " is " + studioPct(worst.wins, worst.games) + "% over " + worst.games + ". Save " + worstName + " for scrims until something changes.",
        query: worstName,
      });
    }
  }
  // Headshot trend: last 10 decided games vs the 10 before.
  const decided = (history || []).filter((match) => studioYou(match) && (resultOf(match) === true || resultOf(match) === false))
    .sort((a, b) => matchStart(b) - matchStart(a));
  const hsOf = (rows) => {
    let sum = 0, n = 0;
    for (const match of rows) { const hs = hsPercent(studioYou(match).hs); if (Number.isFinite(hs)) { sum += hs; n += 1; } }
    return n >= 3 ? sum / n : null;
  };
  if (decided.length >= 16) {
    const recent = hsOf(decided.slice(0, 10));
    const before = hsOf(decided.slice(10, 20));
    if (recent != null && before != null && Math.abs(recent - before) >= 4) {
      out.push({
        title: recent > before ? "Your aim is trending up" : "Your headshot rate dipped",
        text: "Last 10 games: " + Math.round(recent) + "% headshots. The 10 before: " + Math.round(before) + "%. " +
          (recent < before ? "Try a short aim warm-up before queueing." : "Keep the same warm-up."),
        query: "",
      });
    }
  }
  return out.slice(0, 5);
}

function studioFindMatches(query) {
  if (typeof setTab === "function") setTab("history", true);
  const box = document.getElementById("match-query");
  if (box) {
    box.value = query || "";
    box.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

function studioJournalRead() {
  const bag = readJSON("valvet-journal");
  return bag && typeof bag === "object" ? bag : {};
}

function studioJournalWrite(bag) {
  writeJSON("valvet-journal", bag);
}

function paintCoach() {
  const root = document.getElementById("coach");
  if (!root) return;
  const week = studioPeriodStats(studioWeekStart());
  const sig = [history.length, week.games, week.wins, week.kills, week.deaths, week.hsN, Math.round(week.hsSum)]
    .concat(Object.values(studioJournalRead())).join("|");
  if (root.dataset.sig === sig) return;
  root.dataset.sig = sig;
  root.className = "";
  root.replaceChildren();
  const grid = el("div", "coach-grid");
  const side = el("div", "coach-side");

  // Goals
  const goals = el("section", "desk-card coach-goals");
  goals.append(el("div", "eyebrow", "This week"), el("h2", null, "Goals"));
  const kd = week.deaths ? week.kills / week.deaths : week.kills;
  const hs = week.hsN ? week.hsSum / week.hsN : 0;
  const rows = [
    { label: "Win 5 games", value: week.wins, target: 5, text: week.wins + " / 5 wins" },
    { label: "Keep headshots at 25% or more", value: hs, target: 25, text: week.hsN ? Math.round(hs) + "% average" : "No games yet" },
    { label: "K/D of 1.0 or better", value: kd, target: 1, text: week.deaths || week.kills ? kd.toFixed(2) + " K/D" : "No games yet" },
  ];
  for (const row of rows) {
    const done = row.value >= row.target;
    const item = el("div", "coach-goal" + (done ? " done" : ""));
    const head = el("div", "coach-goal-head");
    head.append(el("b", null, row.label), el("span", null, done ? "Done" : row.text));
    const bar = el("div", "coach-bar");
    const fill = document.createElement("span");
    fill.style.width = Math.max(0, Math.min(100, (row.value / row.target) * 100)) + "%";
    bar.append(fill);
    item.append(head, bar);
    goals.append(item);
  }
  side.append(goals);

  // Journal
  const journal = el("section", "desk-card coach-journal");
  journal.append(el("div", "eyebrow", "Journal"), el("h2", null, "Today's note"));
  journal.append(el("p", "sub", "One line about what worked or what tilted you. Saved on this PC, only for today's date."));
  const today = studioDayKey(Date.now());
  const bag = studioJournalRead();
  const area = document.createElement("textarea");
  area.className = "coach-note";
  area.rows = 3;
  area.placeholder = "e.g. stopped peeking long on defense and won 3 straight";
  area.value = bag[today] || "";
  let saveTimer = 0;
  area.oninput = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const next = studioJournalRead();
      if (area.value.trim()) next[today] = area.value.trim(); else delete next[today];
      studioJournalWrite(next);
      root.dataset.sig = "";
    }, 400);
  };
  journal.append(area);
  const past = Object.keys(bag).filter((key) => key !== today && bag[key]).sort().reverse().slice(0, 6);
  if (past.length) {
    const list = el("div", "coach-notes");
    for (const key of past) {
      const row = el("div", "coach-note-row");
      row.append(el("span", null, key), el("p", null, bag[key]));
      list.append(row);
    }
    journal.append(list);
  }
  side.append(journal);

  // Insights
  const insights = el("section", "desk-card coach-insights");
  insights.append(el("div", "eyebrow", "From your games"), el("h2", null, "What to work on"));
  const list = studioCoachInsights();
  if (!list.length) {
    insights.append(el("p", "sub", "Play a few more saved games and this fills in with your opening duels, side split, pistol rounds and weak maps."));
  }
  for (const item of list) {
    const card = el("article", "coach-tip");
    card.append(el("b", null, item.title), el("p", null, item.text));
    if (item.query) {
      const go = el("button", "tiny", "Show those games");
      go.type = "button";
      go.onclick = () => studioFindMatches(item.query);
      card.append(go);
    }
    insights.append(card);
  }
  // Headshot trend: a small hoverable line over the last 12 decided games.
  const decided = (history || []).filter((match) => studioYou(match) && (resultOf(match) === true || resultOf(match) === false))
    .sort((a, b) => matchStart(b) - matchStart(a));
  const recent = decided.slice(0, 12).reverse();
  const pts = [];
  recent.forEach((match, index) => {
    const you = studioYou(match);
    const hs = hsPercent(you && you.hs);
    if (!Number.isFinite(hs)) return;
    pts.push({ hs, index, won: resultOf(match) === true, when: matchStart(match), agent: you.agent || "", map: (typeof mapName === "function" && mapName(match.map || "")) || match.map || "" });
  });
  if (pts.length >= 3) {
    const trend = el("div", "coach-trend");
    trend.append(el("div", "eyebrow", "Headshots, last " + pts.length + " games"));
    const W = 300, H = 58, pad = 8;
    const SVG = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("class", "spark");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Headshot percentage over your last " + pts.length + " games");
    const top = Math.max(40, Math.ceil(Math.max(...pts.map((p) => p.hs)) / 10) * 10);
    const x = (p) => pad + (p.index / Math.max(1, recent.length - 1)) * (W - pad * 2);
    const y = (p) => H - pad - (p.hs / top) * (H - pad * 2);
    const area = document.createElementNS(SVG, "polygon");
    area.setAttribute("points", [x(pts[0]).toFixed(1) + "," + (H - pad), ...pts.map((p) => x(p).toFixed(1) + "," + y(p).toFixed(1)), x(pts[pts.length - 1]).toFixed(1) + "," + (H - pad)].join(" "));
    area.setAttribute("class", "spark-area");
    svg.append(area);
    const line = document.createElementNS(SVG, "polyline");
    line.setAttribute("points", pts.map((p) => x(p).toFixed(1) + "," + y(p).toFixed(1)).join(" "));
    line.setAttribute("class", "spark-line");
    svg.append(line);
    for (const p of pts) {
      const dot = document.createElementNS(SVG, "circle");
      dot.setAttribute("cx", x(p).toFixed(1));
      dot.setAttribute("cy", y(p).toFixed(1));
      dot.setAttribute("r", "3.2");
      dot.setAttribute("class", "spark-dot " + (p.won ? "w" : "l"));
      const title = document.createElementNS(SVG, "title");
      title.textContent = [p.map, p.agent, p.hs + "% HS", p.won ? "Win" : "Loss", p.when ? fmtDate(new Date(p.when), { month: "short", day: "numeric" }) : ""].filter(Boolean).join(" · ");
      dot.append(title);
      svg.append(dot);
    }
    trend.append(svg);
    const avg = Math.round(pts.reduce((sum, p) => sum + p.hs, 0) / pts.length);
    trend.append(el("span", "sub", "Average " + avg + "% · dots are green on wins, red on losses. Hover a dot for the game."));
    insights.append(trend);
  }

  // Best games this act, ranked by K/D with at least one kill.
  const best = decided.map((match) => {
    const you = studioYou(match);
    const kills = Number(you.kills) || 0;
    const deaths = Number(you.deaths) || 0;
    return { match, you, kills, deaths, kd: kills / Math.max(1, deaths), won: resultOf(match) === true };
  }).filter((row) => row.kills > 0).sort((a, b) => (b.kd - a.kd) || (b.kills - a.kills)).slice(0, 3);
  if (best.length) {
    const card = el("div", "coach-best");
    card.append(el("div", "eyebrow", "Your best games this act"));
    for (const row of best) {
      const line = el("div", "coach-best-row " + (row.won ? "win" : "loss"));
      line.append(el("b", null, row.kills + " / " + row.deaths));
      const agent = row.you.agent && row.you.agent !== "Picking" && row.you.agent !== "Locked" ? row.you.agent : "";
      line.append(el("span", null, [typeof mapName === "function" ? mapName(row.match.map || "") || row.match.map : row.match.map, agent, row.won ? "Win" : "Loss", row.kd.toFixed(2) + " K/D"].filter(Boolean).join(" · ")));
      card.append(line);
    }
    insights.append(card);
  }
  grid.append(side, insights);
  root.append(grid);
}

// ---------- Rivals ----------
function studioRivals() {
  const book = new Map();
  for (const match of history || []) {
    const you = studioYou(match);
    if (!you) continue;
    const won = resultOf(match);
    const when = matchStart(match);
    const seen = new Set();
    for (const player of match.players || []) {
      if (!player || player.you) continue;
      const puuid = String(player.puuid || "").toLowerCase();
      const key = puuid || ((player.name || "") + "#" + (player.tag || "")).toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const row = book.get(key) || {
        key, name: player.name || "Player", tag: player.tag || "", puuid: player.puuid || "",
        meetings: 0, wins: 0, losses: 0, mates: 0, last: 0, agents: {}, form: [],
      };
      const mate = !!(you.team && player.team && you.team === player.team);
      if (mate) { row.mates += 1; book.set(key, row); continue; }
      row.meetings += 1;
      if (won === true) row.wins += 1; else if (won === false) row.losses += 1;
      if (when > row.last) row.last = when;
      const agent = player.agent && player.agent !== "Picking" && player.agent !== "Locked" ? player.agent : "";
      if (agent) row.agents[agent] = (row.agents[agent] || 0) + 1;
      if (player.name) row.name = player.name;
      if (player.tag) row.tag = player.tag;
      book.set(key, row);
    }
  }
  const rows = [...book.values()].filter((row) => row.meetings > 0).map((row) => {
    const agents = Object.entries(row.agents).sort((a, b) => b[1] - a[1]);
    return { ...row, agent: agents.length ? agents[0][0] : "" };
  }).sort((a, b) => (b.meetings - a.meetings) || (b.last - a.last));
  // Form needs newest-first walk, done separately so it stays cheap.
  const form = new Map();
  const ordered = (history || []).slice().sort((a, b) => matchStart(b) - matchStart(a));
  for (const match of ordered) {
    const you = studioYou(match);
    const won = resultOf(match);
    if (!you || (won !== true && won !== false)) continue;
    for (const player of match.players || []) {
      if (!player || player.you) continue;
      if (you.team && player.team && you.team === player.team) continue;
      const key = String(player.puuid || "").toLowerCase() || ((player.name || "") + "#" + (player.tag || "")).toLowerCase();
      const list = form.get(key) || [];
      if (list.length < 5) { list.push(won); form.set(key, list); }
    }
  }
  for (const row of rows) row.form = form.get(row.key) || [];
  return rows;
}

function paintRivals() {
  const root = document.getElementById("rivals");
  if (!root) return;
  const rows = studioRivals();
  const sig = rows.map((row) => [row.key, row.meetings, row.wins, row.losses, row.last, row.agent].join(":")).join("|");
  if (root.dataset.sig === sig) return;
  root.dataset.sig = sig;
  root.className = "";
  root.replaceChildren();
  if (!rows.length) {
    root.append(el("div", "empty", "Rivals show up once you have saved games with other players in them."));
    return;
  }
  const seenAtLeastTwice = rows.filter((row) => row.meetings >= 2);
  const shown = (seenAtLeastTwice.length ? seenAtLeastTwice : rows).slice(0, 24);
  const top = shown[0];
  const lead = el("p", "sub rivals-lead");
  lead.textContent = seenAtLeastTwice.length
    ? "You keep running into " + seenAtLeastTwice.length + " opponent" + (seenAtLeastTwice.length === 1 ? "" : "s") + ". Most frequent: " + top.name + (top.tag ? " #" + top.tag : "") + " (" + top.meetings + " games, " + top.wins + "–" + top.losses + " for you)."
    : "No opponent has shown up in more than one saved game yet. Here is everyone you faced in your latest games. Teammates live in Queues.";
  root.append(lead);
  const grid = el("div", "rivals-grid");
  for (const row of shown) {
    const card = el("article", "rival-card");
    const head = el("div", "rival-head");
    head.append(el("div", "duo-mark", (row.name || "?").slice(0, 1).toUpperCase()));
    const who = el("div", "rival-who");
    who.append(el("b", null, row.name + (row.tag ? " #" + row.tag : "")));
    who.append(el("span", "sub", row.meetings + " game" + (row.meetings === 1 ? "" : "s") + " · " + row.mates + " with you · " + (row.meetings - row.mates) + " against"));
    head.append(who);
    const pct = studioPct(row.wins, row.wins + row.losses);
    const stat = el("div", "duo-stat");
    stat.append(el("b", null, pct + "%"), el("span", null, row.wins + "–" + row.losses));
    head.append(stat);
    card.append(head);
    const bar = el("div", "duo-bar");
    const fill = document.createElement("span");
    fill.style.width = pct + "%";
    bar.append(fill);
    card.append(bar);
    const foot = el("div", "rival-foot");
    const facts = [];
    if (row.last) facts.push("Last met " + fmtDate(new Date(row.last), { month: "short", day: "numeric" }));
    if (row.agent) facts.push("Usually " + row.agent);
    foot.append(el("span", null, facts.join(" · ")));
    const dots = el("span", "rival-form");
    for (const won of row.form) dots.append(el("i", won ? "w" : "l"));
    foot.append(dots);
    card.append(foot);
    grid.append(card);
  }
  root.append(grid);
}

// ---------- Queues: add best map + last played to each duo card ----------
function studioDuoExtras() {
  const out = new Map();
  for (const match of history || []) {
    const you = studioYou(match);
    const won = resultOf(match);
    if (!you || (won !== true && won !== false)) continue;
    const when = matchStart(match);
    const map = (typeof mapName === "function" ? mapName(match.map || "") : "") || match.map || "";
    for (const player of match.players || []) {
      if (!player || player.you || player.enemy) continue;
      if (you.team && player.team && player.team !== you.team) continue;
      const key = String(player.puuid || "").toLowerCase();
      if (!key) continue;
      const row = out.get(key) || { maps: {}, last: 0 };
      if (map) {
        const m = row.maps[map] || (row.maps[map] = { games: 0, wins: 0 });
        m.games += 1;
        if (won) m.wins += 1;
      }
      if (when > row.last) row.last = when;
      out.set(key, row);
    }
  }
  return out;
}

// ---------- Finishing touches: post card controls, map tint, notes badges ----------
function studioInit() {
  const post = document.getElementById("post");
  const postMore = document.getElementById("post-more");
  const postClose = document.getElementById("post-close");
  if (postMore && post) {
    postMore.onclick = () => {
      const open = !post.classList.contains("open");
      post.classList.toggle("open", open);
      postMore.setAttribute("aria-expanded", open ? "true" : "false");
      postMore.textContent = open ? "Hide" : "Details";
    };
  }
  if (postClose && post) {
    postClose.onclick = () => {
      if (typeof postUntil !== "undefined") postUntil = 0;
      if (typeof postCard !== "undefined") postCard = null;
      if (typeof samplePost !== "undefined") samplePost = false;
      if (typeof paintPost === "function") paintPost();
    };
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", studioInit);
else studioInit();
