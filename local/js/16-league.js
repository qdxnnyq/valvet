// ---------- LOLVET: League of Legends mode ----------
// A second face for Valvet. The switch under the logo flips the whole app into
// LOLVET: League logo and palette, plus five League tabs (Live, History,
// Champions, Coach, Profile) backed by the local League client through
// /api/league/state. Valvet keeps running underneath — its tabs, polling and
// identity painting are wrapped so they stay quiet while League mode is on.
// Settings is shared between both modes.
(function () {
  const GAME_KEY = "valvet-game";
  const TAB_KEY = "valvet-lol-tab";
  const TABS = ["live", "friends", "history", "queues", "champions", "records", "highlights", "clutches", "coach", "rivals", "profile", "news", "esports", "store", "collection", "watch", "clash", "game"];
  const MARK_VAL = "/pack/mark.svg";
  const MARK_LOL = "/pack/mark-lol.svg";
  const BASE_TITLE = document.title || "Valvet";
  const TITLE_LOL = BASE_TITLE.replace(/^Valvet/, "LOLVET");
  const LABELS = {
    live: "League, live", friends: "League friends", history: "Match history", queues: "Queues",
    champions: "Champions and builds", records: "Personal records", highlights: "Highlight moments",
    clutches: "Clutch games", coach: "What your games say", rivals: "Rivals", profile: "Your League profile",
    news: "League news", esports: "League esports", store: "League store", collection: "Collection",
    watch: "Watch list", clash: "Clash", game: "In game", settings: "Settings",
  };
  // Which tab needs which on-demand payload, and how long each stays fresh.
  const EXTRA_FOR = { news: "feeds", esports: "feeds", store: "store", collection: "collection", clash: "clash" };
  const EXTRA_TTL = { feeds: 10 * 60e3, store: 45e3, collection: 90e3, clash: 45e3 };

  let state = null;      // last /api/league/state payload, null before the first reply
  let fetchError = "";   // set when the request itself failed
  let sig = "";          // skip repaints when nothing changed
  let tab = "live";      // current League tab
  let busy = false;
  let lastAt = 0;
  let filter = "all";    // history mode filter
  let openId = "";       // expanded match in history
  let baseSetTab = null;
  let basePaintIdentity = null;
  let basePaintStreak = null;
  let valIdentity = null; // last identity Valvet painted, restored on switch back
  let friendFilter = "all"; // friends tab: all, online, ingame, offline
  let collFilter = "all";   // collection tab: all, owned, mastery
  let buildFor = 0;         // champion id whose recommended items are open

  // On-demand payloads (news, store, collection, Clash). Each is fetched when
  // its tab opens and re-fetched after EXTRA_TTL; failures keep the last copy.
  const EXTRA = { feeds: null, store: null, collection: null, clash: null, builds: {} };
  const extraAt = {}, extraErr = {}, extraBusy = {};
  async function loadExtra(name, force) {
    if (!name || extraBusy[name]) return;
    if (!force && EXTRA[name] && Date.now() - (extraAt[name] || 0) < (EXTRA_TTL[name] || 60e3)) return;
    extraBusy[name] = true;
    try {
      const res = await fetch("/api/league/" + name, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      EXTRA[name] = data && typeof data === "object" ? data : null;
      extraAt[name] = Date.now();
      extraErr[name] = "";
    } catch (e) {
      extraErr[name] = "LOLVET could not load this right now.";
    } finally {
      extraBusy[name] = false;
      if (isLol()) paint(true);
    }
  }
  const extraTry = {};
  async function fetchBuild(champId) {
    const key = "build:" + champId;
    if (!champId || EXTRA.builds[champId] || extraBusy[key]) return;
    if (extraTry[key] && Date.now() - extraTry[key] < 30e3) return;
    extraTry[key] = Date.now();
    extraBusy[key] = true;
    try {
      const res = await fetch("/api/league/build?champ=" + encodeURIComponent(champId), { cache: "no-store" });
      if (res.ok) EXTRA.builds[champId] = await res.json();
    } catch (e) {}
    extraBusy[key] = false;
    if (isLol()) paint(true);
  }
  async function loadBuild(champId) {
    buildFor = buildFor === champId ? 0 : champId;
    if (!buildFor || EXTRA.builds[buildFor]) { paint(true); return; }
    await fetchBuild(buildFor);
  }

  // ---------- tiny DOM helpers ----------
  const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const pill = (text, cls) => h("span", "lol-pill" + (cls ? " " + cls : ""), text);
  const card = (title, ...kids) => { const c = h("section", "lol-card"); if (title) c.append(h("h2", null, title)); kids.forEach((k) => { if (k) c.append(k); }); return c; };
  const empty = (title, line) => { const e = h("div", "lol-empty"); e.append(h("b", null, title), h("span", null, line)); return e; };
  const initial = (name) => String(name || "?").trim().slice(0, 1).toUpperCase() || "?";
  const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
  const isLol = () => document.body.getAttribute("data-game") === "lol";

  function when(ms) {
    const t = num(ms, 0);
    if (!t) return "";
    const diff = Date.now() - t;
    if (diff < 0) return "just now";
    const min = Math.floor(diff / 60000);
    if (min < 1) return "just now";
    if (min < 60) return min + "m ago";
    const hrs = Math.floor(min / 60);
    if (hrs < 24) return hrs + "h ago";
    const days = Math.floor(hrs / 24);
    if (days < 7) return days + (days === 1 ? " day ago" : " days ago");
    try { return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" }); } catch (e) { return days + "d ago"; }
  }
  function duration(sec) {
    const s = num(sec, 0);
    if (s <= 0) return "";
    return Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  }
  function kdaLine(p) {
    return num(p.kills, 0) + "/" + num(p.deaths, 0) + "/" + num(p.assists, 0);
  }

  // Normalise whatever /api/league/state gave us into a safe shape.
  function snap() {
    const raw = state && typeof state === "object" ? state : {};
    const stats = Object.assign({ games: 0, wins: 0, winRate: 0, kda: 0, streak: "", streakN: 0, form: "", champions: [], modes: [] }, raw.stats || {});
    if (!Array.isArray(stats.champions)) stats.champions = [];
    if (!Array.isArray(stats.modes)) stats.modes = [];
    const pending = !state && !fetchError;
    return {
      pending, ok: !!raw.ok, riotClient: !!raw.riotClient, friendsFrom: raw.friendsFrom || "",
      error: raw.error || (fetchError ? "Valvet's League reader is not answering" : (pending ? "Checking the League client" : "League client is not open")),
      phase: raw.phase || "", phaseLabel: raw.phaseLabel || "", queue: raw.queue || "", queueId: num(raw.queueId, 0),
      modeLabel: raw.modeLabel || "", map: raw.map || "", you: raw.you && typeof raw.you === "object" ? raw.you : {},
      champSelect: raw.champSelect && typeof raw.champSelect === "object" ? raw.champSelect : null,
      game: raw.game && typeof raw.game === "object" ? raw.game : null,
      history: Array.isArray(raw.history) ? raw.history : [], stats,
      insights: Array.isArray(raw.insights) ? raw.insights : [],
      suggest: Array.isArray(raw.suggest) ? raw.suggest : [],
      friends: Array.isArray(raw.friends) ? raw.friends : [], friendsOnline: num(raw.friendsOnline, 0),
      ranked: raw.ranked && typeof raw.ranked === "object" && raw.ranked ? raw.ranked : { entries: [] },
      lobby: raw.lobby && typeof raw.lobby === "object" ? raw.lobby : null,
      live: raw.live && typeof raw.live === "object" ? raw.live : null,
      masteries: Array.isArray(raw.masteries) ? raw.masteries : [],
      rivals: Array.isArray(raw.rivals) ? raw.rivals : [], clutches: Array.isArray(raw.clutches) ? raw.clutches : [],
      highlights: Array.isArray(raw.highlights) ? raw.highlights : [], records: Array.isArray(raw.records) ? raw.records : [],
      lpLog: Array.isArray(raw.lpLog) ? raw.lpLog : [], watch: Array.isArray(raw.watch) ? raw.watch : [],
      queues: Array.isArray(raw.queues) ? raw.queues : [],
    };
  }

  // ---------- rendering ----------
  function head(eyebrow, title, sub, pills) {
    const hd = h("div", "lol-head");
    const box = h("div");
    box.append(h("div", "lol-eyebrow", eyebrow), h("h1", null, title));
    if (sub) box.append(h("div", "lol-sub", sub));
    hd.append(box);
    if (pills && pills.length) { const wrap = h("div", "lol-pills"); pills.forEach((p) => { if (p) wrap.append(p); }); hd.append(wrap); }
    return hd;
  }

  function slotFor(name) { const s = h("div", "slot", initial(name)); if (name) s.title = name; return s; }

  function teamList(players, opts) {
    const box = h("div", "lol-team");
    const list = Array.isArray(players) ? players : [];
    if (!list.length) { box.append(h("p", "lol-empty-line", (opts && opts.empty) || "Nobody here yet.")); return box; }
    list.forEach((p) => {
      const row = h("div", "lol-row" + (p.local ? " you" : "") + (p.picking ? " picking" : ""));
      row.append(slotFor(p.champion));
      const who = h("div", "who");
      who.append(h("b", null, p.champion || (p.picking ? "Choosing…" : "No pick yet")));
      who.append(h("span", null, [p.name || (p.local ? "You" : ""), p.position].filter(Boolean).join(" · ") || "—"));
      row.append(who);
      let tag = "";
      if (opts && opts.kda) tag = kdaLine(p) + (p.local ? " · You" : "");
      else if (p.picking) tag = "Picking";
      else if (p.local) tag = "You";
      else if (p.level) tag = "Lv " + p.level;
      row.append(h("span", "tag", tag));
      box.append(row);
    });
    return box;
  }

  function pickRow(p) {
    const row = h("div", "lol-pick");
    row.append(slotFor(p.champion));
    const who = h("div", "who");
    who.append(h("b", null, p.champion || "?"), h("span", null, p.reason || ""));
    row.append(who);
    const games = num(p.games, 0);
    let wr = "";
    if (p.winRate != null && games > 0) wr = num(p.winRate, 0) + "% · " + games + (games === 1 ? " game" : " games");
    row.append(h("span", "wr" + (games > 0 && num(p.winRate, 0) < 50 ? " neg" : ""), wr));
    return row;
  }

  function matchRow(m) {
    const win = !!m.win;
    const row = h("button", "lol-match " + (win ? "win" : "loss"));
    row.type = "button";
    row.setAttribute("aria-expanded", String(openId) === String(m.id) ? "true" : "false");
    row.title = String(openId) === String(m.id) ? "Hide the scoreboard" : "Show everyone in this game";
    row.append(h("span", "res", win ? "Win" : "Loss"), h("span", "champ", initial(m.champion)));
    const meta = h("span", "meta");
    meta.append(h("b", null, (m.champion || "Unknown champion") + " · " + (m.queue || "League")));
    meta.append(h("span", null, [when(m.at), duration(m.duration) ? "lasting " + duration(m.duration) : "", num(m.level, 0) ? "level " + m.level : "", num(m.cs, 0) ? m.cs + " CS" : ""].filter(Boolean).join(" · ")));
    const multi = num(m.pentaKills, 0) ? "Pentakill" : num(m.quadraKills, 0) ? "Quadra kill" : num(m.tripleKills, 0) ? "Triple kill" : num(m.doubleKills, 0) ? (num(m.doubleKills, 0) > 1 ? m.doubleKills + "× Double kill" : "Double kill") : "";
    if (m.firstBlood) meta.append(h("em", "lol-multi fb", "First blood"));
    if (multi) meta.append(h("em", "lol-multi" + (multi === "Pentakill" ? " penta" : ""), multi));
    row.append(meta);
    const kd = h("span", "kda", kdaLine(m));
    const ratio = (num(m.kills, 0) + num(m.assists, 0)) / Math.max(1, num(m.deaths, 0));
    kd.append(h("small", null, ratio.toFixed(2) + " KDA"));
    row.append(kd);
    row.append(h("span", "more", String(openId) === String(m.id) ? "▴" : "▾"));
    row.addEventListener("click", () => { openId = String(openId) === String(m.id) ? "" : String(m.id); paint(true); });
    return row;
  }

  function matchFamily(m) {
    return queueFamily(m && m.queueId, m && m.queue, m && m.gameMode, m && m.map, m && m.family);
  }
  function detailStats(m) {
    const fam = matchFamily(m);
    const rules = modeRules(fam);
    const strip = h("div", "lol-detail-stats");
    const st = (label, value, cls) => { const x = h("span", cls || ""); x.append(h("small", null, label), h("b", null, value)); return x; };
    strip.append(st("K / D / A", kdaLine(m)));
    if (num(m.damage, 0)) strip.append(st("Damage to champs", big(m.damage)));
    if (num(m.gold, 0)) strip.append(st("Gold", big(m.gold)));
    if (rules.cs && num(m.cs, 0)) strip.append(st("CS", big(m.cs)));
    if (rules.vision && num(m.vision, 0)) strip.append(st("Vision score", String(m.vision)));
    if (num(m.spree, 0)) strip.append(st("Best spree", String(m.spree)));
    if (m.firstBlood) strip.append(st("First blood", "Yes"));
    const multi = num(m.pentaKills, 0) ? "Pentakill" : num(m.quadraKills, 0) ? "Quadra kill" : num(m.tripleKills, 0) ? "Triple kill" : num(m.doubleKills, 0) ? "Double kill" : "";
    if (multi) strip.append(st("Multi-kill", multi));
    const note = h("p", "lol-note lol-mode-note", modeNote(fam));
    if (fam !== "rift") note.dataset.family = fam;
    const wrap = h("div", "lol-detail-wrap");
    wrap.append(strip, note);
    return wrap;
  }

  function matchDetail(m) {
    const outer = h("div", "lol-detail-outer");
    outer.append(detailStats(m));
    const box = h("div", "lol-match-detail");
    outer.append(box);
    const players = Array.isArray(m.players) ? m.players : [];
    if (!players.length) { box.style.gridTemplateColumns = "1fr"; box.append(h("p", "lol-empty-line", "No scoreboard was saved for this game — it was recorded before players were included.")); return outer; }
    const teams = new Map();
    players.forEach((p) => { const key = num(p.team, 0) || 100; if (!teams.has(key)) teams.set(key, []); teams.get(key).push(p); });
    const keys = [...teams.keys()];
    // The local player's team is the one marked local; otherwise the first team.
    let localTeam = keys[0];
    players.forEach((p) => { if (p.local) localTeam = num(p.team, 0) || 100; });
    keys.sort((a, b) => (a === localTeam ? -1 : 0) - (b === localTeam ? -1 : 0));
    keys.forEach((key) => {
      const col = h("div");
      const won = key === localTeam ? !!m.win : !m.win;
      col.append(h("h4", null, (key === localTeam ? "Your team" : "Enemy team") + " · " + (won ? "win" : "loss")));
      teams.get(key).forEach((p) => {
        const line = h("div", "p" + (p.local ? " you" : ""));
        line.append(h("b", null, (p.champion || "?") + " — " + (p.name || "Unknown")));
        line.append(h("span", null, kdaLine(p)));
        col.append(line);
      });
      box.append(col);
    });
    return outer;
  }

  // lolWait is the same waiting card Valvet Live shows: the cat, the sweep
  // and the pips, driven by what the League client reports right now.
  function lolWait(s) {
    const box = h("section", "lol-wait");
    box.append(h("div", "wait-scan"));
    const scene = h("div", "wait-scene");
    const cat = h("div", "wait-cat");
    const img = h("img");
    img.src = "/wait.gif"; img.alt = "";
    cat.append(img);
    const copy = h("div");
    copy.append(h("div", "lol-eyebrow", "Live"), h("h1", null, "Waiting for a live game"));
    let sub = "";
    if (s.pending) sub = "One moment — reading the League client on this PC…";
    else if (!s.ok) sub = s.error + " — open League and this page fills in by itself. Friends stay in the Riot Client either way.";
    else if (/^(InProgress|GameStart|Reconnect)$/.test(s.phase || "")) sub = "The game is starting or reconnecting — the live board joins as soon as the game answers.";
    else {
      sub = [s.queue, s.phaseLabel && s.phaseLabel !== "None" ? s.phaseLabel : "", s.map].filter(Boolean).join(" · ");
      sub = sub ? sub + " — champion select, your team and pick ideas show up here automatically." : "Champion select, your team and pick ideas show up here automatically.";
    }
    copy.append(h("p", "sub", sub));
    const pips = h("div", "wait-pips");
    pips.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 4; i++) pips.append(h("i"));
    copy.append(pips);
    scene.append(cat, copy);
    box.append(scene);
    return box;
  }

  function paintLive(root, s) {
    const you = s.you || {};
    const pills = [];
    if (s.ok) {
      if (s.queue) pills.push(pill(s.queue, s.modeLabel === "Mayhem" ? "gold" : "blue"));
      if (s.phaseLabel) pills.push(pill(s.phaseLabel, "live"));
      if (s.map) pills.push(pill(s.map));
    } else pills.push(pill(s.error, s.pending ? "" : "off"));
    const who = you.name ? you.name + (you.tag ? "#" + you.tag : "") + (you.level ? " · Level " + you.level : "") : "";
    root.append(head("LOLVET Live", "League, live", who || (s.ok ? "Signed in on the League client" : "Open the League client to go live"), pills));

    if (s.champSelect) {
      root.append(paintChampSelect(s));
    } else if (s.live && s.live.ok) {
      root.append(liveHero(s));
    } else if (s.game) {
      root.append(paintGame(s));
    } else {
      // Same "Waiting for a live game" scene as Valvet Live while no League
      // game is in progress. The lobby card sits under it once you are in one.
      root.append(lolWait(s));
      if (s.ok && s.lobby && Array.isArray(s.lobby.members) && s.lobby.members.length) {
        root.append(card("Lobby · " + s.lobby.members.length + (s.lobby.maxSize ? " / " + s.lobby.maxSize : ""), teamList(s.lobby.members, { empty: "Waiting for players to join." })));
      }
    }

    // Saved games stay useful in every phase, including with the client closed.
    const recent = s.history.slice(0, 4);
    const side = h("div", "lol-grid");
    const left = h("div");
    const rc = card("Recent games");
    if (recent.length) {
      const list = h("div");
      recent.forEach((m) => list.append(matchRow(m)));
      rc.append(list);
      const more = h("button", "tiny", "Open League history →");
      more.type = "button"; more.style.marginTop = "10px";
      more.addEventListener("click", () => show("history"));
      rc.append(more);
    } else rc.append(h("p", "lol-empty-line", "No League games saved yet. Your first finished game lands here within a few seconds."));
    left.append(rc);
    side.append(left);
    const right = h("div");
    right.append(paintStatsCard(s.stats, "At a glance"));
    side.append(right);
    root.append(side);
  }

  function paintChampSelect(s) {
    const cs = s.champSelect || {};
    const team = Array.isArray(cs.myTeam) ? cs.myTeam : [];
    const foes = Array.isArray(cs.enemies) ? cs.enemies : [];
    const bench = Array.isArray(cs.bench) ? cs.bench : [];
    const wrap = h("div");
    const hero = h("section", "lol-hero");
    const ph = h("div", "phase");
    const title = cs.myPick ? (cs.locked ? "Locked in: " + cs.myPick : "Your pick: " + cs.myPick) : "Pick your champion";
    ph.append(h("b", null, "Champion select"), h("h1", null, title),
      h("p", null, [s.queue || "League", s.map].filter(Boolean).join(" · ") + " — your team, the enemy picks and the bench update live."));
    hero.append(ph);
    if (num(cs.timer, 0) > 0) {
      const t = h("div", "lol-timer"); t.append(h("b", null, String(num(cs.timer, 0))), h("small", null, "sec")); t.title = "Time left in this phase";
      hero.append(t);
    }
    wrap.append(hero);
    const csPills = [];
    if (num(cs.rerolls, 0) > 0 && cs.allowReroll) csPills.push(pill(cs.rerolls + (num(cs.rerolls, 0) === 1 ? " reroll left" : " rerolls left"), "gold"));
    if (Array.isArray(cs.bans) && cs.bans.length) csPills.push(pill("Bans · " + cs.bans.join(", "), "off"));
    if (csPills.length) { const row = h("div", "lol-pills lol-cs-pills"); csPills.forEach((p) => row.append(p)); wrap.append(row); }

    const grid = h("div", "lol-grid");
    const left = h("div");
    left.append(card("Your team", teamList(team, { empty: "Waiting for your team to load in." })));
    left.append(card("Enemy team", teamList(foes.map((f) => Object.assign({}, f, { picking: false })), { empty: "Enemy picks stay hidden until the game starts." })));
    grid.append(left);

    const right = h("div");
    const pickCard = card("Pick helper");
    if (s.suggest.length) {
      const list = h("div", "lol-picks");
      s.suggest.forEach((p) => list.append(pickRow(p)));
      pickCard.append(list, h("p", "lol-note", "Ranked from your saved games, the roles your team still lacks and the champions on your bench. Nothing is picked for you."));
    } else pickCard.append(h("p", "lol-empty-line", "Play a few games, or wait for the bench to fill, and pick ideas appear here."));
    right.append(pickCard);
    const pickId = num(cs.myPickId, 0);
    if (pickId > 0) {
      right.append(card("Recommended items · " + (cs.myPick || "your pick"), buildPanel(pickId)));
      if (!EXTRA.builds[pickId]) fetchBuild(pickId);
    }
    const benchCard = card("Bench · " + bench.length);
    if (bench.length) { const b = h("div", "lol-bench"); bench.forEach((name) => b.append(h("span", null, name))); benchCard.append(b); }
    else benchCard.append(h("p", "lol-empty-line", "No bench champions right now."));
    right.append(benchCard);
    grid.append(right);
    wrap.append(grid);
    return wrap;
  }

  function paintGame(s) {
    const g = s.game || {};
    const wrap = h("div");
    const hero = h("section", "lol-hero");
    const ph = h("div", "phase");
    ph.append(h("b", null, "In game"), h("h1", null, [s.queue, s.map].filter(Boolean).join(" · ") || "Game in progress"),
      h("p", null, "Live team boards straight from the League client. Full K/D/A lands in History when the game ends."));
    hero.append(ph);
    wrap.append(hero);
    const grid = h("div", "lol-grid");
    grid.append(card("Your side", teamList(g.teamOne, { kda: true, empty: "Waiting for your team." })));
    grid.append(card("Other side", teamList(g.teamTwo, { kda: true, empty: "Waiting for the other team." })));
    wrap.append(grid);
    return wrap;
  }

  function paintStatsCard(st, title) {
    const tiles = h("div", "lol-stats");
    tiles.style.marginBottom = "0";
    const tile = (val, label, cls) => { const t = h("div", "lol-stat" + (cls ? " " + cls : "")); t.append(h("b", null, String(val)), h("span", null, label)); return t; };
    tiles.append(tile(num(st.games, 0), "Saved games"), tile(num(st.winRate, 0) + "%", "Win rate", num(st.winRate, 0) >= 55 && num(st.games, 0) >= 2 ? "good" : (num(st.games, 0) >= 3 && num(st.winRate, 0) <= 40 ? "bad" : "")), tile(num(st.kda, 0).toFixed(2), "KDA", "gold"));
    const c = h("section", "lol-card");
    if (title) c.append(h("h2", null, title));
    c.append(tiles);
    return c;
  }

  function paintHistory(root, s) {
    const pills = [];
    if (s.stats.games) pills.push(pill(s.stats.games + (s.stats.games === 1 ? " saved" : " saved"), "blue"), pill(s.stats.winRate + "% win rate"));
    root.append(head("LOLVET History", "Match history", s.history.length ? "Read from the League client's match history on this PC · newest first" : "Nothing read yet", pills));
    if (!s.history.length) {
      root.append(empty("No League games yet", "Open the League client and your recent games — Mayhem, ARAM, Rift, Arena and the rest — load here from its match history within a few seconds. You do not need to have played them with LOLVET running. Up to 200 games are kept on this PC."));
      return;
    }
    const counts = new Map();
    s.history.forEach((m) => { const q = m.queue || "League"; counts.set(q, (counts.get(q) || 0) + 1); });
    if (filter !== "all" && !counts.has(filter)) filter = "all";
    const filters = h("div", "lol-filters");
    const opts = [["all", "All · " + s.history.length]].concat([...counts.entries()].map(([q, n]) => [q, q + " · " + n]));
    opts.forEach(([key, label]) => {
      const b = h("button", key === filter ? "on" : "", label);
      b.type = "button"; b.setAttribute("aria-pressed", key === filter ? "true" : "false");
      b.addEventListener("click", () => { filter = key; openId = ""; paint(true); });
      filters.append(b);
    });
    root.append(filters);
    const list = s.history.filter((m) => filter === "all" || (m.queue || "League") === filter);
    list.forEach((m) => {
      root.append(matchRow(m));
      if (openId !== "" && String(openId) === String(m.id)) root.append(matchDetail(m));
    });
  }

  function buildPanel(champId) {
    const b = EXTRA.builds[champId];
    const box = h("div", "lol-build");
    if (!b) { box.append(h("p", "lol-empty-line", "Reading your saved games for this champion…")); return box; }
    const games = num(b.games, 0);
    const group = (title, list) => {
      if (!Array.isArray(list) || !list.length) return;
      const col = h("div", "lol-build-col");
      col.append(h("h4", null, title));
      list.forEach((it) => {
        const row = h("div", "lol-build-item");
        if (it.desc) row.title = it.desc;
        row.append(pic(it.icon, it.name, "item"));
        const who = h("div", "who");
        who.append(h("b", null, it.name || ("Item " + it.id)), h("span", null, [it.count + " of " + games + (games === 1 ? " game" : " games"), num(it.total, 0) ? big(it.total) + " gold" : ""].filter(Boolean).join(" · ")));
        if (it.desc) who.append(h("em", "lol-build-desc", it.desc));
        row.append(who);
        col.append(row);
      });
      box.append(col);
    };
    group("Core items", b.core); group("Boots", b.boots); group("Starting items", b.starters); group("Trinkets", b.trinkets);
    if (!box.childNodes.length) box.append(h("p", "lol-empty-line", b.note || "No item data saved for this champion yet."));
    else {
      const meta = [];
      if (games) meta.push(games + (games === 1 ? " saved game" : " saved games") + " on " + (b.champion || "this champion"));
      if (b.winRate != null && games > 0) meta.push(b.winRate + "% won");
      if (num(b.coreCost, 0)) meta.push("Core build " + big(b.coreCost) + " gold");
      meta.push("Built on this PC from the items your finished games bought most — no website needed");
      box.append(h("p", "lol-note lol-build-note", meta.join(" · ")));
      if (b.note) box.append(h("p", "lol-note lol-build-note", b.note));
    }
    return box;
  }

  function paintChampions(root, s) {
    const champs = (s.stats.champions || []).slice().sort((a, b) => num(b.games, 0) - num(a.games, 0) || num(b.winRate, 0) - num(a.winRate, 0));
    const mastery = new Map();
    (s.masteries || []).forEach((m) => mastery.set(num(m.championId, 0), m));
    const pills = [pill(champs.length + (champs.length === 1 ? " champion" : " champions"), "blue")];
    if ((s.masteries || []).length) pills.push(pill((s.masteries || []).length + " masteries read", "gold"));
    root.append(head("LOLVET Champions", "Your champion pool", "Win rate, KDA and masteries · open a champion for items your saved games bought most", pills));
    if (!champs.length && !(s.masteries || []).length) {
      root.append(empty("No champion data yet", "Once a game is saved, every champion you played shows up here with win rate, KDA and masteries. With the League client open, your top masteries load too."));
      return;
    }
    if (champs.length) {
      const c = card("From your saved games");
      champs.forEach((x) => {
        const m = mastery.get(num(x.championId, 0));
        const row = h("div", "lol-champ");
        const slot = slotFor(x.champion);
        if (m && num(m.level, 0)) slot.append(h("i", "lol-mastery", String(m.level)));
        row.append(slot);
        const nm = h("div", "nm");
        nm.append(h("b", null, x.champion || "Unknown"), h("span", null, [num(x.games, 0) + (num(x.games, 0) === 1 ? " game" : " games"), (x.roles || []).join(" · "), m && num(m.points, 0) ? big(m.points) + " mastery" : ""].filter(Boolean).join(" · ")));
        row.append(nm);
        const mid = h("div", "lol-champ-mid");
        const bar = h("div", "bar"); const fill = h("i"); fill.style.width = Math.max(0, Math.min(100, num(x.winRate, 0))) + "%"; bar.append(fill);
        bar.title = num(x.wins, 0) + " wins in " + num(x.games, 0) + (num(x.games, 0) === 1 ? " game" : " games");
        mid.append(bar, h("span", "val", num(x.winRate, 0) + "%"));
        row.append(mid);
        const kd = h("div", "kda", num(x.kda, 0).toFixed(2) + " KDA");
        kd.title = "Kills + assists per death";
        row.append(kd);
        const id = num(x.championId, 0);
        if (id > 0) {
          const open = h("button", "tiny lol-build-btn", buildFor === id ? "Hide items" : "Items");
          open.type = "button"; open.setAttribute("aria-expanded", buildFor === id ? "true" : "false");
          open.title = "Recommended items from your saved games on " + (x.champion || "this champion");
          open.addEventListener("click", () => loadBuild(id));
          row.append(open);
          c.append(row);
          if (buildFor === id) c.append(buildPanel(id));
        } else c.append(row);
      });
      root.append(c);
      root.append(h("p", "lol-note lol-footnote", "KDA is (kills + assists) ÷ deaths across saved games. Recommended items are the items that showed up most in your finished games on that champion, grouped into core, boots, starting items and trinkets."));
    }
    const top = (s.masteries || []).slice(0, 12);
    if (top.length) {
      const mc = card("Top masteries");
      top.forEach((m) => {
        const row = h("div", "lol-champ mastery-row");
        const slot = slotFor(m.champion);
        if (num(m.level, 0)) slot.append(h("i", "lol-mastery", String(m.level)));
        row.append(slot);
        const nm = h("div", "nm");
        nm.append(h("b", null, m.champion || "Unknown"), h("span", null, ["Mastery " + num(m.level, 0), m.grade ? "Best grade " + m.grade : "", m.lastAt ? "Last played " + when(m.lastAt) : ""].filter(Boolean).join(" · ")));
        row.append(nm);
        const mid = h("div", "lol-champ-mid");
        mid.append(h("span", "val", big(m.points) + " pts"));
        row.append(mid);
        mc.append(row);
      });
      root.append(mc, h("p", "lol-note lol-footnote", "Masteries come from the League client and only load while it is open."));
    }
  }

  function paintCoach(root, s) {
    const st = s.stats;
    const pills = [];
    if (st.streak && num(st.streakN, 0) > 0) pills.push(pill((st.streak === "W" ? "Win streak · " : "Loss streak · ") + st.streakN, st.streak === "W" ? "live" : "off"));
    root.append(head("LOLVET Coach", "What your games say", num(st.games, 0) ? "Built from your last " + num(st.games, 0) + " saved League games" : "Play a few games and notes show up here", pills));
    if (!num(st.games, 0)) {
      root.append(empty("Nothing to coach yet", "Open the League client and play a game. LOLVET saves each result and turns them into notes: best picks, rough patches and which modes treat you best."));
      return;
    }
    const grid = h("div", "lol-grid");
    const left = h("div");
    const ic = card("Insights");
    if (s.insights.length) s.insights.forEach((i) => { const row = h("div", "lol-insight " + (i.tone || "info")); row.append(h("b", null, i.title || "Note"), h("span", null, i.detail || "")); ic.append(row); });
    else ic.append(h("p", "lol-empty-line", "Play a few more games and notes appear here."));
    left.append(ic);

    const form = String(st.form || "");
    const fc = card("Recent form");
    if (form) {
      const row = h("div", "lol-form");
      for (const ch of form.slice(0, 12)) row.append(h("i", ch === "W" ? "w" : "l", ch === "W" ? "W" : "L"));
      const wins = form.slice(0, 10).split("").filter((c) => c === "W").length;
      const last = Math.min(10, form.length);
      fc.append(row, h("p", "lol-note", "Newest first. " + wins + " of your last " + last + (last === 1 ? " game was a win." : " games were wins.")));
    } else fc.append(h("p", "lol-empty-line", "No recent results yet."));
    left.append(fc);
    grid.append(left);

    const right = h("div");
    const mc = card("By mode");
    if ((st.modes || []).length) (st.modes || []).forEach((m) => {
      const row = h("div", "lol-mode");
      const top = h("div", "lol-mode-top");
      top.append(h("b", null, m.mode || "League"), h("span", null, num(m.games, 0) + (num(m.games, 0) === 1 ? " game" : " games") + " · " + num(m.winRate, 0) + "%"));
      const bar = h("div", "bar"); const fill = h("i"); fill.style.width = Math.max(0, Math.min(100, num(m.winRate, 0))) + "%";
      if (num(m.games, 0) >= 2 && num(m.winRate, 0) < 45) fill.classList.add("low");
      bar.append(fill); row.append(top, bar); mc.append(row);
    });
    else mc.append(h("p", "lol-empty-line", "No modes recorded yet."));
    right.append(mc);
    right.append(card("How this works", h("p", "lol-note", "Every idea here comes from the games LOLVET saved on this PC. Mayhem, ARAM, Arena and Rift are counted together, and the mode card shows where you do best. Nothing leaves this computer.")));
    grid.append(right);
    root.append(grid);
  }

  function paintProfile(root, s) {
    const st = s.stats, you = s.you || {}, rk = s.ranked || {};
    const name = you.name ? you.name + (you.tag ? "#" + you.tag : "") : "Your League profile";
    const sub = you.level ? "Summoner level " + you.level + (s.ok ? " · read from the League client" : " · saved on this PC") : (s.ok ? "Read from the League client on this PC" : "Open the League client to load your summoner");
    const pills = s.ok ? [pill("Connected", "live")] : [pill("Client closed", "off")];
    const top = (rk.entries || [])[0];
    if (top) pills.unshift(pill((rk.topTier ? String(rk.topTier).charAt(0) + String(rk.topTier).slice(1).toLowerCase() : "") + (rk.topDivision ? " " + rk.topDivision : "") + " · " + num(rk.topLp, 0) + " LP", "gold"));
    root.append(head("LOLVET Profile", name, sub, pills));
    root.append(paintStatsCard(st, null));

    const grid = h("div", "lol-grid lol-gap");
    const left = h("div");
    const rc = card("Ranked standing");
    const entries = Array.isArray(rk.entries) ? rk.entries : [];
    if (entries.length) {
      entries.forEach((e) => {
        const row = h("div", "lol-rank-row");
        const crest = h("div", "lol-crest " + tierSlug(e.tier), initial(e.tier === "CHALLENGER" ? "C" : e.tier === "GRANDMASTER" ? "G" : e.tier === "MASTER" ? "M" : e.tier));
        row.append(crest);
        const who = h("div", "who");
        const tier = String(e.tier || "").charAt(0) + String(e.tier || "").slice(1).toLowerCase();
        who.append(h("b", null, (e.label || "Ranked") + " · " + tier + (e.division ? " " + e.division : "")), h("span", null, num(e.lp, 0) + " LP" + (e.hotStreak ? " · hot streak" : "") + (e.provisional ? " · provisional" : "")));
        row.append(who);
        const wins = num(e.wins, 0), losses = num(e.losses, 0);
        const tags = h("span", "tag lol-friend-tags");
        if (e.series) tags.append(pill("Series " + e.series, "gold"));
        tags.append(pill(num(e.winRate, 0) + "% · " + wins + "W " + losses + "L", num(e.winRate, 0) >= 50 ? "live" : ""));
        row.append(tags);
        rc.append(row);
      });
      if (rk.peakTier && rk.peakTier !== "NONE" && rk.peakTier !== "UNRANKED") rc.append(h("p", "lol-note", "Previous season peak: " + String(rk.peakTier).charAt(0) + String(rk.peakTier).slice(1).toLowerCase() + (rk.peakDivision && rk.peakDivision !== "NA" ? " " + rk.peakDivision : "") + "."));
    } else rc.append(h("p", "lol-empty-line", s.ok ? "No ranked standing on this account right now — it fills in as soon as you are placed in a queue." : "Open the League client to read your ranked standing."));
    left.append(rc);

    const lc = card("League Point log");
    const log = (s.lpLog || []).slice(0, 8);
    if (log.length) {
      log.forEach((e) => {
        const row = h("div", "lol-lp-row " + (num(e.delta, 0) > 0 ? "up" : num(e.delta, 0) < 0 ? "down" : ""));
        row.append(pill(when(e.at), "time"));
        const who = h("div", "who");
        who.append(h("b", null, e.text || (e.label || "Ranked")), h("span", null, [(e.label || ""), (e.tier ? String(e.tier).charAt(0) + String(e.tier).slice(1).toLowerCase() + (e.division ? " " + e.division : "") : ""), num(e.lp, 0) + " LP"].filter(Boolean).join(" · ")));
        row.append(who);
        lc.append(row);
      });
    } else lc.append(h("p", "lol-empty-line", "When LOLVET sees your LP or rank move while the client is open, each change is logged here and saved on this PC."));
    left.append(lc);
    grid.append(left);

    const right = h("div");
    const played = st.champions || [];
    const best = played.slice().sort((a, b) => num(b.games, 0) - num(a.games, 0))[0];
    const fav = card("Most played champion");
    if (best) {
      const row = h("div", "lol-best");
      row.append(h("div", "champ", initial(best.champion)));
      const line = h("div", "who");
      line.append(h("b", null, best.champion || "Unknown"), h("span", null, num(best.games, 0) + (num(best.games, 0) === 1 ? " game" : " games") + " · " + num(best.winRate, 0) + "% wins · " + num(best.kda, 0).toFixed(2) + " KDA"));
      row.append(line);
      fav.append(row);
    } else fav.append(h("p", "lol-empty-line", "No games saved yet."));
    right.append(fav);
    const topM = (s.masteries || []).slice(0, 5);
    if (topM.length) {
      const mc = card("Highest masteries");
      topM.forEach((m) => {
        const row = h("div", "lol-best");
        const slot = slotFor(m.champion);
        if (num(m.level, 0)) slot.append(h("i", "lol-mastery", String(m.level)));
        row.append(slot);
        const line = h("div", "who");
        line.append(h("b", null, m.champion || "Unknown"), h("span", null, "Mastery " + num(m.level, 0) + " · " + big(m.points) + " points" + (m.grade ? " · best grade " + m.grade : "")));
        row.append(line);
        mc.append(row);
      });
      right.append(mc);
    }
    right.append(card("Saved on this PC", h("p", "lol-note", "LOLVET reads only the League client running on this computer and the files it saves here: up to 200 recent games, the League Point log and the Watch list. Your Valvet data stays separate, and nothing is uploaded.")));
    grid.append(right);
    root.append(grid);
  }

  function paintYou(s) {
    const nameEl = document.getElementById("you-name");
    const lvlEl = document.getElementById("you-level");
    const streakEl = document.getElementById("you-streak");
    const you = (s && s.you) || {};
    const nm = you.name ? you.name + (you.tag ? "#" + you.tag : "") : "League player";
    const lv = you.level ? "Level " + you.level : (s && s.ok ? (s.phaseLabel || "") : "Client closed");
    if (nameEl && nameEl.textContent !== nm) nameEl.textContent = nm;
    if (lvlEl && lvlEl.textContent !== lv) lvlEl.textContent = lv;
    if (streakEl) {
      const form = String((s && s.stats && s.stats.form) || "").slice(0, 8);
      const key = "lol:" + form;
      if (streakEl.dataset.key !== key) {
        streakEl.dataset.key = key;
        streakEl.replaceChildren();
        for (const ch of form) streakEl.append(h("i", ch === "W" ? "w" : "l"));
      }
    }
  }

  function paint(force) {
    const s = snap();
    const nextSig = [JSON.stringify(state), fetchError, tab, filter, openId].join("|");
    if (!force && nextSig === sig) return;
    sig = nextSig;
    const root = document.getElementById("lol-" + tab);
    if (root) { root.textContent = ""; (BUILDERS[tab] || paintLive)(root, s); }
    paintYou(s);
  }

  // ---------- navigation ----------
  function hideValvetPanes() {
    document.querySelectorAll("#main > section").forEach((pane) => { pane.hidden = true; });
  }

  function show(name) {
    if (TABS.indexOf(name) < 0) name = "live";
    tab = name;
    hideValvetPanes();
    const pane = document.getElementById("pane-lol-" + name);
    if (pane) pane.hidden = false;
    TABS.forEach((t) => {
      const b = document.getElementById("loltab-" + t);
      if (!b) return;
      const on = t === name;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    });
    try { localStorage.setItem(TAB_KEY, name); } catch (e) {}
    paint(true);
    if (name === "live") refresh(true);
    const ex = EXTRA_FOR[name];
    if (ex) loadExtra(ex, false);
  }

  // ---------- data ----------
  async function refresh(force) {
    if (!isLol() || busy) return;
    if (!force && Date.now() - lastAt < 4000) return;
    busy = true;
    try {
      const res = await fetch("/api/league/state", { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (data && typeof data === "object") { state = data; fetchError = ""; }
      else fetchError = "Unexpected reply";
    } catch (e) {
      fetchError = "Could not read the League client";
    } finally {
      busy = false;
      lastAt = Date.now();
      if (isLol()) paint(false);
    }
  }

  // ---------- branding and the switch ----------
  function paintBrand() {
    const on = isLol();
    const parts = on ? ["LOL", "VET"] : ["VAL", "VET"];
    document.querySelectorAll(".logo .word, .frame-brand .word").forEach((word) => {
      word.textContent = "";
      word.append(document.createTextNode(parts[0]));
      word.append(h("span", null, parts[1]));
    });
    document.querySelectorAll(".logo img, .frame-brand img").forEach((img) => { img.src = on ? MARK_LOL : MARK_VAL; });
    const logo = document.querySelector(".logo");
    if (logo) logo.setAttribute("aria-label", on ? "LOLVET" : "Valvet");
    document.title = on ? TITLE_LOL : BASE_TITLE;
    const sw = document.getElementById("game-switch");
    if (sw) {
      sw.setAttribute("aria-checked", on ? "true" : "false");
      sw.setAttribute("aria-label", on ? "League of Legends mode. Switch to Valorant" : "Valorant mode. Switch to League of Legends");
      sw.title = on ? "Switch back to Valvet (Valorant)" : "Switch to LOLVET (League of Legends)";
      const val = sw.querySelector(".gs-val"), lol = sw.querySelector(".gs-lol");
      if (val) val.classList.toggle("on", !on);
      if (lol) lol.classList.toggle("on", on);
    }
    const nav = document.getElementById("lol-nav");
    if (nav) nav.hidden = !on;
  }

  function restoreValvet() {
    // Valvet's own identity and streak dots come back straight away; the next
    // state poll refreshes them anyway.
    try {
      if (basePaintIdentity && valIdentity) basePaintIdentity(valIdentity[0], valIdentity[1]);
      const st = document.getElementById("you-streak");
      if (st) st.dataset.key = "";
      if (basePaintStreak) basePaintStreak(typeof history !== "undefined" && Array.isArray(history) ? history : []);
    } catch (e) {}
  }

  function apply(on) {
    document.body.setAttribute("data-game", on ? "lol" : "val");
    try { localStorage.setItem(GAME_KEY, on ? "lol" : "val"); } catch (e) {}
    paintBrand();
    if (on) {
      sig = "";
      show(tab);
      refresh(true);
      return;
    }
    // Back to Valvet: tuck the League panes away and reopen the Valvet tab
    // that was last active before the switch.
    TABS.forEach((t) => { const p = document.getElementById("pane-lol-" + t); if (p) p.hidden = true; });
    restoreValvet();
    try { if (baseSetTab) baseSetTab(parkedTab || "live"); } catch (e) {}
  }

  // 05-rest.js keeps the current Valvet tab in `tab`; when League mode is on
  // that same variable is parked on the last Valvet tab, so remember it here.
  let parkedTab = "live";
  function currentValvetTab() { return parkedTab || "live"; }

  // ---------- hooks into Valvet ----------
  function hook() {
    if (baseSetTab) return;
    baseSetTab = setTab;
    basePaintIdentity = paintIdentity;
    basePaintStreak = typeof paintStreak === "function" ? paintStreak : null;

    setTab = function (next, user) {
      if (isLol() && next !== "settings") { show(tab); return; }
      if (!isLol()) parkedTab = next;
      baseSetTab(next, user);
      // Settings is shared, so only the League panes need tucking away.
      if (isLol()) TABS.forEach((t) => { const p = document.getElementById("pane-lol-" + t); if (p) p.hidden = true; });
    };
    paintIdentity = function (name, level) {
      valIdentity = [name, level];
      if (isLol()) return;
      return basePaintIdentity(name, level);
    };
    if (basePaintStreak) {
      paintStreak = function (matches) {
        if (isLol()) return;
        return basePaintStreak(matches);
      };
    }
  }

  function bind() {
    const sw = document.getElementById("game-switch");
    if (sw && !sw.dataset.bound) {
      sw.dataset.bound = "1";
      sw.addEventListener("click", () => apply(!isLol()));
    }
    const nav = document.getElementById("lol-nav");
    if (nav && !nav.dataset.bound) {
      nav.dataset.bound = "1";
      const buttons = [...nav.querySelectorAll("button[id^='loltab-']")];
      buttons.forEach((b) => {
        b.addEventListener("click", () => show(b.id.replace(/^loltab-/, "")));
        b.addEventListener("keydown", (event) => {
          const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0;
          if (!step) return;
          event.preventDefault();
          const at = buttons.indexOf(b);
          const to = buttons[(at + step + buttons.length) % buttons.length];
          to.focus(); show(to.id.replace(/^loltab-/, ""));
        });
      });
    }
    const youEl = document.getElementById("you");
    if (youEl && !youEl.dataset.lolBound) {
      youEl.dataset.lolBound = "1";
      const jump = (event) => {
        if (!isLol()) return;
        if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
        event.stopImmediatePropagation();
        event.preventDefault();
        show("profile");
      };
      youEl.addEventListener("click", jump, true);
      youEl.addEventListener("keydown", jump, true);
    }
  }

  // ---------- shared helpers for the extra League tabs ----------
  // Every League mode falls into a family with its own rules: what exists in
  // Summoner's Rift does not in ARAM, Arena, Brawl, Swarm or TFT. The backend
  // sends the family it worked out; these tables are the same rules for data
  // saved before the family existed and for the probe fixtures.
  const MODE_RULES = {
    rift: { label: "Summoner's Rift rules", short: "Dragons, Baron, Herald, turrets and inhibitors.", cs: true, vision: true, towers: true, objectives: true, inhibitors: true },
    aram: { label: "ARAM rules", short: "No dragons, Baron, Herald or inhibitors.", cs: true, vision: false, towers: true, objectives: false, inhibitors: false },
    brawl: { label: "Brawl rules", short: "One lane, no dragons, Baron, Herald or inhibitors.", cs: true, vision: false, towers: true, objectives: false, inhibitors: false },
    arena: { label: "Arena rules", short: "No turrets, dragons, Baron or inhibitors.", cs: false, vision: false, towers: false, objectives: false, inhibitors: false },
    blitz: { label: "Nexus Blitz rules", short: "No dragons, Baron, Herald or inhibitors.", cs: true, vision: false, towers: true, objectives: false, inhibitors: false },
    swarm: { label: "Swarm rules", short: "PvE: no lanes, turrets or objectives.", cs: false, vision: false, towers: false, objectives: false, inhibitors: false },
    tft: { label: "Teamfight Tactics", short: "Its own game — no scoreboard stats.", cs: false, vision: false, towers: false, objectives: false, inhibitors: false },
    tutorial: { label: "Tutorial rules", short: "No dragons, Baron or inhibitors.", cs: true, vision: false, towers: true, objectives: false, inhibitors: false },
  };
  function queueFamily(queueId, queue, mode, mapName, given) {
    if (given && MODE_RULES[given]) return given;
    const id = num(queueId, 0);
    const md = String(mode || "").toUpperCase();
    const q = String(queue || "").toLowerCase();
    const mp = String(mapName || "").toLowerCase();
    if (md === "TFT") return "tft";
    if (md === "SWARM") return "swarm";
    if (md === "CHERRY") return "arena";
    if (md === "NEXUSBLITZ") return "blitz";
    if (md === "BRAWL") return "brawl";
    if (md === "KIWI" || md === "ARAM" || md === "POROKING") return "aram";
    if (md === "TUTORIAL") return "tutorial";
    if (/teamfight|tft/.test(q)) return "tft";
    if (/swarm/.test(q)) return "swarm";
    if (/arena/.test(q)) return "arena";
    if (/nexus blitz/.test(q)) return "blitz";
    if (/brawl/.test(q)) return "brawl";
    if (/aram|poro king|mayhem/.test(q)) return "aram";
    if (/tutorial/.test(q)) return "tutorial";
    if (/butcher/.test(mp)) return "brawl";
    if (/howling abyss/.test(mp)) return "aram";
    if (/rings of wuju|progress days|arena/.test(mp)) return "arena";
    if (/nexus blitz/.test(mp)) return "blitz";
    if (/teamfight/.test(mp)) return "tft";
    if (id >= 2300 && id <= 2305) return "brawl";
    if ([450, 300, 301, 860, 861, 920, 921, 930, 931, 3250, 2400, 2401, 2403, 2405, 2410, 2450, 3240, 3270, 3280].indexOf(id) >= 0) return "aram";
    if ([1700, 1701, 1704, 1710, 1720, 1731, 1732, 1740, 1750].indexOf(id) >= 0) return "arena";
    if ([1200, 1201, 1300, 1301].indexOf(id) >= 0) return "blitz";
    if ([1810, 1820, 1830, 1840].indexOf(id) >= 0) return "swarm";
    if (id >= 2000 && id <= 2020) return "tutorial";
    if ((id >= 1090 && id <= 1199) || (id >= 1210 && id <= 1235) || id === 2200 || (id >= 3000 && id <= 3020) || (id >= 6000 && id <= 6142)) return "tft";
    return "rift";
  }
  function modeRules(family) { return MODE_RULES[family] || MODE_RULES.rift; }
  function isAramQueue(queueId, queue, mode, family) {
    const fam = queueFamily(queueId, queue, mode, "", family);
    return fam === "aram" || fam === "brawl";
  }
  function modeNote(family) {
    switch (family) {
      case "aram": return "ARAM-family game: there are no dragons, Baron, Herald or inhibitors to track. Vision is left out, and kill share counts kills and assists together.";
      case "brawl": return "Brawl game on Butcher's Bridge: one lane, no dragons, Baron, Herald or inhibitors. Vision is left out, and kill share counts kills and assists together.";
      case "arena": return "Arena game: round-based fights with no turrets, inhibitors, dragons, Baron or Herald. CS and vision are left out.";
      case "blitz": return "Nexus Blitz game: no dragons, Baron, Herald or inhibitors. Vision is left out; turrets and CS still count.";
      case "swarm": return "Swarm is a PvE mode: no lanes, turrets, inhibitors, dragons, Baron or Herald, so those stats are left out.";
      case "tft": return "Teamfight Tactics is its own game — League's scoreboard does not carry rounds for it, so match stats are left out.";
      case "tutorial": return "Tutorial game on Summoner's Rift: no dragons, Baron or inhibitors. Vision is left out.";
    }
    return "Summoner's Rift game: damage, gold, CS, vision, sprees and multi-kills come from the scoreboard the client reported when the game ended.";
  }
  function assetUrl(path) {
    if (!path || typeof path !== "string" || path.indexOf("/lol-game-data/assets/") !== 0) return "";
    return "/api/league/asset?p=" + encodeURIComponent(path);
  }
  function pic(path, label, cls) {
    const url = assetUrl(path);
    if (!url) return h("div", "lol-art " + (cls || ""), initial(label));
    const img = h("img", "lol-art " + (cls || ""));
    img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.src = url;
    img.addEventListener("error", () => { const fallback = h("div", "lol-art " + (cls || ""), initial(label)); img.replaceWith(fallback); });
    return img;
  }
  function clock(sec) {
    const s = Math.max(0, Math.floor(num(sec, 0)));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function big(n) {
    const v = num(n, 0);
    if (v >= 1000000) return (v / 1000000).toFixed(v >= 10000000 ? 0 : 1) + "M";
    if (v >= 10000) return (v / 1000).toFixed(v >= 100000 ? 0 : 1) + "k";
    return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function fullName(o, fallback) {
    if (!o) return fallback || "";
    const n = String(o.name || "").trim();
    if (!n) return fallback || "";
    return n + (o.tag ? "#" + o.tag : "");
  }
  function tierSlug(tier) { return String(tier || "").toLowerCase().replace(/[^a-z]/g, ""); }
  function noClient(root, s, line) {
    root.append(empty("League client is not open", line || (s.error + ". Start League and this page fills in by itself.")));
  }
  function pending(what) {
    const c = h("section", "lol-card lol-wait");
    c.append(h("b", null, "One moment"), h("span", null, what || "Reading the League client on this PC…"));
    return c;
  }

  // ---------- Friends ----------
  function paintFriends(root, s) {
    const list = s.friends || [];
    const fromRiot = s.friendsFrom === "riot";
    const live = s.ok || s.friendsFrom !== "" || s.riotClient;
    const pills = live ? [pill(s.friendsOnline + " online", "live"), pill(Math.max(0, list.length - s.friendsOnline) + " offline")] : [];
    root.append(head("LOLVET Friends", "Friends", fromRiot ? "Read from the Riot Client on this PC — works with League closed · rank fills in while League is open" : "Read from the League client on this PC · in game, in champ select, then online", pills));
    if (!live) { noClient(root, s, s.error + ". Open the Riot Client and your friends list loads here — League is not needed for this tab."); return; }
    if (!list.length) { root.append(empty("No friends yet", "Friends added to your Riot account show up here with their queue, champion and status.")); return; }
    const counts = { all: list.length, online: 0, ingame: 0, offline: 0 };
    list.forEach((f) => { if (f.online) counts.online++; else counts.offline++; if (f.inGame) counts.ingame++; });
    if (friendFilter !== "all" && !counts[friendFilter]) friendFilter = "all";
    const filters = h("div", "lol-filters");
    [["all", "All"], ["online", "Online"], ["ingame", "In game"], ["offline", "Offline"]].forEach(([key, label]) => {
      const b = h("button", key === friendFilter ? "on" : "", label + " · " + counts[key]);
      b.type = "button"; b.setAttribute("aria-pressed", key === friendFilter ? "true" : "false");
      b.addEventListener("click", () => { friendFilter = key; paint(true); });
      filters.append(b);
    });
    root.append(filters);
    const shown = list.filter((f) => friendFilter === "all" || (friendFilter === "online" && f.online) || (friendFilter === "ingame" && f.inGame) || (friendFilter === "offline" && !f.online));
    const c = card(null);
    shown.forEach((f) => {
      const row = h("div", "lol-row friend" + (f.online ? "" : " off") + (f.inGame ? " ingame" : ""));
      const slot = slotFor(f.name);
      slot.classList.add("dot", f.inGame ? "busy" : (f.online ? "on" : "off"));
      row.append(slot);
      const who = h("div", "who");
      who.append(h("b", null, fullName(f, "Unknown friend")));
      const parts = [];
      if (f.status) parts.push(f.status);
      if (!f.status || f.online) parts.push(f.gameLabel || (f.online ? "Online" : (f.lastSeen ? "Last seen " + when(f.lastSeen) : "Offline")));
      who.append(h("span", null, parts.filter(Boolean).join(" · ")));
      row.append(who);
      const tags = h("span", "tag lol-friend-tags");
      if (f.queue && (f.game === "ingame" || f.game === "championselect" || f.game === "lobby" || f.game === "inqueue")) tags.append(pill(f.queue, /mayhem/i.test(f.queue) ? "gold" : "blue"));
      if (f.rank) tags.append(pill(f.rank + " · " + num(f.lp, 0) + " LP", "tier " + tierSlug(f.rank.split(" ")[0])));
      if (!f.rank && f.level) tags.append(pill("Lv " + f.level));
      row.append(tags);
      c.append(row);
    });
    root.append(c, h("p", "lol-note lol-footnote", fromRiot ? "Friends come from the Riot Client, so they load with League closed. Last seen and rank come from the League client once it is open." : "Friends stay in this list after they go offline — last seen comes from the League client, and rank is only shown when they share it."));
  }

  // ---------- Watch list ----------
  function paintWatch(root, s) {
    const rows = s.watch || [];
    const changed = rows.filter((r) => (r.changes || []).length).length;
    const pills = [pill(rows.length + " tracked", "blue")];
    if (changed) pills.push(pill(changed + " with changes", "gold"));
    root.append(head("LOLVET Watch", "Watch list", "League Points, rank, queues and name changes — saved on this PC across sessions", pills));
    if (!rows.length) {
      root.append(empty("Nobody on your watch list yet", "Open the League client once and everyone on your friends list is tracked automatically. People you keep meeting in saved games are added too."));
      return;
    }
    const c = card(null);
    rows.forEach((r) => {
      const changes = Array.isArray(r.changes) ? r.changes : [];
      const row = h("div", "lol-row watch" + (r.online ? " on" : "") + (r.inGame ? " ingame" : ""));
      const slot = slotFor(r.name);
      slot.classList.add("dot", r.inGame ? "busy" : (r.online ? "on" : "off"));
      row.append(slot);
      const who = h("div", "who");
      who.append(h("b", null, fullName(r, "Unknown player")));
      const bits = [];
      if (r.source === "friend") bits.push(r.inGame ? (r.game || "In game") : (r.online ? "Online" : "Offline"));
      else if (r.source === "unfriended") bits.push("Unfriended — still watched");
      else bits.push("From your saved games · " + num(r.games, 0) + " met");
      if (r.rank) bits.push(r.rank + " · " + num(r.lp, 0) + " LP");
      who.append(h("span", null, bits.filter(Boolean).join(" · ")));
      row.append(who);
      const tags = h("span", "tag lol-friend-tags");
      if (r.source === "friend" && r.queue) tags.append(pill(r.queue, /mayhem/i.test(r.queue) ? "gold" : "blue"));
      if (r.source === "unfriended") tags.append(pill("Unfriended", "off"));
      if (r.delta) tags.append(pill((r.delta > 0 ? "+" : "") + r.delta + " LP", r.delta > 0 ? "live" : "neg"));
      else if (r.rank) tags.append(pill(r.rank + " · " + num(r.lp, 0) + " LP", "tier " + tierSlug(String(r.rank).split(" ")[0])));
      if (r.peakLp && num(r.peakLp, 0) > num(r.lp, 0)) tags.append(pill("Peak " + r.peakLp + " LP"));
      row.append(tags);
      c.append(row);
      if (changes.length) {
        const log = h("div", "lol-watch-log");
        changes.slice(0, 4).forEach((ch) => {
          const li = h("div", "lol-watch-line " + (ch.kind || ""));
          li.append(pill(when(ch.at), "time"), h("span", null, ch.text || ""));
          log.append(li);
        });
        c.append(log);
      }
    });
    root.append(c, h("p", "lol-note lol-footnote", "Changes are recorded each time LOLVET reads the client while it is open, and compared with the last state saved on this PC. A friend who drops off your list stays here marked Unfriended, so name and rank changes are still caught if they show up again. LP history only moves while the client is open here."));
  }

  // ---------- Queues ----------
  function paintQueues(root, s) {
    const queues = s.queues || [];
    const played = new Map();
    (s.history || []).forEach((m) => { const q = m.queue || "League"; const row = played.get(q) || { games: 0, wins: 0 }; row.games++; if (m.win) row.wins++; played.set(q, row); });
    const pills = queues.length ? [pill(queues.length + " queues on this client", "blue"), pill(queues.filter((q) => q.availability === "Available").length + " open now", "live")] : [];
    root.append(head("LOLVET Queues", "Queues", "Every queue this League client offers, with your saved record in each", pills));
    if (!queues.length) {
      noClient(root, s, s.error + ". The queue list comes from the League client; open it once and the list is remembered while LOLVET runs.");
      return;
    }
    const grid = h("div", "lol-queues");
    queues.forEach((q) => {
      const mine = played.get(q.name) || null;
      const qf = queueFamily(q.id, q.name, q.type || "", q.map || "", q.family);
      const row = h("div", "lol-queue" + (q.availability === "Available" ? " open" : "") + (q.aramLike ? " aram" : "") + (qf !== "rift" ? " fam-" + qf : ""));
      const top = h("div", "lol-queue-top");
      top.append(h("b", null, q.name));
      top.append(pill(q.availability === "Available" ? "Open" : (q.availability || "Unavailable"), q.availability === "Available" ? "live" : "off"));
      row.append(top);
      if (q.description) row.append(h("p", "lol-queue-desc", q.description));
      const tags = h("div", "lol-queue-tags");
      if (qf === "aram") tags.append(pill("ARAM rules · no dragons, Baron or inhibitors", "gold"));
      else if (qf === "brawl") tags.append(pill("Brawl rules · one lane, no dragons, Baron or inhibitors", "gold"));
      else if (qf === "arena") tags.append(pill("Arena rules · no turrets, dragons or inhibitors", "gold"));
      else if (qf === "blitz") tags.append(pill("Nexus Blitz rules · no dragons, Baron or inhibitors", "gold"));
      else if (qf === "swarm") tags.append(pill("Swarm rules · PvE, no lanes or turrets", "gold"));
      else if (qf === "tft") tags.append(pill("Teamfight Tactics · its own game", "gold"));
      else if (q.rotating) tags.append(pill("Rotating rules · Rift map, own rules", "muted"));
      if (q.ranked) tags.append(pill("Ranked", "blue"));
      if (q.bot) tags.append(pill("Co-op / bots", "muted"));
      if (q.map) tags.append(pill(q.map));
      if (q.teamSize) tags.append(pill(q.teamSize + " players"));
      row.append(tags);
      if (mine) {
        const wr = Math.round(mine.wins * 100 / mine.games);
        row.append(h("p", "lol-queue-mine", "You: " + mine.games + (mine.games === 1 ? " saved game" : " saved games") + " · " + wr + "% won"));
      }
      grid.append(row);
    });
    root.append(grid, h("p", "lol-note lol-footnote", "The list and availability come straight from the League client, so it matches what the Play button offers you. Your record counts saved games in History with that queue name."));
  }

  // ---------- Records ----------
  function paintRecords(root, s) {
    const recs = s.records || [];
    const pills = recs.length ? [pill(num(s.stats.games, 0) + " games counted", "blue")] : [];
    root.append(head("LOLVET Records", "Personal records", "Your best numbers from the League games saved on this PC", pills));
    if (!recs.length) { root.append(empty("No records yet", "Play a game with the League client open and your first records land here.")); return; }
    const grid = h("div", "lol-recs");
    recs.forEach((r) => {
      const cell = h("div", "lol-rec");
      cell.append(h("span", null, r.label || "Record"), h("b", null, r.value || "—"));
      const sub = [r.champion, r.detail].filter(Boolean).join(" · ");
      if (sub) cell.append(h("small", null, sub));
      grid.append(cell);
    });
    root.append(grid, h("p", "lol-note lol-footnote", "Records are rebuilt from your saved games each time, so they follow your latest 200 games."));
  }

  // ---------- Highlights ----------
  function paintHighlights(root, s) {
    const rows = s.highlights || [];
    root.append(head("LOLVET Highlights", "Highlight moments", "Multi-kills, sprees, damage and farm pulled out of your saved games", rows.length ? [pill(rows.length + " moments", "gold")] : []));
    if (!rows.length) {
      root.append(empty("No highlights yet", "Pentakills, quadras, long sprees, 25k+ damage games and 8+ CS/min games show up here once they are in your saved history. LOLVET does not record video — these are the moments worth remembering, with the game they came from."));
      return;
    }
    const c = card(null);
    rows.forEach((x) => {
      const row = h("div", "lol-moment");
      row.append(slotFor(x.champion));
      const who = h("div", "who");
      who.append(h("b", null, x.title || "Moment"), h("span", null, [x.champion, when(x.at), x.win ? "Won" : "Lost", x.detail].filter(Boolean).join(" · ")));
      row.append(who);
      row.append(pill(String(x.kind || "moment"), "kind " + (x.kind || "")));
      if (x.matchId) {
        const go = h("button", "tiny", "Show game");
        go.type = "button";
        go.addEventListener("click", () => { openId = String(x.matchId); filter = "all"; show("history"); });
        row.append(go);
      }
      c.append(row);
    });
    root.append(c, h("p", "lol-note lol-footnote", "League's local API does not keep video of your games, so these are data moments. \"Show game\" opens the full scoreboard in History."));
  }

  // ---------- Clutches ----------
  function paintClutches(root, s) {
    const rows = s.clutches || [];
    root.append(head("LOLVET Clutches", "Clutch games", "Games you carried, stayed clean in, or nearly stole — the League take on a 1v3", rows.length ? [pill(rows.length + " games", "gold")] : []));
    if (!rows.length) {
      root.append(empty("No clutch games yet", "Flawless wins, 70%+ kill-share carries, clean fighters and first-blood wins are flagged here from your saved history."));
      return;
    }
    const c = card(null);
    rows.forEach((x) => {
      const row = h("div", "lol-moment clutch " + (x.win ? "win" : "loss"));
      row.append(slotFor(x.champion));
      const who = h("div", "who");
      who.append(h("b", null, (x.title || "Clutch") + " · " + (x.champion || "Unknown")), h("span", null, [x.detail, when(x.at)].filter(Boolean).join(" · ")));
      row.append(who);
      row.append(pill(x.win ? "Won" : "Lost", x.win ? "live" : "neg"));
      if (x.matchId) {
        const go = h("button", "tiny", "Show game");
        go.type = "button";
        go.addEventListener("click", () => { openId = String(x.matchId); filter = "all"; show("history"); });
        row.append(go);
      }
      c.append(row);
    });
    root.append(c, h("p", "lol-note lol-footnote", "Clutch games are scored from the scoreboard saved for each game: kill share (your kills + assists ÷ your team's kills), deaths, result and first blood."));
  }

  // ---------- Rivals ----------
  function paintRivals(root, s) {
    const rows = s.rivals || [];
    const apps = rows.reduce((n, r) => n + num(r.games, 0), 0);
    const pills = [];
    if (rows.length) pills.push(pill(rows.length + (rows.length === 1 ? " rival" : " rivals"), "blue"), pill(apps + " meetings against you", "off"));
    root.append(head("LOLVET Rivals", "Rivals", "Players you keep meeting across your saved League games", pills));
    if (!rows.length) {
      root.append(empty("No rivals yet", "Once a few saved games include a scoreboard, the players who keep showing up — on your side or the enemy's — appear here."));
      return;
    }
    const c = card(null);
    rows.forEach((r) => {
      const losses = num(r.games, 0) - num(r.wins, 0);
      const row = h("div", "lol-row rival");
      row.append(slotFor(r.name));
      const who = h("div", "who");
      who.append(h("b", null, fullName(r, "Unknown player")));
      const bits = [];
      if (num(r.games, 0)) bits.push("Enemy " + num(r.games, 0) + (num(r.games, 0) === 1 ? " time" : " times") + " · you " + num(r.wins, 0) + "–" + losses);
      if (num(r.withGames, 0)) bits.push("Teammate " + num(r.withGames, 0) + " · won " + num(r.withWins, 0));
      if (r.champion) bits.push("On " + r.champion);
      bits.push("Last met " + when(r.lastAt));
      who.append(h("span", null, bits.join(" · ")));
      row.append(who);
      if (num(r.games, 0)) row.append(pill(num(r.wins, 0) >= losses ? "You lead " + num(r.wins, 0) + "–" + losses : "They lead " + losses + "–" + num(r.wins, 0), num(r.wins, 0) >= losses ? "live" : "neg"));
      c.append(row);
    });
    root.append(c, h("p", "lol-note lol-footnote", "Rivals come from the scoreboards in your saved history (players are matched by Riot ID where available). They are added to your Watch list so you can follow their rank too."));
  }

  // ---------- News, patches and esports ----------
  function feedCard() {
    const f = EXTRA.feeds;
    if (!f) {
      if (extraErr.feeds) return empty("Could not load League news", extraErr.feeds + " Check your internet connection and press Refresh.");
      return pending("Fetching the latest League news, patch notes and esports headlines…");
    }
    if (f.error && !(f.patches || []).length && !(f.news || []).length && !(f.esports || []).length) return empty("League news is not answering", f.error);
    return null;
  }
  function feedList(items, emptyLine) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return h("p", "lol-empty-line", emptyLine || "Nothing here right now.");
    const box = h("div", "lol-feeds");
    list.forEach((a) => {
      const row = h("article", "lol-feed");
      if (a.image) {
        const im = h("img", "lol-feed-art"); im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.referrerPolicy = "no-referrer"; im.src = a.image;
        im.addEventListener("error", () => { im.style.display = "none"; });
        row.append(im);
      }
      const body = h("div", "lol-feed-body");
      const meta = h("div", "lol-feed-meta");
      if (a.category) meta.append(pill(a.category, "blue"));
      if (a.date) meta.append(h("span", null, a.date));
      body.append(meta, h("b", null, a.title || "Untitled"));
      if (a.blurb) body.append(h("p", null, a.blurb));
      const link = h("a", "lol-feed-link", "Read on leagueoflegends.com ↗");
      link.href = a.url || "#"; link.target = "_blank"; link.rel = "noopener noreferrer";
      body.append(link);
      row.append(body);
      box.append(row);
    });
    return box;
  }
  function refreshBtn(what) {
    const refresh = h("button", "tiny", "Refresh");
    refresh.type = "button";
    refresh.addEventListener("click", () => loadExtra(what, true));
    return refresh;
  }
  function paintNews(root, s) {
    const f = EXTRA.feeds;
    const pills = [];
    if (f && (f.patches || []).length) pills.push(pill("Latest: " + String(f.patches[0].title || "").replace(/\s*Notes.*$/i, ""), "gold"));
    pills.push(refreshBtn("feeds"));
    root.append(head("LOLVET News", "League news & patches", "Patch notes and news from Riot's League of Legends site · cached for a few hours", pills));
    const state = feedCard();
    if (state) { root.append(state); return; }
    root.append(card("Patch notes", feedList(f.patches, "No patch notes were found.")));
    root.append(card("Latest news", feedList(f.news, "No news items were found.")));
    root.append(h("p", "lol-note lol-footnote", "Headlines, summaries and images come from leagueoflegends.com. LOLVET reads the public news pages the same way a browser does; clicking a story opens the site in your default browser."));
  }
  function paintEsports(root, s) {
    const f = EXTRA.feeds;
    const pills = [];
    if (f && (f.esports || []).length) pills.push(pill(f.esports.length + " stories", "gold"));
    pills.push(refreshBtn("feeds"));
    root.append(head("LOLVET Esports", "League esports", "Esports stories from leagueoflegends.com", pills));
    const state = feedCard();
    if (state) { root.append(state); return; }
    root.append(card(null, feedList(f.esports, "No esports stories were found.")));
    root.append(h("p", "lol-note lol-footnote", "LOLVET has no esports match feed for League; this tab collects Riot's own esports stories so you can catch up and jump to full articles."));
  }

  // ---------- Store ----------
  function paintStore(root, s) {
    const st = EXTRA.store;
    root.append(head("LOLVET Store", "League store", "Wallet, sales and loot read from the League client · LOLVET never buys anything", [refreshBtn("store")]));
    if (!st) {
      root.append(extraErr.store ? empty("Could not load the store", extraErr.store) : pending("Reading your wallet, sales and loot from the League client…"));
      return;
    }
    if (!st.ok) {
      root.append(empty(st.error || "League client is not open", "Open League and sign in, then reopen this tab. The store is read from the client running on this PC; nothing is bought or sent."));
      return;
    }
    const tiles = h("div", "lol-stats");
    const tile = (val, label, cls) => { const t = h("div", "lol-stat " + (cls || "")); t.append(h("b", null, big(val)), h("span", null, label)); return t; };
    tiles.append(tile(st.rp, "Riot Points"), tile(st.blueEssence, "Blue Essence"), tile(st.orangeEssence || 0, "Orange Essence"), tile(st.mythicEssence || 0, "Mythic Essence"), tile(st.chests || 0, "Chests"), tile(st.keys || 0, "Keys"));
    root.append(card(null, tiles));
    const grid = h("div", "lol-grid lol-gap");
    const left = h("div");
    const sales = Array.isArray(st.sales) ? st.sales : [];
    const sc = card("On sale now · " + sales.length);
    if (sales.length) {
      const list = h("div", "lol-sales");
      sales.slice(0, 12).forEach((x) => {
        const row = h("div", "lol-sale");
        row.append(pic(x.tile, x.name, "tile"));
        const who = h("div", "who");
        who.append(h("b", null, x.name || "Store item"));
        who.append(h("span", null, [x.champion, x.kind === "CHAMPION_SKIN" ? "Skin" : String(x.kind || "").replace(/_/g, " ").toLowerCase()].filter(Boolean).join(" · ")));
        row.append(who);
        const price = h("span", "tag");
        if (x.discount) price.append(pill("−" + num(x.discount, 0) + "%", "live"));
        price.append(h("b", null, big(x.price) + " RP"));
        row.append(price);
        list.append(row);
      });
      sc.append(list);
    } else sc.append(h("p", "lol-empty-line", "No sales from the League client right now."));
    left.append(sc);
    grid.append(left);
    const right = h("div");
    const loot = Array.isArray(st.loot) ? st.loot : [];
    const lc = card("Loot & crafting · " + loot.length);
    if (loot.length) {
      const list = h("div", "lol-loot");
      loot.slice(0, 16).forEach((x) => {
        const row = h("div", "lol-loot-row");
        const who = h("div", "who");
        who.append(h("b", null, (x.name || "Loot") + (num(x.count, 0) > 1 ? " ×" + x.count : "")));
        const bits = [];
        if (x.type) bits.push(String(x.type).replace(/_/g, " ").toLowerCase());
        if (x.rarity && x.rarity !== "None") bits.push(x.rarity.toLowerCase());
        if (x.value) bits.push(x.value + " orange essence each");
        if (x.desc) bits.push(x.desc);
        who.append(h("span", null, bits.join(" · ")));
        row.append(who);
        list.append(row);
      });
      lc.append(list);
    } else lc.append(h("p", "lol-empty-line", "Nothing in the loot tab."));
    const mini = h("div", "lol-mini-stats");
    [pill("Skin permanents · " + num(st.skinPerms, 0)), pill("Champion permanents · " + num(st.champPerms, 0)),
      pill("Champion shards worth " + big(st.championBlue || 0) + " BE"), pill("Event tokens · " + big(st.eventTokens || 0))].forEach((p) => mini.append(p));
    lc.append(mini);
    right.append(lc);
    grid.append(right);
    root.append(grid);
    root.append(h("p", "lol-note lol-footnote", "The store tab is read-only: LOLVET shows your wallet, current sales and loot straight from the League client's local API. It has no way to buy, open chests or craft, and it does not send anything anywhere."));
  }

  // ---------- Collection ----------
  function paintCollection(root, s) {
    const col = EXTRA.collection;
    const pills = [refreshBtn("collection")];
    if (col && col.ok) pills.unshift(pill(num(col.ownedChamps, 0) + " / " + num(col.totalChamps, 0) + " champions", "blue"), pill(num(col.ownedSkins, 0) + " skins", "gold"));
    root.append(head("LOLVET Collection", "Collection", "Champions, skins and rune pages owned on this League account", pills));
    if (!col) {
      root.append(extraErr.collection ? empty("Could not load the collection", extraErr.collection) : pending("Reading your champions, skins and rune pages from the League client…"));
      return;
    }
    if (!col.ok) {
      if ((col.champions || []).length) {
        root.append(h("p", "lol-note lol-banner", (col.error || "League client is not open") + " — showing the last copy read from the client."));
      } else {
        root.append(empty(col.error || "League client is not open", "Open League and sign in, then reopen this tab. Everything here is read from the client on this PC."));
        return;
      }
    }
    const champs = (col.champions || []).slice();
    const counts = { all: champs.length, owned: 0, mastery: 0 };
    champs.forEach((c) => { if (c.owned || c.freeToPlay) counts.owned++; if (num(c.mastery, 0) >= 5) counts.mastery++; });
    if (collFilter === "owned" && !counts.owned) collFilter = "all";
    if (collFilter === "mastery" && !counts.mastery) collFilter = "all";
    const filters = h("div", "lol-filters");
    [["all", "All", counts.all], ["owned", "Owned", counts.owned], ["mastery", "Mastery 5+", counts.mastery]].forEach(([key, label, n]) => {
      const b = h("button", key === collFilter ? "on" : "", label + " · " + n);
      b.type = "button"; b.setAttribute("aria-pressed", key === collFilter ? "true" : "false");
      b.addEventListener("click", () => { collFilter = key; paint(true); });
      filters.append(b);
    });
    root.append(filters);
    let list = champs;
    if (collFilter === "owned") list = champs.filter((c) => c.owned || c.freeToPlay);
    if (collFilter === "mastery") list = champs.filter((c) => num(c.mastery, 0) >= 5);
    list = list.slice().sort((a, b) => num(b.points, 0) - num(a.points, 0) || String(a.name).localeCompare(String(b.name)));
    const c = card(null);
    const grid = h("div", "lol-coll");
    list.forEach((ch) => {
      const cell = h("div", "lol-coll-row" + (ch.owned ? " owned" : (ch.freeToPlay ? " free" : " locked")) + (num(ch.mastery, 0) ? " has-mastery" : ""));
      const slot = slotFor(ch.name);
      if (num(ch.mastery, 0)) slot.append(h("i", "lol-mastery", String(ch.mastery)));
      cell.append(slot);
      const who = h("div", "who");
      who.append(h("b", null, ch.name || "Unknown"));
      who.append(h("span", null, [ch.title, (ch.roles || []).join(" · ")].filter(Boolean).join(" · ") || "—"));
      cell.append(who);
      const tags = h("span", "tag lol-friend-tags");
      if (ch.owned) tags.append(pill("Owned", "live"));
      else if (ch.freeToPlay) tags.append(pill("Free rotation", "blue"));
      else tags.append(pill("Not owned", "off"));
      if (num(ch.points, 0)) tags.append(pill(big(ch.points) + " mastery", "gold"));
      if (num(ch.skinsOwned, 0)) tags.append(pill(ch.skinsOwned + (num(ch.skinsOwned, 0) === 1 ? " skin" : " skins")));
      cell.append(tags);
      grid.append(cell);
    });
    c.append(grid);
    root.append(c);
    const skins = col.skins || [];
    if (skins.length) {
      const sc = card("Owned skins · " + skins.length);
      const strip = h("div", "lol-skins");
      skins.slice(0, 36).forEach((sk) => {
        const cell = h("div", "lol-skin");
        cell.append(pic(sk.splash || sk.tile, sk.champion || sk.name, "splash"));
        cell.append(h("b", null, sk.name || "Skin"), h("span", null, sk.champion || ""));
        strip.append(cell);
      });
      sc.append(strip);
      if (skins.length > 36) sc.append(h("p", "lol-empty-line", "+ " + (skins.length - 36) + " more owned skins on this account."));
      root.append(sc);
    }
    const pages = col.runePages || [];
    if (pages.length) {
      const pc = card("Rune pages");
      pages.forEach((pg) => {
        const row = h("div", "lol-rune-page" + (pg.current ? " current" : ""));
        row.append(h("b", null, pg.name || "Rune page"), h("span", null, [pg.primary, pg.secondary].filter(Boolean).join(" + ") || "—"));
        if (pg.runeNames && pg.runeNames.length) row.append(h("p", null, pg.runeNames.join(" · ")));
        pc.append(row);
      });
      root.append(pc);
    }
    root.append(h("p", "lol-note lol-footnote", "Champions, skins and rune pages are read from the League client and cached for a couple of minutes. Mastery badges use the client's champion mastery levels."));
  }

  // ---------- Clash ----------
  function paintClash(root, s) {
    const cl = EXTRA.clash;
    root.append(head("LOLVET Clash", "Clash", "The League take on Premier: your Clash standing, read from the League client", [refreshBtn("clash")]));
    if (!cl) {
      root.append(extraErr.clash ? empty("Could not load Clash info", extraErr.clash) : pending("Reading your Clash status from the League client…"));
      return;
    }
    if (!cl.ok) {
      root.append(empty(cl.error || "League client is not open", "Open League and sign in, then reopen this tab. Clash is read from the client on this PC."));
      return;
    }
    const tiles = h("div", "lol-stats");
    const tile = (val, label, cls) => { const t = h("div", "lol-stat " + (cls || "")); t.append(h("b", null, String(val)), h("span", null, label)); return t; };
    tiles.append(tile(cl.enabled ? "On" : "Off", "Clash in client", cl.enabled ? "good" : ""), tile(cl.banned ? "Banned" : "Clear", "Clash ban", cl.banned ? "bad" : "good"), tile(cl.tier || 0, "Clash tier"), tile(cl.tickets || 0, "Tickets"), tile(cl.primary || "—", "Primary role"), tile(cl.secondary || "—", "Secondary role"));
    root.append(card(null, tiles));
    const c = card("This weekend");
    if ((cl.tournamentIds || []).length) c.append(h("p", "lol-empty-line", (cl.summary || "You are checked into a Clash tournament") + " · " + cl.tournamentIds.length + (cl.tournamentIds.length === 1 ? " tournament id" : " tournament ids") + " listed."));
    else c.append(h("p", "lol-empty-line", cl.enabled ? "Clash is enabled in the client, but you are not checked into a tournament right now." : "Clash is not running in the client right now. When a tournament opens, your tier, tickets and check-in show up here."));
    if (cl.banned) c.append(h("p", "lol-empty-line", "The client says this account is Clash banned for now."));
    root.append(c, h("p", "lol-note lol-footnote", "LOLVET only reads what the League client already knows about Clash — it does not sign up, check in or change anything for you. No dates or brackets are invented."));
  }

  // ---------- In game (live client) ----------
  function liveBoard(live) {
    const one = Array.isArray(live.teamOne) ? live.teamOne : [], two = Array.isArray(live.teamTwo) ? live.teamTwo : [];
    const box = h("div", "lol-live-score");
    const side = (list, label) => {
      const col = h("div");
      col.append(h("h3", null, label + " · " + list.reduce((n, p) => n + num(p.kills, 0), 0) + " kills"));
      list.forEach((p) => {
        const row = h("div", "lol-row" + (p.local ? " you" : ""));
        row.append(slotFor(p.champion));
        const who = h("div", "who");
        who.append(h("b", null, p.champion || "Unknown"), h("span", null, [p.name || "Unknown", p.level ? "Lv " + p.level : "", num(p.sub, 0) ? num(p.sub, 0) + " CS" : ""].filter(Boolean).join(" · ")));
        row.append(who);
        row.append(h("span", "tag", kdaLine(p)));
        col.append(row);
      });
      return col;
    };
    box.append(side(one, "Blue side"), side(two, "Red side"));
    return box;
  }
  function liveFeed(live, limit) {
    const events = Array.isArray(live.events) ? live.events.slice(-limit).reverse() : [];
    if (!events.length) return h("p", "lol-empty-line", live.aramLike ? "No kills or aces yet — in this mode the feed only lists what exists here." : "No objectives or kills yet.");
    const feed = h("div", "lol-events");
    events.forEach((e) => {
      const row = h("div", "lol-event " + String(e.kind || "").toLowerCase());
      row.append(h("time", null, clock(e.time)), h("span", null, e.text || e.kind || "Event"));
      feed.append(row);
    });
    return feed;
  }
  function rulesLine(live) {
    const fam = live.family || (live.arena ? "arena" : (live.aramLike ? "aram" : queueFamily(0, "", live.mode || "", live.map || "")));
    switch (fam) {
      case "arena": return "Arena rules: no turrets, dragons, Baron or inhibitors — only champion fights and rounds.";
      case "aram": return "ARAM rules: no dragons, Baron, Herald or inhibitors — the feed only shows what exists in this mode.";
      case "brawl": return "Brawl rules: one lane on Butcher's Bridge — no dragons, Baron, Herald or inhibitors, so the feed only shows fights, turrets and aces.";
      case "blitz": return "Nexus Blitz rules: no dragons, Baron, Herald or inhibitors — the feed only shows what exists in this mode.";
      case "swarm": return "Swarm rules: a PvE mode with no turrets, dragons, Baron or inhibitors.";
      case "tft": return "Teamfight Tactics rules: no live scoreboard feed here.";
      case "tutorial": return "Tutorial rules: no dragons, Baron, Herald or inhibitors.";
    }
    return "Summoner's Rift rules: kills, turrets, dragons, Barons, Heralds, aces and first blood.";
  }
  function paintGame(root, s) {
    const live = s.live && s.live.ok ? s.live : null;
    const g = s.game || null;
    const pills = [];
    if (s.ok) { if (s.queue) pills.push(pill(s.queue, /mayhem/i.test(s.queue) ? "gold" : "blue")); if (s.map) pills.push(pill(s.map)); if (s.phaseLabel) pills.push(pill(s.phaseLabel, "live")); }
    else pills.push(pill(s.error, "off"));
    root.append(head("LOLVET Game", "In game", live ? "Live from the game running on this PC" : "Both teams and the objective feed while a game is running", pills));
    if (live) {
      const hero = h("section", "lol-hero");
      const ph = h("div", "phase");
      ph.append(h("b", null, "Live game"), h("h1", null, [s.queue, live.map || s.map].filter(Boolean).join(" · ") || "Game in progress"), h("p", null, rulesLine(live)));
      hero.append(ph);
      const t = h("div", "lol-timer"); t.append(h("b", null, clock(live.duration)), h("small", null, "game time")); hero.append(t);
      root.append(hero);
      root.append(card(null, liveBoard(live)));
      const events = Array.isArray(live.events) ? live.events.length : 0;
      root.append(card("Objective feed · " + events, liveFeed(live, 16)));
      root.append(h("p", "lol-note lol-footnote", "Team boards and the feed come from the game's own live client on this PC (port 2999), which only exists while a game is running. Full scoreboards with damage and items land in History when the game ends."));
      return;
    }
    if (g && (g.teamOne || g.teamTwo)) {
      const wrap = h("div", "lol-grid");
      wrap.append(card("Your side", teamList(g.teamOne, { kda: true, empty: "Waiting for your team." })), card("Other side", teamList(g.teamTwo, { kda: true, empty: "Waiting for the other team." })));
      root.append(wrap);
      root.append(h("p", "lol-note lol-footnote", "The game is starting up or reconnecting, so the live feed is not answering yet. These boards come from the League client."));
      return;
    }
    root.append(empty("No League game is running", "Start a game and this page switches to the live scoreboard, the objective feed and the game clock. What it shows depends on the mode — ARAM and Mayhem have no dragons, Baron or inhibitors, Brawl is one lane on Butcher's Bridge, and Arena has no turrets."));
    const info = h("div", "lol-recs");
    const cell = (label, value) => { const x = h("div", "lol-rec"); x.append(h("span", null, label), h("b", null, value)); return x; };
    info.append(cell("League client", s.ok ? "Connected" : "Closed"), cell("Phase", s.phaseLabel || "—"), cell("Map", s.map || "—"), cell("Saved games", String(num(s.stats.games, 0))), cell("Live client", "Waiting for a game"));
    root.append(info);
  }

  // ---------- live / lobby heroes for the Live tab ----------
  function liveHero(s) {
    const live = s.live;
    const wrap = h("div");
    const hero = h("section", "lol-hero");
    const ph = h("div", "phase");
    ph.append(h("b", null, "Live game"), h("h1", null, [s.queue, live.map || s.map].filter(Boolean).join(" · ") || "Game in progress"), h("p", null, rulesLine(live)));
    hero.append(ph);
    const t = h("div", "lol-timer"); t.append(h("b", null, clock(live.duration)), h("small", null, "game time")); hero.append(t);
    wrap.append(hero);
    const grid = h("div", "lol-grid");
    grid.append(card(null, liveBoard(live)));
    const right = h("div");
    right.append(card("Objective feed", liveFeed(live, 8)));
    const go = h("button", "tiny", "Open the full live view →");
    go.type = "button";
    go.addEventListener("click", () => show("game"));
    right.append(go);
    grid.append(right);
    wrap.append(grid);
    return wrap;
  }
  function lobbyHero(s) {
    const lb = s.lobby || {};
    const hero = h("section", "lol-hero");
    const ph = h("div", "phase");
    const bits = ["Party " + (lb.members || []).length + (lb.maxSize ? " / " + lb.maxSize : "")];
    if (lb.map) bits.push(lb.map);
    if (lb.isCustom) bits.push("Custom game");
    ph.append(h("b", null, s.phaseLabel || "Lobby"), h("h1", null, lb.queue || s.queue || "In lobby"), h("p", null, bits.join(" · ") + " — champion select, the bench and pick ideas appear here automatically."));
    hero.append(ph);
    return hero;
  }

  const BUILDERS = {
    live: paintLive, friends: paintFriends, history: paintHistory, queues: paintQueues, champions: paintChampions,
    records: paintRecords, highlights: paintHighlights, clutches: paintClutches, coach: paintCoach, rivals: paintRivals,
    profile: paintProfile, news: paintNews, esports: paintEsports, store: paintStore, collection: paintCollection,
    watch: paintWatch, clash: paintClash, game: paintGame,
  };

  function init() {
    if (typeof setTab !== "function") return;
    hook();
    bind();
    let saved = "live";
    try { saved = localStorage.getItem(TAB_KEY) || "live"; } catch (e) {}
    tab = TABS.indexOf(saved) >= 0 ? saved : "live";
    try { parkedTab = localStorage.getItem("valvet-tab") || "live"; } catch (e) {}
    let mode = "val";
    try { mode = localStorage.getItem(GAME_KEY) === "lol" ? "lol" : "val"; } catch (e) {}
    apply(mode === "lol");
    // Poll while League mode is on and the window is visible; paused otherwise.
    setInterval(() => {
      if (!isLol() || document.hidden) return;
      refresh(false);
      const ex = EXTRA_FOR[tab];
      if (ex) loadExtra(ex, false);
    }, 5000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && isLol()) refresh(true); });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }

  // Exposed for probes and for the command palette.
  window.LOLVET = {
    active: isLol,
    set: (on) => apply(!!on),
    show,
    refresh: () => refresh(true),
    snapshot: snap,
    tab: () => tab,
  };
})();
