// ---------- Find a party, inside Valvet and LOLVET ----------
// A native version of the public Valvet Find board (docs/find on the site).
// It reads and writes the same public ntfy topic as the website and shares
// the website's localStorage keys, so a card posted on one shows as "My card"
// in the other and can be removed from either. Valvet shows Valorant cards,
// LOLVET shows League cards. Nothing here talks to Riot.
(function () {
  const TOPIC = "valvet-find-lfg-7k3m9q2x";
  // Public ntfy servers (no account needed, browser POSTs allowed, 12 h cache).
  // Reads poll all of them; a post goes to all of them and needs just one to
  // accept it. envs.net is kept last because it currently caps new topics.
  const BASES = [
    "https://ntfy.adminforge.de",
    "https://ntfy.mzte.de",
    "https://ntfy.hostux.net",
    "https://ntfy.envs.net",
  ];
  const SERVERS = BASES.map((base) => base + "/" + TOPIC);
  const BOARD_URL = "https://qdxnnyq.github.io/valvet/find/";
  const BANNED_URL = "https://qdxnnyq.github.io/valvet/find/banned.json";
  const LIFE_MS = 12 * 3600 * 1000;
  const DURATIONS = [1, 3, 6, 12];
  const DEFAULT_DURATION = 6;
  const COOLDOWN_MS = 20 * 1000;            // any two cards from this browser
  const NAME_COOLDOWN_MS = 30 * 60 * 1000;  // the same Riot ID / party code
  const POLL_MS = 25 * 1000;
  const MAX_CARDS = 200;
  // Same keys the website uses, so the two views of the board stay in sync.
  const STORE = {
    mine: "valvet-find-mine",
    myUids: "valvet-find-mine-uids",
    deleted: "valvet-find-deleted",
    pendingDel: "valvet-find-del-pending",
    lastPost: "valvet-find-last-post",
    lastByName: "valvet-find-last-by-name",
    bannedRiots: "valvet-find-banned-riots",
    duration: "valvet-find-duration",
    me: "valvet-find-me",
  };
  const GAMES = {
    valorant: {
      name: "Valorant", brand: "Valvet Find", short: "V", cue: "for Valorant",
      modes: ["Competitive", "Unrated", "Swiftplay", "Spike Rush", "Premier", "Deathmatch", "Team Deathmatch"],
    },
    league: {
      name: "League", brand: "LOLVET Find", short: "L", cue: "for League",
      modes: ["Ranked Solo/Duo", "Ranked Flex", "ARAM", "ARAM: Mayhem", "Normal Draft", "Arena", "Clash", "Swiftplay"],
    },
  };
  const REGIONS = ["NA", "EUW", "EUNE", "KR", "JP", "BR", "LAN", "LAS", "OCE", "TR", "RU", "SEA", "ME", "Other"];
  const SIZES = { 2: "Duo", 3: "Trio", 4: "4-Stack", 5: "5-Stack" };
  const SEX = ["Woman", "Man", "Non-binary", "Other", "Prefer not to say"];

  const st = {
    built: false,
    game: "",
    loading: false,
    loaded: false,
    error: "",
    notice: "",
    posting: false,
    lastLoad: 0,
    cards: [],
    myIds: new Set(),
    myUids: new Set(),
    deleted: new Set(),
    pendingDel: new Set(),
    bannedUids: new Set(),
    bannedRiots: new Set(),
    refs: null,
  };
  let flushing = false;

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
  const readNum = (key) => { try { return Number(localStorage.getItem(key) || 0) || 0; } catch { return 0; } };

  /* ───────────── text + validation (same rules as the website) ───────────── */
  const cleanLine = (s, max) => String(s || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  function splitRiot(raw) {
    const text = cleanLine(raw, 48);
    const i = text.lastIndexOf("#");
    if (i <= 0) return null;
    const name = text.slice(0, i).trim();
    const tag = text.slice(i + 1).trim();
    if (!name || name.length > 32 || name.includes("#")) return null;
    if (!tag || tag.length > 12 || /\s/.test(tag)) return null;
    return { name, tag, full: name + "#" + tag };
  }
  const validParty = (p) => typeof p === "string" && /^[A-Za-z0-9-]{4,24}$/.test(p);
  const validDiscord = (d) => typeof d === "string" && /^[A-Za-z0-9._-]{2,32}$/.test(d);
  const validUid = (u) => typeof u === "string" && /^[a-z0-9]{12,32}$/.test(u);
  const normRiot = (s) => cleanLine(s, 48).toLowerCase();
  function validCard(c) {
    if (!c || typeof c !== "object" || c.v !== 1) return false;
    // uid is optional so cards posted by the first version still validate.
    if (c.uid !== undefined && !validUid(c.uid)) return false;
    if (c.game !== "valorant" && c.game !== "league") return false;
    if (!SIZES[c.size]) return false;
    if (!GAMES[c.game].modes.includes(c.mode)) return false;
    if (!REGIONS.includes(c.region)) return false;
    if (c.riot !== undefined && c.riot !== "" && !splitRiot(c.riot)) return false;
    if (c.party !== undefined && !validParty(c.party)) return false;
    // A Riot ID is always needed unless a party code is shared instead.
    if ((c.riot === undefined || c.riot === "") && !c.party) return false;
    if (!Number.isInteger(c.age) || c.age < 13 || c.age > 99) return false;
    if (!SEX.includes(c.gender)) return false;
    if (c.note !== undefined && (typeof c.note !== "string" || c.note.length > 90)) return false;
    if (c.discord !== undefined && !validDiscord(c.discord)) return false;
    if (c.exp !== undefined && (typeof c.exp !== "number" || !Number.isFinite(c.exp) || c.exp <= 0)) return false;
    if (c.hours !== undefined && !DURATIONS.includes(c.hours)) return false;
    return true;
  }

  /* ───────────── time ───────────── */
  const ago = (ms) => {
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 60) return s <= 5 ? "just now" : s + "s ago";
    const m = Math.round(s / 60);
    if (m < 60) return m + "m ago";
    return Math.round(m / 60) + "h ago";
  };
  // A card's expiry: the `exp` timestamp it was posted with, capped at the
  // 12 h ntfy cache. Older cards without one fall back to `hours` (measured
  // from the server's message time) and then to the old fixed 12 h lifetime.
  function expiryOf(entry) {
    if (Number.isFinite(entry.expiresAt)) return entry.expiresAt;
    const c = entry.card || {};
    let exp = entry.time + LIFE_MS;
    if (Number.isFinite(c.exp)) exp = c.exp;
    else if (DURATIONS.includes(c.hours)) exp = entry.time + c.hours * 3600 * 1000;
    // 5 minutes of slack so a fast local clock cannot stretch a card.
    entry.expiresAt = Math.min(exp, entry.time + LIFE_MS + 5 * 60 * 1000);
    return entry.expiresAt;
  }
  const isLive = (entry) => Date.now() < expiryOf(entry);
  const left = (entry) => {
    const ms = expiryOf(entry) - Date.now();
    if (ms <= 0) return "expired";
    const m = Math.max(1, Math.ceil(ms / 60000));
    if (m < 60) return m + "m left";
    const h = Math.round((ms / 3600000) * 10) / 10;
    return h + "h left";
  };
  const hoursText = (h) => h + (h === 1 ? " hour" : " hours");
  const waitText = (ms) => {
    const m = Math.ceil(Math.max(0, ms) / 60000);
    return m >= 2 ? m + " minutes" : Math.max(1, Math.ceil(Math.max(0, ms) / 1000)) + " seconds";
  };

  /* ───────────── ownership, deletions, bans ───────────── */
  const randomUid = () => {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    const bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    let out = "";
    for (const b of bytes) out += chars[b % chars.length];
    return out;
  };
  const cardFingerprint = (card) => Object.keys(card).sort()
    .map((k) => k + "=" + JSON.stringify(card[k])).join("|");
  const dedupeKey = (msg, card) => card.uid ? "u:" + card.uid : "c:" + msg.time + ":" + cardFingerprint(card);
  const anyIn = (set, entry) => entry.ids.some((id) => set.has(id));
  const isMine = (entry) => (!!entry.uid && st.myUids.has(entry.uid)) || anyIn(st.myIds, entry);
  const isBanned = (card) => {
    if (!card) return false;
    if (card.uid && st.bannedUids.has(card.uid)) return true;
    return !!card.riot && st.bannedRiots.has(normRiot(card.riot));
  };
  function remember(set, key, value) {
    if (set.has(value)) return;
    set.add(value);
    writeJSON(key, [...set]);
  }
  function forget(set, key, value) {
    if (!set.delete(value)) return;
    writeJSON(key, [...set]);
  }
  // Re-read the shared keys so a card posted or removed on the website (or in
  // the other mode's tab) is picked up without restarting the app.
  function refreshStore() {
    st.myIds = new Set(readJSON(STORE.mine, []));
    st.myUids = new Set(readJSON(STORE.myUids, []));
    st.deleted = new Set(readJSON(STORE.deleted, []));
    st.pendingDel = new Set(readJSON(STORE.pendingDel, []));
  }

  /* ───────────── the public board (ntfy) ───────────── */
  async function readServer(base) {
    const res = await fetch(base + "/json?poll=1&since=all", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.text();
  }
  // Posts the card to every server at once. Resolves with the ids of the
  // copies that were accepted; throws only when no server took the card.
  async function postCard(card) {
    const body = JSON.stringify(card);
    const results = await Promise.all(SERVERS.map(async (base) => {
      try {
        const res = await fetch(base, {
          method: "POST",
          headers: { "Content-Type": "text/plain", "Cache-Control": "no-cache" },
          body,
        });
        if (!res.ok) return null;
        let out = null;
        try { out = await res.json(); } catch {}
        return {
          id: out && typeof out.id === "string" ? out.id : "",
          time: out && Number.isFinite(out.time) ? out.time * 1000 : Date.now(),
        };
      } catch {
        return null;
      }
    }));
    const ok = results.filter(Boolean);
    if (!ok.length) throw new Error("no board server accepted the card");
    return { ids: ok.map((r) => r.id).filter(Boolean), time: Math.min(...ok.map((r) => r.time)) };
  }
  // Best-effort fan-out of a small JSON control message (delete request).
  async function postControl(payload) {
    const body = JSON.stringify(payload);
    const results = await Promise.all(SERVERS.map(async (base) => {
      try {
        const res = await fetch(base, {
          method: "POST",
          headers: { "Content-Type": "text/plain", "Cache-Control": "no-cache" },
          body,
        });
        return res.ok;
      } catch {
        return false;
      }
    }));
    if (!results.some(Boolean)) throw new Error("no server accepted the message");
    return true;
  }
  // Deletions that could not be delivered yet are retried on the next load.
  async function flushTombstones() {
    if (flushing || !st.pendingDel.size) return;
    flushing = true;
    try {
      for (const uid of [...st.pendingDel]) {
        if (!validUid(uid)) { forget(st.pendingDel, STORE.pendingDel, uid); continue; }
        try {
          await postControl({ t: "del", uid, at: Date.now() });
          forget(st.pendingDel, STORE.pendingDel, uid);
        } catch { /* still offline — try again on the next refresh */ }
      }
    } finally {
      flushing = false;
    }
  }
  // Moderator ban list (docs/find/banned.json): [{uid, riotId, reason, at}].
  // A successful fetch replaces the cached list; the cached list keeps blocking
  // the same Riot IDs while offline or between poll rounds.
  async function loadBanned() {
    const cached = readJSON(STORE.bannedRiots, {});
    if (cached && typeof cached === "object" && !Array.isArray(cached)) st.bannedRiots = new Set(Object.keys(cached));
    try {
      const res = await fetch(BANNED_URL, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const list = await res.json();
      if (!Array.isArray(list)) throw new Error("banned.json is not a list");
      const uids = new Set();
      const riots = {};
      for (const b of list) {
        if (!b || typeof b !== "object") continue;
        if (validUid(b.uid)) uids.add(b.uid);
        const key = normRiot(b.riotId);
        if (key) riots[key] = { reason: cleanLine(b.reason, 60), at: cleanLine(b.at, 24) };
      }
      st.bannedUids = uids;
      st.bannedRiots = new Set(Object.keys(riots));
      writeJSON(STORE.bannedRiots, riots);
    } catch {
      // No list reachable: keep the cached one.
    }
  }

  async function loadBoard() {
    if (st.loading) return;
    st.loading = true;
    st.error = "";
    st.lastLoad = Date.now();
    refreshStore();
    renderStatus();
    try {
      const [texts] = await Promise.all([
        Promise.all(SERVERS.map((base) => readServer(base).catch(() => null))),
        loadBanned(),
      ]);
      if (texts.every((t) => t === null)) throw new Error("every board server failed");
      const seen = new Map();
      const tombstones = new Set();
      const now = Date.now();
      for (const text of texts) {
        if (!text) continue;
        for (const line of text.split("\n")) {
          if (!line.trim()) continue;
          let msg;
          try { msg = JSON.parse(line); } catch { continue; }
          if (!msg || msg.event !== "message" || !msg.id || !Number.isFinite(msg.time)) continue;
          const at = msg.time * 1000;
          if (now - at > LIFE_MS || at > now + 5 * 60 * 1000) continue;
          let data;
          try { data = JSON.parse(msg.message); } catch { continue; }
          if (!data || typeof data !== "object") continue;
          // Delete requests ("tombstones") are tiny control messages, never cards.
          if (data.t === "del") { if (validUid(data.uid)) tombstones.add(data.uid); continue; }
          if (data.t !== undefined) continue; // reports and future control messages
          const card = data;
          if (!validCard(card)) continue;
          const r = card.riot ? splitRiot(card.riot) : null;
          if (card.riot) card.riot = r ? r.full : "";
          card.note = cleanLine(card.note, 90);
          if (card.party) card.party = String(card.party).toUpperCase();
          const key = dedupeKey(msg, card);
          const prev = seen.get(key);
          if (prev) {
            // Same card on another server: merge the copies and keep the
            // earliest message time so it expires when the first copy does.
            if (!prev.ids.includes(msg.id)) prev.ids.push(msg.id);
            if (at < prev.time) { prev.time = at; prev.id = msg.id; }
          } else {
            seen.set(key, { id: msg.id, ids: [msg.id], uid: card.uid || "", time: at, card });
          }
        }
      }
      for (const uid of tombstones) remember(st.deleted, STORE.deleted, uid);
      const cards = [];
      for (const entry of seen.values()) {
        if (entry.uid && st.deleted.has(entry.uid)) continue;
        if (isBanned(entry.card)) continue;
        // Heal ownership records: a card whose uid is ours but whose copy ids
        // changed (or were lost) still reads as "My card" and can be removed.
        if (entry.uid && st.myUids.has(entry.uid)) {
          for (const id of entry.ids) {
            if (!st.myIds.has(id)) { st.myIds.add(id); writeJSON(STORE.mine, [...st.myIds]); }
          }
        }
        cards.push(entry);
      }
      st.cards = cards.sort((a, b) => b.time - a.time).slice(0, MAX_CARDS);
      st.loaded = true;
      flushTombstones();
    } catch (err) {
      st.error = "Couldn't reach the board. Check the connection and try again.";
    } finally {
      st.loading = false;
      render();
    }
  }

  /* ───────────── page: skeleton, status, cards ───────────── */
  const findGame = () => ((typeof window.valvetIsLol === "function" && window.valvetIsLol()) ? "league" : "valorant");

  function option(value, label) {
    const o = el("option", null, label);
    o.value = String(value);
    return o;
  }

  function setNotice(text) {
    st.notice = text || "";
    if (st.refs && st.refs.notice) st.refs.notice.textContent = st.notice;
  }
  function formMsg(text, ok) {
    const r = st.refs;
    if (!r || !r.msg) return;
    r.msg.textContent = text || "";
    r.msg.className = "fnd-form-msg" + (ok ? " ok" : "");
  }
  function markInvalid(key) {
    const r = st.refs;
    if (!r || !r[key]) return;
    r[key].setAttribute("aria-invalid", "true");
    try { r[key].focus(); } catch {}
  }
  function clearInvalid() {
    const r = st.refs;
    if (!r) return;
    for (const key of ["riot", "age", "party", "discord"]) r[key].removeAttribute("aria-invalid");
  }

  // Builds the static chrome for the current mode. Cards and status are
  // painted by render(), so polling never disturbs a half-typed post.
  function build(game) {
    const root = $("find-app");
    if (!root) return;
    st.game = game;
    st.built = true;
    const g = GAMES[game];
    root.replaceChildren();

    const bar = el("header", "fnd-bar");
    const head = el("div", "fnd-head");
    head.append(el("span", "fnd-kicker", "Public board"), el("strong", "fnd-title", g.brand));
    const status = el("span", "fnd-status", "Loading the board…");
    status.setAttribute("role", "status");
    head.append(status);
    const barActs = el("div", "fnd-bar-acts");
    const refresh = el("button", "fnd-btn", "Refresh");
    refresh.type = "button";
    const site = el("a", "fnd-btn fnd-link", "Open the board site");
    site.href = BOARD_URL;
    site.target = "_blank";
    site.rel = "noopener noreferrer";
    barActs.append(refresh, site);
    bar.append(head, barActs);

    const error = el("p", "fnd-error");
    error.hidden = true;
    const notice = el("p", "fnd-notice");
    notice.setAttribute("role", "status");

    // The post form lives in a closed <details> so the board stays the star
    // of the page until someone wants to post.
    const post = el("details", "fnd-post");
    post.append(el("summary", null, "Post a card"));
    const form = el("form", "fnd-form");
    form.noValidate = true;
    const grid = el("div", "fnd-grid");
    const field = (labelText, ctl, cls) => {
      const lab = el("label", "fnd-field" + (cls ? " " + cls : ""));
      lab.append(el("span", null, labelText), ctl);
      return lab;
    };
    const mode = el("select"), region = el("select"), sizeSel = el("select"), gender = el("select");
    const riot = el("input"), age = el("input"), note = el("input"), party = el("input"), discord = el("input");
    riot.type = "text"; riot.maxLength = 48; riot.placeholder = "Name#TAG"; riot.autocomplete = "off"; riot.spellcheck = false;
    age.type = "number"; age.min = "13"; age.max = "99"; age.inputMode = "numeric";
    note.type = "text"; note.maxLength = 90; note.placeholder = "Short note for the card";
    party.type = "text"; party.maxLength = 24; party.placeholder = "Optional"; party.autocomplete = "off"; party.spellcheck = false;
    discord.type = "text"; discord.maxLength = 32; discord.placeholder = "Optional"; discord.autocomplete = "off"; discord.spellcheck = false;
    mode.dataset.ref = "mode"; region.dataset.ref = "region"; sizeSel.dataset.ref = "size"; gender.dataset.ref = "gender";
    riot.dataset.ref = "riot"; age.dataset.ref = "age"; note.dataset.ref = "note"; party.dataset.ref = "party"; discord.dataset.ref = "discord";
    for (const m of g.modes) mode.append(option(m, m));
    for (const rg of REGIONS) region.append(option(rg, rg));
    for (const n of [2, 3, 4, 5]) sizeSel.append(option(n, SIZES[n]));
    for (const sx of SEX) gender.append(option(sx, sx));
    grid.append(
      field("Riot ID", riot), field("Mode", mode), field("Region", region), field("Party size", sizeSel),
      field("Age", age, "fnd-narrow"), field("Gender", gender),
      field("Note", note, "fnd-wide"), field("Party code", party), field("Discord", discord),
    );

    const dur = el("fieldset", "fnd-dur");
    dur.append(el("legend", null, "Keep the card up for"));
    const durWrap = el("div", "fnd-dur-opts");
    let savedDur = 0;
    try { savedDur = Number(localStorage.getItem(STORE.duration) || 0); } catch {}
    const durPick = DURATIONS.includes(savedDur) ? savedDur : DEFAULT_DURATION;
    for (const h of DURATIONS) {
      const lab = el("label", "fnd-dur-opt");
      const radio = document.createElement("input");
      radio.type = "radio"; radio.name = "find-dur"; radio.value = String(h);
      radio.checked = h === durPick;
      radio.addEventListener("change", () => { try { localStorage.setItem(STORE.duration, radio.value); } catch {} });
      lab.append(radio, el("span", null, hoursText(h)));
      durWrap.append(lab);
    }
    dur.append(durWrap);

    const foot = el("div", "fnd-form-foot");
    const postBtn = el("button", "fnd-btn fnd-primary", "Post card");
    postBtn.type = "submit";
    const msg = el("span", "fnd-form-msg");
    msg.setAttribute("role", "status");
    foot.append(postBtn, msg);
    form.append(grid, dur, foot);
    post.append(form);

    const list = el("div", "fnd-list");
    list.dataset.ref = "list";
    const empty = el("p", "fnd-empty");
    empty.dataset.ref = "empty";
    empty.hidden = true;

    root.append(bar, error, notice, post, list, empty);

    const refMap = { root, bar, status, refresh, error, notice, post, form, mode, region, size: sizeSel, gender, riot, age, note, party, discord, postBtn, msg, list, empty };
    // data-ref makes every control easy to find from tests and styles.
    for (const [key, node] of Object.entries(refMap)) if (node && key !== "root" && key !== "bar") node.dataset.ref = key;
    st.refs = refMap;

    // Remember the last card details this device posted, like the website does.
    const me = readJSON(STORE.me, null);
    if (me && typeof me === "object") {
      if (typeof me.riot === "string") riot.value = me.riot.slice(0, 48);
      if (Number.isInteger(me.age)) age.value = String(me.age);
      if (SEX.includes(me.gender)) gender.value = me.gender;
      if (REGIONS.includes(me.region)) region.value = me.region;
      if (typeof me.discord === "string" && me.discord) discord.value = me.discord.slice(0, 32);
    }
    region.value = REGIONS.includes(region.value) ? region.value : "NA";

    refresh.addEventListener("click", () => { if (!st.loading) loadBoard(); });
    form.addEventListener("submit", onPost);
  }

  function renderStatus() {
    const r = st.refs;
    if (!r) return;
    const game = st.game || findGame();
    let text = "";
    if (!st.loaded && st.loading) text = "Loading the board…";
    else if (!st.error) {
      const n = st.cards.filter((e) => e.card.game === game && isLive(e)).length;
      if (n) text = n + (n === 1 ? " card" : " cards") + " on the " + GAMES[game].name + " board";
    }
    if (r.status.textContent !== text) r.status.textContent = text;
    r.error.hidden = !st.error;
    if (st.error) r.error.textContent = st.error;
    r.refresh.disabled = !!st.loading;
    if (r.notice.textContent !== st.notice) r.notice.textContent = st.notice;
  }

  async function copyText(text, doneLabel) {
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); ok = true; }
    } catch {}
    if (!ok) {
      try {
        const ta = el("textarea", "fnd-copy-tmp");
        ta.value = text;
        ta.setAttribute("readonly", "readonly");
        document.body.append(ta);
        ta.select();
        ok = document.execCommand("copy");
        ta.remove();
      } catch { ok = false; }
    }
    setNotice(ok ? doneLabel : "Couldn't copy — select the text and copy it by hand.");
  }

  async function requestDelete(entry, button) {
    const uid = entry.uid || (entry.card && entry.card.uid) || "";
    if (!uid) return;
    if (button) button.disabled = true;
    remember(st.deleted, STORE.deleted, uid);
    remember(st.pendingDel, STORE.pendingDel, uid);
    forget(st.myUids, STORE.myUids, uid);
    setNotice("Removing the card…");
    render();
    try {
      await postControl({ t: "del", uid, at: Date.now() });
      forget(st.pendingDel, STORE.pendingDel, uid);
      setNotice("Card removed — it's gone from the board for everyone.");
    } catch {
      setNotice("Gone on this device. The removal couldn't reach the board yet — it will retry on the next refresh.");
    }
  }

  function makeCard(entry) {
    const { card, time } = entry;
    const mine = isMine(entry);
    const node = el("article", "fnd-card " + card.game + (mine ? " mine" : ""));
    node.dataset.uid = entry.uid || "";
    node.dataset.id = entry.id || "";
    if (expiryOf(entry) - Date.now() <= 20 * 60 * 1000) node.classList.add("soon");

    const top = el("div", "fnd-card-top");
    const sigil = el("span", "fnd-sigil", GAMES[card.game].short);
    sigil.setAttribute("aria-hidden", "true");
    const who = el("div", "fnd-who");
    who.append(el("b", "fnd-name" + (card.riot ? "" : " code-only"), card.riot || "Party code only"));
    who.append(el("span", "fnd-when", (mine ? "My card" : "Posted " + ago(time)) + " · " + left(entry)));
    top.append(sigil, who);
    node.append(top);

    const chips = el("div", "fnd-chips");
    chips.append(
      el("span", "fnd-tag mode", card.mode),
      el("span", "fnd-tag size", SIZES[card.size]),
      el("span", "fnd-tag region", card.region),
      el("span", "fnd-tag who-tag", card.gender + " · " + card.age),
    );
    node.append(chips);

    if (mine) {
      const bar = el("div", "fnd-mine-bar");
      bar.append(el("span", "fnd-mine-badge", "My card"));
      const del = el("button", "fnd-btn fnd-del", "Remove card");
      del.type = "button";
      del.addEventListener("click", () => requestDelete(entry, del));
      bar.append(del);
      node.append(bar);
    }

    if (card.note) node.append(el("p", "fnd-card-note", card.note));

    if (card.party) {
      const box = el("div", "fnd-secret");
      const info = el("div", "fnd-secret-info");
      info.append(el("span", "fnd-k", "Party code"), el("span", "fnd-v fnd-code", card.party));
      box.append(info);
      if (card.riot) {
        const b = el("button", "fnd-btn fnd-small", "Copy code");
        b.type = "button";
        b.addEventListener("click", () => copyText(card.party, "Party code copied."));
        box.append(b);
      }
      node.append(box);
    }
    if (card.discord) {
      const box = el("div", "fnd-secret");
      const info = el("div", "fnd-secret-info");
      info.append(el("span", "fnd-k", "Discord"), el("span", "fnd-v", card.discord));
      box.append(info);
      const b = el("button", "fnd-btn fnd-small", "Copy Discord");
      b.type = "button";
      b.addEventListener("click", () => copyText(card.discord, "Discord name copied."));
      box.append(b);
      node.append(box);
    }

    const acts = el("div", "fnd-card-acts");
    if (card.riot) {
      const b = el("button", "fnd-btn fnd-copy", "Copy Riot ID");
      b.type = "button";
      b.addEventListener("click", () => copyText(card.riot, "Riot ID copied."));
      acts.append(b);
    } else if (card.party) {
      const b = el("button", "fnd-btn fnd-copy", "Copy party code");
      b.type = "button";
      b.addEventListener("click", () => copyText(card.party, "Party code copied."));
      acts.append(b);
    }
    if (acts.childNodes.length) node.append(acts);
    return node;
  }

  function render() {
    const r = st.refs;
    if (!r) return;
    const game = st.game;
    const rows = st.cards.filter((e) => e.card.game === game && isLive(e)
      && !(e.uid && st.deleted.has(e.uid)) && !isBanned(e.card));
    r.list.replaceChildren();
    for (const row of rows) r.list.append(makeCard(row));

    if (!st.loaded) r.empty.hidden = true;
    else if (!rows.length) {
      r.empty.hidden = false;
      r.empty.textContent = st.error
        ? ""
        : "Nobody's up for " + GAMES[game].name + " yet. Post a card using the form above and it shows up here for everyone.";
    } else r.empty.hidden = true;
    renderStatus();
  }

  /* ───────────── posting ───────────── */
  async function onPost(event) {
    event.preventDefault();
    const r = st.refs;
    if (!r || st.posting) return;
    clearInvalid();
    formMsg("", false);
    setNotice("");

    const now = Date.now();
    const riotRaw = cleanLine(r.riot.value, 48);
    const riot = riotRaw ? splitRiot(riotRaw) : null;
    const ageRaw = String(r.age.value || "").trim();
    const age = /^\d+$/.test(ageRaw) ? Number(ageRaw) : NaN;
    const discord = cleanLine(r.discord.value, 32).replace(/^@/, "");
    const party = cleanLine(r.party.value, 24).replace(/\s+/g, "").toUpperCase();
    const note = cleanLine(r.note.value, 90);
    const hasParty = validParty(party);

    if (!riot && !hasParty) {
      markInvalid("riot");
      formMsg(riotRaw
        ? "That Riot ID is missing a # and tag — use Name#TAG, or share a party code instead."
        : "Add a Riot ID (Name#TAG), or paste a party code instead.");
      return;
    }
    if (!Number.isInteger(age) || age < 13 || age > 99) {
      markInvalid("age");
      formMsg("Enter an age (13 to 99).");
      return;
    }
    if (discord && !validDiscord(discord)) {
      markInvalid("discord");
      formMsg("Enter a Discord name (letters, numbers, dots, dashes or underscores), or leave it empty.");
      return;
    }
    if (party && !validParty(party)) {
      markInvalid("party");
      formMsg("Party codes are 4–24 letters or numbers, no spaces — or leave the field empty.");
      return;
    }

    // A banned Riot ID cannot re-post from this browser. The block list is the
    // last banned.json this browser fetched (see loadBanned).
    const nameKey = riot ? normRiot(riot.full) : "code:" + party;
    if (riot && st.bannedRiots.has(nameKey)) {
      markInvalid("riot");
      formMsg("This Riot ID can't post cards here — it was removed by a moderator.");
      return;
    }
    // One new card every 30 minutes per Riot ID / party code.
    const byName = readJSON(STORE.lastByName, {});
    const lastSame = byName && typeof byName === "object" ? Number(byName[nameKey] || 0) : 0;
    if (lastSame && now - lastSame < NAME_COOLDOWN_MS) {
      const label = riot ? riot.full : "party code " + party;
      markInvalid(riot ? "riot" : "party");
      formMsg("This Riot ID already posted (" + label + "). It can post again in "
        + waitText(NAME_COOLDOWN_MS - (now - lastSame)) + " — one new card every 30 minutes per Riot ID.");
      return;
    }
    // Any two cards from this browser need a short gap (stops double-clicks).
    const last = readNum(STORE.lastPost);
    if (last && now - last < COOLDOWN_MS) {
      const wait = Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
      formMsg("Just posted — give it " + wait + "s before posting again.");
      return;
    }

    const picked = r.form.querySelector('input[name="find-dur"]:checked');
    const hours = Number(picked ? picked.value : DEFAULT_DURATION);
    const durHours = DURATIONS.includes(hours) ? hours : DEFAULT_DURATION;
    const postedAt = Date.now();
    const card = {
      v: 1, uid: randomUid(), game: st.game, size: Number(r.size.value) || 2, mode: r.mode.value,
      region: r.region.value, age, gender: r.gender.value, postedAt, hours: durHours,
      exp: postedAt + durHours * 3600 * 1000,
    };
    if (riot) card.riot = riot.full;
    if (note) card.note = note;
    if (discord) card.discord = discord;
    if (hasParty) card.party = party;
    if (!validCard(card)) { formMsg("Something on the card didn't look right — check the fields."); return; }

    st.posting = true;
    r.postBtn.disabled = true;
    r.postBtn.textContent = "Posting…";
    try {
      const posted = await postCard(card);
      const doneAt = Date.now();
      try { localStorage.setItem(STORE.lastPost, String(doneAt)); } catch {}
      // Remember this Riot ID's upload time (older entries fall off after a day).
      const times = readJSON(STORE.lastByName, {});
      const nextTimes = {};
      for (const [k, v] of Object.entries(times && typeof times === "object" ? times : {})) {
        if (doneAt - Number(v) < 24 * 3600 * 1000) nextTimes[k] = Number(v);
      }
      nextTimes[nameKey] = doneAt;
      writeJSON(STORE.lastByName, nextTimes);
      writeJSON(STORE.me, { game: st.game, riot: riot ? riot.full : "", age, gender: card.gender, region: card.region, discord });
      // Ownership: remember the card's uid (primary key) and every copy id.
      remember(st.myUids, STORE.myUids, card.uid);
      for (const id of posted.ids) st.myIds.add(id);
      writeJSON(STORE.mine, [...st.myIds]);
      const entry = {
        id: posted.ids[0] || "", ids: posted.ids, uid: card.uid, time: posted.time,
        card: JSON.parse(JSON.stringify(card)),
      };
      st.cards = [entry, ...st.cards.filter((c) => c.uid !== card.uid && !posted.ids.includes(c.id))].slice(0, MAX_CARDS);
      st.loaded = true;
      st.error = "";
      r.note.value = "";
      formMsg("Posted. It's live on the board for " + hoursText(durHours) + ".", true);
      render();
      const mine = r.list.querySelector(".fnd-card.mine");
      if (mine && mine.scrollIntoView) { try { mine.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch {} }
    } catch (err) {
      formMsg("Couldn't post that card. Check the connection and try again.");
    } finally {
      st.posting = false;
      r.postBtn.disabled = false;
      r.postBtn.textContent = "Post card";
    }
  }

  /* ───────────── entry points ───────────── */
  // Called when the Find tab opens (Valvet's setTab, LOLVET's lolPaintValvetPane)
  // and from the poll timer. Does nothing while the pane is hidden.
  function loadFind(force) {
    const pane = $("pane-find");
    if (!pane || pane.hidden) return;
    const root = $("find-app");
    if (!root) return;
    const game = findGame();
    refreshStore();
    if (!st.built || st.game !== game || !st.refs || !root.contains(st.refs.bar)) build(game);
    render();
    if (st.loading) return;
    const fresh = st.lastLoad && Date.now() - st.lastLoad < 8 * 1000;
    if (!force && fresh) return;
    loadBoard();
  }
  window.loadFind = loadFind;

  // Poll the public board while the Find pane is on screen, and re-render
  // every 30 s so the "left" countdowns tick and expired cards drop off.
  setInterval(() => {
    const pane = $("pane-find");
    if (!pane || pane.hidden || document.hidden) return;
    const game = findGame();
    if (!st.built || st.game !== game || !st.refs || !pane.contains(st.refs.root)) { loadFind(true); return; }
    if (!st.loading) { refreshStore(); render(); loadBoard(); }
  }, POLL_MS);
  setInterval(() => {
    const pane = $("pane-find");
    if (!pane || pane.hidden || document.hidden || !st.built || st.loading) return;
    render();
  }, 30 * 1000);
})();
