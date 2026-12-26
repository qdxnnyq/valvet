// ---------- Add-ons: pick advice, store history, patch highlights, exports,
// scouting tab and the weekly digest ----------
// Everything here only reads what the pages already have (saved matches, the
// state JSON, local storage) and paints its own cards, so the live and party
// code paths stay untouched. Agent-select advice shows map stats in ranked
// (Competitive) and the team-comp check in ranked and normal (Unrated) games.

var IDEAS_ROLES = ["Duelist", "Initiator", "Controller", "Sentinel"];

function ideasRole(agent) {
  if (typeof studioRole === "function") return studioRole(agent);
  return "";
}

function ideasMode(mode) {
  return String(mode || "").trim().toLowerCase();
}

function ideasRanked(mode) {
  return /competitive/.test(ideasMode(mode));
}

function ideasNormal(mode) {
  // Only Unrated-style games: Swiftplay, Spike Rush, Premier and the rest of
  // the short modes pop the pick card for a second and should not show it.
  const m = ideasMode(mode);
  if (/swiftplay|spike|premier|deathmatch|escalation|team deathmatch|replication|snowball|skirmish|custom/.test(m)) return false;
  return /unrated|^normal$/.test(m);
}

function ideasYou(match) {
  if (!match) return null;
  if (match.you && typeof match.you === "object" && (match.you.kills != null || match.you.agent)) return match.you;
  const list = match.players || [];
  return list.find((player) => player && player.you) || null;
}

function ideasWon(match) {
  if (!match) return null;
  if (match.won === true || match.won === false) return match.won;
  if (typeof resultOf === "function") {
    const res = resultOf(match);
    if (res === true || res === false) return res;
  }
  const a = Number(match.score1);
  const b = Number(match.score2);
  if (Number.isFinite(a) && Number.isFinite(b) && (a || b)) return a > b;
  return null;
}

function ideasMapOf(match) {
  const raw = String((match && match.map) || "");
  if (!raw) return "";
  if (typeof mapName === "function") {
    try { const pretty = mapName(raw); if (pretty) return pretty; } catch (error) {}
  }
  return raw;
}

function ideasPct(won, total) {
  if (!total) return 0;
  return Math.round((won / total) * 100);
}

function ideasDayKey(ts) {
  const d = new Date(ts || Date.now());
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function ideasRead(key, fallback) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "null");
    return raw == null ? fallback : raw;
  } catch (error) { return fallback; }
}

function ideasWrite(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) {}
}

function ideasDownload(name, text, type) {
  try {
    const blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.style.display = "none";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (error) {} }, 4000);
    return true;
  } catch (error) { return false; }
}

// ---- Agent select: map record (ranked) + team-comp check (ranked, Unrated) ----

function ideasPickModel(state) {
  const phase = String((state && state.phase) || "");
  const mode = (state && state.mode) || "";
  const allowed = ideasRanked(mode) || ideasNormal(mode);
  if (!allowed || phase !== "Agent select") return null;
  const players = Array.isArray(state.players) ? state.players : [];
  const you = players.find((player) => player && player.you) || null;
  const team = you && you.team ? you.team : "";
  const locked = players.filter((player) => {
    if (!player || !player.agent || player.agent === "Picking") return false;
    if (team) return player.team === team;
    return !player.enemy;
  });
  const counts = {};
  for (const player of locked) {
    const role = ideasRole(player.agent);
    if (role) counts[role] = (counts[role] || 0) + 1;
  }
  const missing = locked.length ? IDEAS_ROLES.filter((role) => !counts[role]) : [];
  const map = ideasMapOf(state);
  const mapKey = String(map || "").toLowerCase();
  const ranked = ideasRanked(mode);
  const book = new Map();
  let mapWins = 0;
  let mapGames = 0;
  const overall = new Map();
  for (const match of history || []) {
    const won = ideasWon(match);
    const me = ideasYou(match);
    if (!me || won === null) continue;
    const agent = String(match.agent || me.agent || "").trim();
    if (!agent) continue;
    const isRanked = ideasRanked(match.mode);
    const row = overall.get(agent) || { agent, games: 0, wins: 0 };
    row.games += 1;
    if (won) row.wins += 1;
    overall.set(agent, row);
    if (!isRanked || !mapKey) continue;
    if (ideasMapOf(match).toLowerCase() !== mapKey) continue;
    const cur = book.get(agent) || { agent, games: 0, wins: 0, kills: 0, deaths: 0 };
    cur.games += 1;
    if (won) cur.wins += 1;
    cur.kills += Number(me.kills) || 0;
    cur.deaths += Number(me.deaths) || 0;
    book.set(agent, cur);
    mapGames += 1;
    if (won) mapWins += 1;
  }
  const rows = [...book.values()].sort((a, b) => (b.games - a.games) || (b.wins - a.wins) || ((b.kills / Math.max(1, b.deaths)) - (a.kills / Math.max(1, a.deaths))));
  const suggestions = [];
  for (const role of missing) {
    const pool = rows.filter((row) => ideasRole(row.agent) === role);
    const rankedPool = pool.length ? pool : [...overall.values()].filter((row) => ideasRole(row.agent) === role).sort((a, b) => (b.wins / Math.max(1, b.games)) - (a.wins / Math.max(1, a.games)));
    const pick = pool[0] || rankedPool[0] || null;
    suggestions.push({ role, agent: pick ? pick.agent : "", record: pool[0] || null });
  }
  return { ranked, mode, map, team, locked, counts, missing, suggestions, rows, mapWins, mapGames };
}

function ideasPickFacts(model) {
  const bits = [];
  if (model.locked.length) {
    if (!model.missing.length) bits.push("Every role is covered.");
    else for (const role of model.missing) bits.push("Missing: " + role + ".");
    for (const tip of model.suggestions) {
      if (!tip.agent) continue;
      const rec = tip.record ? " (" + tip.record.wins + "–" + (tip.record.games - tip.record.wins) + " here)" : "";
      bits.push("Fill " + tip.role + " with " + tip.agent + rec + ".");
    }
  } else {
    bits.push("Waiting for agents to lock in.");
  }
  return bits;
}

function ideasPaintPickAdvice() {
  const stage = document.getElementById("stage");
  if (!stage || !stage.parentNode) return;
  const state = typeof latestState !== "undefined" ? latestState : null;
  const model = ideasPickModel(state);
  let card = document.getElementById("pick-advice");
  if (!model) {
    if (card) card.hidden = true;
    return;
  }
  const sig = [model.mode, model.map, model.locked.map((p) => (p.agent || "") + ":" + (p.team || "")).join(","), (history || []).length, (state.players || []).length].join("|");
  if (!card) {
    card = el("section", "pick-card");
    card.id = "pick-advice";
    stage.parentNode.insertBefore(card, stage);
  }
  card.hidden = false;
  if (card.dataset.sig === sig) return;
  card.dataset.sig = sig;
  card.replaceChildren();
  const head = el("div", "pick-head");
  const title = el("div");
  title.append(el("div", "eyebrow", "Agent select"));
  title.append(el("h2", null, (model.map || "Your match") + " · " + (model.mode || "Ranked")));
  head.append(title);
  const badge = el("span", "pick-mode", model.ranked ? "Ranked" : "Normal");
  head.append(badge);
  card.append(head);

  const cols = el("div", "pick-cols");
  const comp = el("div", "pick-col");
  comp.append(el("div", "eyebrow", "Team comp"));
  const facts = ideasPickFacts(model);
  const list = el("ul", "pick-list");
  for (const line of facts) list.append(el("li", null, line));
  comp.append(list);
  const chips = el("div", "pick-chips");
  for (const role of IDEAS_ROLES) {
    const count = model.counts[role] || 0;
    chips.append(el("span", "pick-chip" + (count ? " on" : " off"), role + (count ? " " + count : " · none")));
  }
  comp.append(chips);
  cols.append(comp);

  if (model.ranked) {
    const mapCol = el("div", "pick-col");
    mapCol.append(el("div", "eyebrow", "Your record here · ranked"));
    if (!model.map) {
      mapCol.append(el("p", "sub", "The map shows up once the match is ready."));
    } else if (!model.rows.length) {
      mapCol.append(el("p", "sub", "No ranked games saved on " + model.map + " yet."));
    } else {
      mapCol.append(el("p", "sub", "On " + model.map + ": " + model.mapWins + "–" + (model.mapGames - model.mapWins) + " (" + ideasPct(model.mapWins, model.mapGames) + "%) across " + model.mapGames + " ranked games."));
      const table = el("table", "pick-table");
      const hr = document.createElement("tr");
      for (const label of ["Agent", "Games", "W–L", "K/D"]) { const th = document.createElement("th"); th.textContent = label; hr.append(th); }
      table.append(hr);
      for (const row of model.rows.slice(0, 5)) {
        const tr = document.createElement("tr");
        tr.append(el("td", null, row.agent));
        tr.append(el("td", null, String(row.games)));
        tr.append(el("td", null, row.wins + "–" + (row.games - row.wins)));
        tr.append(el("td", null, (row.kills / Math.max(1, row.deaths)).toFixed(2)));
        table.append(tr);
      }
      mapCol.append(table);
    }
    cols.append(mapCol);
  }
  card.append(cols);
}

// ---- Party artwork on Live: agent picture beside the name while they are in a game ----

function ideasPartyArtInit() {
  // personCard() in 01-live.js is inside the shared scope; the icon is added
  // there directly. This only refreshes cards that were painted before the
  // first state arrived.
  const tick = () => {
    for (const row of document.querySelectorAll("#party .pcard, #friends .pcard, #live-league .pcard")) {
      const person = row.__valvetPerson;
      if (!person) continue;
      ideasStampPartyAgent(row, person);
    }
  };
  setInterval(tick, 1500);
}

function ideasStampPartyAgent(card, person) {
  if (!card || !person) return;
  const offline = String(person.state || "").toLowerCase() === "offline";
  const agent = String(person.agent || "").trim();
  if (offline || !agent || agent.toLowerCase() === "picking") return;
  if (card.querySelector(".p-agent")) return;
  const icon = (typeof agentArt === "function" && agentArt(agent)) || person.agentIcon || "";
  if (!icon) return;
  const img = document.createElement("img");
  img.className = "p-agent";
  img.alt = agent;
  img.title = agent;
  img.src = typeof cachedArt === "function" ? cachedArt(icon) : icon;
  const row = card.querySelector(".who-row") || card;
  row.append(img);
}

// ---- Store history (saved on this PC each day Valvet sees the store) ----

var IDEAS_STORE_KEY = "valvet-store-log";
var ideasStoreSig = "";

function ideasStoreLog() {
  const shop = typeof lastShop !== "undefined" ? lastShop : null;
  if (!shop) return;
  const clean = (list) => (list || []).map((item) => ({
    name: String(item && item.name || "").trim(),
    icon: String(item && item.icon || "").trim(),
  })).filter((item) => item.name);
  const offers = clean(shop.offers);
  const night = clean(shop.night);
  if (!offers.length && !night.length) return;
  const day = ideasDayKey();
  const sig = day + "|" + offers.map((item) => item.name + "@" + item.icon).join(",") + "|" + night.map((item) => item.name + "@" + item.icon).join(",");
  if (sig === ideasStoreSig) return;
  ideasStoreSig = sig;
  const log = ideasRead(IDEAS_STORE_KEY, { days: {} });
  const days = log && typeof log.days === "object" && log.days ? log.days : {};
  const art = log && typeof log.art === "object" && log.art ? log.art : {};
  const row = days[day] || { offers: [], night: [] };
  if (offers.length) row.offers = offers.map((item) => item.name);
  if (night.length) row.night = night.map((item) => item.name);
  // Skin artwork is kept by name so the history tab can show the skins that
  // were in the shop, not only their names.
  for (const item of offers.concat(night)) if (item.icon) art[item.name] = item.icon;
  const artKeys = Object.keys(art);
  for (const old of artKeys.slice(0, Math.max(0, artKeys.length - 400))) delete art[old];
  days[day] = row;
  const keys = Object.keys(days).sort();
  for (const old of keys.slice(0, Math.max(0, keys.length - 180))) delete days[old];
  ideasWrite(IDEAS_STORE_KEY, { days, art });
}

var ideasStoreTab = "shop";

function ideasStoreTabs() {
  const bar = el("div", "ideas-tabs store-tabs");
  bar.id = "store-tabs";
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", "Store pages");
  for (const [key, label] of [["shop", "Store"], ["history", "Store history"]]) {
    const button = el("button", "ideas-tab" + (ideasStoreTab === key ? " on" : ""), label);
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", ideasStoreTab === key ? "true" : "false");
    button.dataset.ideaTab = key;
    button.onclick = () => { if (ideasStoreTab === key) return; ideasStoreTab = key; ideasStoreHistoryPaint(); };
    bar.append(button);
  }
  return bar;
}

function ideasStoreArtUrl(log, name) {
  const art = log && log.art && typeof log.art === "object" ? log.art : {};
  const url = art[name] || "";
  if (!url) return "";
  return typeof cachedArt === "function" ? cachedArt(url) : url;
}

function ideasStoreInitials(name) {
  const words = String(name || "").replace(/[^A-Za-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0].toUpperCase()).join("") || "?";
}

// Small square artwork for a skin, with a monogram fallback when no picture
// was saved for it.
function ideasStoreArtBox(log, name, cls) {
  const box = el("span", cls);
  const url = ideasStoreArtUrl(log, name);
  if (url) {
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.src = url;
    img.onerror = () => {
      img.remove();
      if (!box.querySelector(".sh-mono")) box.append(el("span", "sh-mono", ideasStoreInitials(name)));
    };
    box.append(img);
  } else {
    box.append(el("span", "sh-mono", ideasStoreInitials(name)));
  }
  return box;
}

function ideasStoreChip(log, name, kind, wished) {
  const chip = el("span", "sh-chip" + (kind === "night" ? " sh-chip-night" : "") + (wished ? " sh-chip-wish" : ""));
  chip.title = name;
  chip.append(ideasStoreArtBox(log, name, "sh-chip-art"));
  chip.append(el("i", "sh-chip-name", name));
  if (wished) {
    const star = el("em", "sh-star", "★");
    star.title = "Wishlist";
    chip.append(star);
  }
  return chip;
}

function ideasStoreHistoryPaint() {
  const store = document.getElementById("store");
  const pane = document.getElementById("pane-store");
  if (!store || !pane) return;
  let bar = document.getElementById("store-tabs");
  if (!bar) {
    bar = ideasStoreTabs();
    pane.insertBefore(bar, store);
  }
  for (const button of bar.querySelectorAll(".ideas-tab")) {
    const on = button.dataset.ideaTab === ideasStoreTab;
    button.classList.toggle("on", on);
    button.setAttribute("aria-selected", on ? "true" : "false");
  }
  let host = document.getElementById("store-history");
  if (!host) {
    host = el("section", "store-history");
    host.id = "store-history";
    pane.append(host);
  }
  // Second tab: the store and bundle hide while the history is open, so the
  // tour's store steps keep landing in view on the first tab.
  const showingHistory = ideasStoreTab === "history";
  store.hidden = showingHistory;
  const bundle = document.getElementById("store-bundle");
  if (bundle) bundle.hidden = showingHistory;
  host.hidden = !showingHistory;
  if (pane.hidden || !showingHistory) return;
  const log = ideasRead(IDEAS_STORE_KEY, { days: {} });
  const days = (log && log.days) || {};
  const keys = Object.keys(days).sort();
  const wish = ideasRead("valvet-wish", []);
  const wishList = Array.isArray(wish) ? wish.map((name) => String(name || "").trim()).filter(Boolean) : [];
  const artSig = log && log.art ? Object.keys(log.art).length + ":" + Object.keys(log.art).map((k) => log.art[k]).join("").length : "0";
  const sig = keys.map((k) => k + ":" + (days[k].offers || []).join(",") + "/" + (days[k].night || []).join(",")).join("|") + "||" + wishList.join(",") + "||" + artSig + "||" + ideasDayKey();
  if (host.dataset.sig === sig) return;
  host.dataset.sig = sig;
  host.replaceChildren();
  host.append(el("div", "eyebrow", "Saved on this PC"));
  host.append(el("h2", null, "Store history"));
  host.append(el("p", "sub", "Valvet keeps a note of each day's shop offers and night market while it is open. Wishlisted skins show how often they have shown up."));
  if (!keys.length) {
    host.append(el("div", "empty", "Nothing saved yet. Open the Store once and today's offers are kept here."));
    return;
  }
  const wishSet = new Set(wishList.map((name) => name.toLowerCase()));
  const isWished = (name) => wishSet.has(String(name || "").toLowerCase());

  // Shared counts for the summary tiles and the two boxes below.
  const nightCount = new Map();
  let wishHits = 0;
  for (const name of wishList) {
    const low = name.toLowerCase();
    if (keys.some((key) => {
      const row = days[key] || {};
      return (row.offers || []).some((item) => String(item).toLowerCase() === low) || (row.night || []).some((item) => String(item).toLowerCase() === low);
    })) wishHits += 1;
  }
  for (const key of keys) for (const name of (days[key].night || [])) nightCount.set(name, (nightCount.get(name) || 0) + 1);
  const allRepeats = [...nightCount.values()].filter((n) => n > 1).length;
  const stats = el("div", "sh-stats");
  for (const [value, label, tone] of [
    [String(keys.length), "Days saved", ""],
    [wishList.length ? wishHits + "/" + wishList.length : "0", "Wishlist hits", "accent"],
    [String(nightCount.size), "Night market skins", ""],
    [String(allRepeats), "Repeats", allRepeats ? "accent" : ""],
  ]) {
    const cell = el("div", "sh-stat" + (tone ? " " + tone : ""));
    cell.append(el("b", null, value), el("span", null, String(label)));
    stats.append(cell);
  }
  host.append(stats);

  const grid = el("div", "store-hist-grid");
  if (wishList.length) {
    const wishBox = el("div", "store-hist-box");
    wishBox.append(el("div", "eyebrow", "Wishlist appearances"));
    const rows = el("div", "store-hist-rows");
    for (const name of wishList.slice(0, 8)) {
      let count = 0;
      let last = "";
      let inNight = 0;
      for (const key of keys) {
        const row = days[key] || {};
        const inOffers = (row.offers || []).some((item) => String(item).toLowerCase() === name.toLowerCase());
        const inNightRow = (row.night || []).some((item) => String(item).toLowerCase() === name.toLowerCase());
        if (inOffers) { count += 1; last = key; }
        if (inNightRow) { inNight += 1; last = key; }
      }
      const line = el("div", "store-hist-row sh-wish-row" + (count || inNight ? "" : " sh-muted"));
      line.append(ideasStoreArtBox(log, name, "sh-thumb"));
      const who = el("span", "sh-wish-name");
      who.append(el("b", null, name));
      if (count || inNight) {
        // One pip per sighting: filled for the daily shop, hollow for the night market.
        const pips = el("span", "sh-pips");
        for (let i = 0; i < Math.min(count, 8); i++) pips.append(el("i", "sh-pip"));
        for (let i = 0; i < Math.min(inNight, 8); i++) pips.append(el("i", "sh-pip night"));
        who.append(pips);
      }
      line.append(who);
      const facts = el("span", "sh-facts");
      if (!count) {
        facts.append(document.createTextNode("Not seen yet"));
      } else {
        facts.append(el("span", null, count === 1 ? "1 day in the shop" : count + " days in the shop"));
        if (inNight) {
          facts.append(document.createTextNode(" · "));
          facts.append(el("span", null, inNight === 1 ? "1 in night market" : inNight + " in night market"));
        }
        facts.append(document.createTextNode(" · "));
        facts.append(el("span", null, "last " + last));
      }
      line.append(facts);
      rows.append(line);
    }
    wishBox.append(rows);
    grid.append(wishBox);
  }
  const repeats = [...nightCount.entries()].filter((pair) => pair[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const nightBox = el("div", "store-hist-box");
  nightBox.append(el("div", "eyebrow", "Night market repeats"));
  if (repeats.length) {
    const rows = el("div", "store-hist-rows");
    for (const [name, n] of repeats) {
      const line = el("div", "store-hist-row sh-repeat-row" + (isWished(name) ? " sh-wished" : ""));
      line.append(ideasStoreArtBox(log, name, "sh-thumb"));
      line.append(el("b", null, name));
      const times = el("span", "sh-facts", "Seen " + n + " times");
      line.append(times);
      rows.append(line);
    }
    nightBox.append(rows);
  } else {
    nightBox.append(el("p", "sub", keys.length > 1 ? "No night-market skin has come back twice yet." : "Night-market repeats show up once more days are saved."));
  }
  grid.append(nightBox);
  host.append(grid);

  const daysBox = el("div", "store-hist-days");
  daysBox.append(el("div", "eyebrow", "Recent days"));
  const today = ideasDayKey();
  const cards = el("div", "sh-days");
  for (const key of keys.slice(-7).reverse()) {
    const row = days[key] || {};
    const offers = Array.isArray(row.offers) ? row.offers : [];
    const night = Array.isArray(row.night) ? row.night : [];
    const card = el("div", "sh-day" + (key === today ? " today" : ""));
    const head = el("div", "sh-day-head");
    const when = new Date(key + "T12:00:00");
    let label = key;
    try { label = typeof fmtDate === "function" ? fmtDate(when, { weekday: "short", month: "short", day: "numeric" }) : when.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }); } catch (error) { label = key; }
    head.append(el("b", "sh-day-date", label));
    if (key === today) head.append(el("span", "sh-today", "Today"));
    card.append(head);
    const offerChips = el("div", "sh-chips");
    if (offers.length) for (const name of offers) offerChips.append(ideasStoreChip(log, name, "shop", isWished(name)));
    else offerChips.append(el("span", "sh-none", "No offers saved"));
    card.append(offerChips);
    if (night.length) {
      const nightChips = el("div", "sh-chips sh-chips-night");
      for (const name of night) nightChips.append(ideasStoreChip(log, name, "night", isWished(name)));
      card.append(nightChips);
      card.append(el("div", "sh-night-text", "Night market: " + night.join(", ")));
    }
    cards.append(card);
  }
  daysBox.append(cards);
  host.append(daysBox);
}

// ---- Patches: what changed for the agents you play ----

function ideasMyAgents() {
  let list = [];
  if (typeof myAgentList === "function") { try { list = myAgentList() || []; } catch (error) { list = []; } }
  if (list.length) return list;
  const book = new Map();
  for (const match of history || []) {
    const me = ideasYou(match);
    const agent = String((match && match.agent) || (me && me.agent) || "").trim();
    if (agent) book.set(agent, (book.get(agent) || 0) + 1);
  }
  return [...book.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map((pair) => pair[0]);
}

function ideasPatchMention(line, agents) {
  return agents.find((agent) => new RegExp("\\b" + String(agent).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(line)) || "";
}

function ideasPatchLines(note, agents) {
  const raw = String((note && (note.body || note.blurb || note.content || "")) || "").replace(/<[^>]+>/g, " ");
  const lines = raw.split(/\n+/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  const out = [];
  let heading = "";
  for (const line of lines) {
    const hit = ideasPatchMention(line, agents);
    // A short line is a heading ("Jett", "Sova", "Agent updates"): it decides
    // which agent the bullets below belong to, and is not a change itself.
    const plain = !/^[-•*–—]/.test(line) && !/[.!?]$/.test(line) && line.length <= 28;
    if (plain) {
      heading = hit;
      continue;
    }
    const sentences = line.split(/(?<=[.!?])\s+/).map((part) => part.trim()).filter((part) => part.length > 8);
    for (const sentence of sentences) {
      const owner = ideasPatchMention(sentence, agents) || heading;
      if (!owner) continue;
      if (out.some((row) => row.text === sentence)) continue;
      out.push({ agent: owner, text: sentence.slice(0, 190) });
      if (out.length >= 5) return out;
    }
  }
  return out;
}

function ideasPatchForYou(notes) {
  const root = document.getElementById("patches");
  if (!root) return;
  const old = document.getElementById("patch-for-you");
  if (old) old.remove();
  const list = Array.isArray(notes) ? notes : [];
  const newest = list[0];
  if (!newest) return;
  const agents = ideasMyAgents();
  const card = el("section", "patch-foryou");
  card.id = "patch-for-you";
  card.append(el("div", "eyebrow", "For you"));
  card.append(el("h2", null, "What changed for you in " + (newest.title || "the latest patch")));
  const lolMode = typeof window.valvetIsLol === "function" && window.valvetIsLol();
  if (!agents.length) {
    card.append(el("p", "sub", lolMode ? "Play a few games or pick your champions under My champions to see the lines that mention them." : "Play a few games or pick your agents under My agents to see the lines that mention them."));
    root.prepend(card);
    return;
  }
  const chips = el("div", "pick-chips");
  for (const agent of agents.slice(0, 6)) chips.append(el("span", "pick-chip on", agent));
  card.append(chips);
  const lines = ideasPatchLines(newest, agents);
  if (!lines.length) {
    card.append(el("p", "sub", "Nothing in this patch mentions " + agents.join(", ") + " by name. Check " + (lolMode ? "My champions" : "My agents") + " for older notes."));
  } else {
    const ul = el("ul", "pick-list");
    for (const row of lines) {
      const li = el("li");
      li.append(el("b", null, row.agent + ": "));
      li.append(document.createTextNode(row.text));
      ul.append(li);
    }
    card.append(ul);
  }
  root.prepend(card);
}

// ---- History exports: CSV, JSON and a session recap image ----

function ideasCsvCell(value) {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function ideasMatchRow(match) {
  const me = ideasYou(match) || {};
  const won = ideasWon(match);
  return {
    id: String(match.id || ""),
    played: match.when || (match.started ? new Date(Number(match.started)).toISOString() : ""),
    map: ideasMapOf(match),
    mode: String(match.mode || ""),
    agent: String(match.agent || me.agent || ""),
    result: won === true ? "Win" : won === false ? "Loss" : "",
    score: (Number(match.score1) || 0) + "-" + (Number(match.score2) || 0),
    kills: Number(me.kills) || 0,
    deaths: Number(me.deaths) || 0,
    assists: Number(me.assists) || 0,
    hs: me.hs == null ? "" : me.hs,
    adr: me.adr == null ? "" : me.adr,
    acs: me.acs == null ? "" : me.acs,
    rr: me.rr == null ? "" : me.rr,
  };
}

function ideasExportRows() {
  return (history || []).map(ideasMatchRow);
}

function ideasExportCsv() {
  const rows = ideasExportRows();
  if (!rows.length) return 0;
  const cols = ["id", "played", "map", "mode", "agent", "result", "score", "kills", "deaths", "assists", "hs", "adr", "acs", "rr"];
  const lines = [cols.join(",")];
  for (const row of rows) lines.push(cols.map((col) => ideasCsvCell(row[col])).join(","));
  ideasDownload("valvet-matches-" + ideasDayKey() + ".csv", lines.join("\r\n") + "\r\n", "text/csv;charset=utf-8");
  return rows.length;
}

function ideasExportJson() {
  const rows = ideasExportRows();
  if (!rows.length) return 0;
  ideasDownload("valvet-matches-" + ideasDayKey() + ".json", JSON.stringify({ app: "Valvet", exported: new Date().toISOString(), count: rows.length, matches: rows }, null, 2), "application/json;charset=utf-8");
  return rows.length;
}

function ideasRecapModel() {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const since = midnight.getTime();
  const today = (history || []).filter((match) => {
    const when = Number(match.started) || Date.parse(match.when || "") || 0;
    return when >= since;
  });
  let wins = 0;
  let losses = 0;
  let kills = 0;
  let deaths = 0;
  let assists = 0;
  let hsSum = 0;
  let hsN = 0;
  const agents = new Map();
  let best = null;
  for (const match of today) {
    const me = ideasYou(match) || {};
    const won = ideasWon(match);
    if (won === true) wins += 1; else if (won === false) losses += 1;
    kills += Number(me.kills) || 0;
    deaths += Number(me.deaths) || 0;
    assists += Number(me.assists) || 0;
    if (me.hs != null && Number.isFinite(Number(me.hs))) { hsSum += Number(me.hs); hsN += 1; }
    const agent = String(match.agent || me.agent || "").trim();
    if (agent) {
      const row = agents.get(agent) || { agent, games: 0, wins: 0 };
      row.games += 1; if (won) row.wins += 1;
      agents.set(agent, row);
    }
    const k = Number(me.kills) || 0;
    if (!best || k > best.kills) best = { kills: k, map: ideasMapOf(match), agent };
  }
  let rr = 0;
  let rrN = 0;
  for (const point of (typeof rrPoints !== "undefined" && rrPoints) || []) {
    const when = Number(point && point.when) || 0;
    if (when >= since && Number.isFinite(Number(point.earned))) { rr += Number(point.earned); rrN += 1; }
  }
  const topAgent = [...agents.values()].sort((a, b) => (b.games - a.games) || (b.wins - a.wins))[0] || null;
  return { games: today.length, wins, losses, kills, deaths, assists, hs: hsN ? Math.round(hsSum / hsN) : null, rr: rrN ? rr : null, topAgent, best, date: ideasDayKey(since) };
}

function ideasRecapCanvas(model) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, "#1a0c14");
  grad.addColorStop(0.55, "#120910");
  grad.addColorStop(1, "#2a0f1e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 630);
  // Glow accent
  const glow = ctx.createRadialGradient(1040, 80, 10, 1040, 80, 360);
  glow.addColorStop(0, "rgba(255,95,162,0.42)");
  glow.addColorStop(1, "rgba(255,95,162,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = "#ff5fa2";
  ctx.fillRect(64, 62, 64, 6);
  ctx.fillStyle = "#ffd6e7";
  ctx.font = "700 30px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("VALVET", 64, 112);
  ctx.fillStyle = "#9b8794";
  ctx.font = "600 20px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("SESSION RECAP · " + model.date, 64, 146);
  // Big record
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 120px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(model.wins + "–" + model.losses, 64, 300);
  ctx.fillStyle = "#ff8fbd";
  ctx.font = "600 26px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(model.games + " game" + (model.games === 1 ? "" : "s") + " today", 64, 344);
  // Stat strip
  const stats = [
    ["K / D / A", model.kills + " / " + model.deaths + " / " + model.assists],
    ["HS", model.hs == null ? "—" : model.hs + "%"],
    ["RR today", model.rr == null ? "—" : (model.rr > 0 ? "+" : "") + model.rr],
    ["Top agent", model.topAgent ? model.topAgent.agent : "—"],
  ];
  const x0 = 64;
  const y0 = 410;
  const w = 260;
  stats.forEach(([label, value], index) => {
    const x = x0 + index * (w + 14);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fillRect(x, y0, w, 128);
    ctx.fillStyle = "#ff5fa2";
    ctx.fillRect(x, y0, 3, 128);
    ctx.fillStyle = "#9b8794";
    ctx.font = "600 17px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(String(label).toUpperCase(), x + 22, y0 + 40);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 34px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(String(value), x + 22, y0 + 92);
  });
  if (model.best && model.best.kills) {
    ctx.fillStyle = "#9b8794";
    ctx.font = "600 19px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Best game: " + model.best.kills + " kills on " + (model.best.map || "—") + (model.best.agent ? " · " + model.best.agent : ""), 64, 596);
  }
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.font = "600 17px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Saved matches on this PC · Valvet", 880, 596);
  return canvas;
}

function ideasSaveRecap(button) {
  const model = ideasRecapModel();
  if (!model.games) {
    if (button) { const old = button.textContent; button.textContent = "No games today"; setTimeout(() => { button.textContent = old; }, 1400); }
    return false;
  }
  const canvas = ideasRecapCanvas(model);
  const name = "valvet-recap-" + model.date + ".png";
  const done = (blob) => {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = name; a.style.display = "none";
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (error) {} }, 4000);
    } catch (error) {}
  };
  try { canvas.toBlob((blob) => { if (blob) done(blob); }, "image/png"); } catch (error) { return false; }
  if (button) { const old = button.textContent; button.textContent = "Saved"; setTimeout(() => { button.textContent = old; }, 1400); }
  return true;
}

function ideasExportBarInit() {
  const bar = document.querySelector("#pane-history .hist-bar");
  if (!bar || bar.querySelector(".ideas-export")) return;
  const wrap = el("span", "ideas-export");
  const csv = el("button", "tiny", "Export CSV");
  csv.type = "button";
  csv.id = "ideas-csv";
  csv.onclick = () => { const n = ideasExportCsv(); if (!n) csv.textContent = "Nothing to export"; };
  const json = el("button", "tiny", "Export JSON");
  json.type = "button";
  json.id = "ideas-json";
  json.onclick = () => { const n = ideasExportJson(); if (!n) json.textContent = "Nothing to export"; };
  const recap = el("button", "tiny", "Recap image");
  recap.type = "button";
  recap.id = "ideas-recap";
  recap.title = "Save a picture of today's games";
  recap.onclick = () => ideasSaveRecap(recap);
  wrap.append(csv, json, recap);
  bar.append(wrap);
}

// ---- Rivals: second tab with the scouting sheet ----

var ideasRivalTab = "rivals";

function ideasRivalsTabs() {
  const bar = el("div", "ideas-tabs");
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", "Rivals pages");
  for (const [key, label] of [["rivals", "Rivals"], ["scout", "Scouting sheet"]]) {
    const button = el("button", "ideas-tab" + (ideasRivalTab === key ? " on" : ""), label);
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", ideasRivalTab === key ? "true" : "false");
    button.dataset.ideaTab = key;
    button.onclick = () => { if (ideasRivalTab === key) return; ideasRivalTab = key; try { paintRivals(); } catch (error) {} };
    bar.append(button);
  }
  return bar;
}

var ideasScoutAll = false;
var SCOUT_TOP = 8;

function ideasPaintScout(root) {
  const rows = (typeof studioRivals === "function" ? studioRivals() : []) || [];
  const box = el("div", "scout-wrap");
  if (!rows.length) {
    box.append(el("p", "sub rivals-lead", "Rivals show up once you have saved games with other players in them."));
    root.append(box);
    return;
  }
  const sorted = rows.slice().sort((a, b) => (b.last - a.last) || (b.meetings - a.meetings));
  // A short line of totals replaces a long paragraph: players, meetings and the head-to-head record.
  let wins = 0, losses = 0, meetings = 0;
  for (const row of sorted) { wins += Number(row.wins) || 0; losses += Number(row.losses) || 0; meetings += Number(row.meetings) || 0; }
  const sum = el("div", "scout-sum");
  sum.append(el("span", "pick-chip on", sorted.length + (sorted.length === 1 ? " rival" : " rivals")));
  sum.append(el("span", "pick-chip", meetings + (meetings === 1 ? " meeting" : " meetings")));
  const recChip = el("span", "pick-chip " + (wins > losses ? "scout-good" : wins < losses ? "scout-bad" : ""), "Head-to-head " + wins + "–" + losses);
  sum.append(recChip);
  box.append(sum);

  const card = el("div", "scout-card");
  const table = el("table", "desk-table scout-table");
  const head = document.createElement("tr");
  const cols = ["Player", "Met", "W–L", "Win %", "As teammate", "Usual agent", "Last met"];
  cols.forEach((label, i) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    th.dataset.col = String(i);
    head.append(th);
  });
  table.append(head);

  const cap = ideasScoutAll ? sorted.length : Math.min(SCOUT_TOP, sorted.length);
  for (const row of sorted.slice(0, cap)) {
    const tr = document.createElement("tr");
    const who = document.createElement("td");
    const whoBox = el("div", "scout-who");
    whoBox.append(el("b", "scout-name", row.name || "Player"));
    if (row.tag) whoBox.append(el("span", "scout-tag", "#" + row.tag));
    who.append(whoBox);
    tr.append(who);

    const met = document.createElement("td");
    met.append(el("span", "scout-met", String(row.meetings) + "×"));
    tr.append(met);

    const decided = (Number(row.wins) || 0) + (Number(row.losses) || 0);
    const pct = decided ? Math.round((Number(row.wins) || 0) / decided * 100) : 0;
    const rec = document.createElement("td");
    const rw = Number(row.wins) || 0, rl = Number(row.losses) || 0;
    rec.append(el("span", "scout-rec " + (rw > rl ? "good" : rw < rl ? "bad" : "even"), rw + "–" + rl));
    tr.append(rec);

    const pctCell = document.createElement("td");
    const meter = el("span", "scout-pct " + (pct >= 60 ? "hi" : pct < 40 ? "lo" : "mid"));
    const track = document.createElement("i");
    const fill = document.createElement("b");
    fill.style.width = Math.max(4, Math.min(100, pct)) + "%";
    track.append(fill);
    meter.append(track, el("em", null, pct + "%"));
    pctCell.append(meter);
    tr.append(pctCell);

    const mates = document.createElement("td");
    mates.className = "scout-num";
    mates.textContent = String(Number(row.mates) || 0);
    tr.append(mates);

    const agentCell = document.createElement("td");
    const agentName = String(row.agent || "");
    if (agentName && typeof agentArt === "function" && agentArt(agentName)) {
      const chip = el("span", "scout-champ");
      const img = document.createElement("img");
      img.className = "scout-agent";
      img.alt = "";
      img.loading = "lazy";
      img.src = agentArt(agentName);
      chip.append(img, document.createTextNode(agentName));
      agentCell.append(chip);
    } else {
      agentCell.append(el("span", "scout-none", agentName || "—"));
    }
    tr.append(agentCell);

    const last = document.createElement("td");
    last.className = "scout-last";
    last.textContent = row.last ? typeof fmtDate === "function" ? fmtDate(new Date(row.last), { month: "short", day: "numeric" }) : new Date(row.last).toLocaleDateString() : "—";
    tr.append(last);
    table.append(tr);
  }
  card.append(table);
  box.append(card);

  if (sorted.length > SCOUT_TOP) {
    const foot = el("div", "scout-foot");
    const more = el("button", "tiny", ideasScoutAll ? "Show top " + SCOUT_TOP : "Show all " + sorted.length + " rivals");
    more.type = "button";
    more.id = "scout-more";
    more.setAttribute("aria-expanded", ideasScoutAll ? "true" : "false");
    more.onclick = () => { ideasScoutAll = !ideasScoutAll; try { paintRivals(); } catch (error) {} };
    foot.append(more);
    box.append(foot);
  }
  root.append(box);
}

// ---- Coach: weekly digest card ----

function ideasDigestModel() {
  const now = Date.now();
  const since = now - 7 * 86400000;
  let games = 0;
  let wins = 0;
  let losses = 0;
  let kills = 0;
  let deaths = 0;
  let assists = 0;
  let hsSum = 0;
  let hsN = 0;
  let dmgSum = 0;
  let dmgN = 0;
  let cs = 0;
  let minutes = 0;
  const agents = new Map();
  const maps = new Map();
  let best = null;
  for (const match of history || []) {
    const when = Number(match.started) || Date.parse(match.when || "") || 0;
    if (when < since) continue;
    const me = ideasYou(match);
    const won = ideasWon(match);
    if (!me || (won !== true && won !== false)) continue;
    games += 1;
    if (won) wins += 1; else losses += 1;
    kills += Number(me.kills) || 0;
    deaths += Number(me.deaths) || 0;
    assists += Number(me.assists) || 0;
    if (Number(me.damage) > 0) { dmgSum += Number(me.damage); dmgN += 1; }
    if (Number(me.cs) > 0 && Number(match.duration) > 0) { cs += Number(me.cs); minutes += Number(match.duration) / 60; }
    if (me.hs != null && Number.isFinite(Number(me.hs))) { hsSum += Number(me.hs); hsN += 1; }
    const agent = String(match.agent || me.agent || "").trim();
    if (agent) {
      const row = agents.get(agent) || { name: agent, games: 0, wins: 0 };
      row.games += 1; if (won) row.wins += 1;
      agents.set(agent, row);
    }
    const map = ideasMapOf(match);
    if (map) {
      const row = maps.get(map) || { name: map, games: 0, wins: 0 };
      row.games += 1; if (won) row.wins += 1;
      maps.set(map, row);
    }
    const k = Number(me.kills) || 0;
    if (!best || k > best.kills) best = { kills: k, map, agent, won };
  }
  if (!games) return null;
  const pick = (book, min) => {
    const list = [...book.values()].filter((row) => row.games >= Math.min(min, 2));
    return list.sort((a, b) => (b.wins / b.games - a.wins / a.games) || (b.games - a.games))[0] || null;
  };
  let rr = 0;
  let rrN = 0;
  for (const point of (typeof rrPoints !== "undefined" && rrPoints) || []) {
    const when = Number(point && point.when) || 0;
    if (when >= since && Number.isFinite(Number(point.earned))) { rr += Number(point.earned); rrN += 1; }
  }
  return {
    games, wins, losses, kd: kills / Math.max(1, deaths), kills, deaths, assists,
    kda: (kills + assists) / Math.max(1, deaths),
    dmg: dmgN ? Math.round(dmgSum / dmgN) : null,
    csmin: minutes > 0 ? Math.round((cs / minutes) * 10) / 10 : null,
    hs: hsN ? Math.round(hsSum / hsN) : null,
    agent: pick(agents, 2), map: pick(maps, 2), best,
    rr: rrN ? rr : null,
    lol: typeof window.valvetIsLol === "function" && window.valvetIsLol(),
  };
}

function ideasCoachDigest() {
  const model = ideasDigestModel();
  if (!model) return null;
  const card = el("section", "digest-card");
  card.id = "coach-digest";
  card.append(el("div", "eyebrow", "Last 7 days"));
  card.append(el("h2", null, "Your week at a glance"));
  const grid = el("div", "digest-grid");
  const cell = (value, label, tone) => {
    const box = el("div", "digest-cell" + (tone ? " " + tone : ""));
    box.append(el("b", null, String(value)));
    box.append(el("span", null, label));
    grid.append(box);
  };
  cell(model.wins + "–" + model.losses, model.games + " games", model.wins >= model.losses ? "good" : "bad");
  cell(model.rr == null ? "—" : (model.rr > 0 ? "+" : "") + model.rr, model.lol ? "LP change" : "RR change", model.rr == null ? "" : model.rr >= 0 ? "good" : "bad");
  if (model.lol) {
    cell(model.kda.toFixed(2), "KDA", model.kda >= 2 ? "good" : "bad");
    cell(model.csmin == null ? "—" : String(model.csmin), "CS / min");
  } else {
    cell(model.kd.toFixed(2), "K/D", model.kd >= 1 ? "good" : "bad");
    cell(model.hs == null ? "—" : model.hs + "%", "Headshot share");
  }
  card.append(grid);
  const lines = [];
  if (model.agent) lines.push((model.lol ? "Best champion: " : "Best agent: ") + model.agent.name + " (" + model.agent.wins + "–" + (model.agent.games - model.agent.wins) + " over " + model.agent.games + " games)");
  if (model.map) lines.push((model.lol ? "Best queue: " : "Best map: ") + model.map.name + " (" + model.map.wins + "–" + (model.map.games - model.map.wins) + ")");
  if (model.best) lines.push("Best game: " + model.best.kills + " kills on " + (model.best.map || "—") + (model.best.agent ? " as " + model.best.agent : ""));
  lines.push(model.lol
    ? model.kills + " kills, " + model.deaths + " deaths and " + model.assists + " assists in all"
    : model.kills + " kills and " + model.deaths + " deaths in all");
  const ul = el("ul", "pick-list");
  for (const line of lines) ul.append(el("li", null, line));
  card.append(ul);
  return card;
}

// ---- Coach: pattern insights (why games are lost, and what works) ----
//
// Everything here is read from the saved matches only. Each line needs a
// minimum amount of evidence before it is shown, and the card admits when the
// sample is small instead of guessing from one or two games.

function ideasInsightModel() {
  const rows = [];
  for (const match of history || []) {
    if (!match) continue;
    const me = ideasYou(match);
    const won = ideasWon(match);
    if (!me || (won !== true && won !== false)) continue;
    rows.push({ match, me, won, when: Number(match.started) || Date.parse(match.when || "") || 0 });
  }
  rows.sort((a, b) => a.when - b.when);
  const games = rows.length;
  const wins = rows.filter((row) => row.won).length;
  const losses = games - wins;
  const rate = games ? wins / games : 0;
  const model = { games, wins, losses, rate, min: 5, ready: games >= 5, lossReasons: [], strengths: [] };
  if (!model.ready) return model;
  const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

  let fbRounds = 0, fbWon = 0, fdRounds = 0, fdWon = 0;
  let lowKd = 0, scoredLosses = 0, closeLosses = 0, afterLossGames = 0, afterLossWins = 0;
  const agents = new Map();
  const maps = new Map();
  const mates = new Map();
  for (let index = 0; index < rows.length; index++) {
    const match = rows[index].match;
    const me = rows[index].me;
    const won = rows[index].won;
    const meId = String(me.puuid || "").toLowerCase();
    const meName = String(me.name || "").toLowerCase();
    const mine = (id, name) => {
      const v = String(id || "").toLowerCase();
      const t = String(name || "").toLowerCase();
      if (meId && v && v === meId) return true;
      if (meName && t && (t === meName || t.indexOf(meName + "#") === 0)) return true;
      return /^you\b/.test(t);
    };
    // Opening duels: rounds won after my first kill vs rounds won after my
    // first death. Only edges flagged as the round's opening kill count.
    const rounds = match.rounds || [];
    for (const edge of match.edges || []) {
      if (!edge || !edge.first) continue;
      const round = rounds.find((item) => item && item.n === edge.round);
      const roundWon = round && typeof round.won === "boolean" ? round.won : null;
      if (mine(edge.kid, edge.killer)) { fbRounds += 1; if (roundWon) fbWon += 1; }
      else if (mine(edge.vid, edge.victim)) { fdRounds += 1; if (roundWon) fdWon += 1; }
    }
    const kills = Number(me.kills) || 0;
    const deaths = Number(me.deaths) || 0;
    const assists = Number(me.assists) || 0;
    const lolRow = typeof window.valvetIsLol === "function" && window.valvetIsLol();
    if (!won && (lolRow ? (kills + assists < deaths) : (kills < deaths))) lowKd += 1;
    if (!won) {
      const s1 = Number(match.score1);
      const s2 = Number(match.score2);
      if (Number.isFinite(s1) && Number.isFinite(s2) && (s1 || s2)) {
        scoredLosses += 1;
        if (Math.abs(s1 - s2) <= 3) closeLosses += 1;
      }
    }
    if (index > 0 && !rows[index - 1].won) {
      afterLossGames += 1;
      if (won) afterLossWins += 1;
    }
    const agent = String(match.agent || me.agent || "").trim();
    if (agent) {
      const row = agents.get(agent) || { name: agent, games: 0, wins: 0 };
      row.games += 1; if (won) row.wins += 1;
      agents.set(agent, row);
    }
    const map = ideasMapOf(match);
    if (map) {
      const row = maps.get(map) || { name: map, games: 0, wins: 0 };
      row.games += 1; if (won) row.wins += 1;
      maps.set(map, row);
    }
    const myTeam = me.team || "";
    for (const player of match.players || []) {
      if (!player || player.you || player.enemy || player === me) continue;
      const name = String(player.name || "").trim();
      if (!name || /^you$/i.test(name)) continue;
      if (myTeam && player.team && player.team !== myTeam) continue;
      const key = String(player.puuid || (name + "#" + (player.tag || ""))).toLowerCase();
      const row = mates.get(key) || { name, games: 0, wins: 0 };
      row.games += 1; if (won) row.wins += 1;
      mates.set(key, row);
    }
  }
  let streak = 0;
  for (let i = rows.length - 1; i >= 0 && !rows[i].won; i--) streak += 1;
  let winStreak = 0;
  for (let i = rows.length - 1; i >= 0 && rows[i].won; i--) winStreak += 1;

  const ranked = (book, min) => [...book.values()]
    .filter((row) => row.games >= min)
    .sort((a, b) => (b.wins / b.games - a.wins / a.games) || (b.games - a.games) || a.name.localeCompare(b.name));
  const spread = (row) => row.wins + "–" + (row.games - row.wins);
  const pctOf = (row) => pct(row.wins, row.games);

  // Why games are lost.
  const reasons = [];
  const addReason = (text, pill) => { if (reasons.length < 4) reasons.push({ text, pill }); };
  if (fbRounds >= 3 && fdRounds >= 3 && fdWon / fdRounds <= fbWon / fbRounds - 0.12) {
    addReason("Your team wins " + pct(fdWon, fdRounds) + "% of rounds when you die first, " + pct(fbWon, fbRounds) + "% when you get the first kill", pct(fdWon, fdRounds) + "%");
  }
  if (losses >= 4 && lowKd / losses >= 0.6) {
    addReason((typeof window.valvetIsLol === "function" && window.valvetIsLol()
      ? "You had fewer kills and assists than deaths in "
      : "You had fewer kills than deaths in ") + lowKd + " of your " + losses + " losses", lowKd + "/" + losses);
  }
  if (streak >= 2) {
    addReason("You are on a " + streak + "-game losing streak", "×" + streak);
  }
  if (afterLossGames >= 4 && afterLossWins / afterLossGames <= 0.4 && rate - afterLossWins / afterLossGames >= 0.1) {
    addReason("You win " + pct(afterLossWins, afterLossGames) + "% right after a loss (" + afterLossGames + " games)", pct(afterLossWins, afterLossGames) + "%");
  }
  const agentRows = ranked(agents, 3);
  const mapRows = ranked(maps, 3);
  const worstMap = mapRows.length ? mapRows[mapRows.length - 1] : null;
  if (worstMap && worstMap.wins / worstMap.games <= 0.4 && worstMap.games - worstMap.wins >= 2) {
    addReason(worstMap.name + lolPick(" is your hardest map at ", " is your hardest queue at ") + pctOf(worstMap) + "% (" + spread(worstMap) + ")", pctOf(worstMap) + "%");
  }
  const worstAgent = agentRows.length ? agentRows[agentRows.length - 1] : null;
  if (worstAgent && worstAgent.wins / worstAgent.games <= rate - 0.15 && worstAgent.games - worstAgent.wins >= 2) {
    addReason(worstAgent.name + " is below your average at " + pctOf(worstAgent) + "% (" + spread(worstAgent) + ")", pctOf(worstAgent) + "%");
  }
  const early = { games: 0, wins: 0 };
  const late = { games: 0, wins: 0 };
  const dayIndex = new Map();
  for (const row of rows) {
    if (!row.when) continue;
    const day = ideasDayKey(row.when);
    const n = (dayIndex.get(day) || 0) + 1;
    dayIndex.set(day, n);
    const bucket = n <= 3 ? early : late;
    bucket.games += 1; if (row.won) bucket.wins += 1;
  }
  if (early.games >= 4 && late.games >= 4 && early.wins / early.games - late.wins / late.games >= 0.15) {
    addReason("You win " + pct(early.wins, early.games) + "% in your first three games of a day, " + pct(late.wins, late.games) + "% after that", pct(early.wins, early.games) + "% → " + pct(late.wins, late.games) + "%");
  }
  model.lossReasons = reasons;

  // What works.
  const good = [];
  const addGood = (text, pill) => { if (good.length < 4) good.push({ text, pill }); };
  const bestAgent = agentRows[0] || null;
  if (bestAgent && bestAgent.wins / bestAgent.games >= Math.max(0.5, rate + 0.05)) {
    addGood(bestAgent.name + lolPick(" is your best agent at ", " is your best champion at ") + pctOf(bestAgent) + "% (" + spread(bestAgent) + ")", pctOf(bestAgent) + "%");
  }
  const bestMap = mapRows[0] || null;
  if (bestMap && bestMap.wins / bestMap.games >= Math.max(0.5, rate + 0.05)) {
    addGood(bestMap.name + lolPick(" is your best map at ", " is your best queue at ") + pctOf(bestMap) + "% (" + spread(bestMap) + ")", pctOf(bestMap) + "%");
  }
  const bestMate = ranked(mates, 3)[0] || null;
  if (bestMate && bestMate.wins / bestMate.games >= Math.max(0.6, rate + 0.05)) {
    addGood("You win " + pctOf(bestMate) + "% with " + bestMate.name + " (" + spread(bestMate) + ")", pctOf(bestMate) + "%");
  }
  if (winStreak >= 3) {
    addGood("You are on a " + winStreak + "-game win streak", "×" + winStreak);
  }
  if (scoredLosses >= 4 && closeLosses >= 2 && closeLosses / scoredLosses >= 0.5) {
    addGood(closeLosses + " of your " + scoredLosses + lolPick(" losses were by three rounds or fewer", " losses were close on score"), closeLosses + "/" + scoredLosses);
  }
  model.strengths = good;
  return model;
}

function ideasCoachInsights() {
  if (!(history || []).length) return null;
  const model = ideasInsightModel();
  const card = el("section", "digest-card insight-card");
  card.id = "coach-insights";
  card.append(el("div", "eyebrow", "Patterns"));
  card.append(el("h2", null, "Why you lose, and what works"));
  if (!model.ready) {
    card.append(el("p", "sub", "Insights unlock after " + model.min + " saved games with a clear result. You have " + model.games + " so far."));
    return card;
  }
  const section = (title, rows, tone) => {
    if (!rows.length) return;
    const block = el("div", "insight-block " + tone);
    block.append(el("h3", null, title));
    const ul = el("ul", "insight-list");
    for (const row of rows) {
      const li = el("li", "insight-row " + tone);
      if (row.pill) li.append(el("span", "insight-pill", row.pill));
      li.append(el("p", null, row.text));
      ul.append(li);
    }
    block.append(ul);
    card.append(block);
  };
  section("Plays against you", model.lossReasons, "bad");
  section("Plays for you", model.strengths, "good");
  if (!model.lossReasons.length && !model.strengths.length) card.append(el("p", "sub", "No clear pattern in your saved games yet."));
  card.append(el("p", "sub insight-foot", "From " + model.games + " saved games on this PC. Small samples can lie."));
  return card;
}

// ---- Duo card: a shareable picture of your record with one teammate ----

function ideasDuoModel(mate) {
  const id = String((mate && mate.puuid) || "").toLowerCase();
  const name = String((mate && mate.name) || "").toLowerCase();
  const tag = String((mate && mate.tag) || "").toLowerCase();
  const rows = [];
  for (const match of history || []) {
    if (!match) continue;
    const players = match.players || [];
    const them = players.find((player) => {
      if (!player) return false;
      const pid = String(player.puuid || "").toLowerCase();
      if (id && pid && pid === id) return true;
      if (!name) return false;
      return String(player.name || "").toLowerCase() === name && (!tag || String(player.tag || "").toLowerCase() === tag);
    });
    const me = players.find((player) => player && player.you);
    if (!them || !me) continue;
    if (them.enemy || (me.team && them.team && me.team !== them.team)) continue;
    const won = ideasWon(match);
    if (won !== true && won !== false) continue;
    rows.push({ match, won, when: Number(match.started) || Date.parse(match.when || "") || 0 });
  }
  rows.sort((a, b) => a.when - b.when);
  const games = rows.length;
  const wins = rows.filter((row) => row.won).length;
  let rounds = 0;
  let scored = 0;
  for (const row of rows) {
    const s1 = Number(row.match.score1);
    const s2 = Number(row.match.score2);
    if (Number.isFinite(s1) && Number.isFinite(s2) && (s1 || s2)) { rounds += s1 + s2; scored += 1; }
  }
  let streak = 0;
  if (rows.length) {
    const sign = rows[rows.length - 1].won ? 1 : -1;
    for (let i = rows.length - 1; i >= 0 && (rows[i].won ? 1 : -1) === sign; i--) streak += sign;
  }
  const last = rows.length ? rows[rows.length - 1] : null;
  return {
    name: (mate && mate.name) || "Player",
    tag: (mate && mate.tag) || "",
    you: String((latestState && latestState.you) || "You").split("#")[0] || "You",
    games, wins, losses: games - wins,
    rate: games ? Math.round((wins / games) * 100) : 0,
    rounds: scored ? rounds / scored : 0,
    streak,
    last: last ? {
      map: ideasMapOf(last.match),
      won: last.won,
      score: Number.isFinite(Number(last.match.score1)) && Number.isFinite(Number(last.match.score2)) ? last.match.score1 + "–" + last.match.score2 : "",
    } : null,
  };
}

function ideasDuoCanvas(model) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const pen = canvas.getContext("2d");
  if (!pen) return canvas;
  const font = (weight, size) => weight + " " + size + "px 'Segoe UI', system-ui, sans-serif";
  const fit = (text, max) => {
    let out = String(text || "");
    if (pen.measureText(out).width <= max) return out;
    while (out.length > 1 && pen.measureText(out + "…").width > max) out = out.slice(0, -1);
    return out + "…";
  };
  const grad = pen.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, "#1a0c14");
  grad.addColorStop(0.55, "#120910");
  grad.addColorStop(1, "#2a0f1e");
  pen.fillStyle = grad;
  pen.fillRect(0, 0, 1200, 630);
  const glow = pen.createRadialGradient(1040, 80, 10, 1040, 80, 360);
  glow.addColorStop(0, "rgba(255,95,162,0.42)");
  glow.addColorStop(1, "rgba(255,95,162,0)");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 1200, 630);
  pen.fillStyle = "#ff5fa2";
  pen.fillRect(64, 62, 64, 6);
  pen.fillStyle = "#ffd6e7";
  pen.font = font(700, 30);
  pen.fillText("VALVET", 64, 112);
  pen.fillStyle = "#9b8794";
  pen.font = font(600, 20);
  pen.fillText("DUO CARD", 64, 146);
  // Both names
  pen.fillStyle = "#ffffff";
  pen.font = font(800, 62);
  pen.fillText(fit(model.you + "  +  " + model.name + (model.tag ? "#" + model.tag : ""), 1072), 64, 240);
  // Record
  pen.fillStyle = "#ffffff";
  pen.font = font(800, 120);
  pen.fillText(model.wins + "–" + model.losses, 64, 356);
  pen.fillStyle = "#ff8fbd";
  pen.font = font(600, 26);
  pen.fillText(model.games ? model.games + " game" + (model.games === 1 ? "" : "s") + " together · " + model.rate + "% won" : "No saved games together yet", 64, 396);
  // Stat strip
  const streak = model.streak > 0 ? "W" + model.streak : model.streak < 0 ? "L" + Math.abs(model.streak) : "—";
  const stats = [
    ["Win rate", model.games ? model.rate + "%" : "—"],
    ["Games", String(model.games)],
    ["Avg rounds", model.rounds ? model.rounds.toFixed(1) : "—"],
    ["Streak", streak],
  ];
  const cellW = 260;
  const cellY = 428;
  stats.forEach(([label, value], index) => {
    const x = 64 + index * (cellW + 16);
    pen.fillStyle = "rgba(255,255,255,0.06)";
    pen.beginPath();
    if (typeof pen.roundRect === "function") pen.roundRect(x, cellY, cellW, 108, 16); else pen.rect(x, cellY, cellW, 108);
    pen.fill();
    pen.fillStyle = "#ff5fa2";
    pen.fillRect(x, cellY + 16, 3, 76);
    pen.fillStyle = "#9b8794";
    pen.font = font(600, 17);
    pen.fillText(label.toUpperCase(), x + 22, cellY + 38);
    pen.fillStyle = "#ffffff";
    pen.font = font(700, 34);
    pen.fillText(fit(value, cellW - 40), x + 22, cellY + 84);
  });
  if (model.last) {
    pen.fillStyle = "#9b8794";
    pen.font = font(600, 19);
    pen.fillText("Last game together: " + (model.last.map || "—") + " · " + (model.last.won ? "Win" : "Loss") + (model.last.score ? " " + model.last.score : ""), 64, 592);
  }
  pen.textAlign = "right";
  pen.fillStyle = "rgba(255,255,255,0.3)";
  pen.font = font(600, 17);
  pen.fillText("Saved matches on this PC · Valvet", 1136, 592);
  pen.textAlign = "left";
  return canvas;
}

function ideasShareDuoCard(mate, button) {
  const model = ideasDuoModel(mate);
  if (!model.games) {
    if (button) { const old = button.textContent; button.textContent = "No games yet"; setTimeout(() => { button.textContent = old; }, 1400); }
    return false;
  }
  let canvas = null;
  try { canvas = ideasDuoCanvas(model); } catch (error) { return false; }
  const safe = String(model.name || "duo").replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase() || "duo";
  const name = "valvet-duo-" + safe + ".png";
  try {
    canvas.toBlob((blob) => {
      if (!blob) return;
      try {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = name; a.style.display = "none";
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => { try { URL.revokeObjectURL(url); } catch (error) {} }, 4000);
      } catch (error) {}
    }, "image/png");
  } catch (error) { return false; }
  if (button) { const old = button.textContent; button.textContent = "Saved"; setTimeout(() => { button.textContent = old; }, 1400); }
  return true;
}

// ---- Hooks ----

var ideasBasePaintDuos = typeof paintDuos === "function" ? paintDuos : null;
if (ideasBasePaintDuos) {
  paintDuos = function (id, party, matches) {
    ideasBasePaintDuos(id, party, matches);
    if (id !== "duos") return;
    const root = document.getElementById(id);
    if (!root) return;
    let lines = [];
    try { lines = duoLines(party, matches); } catch (error) { lines = []; }
    [...root.querySelectorAll(".duo")].forEach((row, index) => {
      const line = lines[index];
      if (!line || row.querySelector(".duo-share")) return;
      const btn = el("button", "tiny duo-share", "Share card");
      btn.type = "button";
      btn.onclick = (event) => { event.preventDefault(); ideasShareDuoCard({ name: line.name, tag: line.tag }, btn); };
      row.append(btn);
    });
  };
}

var ideasBasePaintRivals = typeof paintRivals === "function" ? paintRivals : null;
if (ideasBasePaintRivals) {
  paintRivals = function () {
    const root = document.getElementById("rivals");
    if (!root) return;
    if (ideasRivalTab === "rivals") {
      ideasBasePaintRivals();
      if (root.firstChild && !root.firstChild.classList.contains("ideas-tabs")) root.prepend(ideasRivalsTabs());
    } else {
      root.dataset.sig = "";
      root.className = "";
      root.replaceChildren(ideasRivalsTabs());
      ideasPaintScout(root);
    }
  };
}

var ideasBasePaintCoach = typeof paintCoach === "function" ? paintCoach : null;
if (ideasBasePaintCoach) {
  paintCoach = function () {
    ideasBasePaintCoach();
    const root = document.getElementById("coach");
    if (!root) return;
    const old = document.getElementById("coach-digest");
    if (old) old.remove();
    const oldInsights = document.getElementById("coach-insights");
    if (oldInsights) oldInsights.remove();
    const card = ideasCoachDigest();
    if (card) root.prepend(card);
    const insights = ideasCoachInsights();
    if (insights) { if (card) card.after(insights); else root.prepend(insights); }
  };
}

var ideasBasePaintPatchList = typeof paintPatchList === "function" ? paintPatchList : null;
if (ideasBasePaintPatchList) {
  paintPatchList = function (notes) {
    ideasBasePaintPatchList(notes);
    ideasPatchForYou(notes || []);
  };
}

function ideasInit() {
  ideasExportBarInit();
  ideasPartyArtInit();
  const tick = () => {
    try { ideasPaintPickAdvice(); } catch (error) {}
    try { ideasStoreLog(); } catch (error) {}
    try { ideasStoreHistoryPaint(); } catch (error) {}
  };
  tick();
  setInterval(tick, 1200);
  document.addEventListener("visibilitychange", tick);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ideasInit);
  else ideasInit();
}
