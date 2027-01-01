// ---------- LOLVET: League of Legends mode ----------
// A second face for Valvet. The switch under the logo flips the whole app into
// LOLVET: League logo and palette, plus five League tabs (Live, History,
// Champions, Coach, Profile) backed by the local League client through
// /api/league/state. Valvet keeps running underneath — its tabs, polling and
// identity painting are wrapped so they stay quiet while League mode is on.
// Settings is shared between both modes.
// lolPick swaps a stat word on Valvet's shared pages while League mode is on:
// K/D -> KDA, Agent -> Champion, Map -> Queue/Mode. Valvet mode gets its own
// word back, so every page keeps its full wording in both modes.
function lolPick(val, lolVal) {
  return (typeof window.valvetIsLol === "function" && window.valvetIsLol()) ? lolVal : val;
}
(function () {
  const GAME_KEY = "valvet-game";
  const TAB_KEY = "valvet-lol-tab";
  const NAV_ORDER_KEY = "lolvet-nav-order";
  const NAV_HIDDEN_KEY = "lolvet-hide-pages";
  const TABS = ["live", "friends", "seen", "history", "session", "queues", "builds", "champions", "records", "highlights", "coach", "rivals", "profile", "news", "patches", "esports", "collection", "watch", "clash", "find"];
  const MARK_VAL = "/pack/mark.svg";
  const MARK_LOL = "/pack/mark-lol.svg";
  const BASE_TITLE = document.title || "Valvet";
  const TITLE_LOL = BASE_TITLE.replace(/^Valvet/, "Lolvet");
  const LABELS = {
    live: "League, live", friends: "League friends", seen: "Seen", history: "Match history", session: "Sessions", queues: "Queues", builds: "Champion builds",
    champions: "Champions and builds", records: "Personal records", highlights: "Highlight moments",
    coach: "What your games say", rivals: "Rivals", profile: "Your League profile",
    news: "League news", patches: "League patch notes", esports: "League esports", collection: "Collection",
    watch: "Watch list", clash: "Clash", find: "Find a party", settings: "Settings",
  };
  // Which tab needs which on-demand payload, and how long each stays fresh.
  const EXTRA_FOR = { news: "feeds", esports: "feeds", collection: "collection", clash: "clash" };
  const EXTRA_TTL = { feeds: 10 * 60e3, collection: 90e3, clash: 45e3 };

  let state = null;      // last /api/league/state payload, null before the first reply
  let fetchError = "";   // set when the request itself failed
  let sig = "";          // skip repaints when nothing changed
  let tab = "live";      // current League tab
  let busy = false;
  let lastAt = 0;
  let filter = "all";    // history mode filter
  let openId = "";       // expanded match in history
  let baseSetTab = null;
  let baseBellItems = null;
  let basePaintIdentity = null;
  let basePaintStreak = null;
  let lolNavDefault = [];
  let lolFolded = {};
  let lolNavEditorFocus = null;
  let valIdentity = null; // last identity Valvet painted, restored on switch back
  let friendFilter = "all"; // friends tab: all, online, ingame, offline
  let collFilter = "all";   // collection tab: all, owned, mastery
  let buildFor = 0;         // champion id whose recommended items are open
  let simState = null;      // dev simulator payload shown instead of the live read
  let simKey = "";          // which League simulator is running
  let champPick = 0;        // champion open in the Champions tab
  let champFamily = "all";  // game-mode family for the build panel
  let champQuery = "";
  let champPoolOnly = false;
  let champBook = null, champBookAt = 0, champBookErr = "", champBookBusy = false;
  let champFocus = false;   // put the caret back in the champion search after a repaint
  const champSkins = new Map(); // champion id -> { loading, skins, error, stale }
  const champSkinsBusy = new Set();
  // Builds tab: real Blitz builds fetched by the Go server, shown inside the app.
  let blitzQuery = "", blitzChamp = 0, blitzMode = "mayhem", blitzPos = "";
  let blitzData = null, blitzBusy = false, blitzErr = "", blitzReq = "", blitzAt = 0;
  let blitzAugTier = 0, blitzAugQuery = "", blitzAugOpen = false;   // Mayhem augment tier filter (0 = all), search text, expand state
  let blitzVariant = 0;   // which of Blitz's recommended builds (rows) is shown when a champion has several
  let blitzRefs = null;
  let lolFriendQuery = "";
  let lolShowOffline = false;

  // On-demand payloads (news, store, collection, Clash). Each is fetched when
  // its tab opens and re-fetched after EXTRA_TTL; failures keep the last copy.
  const EXTRA = { feeds: null, collection: null, clash: null, builds: {} };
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
      extraErr[name] = "Lolvet could not load this right now.";
    } finally {
      extraBusy[name] = false;
      if (isLol()) paint(true);
    }
  }
  const extraTry = {};
  const buildKey = (champId, family) => "build:" + champId + ":" + (family || "all");
  function stampAt(iso) {
    const d = new Date(iso || "");
    if (isNaN(d.getTime())) return "";
    const now = new Date();
    const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) return time;
    return d.toLocaleDateString([], { month: "short", day: "numeric" }) + " " + time;
  }

  async function fetchBuild(champId, family) {
    const fam = family || "all";
    const key = buildKey(champId, fam);
    if (!champId || EXTRA.builds[key] || extraBusy[key]) return;
    if (extraTry[key] && Date.now() - extraTry[key] < 30e3) return;
    extraTry[key] = Date.now();
    extraBusy[key] = true;
    try {
      const res = await fetch("/api/league/build?champ=" + encodeURIComponent(champId) + "&family=" + encodeURIComponent(fam), { cache: "no-store" });
      if (res.ok) EXTRA.builds[key] = await res.json();
    } catch (e) {}
    extraBusy[key] = false;
    if (isLol()) paint(true);
  }
  async function loadBuild(champId) {
    buildFor = buildFor === champId ? 0 : champId;
    if (!buildFor || EXTRA.builds[buildKey(buildFor, "all")]) { paint(true); return; }
    await fetchBuild(buildFor, "all");
  }
  // Every champion in the game comes from /api/league/champions (Riot's Data
  // Dragon, fetched by the Go server, with portraits passed through it too).
  async function loadChampBook(force) {
    if (champBookBusy) return;
    if (!force && champBook && Date.now() - champBookAt < 10 * 60e3) return;
    champBookBusy = true;
    try {
      const res = await fetch("/api/league/champions", { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      champBook = await res.json();
      champBookAt = Date.now(); champBookErr = "";
    } catch (e) {
      champBookErr = "Lolvet could not load the champion list right now.";
    }
    champBookBusy = false;
    if (isLol()) paint(true);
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
    const src = simState || state;
    const raw = src && typeof src === "object" ? src : {};
    const stats = Object.assign({ games: 0, wins: 0, winRate: 0, kda: 0, streak: "", streakN: 0, form: "", champions: [], modes: [] }, raw.stats || {});
    if (!Array.isArray(stats.champions)) stats.champions = [];
    if (!Array.isArray(stats.modes)) stats.modes = [];
    const pending = !src && !fetchError;
    return {
      pending, ok: !!raw.ok, riotClient: !!raw.riotClient, leagueOpen: !!raw.leagueOpen,
      stale: !!raw.stale, cachedAt: raw.cachedAt || "",
      // Presence and friends are Valvet's own: a fake simulator state never
      // stamps the real Seen book.
      presenceAt: raw.presenceAt || "", presenceFresh: !simKey && !!raw.presenceFresh,
      error: raw.error || (fetchError ? "Valvet's League reader is not answering" : (pending ? "Checking the League client" : "League client is not open")),
      phase: raw.phase || "", phaseLabel: raw.phaseLabel || "", queue: raw.queue || "", queueId: num(raw.queueId, 0),
      modeLabel: raw.modeLabel || "", map: raw.map || "", you: raw.you && typeof raw.you === "object" ? raw.you : {},
      champSelect: raw.champSelect && typeof raw.champSelect === "object" ? raw.champSelect : null,
      game: raw.game && typeof raw.game === "object" ? raw.game : null,
      history: Array.isArray(raw.history) ? raw.history : [], stats,
      insights: Array.isArray(raw.insights) ? raw.insights : [],
      suggest: Array.isArray(raw.suggest) ? raw.suggest : [],
      party: Array.isArray(raw.party) ? raw.party : [],
      friends: Array.isArray(raw.friends) ? raw.friends : [], friendsOnline: num(raw.friendsOnline, 0),
      ranked: raw.ranked && typeof raw.ranked === "object" && raw.ranked ? raw.ranked : { entries: [] },
      lobby: raw.lobby && typeof raw.lobby === "object" ? raw.lobby : null,
      live: raw.live && typeof raw.live === "object" ? raw.live : null,
      masteries: Array.isArray(raw.masteries) ? raw.masteries : [],
      rivals: Array.isArray(raw.rivals) ? raw.rivals : [],
      highlights: Array.isArray(raw.highlights) ? raw.highlights : [], records: Array.isArray(raw.records) ? raw.records : [],
      lpLog: Array.isArray(raw.lpLog) ? raw.lpLog : [], watch: Array.isArray(raw.watch) ? raw.watch : [],
      queues: Array.isArray(raw.queues) ? raw.queues : [],
    };
  }

  // Valvet's Seen only counts a fresh presence when the snapshot is "ok".
  // In League mode a fresh Riot Client lobby is still a real observation while
  // the League client itself is closed, so hand drawPeople an ok copy of it.
  function lolPeople(s) {
    let out = (!s || s.ok || !s.presenceFresh) ? s : Object.assign({}, s, { ok: true });
    // Valvet's drawPeople drops party cards whose product says League. In
    // League mode your lobby strip is the real party, so mark those cards as
    // ordinary for Valvet's own, untouched party code.
    const you = (s && s.you) || {};
    const icon = num(you.icon, 0);
    if (out && Array.isArray(out.party)) {
      const party = out.party.map((p) => {
        if (!p) return p;
        let next = p;
        if (String(p.product || "").toLowerCase() === "league") next = Object.assign({}, next, { product: "" });
        // Your own lobby card carries your League summoner icon, served from
        // the client's own profile-icon asset (same proxy as friends).
        if (p.you && icon > 0) next = Object.assign({}, next, { card: "/api/league/asset?p=" + encodeURIComponent("/lol-game-data/assets/v1/profile-icons/" + icon + ".jpg") });
        return next;
      });
      if (party.some((p, i) => p !== out.party[i])) out = Object.assign({}, out, { party });
    }
    // Friend cards' "last together" must come from League history, not the
    // Valorant history Valvet keeps in its global history variable.
    if (out && s) out = Object.assign({}, out, { history: lolHistoryRows(s) });
    return out;
  }
  // Valvet's party/friends code stays untouched; League only adjusts the copy
  // and hides Valvet's own Valorant online card after Valvet painted it.
  function lolAfterPeople() {
    const empty = document.querySelector("#party .empty");
    if (empty) empty.textContent = "Open the Riot Client or the League client to sign in. Your lobby shows up here while either client is open.";
  }

  // LOLVET's Watch > Activity: League Points instead of Valvet's VP wallet, and
  // no Store wishlist card. Valvet's Watch list, Unfriended you and Name
  // changes stay word for word; only the Activity blocks change.
  function lolTierName(tier) {
    const s = String(tier || "");
    return s ? s.charAt(0) + s.slice(1).toLowerCase() : "";
  }
  function lolWatchActivity(s) {
    const src = s || snap();
    const slot = document.getElementById("wallet-now");
    const log = document.getElementById("wallet-log");
    if (!slot || !log) return;
    const block = document.getElementById("wallet-block");
    if (block) {
      const title = block.querySelector("h2"), sub = block.querySelector("p.sub");
      if (title) { if (!title.dataset.valText) title.dataset.valText = title.textContent; title.textContent = "League Points"; }
      if (sub) { if (!sub.dataset.valText) sub.dataset.valText = sub.textContent; sub.textContent = "LP changes from your saved League games."; }
    }
    const wish = document.getElementById("wishlist-card");
    if (wish) wish.hidden = true;
    const rows = Array.isArray(src.lpLog) ? src.lpLog.slice() : [];
    rows.sort((a, b) => (Number(b.at) || Number(b.t) || 0) - (Number(a.at) || Number(a.t) || 0));
    const rk = src.ranked || {};
    const top = (rk.entries || [])[0] || {};
    slot.className = "wallet-now";
    slot.replaceChildren();
    if (top.tier || Number(top.lp)) {
      slot.append(h("span", null, [lolTierName(top.tier), top.division].filter(Boolean).join(" ") + " · " + num(top.lp, 0) + " LP"));
    } else if (src.ok) slot.append(h("span", null, "Unranked"));
    else slot.append(h("span", null, "Waiting for the League client."));
    log.replaceChildren();
    if (!rows.length) {
      log.append(h("div", "sub", "No LP changes yet. Play a ranked game and every change is saved here."));
      return;
    }
    const total = rows.reduce((sum, row) => sum + (Number(row.delta) || 0), 0);
    const box = h("div", "wallet-group");
    const head = h("div", "wallet-head");
    head.append(h("b", null, "League Points"), h("span", null, rows.length + " · " + (total > 0 ? "+" : "") + total + " LP"));
    box.append(head);
    const body = h("div", "wallet-body");
    body.style.display = "block";
    for (const row of rows) {
      const at = Number(row.at) || Number(row.t) || 0;
      let when = "";
      if (at) {
        try { when = new Date(at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { when = ""; }
      }
      const delta = Number(row.delta) || 0;
      const bits = [row.label || row.queue || "", [lolTierName(row.tier), row.division].filter(Boolean).join(" "), Number(row.lp) ? num(row.lp, 0) + " LP" : ""].filter(Boolean);
      const line = h("div", "wallet-row");
      line.append(h("span", null, when + (bits.length ? (when ? " · " : "") + bits.join(" · ") : "")));
      line.append(h("b", delta < 0 ? "down" : "up", (delta > 0 ? "+" : "") + delta + " LP"));
      body.append(line);
    }
    box.append(body);
    log.append(box);
  }

  // ---------- rendering ----------
  // Same header as every Valvet page (eyebrow, big title, sub line), so the
  // League tabs read as the same app with the League palette.
  function head(eyebrow, title, sub, pills) {
    const hd = h("header", "page-hero");
    const box = h("div");
    box.append(h("div", "eyebrow", eyebrow), h("h1", null, title));
    if (sub) box.append(h("p", "sub", sub));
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
        if (num(p.honors, 0) > 0) {
          const honor = h("span", "lol-honor", "★ " + num(p.honors, 0) + (num(p.honors, 0) === 1 ? " honor" : " honors"));
          honor.title = num(p.honors, 0) + (num(p.honors, 0) === 1 ? " honor received after this game" : " honors received after this game");
          line.append(honor);
        }
        col.append(line);
      });
      box.append(col);
    });
    return outer;
  }

  // ---------- Live: Valvet's own Live page, one-to-one, painted from the League snapshot ----------
  // The #pane-live markup and its CSS belong to Valvet. Every element is
  // filled the same way Valvet's draw() fills it (waiting scene, live strip,
  // score, team board, lobby band, friends bands, today bar), only the data
  // comes from the League client and the colours from the League palette.
  const lolLive = { boardKey: "", todayWarned: false };
  // Expected win from the live kill score: a logistic curve on the kill lead,
  // widened with the length of the game so a small early lead stays near half.
  function lolExpectedWin(scoreOne, scoreTwo) {
    const a = num(scoreOne, 0), b = num(scoreTwo, 0);
    const spread = Math.max(6, 0.35 * (a + b));
    const p = 1 / (1 + Math.exp(-((a - b) / spread) * 2.2));
    return Math.max(5, Math.min(95, Math.round(p * 100)));
  }

  function lolSvgArt(name) {
    const ch = String(initial(name || "?")).replace(/[<>&"]/g, "");
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1b2a40"/><text x="32" y="43" font-family="Arial,sans-serif" font-size="30" font-weight="700" text-anchor="middle" fill="#c8aa6e">' + ch + '</text></svg>';
    return "data:image/svg+xml," + encodeURIComponent(svg);
  }
  // Champion square for the live board: the same Data Dragon portrait the
  // Champions tab uses; a gold initial tile until the list has loaded.
  function lolChampIcon(id, name) {
    if (!champBook && !champBookBusy) loadChampBook(false);
    const want = num(id, 0);
    const lower = String(name || "").toLowerCase();
    const list = champBook && Array.isArray(champBook.champions) ? champBook.champions : [];
    const hit = list.find((c) => (want && num(c.id, 0) === want) || (lower && String(c.name || "").toLowerCase() === lower));
    return hit && hit.image ? hit.image : lolSvgArt(name || "?");
  }
  // League-only rank text for the live board: the tier/division the League
  // side filled in, plus LP when it is known. Empty when the rank is unknown.
  function lolRankText(src) {
    const rank = String((src && src.rank) || "").trim();
    if (!rank) return "";
    const lp = num(src.lp, 0);
    return lp > 0 ? rank + " · " + lp + " LP" : rank;
  }
  // Valvet's team header averages a numeric tier over Valvet's own rank
  // ladder (Iron 1 = 3 ... Radiant = 27). League tiers are mapped onto the
  // same 3-step blocks in ladder order (Emerald sits at Diamond, Challenger
  // at Radiant) so the average reads sensibly for League games too.
  function lolRankTier(rank) {
    const m = /^\s*([A-Za-z]+)\s*(IV|III|II|I)?\b/.exec(String(rank || ""));
    if (!m) return 0;
    const order = { IRON: 0, BRONZE: 1, SILVER: 2, GOLD: 3, PLATINUM: 4, EMERALD: 5, DIAMOND: 6, MASTER: 7, GRANDMASTER: 8, CHALLENGER: 9 };
    const ti = order[m[1].toUpperCase()];
    if (ti == null) return 0;
    const off = { IV: 0, III: 1, II: 2, I: 2 }[String(m[2] || "").toUpperCase()] || 0;
    return Math.min(27, 3 + 3 * ti + off);
  }
  function lolPlayerRow(p, team, enemy) {
    const src = p || {};
    const name = src.name || "Player";
    const party = src.premade ? String(src.premade) : (src.party ? String(src.party) : "");
    const rank = lolRankText(src);
    return {
      puuid: src.puuid || ("lol-" + team + "-" + num(src.cell, num(src.championId, 0)) + "-" + name),
      name, tag: src.tag || "", team, you: !!src.local, enemy: !!enemy,
      agent: src.champion || "Picking",
      agentIcon: lolChampIcon(src.championId, src.champion),
      kills: num(src.kills, 0), deaths: num(src.deaths, 0), assists: num(src.assists, 0),
      level: num(src.level, 0), party, rank, tier: lolRankTier(rank),
    };
  }
  function lolLiveRows(s) {
    const out = [];
    const live = s.live && s.live.ok ? s.live : null;
    if (live) {
      (Array.isArray(live.teamOne) ? live.teamOne : []).forEach((p) => out.push(lolPlayerRow(p, "Blue", false)));
      (Array.isArray(live.teamTwo) ? live.teamTwo : []).forEach((p) => out.push(lolPlayerRow(p, "Red", true)));
      const bench = Array.isArray(live.bench) ? live.bench : [];
      return { players: out, score1: num(live.scoreOne, 0), score2: num(live.scoreTwo, 0), mode: live.queue || s.queue || "", map: live.map || s.map || "", duration: num(live.duration, 0), live: true, bench, aram: !!live.aramLike };
    }
    const cs = s.champSelect;
    const g = s.game;
    if (cs) {
      (Array.isArray(cs.myTeam) ? cs.myTeam : []).forEach((p) => out.push(lolPlayerRow(p, "Blue", false)));
      (Array.isArray(cs.enemies) ? cs.enemies : []).forEach((p) => out.push(lolPlayerRow(p, "Red", true)));
    } else if (g) {
      (Array.isArray(g.teamOne) ? g.teamOne : []).forEach((p) => out.push(lolPlayerRow(p, "Blue", false)));
      (Array.isArray(g.teamTwo) ? g.teamTwo : []).forEach((p) => out.push(lolPlayerRow(p, "Red", true)));
    }
    const bench = cs && Array.isArray(cs.bench) ? cs.bench : (g && Array.isArray(g.bench) ? g.bench : []);
    return { players: out, score1: null, score2: null, mode: s.queue || (g && g.queue) || "", map: s.map || (g && g.map) || "", duration: 0, live: false, bench, aram: false };
  }
  // Ranked champion selects and games are the only ones with something at
  // stake for leaving (LP and a lockout), so only they hide the "Can leave" hint.
  function lolRankedMode(queueId, label) {
    const q = num(queueId, 0);
    if (q === 420 || q === 440 || q === 410) return true;
    return /ranked/i.test(String(label || "")) && !/normal|draft|blind/i.test(String(label || "").replace(/ranked/i, ""));
  }
  function lolCanLeaveChip(text) {
    return h("span", "lol-can-leave", text || "Can leave");
  }
  function lolInMatch(s) {
    if (!s.ok) return false;
    if (s.champSelect) return true;
    if (s.live && s.live.ok) return true;
    return /^(ChampSelect|GameStart|InProgress|Reconnect)$/.test(String(s.phase || ""));
  }

  // League history in the shape Valvet's today bar and week recap read.
  function lolAsMatches(s) {
    return (s.history || []).map((m) => {
      const rows = Array.isArray(m.players) ? m.players : [];
      const teamKills = (team) => rows.filter((p) => num(p.team, 0) === team).reduce((n, p) => n + num(p.kills, 0), 0);
      const players = rows.map((p) => ({
        puuid: p.puuid || "", name: p.name || "Player", tag: p.tag || "",
        team: num(p.team, 0) === 200 ? "Red" : "Blue", you: !!p.local,
        agent: p.champion || "", kills: num(p.kills, 0), deaths: num(p.deaths, 0), assists: num(p.assists, 0), hs: null,
      }));
      const queue = m.queue || m.gameMode || "League";
      return {
        id: "lol-" + m.id, lolId: String(m.id), started: num(m.at, 0), won: !!m.win, mode: queue, queue: m.queue || "",
        map: queue, score1: teamKills(100), score2: teamKills(200), players,
      };
    });
  }
  function lolLpPoints(s) {
    return (s.lpLog || []).map((e) => ({
      when: num(e.at, 0), earned: num(e.delta, 0),
      rank: [e.tier ? String(e.tier).charAt(0) + String(e.tier).slice(1).toLowerCase() : "", e.division].filter(Boolean).join(" ") || e.label || "Ranked", rr: num(e.lp, 0),
      tier: lolRankTier([e.tier, e.division].filter(Boolean).join(" ") || e.label || ""),
    })).sort((a, b) => a.when - b.when);
  }
  function lolWeekLp(s) {
    const start = Date.now() - 7 * 86400000;
    return (s.lpLog || []).reduce((sum, e) => (num(e.at, 0) >= start ? sum + num(e.delta, 0) : sum), 0);
  }
  // Valvet's today bar (today's games, HS, K/D, ranked points, week recap),
  // fed League matches and League Point changes.
  function lolPaintToday(s) {
    const root = document.getElementById("today");
    if (!root) return;
    const matches = lolAsMatches(s);
    rrPoints = lolLpPoints(s);
    weekRR = lolWeekLp(s);
    paintToday(matches);
    // No HS cell in League: headshots are a Valorant stat.
    [...root.querySelectorAll(".today-cell")].forEach((cell) => {
      const label = cell.querySelector("span");
      if (label && label.textContent.trim() === "HS") cell.remove();
    });
    const today = matches.filter((m) => matchStart(m) >= dayStart(Date.now()));
    [...root.querySelectorAll(".today-cell span")].forEach((label) => {
      if (label.textContent === "RR today") label.textContent = "LP today";
    });
    const week = root.querySelector(".week-bar b");
    if (week && / RR(\b|$)/.test(week.textContent)) week.textContent = week.textContent.replace(/([+-]?\d+) RR/, "$1 LP");
    // A pill opens that game in History.
    [...root.querySelectorAll(".today-pill:not(.today-more)")].forEach((btn, i) => {
      const m = today[i];
      btn.onclick = () => {
        if (m && m.lolId) { try { openMatches.add("id:lol-" + m.lolId + "#0"); } catch (e) {} }
        openId = m && m.lolId ? m.lolId : openId;
        if (tab === "live" || tab === "history") show("history");
      };
    });
  }

  // ---------- History: Valvet's own History page, one-to-one, with League games ----------
  // Valvet's #pane-history, its filters, its smart filter and its match cards
  // (drawRecent) are reused untouched. League games are handed over in the
  // match shape Valvet's cards read, and Valvet's own saved history is put
  // back the moment you leave the tab or switch back to Valvet.
  let lolHistSaved = null;
  const lolSmartOrig = new Map();
  let lolSmartAll = null; // every smart-filter option, put back when League mode ends
  const LOL_SMART_LABELS = { wins: "Wins", losses: "Losses", starred: "Starred", tagged: "Tagged", week: "This week", friend: "With a friend", bigkd: "Big carry games (8+ kills, 3.0+ KDA)", month: "Last 30 days" };
  window.__lolSmartLabels = LOL_SMART_LABELS;
  function lolHistoryRows(s) {
    // League friends by name (and puuid) so Valvet's friend-based pages
    // (Queues, "With a friend", stacked parties) know who you queued with.
    const friends = Array.isArray(s && s.friends) ? s.friends : [];
    const friendByName = new Map();
    const friendById = new Map();
    friends.forEach((f) => {
      if (f && f.name) friendByName.set(String(f.name).toLowerCase(), f);
      if (f && f.puuid) friendById.set(String(f.puuid).toLowerCase(), f);
    });
    return (s.history || []).map((m) => {
      const rows = Array.isArray(m.players) ? m.players : [];
      const teamKills = (team) => rows.filter((p) => num(p.team, 0) === team).reduce((n, p) => n + num(p.kills, 0), 0);
      const players = rows.map((p, i) => ({
        puuid: p.puuid || (friendById.get(String(p.name || "").toLowerCase()) || friendByName.get(String(p.name || "").toLowerCase()) || {}).puuid || ("lol-" + m.id + "-" + (p.name || i)), name: p.name || "Player", tag: p.tag || "",
        team: num(p.team, 0) === 200 ? "Red" : "Blue", you: !!p.local,
        agent: p.champion || "", agentIcon: p.champion ? lolChampIcon(p.championId, p.champion) : "",
        kills: num(p.kills, 0), deaths: num(p.deaths, 0), assists: num(p.assists, 0),
        damage: num(p.damage, 0), gold: num(p.gold, 0), cs: num(p.cs, 0), vision: num(p.vision, 0),
        level: num(p.level, 0), mvp: !!p.mvp, svp: !!p.svp, honors: num(p.honors, 0), party: num(p.party, 0), rank: String(p.rank || ""),
        hs: "", items: Array.isArray(p.items) ? p.items.map((it) => num(it, 0)).filter((it) => it > 0) : [],
      }));
      const queue = m.queue || m.gameMode || "League";
      const me = players.find((p) => p.you) || {};
      const kda = (num(me.kills, 0) + num(me.assists, 0)) / Math.max(1, num(me.deaths, 0));
      return {
        id: "lol-" + m.id, lolId: String(m.id), league: true, map: queue, mode: m.map || "",
        team1: "Blue", team2: "Red", score1: teamKills(100), score2: teamKills(200),
        won: !!m.win, when: new Date(num(m.at, 0)).toISOString(), duration: num(m.duration, 0),
        knownParty: true, players, rounds: [], kda: Math.round(kda * 100) / 100,
        gold: num(m.gold, 0), cs: num(m.cs, 0), vision: num(m.vision, 0), damage: num(m.damage, 0),
        double: num(m.doubleKills, 0), triple: num(m.tripleKills, 0), quadra: num(m.quadraKills, 0), penta: num(m.pentaKills, 0),
        spree: num(m.spree, 0), firstBlood: !!m.firstBlood,
      };
    });
  }
  // League wording on Valvet's History chrome: the hero line, the search box,
  // the filter names (Map -> Queue, Agent -> Champion) and the smart filter
  // options that mean something in League.
  function lolHistoryCopy() {
    const hero = document.querySelector("#pane-history .page-hero .sub");
    if (hero && hero.dataset.lol !== "1") {
      hero.dataset.lol = "1";
      if (!hero.dataset.orig) hero.dataset.orig = hero.textContent;
      hero.textContent = "League games saved on this PC. Use Smart filter for wins, big carry games and this week, or search players, queues, champions, and tags.";
    }
    const q = document.getElementById("match-query");
    if (q) { if (!q.dataset.origPh) q.dataset.origPh = q.placeholder; q.placeholder = "Player, queue, champion, or tag"; }
    document.querySelectorAll("#hist-picks select.hist-pick").forEach((sel) => {
      const label = sel.getAttribute("aria-label") || "";
      const first = sel.querySelector('option[value=""]');
      if (label === "Filter by map") { sel.setAttribute("aria-label", "Filter by queue"); if (first) first.textContent = "Queue"; }
      else if (label === "Filter by agent") { sel.setAttribute("aria-label", "Filter by champion"); if (first) first.textContent = "Champion"; }
    });
    // The Act archive is Valorant's act structure; League has no acts.
    const actBtn = document.getElementById("hist-act");
    if (actBtn && !actBtn.hidden) { actBtn.hidden = true; actBtn.dataset.lolHidden = "1"; }
    const smart = document.getElementById("hist-smart");
    if (smart) {
      if (!lolSmartAll) lolSmartAll = [...smart.options].map((o) => o.cloneNode(true));
      if (!smart.dataset.lolBuilt) {
        // Windows WebViews still show options marked hidden/disabled, so the
        // Valorant-only choices are taken out of the list entirely and put
        // back when League mode is left.
        // The blank "Smart filter" option stays first so the list can always be
        // switched back off from the dropdown itself.
        [...smart.options].forEach((o) => { if (o.value && !LOL_SMART_LABELS[o.value]) o.remove(); });
        [...smart.options].forEach((o) => { if (LOL_SMART_LABELS[o.value]) o.textContent = LOL_SMART_LABELS[o.value]; });
        smart.dataset.lolBuilt = "1";
      }
      if (smart.value && !LOL_SMART_LABELS[smart.value]) {
        smart.value = "";
        try { localStorage.setItem("valvet-hist-smart", ""); } catch (e) {}
      }
      const clear = document.getElementById("hist-smart-clear");
      if (clear) clear.hidden = !smart.value;
    }
  }
  function lolLeaveHistory() {
    if (!lolHistSaved) return;
    history = lolHistSaved.rows;
    try { latestState = lolHistSaved.valvetState; } catch (e) {}
    const smart = document.getElementById("hist-smart");
    if (smart) {
      if (lolSmartAll) smart.replaceChildren(...lolSmartAll.map((o) => o.cloneNode(true)));
      delete smart.dataset.lolBuilt;
      smart.value = lolHistSaved.smart;
      try { localStorage.setItem("valvet-hist-smart", lolHistSaved.smart); } catch (e) {}
      const clear = document.getElementById("hist-smart-clear");
      if (clear) clear.hidden = !smart.value;
    }
    const hero = document.querySelector("#pane-history .page-hero .sub");
    if (hero && hero.dataset.orig) hero.textContent = hero.dataset.orig;
    const q = document.getElementById("match-query");
    if (q && q.dataset.origPh) q.placeholder = q.dataset.origPh;
    const actBtn = document.getElementById("hist-act");
    if (actBtn && actBtn.dataset.lolHidden) { actBtn.hidden = false; delete actBtn.dataset.lolHidden; }
    lolHistSaved = null;
    try { recentKey = ""; } catch (e) {}
  }
  // Valvet's friend-based pages (Queues, "With a friend", stacked parties) read
  // latestState.friends: hand them the League friends while League mode holds
  // the match list, and put Valvet's own state back afterwards.
  function lolHold(smart) {
    if (lolHistSaved) return;
    lolHistSaved = { rows: (valvetHold && Array.isArray(valvetHold.history)) ? valvetHold.history : (Array.isArray(history) ? history : []), smart: smart || "", valvetState: (valvetHold && valvetHold.state) ? valvetHold.state : latestState };
  }
  // Every paint() runs on each poll (about every 3-4 s). Re-opening Valvet's
  // pane each time made it replay its page-in animation and reload its data,
  // which looked like the page refreshing itself. The pane is only re-opened
  // when what it shows actually changed.
  // One signature per pane, so History, a desk page and a Valvet page never
  // overwrite each other's "already painted" marker and force repaints.
  const lolPaneSigs = new Map();
  function lolPaneSeen(key, sig) {
    if (lolPaneSigs.get(key) === sig) return true;
    lolPaneSigs.set(key, sig);
    return false;
  }
  // Deep copy of a payload without the fields that tick on every poll
  // (timestamps), so identical content gives an identical signature.
  const LOL_VOLATILE = { now: 1, readAt: 1, presenceAt: 1, liveUpdatedAt: 1, presenceFresh: 1, cachedAt: 0 };
  function lolStable(v) {
    if (Array.isArray(v)) return v.map(lolStable);
    if (v && typeof v === "object") {
      const out = {};
      for (const k of Object.keys(v)) {
        if (k === "now" || k === "readAt" || k === "presenceAt" || k === "liveUpdatedAt" || k === "presenceFresh") continue;
        out[k] = lolStable(v[k]);
      }
      return out;
    }
    return v;
  }
  function lolRowsSig(s, rows) {
    return (s.ok ? "1" : "0") + (s.stale ? "1" : "0") + (s.cachedAt || "") + "|" + JSON.stringify(rows);
  }
  function lolPaintHistoryPane(s) {
    const rows = lolHistoryRows(s);
    const smart = document.getElementById("hist-smart");
    lolHold(smart ? smart.value : "");
    latestState = s;
    history = rows;
    lolHistoryCopy();
    const paneSig = "h|" + lolRowsSig(s, rows);
    if (lolPaneSeen("history", paneSig)) return;
    try { recentKey = ""; } catch (e) {}
    try { baseSetTab("history"); } catch (e) {}
  }
  // Valvet's other saved-game desk pages (Records, Highlights,
  // Coach, Rivals, Queues) read the same match list, so the League games go
  // in the same way and Valvet's own painters draw the page.
  function lolPaintDeskPane(s) {
    const name = tab;
    const rows = lolHistoryRows(s);
    lolHold("");
    latestState = s;
    history = rows;
    const paneSig = "d|" + name + "|" + lolRowsSig(s, rows);
    if (lolPaneSeen("desk:" + name, paneSig)) return;
    const root = document.getElementById(name);
    if (root) root.dataset.sig = "";
    for (const id of ["bench-card", "coach", "rivals", "highlights", "records", "queues", "session"]) {
      const n = document.getElementById(id);
      if (n && (id === "coach" || id === "rivals" || id === "session") && n.dataset) n.dataset.sig = "";
    }
    // Sessions shows the ranked ladder; in League mode that ladder is fed League Points.
    if (name === "session") { try { rrPoints = lolLpPoints(s); } catch (e) {} }
    const pane = document.getElementById("pane-" + name);
    if (pane) {
      const sub = pane.querySelector(".page-hero .sub");
      if (sub) { if (!sub.dataset.orig) sub.dataset.orig = sub.textContent; }
    }
    lolDeskHero(name);
    try { baseSetTab(name); } catch (e) {}
  }

  // ---------- Builds: real Blitz builds, inside the app ----------
  // The Go server fetches Blitz's build feed and caches it; the app never
  // loads a Blitz page itself. ARAM Mayhem is the default mode, with ARAM,
  // Ranked Solo/Duo (with a role picker) and URF next to it.
  const BLITZ_MODES = [["mayhem", "ARAM Mayhem"], ["aram", "ARAM"], ["solo", "Ranked Solo/Duo"], ["urf", "URF"]];
  const BLITZ_POS = [["", "All roles"], ["TOP", "Top"], ["JUNGLE", "Jungle"], ["MIDDLE", "Mid"], ["BOTTOM", "Bot"], ["UTILITY", "Support"]];
  function blitzPosLabel(pos) {
    const hit = BLITZ_POS.find(([k]) => k && k === String(pos || "").toUpperCase());
    return hit ? hit[1] : "";
  }
  function blitzModeLabel(mode) {
    const hit = BLITZ_MODES.find(([k]) => k === mode);
    return hit ? hit[1] : "ARAM Mayhem";
  }
  function blitzPct(v) {
    const n = num(v, 0);
    const p = n > 0 && n <= 1 ? n * 100 : n;
    return (p > 0 ? p.toFixed(1).replace(/\.0$/, "") : "0") + "%";
  }
  function blitzPctNum(v) {
    const n = num(v, 0);
    return n > 0 && n <= 1 ? n * 100 : n;
  }
  function blitzCount(n) {
    n = num(n, 0);
    if (n < 1000) return String(n);
    return (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "") + "k";
  }
  function blitzClean(t) {
    return String(t || "").replace(/%i:[^%]*%/g, "").replace(/\s+/g, " ").trim();
  }
  function blitzKey() { return blitzChamp + "|" + blitzMode + "|" + (blitzMode === "solo" ? blitzPos : ""); }
  function blitzChampList() {
    const s = snap();
    const pool = new Map();
    ((s && s.stats && s.stats.champions) || []).forEach((c) => pool.set(num(c.championId, 0), c));
    const roster = (champBook && Array.isArray(champBook.champions)) ? champBook.champions : [];
    return roster.map((c) => Object.assign({}, c, { played: pool.get(num(c.id, 0)) || null }));
  }
  function blitzPic(src, name, cls) {
    if (!src) return slotFor(name);
    const img = document.createElement("img");
    img.className = cls || "";
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.src = src;
    img.addEventListener("error", () => { if (img.parentNode) img.replaceWith(slotFor(name)); });
    return img;
  }
  function blitzIcon(item, cls) {
    const wrap = h("span", "lol-bicon " + (cls || ""));
    if (item && item.name) wrap.title = item.name;
    if (item && item.icon) wrap.append(blitzPic(item.icon, item.name, ""));
    else wrap.textContent = initial(item && item.name);
    return wrap;
  }
  function blitzItemChips(items, max, cls) {
    const row = h("div", "lol-bitems" + (cls ? " " + cls : ""));
    (items || []).forEach((it, i) => { if (!max || i < max) row.append(blitzIcon(it, cls || "")); });
    return row;
  }
  function blitzNames(list) {
    const names = (list || []).map((x) => x && x.name).filter(Boolean);
    return names.length ? h("span", "lol-bnames", names.join(" · ")) : null;
  }
  function blitzRune(r, cls) {
    const chip = h("span", "lol-brune " + (cls || ""));
    if (r && r.name) chip.title = r.name + (r.tree ? " · " + r.tree : "");
    chip.append(blitzPic(r && r.icon, r && r.name, ""));
    return chip;
  }
  // Small value + label chip with an optional metre bar (pick / win / games).
  function blitzMeter(val, label, pct, tone) {
    const chip = h("span", "lol-bmeter " + (tone || ""));
    chip.append(h("b", null, val), h("i", null, label));
    if (pct != null) {
      const track = h("span", "lol-bmeter-track");
      const fill = h("i");
      fill.style.width = Math.max(2, Math.min(100, pct)) + "%";
      track.append(fill);
      chip.append(track);
    }
    return chip;
  }
  function blitzSet(set, big) {
    const box = h("div", "lol-bset" + (big ? " big" : ""));
    box.append(blitzItemChips(set.items || [], 0, big ? "big" : ""));
    const names = (set.items || []).map((it) => it && it.name).filter(Boolean);
    if (names.length) box.append(h("span", "lol-bnames", names.join(" · ")));
    const pick = blitzPctNum(set.pickRate), win = blitzPctNum(set.winRate);
    const bits = h("div", "lol-bmeters");
    if (num(set.pickRate, 0)) bits.append(blitzMeter(blitzPct(set.pickRate), "pick", pick, "pick"));
    if (num(set.winRate, 0)) bits.append(blitzMeter(blitzPct(set.winRate), "win", win, win >= 55 ? "good" : (win > 0 && win < 45 ? "bad" : "")));
    if (num(set.games, 0)) bits.append(blitzMeter(blitzCount(set.games), "games", null, ""));
    if (bits.childNodes.length) box.append(bits);
    return box;
  }
  function blitzRow(row, mode) {
    const box = h("article", "lol-build-card");
    // Header: rank + role/patch, then win / pick / games with metre bars.
    const top = h("header", "lol-build-head");
    const who = h("div", "lol-build-who");
    who.append(h("b", null, row.rank || "All ranks"));
    const sub = [blitzPosLabel(row.position), row.patch ? "Patch " + row.patch : ""].filter(Boolean).join(" · ");
    if (sub) who.append(h("span", null, sub));
    if ((row.tags || []).length) {
      const tags = h("div", "lol-build-tags");
      row.tags.forEach((t) => tags.append(pill(String(t), "gold")));
      who.append(tags);
    }
    top.append(who);
    const nums = h("div", "lol-build-nums");
    const wr = blitzPctNum(row.winRate), pr = blitzPctNum(row.pickRate);
    const stat = (val, label, pct, tone) => {
      const c = h("span", "lol-bstat " + (tone || ""));
      c.append(h("b", null, val), h("i", null, label));
      const track = h("u", "lol-bstat-track");
      const fill = h("s");
      fill.style.width = Math.max(2, Math.min(100, pct || 0)) + "%";
      track.append(fill);
      c.append(track);
      return c;
    };
    nums.append(
      stat(blitzPct(row.winRate), "win rate", wr, wr >= 55 ? "good" : (wr > 0 && wr < 45 ? "bad" : "")),
      stat(blitzPct(row.pickRate), "pick rate", pr, "pick"),
      stat(blitzCount(row.games), "games", 0, "games")
    );
    top.append(nums);
    box.append(top);

    // Item sections live in their own column so the wide single card can put
    // items side by side with runes/spells/skill order (see app-league.css).
    const itemCol = h("div", "lol-bgrid");
    box.append(itemCol);
    const add = (title, node, cls) => {
      if (!node) return;
      const sec = h("div", "lol-build-sec" + (cls ? " " + cls : ""));
      sec.append(h("h3", null, title), node);
      itemCol.append(sec);
    };
    const sets = (arr, big) => { const wrap = h("div", "lol-bsets"); (arr || []).forEach((set) => wrap.append(blitzSet(set, big))); return wrap; };
    if ((row.starters || []).length) add("Starting items", sets(row.starters, false));
    if ((row.core || []).length) add("Core build", sets(row.core, true));
    if ((row.next || []).length) add("Next items", sets(row.next, false));
    if ((row.situational || []).length) {
      const wrap = h("div", "lol-bsit-grid");
      row.situational.forEach((it) => {
        const line = h("div", "lol-bsit");
        line.append(blitzIcon(it, "sit"));
        const copy = h("div", "lol-bsit-copy");
        copy.append(h("b", null, it.name || "Item"));
        const bits = [];
        if (num(it.pickRate, 0)) bits.push(blitzPct(it.pickRate) + " pick");
        if (num(it.winRate, 0)) bits.push(blitzPct(it.winRate) + " win");
        copy.append(h("span", null, bits.join(" · ") || (num(it.games, 0) ? blitzCount(it.games) + " games" : "")));
        line.append(copy);
        wrap.append(line);
      });
      add("Situational", wrap);
    }

    // Runes, spells and skill order. ARAM Mayhem has no rune page, so never
    // show runes for it even if Blitz returns a default page.
    const kit = h("div", "lol-bkit");
    const runes = h("div", "lol-brunes");
    const noRunes = String(mode || "").toLowerCase() === "mayhem";
    if (!noRunes && (row.keystone || (row.primary || []).length)) {
      const block = h("div", "lol-brune-block primary");
      const head = h("div", "lol-bline");
      head.append(h("span", "lol-blabel", row.primaryTree || "Primary"));
      const grp = h("span", "lol-brune-group");
      if (row.keystone) grp.append(blitzRune(row.keystone, "keystone"));
      (row.primary || []).forEach((r) => grp.append(blitzRune(r)));
      head.append(grp);
      block.append(head);
      const names = blitzNames([row.keystone].concat(row.primary || []));
      if (names) block.append(names);
      runes.append(block);
    }
    if (!noRunes && (row.secondary || []).length) {
      const block = h("div", "lol-brune-block");
      const head = h("div", "lol-bline");
      head.append(h("span", "lol-blabel", row.secondaryTree || "Secondary"));
      const grp = h("span", "lol-brune-group");
      row.secondary.forEach((r) => grp.append(blitzRune(r)));
      head.append(grp);
      block.append(head);
      const names = blitzNames(row.secondary);
      if (names) block.append(names);
      runes.append(block);
    }
    if (!noRunes && (row.shards || []).length) {
      const block = h("div", "lol-brune-block");
      const head = h("div", "lol-bline");
      head.append(h("span", "lol-blabel", "Shards"));
      const grp = h("span", "lol-brune-group");
      row.shards.forEach((r) => grp.append(blitzRune(r, "shard")));
      head.append(grp);
      block.append(head);
      const names = blitzNames(row.shards);
      if (names) block.append(names);
      runes.append(block);
    }
    if (!noRunes && runes.childNodes.length) {
      const sec = h("div", "lol-build-sec lol-bsec-runes");
      sec.append(h("h3", null, "Runes"), runes);
      kit.append(sec);
    }
    const casting = h("div", "lol-bcast");
    if ((row.spells || []).length) {
      const wrap = h("div", "lol-bspells");
      row.spells.forEach((x) => {
        const sp = h("span", "lol-bspell");
        sp.title = x.name || "Spell";
        sp.append(blitzIcon(x, "spell"), h("span", null, x.name || "Spell"));
        wrap.append(sp);
      });
      casting.append(wrap);
    }
    if ((row.skillOrder || []).length) {
      const line = h("div", "lol-bline lol-bskill-line");
      const order = h("span", "lol-bskills");
      const LETTER = { 1: "Q", 2: "W", 3: "E", 4: "R" };
      const CLS = { 1: "q", 2: "w", 3: "e", 4: "r" };
      let prev = 0;
      row.skillOrder.forEach((n, i) => {
        const lvl = i + 1;
        if (prev && Math.floor((lvl - 1) / 6) !== Math.floor((prev - 1) / 6)) order.append(h("u", null, "›"));
        prev = lvl;
        const k = h("i", CLS[n] || "", LETTER[n] || "?");
        k.title = "Level " + lvl + " · " + (LETTER[n] || "?");
        order.append(k);
      });
      line.append(h("span", "lol-blabel", "Skill order"), order);
      casting.append(line);
    }
    if (casting.childNodes.length) {
      const sec = h("div", "lol-build-sec lol-bcast-sec");
      sec.append(h("h3", null, "Spells & skill order"), casting);
      kit.append(sec);
    }
    if (kit.childNodes.length) box.append(kit);
    return box;
  }
  // ARAM and ARAM Mayhem often publish several recommended builds for one
  // champion (one per play style, e.g. AP / Bruiser / Tank). Each row becomes
  // a selectable variant, labelled by its Blitz tags or "Build N" when it has
  // none. Champions with a single build get no picker at all.
  function blitzVariantLabel(row, i) {
    const tags = ((row && row.tags) || []).map((t) => String(t || "").trim()).filter(Boolean);
    return tags.length ? tags.join(" · ") : "Build " + (i + 1);
  }
  function blitzVariantBar(rows) {
    const bar = h("div", "lol-bvariants");
    bar.id = "lol-build-variants";
    bar.setAttribute("role", "tablist");
    bar.setAttribute("aria-label", "Recommended build");
    const count = rows.length;
    if (blitzVariant < 0 || blitzVariant >= count) blitzVariant = 0;
    rows.forEach((row, i) => {
      const on = i === blitzVariant;
      const b = h("button", "lol-bvariant" + (on ? " on" : ""));
      b.type = "button";
      b.dataset.variant = String(i);
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.append(h("span", null, blitzVariantLabel(row, i)));
      if (num(row.games, 0)) b.append(h("i", null, blitzCount(row.games) + " games"));
      b.addEventListener("click", () => {
        if (blitzVariant === i) return;
        blitzVariant = i;
        blitzRenderBody();
      });
      bar.append(b);
    });
    return bar;
  }
  // Render the recommended build(s): every variant stays in the payload, the
  // picker shows one card at a time and switching swaps items, runes, spells
  // and skill order to the chosen build.
  function blitzBuildsCard(rows, mode) {
    const wrap = h("div", "lol-builds-wrap");
    const multi = rows.length > 1;
    if (blitzVariant < 0 || blitzVariant >= rows.length) blitzVariant = 0;
    if (multi) {
      const head = h("div", "lol-bvariants-head");
      head.append(h("b", null, "Recommended build"), h("span", "lol-note", rows.length + " options from Blitz · " + blitzModeLabel(mode)));
      wrap.append(head, blitzVariantBar(rows));
    }
    const box = h("div", "lol-builds-rows single");
    box.append(blitzRow(rows[blitzVariant] || rows[0], mode));
    wrap.append(box);
    return wrap;
  }
  function blitzTier(t) {
    t = num(t, 0);
    return t >= 1 && t <= 5 ? "Tier " + t : "Augment";
  }
  function blitzAugTierOf(a) {
    return Math.max(1, Math.min(5, num(a && a.tier, 1)));
  }
  // Fill the augment list for the current tier filter and search text.
  function blitzPaintAugs(list, mh) {
    if (!list) return;
    list.replaceChildren();
    const all = Array.isArray(mh && mh.augments) ? mh.augments : [];
    const q = blitzAugQuery.trim().toLowerCase();
    const tiers = [];
    all.forEach((a) => { const t = blitzAugTierOf(a); if (tiers.indexOf(t) < 0) tiers.push(t); });
    tiers.sort();
    let shown = 0;
    tiers.forEach((t) => {
      if (blitzAugTier && blitzAugTier !== t) return;
      const items = all.filter((a) => blitzAugTierOf(a) === t && (!q || ((a.name || "") + " " + blitzClean(a.desc)).toLowerCase().indexOf(q) >= 0));
      if (!items.length) return;
      shown += items.length;
      const group = h("section", "lol-aug-group");
      const gh = h("div", "lol-aug-group-head");
      gh.append(h("span", "lol-aug-tier-dot t" + t), h("b", null, blitzTier(t)), h("i", null, items.length + (items.length === 1 ? " augment" : " augments")));
      group.append(gh);
      const grid = h("div", "lol-aug-grid");
      items.forEach((a) => {
        const row = h("article", "lol-aug t" + t);
        row.append(blitzIcon(a, "aug"));
        const copy = h("div", "lol-aug-copy");
        const nm = h("b", null, a.name || "Augment");
        nm.append(h("i", "lol-aug-tier t" + t, blitzTier(a.tier)));
        copy.append(nm);
        const desc = blitzClean(a.desc);
        if (desc) copy.append(h("span", null, desc));
        row.append(copy);
        row.title = desc || a.name || "";
        grid.append(row);
      });
      group.append(grid);
      list.append(group);
    });
    if (!shown) {
      list.append(h("p", "lol-note lol-aug-none", all.length ? "No augments match that search" + (blitzAugTier ? " in " + blitzTier(blitzAugTier) : "") + "." : "Blitz has not listed augments for this champion yet."));
    }
  }
  function blitzMayhemCard(mh) {
    const c = h("section", "lol-card lol-mayhem");
    c.append(h("h2", null, "ARAM Mayhem"));
    const all = Array.isArray(mh.augments) ? mh.augments : [];
    const tierCounts = {};
    all.forEach((a) => { const t = blitzAugTierOf(a); tierCounts[t] = (tierCounts[t] || 0) + 1; });
    const tierKeys = Object.keys(tierCounts).map(Number).sort((a, b) => a - b);
    if (blitzAugTier && tierKeys.indexOf(blitzAugTier) < 0) blitzAugTier = 0;
    const pills = h("div", "lol-pills lol-mayhem-pills");
    if (num(mh.tier, 0)) pills.append(pill(blitzTier(mh.tier), "gold"));
    if (all.length) pills.append(pill(all.length + " augments", "blue"));
    if ((mh.weapons || []).length) pills.append(pill(mh.weapons.length + (mh.weapons.length === 1 ? " weapon" : " weapons"), ""));
    if ((mh.items || []).length) pills.append(pill(mh.items.length + " items", ""));
    c.append(pills);

    const showcase = h("div", "lol-bshowcase");
    if ((mh.weapons || []).length) {
      const sec = h("div", "lol-build-sec");
      sec.append(h("h3", null, "Weapons of Destiny"));
      const row = h("div", "lol-bshow-grid");
      mh.weapons.forEach((w) => {
        const chip = h("span", "lol-bshow");
        chip.append(blitzIcon(w, "lg"), h("b", null, w.name || "Weapon"), h("i", null, "Weapon of Destiny"));
        row.append(chip);
      });
      sec.append(row);
      showcase.append(sec);
    }
    if ((mh.items || []).length) {
      const sec = h("div", "lol-build-sec");
      sec.append(h("h3", null, "Best items for this champion"));
      const grid = h("div", "lol-bitem-grid");
      mh.items.forEach((w) => {
        const chip = h("span", "lol-bitem");
        chip.title = w.name || "Item";
        chip.append(blitzIcon(w, ""), h("span", null, w.name || "Item"));
        grid.append(chip);
      });
      sec.append(grid);
      showcase.append(sec);
    }
    if (showcase.childNodes.length) c.append(showcase);

    if (all.length) {
      const sec = h("div", "lol-build-sec lol-aug-sec");
      sec.append(h("h3", null, "Augments"));
      const toggle = h("button", "tiny lol-aug-toggle");
      toggle.type = "button";
      toggle.id = "lol-aug-toggle";
      toggle.setAttribute("aria-expanded", blitzAugOpen ? "true" : "false");
      toggle.addEventListener("click", () => { blitzAugOpen = !blitzAugOpen; blitzRenderBody(); });
      const augCard = (a, t) => {
        const row = h("article", "lol-aug t" + t);
        row.append(blitzIcon(a, "aug"));
        const copy = h("div", "lol-aug-copy");
        const nm = h("b", null, a.name || "Augment");
        nm.append(h("i", "lol-aug-tier t" + t, blitzTier(a.tier)));
        copy.append(nm);
        const desc = blitzClean(a.desc);
        if (desc) copy.append(h("span", null, desc));
        row.append(copy);
        row.title = desc || a.name || "";
        return row;
      };
      if (!blitzAugOpen) {
        // Collapsed by default: show a short recommended pick list, then let
        // the full Blitz list (tier filters + search) be opened on demand.
        sec.append(h("p", "lol-note lol-aug-rec-note", "Recommended augments for this champion — open the full list to filter by tier or search."));
        const picks = all.slice().sort((a, b) => blitzAugTierOf(a) - blitzAugTierOf(b) || String(a.name || "").localeCompare(String(b.name || ""))).slice(0, 6);
        const rec = h("div", "lol-aug-grid lol-aug-rec");
        picks.forEach((a) => rec.append(augCard(a, blitzAugTierOf(a))));
        toggle.textContent = "Show all " + all.length + " augments";
        sec.append(rec, toggle);
      } else {
        toggle.textContent = "Show recommended only";
        sec.append(toggle);
        const tools = h("div", "lol-aug-tools");
        const filters = h("div", "lol-aug-filters");
        filters.setAttribute("role", "group");
        filters.setAttribute("aria-label", "Filter augments by tier");
        const list = h("div", "lol-aug-list");
        list.id = "lol-aug-list";
        const buttons = [];
        const mkFilter = (tier, label, count) => {
          const b = h("button", "lol-aug-filter" + ((blitzAugTier || 0) === tier ? " on" : ""));
          b.type = "button";
          b.dataset.tier = String(tier);
          b.setAttribute("aria-pressed", (blitzAugTier || 0) === tier ? "true" : "false");
          b.append(h("span", null, label), h("i", null, String(count)));
          b.addEventListener("click", () => {
            blitzAugTier = tier;
            buttons.forEach((x) => {
              const on = num(x.dataset.tier, 0) === blitzAugTier;
              x.classList.toggle("on", on);
              x.setAttribute("aria-pressed", on ? "true" : "false");
            });
            blitzPaintAugs(list, mh);
          });
          buttons.push(b);
          return b;
        };
        filters.append(mkFilter(0, "All", all.length));
        tierKeys.forEach((t) => filters.append(mkFilter(t, blitzTier(t), tierCounts[t])));
        const search = document.createElement("input");
        search.id = "lol-aug-search";
        search.type = "search";
        search.placeholder = "Search augments";
        search.autocomplete = "off";
        search.spellcheck = false;
        search.setAttribute("aria-label", "Search Mayhem augments");
        search.value = blitzAugQuery;
        search.addEventListener("input", () => { blitzAugQuery = search.value; blitzPaintAugs(list, mh); });
        search.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && search.value) { ev.stopPropagation(); blitzAugQuery = ""; search.value = ""; blitzPaintAugs(list, mh); } });
        tools.append(filters, search);
        sec.append(tools, list);
        blitzPaintAugs(list, mh);
      }
      // Recommended augments come first in the Mayhem panel (and beside the
      // build on wide screens) so they never sit below the weapons/items
      // showcase at the bottom of a long scroll.
      if (showcase.childNodes.length) c.insertBefore(sec, showcase);
      else c.append(sec);
    }
    return c;
  }
  function blitzRenderBody() {
    const body = blitzRefs && blitzRefs.body;
    if (!body || !body.isConnected) return;
    body.replaceChildren();
    const key = blitzKey();
    if (!blitzChamp) {
      body.append(pending(champBook ? "Search for a champion above to see their builds." : "Loading the champion list…"));
      return;
    }
    if (blitzBusy && (!blitzData || blitzReq !== key)) {
      body.append(pending("Fetching " + blitzModeLabel(blitzMode) + " builds for " + (blitzRefs.pickedName || "this champion") + " from Blitz…"));
      return;
    }
    if (blitzErr) {
      const box = empty("Could not load builds", blitzErr);
      const retry = h("button", "tiny", "Try again");
      retry.type = "button";
      retry.addEventListener("click", () => blitzLoad(true));
      box.append(retry);
      body.append(box);
      return;
    }
    if (!blitzData) { body.append(pending("Choose a mode and a champion.")); return; }
    const d = blitzData;
    if (d.error) { body.append(empty("No builds to show", d.error)); }
    const info = h("p", "lol-note lol-build-meta");
    const lead = h("b", null, [d.champion && d.champion.name, blitzModeLabel(d.mode)].filter(Boolean).join(" · "));
    info.append(lead);
    const rest = [blitzPosLabel(d.position), d.rows && d.rows.length ? d.rows.length + (d.rows.length === 1 ? " build" : " builds") : ""].filter(Boolean).join(" · ");
    if (rest) info.append(h("span", null, rest));
    body.append(info);
    const rows = d.rows || [];
    const mayhemCard = d.mode === "mayhem" && d.mayhem && ((d.mayhem.augments || []).length || (d.mayhem.weapons || []).length || (d.mayhem.items || []).length) ? blitzMayhemCard(d.mayhem) : null;
    // Recommended builds come first in every mode (ARAM and ARAM Mayhem
    // included), with the Mayhem augment list right under them.
    if (rows.length) body.append(blitzBuildsCard(rows, d.mode));
    if (mayhemCard) body.append(mayhemCard);
    // ARAM Mayhem: build card and augment panel share one row on wide screens
    // so items and recommended augments are visible without scrolling.
    body.classList.toggle("lol-builds-split", !!(rows.length && mayhemCard));
    if (!rows.length && !d.error) {
      if (d.mode === "mayhem") {
        body.append(empty("No ARAM Mayhem item build yet", "Blitz has not published a recommended item build for this champion in ARAM Mayhem yet" + (mayhemCard ? " — the augments below are still current" : "") + ". Try the ARAM tab for the classic ARAM build."));
      } else {
        body.append(empty("No " + blitzModeLabel(d.mode) + " builds yet", "Blitz has not published builds for this champion in this mode. Try another mode or role."));
      }
    }
    if (d.blitzUrl) {
      const foot = h("div", "lol-builds-foot");
      const note = h("span", "lol-note", "Builds from Blitz · fetched by Lolvet's own server · cached for 30 minutes.");
      const go = h("button", "lol-builds-go", "Open on Blitz in browser");
      go.type = "button";
      go.addEventListener("click", () => { try { fetch("/api/open?url=" + encodeURIComponent(d.blitzUrl)).catch(() => {}); } catch (e) {} });
      foot.append(note, go);
      body.append(foot);
    }
  }
  async function blitzLoad(force) {
    if (!blitzChamp) return;
    const key = blitzKey();
    if (!force && blitzData && blitzReq === key && Date.now() - blitzAt < 10 * 60e3) { blitzRenderBody(); return; }
    if (blitzBusy && blitzReq === key) return;
    if (blitzReq !== key) { blitzAugTier = 0; blitzAugQuery = ""; blitzVariant = 0; }
    blitzBusy = true;
    blitzErr = "";
    blitzReq = key;
    const q = "champ=" + encodeURIComponent(blitzChamp) + "&mode=" + encodeURIComponent(blitzMode) + (blitzMode === "solo" && blitzPos ? "&pos=" + encodeURIComponent(blitzPos) : "");
    blitzRenderBody();
    try {
      const res = await fetch("/api/league/blitz?" + q, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (blitzReq !== key) { blitzBusy = false; return; }
      blitzData = data && typeof data === "object" ? data : null;
      blitzAt = Date.now();
    } catch (e) {
      if (blitzReq === key) { blitzData = null; blitzErr = "Blitz's build feed did not answer. Check your connection and try again."; }
    }
    blitzBusy = false;
    if (blitzReq === key) blitzRenderBody();
  }
  function blitzSyncControls() {
    if (!blitzRefs) return;
    const r = blitzRefs;
    if (r.pos) r.pos.hidden = blitzMode !== "solo";
    if (r.posField) r.posField.hidden = blitzMode !== "solo";
    if (r.pos && r.pos.value !== blitzPos) r.pos.value = blitzPos;
    if (r.mode && r.mode.value !== blitzMode) r.mode.value = blitzMode;
    const list = blitzChampList();
    const pick = list.find((c) => num(c.id, 0) === blitzChamp);
    r.pickedName = pick ? pick.name : "";
    if (r.picked) {
      r.picked.replaceChildren();
      if (pick) {
        const face = h("span", "lol-build-picked-face");
        face.append(blitzPic(pick.image, pick.name, "lol-build-face"));
        const copy = h("span", "lol-build-picked-copy");
        copy.append(h("b", null, pick.name));
        const meta = [champRoleText(pick.roles), pick.title].filter(Boolean).join(" · ");
        if (meta) copy.append(h("span", null, meta));
        r.picked.append(face, copy);
        r.picked.hidden = false;
      } else {
        r.picked.hidden = true;
      }
    }
    blitzSuggest();
  }
  function blitzSuggest() {
    if (!blitzRefs || !blitzRefs.suggest) return;
    const box = blitzRefs.suggest;
    const q = blitzQuery.trim().toLowerCase();
    if (!q) { box.hidden = true; box.replaceChildren(); return; }
    const list = blitzChampList().filter((c) => (String(c.name || "") + " " + String(c.title || "")).toLowerCase().indexOf(q) >= 0).slice(0, 8);
    box.replaceChildren();
    list.forEach((c) => {
      const b = h("button", "lol-build-hit");
      b.type = "button";
      b.append(blitzPic(c.image, c.name, "lol-build-face"));
      const copy = h("span", null);
      copy.append(h("b", null, c.name || "Champion"));
      const sub = [c.title, champRoleText(c.roles), c.played ? num(c.played.games, 0) + " saved" : ""].filter(Boolean).join(" · ");
      if (sub) copy.append(h("i", null, sub));
      b.append(copy);
      b.addEventListener("click", () => {
        blitzChamp = num(c.id, 0);
        blitzQuery = "";
        blitzData = null;
        blitzErr = "";
        if (blitzRefs.query) blitzRefs.query.value = "";
        blitzSyncControls();
        blitzLoad(false);
      });
      box.append(b);
    });
    box.hidden = !list.length;
  }
  function lolBlitzRefresh() {
    if (!champBook || Date.now() - champBookAt > 10 * 60e3) loadChampBook(true);
    blitzData = null;
    blitzLoad(true);
  }
  function lolPaintBuilds(root, s) {
    if (!champBook && !champBookBusy) loadChampBook(false);
    if (!blitzRefs || root.dataset.built !== "1") {
      root.textContent = "";
      root.dataset.built = "1";
      const again = h("button", "tiny", "Refresh");
      again.type = "button";
      again.title = "Fetch the builds again";
      again.addEventListener("click", lolBlitzRefresh);
      root.append(head("Builds", "Champion builds", "Real Blitz builds for ARAM Mayhem, ARAM, Ranked Solo/Duo and URF — items, runes, spells, skill order and Mayhem augments — shown inside Lolvet.", [again]));
      const c = card("Pick a champion and mode");
      const bar = h("div", "lol-build-bar");
      const searchWrap = h("div", "lol-build-search");
      const query = document.createElement("input");
      query.id = "lol-build-query";
      query.type = "search";
      query.placeholder = "Search champion (e.g. Rumble)";
      query.autocomplete = "off";
      query.spellcheck = false;
      query.setAttribute("aria-label", "Search champions for builds");
      query.addEventListener("input", () => { blitzQuery = query.value; blitzSuggest(); });
      query.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          const first = blitzRefs.suggest && blitzRefs.suggest.querySelector("button");
          if (first) first.click();
        } else if (ev.key === "Escape") { blitzQuery = ""; query.value = ""; blitzSuggest(); }
      });
      const suggest = h("div", "lol-build-suggest");
      suggest.id = "lol-build-suggest";
      suggest.hidden = true;
      searchWrap.append(query, suggest);
      const mode = document.createElement("select");
      mode.id = "lol-build-mode";
      mode.setAttribute("aria-label", "Game mode");
      BLITZ_MODES.forEach(([k, label]) => { const o = document.createElement("option"); o.value = k; o.textContent = label; mode.append(o); });
      mode.value = blitzMode;
      mode.addEventListener("change", () => { blitzMode = mode.value; blitzData = null; blitzErr = ""; blitzSyncControls(); blitzLoad(false); });
      const pos = document.createElement("select");
      pos.id = "lol-build-pos";
      pos.setAttribute("aria-label", "Role");
      BLITZ_POS.forEach(([k, label]) => { const o = document.createElement("option"); o.value = k; o.textContent = label; pos.append(o); });
      pos.value = blitzPos;
      pos.addEventListener("change", () => { blitzPos = pos.value; blitzData = null; blitzErr = ""; blitzLoad(false); });
      const searchField = h("div", "lol-build-field lol-build-field-search");
      searchField.append(h("span", "lol-build-cap", "Champion"), searchWrap);
      const modeField = h("label", "lol-build-field");
      modeField.append(h("span", "lol-build-cap", "Mode"), mode);
      const posField = h("label", "lol-build-field");
      posField.append(h("span", "lol-build-cap", "Role"), pos);
      posField.hidden = blitzMode !== "solo";
      bar.append(searchField, modeField, posField);
      const picked = h("div", "lol-build-picked");
      picked.id = "lol-build-picked";
      picked.hidden = true;
      c.classList.add("lol-builds-pick");
      c.append(bar, picked);
      root.append(c);
      const body = h("div", "lol-builds-body");
      body.id = "lol-builds-body";
      root.append(body);
      blitzRefs = { root, query, suggest, mode, pos, posField, picked, body, pickedName: "" };
    }
    // Default champion: your most-played saved champion, else the first in the book.
    if (!blitzChamp) {
      const pool = (s && s.stats && s.stats.champions) || [];
      let id = num(pool[0] && pool[0].championId, 0);
      if (!id && champBook && Array.isArray(champBook.champions)) {
        const picked = champBook.champions.find((c) => /^rumble$/i.test(String(c.name || "")));
        id = num((picked || champBook.champions[0] || {}).id, 0);
      }
      if (id) { blitzChamp = id; blitzData = null; }
    }
    blitzSyncControls();
    if (blitzChamp && blitzReq !== blitzKey() && !blitzBusy) blitzLoad(false);
    else blitzRenderBody();
  }

  // The extra League information Valvet's board has no column for during
  // champion select: pick ideas, the bench and your recommended items.
  function lolChampSelectExtras(s) {
    const cs = s.champSelect || {};
    const wrap = h("div", "lol-cs-extra");
    const picks = Array.isArray(s.suggest) ? s.suggest : [];
    if (picks.length) {
      const c = card("Pick helper");
      // Leaving: only ranked champion selects cost LP. Every other mode just
      // gets a short queue timer, so the helper says so right on the card.
      const ranked = lolRankedMode(s.queueId, (s.queue || "") + " " + (s.modeLabel || ""));
      const leave = h("p", "lol-cs-leave" + (ranked ? " ranked" : ""));
      if (ranked) {
        leave.append(h("span", "lol-pill", "Ranked"), " Leaving this champion select costs LP and a short lockout.");
      } else {
        leave.append(lolCanLeaveChip("Can leave"), " Dodging outside ranked costs no LP — only a short queue timer.");
      }
      c.append(leave);
      const list = h("div", "lol-picks");
      picks.slice(0, 5).forEach((p) => list.append(pickRow(p)));
      c.append(list);
      wrap.append(c);
    }
    return wrap.childNodes.length ? wrap : null;
  }
  // The bench strip sits above the players: in ARAM / ARAM Mayhem champion
  // select and, from the remembered champion-select bench, during the game.
  function lolBenchStrip(bench) {
    const list = Array.isArray(bench) ? bench.filter(Boolean) : [];
    if (!list.length) return null;
    const strip = h("div", "lol-live-bench");
    strip.append(h("span", "lol-live-bench-title", "Bench · " + list.length));
    const chips = h("div", "lol-bench");
    list.forEach((name) => {
      // A tiny champion portrait (with the name as tooltip) instead of a
      // plain text pill.
      const chip = h("span", "lol-bench-chip");
      chip.title = String(name);
      chip.setAttribute("aria-label", String(name));
      const img = document.createElement("img");
      img.className = "lol-bench-icon";
      img.alt = "";
      img.decoding = "async";
      img.src = lolChampIcon(0, name);
      chip.append(img);
      chips.append(chip);
    });
    strip.append(chips);
    return strip;
  }

  function lolPaintLivePane(s) {
    const pane = document.getElementById("pane-live");
    if (!pane) return;
    const wait = document.getElementById("wait");
    const waitSub = document.getElementById("wait-sub");
    const status = document.getElementById("status");
    const board = document.getElementById("board");
    const note = document.getElementById("note");
    const inMatch = lolInMatch(s);
    const rows = lolLiveRows(s);
    const bar = document.getElementById("live-only-bar");
    if (bar) bar.hidden = true;

    // Valvet's own renderer fills the lobby strip and every friend band.
    if (typeof drawPeople === "function") drawPeople(lolPeople(s));
    lolAfterPeople();

    // The stage hero strip is a Valorant party thing; Valvet's notice bars
    // carry Valorant-only messages, so they stay hidden in League mode.
    const stage = document.getElementById("stage");
    if (stage && !stage.hidden) { stage.hidden = true; stage.replaceChildren(); }
    ["same-lobby", "watch-live", "avoid-live", "penalty-live", "played-live", "demo-exit", "veto", "pick-advice", "post"].forEach((id) => {
      const n = document.getElementById(id);
      if (n) n.hidden = true;
    });
    if (pane.dataset.lolLive !== "1") {
      pane.dataset.lolLive = "1";
      try { paintMapArt(""); } catch (e) {}
    }

    // Waiting card, same element and wording slots as Valvet Live. The scene
    // always stays; when the League client is closed a small note says so
    // instead of a big setup card.
    const closed = !inMatch && !s.pending && !s.ok;
    if (wait) {
      wait.hidden = inMatch;
      wait.classList.remove("riot");
      const riotAsk = document.getElementById("riot-ask");
      const waitScene = wait.querySelector(".wait-scene");
      const firstRun = document.getElementById("first-run");
      if (firstRun) firstRun.hidden = true;
      if (riotAsk) riotAsk.hidden = true;
      if (waitScene) waitScene.hidden = false;
      let clientNote = document.getElementById("lol-client-note");
      if (!clientNote) {
        clientNote = h("div", "lol-client-note");
        clientNote.id = "lol-client-note";
        wait.append(clientNote);
      }
      const savedNote = s.stale && s.cachedAt ? " · showing saved data from " + stampAt(s.cachedAt) : "";
      const noteText = closed ? ((s.error && s.error !== "League client is not open" ? "League client is not open · " + s.error : "League client is not open") + savedNote) : "";
      if (clientNote.textContent !== noteText) clientNote.textContent = noteText;
      clientNote.hidden = !noteText;
    }
    if (waitSub) {
      let next = "";
      if (!inMatch) {
        if (s.pending) next = "Looking for the League client on this PC…";
        else if (!s.ok) next = "";
        else {
          const lb = s.lobby || {};
          const queue = s.queue || lb.queue || (s.live && s.live.queue) || "";
          const map = s.map || lb.map || "";
          const words = [queue, s.phaseLabel && s.phaseLabel !== "None" ? s.phaseLabel : "", map].filter(Boolean).join(" · ");
          next = words ? words + " — champion select, your team and the live score show up here by themselves." : "Queue any mode in League. Your lobby, champion select and the live score show up here by themselves.";
        }
      }
      if (waitSub.hidden !== !next) waitSub.hidden = !next;
      if (waitSub.textContent !== next) waitSub.textContent = next;
    }

    if (inMatch) {
      pane.classList.add("match");
      pane.classList.remove("party-live");
      if (status) status.hidden = false;
      if (note) note.hidden = true;
      const cs = s.champSelect;
      const picking = !!cs && !rows.live;
      const mode = rows.mode || "League";
      const map = rows.map || "Summoner's Rift";
      let phase = "";
      if (picking) phase = ["Champion select", num(cs.timer, 0) > 0 ? num(cs.timer, 0) + "s left" : "", cs.myPick ? (cs.locked ? "Locked in: " : "Your pick: ") + cs.myPick : ""].filter(Boolean).join(" · ");
      else phase = ["In game", rows.duration ? clock(rows.duration) : ""].filter(Boolean).join(" · ");
      const aram = !!(rows.aram || /aram|mayhem/i.test(String(mode)) || num(s.queueId, 0) === 2500);
      const bench = rows.bench && rows.bench.length ? rows.bench : [];
      const rankedNow = lolRankedMode(s.queueId, mode);
      const modeEl = document.getElementById("mode");
      const mapEl = document.getElementById("map");
      const phaseEl = document.getElementById("phase");
      if (modeEl) modeEl.textContent = mode;
      if (mapEl) mapEl.textContent = map;
      if (phaseEl) {
        phaseEl.textContent = phase;
        if (!rankedNow) {
          phaseEl.append(" ", lolCanLeaveChip(picking ? "Can leave · no LP" : "Can leave · no LP loss"));
          phaseEl.title = picking ? "Leaving a non-ranked champion select costs no LP, only a short queue timer." : "Leaving a non-ranked game costs no LP; matchmaking may hold you back briefly.";
        } else {
          phaseEl.removeAttribute("title");
        }
      }
      const lineups = document.getElementById("lineups");
      if (lineups) lineups.hidden = true;
      const markBtn = document.getElementById("mark-round");
      if (markBtn) markBtn.hidden = true;
      const livePlayers = rows.players;
      const u = livePlayers.find((p) => p.you) || null;
      const buildReady = picking && num(cs.myPickId, 0) > 0 && !!EXTRA.builds[buildKey(num(cs.myPickId, 0), "all")];
      const liveKey = JSON.stringify([picking ? "cs" : "live", mode, map, rows.score1, rows.score2, buildReady, aram, bench, livePlayers.map((p) => [p.puuid, p.name, p.team, p.you, p.agent, p.agentIcon, p.rank, p.party])]);
      if (board && (liveKey !== lolLive.boardKey || !board.querySelector(".team, .empty"))) {
        lolLive.boardKey = liveKey;
        const scoreEl = document.getElementById("score");
        if (scoreEl) {
          scoreEl.replaceChildren(tally(picking ? null : rows.score1, picking ? null : rows.score2, "Blue", "Red", u ? u.team : ""));
          const stamp = picking ? "cs" : [rows.score1, rows.score2].join("-");
          if (scoreEl.dataset.n && scoreEl.dataset.n !== stamp) {
            scoreEl.classList.remove("tick");
            void scoreEl.offsetWidth;
            scoreEl.classList.add("tick");
          }
          scoreEl.dataset.n = stamp;
        }
        // ARAM / ARAM Mayhem bench sits above the players in both champion
        // select and the live game (when the bench is known).
        const benchStrip = aram ? lolBenchStrip(bench) : null;
        if (!livePlayers.length) board.replaceChildren(h("div", "empty", "Match found. Loading the lobby."));
        else board.replaceChildren(...(benchStrip ? [benchStrip] : []), roster(livePlayers, mode));
        // Valvet's expected-win banner, back on the board for a live game:
        // an estimate from the current kill score (nothing is invented).
        if (!picking && livePlayers.length) {
          const chance = lolExpectedWin(rows.score1, rows.score2);
          const grid = board.querySelector(".grid");
          if (grid && chance != null) {
            const banner = h("div", "expect");
            banner.title = "Win chance estimated from the current kill score";
            banner.append(h("b", null, chance + "%"), h("span", null, "expected"));
            grid.prepend(banner);
          }
        }
        board.classList.toggle("select-stage", picking);
        board.classList.toggle("lol-has-bench", !!benchStrip);
        if (picking) {
          const extra = lolChampSelectExtras(s);
          if (extra) board.append(extra);
        }
      }
    } else {
      pane.classList.remove("match", "party-live");
      if (status) status.hidden = true;
      if (note) note.hidden = true;
      if (board && lolLive.boardKey) {
        lolLive.boardKey = "";
        board.replaceChildren();
        board.classList.remove("select-stage", "lol-has-bench");
      }
    }
    if (tab === "live") {
      try { lolPaintToday(s); } catch (e) {
        if (!lolLive.todayWarned) { lolLive.todayWarned = true; console.warn("Lolvet today bar:", e); }
      }
    }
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
    root.append(head("Lolvet History", "Match history", s.history.length ? "Read from the League client's match history on this PC · newest first" : "Nothing read yet", pills));
    if (!s.history.length) {
      root.append(empty("No League games yet", "Open the League client and your recent games — Mayhem, ARAM, Rift, Arena and the rest — load here from its match history within a few seconds. You do not need to have played them with Lolvet running. Up to 200 games are kept on this PC."));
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

  function buildPanel(champId, family) {
    const fam = family || "all";
    const famLabel = (CHAMP_FAMILIES.find((f) => f[0] === fam) || ["", "this mode"])[1];
    const b = EXTRA.builds[buildKey(champId, fam)];
    const box = h("div", "lol-build");
    if (!b) { box.append(h("p", "lol-empty-line", "Reading your saved games for this champion…")); return box; }
    if (!num(b.games, 0) && fam !== "all") {
      box.append(h("p", "lol-empty-line", "No saved " + famLabel + " games on " + (b.champion || "this champion") + " yet. Pick another mode above to see builds from your other games."));
      if (b.note) box.append(h("p", "lol-note lol-build-note", b.note));
      return box;
    }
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
      if (fam !== "all") meta.push("Only " + famLabel + " games");
      meta.push("Built on this PC from the items your finished games bought most — no website needed");
      box.append(h("p", "lol-note lol-build-note", meta.join(" · ")));
      if (b.note) box.append(h("p", "lol-note lol-build-note", b.note));
    }
    return box;
  }

  // Every game mode a build can be shown for. The backend splits the
  // recommended items by the same families.
  const CHAMP_FAMILIES = [["all", "All modes"], ["rift", "Summoner's Rift"], ["aram", "ARAM"], ["arena", "Arena"], ["brawl", "Brawl"], ["blitz", "Nexus Blitz"], ["swarm", "Swarm"], ["tft", "Teamfight Tactics"]];
  function champRoleText(roles) {
    if (!Array.isArray(roles) || !roles.length) return "";
    return roles.map((r) => String(r || "").trim()).filter(Boolean).join(" · ");
  }
  async function fetchChampSkins(id) {
    id = num(id, 0);
    if (!id || champSkinsBusy.has(id)) return;
    const cur = champSkins.get(id);
    if (cur && !cur.loading && (cur.skins || []).length) return;
    champSkinsBusy.add(id);
    champSkins.set(id, { loading: true, skins: [] });
    try {
      const res = await fetch("/api/loadout?weapon=champ-" + encodeURIComponent(id), { cache: "no-store" });
      const data = await res.json();
      champSkins.set(id, { loading: false, skins: Array.isArray(data.skins) ? data.skins : [], error: data.error || "", stale: !!data.stale });
    } catch (e) {
      champSkins.set(id, { loading: false, skins: [], error: "Couldn't load this champion's skins." });
    }
    champSkinsBusy.delete(id);
    if (isLol() && tab === "champions") paint(true);
  }

  // Valvet's Agents page, for League: a grid of every champion (portrait,
  // name, roles) fetched from Riot's Data Dragon by the Go server, and a
  // panel for the chosen champion with recommended items for each game mode.
  function paintChampions(root, s) {
    if (!champBook && !champBookBusy) loadChampBook(false);
    const book = champBook;
    const pool = s.stats.champions || [];
    const poolById = new Map();
    pool.forEach((c) => poolById.set(num(c.championId, 0), c));
    const mastery = new Map();
    (s.masteries || []).forEach((m) => mastery.set(num(m.championId, 0), m));
    const roster = book && Array.isArray(book.champions) ? book.champions : [];
    const champs = roster.map((c) => {
      const id = num(c.id, 0);
      const p = poolById.get(id) || null;
      const m = mastery.get(id) || null;
      return Object.assign({}, c, {
        roles: (Array.isArray(c.roles) && c.roles.length) ? c.roles : ((p && p.roles) || []),
        played: p,
        masteryLevel: Math.max(num(c.mastery, 0), m ? num(m.level, 0) : 0),
        masteryPoints: m ? num(m.points, 0) : 0,
        grade: m ? m.grade : "",
      });
    });
    const playedCount = champs.filter((c) => c.played).length;
    const pills = [];
    if (champs.length) pills.push(pill(champs.length + (champs.length === 1 ? " champion" : " champions"), "blue"));
    if (book && book.version) pills.push(pill("Data Dragon " + book.version, "gold"));
    if (playedCount) pills.push(pill(playedCount + " played", "live"));
    root.append(head("Roster", "Champions", "Every champion in the game, their roles, your mastery, and recommended items for each game mode", pills));

    if (!book) {
      if (champBookErr) {
        const box = empty("Could not load the champion list", champBookErr + " Check your internet connection and try again.");
        box.append(refreshBtn("champions"));
        root.append(box);
      } else root.append(pending("Fetching every champion from Riot's Data Dragon…"));
      return;
    }

    const bar = h("div", "lol-champ-search");
    const input = document.createElement("input");
    input.id = "lol-champ-query"; input.type = "text"; input.placeholder = "Search champions or roles"; input.spellcheck = false;
    input.autocomplete = "off"; input.value = champQuery; input.setAttribute("aria-label", "Search champions");
    input.addEventListener("input", () => { champQuery = input.value; champFocus = true; paint(true); });
    if (champFocus) { champFocus = false; try { input.focus(); input.setSelectionRange(input.value.length, input.value.length); } catch (e) {} }
    const poolBtn = h("button", "tiny" + (champPoolOnly ? " solid" : ""), "Played · " + playedCount);
    poolBtn.type = "button"; poolBtn.id = "lol-champ-pool";
    poolBtn.setAttribute("aria-pressed", champPoolOnly ? "true" : "false");
    poolBtn.title = "Only champions from your saved games";
    poolBtn.addEventListener("click", () => { champPoolOnly = !champPoolOnly; paint(true); });
    const again = refreshBtn("champions");
    again.addEventListener("click", () => loadChampBook(true));
    bar.append(input, poolBtn, again);
    root.append(bar);

    const needle = champQuery.trim().toLowerCase();
    let list = champs.filter((c) => (!champPoolOnly || c.played) && (!needle || (String(c.name || "") + " " + String(c.title || "") + " " + champRoleText(c.roles)).toLowerCase().indexOf(needle) >= 0));
    if (!list.length) {
      root.append(empty(champs.length ? "No champions match that" : "No champions in the list yet", champs.length ? "Try another name or clear the search." : (book.error || "Riot's champion list did not answer just now.")));
    } else {
      const grid = h("div", "agents lol-champ-agents");
      list.forEach((c) => {
        const on = champPick === c.id;
        const card = h("button", "agent-pick lol-champ-pick" + (on ? " on" : ""));
        card.type = "button"; card.dataset.champ = String(c.id);
        card.setAttribute("aria-pressed", on ? "true" : "false");
        card.title = (c.name || "Champion") + (c.title ? " — " + c.title : "");
        if (c.image) {
          const img = document.createElement("img");
          img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.src = c.image;
          img.addEventListener("error", () => { img.replaceWith(slotFor(c.name)); });
          card.append(img);
        } else card.append(slotFor(c.name));
        card.append(h("b", null, c.name || "Champion"));
        const subBits = [];
        if (champRoleText(c.roles)) subBits.push(champRoleText(c.roles));
        if (c.played) subBits.push(num(c.played.winRate, 0) + "% · " + num(c.played.games, 0) + (num(c.played.games, 0) === 1 ? " game" : " games"));
        card.append(h("div", "sub", subBits.join(" · ") || "Champion"));
        if (c.masteryLevel) { const fl = h("span", "lol-mastery", String(c.masteryLevel)); fl.title = "Mastery " + c.masteryLevel; card.append(fl); }
        card.addEventListener("click", () => {
          champPick = on ? 0 : c.id;
          paint(true);
          if (champPick) {
            fetchBuild(champPick, champFamily);
            fetchChampSkins(champPick);
            const pan = document.querySelector("#lol-champions .lol-champ-panel");
            if (pan && pan.scrollIntoView) { try { pan.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {} }
          }
        });
        grid.append(card);
      });
      root.append(grid);
    }

    const sel = champs.find((c) => c.id === champPick);
    if (sel) {
      const panel = h("section", "lol-card lol-champ-panel");
      panel.dataset.champ = String(sel.id);
      const hero = h("div", "lol-champ-hero");
      if (sel.image) {
        const art = document.createElement("img");
        art.className = "lol-art"; art.alt = ""; art.src = sel.image;
        art.addEventListener("error", () => { art.replaceWith(slotFor(sel.name)); });
        hero.append(art);
      } else hero.append(slotFor(sel.name));
      const info = h("div");
      info.append(h("h3", null, (sel.name || "Champion") + (sel.title ? " — " + sel.title : "")));
      const meta = [];
      if (champRoleText(sel.roles)) meta.push(champRoleText(sel.roles));
      if (sel.masteryLevel) meta.push("Mastery " + sel.masteryLevel);
      if (sel.masteryPoints) meta.push(big(sel.masteryPoints) + " mastery points");
      if (sel.grade) meta.push("Best grade " + sel.grade);
      if (sel.owned) meta.push("Owned");
      else if (sel.freeToPlay) meta.push("Free rotation");
      if (num(sel.difficulty, 0)) meta.push("Difficulty " + num(sel.difficulty, 0) + " / 10");
      if (meta.length) info.append(h("p", "lol-champ-meta", meta.join(" · ")));
      if (sel.blurb) info.append(h("p", null, sel.blurb));
      if (sel.played) {
        const pl = sel.played;
        info.append(h("p", "lol-champ-played", "Your saved games: " + num(pl.games, 0) + (num(pl.games, 0) === 1 ? " game" : " games") + " · " + num(pl.winRate, 0) + "% won · " + num(pl.kda, 0).toFixed(2) + " KDA"));
      } else info.append(h("p", "lol-champ-played", "You have not played this champion in your saved games yet."));
      hero.append(info);
      panel.append(hero);

      const fams = h("div", "lol-filters lol-champ-fams");
      fams.setAttribute("role", "group"); fams.setAttribute("aria-label", "Game mode for recommended items");
      CHAMP_FAMILIES.forEach(([key, label]) => {
        const chip = h("button", key === champFamily ? "on" : "", label);
        chip.type = "button"; chip.dataset.family = key;
        chip.setAttribute("aria-pressed", key === champFamily ? "true" : "false");
        chip.addEventListener("click", () => { champFamily = key; paint(true); fetchBuild(sel.id, key); });
        fams.append(chip);
      });
      panel.append(fams);
      panel.append(buildPanel(sel.id, champFamily));
      if (!EXTRA.builds[buildKey(sel.id, champFamily)]) fetchBuild(sel.id, champFamily);
      // Every skin for the champion, straight from the client, with owned
      // skins marked. Clicking a champion above opens this panel.
      const skCard = h("section", "lol-card lol-champ-skins");
      skCard.append(h("h2", null, "Skins · " + (sel.name || "Champion")));
      const skState = champSkins.get(sel.id);
      if (!skState) {
        skCard.append(pending("Loading every skin for " + (sel.name || "this champion") + "…"));
        fetchChampSkins(sel.id);
      } else if (skState.loading) {
        skCard.append(pending("Loading skins…"));
      } else if (!(skState.skins || []).length) {
        const box = empty("No skins to show", skState.error || "Open the League client and sign in, then reopen this champion.");
        const retry = h("button", "tiny", "Try again");
        retry.type = "button";
        retry.addEventListener("click", () => { champSkins.delete(sel.id); paint(true); });
        box.append(retry);
        skCard.append(box);
      } else {
        if (skState.stale) skCard.append(h("p", "lol-note lol-banner", "League client is closed · showing the last saved collection."));
        const strip = h("div", "lol-skins lol-champ-skin-grid");
        skState.skins.forEach((sk) => {
          const cell = h("article", "lol-skin" + (sk.owned ? " owned" : ""));
          if (sk.icon) {
            const img = document.createElement("img");
            img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.src = sk.icon;
            img.addEventListener("error", () => img.replaceWith(slotFor(sk.name)));
            cell.append(img);
          } else cell.append(slotFor(sk.name));
          const copy = h("div", "lol-skin-copy");
          copy.append(h("b", null, sk.name || "Skin"));
          copy.append(h("span", null, [sk.rarity, sk.owned ? "Owned" : (sk.base ? "Default" : "Not owned")].filter(Boolean).join(" · ")));
          cell.append(copy);
          strip.append(cell);
        });
        skCard.append(strip);
      }
      panel.append(skCard);
      root.append(panel);
    }

    const top = (s.masteries || []).slice(0, 8);
    if (top.length) {
      const mc = card("Top masteries");
      top.forEach((m) => {
        const row = h("div", "lol-champ mastery-row");
        const slot = slotFor(m.champion);
        if (num(m.level, 0)) slot.append(h("i", "lol-mastery", String(m.level)));
        row.append(slot);
        const nm = h("div", "nm");
        nm.append(h("b", null, m.champion || "Unknown"), h("span", null, ["Mastery " + num(m.level, 0), m.grade ? "Best grade " + m.grade : "", big(m.points) + " pts", m.lastAt ? "Last played " + when(m.lastAt) : ""].filter(Boolean).join(" · ")));
        row.append(nm);
        const btn = h("button", "tiny", "Open");
        btn.type = "button";
        btn.addEventListener("click", () => { champPick = num(m.championId, 0) || 0; if (champPick) { fetchBuild(champPick, champFamily); fetchChampSkins(champPick); } paint(true); const pan = document.querySelector("#lol-champions .lol-champ-panel"); if (pan && pan.scrollIntoView) { try { pan.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {} } });
        row.append(btn);
        mc.append(row);
      });
      root.append(mc);
    }
    if (book.source === "saved") root.append(h("p", "lol-note lol-banner", "The full champion list needs an internet connection once — right now only the champions from your saved games are shown."));
    else if (book.error) root.append(h("p", "lol-note lol-banner", book.error));
    root.append(h("p", "lol-note lol-footnote", "Champions, roles and portraits come from Riot's official Data Dragon service, fetched by Lolvet's own server — the app window never contacts a third-party site. Recommended items are the items your finished games bought most on that champion, split by game mode, and nothing is invented when you have no saved games in a mode."));
  }

  function lolPaintCoach(root, s) {
    const st = s.stats;
    const pills = [];
    if (st.streak && num(st.streakN, 0) > 0) pills.push(pill((st.streak === "W" ? "Win streak · " : "Loss streak · ") + st.streakN, st.streak === "W" ? "live" : "off"));
    root.append(head("Lolvet Coach", "What your games say", num(st.games, 0) ? "Built from your last " + num(st.games, 0) + " saved League games" : "Play a few games and notes show up here", pills));
    if (!num(st.games, 0)) {
      root.append(empty("Nothing to coach yet", "Open the League client and play a game. Lolvet saves each result and turns them into notes: best picks, rough patches and which modes treat you best."));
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
    right.append(card("How this works", h("p", "lol-note", "Every idea here comes from the games Lolvet saved on this PC. Mayhem, ARAM, Arena and Rift are counted together, and the mode card shows where you do best. Nothing leaves this computer.")));
    grid.append(right);
    root.append(grid);
  }

  function lolPaintProfile(root, s) {
    const st = s.stats, you = s.you || {}, rk = s.ranked || {};
    const name = you.name ? you.name + (you.tag ? "#" + you.tag : "") : "Your League profile";
    const sub = you.level ? "Summoner level " + you.level + (s.ok ? " · read from the League client" : " · saved on this PC") : (s.ok ? "Read from the League client on this PC" : "Open the League client to load your summoner");
    const pills = s.ok ? [pill("Connected", "live")] : [pill("Client closed", "off")];
    const top = (rk.entries || [])[0];
    if (top) pills.unshift(pill((rk.topTier ? String(rk.topTier).charAt(0) + String(rk.topTier).slice(1).toLowerCase() : "") + (rk.topDivision ? " " + rk.topDivision : "") + " · " + num(rk.topLp, 0) + " LP", "gold"));
    // League profile header: the original identity block (eyebrow, name,
    // level and pills, summoner icon beside it) with the saved background
    // splash shown whole as its own picture on the right, never cropped.
    const hero = h("section", "lol-profile-hero");
    const inner = h("div", "lol-profile-id");
    const iconBox = h("div", "lol-profile-icon");
    if (you.icon) {
      const img = document.createElement("img");
      img.alt = "";
      img.src = "/api/league/asset?p=" + encodeURIComponent("/lol-game-data/assets/v1/profile-icons/" + num(you.icon, 0) + ".jpg");
      img.addEventListener("error", () => { if (img.parentNode === iconBox) img.replaceWith(h("span", null, initial(you.name || "?"))); });
      iconBox.append(img);
    } else {
      iconBox.append(h("span", null, initial(you.name || "?")));
    }
    inner.append(iconBox);
    const copy = h("div", "lol-profile-copy");
    copy.append(h("p", "lol-profile-eyebrow", "Lolvet Profile"), h("h1", null, name), h("p", "lol-profile-sub", sub));
    const pillRow = h("div", "lol-pills lol-profile-pills");
    pills.forEach((p) => pillRow.append(p));
    copy.append(pillRow);
    inner.append(copy);
    hero.append(inner);
    if (you.background) {
      const art = h("div", "lol-profile-art");
      const img = document.createElement("img");
      img.alt = "";
      img.src = String(you.background).replace(/"/g, "");
      img.addEventListener("error", () => { art.remove(); hero.classList.add("no-art"); });
      art.append(img);
      hero.append(art);
    } else {
      hero.classList.add("no-art");
    }
    root.append(hero);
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
    } else lc.append(h("p", "lol-empty-line", "When Lolvet sees your LP or rank move while the client is open, each change is logged here and saved on this PC."));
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
    right.append(card("Saved on this PC", h("p", "lol-note", "Lolvet reads only the League client running on this computer and the files it saves here: up to 200 recent games, the League Point log and the Watch list. Your Valvet data stays separate, and nothing is uploaded.")));
    grid.append(right);
    root.append(grid);
  }

  function paintYou(s) {
    const nameEl = document.getElementById("you-name");
    const lvlEl = document.getElementById("you-level");
    const streakEl = document.getElementById("you-streak");
    const you = (s && s.you) || {};
    const nm = you.name ? you.name + (you.tag ? "#" + you.tag : "") : "League player";
    const lv = you.level ? "Level " + you.level
      : (s && s.ok ? ((s.phaseLabel && s.phaseLabel !== "None") ? s.phaseLabel : "Online")
        : (s && s.stale ? "Last saved" : (s && s.riotClient ? "Riot Client" : "Client closed")));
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
    // Timestamps tick on every poll; leave them out of the signature so a poll
    // with the same content never repaints the page (no bounce, no lost scroll
    // or folded cards).
    const nextSig = [JSON.stringify(lolStable(simState || state)), fetchError, tab, filter, openId, simKey, s.stale ? 1 : 0, s.ok ? 1 : 0].join("|");
    if (!force && nextSig === sig) return;
    sig = nextSig;
    try { if (typeof polishBellPaint === "function") polishBellPaint(); } catch (e) {}
    if (!DESK_TABS[tab]) lolLeaveHistory();
    if (tab === "live") {
      // Valvet's own Live page, painted from the League snapshot.
      lolPaintLivePane(s);
    } else if (tab === "history") {
      // Valvet's own History page, fed League games in its match shape.
      lolPaintHistoryPane(s);
    } else if (DESK_TABS[tab]) {
      // Valvet's own Records, Highlights, Coach, Rivals and Queues.
      lolPaintDeskPane(s);
    } else if (VALVET_TABS[tab]) {
      // Valvet's own News, Patches, Esports, Champions, Profile, Collection and Watch.
      lolPaintValvetPane(s);
    } else if (tab === "friends" || tab === "seen") {
      // Valvet's own Friends and Seen pages, painted from the League snapshot.
      if (typeof drawPeople === "function") drawPeople(lolPeople(s));
      lolAfterPeople();
      if (tab === "seen" && typeof paintSeen === "function") paintSeen();
    } else {
      const root = document.getElementById("lol-" + tab);
      if (root) {
        if (tab === "builds" && root.dataset.built === "1") {
          // The builds pane keeps its controls mounted so typing and the
          // mode picker never lose focus; only the results body updates.
          lolPaintBuilds(root, s);
        } else {
          root.textContent = "";
          (BUILDERS[tab] || lolPaintLivePane)(root, s);
        }
      }
    }
    paintYou(s);
  }

  // ---------- navigation ----------
  function hideValvetPanes() {
    document.querySelectorAll("#main > section").forEach((pane) => { pane.hidden = true; });
  }

  // Tabs that reuse Valvet's own pane and renderer word for word, with League
  // data painted into them. Everything else lives in its #pane-lol-* section.
  const SHARED_PANES = { live: "pane-live", friends: "pane-friends", seen: "pane-seen", history: "pane-history", session: "pane-session",
    records: "pane-records", highlights: "pane-highlights", coach: "pane-coach", rivals: "pane-rivals", queues: "pane-queues",
    news: "pane-news", patches: "pane-patches", esports: "pane-esports", champions: "pane-lol-champions", profile: "pane-profile", collection: "pane-loadout", watch: "pane-alerts", find: "pane-find" };
  // Valvet's saved-game desk pages, all painted by its own code from the
  // match list; League mode feeds them League matches in the same shape.
  const DESK_TABS = { history: 1, session: 1, records: 1, highlights: 1, coach: 1, rivals: 1, queues: 1 };
  // League wording for the hero line on Valvet's saved-game desk pages.
  const DESK_COPY = {
    session: "Your League sessions from the games saved on this PC: time played, a day-by-day calendar, the games in each session, a weekly digest and a recap to copy.",
    records: "Your League record, KDA, average damage and CS per minute for every champion, built from your saved games.",
    highlights: "Your best League games, multikills, streaks and KDA from the matches saved on this PC.",
    coach: "Weekly goals, a KDA and damage trend, a one-line journal, and what to work on next from your saved League games.",
    rivals: "Players you keep meeting in your saved League games, and how you do against them.",
    queues: "Friends you queued with, and how long you played together in League.",
  };
  function lolDeskHero(name) {
    const pane = document.getElementById("pane-" + name);
    const text = DESK_COPY[name];
    const sub = pane && text ? pane.querySelector(".page-hero .sub") : null;
    if (sub && sub.dataset.lol !== "1") {
      lolCopySaved.push([sub, sub.textContent]);
      sub.textContent = text;
      sub.dataset.lol = "1";
    }
    // LOLVET's tab is "Sessions" (plural), and its page title follows it.
    const h1 = name === "session" && pane ? pane.querySelector(".page-hero h1") : null;
    if (h1 && h1.dataset.lol !== "1") {
      if (!h1.dataset.orig) h1.dataset.orig = h1.textContent;
      h1.textContent = "Sessions";
      h1.dataset.lol = "1";
    }
    // The queue-pop clock is a Valvet stat; League sessions are built from saved games.
    const clock = name === "session" && pane ? pane.querySelector("#queue-clock") : null;
    if (clock && clock.dataset.lol !== "1") {
      if (clock.dataset.orig == null) clock.dataset.orig = clock.textContent || "";
      clock.textContent = "Queue pops are tracked in Valvet only; your League time comes from the saved games below.";
      clock.dataset.lol = "1";
    }
  }
  // League tab -> Valvet's own tab whose page is reused word for word (News,
  // Patches, Esports, Agents as Champions, Profile, Collection as Loadout,
  // Watch as Alerts). The hero wording changes to League, the layout does not.
  const VALVET_TABS = { news: "news", patches: "patches", esports: "esports", profile: "profile", collection: "loadout", watch: "alerts", find: "find" };
  const VALVET_COPY = {
    news: ["News", "News", "League news and announcements from Riot's League of Legends site."],
    patches: ["Game", "Patches", "League patch notes. My champions shows only the notes that mention the champions you play."],
    esports: ["Esports", "Esports", "League esports news and events from Riot."],
    agents: ["Roster", "Champions", "Champions and their abilities."],
    profile: ["You", "Profile", "Your League card, this season's ranked climb, and the acts you have played."],
    loadout: ["Collection", "Collection", "Champions and skins owned on this League account."],
    alerts: ["Trail", "Watch", "Players you follow, and what changed while you were away."],
    find: ["Together", "Find", "League party cards from the public Valvet Find board — for League."],
  };
  let lolCopySaved = [];
  function lolPaneCopy(pane, key) {
    const words = VALVET_COPY[key];
    const hero = pane && pane.querySelector ? pane.querySelector(".page-hero") : null;
    if (!words || !hero || hero.dataset.lol === "1") return;
    const eye = hero.querySelector(".eyebrow"), h1 = hero.querySelector("h1"), sub = hero.querySelector(".sub");
    [[eye, words[0]], [h1, words[1]], [sub, words[2]]].forEach(([node, text]) => {
      if (!node) return;
      lolCopySaved.push([node, node.textContent]);
      node.textContent = text;
    });
    hero.dataset.lol = "1";
  }
  function lolRestoreCopy() {
    lolCopySaved.forEach(([node, text]) => { if (node && node.isConnected) node.textContent = text; });
    lolCopySaved = [];
    document.querySelectorAll("#pane-news .page-hero, #pane-patches .page-hero, #pane-esports .page-hero, #pane-agents .page-hero, #pane-profile .page-hero, #pane-loadout .page-hero, #pane-alerts .page-hero, #pane-find .page-hero").forEach((hero) => { delete hero.dataset.lol; });
    document.querySelectorAll("#pane-session .page-hero h1").forEach((h1) => { if (h1.dataset.orig) { h1.textContent = h1.dataset.orig; delete h1.dataset.orig; } delete h1.dataset.lol; });
    document.querySelectorAll("#pane-session #queue-clock").forEach((n) => { if (n.dataset.orig != null) { n.textContent = n.dataset.orig; delete n.dataset.orig; } delete n.dataset.lol; });
    document.querySelectorAll("#pane-session .page-hero .sub, #pane-records .page-hero .sub, #pane-highlights .page-hero .sub, #pane-coach .page-hero .sub, #pane-rivals .page-hero .sub, #pane-queues .page-hero .sub").forEach((sub) => { delete sub.dataset.lol; });
    const walletBlock = document.getElementById("wallet-block");
    if (walletBlock) walletBlock.querySelectorAll("h2, p.sub").forEach((node) => { if (node.dataset.valText) { node.textContent = node.dataset.valText; delete node.dataset.valText; } });
    const wishList = document.getElementById("wishlist-card");
    if (wishList) wishList.hidden = false;
    try { if (typeof paintWallet === "function") paintWallet(); } catch (e) {}
  }
  // Valvet's own pages painted with League data. The page's loader runs through
  // baseSetTab; the window.fetch wrapper points its /api/* requests at the
  // League equivalents, and Valvet's caches live under separate League keys.
  function lolPaintValvetPane(s) {
    const name = VALVET_TABS[tab];
    const rows = lolHistoryRows(s);
    latestState = s;
    history = rows;
    if (name === "profile") { try { rrPoints = lolLpPoints(s); } catch (e) {} }
    if (name === "patches" || name === "agents") { try { loadChampBook(false); } catch (e) {} }
    const pane = document.getElementById("pane-" + name);
    if (pane) { pane.hidden = false; lolPaneCopy(pane, name); }
    const patchesRoot = document.getElementById("patches");
    if (name === "patches" && patchesRoot) patchesRoot.dataset.ready = "";
    // Re-open the Valvet pane only when its data changed (no reload every poll).
    // The League friend list / rank ticks are left out so a background poll
    // never wipes an open skin rail or the Watch list while you read it.
    const paneSig = "v|" + tab + "|" + JSON.stringify(lolStable(s)) + "|" + (EXTRA.collection ? JSON.stringify(lolStable(EXTRA.collection)) : "");
    if (lolPaneSeen("valvet:" + tab, paneSig)) return;
    try { baseSetTab(name, true); } catch (e) {}
    // Valvet's setTab can bail on a hidden tab; the loaders are safe to call again.
    try {
      if (name === "patches" && typeof loadPatches === "function") loadPatches(true);
      else if (name === "esports" && typeof loadEsports === "function") loadEsports(true);
    } catch (e) {}
    if (name === "alerts") { try { lolWatchActivity(s); } catch (e) {} }
    // The Finder module loads after this one, so on a League boot that
    // restores the Find tab the helper may not exist for a moment yet.
    if (name === "find" && typeof loadFind === "function") { try { loadFind(false); } catch (e) {} }
  }
  const paneFor = (name) => SHARED_PANES[name] || ("pane-lol-" + name);

  function show(name) {
    if (TABS.indexOf(name) < 0) name = "live";
    if (lolNavHidden(name)) name = "live";
    tab = name;
    hideValvetPanes();
    const pane = document.getElementById(paneFor(name));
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
    syncLolSidebar();
    paint(true);
    if (name === "live" || name === "friends" || name === "seen") refresh(true);
    if (name === "champions") loadChampBook(false);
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
    const parts = on ? ["Lol", "vet"] : ["VAL", "VET"];
    document.querySelectorAll(".logo .word, .frame-brand .word").forEach((word) => {
      word.textContent = "";
      word.append(document.createTextNode(parts[0]));
      word.append(h("span", null, parts[1]));
    });
    document.querySelectorAll(".logo img, .frame-brand img").forEach((img) => { img.src = on ? MARK_LOL : MARK_VAL; });
    const logo = document.querySelector(".logo");
    if (logo) logo.setAttribute("aria-label", on ? "Lolvet" : "Valvet");
    document.title = on ? TITLE_LOL : BASE_TITLE;
    const sw = document.getElementById("game-switch");
    if (sw) {
      sw.setAttribute("aria-checked", on ? "true" : "false");
      sw.setAttribute("aria-label", on ? "League of Legends mode. Switch to Valorant" : "Valorant mode. Switch to League of Legends");
      sw.title = on ? "Switch back to Valvet (Valorant)" : "Switch to Lolvet (League of Legends)";
      const val = sw.querySelector(".gs-val"), lol = sw.querySelector(".gs-lol");
      if (val) val.classList.toggle("on", !on);
      if (lol) lol.classList.toggle("on", on);
    }
    const nav = document.getElementById("lol-nav");
    if (nav) nav.hidden = !on;
    syncLolSidebar();
  }

  function readLolNavPrefs() {
    const valid = (name) => TABS.indexOf(name) >= 0;
    let layout = {}, hidden = [];
    try { layout = JSON.parse(localStorage.getItem(NAV_ORDER_KEY) || "{}") || {}; } catch (e) {}
    try { hidden = JSON.parse(localStorage.getItem(NAV_HIDDEN_KEY) || "[]") || []; } catch (e) {}
    return {
      order: Array.isArray(layout.order) ? layout.order.filter(valid) : [],
      pins: Array.isArray(layout.pins) ? layout.pins.filter(valid) : [],
      hidden: Array.isArray(hidden) ? hidden.filter((name) => valid(name) && name !== "live") : [],
    };
  }
  function writeLolNavPrefs(prefs) {
    try {
      localStorage.setItem(NAV_ORDER_KEY, JSON.stringify({ order: prefs.order, pins: prefs.pins }));
      localStorage.setItem(NAV_HIDDEN_KEY, JSON.stringify(prefs.hidden));
    } catch (e) {
      console.warn("Could not save Lolvet sidebar preferences:", e);
    }
  }
  function lolNavHidden(name) {
    return name !== "live" && readLolNavPrefs().hidden.indexOf(name) >= 0;
  }
  function lolNavGroups() {
    const nav = document.getElementById("lol-nav");
    if (!nav) return [];
    const groups = [];
    let current = { label: null, buttons: [] };
    for (const child of [...nav.children]) {
      if (child.classList && child.classList.contains("lol-label")) {
        if (current.buttons.length || current.label) groups.push(current);
        current = { label: child, buttons: [] };
      } else if (child.tagName === "BUTTON" && child.id.startsWith("loltab-")) {
        current.buttons.push(child);
      }
    }
    groups.push(current);
    return groups;
  }
  function syncLolSidebar() {
    const nav = document.getElementById("lol-nav");
    if (!nav) return;
    const groups = lolNavGroups();
    if (!lolNavDefault.length) lolNavDefault = groups.flatMap((group) => group.buttons.map((button) => button.id));
    const prefs = readLolNavPrefs();
    const pins = new Set(prefs.pins.map((name) => "loltab-" + name));
    const orderIndex = (id) => {
      const saved = prefs.order.indexOf(id.replace(/^loltab-/, ""));
      return saved >= 0 ? saved : lolNavDefault.indexOf(id);
    };
    const focusWas = document.activeElement && nav.contains(document.activeElement) ? document.activeElement : null;
    const kids = [...nav.children];
    for (const group of groups) {
      const labelAt = group.label ? kids.indexOf(group.label) : -1;
      let end = null;
      if (labelAt >= 0) {
        for (let i = labelAt + 1; i < kids.length; i++) {
          if (kids[i].classList && kids[i].classList.contains("lol-label")) { end = kids[i]; break; }
        }
      }
      const sorted = group.buttons.slice().sort((a, b) => {
        const pa = pins.has(a.id) ? 0 : 1, pb = pins.has(b.id) ? 0 : 1;
        return pa !== pb ? pa - pb : orderIndex(a.id) - orderIndex(b.id);
      });
      for (const button of sorted) nav.insertBefore(button, end);
      const key = group.label ? (group.label.dataset.lolNavGroup || group.label.textContent.trim().toLowerCase()) : "";
      const folded = !!lolFolded[key];
      for (const button of sorted) {
        const name = button.id.replace(/^loltab-/, "");
        const hiddenBySetting = prefs.hidden.indexOf(name) >= 0;
        button.hidden = hiddenBySetting || (folded && name !== tab);
        button.classList.toggle("nav-pinned", pins.has(button.id));
      }
      if (!group.label) continue;
      const label = group.label;
      if (label.dataset.bound !== "1") {
        label.dataset.bound = "1";
        label.dataset.lolNavTitle = label.textContent.trim();
        label.classList.add("nav-fold");
        label.setAttribute("role", "button");
        label.setAttribute("tabindex", "0");
        const toggle = () => {
          lolFolded[key] = !lolFolded[key];
          syncLolSidebar();
        };
        label.addEventListener("click", toggle);
        label.addEventListener("keydown", (event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          toggle();
        });
      }
      const available = sorted.filter((button) => !prefs.hidden.includes(button.id.replace(/^loltab-/, "")));
      const foldedCount = folded ? available.filter((button) => button.hidden).length : 0;
      let count = label.querySelector(".nav-fold-count");
      if (foldedCount > 0) {
        if (!count) { count = h("span", "nav-fold-count"); label.append(count); }
        count.textContent = String(foldedCount);
      } else if (count) count.remove();
      label.hidden = available.length === 0;
      label.classList.toggle("folded", folded);
      label.setAttribute("aria-expanded", folded ? "false" : "true");
      const groupName = label.dataset.lolNavTitle || label.textContent.trim();
      label.setAttribute("aria-label", folded ? "Show " + foldedCount + " hidden in " + groupName : "Fold " + groupName);
      label.title = folded ? "Show " + foldedCount + " hidden in " + groupName : "Fold " + groupName;
    }
    if (focusWas && document.activeElement !== focusWas && nav.contains(focusWas) && !focusWas.hidden) {
      try { focusWas.focus({ preventScroll: true }); } catch (e) { focusWas.focus(); }
    }
    const shown = [...nav.querySelectorAll("button[id^='loltab-']")].filter((button) => !button.hidden).length;
    nav.dataset.fill = shown <= 8 ? "few" : shown <= 16 ? "some" : "many";
  }
  function openLolNavEditor() {
    const box = document.getElementById("lol-nav-edit");
    const body = document.getElementById("lol-nav-edit-body");
    if (!box || !body) return;
    if (box.hidden) lolNavEditorFocus = document.activeElement;
    body.replaceChildren();
    const prefs = readLolNavPrefs();
    for (const group of lolNavGroups()) {
      const wrap = h("div", "nav-edit-group");
      if (group.label) wrap.append(h("h3", null, group.label.dataset.lolNavTitle || group.label.textContent.trim()));
      const ids = group.buttons.map((button) => button.id.replace(/^loltab-/, "")).sort((a, b) => {
        const ia = prefs.order.indexOf(a), ib = prefs.order.indexOf(b);
        return (ia < 0 ? lolNavDefault.indexOf("loltab-" + a) : ia) - (ib < 0 ? lolNavDefault.indexOf("loltab-" + b) : ib);
      });
      ids.forEach((name, index) => {
        const button = document.getElementById("loltab-" + name);
        if (!button) return;
        const row = h("div", "nav-edit-row");
        row.append(h("span", null, button.textContent.trim()));
        const visibility = h("button", "tiny" + (prefs.hidden.includes(name) ? "" : " on"), prefs.hidden.includes(name) ? "Show" : "Hide");
        visibility.type = "button";
        visibility.setAttribute("aria-label", (prefs.hidden.includes(name) ? "Show " : "Hide ") + button.textContent.trim() + " in Lolvet sidebar");
        visibility.disabled = name === "live";
        visibility.onclick = () => {
          const next = readLolNavPrefs();
          next.hidden = next.hidden.includes(name) ? next.hidden.filter((item) => item !== name) : next.hidden.concat(name);
          writeLolNavPrefs(next);
          if (next.hidden.includes(tab)) show("live");
          syncLolSidebar();
          openLolNavEditor();
        };
        const pin = h("button", "tiny" + (prefs.pins.includes(name) ? " on" : ""), prefs.pins.includes(name) ? "Pinned" : "Pin");
        pin.type = "button";
        pin.onclick = () => {
          const next = readLolNavPrefs();
          next.pins = next.pins.includes(name) ? next.pins.filter((item) => item !== name) : next.pins.concat(name);
          writeLolNavPrefs(next);
          syncLolSidebar();
          openLolNavEditor();
        };
        const move = (delta) => {
          const next = readLolNavPrefs();
          const at = index, to = at + delta;
          if (to < 0 || to >= ids.length) return;
          const groupOrder = ids.slice();
          groupOrder.splice(at, 1);
          groupOrder.splice(to, 0, name);
          const groupSet = new Set(ids);
          next.order = next.order.filter((item) => !groupSet.has(item)).concat(groupOrder);
          writeLolNavPrefs(next);
          syncLolSidebar();
          openLolNavEditor();
        };
        const up = h("button", "tiny", "↑");
        up.type = "button";
        up.setAttribute("aria-label", "Move " + button.textContent.trim() + " up");
        up.disabled = index === 0;
        up.onclick = () => move(-1);
        const down = h("button", "tiny", "↓");
        down.type = "button";
        down.setAttribute("aria-label", "Move " + button.textContent.trim() + " down");
        down.disabled = index === ids.length - 1;
        down.onclick = () => move(1);
        row.append(visibility, pin, up, down);
        wrap.append(row);
      });
      body.append(wrap);
    }
    box.hidden = false;
    const close = document.getElementById("lol-nav-edit-close");
    if (close) close.focus();
  }
  function closeLolNavEditor() {
    const box = document.getElementById("lol-nav-edit");
    if (box) box.hidden = true;
    if (lolNavEditorFocus && typeof lolNavEditorFocus.focus === "function") lolNavEditorFocus.focus();
    lolNavEditorFocus = null;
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

  // Valvet's theme picker writes the chosen look as inline variables on
  // <html>. In League mode the palette is the League one, so the root
  // variables, the "Preview your look" swatches and the colour pickers show
  // League colours instead of Valvet's pink and violet.
  const LOL_THEME = { bg: "#0a1017", panel: "#111b2b", accent: "#c8aa6e", you: "#3fa0ff", enemy: "#e0584c" };
  const VALVET_THEME = { bg: "#10080d", panel: "#1b1218", accent: "#ff5fa2", you: "#c9a6ff", enemy: "#ff5fa2" };
  const THEME_FIELDS = ["bg", "panel", "accent", "you", "enemy"];
  // Same chips, same order and labels as Valvet's presets; League colours.
  const LOL_CHIPS = {
    Valvet: "#c8aa6e", Ice: "#7ec8ff", Gold: "#e2b657", Night: "#d9d3c4", Mint: "#3dce9a",
    Blood: "#b23a3a", Violet: "#6f86d6", Ember: "#d98a4a", "VCT Red": "#e0584c", Sunset: "#e0a070",
    Ocean: "#2fa8ff", Forest: "#4cc27a", Sakura: "#e6c9b0", Mono: "#cfd6df",
  };
  function savedValvetTheme() {
    try {
      const s = JSON.parse(localStorage.getItem("valvet-colours") || "null");
      if (s && s.bg) return s;
    } catch (e) {}
    return VALVET_THEME;
  }
  function setRootTheme(t) {
    const root = document.documentElement.style;
    if (root && typeof root.setProperty === "function") THEME_FIELDS.forEach((k) => { if (t && t[k]) root.setProperty("--" + k, t[k]); });
    try { if (typeof window.valvetChrome === "function") window.valvetChrome(t.bg, t.accent); } catch (e) {}
  }
  function paintSettingsLook() {
    const on = isLol();
    const theme = on ? LOL_THEME : savedValvetTheme();
    document.querySelectorAll("#pickers input[type=color]").forEach((input, i) => {
      const key = THEME_FIELDS[i];
      if (!key) return;
      const want = theme[key] || VALVET_THEME[key];
      if (input.value !== want) input.value = want;
    });
    document.querySelectorAll("#sample-swatches .theme-chip, #swatches .theme-chip").forEach((chip) => {
      const label = ((chip.querySelector("span") || {}).textContent || "").trim();
      const dot = chip.querySelector("i");
      if (!dot) return;
      if (!dot.dataset.valvetDot) dot.dataset.valvetDot = dot.style.background || "";
      dot.style.background = on ? (LOL_CHIPS[label] || LOL_THEME.accent) : dot.dataset.valvetDot;
    });
    const queue = document.getElementById("light-queue");
    if (queue && !localStorage.getItem("valvet-light-queue")) queue.value = on ? LOL_THEME.accent : "#ff5fa2";
  }

  function apply(on) {
    document.body.setAttribute("data-game", on ? "lol" : "val");
    try { localStorage.setItem(GAME_KEY, on ? "lol" : "val"); } catch (e) {}
    // Valvet and League keep separate picture/roster caches; drop the in-memory
    // copies so neither mode paints the other's agents or esports list.
    try { agentCache = null; } catch (e) {}
    try { esportCache = null; } catch (e) {}
    paintBrand();
    // Shared Valvet panes were painted by the other mode; force them to paint
    // again with the new mode's data and copy.
    try { lolPaneSigs.clear(); } catch (e) {}
    if (on) {
      // Keep Valvet's own snapshot, history and RR aside before League mode
      // feeds its data into Valvet's saved-game painters. Switching back puts
      // these exact values back, even if a League page repainted meanwhile.
      valvetHold = {
        state: typeof latestState !== "undefined" ? latestState : null,
        history: typeof history !== "undefined" && Array.isArray(history) ? history : [],
        rr: typeof rrPoints !== "undefined" && Array.isArray(rrPoints) ? rrPoints : [],
        weekRR: typeof weekRR === "number" ? weekRR : 0,
      };
      setRootTheme(LOL_THEME);
      paintSettingsLook();
      sig = "";
      lolLive.boardKey = "";
      const today = document.getElementById("today");
      if (today) today.dataset.key = "";
      show(tab);
      refresh(true);
      return;
    }
    // Back to Valvet: tuck the League panes away and reopen the Valvet tab
    // that was last active before the switch. Every step is guarded so one
    // League leftover can never leave the Valvet window half-switched with
    // no panes, no party and no poll running.
    const held = valvetHold;
    const want = parkedTab || "live";
    try {
      TABS.forEach((t) => { const p = document.getElementById("pane-lol-" + t); if (p) p.hidden = true; });
      lolLeaveHistory();
      lolRestoreCopy();
    } catch (e) {}
    // Put Valvet's own snapshot and history back before Valvet repaints, so
    // Profile, Records and the today bar never paint from the League snapshot.
    try {
      if (held) {
        if (held.state) latestState = held.state;
        if (Array.isArray(held.history)) history = held.history;
        rrPoints = held.rr || [];
        weekRR = held.weekRR || 0;
        valvetHold = null;
      } else {
        rrPoints = [];
        weekRR = 0;
      }
    } catch (e) {}
    // League's Live pane painted over Valvet's party strip, stage hero cards
    // and Valorant friend bands. Drop Valvet's party caches and the League
    // leftovers so Valvet's draw rebuilds them from Valvet's snapshot, exactly
    // like a fresh start.
    try { lolResetValvetParty(); } catch (e) {}
    try {
      const todayOff = document.getElementById("today");
      if (todayOff) todayOff.dataset.key = "";
      setRootTheme(savedValvetTheme());
      paintSettingsLook();
      restoreValvet();
    } catch (e) {}
    try { if (baseSetTab) baseSetTab(want); } catch (e) {}
    // Repaint Valvet from the last real Valvet snapshot straight away, without
    // waiting for the next /api/state poll (which can be slow or fail while
    // the Riot Client is busy). That puts the lobby strip, party hero cards,
    // friends, stage and board back the moment the switch is flipped.
    try {
      if (held && held.state && typeof baseDraw === "function") baseDraw(held.state);
    } catch (e) {}
    try { if (baseSetTab) baseSetTab(want); } catch (e) {}
    // Valvet's poll went quiet during League mode; refresh it straight away
    // and repaint the open tab once the fresh Valvet state is in.
    const again = () => { try { if (baseSetTab && tab === want) baseSetTab(want); } catch (e) {} };
    try {
      const p = baseTick ? baseTick() : null;
      if (p && typeof p.then === "function") p.then(again, again);
      else again();
    } catch (e) { again(); }
  }

  // 05-rest.js keeps the current Valvet tab in `tab`; when League mode is on
  // that same variable is parked on the last Valvet tab, so remember it here.
  let parkedTab = "live";
  let valvetHold = null;
  function currentValvetTab() { return parkedTab || "live"; }
  // Put Valvet's party area back to its empty starting state. Valvet's own
  // draw()/drawPeople() then repaint the lobby strip, the stage hero cards and
  // the Valorant cards from Valvet's snapshot instead of skipping them because
  // their last-painted keys still match League mode's paint.
  function lolResetValvetParty() {
    try { partyKey = ""; } catch (e) {}
    try { lastPeople = null; } catch (e) {}
    try { stageKey = ""; } catch (e) {}
    // The "League client is not open · showing saved data from …" note sits
    // inside Valvet's shared #wait card. It belongs to League mode only, so
    // take it out when Valvet's Live page comes back.
    const staleClientNote = document.getElementById("lol-client-note");
    if (staleClientNote) staleClientNote.remove();
    const stage = document.getElementById("stage");
    if (stage) { stage.hidden = true; stage.replaceChildren(); }
    const party = document.getElementById("party");
    if (party) party.replaceChildren();
    const band = document.getElementById("live-valorant-band");
    if (band) band.hidden = true;
    const pane = document.getElementById("pane-live");
    if (pane) {
      try { delete pane.dataset.lolLive; } catch (e) {}
      pane.classList.remove("match", "party-live");
    }
  }

  // ---------- hooks into Valvet ----------
  let baseTick = null;
  let baseTickRR = null;
  let baseDraw = null;
  // Recent activity in League mode is only Watch list changes (name changes
  // and people no longer on the friends list). No saved games, no coach goals.
  const LOL_GOALS_KEY = "lol-bell-goals";
  function lolWeekStats(s) {
    const keep = history;
    try {
      history = lolHistoryRows(s);
      if (typeof studioPeriodStats === "function" && typeof studioWeekStart === "function") return studioPeriodStats(studioWeekStart());
    } catch (e) {} finally { history = keep; }
    return { games: 0, wins: 0, losses: 0, kills: 0, deaths: 0, hsN: 0, hsSum: 0 };
  }
  function lolBellItems(since) {
    const seen = num(since, 0);
    const s = snap();
    const out = [];
    for (const r of (Array.isArray(s.watch) ? s.watch : [])) {
      for (const ch of (r.changes || [])) {
        const kind = ch.kind || "";
        if (kind !== "name" && kind !== "unfriended") continue;
        const at = num(ch.at, 0);
        if (!at || at <= seen) continue;
        const who = fullName(r, "Player");
        const title = kind === "name" ? who + " changed name" : who + " is no longer a friend";
        out.push({ when: at, title, sub: ch.text || "", go: () => { show("watch"); } });
      }
    }
    return out.sort((a, b) => b.when - a.when).slice(0, 14);
  }

  function hook() {
    if (baseSetTab) return;
    baseSetTab = setTab;
    if (typeof polishBellItems === "function") {
      baseBellItems = polishBellItems;
      polishBellItems = function (since) {
        if (!isLol()) return baseBellItems(since);
        return lolBellItems(since);
      };
    }
    basePaintIdentity = paintIdentity;
    basePaintStreak = typeof paintStreak === "function" ? paintStreak : null;
    // While League mode is on, Valvet's own pollers stay quiet: nothing from
    // Valorant's snapshot may paint over the League pages or stamp Seen.
    if (typeof tick === "function") {
      baseTick = tick;
      tick = function () {
        if (isLol()) return Promise.resolve();
        return baseTick.apply(this, arguments);
      };
    }
    if (typeof tickRR === "function") {
      baseTickRR = tickRR;
      tickRR = function () {
        if (isLol()) return Promise.resolve();
        return baseTickRR.apply(this, arguments);
      };
    }
    if (typeof draw === "function") {
      baseDraw = draw;
      draw = function (data) {
        if (isLol()) return undefined;
        // League mode's client-closed note lives inside Valvet's shared #wait
        // card; never let it show on Valvet's own Live page.
        const stale = document.getElementById("lol-client-note");
        if (stale) stale.remove();
        return baseDraw.apply(this, arguments);
      };
    }

    setTab = function (next, user) {
      if (isLol() && next !== "settings") { show(tab); return; }
      if (!isLol()) parkedTab = next;
      baseSetTab(next, user);
      // Settings is shared, so only the League panes need tucking away.
      if (isLol()) {
        TABS.forEach((t) => { const p = document.getElementById("pane-lol-" + t); if (p) p.hidden = true; });
        // Opening Settings in League mode: show the League palette there too.
        if (next === "settings") { setRootTheme(LOL_THEME); paintSettingsLook(); }
      }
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
    // While League mode is on, the look presets and colour pickers in
    // Settings stay on the League palette: clicking a Valvet preset or
    // dragging a picker must not paint Valvet's colours back in.
    if (!document.documentElement.dataset.lolThemeGuard) {
      document.documentElement.dataset.lolThemeGuard = "1";
      document.addEventListener("click", (event) => {
        if (!isLol() || !event.target.closest || !event.target.closest(".theme-chip")) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        paintSettingsLook();
      }, true);
      document.addEventListener("input", (event) => {
        if (!isLol() || !event.target.closest || !event.target.closest("#pickers")) return;
        event.stopImmediatePropagation();
        paintSettingsLook();
      }, true);
    }
    // Valvet's History rebuilds its filter selects whenever a filter changes;
    // keep them League worded while League History is on screen.
    const picks = document.getElementById("hist-picks");
    if (picks && typeof MutationObserver === "function" && !picks.dataset.lolWatch) {
      picks.dataset.lolWatch = "1";
      new MutationObserver(() => { if (isLol() && tab === "history") lolHistoryCopy(); }).observe(picks, { childList: true });
    }
    const sw = document.getElementById("game-switch");
    if (sw && !sw.dataset.bound) {
      sw.dataset.bound = "1";
      sw.addEventListener("click", () => {
        // A single-game setup locks the app to that game; the switch is
        // hidden then and never flips even if something clicks it.
        const games = document.body.getAttribute("data-games");
        if (games === "val" || games === "lol") return;
        apply(!isLol());
      });
    }
    const nav = document.getElementById("lol-nav");
    if (nav && !nav.dataset.bound) {
      nav.dataset.bound = "1";
      // Arrow keys walk the sidebar in its visual order (DOM order of the
      // buttons that are actually shown), one step at a time, wrapping at
      // the ends; Home/End jump to the first and last tab like Valvet.
      const visible = () => [...nav.querySelectorAll("button[id^='loltab-']")].filter((button) => !button.hidden && button.offsetParent !== null);
      nav.addEventListener("keydown", (event) => {
        const b = event.target && event.target.closest ? event.target.closest("button[id^='loltab-']") : null;
        if (!b || !nav.contains(b)) return;
        const key = event.key;
        if (!["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Home", "End"].includes(key)) return;
        const buttons = visible();
        if (!buttons.length) return;
        const at = buttons.indexOf(b);
        let to = null;
        if (key === "Home") to = buttons[0];
        else if (key === "End") to = buttons[buttons.length - 1];
        else {
          const step = key === "ArrowDown" || key === "ArrowRight" ? 1 : -1;
          to = buttons[(Math.max(at, 0) + step + buttons.length) % buttons.length];
        }
        if (!to) return;
        event.preventDefault();
        to.focus();
        if (to !== b) show(to.id.replace(/^loltab-/, ""));
      });
      nav.querySelectorAll("button[id^='loltab-']").forEach((b) => {
        b.addEventListener("click", () => show(b.id.replace(/^loltab-/, "")));
      });
    }
    const navEditTrigger = document.getElementById("set-nav-edit");
    if (navEditTrigger && navEditTrigger.dataset.lolBound !== "1") {
      navEditTrigger.dataset.lolBound = "1";
      navEditTrigger.addEventListener("click", (event) => {
        if (!isLol()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        openLolNavEditor();
      }, true);
    }
    const navEditor = document.getElementById("lol-nav-edit");
    if (navEditor && navEditor.dataset.bound !== "1") {
      navEditor.dataset.bound = "1";
      const close = () => closeLolNavEditor();
      ["lol-nav-edit-close", "lol-nav-edit-done"].forEach((id) => {
        const button = document.getElementById(id);
        if (button) button.addEventListener("click", close);
      });
      navEditor.addEventListener("click", (event) => { if (event.target === navEditor) close(); });
      const reset = document.getElementById("lol-nav-edit-reset");
      if (reset) reset.addEventListener("click", () => {
        try {
          localStorage.removeItem(NAV_ORDER_KEY);
          localStorage.removeItem(NAV_HIDDEN_KEY);
        } catch (e) {
          console.warn("Could not reset Lolvet sidebar preferences:", e);
        }
        lolFolded = {};
        syncLolSidebar();
        openLolNavEditor();
      });
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && isLol() && !navEditor.hidden) close();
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

  // ---------- Watch list ----------
  function paintWatch(root, s) {
    const rows = s.watch || [];
    const changed = rows.filter((r) => (r.changes || []).length).length;
    const pills = [pill(rows.length + " tracked", "blue")];
    if (changed) pills.push(pill(changed + " with changes", "gold"));
    root.append(head("Lolvet Watch", "Watch list", "League Points, rank, queues and name changes — saved on this PC across sessions", pills));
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
    root.append(c, h("p", "lol-note lol-footnote", "Changes are recorded each time Lolvet reads the client while it is open, and compared with the last state saved on this PC. A friend who drops off your list stays here marked Unfriended, so name and rank changes are still caught if they show up again. LP history only moves while the client is open here."));
  }

  // ---------- Queues ----------
  function lolPaintQueues(root, s) {
    const queues = s.queues || [];
    const played = new Map();
    (s.history || []).forEach((m) => { const q = m.queue || "League"; const row = played.get(q) || { games: 0, wins: 0 }; row.games++; if (m.win) row.wins++; played.set(q, row); });
    const pills = queues.length ? [pill(queues.length + " queues on this client", "blue"), pill(queues.filter((q) => q.availability === "Available").length + " open now", "live")] : [];
    root.append(head("Lolvet Queues", "Queues", "Every queue this League client offers, with your saved record in each", pills));
    if (!queues.length) {
      noClient(root, s, s.error + ". The queue list comes from the League client; open it once and the list is remembered while Lolvet runs.");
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
  function lolPaintRecords(root, s) {
    const recs = s.records || [];
    const pills = recs.length ? [pill(num(s.stats.games, 0) + " games counted", "blue")] : [];
    root.append(head("Lolvet Records", "Personal records", "Your best numbers from the League games saved on this PC", pills));
    if (!recs.length) { root.append(empty("No records yet", "Play a game with the League client open and your first records land here.")); return; }
    const grid = h("div", "lol-recs");
    recs.forEach((r) => {
      const cell = h("article", "rec-stat lol-rec");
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
    const hist = s.history || [];
    root.append(head("Lolvet Highlights", "Highlight moments", "Multi-kills, sprees, damage and farm pulled out of your saved games", rows.length ? [pill(rows.length + (rows.length === 1 ? " moment" : " moments"), "gold")] : []));
    if (!rows.length) {
      root.append(empty("No highlights yet", "Pentakills, quadras, long sprees, 25k+ damage games and 8+ CS/min games show up here once they are in your saved history. Lolvet does not record video — these are the moments worth remembering."));
      return;
    }
    const jump = (matchId) => { openId = String(matchId); filter = "all"; show("history"); };
    const best = (fn, floor) => hist.reduce((top, m) => {
      if (floor != null && fn(m) < floor) return top;
      if (!top) return m;
      return fn(m) > fn(top) ? m : top;
    }, null);
    const stats = h("div", "hl-stats");
    const stat = (value, label, sub, match) => {
      const tile = h(match && match.id ? "button" : "article", "hl-stat");
      if (tile.tagName === "BUTTON") { tile.type = "button"; tile.onclick = () => jump(match.id); }
      tile.append(h("b", null, value), h("span", "hl-label", label), h("small", null, sub));
      stats.append(tile);
    };
    const topKills = best((m) => num(m.kills, 0), 1);
    if (topKills) stat(String(num(topKills.kills, 0)), "Most kills in a game", [topKills.champion, topKills.win ? "Won" : "Lost", when(topKills.at)].filter(Boolean).join(" · "), topKills);
    const kdaOf = (m) => (num(m.kills, 0) + num(m.assists, 0)) / Math.max(1, num(m.deaths, 0));
    const topKda = best((m) => kdaOf(m), 5);
    if (topKda) stat(kdaOf(topKda).toFixed(2), "Best KDA", topKda.champion + " · " + kdaLine(topKda), topKda);
    const topDmg = best((m) => num(m.damage, 0), 1);
    if (topDmg) stat(big(num(topDmg.damage, 0)), "Most damage to champions", [topDmg.champion, topDmg.win ? "Won" : "Lost"].filter(Boolean).join(" · "), topDmg);
    const topCs = best((m) => num(m.cs, 0), 1);
    if (topCs) stat(String(num(topCs.cs, 0)), "Most CS in a game", [topCs.champion, topCs.queue].filter(Boolean).join(" · "), topCs);
    if (stats.childNodes.length) root.append(stats);

    root.append(h("h2", null, "Moments"));
    const games = h("div", "hl-games");
    rows.forEach((x, index) => {
      const item = h("div", "hl-game" + (x.win ? " w" : " l"));
      item.append(h("span", "hl-rank", String(index + 1)));
      const main = h("span", "hl-main");
      main.append(h("b", null, x.title || "Moment"));
      main.append(h("small", null, [x.champion, when(x.at), x.win ? "Won" : "Lost", x.detail].filter(Boolean).join(" · ")));
      item.append(main);
      const nums = h("span", "hl-nums");
      nums.append(h("b", null, String(x.kind || "moment")));
      item.append(nums);
      if (x.matchId) {
        const go = h("button", "tiny", "Show game");
        go.type = "button";
        go.addEventListener("click", () => jump(x.matchId));
        item.append(go);
      }
      games.append(item);
    });
    root.append(games);
    root.append(h("p", "lol-note lol-footnote", "League's local API does not keep video of your games, so these are data moments. \"Show game\" opens the full scoreboard in History."));
  }

  // ---------- Rivals ----------
  function lolPaintRivals(root, s) {
    const rows = s.rivals || [];
    const apps = rows.reduce((n, r) => n + num(r.games, 0), 0);
    const pills = [];
    if (rows.length) pills.push(pill(rows.length + (rows.length === 1 ? " rival" : " rivals"), "blue"), pill(apps + " meetings against you", "off"));
    root.append(head("Lolvet Rivals", "Rivals", "Players you keep meeting across your saved League games", pills));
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
  function lolPaintNews(root, s) {
    const f = EXTRA.feeds;
    const pills = [];
    if (f && (f.patches || []).length) pills.push(pill("Latest: " + String(f.patches[0].title || "").replace(/\s*Notes.*$/i, ""), "gold"));
    pills.push(refreshBtn("feeds"));
    root.append(head("Lolvet News", "League news & patches", "Patch notes and news from Riot's League of Legends site · cached for a few hours", pills));
    const state = feedCard();
    if (state) { root.append(state); return; }
    root.append(card("Patch notes", feedList(f.patches, "No patch notes were found.")));
    root.append(card("Latest news", feedList(f.news, "No news items were found.")));
    root.append(h("p", "lol-note lol-footnote", "Headlines, summaries and images come from leagueoflegends.com. Lolvet reads the public news pages the same way a browser does; clicking a story opens the site in your default browser."));
  }
  function lolPaintEsports(root, s) {
    const f = EXTRA.feeds;
    const pills = [];
    if (f && (f.esports || []).length) pills.push(pill(f.esports.length + " stories", "gold"));
    pills.push(refreshBtn("feeds"));
    root.append(head("Lolvet Esports", "League esports", "Esports stories from leagueoflegends.com", pills));
    const state = feedCard();
    if (state) { root.append(state); return; }
    root.append(card(null, feedList(f.esports, "No esports stories were found.")));
    root.append(h("p", "lol-note lol-footnote", "Lolvet has no esports match feed for League; this tab collects Riot's own esports stories so you can catch up and jump to full articles."));
  }

  // ---------- Collection ----------
  function paintCollection(root, s) {
    const col = EXTRA.collection;
    const pills = [refreshBtn("collection")];
    if (col && col.ok) pills.unshift(pill(num(col.ownedChamps, 0) + " / " + num(col.totalChamps, 0) + " champions", "blue"), pill(num(col.ownedSkins, 0) + " skins", "gold"));
    root.append(head("Lolvet Collection", "Collection", "Champions, skins and rune pages owned on this League account", pills));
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
    // Owned champions first, then free rotation, then locked; mastery breaks
    // ties inside each group.
    const ownedRank = (ch) => (ch.owned ? 0 : (ch.freeToPlay ? 1 : 2));
    list = list.slice().sort((a, b) => ownedRank(a) - ownedRank(b) || num(b.points, 0) - num(a.points, 0) || String(a.name).localeCompare(String(b.name)));
    const fold = (title, count, open) => {
      const d = document.createElement("details");
      d.className = "collect-group lol-collect-group";
      d.open = !!open;
      const s = document.createElement("summary");
      s.append(h("b", null, title), h("i", null, String(count)));
      d.append(s);
      return d;
    };
    const champsFold = fold("Champions", list.length, true);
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
    champsFold.append(grid);
    root.append(champsFold);
    const skins = col.skins || [];
    if (skins.length) {
      const sc = fold("Owned skins", skins.length, true);
      const strip = h("div", "lol-skins");
      skins.forEach((sk) => {
        const cell = h("div", "lol-skin");
        cell.append(pic(sk.splash || sk.tile, sk.champion || sk.name, "splash"));
        cell.append(h("b", null, sk.name || "Skin"), h("span", null, sk.champion || ""));
        strip.append(cell);
      });
      sc.append(strip);
      root.append(sc);
    }
    const pages = col.runePages || [];
    if (pages.length) {
      const pc = fold("Rune pages", pages.length, false);
      const current = pages.slice().sort((a, b) => Number(!!b.current) - Number(!!a.current));
      current.forEach((pg) => {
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
    root.append(head("Lolvet Clash", "Clash", "The League take on Premier: your Clash standing, read from the League client", [refreshBtn("clash")]));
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
    root.append(c, h("p", "lol-note lol-footnote", "Lolvet only reads what the League client already knows about Clash — it does not sign up, check in or change anything for you. No dates or brackets are invented."));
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
  const BUILDERS = {
    live: lolPaintLivePane, history: paintHistory, queues: lolPaintQueues, champions: paintChampions, builds: lolPaintBuilds,
    records: lolPaintRecords, highlights: paintHighlights, coach: lolPaintCoach, rivals: lolPaintRivals,
    profile: lolPaintProfile, news: lolPaintNews, esports: lolPaintEsports, collection: paintCollection,
    watch: paintWatch, clash: paintClash,
  };

  function init() {
    if (typeof setTab !== "function") return;
    hook();
    bind();
    bindLolSims();
    // LOLVET always opens on Live.
    tab = "live";
    try { parkedTab = localStorage.getItem("valvet-tab") || "live"; } catch (e) {}
    // The first-open setup ("valvet-games": "val", "lol" or "both") wins over
    // the last switch position: a single game locks the app to it and the
    // switch disappears; "both" (or never asked) opens in the last game used.
    let pick = "both";
    try {
      const g = localStorage.getItem("valvet-games");
      if (g === "val" || g === "lol" || g === "both") {
        pick = g;
        document.body.setAttribute("data-games", g);
      }
    } catch (e) {}
    let mode = "val";
    try { mode = localStorage.getItem(GAME_KEY) === "lol" ? "lol" : "val"; } catch (e) {}
    if (pick === "val") mode = "val";
    else if (pick === "lol") mode = "lol";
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

  // ---------- League dev simulators ----------
  // Fake League client states for the Developer tab in Settings, built in the
  // same shape the Go server's /api/league/state returns. Nothing is sent to
  // Riot and the real state returns the moment the simulator is exited.
  // Friends in Valvet's own friend shape (the object /api/state returns).
  function simFriends() {
    const rows = [
      ["Kai", "mid", "In game", "league", "ARAM: Mayhem · Ornn", "Gold II · 42 LP", 180],
      ["Rin", "sup", "In champ select", "league", "Ranked Solo", "Platinum IV · 12 LP", 305],
      ["Sol", "top", "In queue", "league", "Ranked Flex", "Gold I · 88 LP", 150],
      ["Mika", "adc", "In lobby", "league", "ARAM", "Silver II · 4 LP", 96],
      ["Ash", "jgl", "In Valorant", "valorant", "", "Diamond I", 210],
      ["Nori", "mid", "AFK", "league", "ARAM: Mayhem", "", 120],
      ["Pip", "sup", "Online", "league", "", "Bronze III · 40 LP", 45],
      ["OldPal", "x", "Offline", "riot", "", "Gold III", 260],
    ];
    return rows.map(([name, tag, state, product, mode, rank, level], i) => ({
      name, tag, puuid: "sim-lol-f" + (i + 1), state, product, you: false,
      mode, rank, level, map: "", score: "", card: "", idle: state === "AFK" || undefined,
    }));
  }
  function simRoster() {
    return [
      ["Ahri", 103, 7, 4, 15, 11], ["Ashe", 22, 3, 6, 9, 9], ["Ornn", 79, 2, 3, 18, 10], ["Sett", 875, 5, 5, 6, 12], ["Kai'Sa", 145, 9, 2, 4, 13],
      ["Lux", 99, 4, 4, 12, 11], ["Garen", 86, 6, 5, 3, 12], ["Jinx", 222, 8, 3, 7, 13], ["Thresh", 412, 1, 7, 19, 8], ["Yasuo", 157, 4, 6, 5, 11],
    ].map(([champion, championId, kills, deaths, assists, level], i) => ({ champion, championId, name: i === 0 ? "SimTester" : "Player " + (i + 1), local: i === 0, team: i < 5 ? 100 : 200, kills, deaths, assists, level, cs: 20 + i * 9, position: "" }));
  }
  function simQueues() {
    return [
      { id: 2400, name: "ARAM: Mayhem", description: "Chaos on the Howling Abyss.", availability: "Available", aramLike: true, map: "Howling Abyss", teamSize: 5, type: "KIWI", family: "aram" },
      { id: 450, name: "ARAM", description: "One lane, no retreat.", availability: "Available", aramLike: true, map: "Howling Abyss", teamSize: 5, family: "aram" },
      { id: 420, name: "Ranked Solo/Duo", description: "Climb the ladder.", availability: "Available", ranked: true, map: "Summoner's Rift", teamSize: 5, family: "rift" },
      { id: 1700, name: "Arena", description: "Round-based fights.", availability: "Available", map: "Rings of Wuju", teamSize: 2, family: "arena" },
    ];
  }
  function lolSimState(key) {
    const base = (state && typeof state === "object") ? JSON.parse(JSON.stringify(state)) : {};
    const now = Date.now();
    const friends = simFriends();
    const hist = Array.isArray(base.history) && base.history.length ? base.history : [
      { id: 99001, at: now - 3600e3, duration: 1320, durationLabel: "22 min", queue: "ARAM: Mayhem", queueId: 2400, gameMode: "KIWI", map: "Howling Abyss", family: "aram", champion: "Ahri", championId: 103, kills: 7, deaths: 4, assists: 15, win: true, damage: 27800, cs: 42, vision: 19, tripleKills: 1, spree: 5, firstBlood: true, players: simRoster() },
      { id: 99002, at: now - 7200e3, duration: 1100, durationLabel: "18 min", queue: "ARAM", queueId: 450, gameMode: "ARAM", map: "Howling Abyss", family: "aram", champion: "Ashe", championId: 22, kills: 2, deaths: 8, assists: 10, win: false, damage: 14100, cs: 31, players: [] },
      { id: 99003, at: now - 10800e3, duration: 900, durationLabel: "15 min", queue: "Ranked Solo/Duo", queueId: 420, gameMode: "CLASSIC", map: "Summoner's Rift", family: "rift", champion: "Ornn", championId: 79, kills: 3, deaths: 1, assists: 14, win: true, damage: 19200, cs: 160, firstBlood: true, players: [] },
    ];
    const stats = Object.assign({ games: 3, wins: 2, winRate: 67, kda: 3.1, form: "LWW", streak: "W", streakN: 2, champions: [], modes: [] }, base.stats || {});
    if (!Array.isArray(stats.champions) || !stats.champions.length) {
      stats.champions = [
        { championId: 103, champion: "Ahri", games: 1, wins: 1, winRate: 100, kda: 5.5, roles: ["MAGE"] },
        { championId: 22, champion: "Ashe", games: 1, wins: 0, winRate: 0, kda: 1.5, roles: ["MARKSMAN"] },
        { championId: 79, champion: "Ornn", games: 1, wins: 1, winRate: 100, kda: 17, roles: ["TANK"] },
      ];
    }
    if (!Array.isArray(stats.modes) || !stats.modes.length) stats.modes = [{ mode: "ARAM: Mayhem", games: 1, wins: 1, winRate: 100 }, { mode: "ARAM", games: 1, wins: 0, winRate: 0 }, { mode: "Ranked Solo/Duo", games: 1, wins: 1, winRate: 100 }];
    const you = { name: "SimTester", tag: "lol", level: 212, summoner: "SimTester", icon: 0 };
    const queues = Array.isArray(base.queues) && base.queues.some((q) => q && /mayhem/i.test(q.name || "")) ? base.queues : simQueues();
    // Your own lobby card, the same shape Valvet's Riot lobby read hands
    // over when the Riot Client is signed in.
    const selfCard = (acct, extra) => Object.assign({
      name: acct.name, tag: acct.tag, puuid: "sim-lol-self", state: "Online", product: "riot",
      you: true, owner: true, level: acct.level || 212, rank: "Platinum II · 64 LP", partySize: 1,
    }, extra || {});
    const lobbyMate = (f, partySize) => Object.assign({}, f, { partySize, owner: false, you: false });
    const common = {
      you, history: hist, stats, queues, friends, friendsOnline: 7, party: [selfCard(you)], level: 212, riotClient: true,
      presenceAt: new Date().toISOString(), presenceFresh: false,
      ranked: base.ranked && base.ranked.entries && base.ranked.entries.length ? base.ranked : { entries: [{ queue: "RANKED_SOLO_5x5", label: "Solo/Duo", tier: "PLATINUM", division: "II", lp: 64, wins: 41, losses: 33, winRate: 55, hotStreak: true }], topQueue: "RANKED_SOLO_5x5", topTier: "PLATINUM", topDivision: "II", topLp: 64, peakTier: "DIAMOND", peakDivision: "IV" },
      masteries: [{ championId: 103, champion: "Ahri", level: 9, points: 184300, grade: "S+" }],
      rivals: [{ key: "puuid:sim-r1", name: "Nemesis", tag: "euw", games: 3, wins: 1, losses: 2, champion: "Yasuo", lastAt: now - 3600e3 }],
      watch: [{ key: "puuid:sim-lol-f1", name: "Kai", tag: "mid", source: "friend", online: true, inGame: true, queue: "ARAM: Mayhem", game: "In game", rank: "Gold II", lp: 42, delta: 21, peakLp: 80, changes: [{ at: now - 300e3, kind: "lp", text: "Gained 21 LP (now 42)", delta: 21 }] }],
      highlights: [{ id: "multi:99001", matchId: 99001, at: now - 3600e3, kind: "multi", title: "Triple kill on Ahri", detail: "Won · 22 min", champion: "Ahri", championId: 103, win: true, score: 45 }],
      records: [{ label: "Most kills in a game", value: "7", detail: "7/4/15", champion: "Ahri", championId: 103 }],
    };
    if (key === "lol-closed") {
      return Object.assign({}, common, { ok: false, riotClient: true, error: "League client is not open", phase: "None", phaseLabel: "None", queue: "", map: "", champSelect: null, game: null, lobby: null, live: null, watch: [], friendsOnline: 2, friends: friends.slice(0, 3).map((f, i) => Object.assign({}, f, i < 2 ? {} : { state: "Offline", product: "riot" })) });
    }
    if (key === "lol-friends") {
      const all = friends.concat([
        { name: "Mobile Mia", tag: "app", puuid: "sim-lol-f9", state: "Mobile", product: "riot", mobile: true, mode: "", rank: "Gold IV · 10 LP", level: 77 },
      ]);
      return Object.assign({}, common, { ok: false, riotClient: true, error: "League client is not open", friends: all, friendsOnline: 8 });
    }
    if (key === "lol-select") {
      return Object.assign({}, common, {
        ok: true, phase: "ChampSelect", phaseLabel: "Champion select", queueId: 2400, queue: "ARAM: Mayhem", gameMode: "KIWI", map: "Howling Abyss", modeLabel: "Mayhem",
        lobby: null, live: null, game: null,
        champSelect: { localCell: 1, timer: 24, myPick: "Ahri", myPickId: 103, locked: false,
          myTeam: [{ champion: "Ahri", championId: 103, name: "SimTester", position: "Mid", local: true, picking: true }, { champion: "", name: "Kai", picking: true }, { champion: "Ornn", championId: 79, name: "Rin" }, { champion: "Ashe", championId: 22, name: "Sol" }, { champion: "Sett", championId: 875, name: "Mika" }],
          enemies: [], bench: ["Ashe", "Lux", "Jinx", "Thresh", "Yasuo"] },
        insights: [{ title: "Best pick: Ahri", detail: "100% wins in 1 saved game", tone: "good" }],
        suggest: [{ championId: 79, champion: "Ornn", reason: "Your team has no tank yet", winRate: 0, games: 0 }, { championId: 103, champion: "Ahri", reason: "Best win rate in your saved games", winRate: 100, games: 1 }],
      });
    }
    if (key === "lol-live") {
      const roster = simRoster();
      const one = roster.filter((p) => p.team === 100).map((p, i) => i === 0 ? Object.assign({}, p, { local: true, kills: 5, deaths: 2, assists: 7, cs: 38, level: 11 }) : p);
      const two = roster.filter((p) => p.team === 200);
      Object.assign(one[0], { rank: "Platinum II", lp: 64, premade: "Party A" });
      Object.assign(one[1], { rank: "Gold II", lp: 42, premade: "Party A" });
      Object.assign(two[0], { rank: "Diamond IV", lp: 12 });
      return Object.assign({}, common, {
        ok: true, phase: "InProgress", phaseLabel: "In game", queueId: 2400, queue: "ARAM: Mayhem", gameMode: "KIWI", map: "Howling Abyss", modeLabel: "Mayhem",
        champSelect: null, lobby: null,
        live: { ok: true, map: "Howling Abyss", mode: "KIWI", aramLike: true, family: "aram", duration: 734, scoreOne: 18, scoreTwo: 12, teamOne: one, teamTwo: two, bench: ["Ashe", "Lux", "Jinx", "Thresh", "Yasuo"],
          events: [{ time: 120, kind: "kill", text: "First blood — SimTester on Ahri" }, { time: 310, kind: "ace", text: "Team ace" }, { time: 620, kind: "kill", text: "Double kill — SimTester on Ahri" }] },
      });
    }
    if (key === "lol-lobby") {
      const inLobby = [friends[0], friends[1]].map((f) => lobbyMate(f, 3));
      inLobby[0] = Object.assign({}, inLobby[0], { state: "In lobby" });
      inLobby[1] = Object.assign({}, inLobby[1], { state: "In lobby" });
      return Object.assign({}, common, {
        party: [selfCard(you, { partySize: 3, state: "In lobby", owner: true, champion: "Ahri" })].concat(inLobby),
        ok: true, phase: "Lobby", phaseLabel: "Lobby", queueId: 2400, queue: "ARAM: Mayhem", gameMode: "KIWI", map: "Howling Abyss", modeLabel: "Mayhem",
        champSelect: null, live: null, game: null,
        lobby: { queue: "ARAM: Mayhem", map: "Howling Abyss", maxSize: 5, isCustom: false,
          members: [{ name: "SimTester", tag: "lol", local: true, level: 212 }, { name: "Kai", tag: "mid", level: 180 }, { name: "Rin", tag: "sup", level: 305 }] },
      });
    }
    if (key === "lol-rift") {
      const one = [["Ahri", 103, 4, 2, 6], ["Ornn", 79, 1, 1, 9], ["Ashe", 22, 6, 1, 5], ["Lux", 99, 3, 3, 8], ["Thresh", 412, 0, 4, 12]]
        .map(([champion, championId, kills, deaths, assists], i) => ({ champion, championId, team: 100, name: i === 0 ? "SimTester" : "Ally " + (i + 1), local: i === 0, kills, deaths, assists, cs: 132 + i * 11, level: 11 - i % 3, position: ["Mid", "Top", "Bot", "Mid", "Support"][i] }));
      const two = [["Yasuo", 157, 3, 4, 2], ["Garen", 86, 2, 3, 1], ["Jinx", 222, 5, 3, 3], ["Akali", 84, 1, 4, 4], ["Nautilus", 111, 0, 5, 6]]
        .map(([champion, championId, kills, deaths, assists], i) => ({ champion, championId, team: 200, name: "Enemy " + (i + 1), local: false, kills, deaths, assists, cs: 118 + i * 9, level: 10 - i % 2, position: ["Mid", "Top", "Bot", "Mid", "Support"][i] }));
      return Object.assign({}, common, {
        ok: true, phase: "InProgress", phaseLabel: "In game", queueId: 420, queue: "Ranked Solo/Duo", gameMode: "CLASSIC", map: "Summoner's Rift", modeLabel: "Ranked Solo/Duo",
        champSelect: null, lobby: null, game: null,
        live: { ok: true, map: "Summoner's Rift", mode: "CLASSIC", family: "rift", duration: 1284, scoreOne: 17, scoreTwo: 11, teamOne: one, teamTwo: two,
          events: [{ time: 62, kind: "firstBlood", text: "First blood — SimTester on Ahri" }, { time: 380, kind: "dragon", text: "Infernal dragon — your team" }, { time: 760, kind: "tower", text: "Tower taken — mid lane" }, { time: 1180, kind: "baron", text: "Baron Nashor — enemy team" }] },
      });
    }
    if (key === "lol-arena") {
      const pair = (names, team, base) => names.map(([champion, championId], i) => ({ champion, championId, team, name: i === 0 && team === 100 ? "SimTester" : "Player " + (team === 100 ? "A" : "B") + (i + 1), local: team === 100 && i === 0, kills: base + i, deaths: 2 - i, assists: 1 + i, cs: 0, level: 9 + i, position: "" }));
      return Object.assign({}, common, {
        ok: true, phase: "InProgress", phaseLabel: "In game", queueId: 1750, queue: "Arena", gameMode: "ARENA", map: "The Arena", modeLabel: "Arena",
        champSelect: null, lobby: null, game: null,
        live: { ok: true, map: "The Arena", mode: "ARENA", family: "arena", arena: true, duration: 512, scoreOne: 2, scoreTwo: 1, teamOne: pair([["Ahri", 103], ["Ornn", 79]], 100, 4), teamTwo: pair([["Yasuo", 157], ["Jinx", 222]], 200, 3),
          events: [{ time: 95, kind: "kill", text: "Round 1 — won" }, { time: 240, kind: "kill", text: "Round 2 — lost" }, { time: 420, kind: "ace", text: "Round 3 — won" }] },
      });
    }
    if (key === "lol-reconnect") {
      const one = [["Ahri", 103], ["Ornn", 79]].map(([champion, championId], i) => ({ champion, championId, team: 100, name: i === 0 ? "SimTester" : "Ally 2", local: i === 0, level: 1, kills: 0, deaths: 0, assists: 0, cs: 0 }));
      const two = [["Yasuo", 157], ["Jinx", 222]].map(([champion, championId], i) => ({ champion, championId, team: 200, name: "Enemy " + (i + 1), level: 1, kills: 0, deaths: 0, assists: 0, cs: 0 }));
      return Object.assign({}, common, {
        ok: true, phase: "Reconnect", phaseLabel: "Reconnecting", queueId: 420, queue: "Ranked Solo/Duo", gameMode: "CLASSIC", map: "Summoner's Rift", modeLabel: "Ranked Solo/Duo",
        champSelect: null, lobby: null, live: null, game: { teamOne: one, teamTwo: two },
      });
    }
    if (key === "lol-new") {
      const fresh = { name: "Fresh", tag: "new", level: 12, summoner: "Fresh", icon: 0 };
      return Object.assign({}, common, {
        party: [selfCard(fresh, { rank: "", level: 12, partySize: 1 })],
        ok: true, you: fresh, history: [], friendsOnline: 1, friends: friends.slice(0, 2),
        stats: { games: 0, wins: 0, winRate: 0, kda: 0, form: "", streak: "", streakN: 0, champions: [], modes: [] },
        ranked: { entries: [], topQueue: "", topTier: "", topDivision: "", topLp: 0 },
        masteries: [], rivals: [], highlights: [], records: [], watch: [], lpLog: [],
        phase: "None", phaseLabel: "None", queue: "", map: "", modeLabel: "", champSelect: null, lobby: null, live: null, game: null,
      });
    }
    if (key === "lol-climb") {
      return Object.assign({}, common, {
        party: [selfCard(you, { rank: "Diamond I · 97 LP" })],
        ok: true, you: Object.assign({}, you, { icon: 29 }),
        ranked: { entries: [
          { queue: "RANKED_SOLO_5x5", label: "Solo/Duo", tier: "DIAMOND", division: "I", lp: 97, wins: 88, losses: 60, winRate: 59, hotStreak: true, series: "2–1" },
          { queue: "RANKED_FLEX_SR", label: "Flex 5v5", tier: "EMERALD", division: "III", lp: 40, wins: 22, losses: 18, winRate: 55 },
        ], topQueue: "RANKED_SOLO_5x5", topTier: "DIAMOND", topDivision: "I", topLp: 97, peakTier: "MASTER", peakDivision: "II" },
        masteries: [
          { championId: 103, champion: "Ahri", level: 14, points: 812400, grade: "S+" },
          { championId: 79, champion: "Ornn", level: 10, points: 245900, grade: "S" },
          { championId: 22, champion: "Ashe", level: 7, points: 96200, grade: "A" },
        ],
        lpLog: [
          { at: now - 1800e3, delta: 21, tier: "DIAMOND", division: "I", label: "Solo/Duo" },
          { at: now - 5400e3, delta: 19, tier: "DIAMOND", division: "I", label: "Solo/Duo" },
          { at: now - 9000e3, delta: -18, tier: "DIAMOND", division: "I", label: "Solo/Duo" },
        ],
        phase: "None", phaseLabel: "None", queue: "", map: "", modeLabel: "", champSelect: null, lobby: null, live: null, game: null,
      });
    }
    return Object.assign({}, common, {
      ok: true, phase: "Lobby", phaseLabel: "In queue", queueId: 450, queue: "ARAM", gameMode: "ARAM", map: "Howling Abyss", modeLabel: "ARAM",
      champSelect: null, live: null, game: null, lobby: { queue: "ARAM", map: "Howling Abyss", maxSize: 5, members: [{ name: "SimTester", tag: "lol", local: true, level: 212 }] },
    });
  }
  function startSim(key) {
    if (!key) return;
    if (typeof window.devSimStop === "function") { try { window.devSimStop(); } catch (e) {} }
    simKey = key;
    simState = lolSimState(key);
    sig = "";
    const deckEl = document.getElementById("sim-deck");
    if (deckEl) deckEl.querySelectorAll("button[data-sim]").forEach((b) => b.classList.toggle("on", b.dataset.sim === key));
    const exit = document.getElementById("sim-exit"); if (exit) exit.hidden = false;
    const pause = document.getElementById("sim-pause"); if (pause) pause.hidden = true;
    const step = document.getElementById("sim-step"); if (step) step.hidden = true;
    const status = document.getElementById("sim-status");
    if (status) status.textContent = "Lolvet simulator running (" + key.replace(/^lol-/, "") + "). Nothing is sent to Riot. Exit the simulator to return to your real League client.";
    if (isLol()) { show(tab); refresh(true); } else paint(true);
  }
  function stopSim(silent) {
    if (!simKey && !simState) return;
    simKey = ""; simState = null; sig = "";
    const deckEl = document.getElementById("sim-deck");
    if (deckEl) deckEl.querySelectorAll("button[data-sim]").forEach((b) => b.classList.remove("on"));
    const exit = document.getElementById("sim-exit"); if (exit) exit.hidden = true;
    const status = document.getElementById("sim-status");
    if (status && !silent) status.textContent = "";
    if (isLol()) { paint(true); refresh(true); }
  }
  function bindLolSims() {
    const grid = document.getElementById("lol-sim-grid");
    if (grid && !grid.dataset.bound) {
      grid.dataset.bound = "1";
      grid.addEventListener("click", (event) => {
        const btn = event.target.closest("button[data-sim]");
        if (!btn) return;
        const key = btn.dataset.sim || "";
        if (key.indexOf("lol-") !== 0) return;
        if (simKey === key) { stopSim(false); return; }
        startSim(key);
      });
    }
    const deck = document.getElementById("sim-deck");
    if (deck && !deck.dataset.lolBound) {
      deck.dataset.lolBound = "1";
      deck.addEventListener("click", (event) => {
        const btn = event.target.closest("button[data-sim]");
        if (!btn) return;
        if (String(btn.dataset.sim || "").indexOf("lol-") !== 0) stopSim(true);
      });
    }
    const exit = document.getElementById("sim-exit");
    if (exit && !exit.dataset.lolBound) {
      exit.dataset.lolBound = "1";
      exit.addEventListener("click", () => stopSim(false));
    }
  }

  // Exposed for probes and for the command palette.
  // ---------- Valvet pages in League mode: data routing ----------
  // Valvet's own pages ask for the Valorant endpoints. While League mode is on
  // the same requests go to the League equivalents so the pages and painters
  // stay untouched, and Valvet's saved page caches are kept under their own
  // keys so the two games never show each other's data.
  window.valvetIsLol = isLol;
  // The games picked on first open (or in Settings > Look > Change games):
  // "both" brings the Valvet/LOLVET switch back; "val" or "lol" hides it and
  // locks the app to that game (data-games CSS + init()).
  window.valvetApplyGames = function (pick) {
    const one = pick === "val" || pick === "lol";
    document.body.setAttribute("data-games", one ? pick : "both");
    if (pick === "lol" && !isLol()) apply(true);
    else if (pick === "val" && isLol()) apply(false);
  };
  // Valvet's wallet painter asks this while League mode is on, so its store
  // polling never overwrites the LP activity with VP.
  window.__lolPaintWatchActivity = function () { try { lolWatchActivity(snap()); } catch (e) {} };
  window.valvetChampionNames = function () {
    const list = champBook && Array.isArray(champBook.champions) ? champBook.champions.map((c) => c.name).filter(Boolean) : [];
    if (!list.length && !champBookBusy) loadChampBook(false);
    return list;
  };
  const LOL_API = {
    "/api/news": "/api/league/news", "/api/patches": "/api/league/patches", "/api/patch": "/api/league/patch",
    "/api/esports": "/api/league/esports", "/api/agents": "/api/league/agents",
    "/api/loadout": "/api/league/loadout",
  };
  const baseFetch = typeof window.fetch === "function" ? window.fetch.bind(window) : null;
  function lolJson(obj) {
    return new Response(JSON.stringify(obj), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  // The League calling card: who you are, your level and current ranked standing.
  function lolCard() {
    const s = snap();
    const you = s.you || {};
    const top = ((s.ranked || {}).entries || [])[0] || {};
    const tier = top.tier ? String(top.tier).charAt(0) + String(top.tier).slice(1).toLowerCase() : "";
    const title = top.tier ? [tier, top.division, num(top.lp, 0) + " LP"].filter(Boolean).join(" ") : ((s.ok || s.stale) ? "Unranked" : "League client closed");
    return { name: you.name || "", tag: you.tag || "", level: num(you.level, 0), title, kc: 0, card: "", border: "" };
  }
  if (baseFetch) {
    window.fetch = function (input, init) {
      if (!isLol()) return baseFetch(input, init);
      try {
        const raw = typeof input === "string" ? input : (input && input.url) || "";
        if (raw.startsWith("/api/")) {
          const cut = raw.indexOf("?");
          const path = cut < 0 ? raw : raw.slice(0, cut);
          const query = cut < 0 ? "" : raw.slice(cut + 1);
          if (path === "/api/card") return Promise.resolve(lolJson(lolCard()));
          if (path === "/api/profile") return Promise.resolve(lolJson(Object.assign({ league: true }, lolCard())));
          if (path === "/api/history") {
            let rows = lolHistoryRows(snap());
            const qm = /(?:^|&)queue=([^&]*)/.exec(query);
            if (qm && qm[1]) {
              const want = decodeURIComponent(qm[1]).toLowerCase();
              rows = rows.filter((r) => String(r.map || "").toLowerCase() === want);
            }
            return Promise.resolve(lolJson({ matches: rows, league: true }));
          }
          const mapped = LOL_API[path];
          if (mapped) {
            let q = query;
            if (path === "/api/patch") {
              // Valvet opens a patch by URL path; the League reader takes the full Riot URL.
              const m = /(?:^|&)id=([^&]*)/.exec(query) || /(?:^|&)path=([^&]*)/.exec(query);
              q = "id=" + (m ? m[1] : "");
            }
            return baseFetch(mapped + (q ? "?" + q : ""), init);
          }
        }
      } catch (e) {}
      return baseFetch(input, init);
    };
  }
  // Saved page caches: "valvet-cache-*" and the patch picker's "valvet-my-agents"
  // are stored under a League key while League mode is on.
  function lolKey(key) {
    if (typeof key !== "string" || !isLol()) return key;
    if (key.startsWith("valvet-cache-") || key === "valvet-my-agents") return "lol-" + key;
    return key;
  }
  try {
    const proto = window.Storage && window.Storage.prototype;
    if (proto && !proto.__lolKeyed) {
      const getItem = proto.getItem, setItem = proto.setItem, removeItem = proto.removeItem;
      const mine = (self) => { try { return self === window.localStorage; } catch (e) { return false; } };
      proto.getItem = function (k) { return getItem.call(this, mine(this) ? lolKey(k) : k); };
      proto.setItem = function (k, v) { return setItem.call(this, mine(this) ? lolKey(k) : k, v); };
      proto.removeItem = function (k) { return removeItem.call(this, mine(this) ? lolKey(k) : k); };
      proto.__lolKeyed = true;
    }
  } catch (e) {}

  window.LOLVET = {
    active: isLol,
    set: (on) => apply(!!on),
    show,
    refresh: () => refresh(true),
    snapshot: snap,
    tab: () => tab,
    sim: (key) => { if (key) startSim(key); else stopSim(false); },
    simKey: () => simKey,
  };
})();
