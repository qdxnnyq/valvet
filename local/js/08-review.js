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
  if (!match.date || !match.map || !match.agent || match.kills == null || match.deaths == null || match.acs == null) return "";
  return [
    reviewDay(match.date),
    match.map.toLowerCase(),
    match.agent.toLowerCase(),
    match.won == null ? "?" : String(match.won),
    match.kills,
    match.deaths,
    match.acs,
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
    const row = groups.get(name) || { name, games: 0, wins: 0, losses: 0, kills: 0, deaths: 0, hsSum: 0, hsCount: 0, acsSum: 0, acsCount: 0 };
    row.games += 1;
    if (match.won === true) row.wins += 1;
    if (match.won === false) row.losses += 1;
    if (match.kills != null) row.kills += match.kills;
    if (match.deaths != null) row.deaths += match.deaths;
    if (match.hs != null) { row.hsSum += match.hs; row.hsCount += 1; }
    if (match.acs != null) { row.acsSum += match.acs; row.acsCount += 1; }
    groups.set(name, row);
  }
  return [...groups.values()].sort((a, b) => b.games - a.games || a.name.localeCompare(b.name)).map((row) => ({
    ...row,
    kd: row.deaths ? (row.kills / row.deaths).toFixed(2) : row.kills ? row.kills + ".00" : "—",
    hs: row.hsCount ? Math.round(row.hsSum / row.hsCount) + "%" : "—",
    acs: row.acsCount ? Math.round(row.acsSum / row.acsCount) : "—",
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
function reviewRenderScrims(host) {
  const card = reviewCard("Team and scrim review", "Local import", "Import aggregate round counts from your team scrims. Data stays in this browser; names and player identifiers are ignored.");
  const form = el("div", "review-form");
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".csv,.json,text/csv,application/json";
  input.setAttribute("aria-label", "Choose scrim CSV or JSON file");
  const note = el("p", "sub", "CSV columns: date,map,attack_won,attack_total,defense_won,defense_total,pistol_won,pistol_total,postplant_won,postplant_total.");
  const message = el("p", "sub", "");
  const buttons = el("div", "set-actions");
  buttons.append(
    reviewButton("Import and replace", async () => {
      const file = input.files && input.files[0];
      if (!file) { message.textContent = "Choose a CSV or JSON file first."; return; }
      if (file.size > 1 << 20) { message.textContent = "Files must be 1 MB or smaller."; return; }
      try {
        const parsed = reviewParseScrims(await file.text(), file.name);
        if (!parsed.length || parsed.length > 1000 || parsed.some((row) => !row)) throw new Error("Every row must have valid aggregate round counts; at most 1,000 matches are allowed.");
        if (!reviewWrite("valvet-scrim-rounds", parsed)) throw new Error("Could not save this dataset in local browser storage.");
        message.textContent = "Imported " + parsed.length + " scrim matches on this PC.";
        paintRecords();
      } catch (error) {
        message.textContent = error.message || "Could not import that file.";
      }
    }, "solid"),
    reviewButton("Download CSV template", () => {
      const csv = "date,map,attack_won,attack_total,defense_won,defense_total,pistol_won,pistol_total,postplant_won,postplant_total\r\n";
      reviewDownload("valvet-scrim-template.csv", "text/csv;charset=utf-8", csv);
    })
  );
  form.append(input, buttons);
  card.append(form, note, message);
  const rows = reviewReadArray("valvet-scrim-rounds").map(reviewScrimRow).filter(Boolean);
  if (rows.length) {
    const totals = rows.reduce((sum, row) => {
      for (const [win, total] of [["attackWon", "attackTotal"], ["defenseWon", "defenseTotal"], ["pistolWon", "pistolTotal"], ["postplantWon", "postplantTotal"]]) {
        sum[win] += row[win];
        sum[total] += row[total];
      }
      return sum;
    }, { attackWon: 0, attackTotal: 0, defenseWon: 0, defenseTotal: 0, pistolWon: 0, pistolTotal: 0, postplantWon: 0, postplantTotal: 0 });
    const rate = (won, total) => total ? Math.round(won * 100 / total) + "%" : "—";
    card.append(reviewTable(["Matches", "Attack rounds", "Defense rounds", "Pistols", "Post-plants"], [[
      rows.length,
      rate(totals.attackWon, totals.attackTotal),
      rate(totals.defenseWon, totals.defenseTotal),
      rate(totals.pistolWon, totals.pistolTotal),
      rate(totals.postplantWon, totals.postplantTotal),
    ]]));
    const maps = new Map();
    for (const row of rows) maps.set(row.map, (maps.get(row.map) || 0) + 1);
    card.append(el("p", "sub", [...maps.entries()].sort((a, b) => b[1] - a[1]).map(([map, count]) => map + ": " + count).join(" · ")));
  } else card.append(el("p", "empty", "No team/scrim dataset imported."));
  host.append(card);
}
function reviewRenderSplits(host, matches) {
  const card = reviewCard("Your agent and map splits", "Saved match trends", "Combines saved match history with any screenshot entries below. It does not change official history or Session totals.");
  const agents = reviewSplit(matches, "agent");
  const maps = reviewSplit(matches, "map");
  card.append(el("h3", null, "Agents"));
  if (agents.length) card.append(reviewTable(["Agent", "Games", "W-L", "Win rate", "K/D", "HS", "ACS"], agents.map((row) => [
    row.name, row.games, row.wins + "-" + row.losses, row.winRate, row.kd, row.hs, row.acs,
  ])));
  else card.append(el("p", "empty", "Agent splits appear when saved matches include your agent."));
  card.append(el("h3", null, "Maps"));
  if (maps.length) card.append(reviewTable(["Map", "Games", "W-L", "Win rate", "K/D", "HS", "ACS"], maps.map((row) => [
    row.name, row.games, row.wins + "-" + row.losses, row.winRate, row.kd, row.hs, row.acs,
  ])));
  else card.append(el("p", "empty", "Map splits appear when saved matches are available."));
  host.append(card);
}
function reviewRenderPatchJournal(host, matches) {
  const card = reviewCard("Patch journal", "Personal notes", "Add a patch date to compare your saved results in the 14 days before and after it. This is a personal comparison, not a claim that the patch caused a change.");
  const form = el("div", "review-form");
  const title = document.createElement("input");
  title.type = "text";
  title.maxLength = 72;
  title.placeholder = "Patch or personal milestone";
  title.setAttribute("aria-label", "Patch or milestone name");
  const date = document.createElement("input");
  date.type = "date";
  date.value = reviewDay(new Date());
  date.setAttribute("aria-label", "Patch date");
  const message = el("p", "sub", "");
  const entries = reviewReadArray("valvet-patch-journal").filter((row) => row && reviewText(row.title, 72) && reviewDate(row.date));
  form.append(title, date, reviewButton("Add marker", () => {
    const cleanTitle = reviewText(title.value, 72);
    const cleanDate = reviewDate(date.value);
    if (!cleanTitle || !cleanDate) { message.textContent = "Enter a marker name and date."; return; }
    const next = [{ title: cleanTitle, date: cleanDate }, ...entries].slice(0, 100);
    if (!reviewWrite("valvet-patch-journal", next)) { message.textContent = "Could not save this journal entry locally."; return; }
    paintRecords();
  }, "solid"));
  card.append(form, message);
  if (!entries.length) card.append(el("p", "empty", "No patch or milestone markers yet."));
  for (const [index, entry] of entries.entries()) {
    const marker = el("div", "review-marker");
    const markerDate = new Date(entry.date);
    const before = new Date(markerDate.getTime() - 14 * 86400000);
    const after = new Date(markerDate.getTime() + 14 * 86400000);
    const pre = matches.filter((match) => new Date(match.date) >= before && new Date(match.date) < markerDate);
    const post = matches.filter((match) => new Date(match.date) >= markerDate && new Date(match.date) < after);
    const preMetric = reviewMetric(pre);
    const postMetric = reviewMetric(post);
    marker.append(el("b", null, entry.title), el("span", "sub", fmtDate(markerDate)));
    marker.append(el("div", "sub", "14 days before: " + preMetric.games + " games · " + preMetric.record + " · " + preMetric.kd + " K/D"));
    marker.append(el("div", "sub", "14 days after: " + postMetric.games + " games · " + postMetric.record + " · " + postMetric.kd + " K/D"));
    marker.append(reviewButton("Remove", () => {
      const next = entries.filter((_, n) => n !== index);
      reviewWrite("valvet-patch-journal", next);
      paintRecords();
    }));
    card.append(marker);
  }
  host.append(card);
}
function reviewRenderPracticeGoal(host) {
  const card = reviewCard("Practice goal", "Weekly check-ins", "Keep a local focus and log practice sessions. The count resets when a new Monday-to-Sunday week begins.");
  const currentWeek = reviewLocalWeek(new Date());
  const saved = readJSON("valvet-practice-goal") || {};
  const count = saved.week === currentWeek ? reviewInt(saved.count, 0, 1000) || 0 : 0;
  const form = el("div", "review-form");
  const focus = document.createElement("input");
  focus.type = "text";
  focus.maxLength = 72;
  focus.placeholder = "Practice focus, e.g. crosshair placement";
  focus.value = reviewText(saved.focus, 72);
  focus.setAttribute("aria-label", "Weekly practice focus");
  const target = document.createElement("input");
  target.type = "number";
  target.min = "1";
  target.max = "30";
  target.value = String(reviewInt(saved.target, 1, 30) || 3);
  target.setAttribute("aria-label", "Weekly practice check-in target");
  const message = el("p", "sub", "");
  form.append(focus, target, reviewButton("Save goal", () => {
    const targetCount = reviewInt(target.value, 1, 30);
    if (!reviewText(focus.value, 72) || targetCount == null) { message.textContent = "Add a focus and a target from 1 to 30."; return; }
    if (!reviewWrite("valvet-practice-goal", { focus: reviewText(focus.value, 72), target: targetCount, count, week: currentWeek })) {
      message.textContent = "Could not save this goal locally.";
      return;
    }
    paintRecords();
  }));
  const saveButton = form.querySelector("button");
  if (saveButton) saveButton.classList.add("solid");
  const progress = el("div", "review-marker");
  const goalName = reviewText(saved.focus, 72) || "Set a weekly focus";
  const goalTarget = reviewInt(saved.target, 1, 30) || 3;
  progress.append(el("b", null, goalName), el("div", "sub", count + " of " + goalTarget + " sessions this week"));
  progress.append(reviewButton("Log practice session", () => {
    const next = { focus: goalName, target: goalTarget, count: count + 1, week: currentWeek };
    if (reviewWrite("valvet-practice-goal", next)) paintRecords();
    else message.textContent = "Could not save this check-in locally.";
  }));
  card.append(form, message, progress);
  host.append(card);
}
function reviewRenderExports(host, matches) {
  const card = reviewCard("Export matches and trends", "Your data", "Exports stay on this PC until you choose where to save or share them. Files omit Riot IDs, player IDs, names, and screenshot images.");
  card.append(
    reviewButton("Export CSV", () => {
      const rows = reviewExportMatches(matches);
      const headers = ["date", "map", "mode", "agent", "result", "kills", "deaths", "assists", "headshot_percent", "acs", "source"];
      const csv = [headers, ...rows.map((row) => headers.map((header) => row[header]))].map((row) => row.map(reviewCSVCell).join(",")).join("\r\n");
      reviewDownload("valvet-match-trends.csv", "text/csv;charset=utf-8", csv);
    }, "solid"),
    reviewButton("Export JSON", () => reviewDownload("valvet-match-trends.json", "application/json;charset=utf-8", reviewExportJSON(matches)))
  );
  host.append(card);
}
function reviewRenderScreenshots(host) {
  const card = reviewCard("Import a match screenshot", "Screenshot import", "Choose a screenshot and let Windows built-in OCR prefill map, agent, result, and stats, or type them yourself. The image stays in this browser and is not saved or sent. Entries do not alter official history or Session totals.");
  const form = el("div", "review-form");
  const file = document.createElement("input");
  file.type = "file";
  file.accept = "image/*";
  file.setAttribute("aria-label", "Choose a match screenshot");
  const preview = el("div", "review-image-preview");
  const date = document.createElement("input");
  date.type = "date";
  date.value = reviewDay(new Date());
  date.setAttribute("aria-label", "Screenshot match date");
  const map = document.createElement("input");
  map.type = "text";
  map.maxLength = 48;
  map.placeholder = "Map";
  map.setAttribute("aria-label", "Screenshot match map");
  const agent = document.createElement("input");
  agent.type = "text";
  agent.maxLength = 32;
  agent.placeholder = "Your agent";
  agent.setAttribute("aria-label", "Your agent in screenshot match");
  const result = document.createElement("select");
  result.setAttribute("aria-label", "Screenshot match result");
  for (const [value, label] of [["", "Result unknown"], ["win", "Win"], ["loss", "Loss"]]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    result.append(option);
  }
  const numberInput = (label, max) => {
    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.max = String(max);
    input.placeholder = label;
    input.setAttribute("aria-label", label);
    return input;
  };
  const kills = numberInput("Kills", 100);
  const deaths = numberInput("Deaths", 100);
  const assists = numberInput("Assists", 100);
  const hs = numberInput("Headshot percent", 100);
  const acs = numberInput("ACS", 2000);
  const message = el("p", "sub", "");
  let imageURL = "";
  file.onchange = () => {
    if (imageURL) URL.revokeObjectURL(imageURL);
    preview.replaceChildren();
    const image = file.files && file.files[0];
    if (!image) return;
    if (!image.type.startsWith("image/") || image.size > 10 << 20) {
      file.value = "";
      message.textContent = "Choose an image smaller than 10 MB.";
      return;
    }
    imageURL = URL.createObjectURL(image);
    const img = document.createElement("img");
    img.src = imageURL;
    img.alt = "Selected match screenshot, shown locally for manual transcription";
    preview.append(img);
    message.textContent = "Screenshot preview is local only; it will not be saved with the match entry.";
  };
  const save = reviewButton("Save manual match entry", () => {
    const image = file.files && file.files[0];
    const cleanDate = reviewDate(date.value);
    const cleanMap = reviewText(map.value, 48);
    const cleanAgent = reviewText(agent.value, 32);
    const k = reviewInt(kills.value, 0, 100);
    const d = reviewInt(deaths.value, 0, 100);
    const a = assists.value ? reviewInt(assists.value, 0, 100) : 0;
    const h = hs.value ? reviewInt(hs.value, 0, 100) : 0;
    const c = reviewInt(acs.value, 0, 2000);
    if (!image || !cleanDate || !cleanMap || !cleanAgent || k == null || d == null || a == null || h == null || c == null) {
      message.textContent = "Select an image and enter a date, map, agent, kills, deaths, and ACS. Other players are not imported.";
      return;
    }
    const rows = reviewReadArray("valvet-review-screenshots");
    const manual = { date: cleanDate, map: cleanMap, agent: cleanAgent, won: result.value === "win" ? true : result.value === "loss" ? false : null, kills: k, deaths: d, assists: a, hs: h, acs: c };
    const key = reviewMatchKey({ ...manual, mode: "Screenshot entry" });
    const duplicate = reviewOfficialMatches().some((match) => reviewMatchKey(match) === key);
    if (duplicate) {
      message.textContent = "This exact result already appears in saved match history.";
      return;
    }
    if (!reviewWrite("valvet-review-screenshots", [manual, ...rows].slice(0, 900))) {
      message.textContent = "Could not save this entry in local browser storage.";
      return;
    }
    if (imageURL) URL.revokeObjectURL(imageURL);
    paintRecords();
  }, "solid");
  const ocr = reviewButton("Read screenshot (OCR)", () => {
    const image = file.files && file.files[0];
    if (!image) {
      message.textContent = "Choose a screenshot first.";
      return;
    }
    message.textContent = "Reading screenshot with Windows OCR…";
    const reader = new FileReader();
    reader.onerror = () => { message.textContent = "Couldn't read that image. Fill the fields manually."; };
    reader.onload = async () => {
      try {
        const res = await fetch("/api/ocr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: reader.result }),
        });
        const data = await res.json();
        if (!data || !data.ok) {
          message.textContent = (data && data.error) || "OCR is unavailable. Fill the fields manually.";
          return;
        }
        const fields = data.fields || {};
        let found = 0;
        if (fields.map) { map.value = fields.map; found += 1; }
        if (fields.agent) { agent.value = fields.agent; found += 1; }
        if (fields.result === "win" || fields.result === "loss") { result.value = fields.result; found += 1; }
        for (const [key, node] of [["kills", kills], ["deaths", deaths], ["assists", assists], ["hs", hs], ["acs", acs]]) {
          if (fields[key] != null) { node.value = String(fields[key]); found += 1; }
        }
        message.textContent = found
          ? "Prefilled " + found + " field" + (found === 1 ? "" : "s") + " from the screenshot. Check them before saving."
          : "OCR read the image but found no match fields. Fill them in manually.";
      } catch {
        message.textContent = "OCR is unavailable here. Fill the fields manually.";
      }
    };
    reader.readAsDataURL(image);
  });
  form.append(file, preview, ocr, date, map, agent, result, kills, deaths, assists, hs, acs, save);
  card.append(form, message);
  const rows = reviewReadArray("valvet-review-screenshots");
  if (rows.length) {
    const list = el("div", "review-list");
    rows.forEach((row, index) => {
      const line = el("div", "review-marker");
      line.append(el("b", null, reviewText(row.agent, 32) + " · " + reviewText(row.map, 48)));
      line.append(el("span", "sub", reviewDay(row.date) + " · " + row.kills + "/" + row.deaths + "/" + (row.assists || 0) + " · ACS " + row.acs));
      line.append(reviewButton("Remove", () => {
        reviewWrite("valvet-review-screenshots", rows.filter((_, n) => n !== index));
        paintRecords();
      }));
      list.append(line);
    });
    card.append(list);
  }
  host.append(card);
}
function paintReviewTools(root) {
  const matches = reviewMatches();
  const host = el("div", "review-tools");
  reviewRenderSplits(host, matches);
  reviewRenderPatchJournal(host, matches);
  reviewRenderPracticeGoal(host);
  reviewRenderExports(host, matches);
  reviewRenderScreenshots(host);
  reviewRenderScrims(host);
  root.append(host);
}
