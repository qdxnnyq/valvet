// Polish: small finishing touches layered over the live board, the sidebar and
// saved games. Everything here adds its own elements and reads shared state;
// it never rewrites the board, party or history markup owned by other files.

const POLISH_BELL_SEEN = "valvet-bell-seen";

function polishTry(fn, fallback) {
  try { return fn(); } catch (error) { return fallback; }
}

function polishRealAgent(agent) {
  const name = String(agent || "").trim();
  return name && !/^(picking|locked|hidden|unknown|none)$/i.test(name) ? name : "";
}

// ---------- Agent-lock takeover ----------
// A short, non-blocking banner that confirms your lock, who you are queued
// with, and which agents the other side has shown so far.
let polishLockKey = "";
let polishLockHideAt = 0;

function polishTakeover(state) {
  const pane = document.getElementById("pane-live");
  if (!pane) return;
  let box = document.getElementById("lock-takeover");
  if (!box) {
    box = el("div", "lock-takeover");
    box.id = "lock-takeover";
    box.setAttribute("role", "status");
    box.hidden = true;
    pane.append(box);
  }
  const players = (state && state.players) || [];
  const you = players.find((player) => player && player.you);
  const agent = state && state.phase === "Agent select" && you ? polishRealAgent(you.agent) : "";
  if (!agent) {
    if (Date.now() > polishLockHideAt) box.hidden = true;
    if (!agent) polishLockKey = "";
    return;
  }
  const key = [agent, state.map || "", you.team || ""].join("|");
  if (key !== polishLockKey) {
    polishLockKey = key;
    polishLockHideAt = Date.now() + 5200;
    box.replaceChildren();
    const art = document.createElement("img");
    art.alt = "";
    art.src = agentArt(agent);
    art.onerror = () => art.remove();
    const copy = el("div", "lock-copy");
    copy.append(el("div", "eyebrow", "Locked in · " + (mapName(state.map || "") || state.map || "Agent select")));
    copy.append(el("b", null, agent));
    const role = typeof studioRole === "function" ? studioRole(agent) : "";
    const mates = players.filter((player) => player && !player.you && you && player.team === you.team && polishRealAgent(player.agent));
    const foes = players.filter((player) => player && !player.you && you && player.team && player.team !== you.team && polishRealAgent(player.agent));
    const bits = [];
    if (role) bits.push(role);
    if (mates.length) bits.push("With " + mates.map((player) => player.agent).join(", "));
    if (bits.length) copy.append(el("span", "lock-role", bits.join(" · ")));
    if (foes.length) copy.append(el("span", "lock-foes", "Up against: " + [...new Set(foes.map((player) => player.agent))].join(", ")));
    else copy.append(el("span", "lock-foes", "Enemy agents show up here once they lock."));
    box.append(art, copy);
    box.hidden = false;
  }
  if (Date.now() > polishLockHideAt) box.hidden = true;
}

// ---------- Activity bell ----------
function polishBellSeen() {
  const saved = localStorage.getItem(POLISH_BELL_SEEN);
  if (saved != null && saved !== "") return saved;
  const now = String(Date.now());
  localStorage.setItem(POLISH_BELL_SEEN, now);
  return now;
}

// The bell is only for social and store hits: name changes, unfriends,
// Watch-list games and wishlist skins showing up in the store. Saved games and
// rank updates are not notifications.
function polishBellWhen(value) {
  if (value == null || value === "") return 0;
  if (typeof value === "number") return value > 0 && value < 1e12 ? value * 1000 : value;
  const at = new Date(value).getTime();
  return Number.isNaN(at) ? 0 : at;
}

function polishBellWishEvents() {
  try {
    const rows = JSON.parse(localStorage.getItem("valvet-bell-wish") || "[]");
    return Array.isArray(rows) ? rows : [];
  } catch (e) { return []; }
}

function polishBellPushWish(names) {
  const clean = (Array.isArray(names) ? names : []).map((name) => String(name || "").trim()).filter(Boolean);
  if (!clean.length) return;
  const rows = polishBellWishEvents();
  rows.unshift({ when: Date.now(), names: clean.slice(0, 8) });
  try { localStorage.setItem("valvet-bell-wish", JSON.stringify(rows.slice(0, 20))); } catch (e) {}
  polishTry(polishBellPaint);
}

function polishBellItems(since) {
  const seen = Number(since || 0);
  const out = [];
  const social = window.__valvetSocial || {};
  for (const item of social.renames || []) {
    const when = polishBellWhen(item.when);
    if (!when || when <= seen) continue;
    const from = (item.from || "Player") + (item.fromTag ? "#" + item.fromTag : "");
    const to = (item.to || "Player") + (item.toTag ? "#" + item.toTag : "");
    out.push({
      when,
      title: from + " → " + to,
      sub: "Name change · " + fmtDate(new Date(when), { month: "short", day: "numeric" }),
      go: () => { setTab("alerts", true); },
    });
  }
  for (const item of social.unfriends || []) {
    const when = polishBellWhen(item.when);
    if (!when || when <= seen) continue;
    const who = (item.name || "Player") + (item.tag ? "#" + item.tag : "");
    out.push({
      when,
      title: who + " is no longer a friend",
      sub: "Unfriended · " + fmtDate(new Date(when), { month: "short", day: "numeric" }),
      go: () => { setTab("alerts", true); },
    });
  }
  let hits = {};
  try { hits = traceBook() || {}; } catch (e) { hits = {}; }
  for (const key of Object.keys(hits)) {
    const hit = hits[key] || {};
    const when = Number(hit.at) || 0;
    if (!when || when <= seen) continue;
    const map = hit.map ? ((typeof mapName === "function" && mapName(hit.map)) || hit.map) : "";
    out.push({
      when,
      title: (hit.name || key) + " finished a game",
      sub: ["Watch list", map].filter(Boolean).join(" · "),
      go: () => { setTab("alerts", true); },
    });
  }
  for (const event of polishBellWishEvents()) {
    const when = Number(event.when) || 0;
    if (!when || when <= seen) continue;
    const names = Array.isArray(event.names) ? event.names : [];
    if (!names.length) continue;
    out.push({
      when,
      title: "Wishlist skin in the store",
      sub: names.slice(0, 3).join(", ") + (names.length > 3 ? " +" + (names.length - 3) + " more" : ""),
      go: () => { setTab("store", true); },
    });
  }
  return out.sort((a, b) => b.when - a.when).slice(0, 14);
}

function polishBellPaint() {
  const dot = document.querySelector("#bell .bell-dot");
  if (!dot) return;
  const count = polishBellItems(polishBellSeen()).length;
  dot.textContent = count > 9 ? "9+" : String(count);
  dot.hidden = !count;
  const bell = document.getElementById("bell");
  if (bell) bell.setAttribute("aria-label", count ? "Recent activity, " + count + " new" : "Recent activity");
}

function polishBellClose() {
  const pop = document.getElementById("bell-pop");
  if (pop) pop.hidden = true;
}

function polishBellOpen() {
  const bell = document.getElementById("bell");
  const host = document.querySelector("aside .side-top") || document.getElementById("you");
  if (!bell || !host) return;
  let pop = document.getElementById("bell-pop");
  const items = polishBellItems(polishBellSeen());
  localStorage.setItem(POLISH_BELL_SEEN, String(Date.now()));
  if (!pop) {
    pop = el("div", "bell-pop");
    pop.id = "bell-pop";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "Recent activity");
    document.body.append(pop);
  }
  pop.replaceChildren();
  const head = el("div", "bell-head");
  head.append(el("b", null, "Recent activity"));
  const close = el("button", "tiny", "Close");
  close.type = "button";
  close.onclick = polishBellClose;
  head.append(close);
  pop.append(head);
  if (!items.length) {
    pop.append(el("p", "sub bell-empty", "Nothing new yet. Name changes, unfriends, Watch-list games and wishlist hits show up here while Valvet is open."));
  } else {
    const list = el("div", "bell-list");
    for (const item of items) {
      const row = el("button", "bell-item");
      row.type = "button";
      row.append(el("b", null, item.title), el("span", "sub", item.sub));
      row.onclick = () => { polishBellClose(); item.go(); };
      list.append(row);
    }
    pop.append(list);
  }
  const rect = (bell || host).getBoundingClientRect();
  pop.style.top = Math.round(rect.bottom + 8) + "px";
  pop.hidden = false;
  polishBellPaint();
}

function polishBellInit() {
  const host = document.querySelector("aside .side-top") || document.getElementById("you");
  if (!host || document.getElementById("bell")) return;
  const bell = el("button", "side-icon bell");
  bell.id = "bell";
  bell.type = "button";
  bell.title = "Recent activity";
  bell.setAttribute("aria-label", "Recent activity");
  bell.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M12 22a2.4 2.4 0 0 0 2.3-1.7h-4.6A2.4 2.4 0 0 0 12 22Zm7-6V10a7 7 0 0 0-5.2-6.8V2.8a1.8 1.8 0 1 0-3.6 0v.4A7 7 0 0 0 5 10v6l-1.6 1.6a1 1 0 0 0 .7 1.7h15.8a1 1 0 0 0 .7-1.7L19 16Z"/></svg>';
  bell.append(el("i", "bell-dot"));
  bell.onclick = (event) => {
    event.stopPropagation();
    const pop = document.getElementById("bell-pop");
    if (pop && !pop.hidden) polishBellClose();
    else polishBellOpen();
  };
  host.append(bell);
  document.addEventListener("click", (event) => {
    const pop = document.getElementById("bell-pop");
    if (pop && !pop.hidden && !pop.contains(event.target) && event.target !== bell) polishBellClose();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") polishBellClose(); });
  polishBellPaint();
}

// ---------- Tilt nudge ----------
// Three losses in a row today: one calm line under the today bar, easy to hide.
function polishTilt() {
  const today = document.getElementById("today");
  if (!today) return;
  const start = dayStart(Date.now());
  const losses = (history || []).filter((match) => {
    const won = resultOf(match);
    return (won === true || won === false) && matchStart(match) >= start;
  }).sort((a, b) => matchStart(b) - matchStart(a));
  const streak = losses.length >= 3 && losses.slice(0, 3).every((match) => resultOf(match) === false);
  let note = document.getElementById("tilt-note");
  if (!streak) {
    if (note) note.remove();
    return;
  }
  const total = losses.filter((match) => resultOf(match) === false).length;
  const key = studioDayKey(Date.now()) + ":" + total;
  if (!note) {
    note = el("div", "tilt-note");
    note.id = "tilt-note";
    note.setAttribute("role", "status");
    const text = el("span", null, "Three losses in a row today. Stand up, stretch, grab some water — queue again when you are ready.");
    const hide = el("button", "tiny", "Hide for now");
    hide.type = "button";
    hide.onclick = () => { localStorage.setItem("valvet-tilt-off", key); note.hidden = true; };
    note.append(text, hide);
    today.append(note);
  }
  note.hidden = localStorage.getItem("valvet-tilt-off") === key;
}

// ---------- Sidebar mini-rail ----------
const POLISH_RAIL_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="3.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9.4 4.5v15" stroke="currentColor" stroke-width="1.7"/><path class="rail-chev" d="M16 9.4 13.4 12 16 14.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function polishRailApply() {
  const on = localStorage.getItem("valvet-rail") === "on";
  document.body.classList.toggle("rail", on);
  const btn = document.getElementById("rail-toggle");
  if (btn) {
    const label = on ? "Expand sidebar" : "Collapse sidebar";
    if (!btn.querySelector("svg")) btn.innerHTML = POLISH_RAIL_ICON;
    btn.title = label;
    btn.setAttribute("aria-label", label);
    btn.setAttribute("aria-expanded", on ? "false" : "true");
  }
}

function polishRailInit() {
  const meta = document.querySelector(".side-foot .side-meta");
  if (!meta || document.getElementById("rail-toggle")) return;
  const MINI = { live: "Lv", friends: "Fr", history: "Hi", session: "Se", seen: "Sn", store: "St", esports: "Es", loadout: "Co", agents: "Ag", profile: "Pr", pass: "Pa", records: "Re", maps: "Ma", lineups: "Li", deaths: "Sp", clutches: "Cl", highlights: "Hl", queues: "Qu", coach: "Ch", rivals: "Ri", team: "Pm", news: "Ne", alerts: "Wa", crosshairs: "Xh", game: "Ga", settings: "Set" };
  const nav = document.querySelector("aside nav.nav");
  if (nav) {
    for (const button of nav.querySelectorAll("button[id^='tab-']")) {
      const label = (button.textContent || "").trim();
      if (!button.title) button.title = label;
      button.dataset.mini = MINI[button.id.replace("tab-", "")] || label.slice(0, 3);
    }
  }
  const settingsTab = document.getElementById("tab-settings");
  if (settingsTab) { if (!settingsTab.title) settingsTab.title = (settingsTab.textContent || "Settings").trim(); settingsTab.dataset.mini = "Set"; }
  const btn = el("button", "rail-toggle");
  btn.id = "rail-toggle";
  btn.type = "button";
  btn.innerHTML = POLISH_RAIL_ICON;
  btn.title = "Collapse sidebar";
  btn.setAttribute("aria-label", "Collapse sidebar");
  btn.onclick = () => {
    localStorage.setItem("valvet-rail", localStorage.getItem("valvet-rail") === "on" ? "off" : "on");
    polishRailApply();
  };
  meta.prepend(btn);
  polishRailApply();
}

// ---------- Motion preview ----------
function polishMotionPreviewInit() {
  const shape = document.getElementById("sample-shape");
  if (!shape || document.getElementById("motion-preview")) return;
  const demo = el("div", "motion-demo");
  demo.id = "motion-demo";
  demo.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 4; i += 1) demo.append(el("i"));
  const btn = el("button", "tiny", "Preview motion");
  btn.id = "motion-preview";
  btn.type = "button";
  btn.onclick = () => {
    demo.classList.remove("run");
    void demo.offsetWidth;
    demo.classList.add("run");
  };
  shape.parentNode.insertBefore(demo, shape.nextSibling);
  demo.after(btn);
}

// ---------- Tick ----------
function polishTick() {
  const state = typeof latestState !== "undefined" && latestState ? latestState : null;
  polishTry(() => polishTakeover(state));
  polishTry(polishTilt);
  if (!polishTick.tick || Date.now() - polishTick.tick > 4000) {
    polishTick.tick = Date.now();
    polishTry(polishBellPaint);
  }
}

function polishInit() {
  polishTry(polishBellInit);
  polishTry(polishRailInit);
  polishTry(polishMotionPreviewInit);
  polishTick();
  setInterval(() => polishTry(polishTick), 1200);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", polishInit);
else polishInit();
