// More small upgrades: keyboard tab jumps, an MVP marker on the live board,
// extra history smart views (see extras.js), and a copyable system report.
// Like 10-polish.js this only adds its own elements and reads shared state.

function moreTry(fn, fallback) {
  try { return fn(); } catch (error) { return fallback; }
}

function polishToast(text) {
  let box = document.getElementById("polish-toast");
  if (!box) {
    box = el("div", "polish-toast");
    box.id = "polish-toast";
    box.setAttribute("role", "status");
    document.body.append(box);
  }
  box.textContent = text;
  box.classList.remove("show");
  void box.offsetWidth;
  box.classList.add("show");
  clearTimeout(polishToast.timer);
  polishToast.timer = setTimeout(() => box.classList.remove("show"), 2400);
}

// ---------- Alt+1..9 jumps between the visible sidebar pages ----------
function moreTabJumpsInit() {
  document.addEventListener("keydown", (event) => {
    const digit = typeof keysDigit === "function" ? keysDigit(event) : 0;
    if (!digit) return;
    const node = event.target;
    if (node && (node.tagName === "INPUT" || node.tagName === "TEXTAREA" || node.tagName === "SELECT" || node.isContentEditable)) return;
    const buttons = [...document.querySelectorAll("aside nav button[id^='tab-']")].filter((btn) => !btn.hidden && btn.offsetParent !== null);
    const target = buttons[digit - 1];
    if (!target) return;
    event.preventDefault();
    target.click();
  });
  const list = document.querySelector("#shortcuts .shortcut-list");
  if (list && !list.querySelector("[data-more-keys]")) {
    const row = document.createElement("div");
    row.dataset.moreKeys = "1";
    row.dataset.keyId = "tabs";
    row.innerHTML = "<dt><kbd>Alt</kbd> <kbd>1</kbd>–<kbd>9</kbd></dt><dd>Jump straight to the 1st–9th page in the sidebar</dd>";
    const anchor = list.querySelector("div");
    if (anchor) list.insertBefore(row, anchor.nextSibling); else list.append(row);
  }
}

// ---------- MVP marker on the live board ----------
// The board is redrawn by other files, so this watches it and only adds a
// class to the row of the player with the most kills while a game is running.
function moreMvpMark() {
  const board = document.getElementById("board");
  const state = typeof latestState !== "undefined" && latestState ? latestState : null;
  if (!board) return;
  const rows = [...board.querySelectorAll(".row")];
  if (!rows.length) return;
  const live = !!(state && state.phase === "In game");
  let best = null;
  if (live) {
    for (const player of state.players || []) {
      if (!player || !player.name) continue;
      const kills = Number(String(player.kills || "").replace(/[^0-9.-]/g, ""));
      if (!Number.isFinite(kills) || kills <= 0) continue;
      if (!best || kills > best.kills) best = { player, kills };
    }
  }
  for (const row of rows) {
    const hit = !!(best && String(row.textContent || "").includes(best.player.name) && !row.classList.contains("self"));
    if (hit) {
      if (!row.classList.contains("mvp")) {
        row.classList.add("mvp");
        row.dataset.mvpName = best.player.name;
      }
    } else if (row.classList.contains("mvp") && row.dataset.mvpName === (best && best.player.name || "")) {
      row.classList.remove("mvp");
      row.dataset.mvpName = "";
    } else if (!hit && row.classList.contains("mvp") && !row.dataset.mvpName) {
      row.classList.remove("mvp");
    }
  }
}

function moreMvpInit() {
  const board = document.getElementById("board");
  if (!board || board.dataset.mvpWatch === "1") return;
  board.dataset.mvpWatch = "1";
  const run = () => moreTry(moreMvpMark);
  new MutationObserver(run).observe(board, { childList: true, subtree: true });
  setInterval(run, 1500);
}

// ---------- System report ----------
function moreSystemReport() {
  const state = typeof latestState !== "undefined" && latestState ? latestState : null;
  const saved = typeof history !== "undefined" && Array.isArray(history) ? history : [];
  const times = saved.map((match) => matchStart(match)).filter((when) => when > 0).sort((a, b) => a - b);
  const points = typeof rrPoints !== "undefined" && Array.isArray(rrPoints) ? rrPoints : [];
  let keys = 0;
  moreTry(() => { for (let i = 0; i < localStorage.length; i += 1) { if (String(localStorage.key(i)).startsWith("valvet-")) keys += 1; } });
  let theme = "";
  moreTry(() => { const t = JSON.parse(localStorage.getItem("valvet-colours") || "null"); if (t) theme = [t.bg, t.panel, t.accent, t.you, t.enemy].join(" "); });
  const diag = (document.getElementById("set-live-diagnostics") || {}).textContent || "";
  const lines = [
    "Valvet system report",
    "Version: " + (document.title || "").replace(/^Valvet\s*/, ""),
    "Captured: " + new Date().toISOString(),
    "Window: " + window.innerWidth + "x" + window.innerHeight + " @ " + (window.devicePixelRatio || 1) + "x",
    "Screen: " + ((window.screen && (screen.width + "x" + screen.height)) || "?"),
    "Platform: " + navigator.platform + " · " + navigator.userAgent,
    "Saved matches: " + saved.length + (times.length ? " (first " + new Date(times[0]).toISOString().slice(0, 10) + ", last " + new Date(times[times.length - 1]).toISOString().slice(0, 10) + ")" : ""),
    "Rank points stored: " + points.length,
    "Local Valvet keys: " + keys,
    "Theme: " + (theme || "default"),
    "Motion: " + ((document.body.dataset.motion) || "full") + " · Corners: " + ((document.body.dataset.corners) || "soft") + " · Rail: " + (document.body.classList.contains("rail") ? "on" : "off"),
    "Live: " + (state ? [state.phase || "?", state.map || "", state.ok === false ? "client not reachable" : "client ok"].filter(Boolean).join(" · ") : "no state yet"),
    "Diagnostics: " + (diag.trim() || "not read yet"),
  ];
  return lines.join("\n");
}

function moreCopyReport() {
  const text = moreSystemReport();
  const done = () => polishToast("System report copied");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => polishToast("Couldn't copy the report"));
  } else {
    polishToast("Clipboard is not available");
  }
  return text;
}

function moreReportButtonInit() {
  const diag = document.getElementById("set-live-diagnostics");
  if (!diag || document.getElementById("copy-report")) return;
  const card = diag.closest(".set-card") || diag.parentNode;
  const row = el("div", "set-actions more-report");
  const btn = el("button", "tiny", "Copy system report");
  btn.id = "copy-report";
  btn.type = "button";
  btn.onclick = moreCopyReport;
  row.append(btn);
  card.append(row);
}

function moreKeysHelp() {
  // A tiny hint of the tab-jump keys under the sidebar version chip.
  if (document.querySelector("#shortcuts .shortcut-list [data-more-keys]")) return true;
  return false;
}

function moreTick() {
  if (moreKeysHelp()) return;
  const list = document.querySelector("#shortcuts .shortcut-list");
  if (!list) return;
  list.querySelectorAll("[data-more-keys]").forEach((node) => node.remove());
}


// ---------- Result moments on the last-game card ----------
// Adds a streak line and small badges (ace, clutch, shutout) to the compact card.
// The card itself is painted elsewhere; this only appends its own row.
function morePostFlair() {
  const post = document.getElementById("post");
  if (!post || post.hidden) return;
  let row = post.querySelector(".post-flair");
  const card = typeof postCard !== "undefined" ? postCard : null;
  const sig = card ? [card.won, card.score, (card.rounds || []).length, card.mvp ? 1 : 0, card.svp ? 1 : 0].join("|") : "";
  if (!card || (card.won !== true && card.won !== false)) { if (row) row.remove(); return; }
  const ended = (history || []).filter((match) => resultOf(match) === true || resultOf(match) === false).sort((a, b) => matchStart(b) - matchStart(a));
  let run = 0;
  const first = ended.length ? ended[0].won : null;
  for (const match of ended) { if (match.won === first) run += 1; else break; }
  const badges = [];
  if (card.mvp) badges.push({ key: "mvp", text: "MVP" });
  else if (card.svp) badges.push({ key: "svp", text: "SVP" });
  const rounds = card.rounds || [];
  let aces = 0, clutches = 0;
  const youId = String(card.puuid || "").toLowerCase();
  for (const round of rounds) {
    if (Number(round.vs) > 0 && round.you) clutches += 1;
    if (round.you && (round.ace || round.kills === 5 || Number(round.k) === 5)) aces += 1;
  }
  if (aces) badges.push({ key: "ace", text: aces > 1 ? aces + "× Ace" : "Ace" });
  if (clutches) badges.push({ key: "clutch", text: clutches > 1 ? clutches + "× Clutch" : "Clutch" });
  const loserScore = rounds.length ? Math.min(...rounds.map((r) => Number(r.scoreN == null ? 99 : r.scoreN)).filter((v) => v !== 99)) : 99;
  if (card.won === true && rounds.length === 13) badges.push({ key: "shutout", text: "Clean sweep" });
  if (run >= 2 && card.won === true) badges.push({ key: "streak", text: run + " wins in a row" });
  if (run >= 3 && card.won === false) badges.push({ key: "tilt", text: "Loss streak: " + run });
  if (!badges.length) { if (row) row.remove(); return; }
  if (!row) {
    // Flow the badges inline with the stat pills so the card never grows a
    // second row of its own and pushes the Live pane into scrolling.
    row = el("div", "post-flair");
    const stats = post.querySelector(".post-stats");
    const mid = post.querySelector(".post-mid");
    if (stats) stats.append(row);
    else if (mid) mid.append(row);
    else post.append(row);
  }
  if (row.dataset.sig === sig + badges.map((b) => b.key).join(",")) return;
  row.dataset.sig = sig + badges.map((b) => b.key).join(",");
  row.replaceChildren();
  for (const badge of badges) row.append(el("span", "flair-pill " + badge.key, badge.text));
  void loserScore; void youId;
}

function morePostWatch() {
  const post = document.getElementById("post");
  if (!post || post.dataset.flairWatch === "1") return;
  post.dataset.flairWatch = "1";
  new MutationObserver(() => moreTry(morePostFlair)).observe(post, { attributes: true, attributeFilter: ["hidden", "class"], childList: true });
  moreTry(morePostFlair);
}

function moreInit() {
  moreTry(moreTabJumpsInit);
  moreTry(morePostWatch);
  setInterval(() => moreTry(morePostFlair), 1500);
  moreTry(moreMvpInit);
  moreTry(moreReportButtonInit);
  setInterval(() => moreTry(moreTick), 2000);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", moreInit);
else moreInit();
