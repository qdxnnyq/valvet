function reviewReadArray(key) {
  const rows = readJSON(key);
  return Array.isArray(rows) ? rows : [];
}
function reviewWrite(key, value) {
  try {
    localStorage.setItem("valvet-review-revision", String(Date.now()));
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
function reviewInt(value, min, max) {
  const text = String(value == null ? "" : value).trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}
function reviewDate(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(text + "T12:00:00") : new Date(text);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
function reviewDay(value) {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
function reviewText(value, max) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, max);
}
function reviewOfficialMatches() {
  return (history || []).map((match) => {
    const you = (match.players || []).find((player) => player.you);
    if (!you) return null;
    return {
      date: reviewDate(match.when),
      map: reviewText(typeof mapName === "function" ? mapName(match.map) || match.map : match.map, 48),
      mode: reviewText(match.mode, 32),
      agent: reviewText(you.agent, 32),
      won: match.won === true ? true : match.won === false ? false : null,
      kills: reviewInt(you.kills, 0, 100),
      deaths: reviewInt(you.deaths, 0, 100),
      assists: reviewInt(you.assists, 0, 100),
      hs: reviewInt(you.hs, 0, 100),
      acs: reviewInt(you.acs, 0, 2000),
      league: !!match.league,
      kda: Number.isFinite(Number(you.kda)) && you.kda !== null && you.kda !== "" ? Number(you.kda) : null,
      dmg: Number(you.damage) > 0 ? Math.round(Number(you.damage)) : null,
      csmin: match.duration > 0 && Number(you.cs) > 0 ? Math.round((Number(you.cs) / (Number(match.duration) / 60)) * 10) / 10 : null,
      source: "saved match",
    };
  }).filter((match) => match && match.date);
}
function reviewManualMatches() {
  return reviewReadArray("valvet-review-screenshots").filter((row) =>
    row && reviewDate(row.date) && reviewText(row.map, 48) && reviewText(row.agent, 32)
  ).map((row) => ({
    date: reviewDate(row.date),
    map: reviewText(row.map, 48),
    mode: "Screenshot entry",
    agent: reviewText(row.agent, 32),
    won: row.won === true ? true : row.won === false ? false : null,
    kills: reviewInt(row.kills, 0, 100),
    deaths: reviewInt(row.deaths, 0, 100),
    assists: reviewInt(row.assists, 0, 100),
    hs: reviewInt(row.hs, 0, 100),
    acs: reviewInt(row.acs, 0, 2000),
    source: "screenshot entry",
  }));
}
function reviewMatchKey(match) {
  const score = match.league ? match.kda : match.acs;
  if (!match.date || !match.map || !match.agent || match.kills == null || match.deaths == null || score == null) return "";
  return [
    reviewDay(match.date),
    match.map.toLowerCase(),
    match.agent.toLowerCase(),
    match.won == null ? "?" : String(match.won),
    match.kills,
    match.deaths,
    score,
  ].join("|");
}
function reviewMatches() {
  const saved = reviewOfficialMatches();
  const known = new Set(saved.map(reviewMatchKey).filter(Boolean));
  const manual = reviewManualMatches().filter((match) => {
    const key = reviewMatchKey(match);
    return !key || !known.has(key);
  });
  return saved.concat(manual).sort((a, b) => new Date(b.date) - new Date(a.date));
}
function reviewSplit(matches, key) {
  const groups = new Map();
  for (const match of matches) {
    const name = reviewText(match[key], 48);
    if (!name) continue;
    const row = groups.get(name) || { name, games: 0, wins: 0, losses: 0, kills: 0, deaths: 0, assists: 0, hsSum: 0, hsCount: 0, acsSum: 0, acsCount: 0, dmgSum: 0, dmgCount: 0, csSum: 0, csCount: 0, league: false };
    row.games += 1;
    if (match.won === true) row.wins += 1;
    if (match.won === false) row.losses += 1;
    if (match.kills != null) row.kills += match.kills;
    if (match.deaths != null) row.deaths += match.deaths;
    if (match.assists != null) row.assists += match.assists;
    if (match.hs != null) { row.hsSum += match.hs; row.hsCount += 1; }
    if (match.acs != null) { row.acsSum += match.acs; row.acsCount += 1; }
    if (match.dmg != null) { row.dmgSum += match.dmg; row.dmgCount += 1; }
    if (match.csmin != null) { row.csSum += match.csmin; row.csCount += 1; }
    if (match.league) row.league = true;
    groups.set(name, row);
  }
  return [...groups.values()].sort((a, b) => b.games - a.games || a.name.localeCompare(b.name)).map((row) => ({
    ...row,
    kd: row.deaths ? (row.kills / row.deaths).toFixed(2) : row.kills ? row.kills + ".00" : "—",
    kda: row.deaths || row.kills || row.assists ? ((row.kills + row.assists) / Math.max(1, row.deaths)).toFixed(2) : "—",
    hs: row.hsCount ? Math.round(row.hsSum / row.hsCount) + "%" : "—",
    acs: row.acsCount ? Math.round(row.acsSum / row.acsCount) : "—",
    dmg: row.dmgCount ? Math.round(row.dmgSum / row.dmgCount) : "—",
    csmin: row.csCount ? Math.round((row.csSum / row.csCount) * 10) / 10 : "—",
    winRate: row.wins + row.losses ? Math.round(row.wins * 100 / (row.wins + row.losses)) + "%" : "—",
  }));
}
function reviewTable(headers, rows) {
  const table = document.createElement("table");
  table.className = "desk-table";
  const head = document.createElement("tr");
  for (const label of headers) head.append(el("th", null, label));
  table.append(head);
  for (const values of rows) {
    const row = document.createElement("tr");
    for (const value of values) row.append(el("td", null, value == null ? "—" : String(value)));
    table.append(row);
  }
  const scroll = el("div", "review-table-scroll");
  scroll.append(table);
  return scroll;
}
function reviewCard(title, kicker, description) {
  const card = el("section", "desk-card review-card");
  card.append(el("div", "eyebrow", kicker), el("h2", null, title));
  if (description) card.append(el("p", "sub", description));
  return card;
}
function reviewButton(label, action, className) {
  const button = el("button", "tiny" + (className ? " " + className : ""), label);
  button.type = "button";
  button.onclick = action;
  return button;
}
function reviewDownload(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function reviewCSVCell(value) {
  let text = String(value == null ? "" : value);
  if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}
function reviewExportMatches(matches) {
  return matches.map((match) => ({
    date: match.date,
    map: match.map,
    mode: match.mode,
    agent: match.agent,
    result: match.won === true ? "Win" : match.won === false ? "Loss" : "Unknown",
    kills: match.kills,
    deaths: match.deaths,
    assists: match.assists,
    headshot_percent: match.hs,
    acs: match.acs,
    source: match.source,
  }));
}
function reviewExportJSON(matches) {
  const records = (latestState && latestState.records) || {};
  const goal = readJSON("valvet-practice-goal") || {};
  const payload = {
    exported_at: new Date().toISOString(),
    matches: reviewExportMatches(matches),
    agent_splits: reviewSplit(matches, "agent"),
    map_splits: reviewSplit(matches, "map"),
    scrim_rounds: reviewReadArray("valvet-scrim-rounds").map(reviewScrimRow).filter(Boolean),
    patch_journal: reviewReadArray("valvet-patch-journal").filter((row) =>
      row && reviewText(row.title, 72) && reviewDate(row.date)
    ).map((row) => ({ title: reviewText(row.title, 72), date: reviewDate(row.date) })),
    practice_goal: goal && reviewText(goal.focus, 72) && reviewInt(goal.target, 1, 30) != null ? {
      focus: reviewText(goal.focus, 72),
      target: reviewInt(goal.target, 1, 30),
      count: reviewInt(goal.count, 0, 1000) || 0,
      week: /^\d{4}-\d{2}-\d{2}$/.test(goal.week || "") ? goal.week : "",
    } : null,
    saved_record_summary: {
      games: records.games || 0,
      wins: records.wins || 0,
      losses: records.losses || 0,
      kills: records.kills || 0,
      deaths: records.deaths || 0,
      kd: records.kd || "—",
      hs: records.hs || "—",
      acs: records.acs || 0,
    },
  };
  return JSON.stringify(payload, null, 2);
}
function reviewMetric(matches) {
  const decided = matches.filter((match) => match.won === true || match.won === false);
  const kills = matches.reduce((sum, match) => sum + (match.kills || 0), 0);
  const deaths = matches.reduce((sum, match) => sum + (match.deaths || 0), 0);
  return {
    games: matches.length,
    record: decided.filter((match) => match.won).length + "-" + decided.filter((match) => !match.won).length,
    kd: deaths ? (kills / deaths).toFixed(2) : kills ? kills + ".00" : "—",
  };
}
function reviewLocalWeek(date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  return start.getFullYear() + "-" + String(start.getMonth() + 1).padStart(2, "0") + "-" + String(start.getDate()).padStart(2, "0");
}
function reviewScrimRow(row) {
  const date = reviewDate(row.date);
  const map = reviewText(row.map, 48);
  const values = {};
  for (const key of ["attackWon", "attackTotal", "defenseWon", "defenseTotal", "pistolWon", "pistolTotal", "postplantWon", "postplantTotal"]) {
    values[key] = reviewInt(row[key], 0, 60);
    if (values[key] == null) return null;
  }
  if (!date || !map || values.attackWon > values.attackTotal || values.defenseWon > values.defenseTotal ||
      values.pistolWon > values.pistolTotal || values.postplantWon > values.postplantTotal ||
      values.attackTotal + values.defenseTotal === 0) return null;
  return { date, map, ...values };
}
function reviewCSVParse(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  let closedQuote = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') { quoted = false; closedQuote = true; }
      else field += char;
    } else if (char === '"') {
      if (field || closedQuote) throw new Error("CSV has a quote inside an unquoted field.");
      quoted = true;
    } else if (char === ",") { row.push(field); field = ""; closedQuote = false; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = "";
      closedQuote = false;
    } else {
      if (closedQuote) throw new Error("CSV has characters after a closing quote.");
      field += char;
    }
  }
  if (quoted) throw new Error("CSV has an unclosed quoted field.");
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}
function reviewScrimFields(row, headers) {
  const values = {};
  const keys = Object.keys(row || {}).reduce((out, key) => {
    out[key.toLowerCase().replace(/[^a-z0-9]/g, "")] = row[key];
    return out;
  }, {});
  const aliases = {
    date: ["date", "playedat"],
    map: ["map", "mapname"],
    attackWon: ["attackwon", "attackwins"],
    attackTotal: ["attacktotal", "attackrounds"],
    defenseWon: ["defensewon", "defensewins"],
    defenseTotal: ["defensetotal", "defenserounds"],
    pistolWon: ["pistolwon", "pistolwins"],
    pistolTotal: ["pistoltotal", "pistolrounds"],
    postplantWon: ["postplantwon", "postplantwins"],
    postplantTotal: ["postplanttotal", "postplantrounds"],
  };
  for (const [field, candidates] of Object.entries(aliases)) {
    const key = candidates.find((candidate) => Object.prototype.hasOwnProperty.call(keys, candidate));
    if (key) values[field] = field === "date" || field === "map" ? keys[key] : reviewInt(keys[key], 0, 60);
  }
  if (headers) {
    const mapped = {};
    for (let i = 0; i < headers.length; i += 1) mapped[headers[i]] = row[i] || "";
    return reviewScrimFields(mapped);
  }
  return values.date && values.map && Object.keys(aliases).every((field) => values[field] != null) ? reviewScrimRow(values) : null;
}
function reviewParseScrims(fileText, fileName) {
  if (fileName.toLowerCase().endsWith(".json")) {
    const parsed = JSON.parse(fileText);
    const rows = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.matches) ? parsed.matches : null;
    if (!rows) throw new Error("JSON must contain a list of match rows.");
    return rows.map((row) => reviewScrimFields(row));
  }
  const rows = reviewCSVParse(fileText);
  if (rows.length < 2) throw new Error("CSV needs a header row and at least one match.");
  const headers = rows[0].map((cell) => cell.toLowerCase().replace(/[^a-z0-9]/g, ""));
  return rows.slice(1).map((cells) => reviewScrimFields(cells, headers));
}
function reviewRenderSplits(host, matches) {
  const lol = typeof window.valvetIsLol === "function" && window.valvetIsLol();
  const card = reviewCard(
    lol ? "Your champion and queue splits" : "Your agent and map splits",
    "Splits",
    lol ? "Combines your saved match history by champion and queue. It does not change official history or Session totals."
      : "Combines your saved match history by agent and map. It does not change official history or Session totals."
  );
  const agents = reviewSplit(matches, "agent");
  const maps = reviewSplit(matches, "map");
  const heads = lol ? ["Champion", "Games", "W-L", "Win rate", "KDA", "Avg damage", "CS/min"] : ["Agent", "Games", "W-L", "Win rate", "K/D", "HS", "ACS"];
  const headMaps = lol ? ["Queue", "Games", "W-L", "Win rate", "KDA", "Avg damage", "CS/min"] : ["Map", "Games", "W-L", "Win rate", "K/D", "HS", "ACS"];
  const cells = (row) => (lol
    ? [row.name, row.games, row.wins + "-" + row.losses, row.winRate, row.kda, row.dmg === "—" ? "—" : String(row.dmg).replace(/\B(?=(\d{3})+(?!\d))/g, ","), row.csmin]
    : [row.name, row.games, row.wins + "-" + row.losses, row.winRate, row.kd, row.hs, row.acs]);
  card.append(el("h3", null, lol ? "Champions" : "Agents"));
  if (agents.length) card.append(reviewTable(heads, agents.map(cells)));
  else card.append(el("p", "empty", lol ? "Champion splits appear when saved matches include your champion." : "Agent splits appear when saved matches include your agent."));
  card.append(el("h3", null, lol ? "Queues" : "Maps"));
  if (maps.length) card.append(reviewTable(headMaps, maps.map(cells)));
  else card.append(el("p", "empty", lol ? "Queue splits appear when saved matches are available." : "Map splits appear when saved matches are available."));
  host.append(card);
}
function paintReviewTools(root) {
  const matches = reviewMatches();
  const host = el("div", "review-tools");
  reviewRenderSplits(host, matches);
  root.append(host);
}
