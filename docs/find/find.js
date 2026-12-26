/* Valvet Find — no-login looking-for-group board.
   Cards are posted to a public ntfy.sh topic as JSON and read back from its
   message cache. ntfy.sh keeps messages for 12 hours, which is exactly how
   long a card should live. Nothing here needs an account or a server. */
(() => {
  "use strict";

  const TOPIC = "valvet-find-lfg-7k3m9q2x";
  const API = "https://ntfy.sh/" + TOPIC;
  const LIFE_MS = 12 * 3600 * 1000;
  const COOLDOWN_MS = 20 * 1000;
  const POLL_MS = 25 * 1000;
  const MAX_CARDS = 200;

  const GAMES = {
    valorant: {
      name: "Valorant", short: "V",
      modes: ["Competitive", "Unrated", "Swiftplay", "Spike Rush", "Premier", "Deathmatch", "Team Deathmatch"],
    },
    league: {
      name: "League", short: "L",
      modes: ["Ranked Solo/Duo", "Ranked Flex", "Normal Draft", "ARAM", "Arena", "Clash", "Swiftplay"],
    },
  };
  const REGIONS = ["NA", "EUW", "EUNE", "KR", "JP", "BR", "LAN", "LAS", "OCE", "TR", "RU", "SEA", "ME", "Other"];
  const SIZES = { 2: "Duo", 3: "Trio", 4: "4-Stack", 5: "5-Stack" };
  const SEX = ["Woman", "Man", "Non-binary", "Other", "Prefer not to say"];

  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  };
  const readJSON = (key, fallback) => {
    try { const v = JSON.parse(localStorage.getItem(key) || "null"); return v === null ? fallback : v; } catch { return fallback; }
  };
  const writeJSON = (key, val) => { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} };

  const state = {
    game: "valorant",
    cards: [],          // every card from every game, newest first: { id, time, card }
    loaded: false,
    loading: false,
    error: "",
    myIds: new Set(readJSON("valvet-find-mine", [])),
    hidden: new Set(readJSON("valvet-find-hidden", [])),
    q: "",
    region: "",
    size: "",
  };

  /* ───────────── time ───────────── */
  const ago = (ms) => {
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 60) return s <= 5 ? "just now" : s + "s ago";
    const m = Math.round(s / 60);
    if (m < 60) return m + "m ago";
    return Math.round(m / 60) + "h ago";
  };
  const left = (ms) => {
    const h = Math.max(0, (ms + LIFE_MS - Date.now()) / 3600000);
    return h >= 1 ? Math.round(h) + "h left" : Math.max(1, Math.round(h * 60)) + "m left";
  };

  /* ───────────── validation ───────────── */
  const cleanLine = (s, max) => String(s || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  function validCard(c) {
    if (!c || typeof c !== "object" || c.v !== 1) return false;
    if (c.game !== "valorant" && c.game !== "league") return false;
    if (!SIZES[c.size]) return false;
    if (!GAMES[c.game].modes.includes(c.mode)) return false;
    if (!REGIONS.includes(c.region)) return false;
    if (typeof c.riot !== "string" || !/^.{2,20}#[A-Za-z0-9]{2,6}$/.test(c.riot)) return false;
    if (!Number.isInteger(c.age) || c.age < 13 || c.age > 99) return false;
    if (!SEX.includes(c.gender)) return false;
    if (c.note !== undefined && (typeof c.note !== "string" || c.note.length > 90)) return false;
    if (c.party !== undefined && (typeof c.party !== "string" || !/^[A-Za-z0-9-]{4,24}$/.test(c.party))) return false;
    if (c.discord !== undefined && (typeof c.discord !== "string" || !/^[A-Za-z0-9._-]{2,32}$/.test(c.discord))) return false;
    return true;
  }

  /* ───────────── storage: ntfy.sh ───────────── */
  async function loadBoard() {
    if (state.loading) return;
    state.loading = true;
    state.error = "";
    setRefresh(true);
    renderStatus();
    try {
      const res = await fetch(API + "/json?poll=1&since=all", { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const text = await res.text();
      const seen = new Map();
      for (const line of text.split("\n")) {
        if (!line.trim()) continue;
        let msg;
        try { msg = JSON.parse(line); } catch { continue; }
        if (!msg || msg.event !== "message" || !msg.id || !Number.isFinite(msg.time)) continue;
        const at = msg.time * 1000;
        if (Date.now() - at > LIFE_MS || at > Date.now() + 5 * 60 * 1000) continue;
        let card;
        try { card = JSON.parse(msg.message); } catch { continue; }
        if (!validCard(card)) continue;
        card.riot = cleanLine(card.riot, 32);
        card.note = cleanLine(card.note, 90);
        if (!seen.has(msg.id)) seen.set(msg.id, { id: msg.id, time: at, card });
      }
      state.cards = [...seen.values()].sort((a, b) => b.time - a.time).slice(0, MAX_CARDS);
      state.loaded = true;
    } catch (err) {
      state.error = "Couldn't reach the board. Check your connection and try again.";
    } finally {
      state.loading = false;
      setRefresh(false);
      render();
    }
  }

  async function postCard(card) {
    // ntfy publishes the request body as the message text. The card is JSON,
    // so it reads back as one message on the board.
    const res = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "text/plain", "Cache-Control": "no-cache" },
      body: JSON.stringify(card),
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    let out = null;
    try { out = await res.json(); } catch {}
    return out && out.id ? out.id : "";
  }

  /* ───────────── form setup ───────────── */
  const form = $("post-form");
  const msg = $("form-msg");
  const postBtn = $("post-btn");

  function fillModes(game, keep) {
    const sel = $("f-mode");
    const prev = keep ? sel.value : "";
    sel.replaceChildren();
    for (const mode of GAMES[game].modes) {
      const o = el("option", null, mode);
      o.value = mode;
      sel.append(o);
    }
    if (prev && GAMES[game].modes.includes(prev)) sel.value = prev;
  }
  function fillRegions() {
    for (const id of ["f-region", "filter-region"]) {
      const sel = $(id);
      const first = sel.firstElementChild;
      sel.replaceChildren();
      if (id === "filter-region") {
        const all = el("option", null, "All regions");
        all.value = "";
        sel.append(all);
      }
      for (const r of REGIONS) {
        const o = el("option", null, r);
        o.value = r;
        sel.append(o);
      }
      if (first && id === "f-region") sel.value = "NA";
    }
  }

  function setGame(game, keepMode) {
    if (!GAMES[game]) return;
    state.game = game;
    document.body.setAttribute("data-game", game);
    document.querySelectorAll("[data-game-btn]").forEach((b) => {
      const on = b.getAttribute("data-game-btn") === game;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll("[data-game-word]").forEach((n) => { n.textContent = GAMES[game].name; });
    $("hero-eyebrow").textContent = GAMES[game].name + " · looking for group";
    fillModes(game, keepMode);
    try { localStorage.setItem("valvet-find-game", game); } catch {}
    render();
  }

  const syncExtras = () => {
    const dOn = $("f-discord-on").checked, pOn = $("f-party-on").checked;
    $("f-discord").hidden = !dOn;
    $("f-party").hidden = !pOn;
    $("party-hint").hidden = !pOn;
  };
  $("f-discord-on").addEventListener("change", syncExtras);
  $("f-party-on").addEventListener("change", syncExtras);

  function setMsg(text, ok) {
    msg.textContent = text || "";
    msg.className = "form-msg" + (ok ? " ok" : "");
  }
  const invalid = (id, on) => {
    const n = $(id);
    if (on) n.setAttribute("aria-invalid", "true"); else n.removeAttribute("aria-invalid");
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (postBtn.disabled) return;
    ["f-riot", "f-age", "f-discord", "f-party"].forEach((id) => invalid(id, false));
    setMsg("");

    const last = Number(localStorage.getItem("valvet-find-last-post") || 0);
    if (Date.now() - last < COOLDOWN_MS) {
      const wait = Math.ceil((COOLDOWN_MS - (Date.now() - last)) / 1000);
      setMsg("You just posted — give it " + wait + "s before posting again.");
      return;
    }

    const riot = cleanLine($("f-riot").value, 32);
    const ageRaw = String($("f-age").value || "").trim();
    const age = /^\d+$/.test(ageRaw) ? Number(ageRaw) : NaN;
    const discordOn = $("f-discord-on").checked, partyOn = $("f-party-on").checked;
    const discord = cleanLine($("f-discord").value, 32).replace(/^@/, "");
    const party = cleanLine($("f-party").value, 24).replace(/\s+/g, "").toUpperCase();
    const note = cleanLine($("f-note").value, 90);

    if (!/^.{2,20}#[A-Za-z0-9]{2,6}$/.test(riot)) {
      invalid("f-riot", true);
      setMsg("Riot ID needs to look like Name#TAG, e.g. YourName#EUW.");
      $("f-riot").focus();
      return;
    }
    if (!Number.isInteger(age) || age < 13 || age > 99) {
      invalid("f-age", true);
      setMsg("Enter your age (13 to 99).");
      $("f-age").focus();
      return;
    }
    if (discordOn && !/^[A-Za-z0-9._-]{2,32}$/.test(discord)) {
      invalid("f-discord", true);
      setMsg("Enter your Discord name, or untick \"Show my Discord name\".");
      $("f-discord").focus();
      return;
    }
    if (partyOn && !/^[A-Za-z0-9-]{4,24}$/.test(party)) {
      invalid("f-party", true);
      setMsg("Party codes are 4–24 letters or numbers, no spaces — or untick the box.");
      $("f-party").focus();
      return;
    }

    const size = Number((form.querySelector('input[name="size"]:checked') || {}).value || 2);
    const card = { v: 1, game: state.game, size, mode: $("f-mode").value, region: $("f-region").value, riot, age, gender: $("f-gender").value, postedAt: Date.now() };
    if (note) card.note = note;
    if (discordOn) card.discord = discord;
    if (partyOn) card.party = party;
    if (!validCard(card)) { setMsg("Something on the card didn't look right — check the fields."); return; }

    postBtn.disabled = true;
    postBtn.textContent = "Posting…";
    try {
      const id = await postCard(card);
      localStorage.setItem("valvet-find-last-post", String(Date.now()));
      // Remember what you typed so the next card is quick to fill in.
      writeJSON("valvet-find-me", { game: state.game, riot, age, gender: card.gender, region: card.region, discord: discordOn ? discord : "" });
      if (id) {
        state.myIds.add(id);
        writeJSON("valvet-find-mine", [...state.myIds]);
        state.cards = [{ id, time: Date.now(), card }, ...state.cards.filter((c) => c.id !== id)].slice(0, MAX_CARDS);
        state.loaded = true;
      }
      toast("Card posted — it's on the board for 12 hours.");
      setMsg("Posted. It's live on the board now.", true);
      $("f-note").value = "";
      render();
      const mine = document.querySelector(".card.mine");
      if (mine) mine.scrollIntoView({ block: "nearest", behavior: "smooth" });
      // Pick up the server's copy so the id matches what other people see.
      setTimeout(loadBoard, 700);
    } catch (err) {
      setMsg("Couldn't post that card. Check your connection and try again.");
    } finally {
      postBtn.disabled = false;
      postBtn.textContent = "Post card";
    }
  });

  function prefill() {
    const me = readJSON("valvet-find-me", null);
    if (!me || typeof me !== "object") return;
    if (typeof me.riot === "string") $("f-riot").value = me.riot.slice(0, 32);
    if (Number.isInteger(me.age)) $("f-age").value = me.age;
    if (SEX.includes(me.gender)) $("f-gender").value = me.gender;
    if (REGIONS.includes(me.region)) $("f-region").value = me.region;
    if (me.discord) { $("f-discord-on").checked = true; $("f-discord").value = me.discord; }
    syncExtras();
  }

  /* ───────────── clipboard + toast ───────────── */
  let toastTimer = 0;
  function toast(text) {
    const t = $("toast");
    t.textContent = text;
    t.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("on"), 1900);
  }
  async function copy(text, label) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const ta = document.createElement("textarea");
        ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
      }
      toast("Copied " + label + ": " + text);
      return true;
    } catch {
      toast("Couldn't copy — select it by hand: " + text);
      return false;
    }
  }

  /* ───────────── rendering ───────────── */
  function setRefresh(on) {
    const b = $("refresh-btn");
    b.disabled = on;
    b.setAttribute("aria-busy", on ? "true" : "false");
  }
  function renderStatus() {
    const status = $("board-status");
    if (!state.loaded && state.loading) { status.textContent = "Loading the board…"; return; }
    if (state.error) { status.textContent = ""; return; }
    const live = state.cards.filter((c) => Date.now() - c.time < LIFE_MS);
    $("stat-live").textContent = String(live.length);
    const shown = visible();
    status.textContent = live.length
      ? shown.length + (shown.length === 1 ? " card" : " cards") + " on the " + GAMES[state.game].name + " board" + (shown.length !== liveGame().length ? " · " + liveGame().length + " before filters" : "")
      : "";
  }
  const liveGame = () => state.cards.filter((c) => c.card.game === state.game && Date.now() - c.time < LIFE_MS && !state.hidden.has(c.id));
  function visible() {
    const q = state.q.trim().toLowerCase();
    return liveGame().filter(({ card }) => {
      if (state.region && card.region !== state.region) return false;
      if (state.size && String(card.size) !== state.size) return false;
      if (!q) return true;
      return [card.riot, card.mode, card.region, card.note || "", card.gender, String(card.size), SIZES[card.size]].join(" ").toLowerCase().includes(q);
    });
  }

  function copyIcon() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (const d of ["M9 9h10v10H9z", "M5 15V5h10"]) {
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", d);
      svg.append(p);
    }
    return svg;
  }

  function actionButton(label, primary, onCopy, icon) {
    const b = el("button", "act" + (primary ? " primary" : ""));
    b.type = "button";
    if (icon) b.append(copyIcon());
    b.append(document.createTextNode(label));
    b.addEventListener("click", async () => {
      const ok = await onCopy();
      if (!ok) return;
      const old = label;
      b.classList.add("done");
      b.lastChild.textContent = "Copied";
      setTimeout(() => { b.classList.remove("done"); b.lastChild.textContent = old; }, 1500);
    });
    return b;
  }

  function makeCard(entry) {
    const { id, time, card } = entry;
    const mine = state.myIds.has(id);
    const node = el("article", "card" + (mine ? " mine" : ""));
    node.dataset.id = id;

    const top = el("div", "card-top");
    const sigil = el("div", "sigil" + (card.game === "league" ? " lol" : ""), GAMES[card.game].short);
    sigil.setAttribute("aria-hidden", "true");
    const who = el("div", "who");
    who.append(el("b", null, card.riot));
    who.append(el("span", "when", ago(time) + " · " + left(time) + (mine ? " · your card" : "")));
    const hide = el("button", "hide-btn", "×");
    hide.type = "button";
    hide.title = "Hide this card on this device";
    hide.setAttribute("aria-label", "Hide card from " + card.riot + " on this device");
    hide.addEventListener("click", () => {
      state.hidden.add(id);
      writeJSON("valvet-find-hidden", [...state.hidden]);
      render();
      toast("Hidden on this device.");
    });
    top.append(sigil, who, hide);

    const head = el("div", "headline");
    head.append(el("span", "tag size", SIZES[card.size]), el("span", "tag mode", card.mode), el("span", "tag", card.region));
    head.append(el("span", "tag", card.gender + " · " + card.age));
    node.append(top, head);
    if (card.note) node.append(el("p", "note", card.note));

    if (card.party) {
      const box = el("div", "secret");
      const info = el("div");
      info.append(el("span", "k", "Party code"), el("span", "v", card.party));
      box.append(info, actionButton("Copy", false, () => copy(card.party + " (party code for " + card.riot + ")", "party code")));
      node.append(box);
    }
    if (card.discord) {
      const box = el("div", "secret discord");
      const info = el("div");
      info.append(el("span", "k", "Discord"), el("span", "v", card.discord));
      box.append(info, actionButton("Copy", false, () => copy(card.discord, "Discord name")));
      node.append(box);
    }

    const acts = el("div", "actions");
    acts.append(
      actionButton("Add Riot ID", true, () => copy(card.riot, "Riot ID")),
      actionButton(card.discord ? "Copy Discord" : (card.party ? "Copy party code" : "Copy card"), false, () => {
        if (card.discord) return copy(card.discord, "Discord name");
        if (card.party) return copy(card.party + " (party code for " + card.riot + ")", "party code");
        return copy(card.riot + " · " + SIZES[card.size] + " · " + card.mode + " · " + card.region, "card");
      }),
    );
    node.append(acts);
    return node;
  }

  function render() {
    const list = $("cards");
    const empty = $("empty");
    const banner = $("banner");
    const clear = $("clear-filters");
    const filtering = !!(state.q.trim() || state.region || state.size);

    if (state.error) {
      $("banner-text").textContent = state.error;
      banner.hidden = false;
    } else banner.hidden = true;

    const live = liveGame();
    const rows = visible();
    list.replaceChildren();
    for (const row of rows) list.append(makeCard(row));

    if (!state.loaded) {
      empty.hidden = true;
    } else if (!rows.length) {
      empty.hidden = false;
      if (!live.length) {
        $("empty-title").textContent = "Nobody's up for " + GAMES[state.game].name + " yet.";
        $("empty-text").textContent = "Be the first — post a card on the left and it shows up here for everyone.";
        clear.hidden = true;
      } else {
        $("empty-title").textContent = "No cards match those filters.";
        $("empty-text").textContent = "Try a different region or party size, or clear the search.";
        clear.hidden = !filtering;
      }
    } else empty.hidden = true;

    renderStatus();
  }

  $("clear-filters").addEventListener("click", () => {
    state.q = ""; state.region = ""; state.size = "";
    $("q").value = ""; $("filter-region").value = ""; $("filter-size").value = "";
    render();
  });
  $("q").addEventListener("input", (e) => { state.q = e.target.value; render(); });
  $("filter-region").addEventListener("change", (e) => { state.region = e.target.value; render(); });
  $("filter-size").addEventListener("change", (e) => { state.size = e.target.value; render(); });
  $("refresh-btn").addEventListener("click", () => loadBoard());
  $("banner-retry").addEventListener("click", () => loadBoard());
  document.querySelectorAll("[data-game-btn]").forEach((b) => b.addEventListener("click", () => setGame(b.getAttribute("data-game-btn"), true)));

  /* ───────────── boot ───────────── */
  fillRegions();
  let savedGame = "valorant";
  try { savedGame = localStorage.getItem("valvet-find-game") || "valorant"; } catch {}
  if (!GAMES[savedGame]) savedGame = "valorant";
  setGame(savedGame, false);
  prefill();
  syncExtras();
  loadBoard();

  setInterval(() => {
    if (document.hidden) return;
    // Refresh the "x ago" stamps and drop cards that just expired.
    render();
    loadBoard();
  }, POLL_MS);
  setInterval(() => { if (!document.hidden) render(); }, 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) loadBoard(); });
})();
