/* Valvet Find / Lolvet Find — no-login looking-for-group board.
   Cards are posted as JSON to one topic on a pool of public ntfy servers and
   read back from their message caches. Each server keeps messages for 12
   hours, which is exactly how long a card should live. Every card carries a
   random uid so the copies on different servers show up as one card.
   Nothing here needs an account or a server of our own. */
(() => {
  "use strict";

  const TOPIC_SUFFIX = "7k3m9q2x";
  const TOPIC = "valvet-find-lfg-" + TOPIC_SUFFIX;
  // Reports live on a SEPARATE topic so they never show up on the board.
  // Maintainer: subscribe on any of the servers below, e.g.
  //   ntfy subscribe https://ntfy.adminforge.de/valvet-find-reports-7k3m9q2x
  // (see docs/find/README.md for reporting, deleting and banning).
  const REPORTS_TOPIC = "valvet-find-reports-" + TOPIC_SUFFIX;
  // Public ntfy servers (no account needed, browser POSTs allowed, 12h cache).
  // Reads poll all of them; a post goes to all of them and needs just one to
  // accept it. envs.net is kept last because it currently caps new topics.
  const SERVER_BASES = [
    "https://ntfy.adminforge.de",
    "https://ntfy.mzte.de",
    "https://ntfy.hostux.net",
    "https://ntfy.envs.net",
  ];
  const SERVERS = SERVER_BASES.map((base) => base + "/" + TOPIC);
  const REPORT_SERVERS = SERVER_BASES.map((base) => base + "/" + REPORTS_TOPIC);
  const LIFE_MS = 12 * 3600 * 1000;
  // Hours a poster can pick for how long a card stays on the board.
  const DURATIONS = [1, 3, 6, 12];
  const DEFAULT_DURATION = 6;
  const COOLDOWN_MS = 20 * 1000;            // any two cards from this browser
  const NAME_COOLDOWN_MS = 30 * 60 * 1000;  // the same Riot ID / name
  const POLL_MS = 25 * 1000;
  const MAX_CARDS = 200;
  const BANNED_URL = "banned.json";
  const REPORT_REASONS = [
    ["spam", "Spam or advertising"],
    ["scam", "Scam or phishing"],
    ["offensive", "Offensive or abusive"],
    ["underage", "Underage"],
    ["other", "Something else"],
  ];
  const STORE = {
    mine: "valvet-find-mine",
    myUids: "valvet-find-mine-uids",
    hidden: "valvet-find-hidden",
    deleted: "valvet-find-deleted",
    pendingDel: "valvet-find-del-pending",
    reported: "valvet-find-reported",
    lastPost: "valvet-find-last-post",
    lastByName: "valvet-find-last-by-name",
    bannedRiots: "valvet-find-banned-riots",
    duration: "valvet-find-duration",
    game: "valvet-find-game",
    me: "valvet-find-me",
  };

  const GAMES = {
    valorant: {
      name: "Valorant", short: "V", brand: "Valvet", mark: "../assets/mark.svg",
      title: "Valvet Find — looking for group in Valorant and League",
      modes: ["Competitive", "Unrated", "Swiftplay", "Spike Rush", "Premier", "Deathmatch", "Team Deathmatch"],
    },
    league: {
      name: "League", short: "L", brand: "Lolvet", mark: "../assets/mark-lol.svg",
      title: "Lolvet Find — looking for group in League",
      modes: ["Ranked Solo/Duo", "Ranked Flex", "ARAM", "ARAM: Mayhem", "Normal Draft", "Arena", "Clash", "Swiftplay"],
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
    cards: [],
    loaded: false,
    loading: false,
    error: "",
    myIds: new Set(readJSON(STORE.mine, [])),
    myUids: new Set(readJSON(STORE.myUids, [])),
    hidden: new Set(readJSON(STORE.hidden, [])),
    deleted: new Set(readJSON(STORE.deleted, [])),
    pendingDel: new Set(readJSON(STORE.pendingDel, [])),
    reported: new Set(readJSON(STORE.reported, [])),
    bannedUids: new Set(),
    bannedRiots: new Set(),
    q: "",
    region: "",
    size: "",
    mode: "",
    // Cards keep their DOM nodes between refreshes (key -> node), so an open
    // report panel, focus and scroll position survive a poll.
    cardNodes: new Map(),
    openReports: new Set(),
  };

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

  /* ───────────── Riot ID + validation ───────────── */
  // Game names can hold letters from any language, spaces and symbols like
  // é, ü, ツ, Ø or „ so only the layout matters: a name, a #, and a tag.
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
  function validCard(c) {
    if (!c || typeof c !== "object" || c.v !== 1) return false;
    // uid is optional so cards posted by the first version still validate.
    if (c.uid !== undefined && !validUid(c.uid)) return false;
    if (c.game !== "valorant" && c.game !== "league") return false;
    if (!SIZES[c.size]) return false;
    if (!GAMES[c.game].modes.includes(c.mode)) return false;
    if (!REGIONS.includes(c.region)) return false;
    const riotOk = c.riot === undefined || c.riot === "" || !!splitRiot(c.riot);
    if (!riotOk) return false;
    if (c.party !== undefined && !validParty(c.party)) return false;
    // A Riot ID is always needed unless a party code is shared instead.
    if ((c.riot === undefined || c.riot === "") && !c.party) return false;
    if (!Number.isInteger(c.age) || c.age < 13 || c.age > 99) return false;
    if (!SEX.includes(c.gender)) return false;
    if (c.note !== undefined && (typeof c.note !== "string" || c.note.length > 90)) return false;
    if (c.discord !== undefined && !validDiscord(c.discord)) return false;
    // Optional expiry timestamp (ms) and the chosen lifetime in hours.
    if (c.exp !== undefined && (typeof c.exp !== "number" || !Number.isFinite(c.exp) || c.exp <= 0)) return false;
    if (c.hours !== undefined && !DURATIONS.includes(c.hours)) return false;
    return true;
  }
  // Riot IDs compare case-insensitively ("Bob#EUW" is the same name as "bob#euw").
  const normRiot = (s) => cleanLine(s, 48).toLowerCase();

  /* ───────────── storage: public ntfy servers ───────────── */
  const randomUid = () => {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    const bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    let out = "";
    for (const b of bytes) out += chars[b % chars.length];
    return out;
  };
  // Stable fingerprint of a card's content, used only for old cards that have
  // no uid: the same message relayed to two servers must still show once.
  const cardFingerprint = (card) => Object.keys(card).sort()
    .map((k) => k + "=" + JSON.stringify(card[k])).join("|");
  const dedupeKey = (msg, card) => card.uid ? "u:" + card.uid : "c:" + msg.time + ":" + cardFingerprint(card);
  // A card can exist as several ntfy messages (one per server). It counts as
  // mine / hidden when any of its copies is. Ownership is matched by uid first
  // (reliable even if a server hands back a different message id) and by
  // message id as the fallback for cards kept from the first version.
  const anyIn = (set, entry) => entry.ids.some((id) => set.has(id));
  const isMine = (entry) => (!!entry.uid && state.myUids.has(entry.uid)) || anyIn(state.myIds, entry);
  // Banned = uid on the list, or the same Riot ID (normalised) on the list.
  function isBanned(card) {
    if (!card) return false;
    if (card.uid && state.bannedUids.has(card.uid)) return true;
    return !!card.riot && state.bannedRiots.has(normRiot(card.riot));
  }
  function remember(set, key, value) {
    if (set.has(value)) return;
    set.add(value);
    writeJSON(key, [...set]);
  }
  function forget(set, key, value) {
    if (!set.delete(value)) return;
    writeJSON(key, [...set]);
  }

  async function readServer(base) {
    const res = await fetch(base + "/json?poll=1&since=all", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.text();
  }

  async function loadBoard() {
    if (state.loading) return;
    state.loading = true;
    state.error = "";
    setRefresh(true);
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
            // Same card on another server: merge the copies into one entry and
            // keep the earliest message time so it expires when the first copy does.
            if (!prev.ids.includes(msg.id)) prev.ids.push(msg.id);
            if (at < prev.time) { prev.time = at; prev.id = msg.id; }
          } else {
            seen.set(key, { id: msg.id, ids: [msg.id], uid: card.uid || "", time: at, card });
          }
        }
      }
      for (const uid of tombstones) remember(state.deleted, STORE.deleted, uid);
      // Anything deleted (by tombstone or by this device) or banned stays off the board.
      const cards = [];
      for (const entry of seen.values()) {
        if (entry.uid && state.deleted.has(entry.uid)) continue;
        if (isBanned(entry.card)) continue;
        // Heal ownership records: a card whose uid is ours but whose copy ids
        // changed (or were lost) still reads as "your card" and can be deleted.
        if (entry.uid && state.myUids.has(entry.uid)) {
          for (const id of entry.ids) {
            if (!state.myIds.has(id)) { state.myIds.add(id); writeJSON(STORE.mine, [...state.myIds]); }
          }
        }
        cards.push(entry);
      }
      state.cards = cards.sort((a, b) => b.time - a.time).slice(0, MAX_CARDS);
      state.loaded = true;
      flushTombstones();
    } catch (err) {
      state.error = "Couldn't reach the board. Check your connection and try again.";
    } finally {
      state.loading = false;
      setRefresh(false);
      render();
    }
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
    return {
      ids: ok.map((r) => r.id).filter(Boolean),
      time: Math.min(...ok.map((r) => r.time)),
    };
  }

  // Best-effort fan-out of a small JSON control message (delete request) to
  // every board server. Throws only when no server took it.
  async function postControl(servers, payload) {
    const body = JSON.stringify(payload);
    const results = await Promise.all(servers.map(async (base) => {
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
  let flushing = false;
  async function flushTombstones() {
    if (flushing || !state.pendingDel.size) return;
    flushing = true;
    try {
      for (const uid of [...state.pendingDel]) {
        if (!validUid(uid)) { forget(state.pendingDel, STORE.pendingDel, uid); continue; }
        try {
          await postControl(SERVERS, { t: "del", uid, at: Date.now() });
          forget(state.pendingDel, STORE.pendingDel, uid);
        } catch { /* still offline — try again next refresh */ }
      }
    } finally {
      flushing = false;
    }
  }

  // Moderator ban list (docs/find/banned.json): [{uid, riotId, reason, at}].
  // A successful fetch replaces the cached list; the cached list keeps blocking
  // the same Riot IDs in this browser while offline or between poll rounds.
  async function loadBanned() {
    const cached = readJSON(STORE.bannedRiots, {});
    if (cached && typeof cached === "object") state.bannedRiots = new Set(Object.keys(cached));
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
      state.bannedUids = uids;
      state.bannedRiots = new Set(Object.keys(riots));
      writeJSON(STORE.bannedRiots, riots);
    } catch {
      // No list reachable (file missing, offline, file://): keep the cached one.
    }
  }

  /* ───────────── form setup ───────────── */
  const form = $("post-form");
  const msg = $("form-msg");
  const postBtn = $("post-btn");

  function option(value, label) {
    const o = el("option", null, label);
    o.value = value;
    return o;
  }
  function fillModes(game, keep) {
    const sel = $("f-mode");
    const prev = keep ? sel.value : "";
    sel.replaceChildren();
    for (const mode of GAMES[game].modes) sel.append(option(mode, mode));
    if (prev && GAMES[game].modes.includes(prev)) sel.value = prev;
    // Mode filter on the board lists only the modes of the active game.
    const filter = $("filter-mode");
    filter.replaceChildren(option("", "All modes"));
    for (const mode of GAMES[game].modes) filter.append(option(mode, mode));
    if (state.mode && !GAMES[game].modes.includes(state.mode)) state.mode = "";
    filter.value = state.mode;
  }
  function fillRegions() {
    for (const id of ["f-region", "filter-region"]) {
      const sel = $(id);
      sel.replaceChildren();
      if (id === "filter-region") sel.append(option("", "All regions"));
      for (const r of REGIONS) sel.append(option(r, r));
      if (id === "f-region") sel.value = "NA";
    }
  }

  function setGame(game, keepMode) {
    if (!GAMES[game]) return;
    const g = GAMES[game];
    state.game = game;
    document.body.setAttribute("data-game", game);
    document.querySelectorAll("[data-game-btn]").forEach((b) => {
      const on = b.getAttribute("data-game-btn") === game;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const mark = $("brand-mark");
    if (mark) { mark.src = g.mark; mark.alt = ""; }
    const brandWord = $("brand-word");
    if (brandWord) {
      brandWord.textContent = "";
      brandWord.append(document.createTextNode(g.brand + " "));
      brandWord.append(el("b", null, "FIND"));
    }
    const back = $("back-link");
    if (back) back.firstChild.textContent = g.brand === "Lolvet" ? "Lolvet app " : "Valvet app ";
    document.title = g.title;
    document.querySelectorAll("[data-game-word]").forEach((n) => { n.textContent = g.name; });
    const brand = $("post-brand");
    if (brand) brand.textContent = g.brand === "Lolvet" ? "Lolvet · League mode" : "Valvet · Valorant";
    const foot = $("foot-brand");
    if (foot) foot.textContent = g.brand + " Find";
    $("hero-eyebrow").textContent = g.name + " · looking for group";
    $("hero-title").innerHTML = g.brand === "Lolvet"
      ? "Find someone<br /><em>to queue with.</em>"
      : "Find someone<br /><em>to queue with.</em>";
    fillModes(game, keepMode);
    try { localStorage.setItem(STORE.game, game); } catch {}
    render();
  }

  const partyReady = () => $("f-party-on").checked && validParty(cleanLine($("f-party").value, 24).replace(/\s+/g, "").toUpperCase());
  function syncExtras() {
    const dOn = $("f-discord-on").checked, pOn = $("f-party-on").checked;
    $("f-discord").hidden = !dOn;
    $("f-party").hidden = !pOn;
    $("party-hint").hidden = !pOn;
    const req = $("riot-req");
    if (req) req.textContent = pOn ? "name#tag · optional with a party code" : "name#tag · required";
    const missing = $("f-riot").value.trim() === "" && partyReady();
    $("f-riot").placeholder = missing ? "Not needed with a party code" : "YourName#EUW";
  }
  for (const id of ["f-discord-on", "f-party-on"]) $(id).addEventListener("change", syncExtras);
  $("f-party").addEventListener("input", syncExtras);
  $("f-riot").addEventListener("input", syncExtras);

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

    const now = Date.now();

    const riotRaw = cleanLine($("f-riot").value, 48);
    const riot = riotRaw ? splitRiot(riotRaw) : null;
    const ageRaw = String($("f-age").value || "").trim();
    const age = /^\d+$/.test(ageRaw) ? Number(ageRaw) : NaN;
    const discordOn = $("f-discord-on").checked, partyOn = $("f-party-on").checked;
    const discord = cleanLine($("f-discord").value, 32).replace(/^@/, "");
    const party = cleanLine($("f-party").value, 24).replace(/\s+/g, "").toUpperCase();
    const note = cleanLine($("f-note").value, 90);
    const hasParty = partyOn && validParty(party);

    if (!riot && !hasParty) {
      invalid("f-riot", true);
      setMsg(riotRaw
        ? "That Riot ID is missing a # and tag — use Name#TAG, or share a party code instead."
        : "Add your Riot ID (Name#TAG), or tick \"Share a party code\" and paste one instead.");
      $("f-riot").focus();
      return;
    }
    if (!Number.isInteger(age) || age < 13 || age > 99) {
      invalid("f-age", true);
      setMsg("Enter your age (13 to 99).");
      $("f-age").focus();
      return;
    }
    if (discordOn && !validDiscord(discord)) {
      invalid("f-discord", true);
      setMsg("Enter your Discord name, or untick \"Show my Discord name\".");
      $("f-discord").focus();
      return;
    }
    if (partyOn && !validParty(party)) {
      invalid("f-party", true);
      setMsg("Party codes are 4–24 letters or numbers, no spaces — or untick the box.");
      $("f-party").focus();
      return;
    }

    // A banned Riot ID cannot re-post from this browser. The block list is
    // the last banned.json this browser fetched (see loadBanned).
    const nameKey = riot ? normRiot(riot.full) : "code:" + party;
    if (riot && state.bannedRiots.has(nameKey)) {
      invalid("f-riot", true);
      setMsg("This Riot ID can't post cards here — it was removed by a moderator.");
      $("f-riot").focus();
      return;
    }
    // One new card per Riot ID / name every 30 minutes, remembered per browser.
    const byName = readJSON(STORE.lastByName, {});
    const lastSame = byName && typeof byName === "object" ? Number(byName[nameKey] || 0) : 0;
    if (lastSame && now - lastSame < NAME_COOLDOWN_MS) {
      invalid("f-riot", true);
      setMsg("You already posted " + (riot ? riot.full : "party code " + party) + " — you can post that "
        + (riot ? "Riot ID" : "party code") + " again in " + waitText(NAME_COOLDOWN_MS - (now - lastSame))
        + ". Only one new card every 30 minutes per Riot ID.");
      $(riot ? "f-riot" : "f-party").focus();
      return;
    }

    // Any two cards from this browser need a short gap (stops double-clicks).
    const last = Number(localStorage.getItem(STORE.lastPost) || 0);
    if (last && now - last < COOLDOWN_MS) {
      const wait = Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
      setMsg("You just posted — give it " + wait + "s before posting again with a different Riot ID.");
      return;
    }

    const hours = Number((form.querySelector('input[name="dur"]:checked') || {}).value || DEFAULT_DURATION);
    const durHours = DURATIONS.includes(hours) ? hours : DEFAULT_DURATION;
    const postedAt = Date.now();
    const size = Number((form.querySelector('input[name="size"]:checked') || {}).value || 2);
    const card = {
      v: 1, uid: randomUid(), game: state.game, size, mode: $("f-mode").value, region: $("f-region").value,
      age, gender: $("f-gender").value, postedAt, hours: durHours, exp: postedAt + durHours * 3600 * 1000,
    };
    if (riot) card.riot = riot.full;
    if (note) card.note = note;
    if (discordOn) card.discord = discord;
    if (hasParty) card.party = party;
    if (!validCard(card)) { setMsg("Something on the card didn't look right — check the fields."); return; }

    postBtn.disabled = true;
    postBtn.textContent = "Posting…";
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
      writeJSON(STORE.me, { game: state.game, riot: riot ? riot.full : "", age, gender: card.gender, region: card.region, discord: discordOn ? discord : "" });
      // Ownership: remember the card's uid (primary key) and every copy id.
      // The uid is what keeps the card "yours" even if a server hands back a
      // different message id, and it is what the delete request carries.
      remember(state.myUids, STORE.myUids, card.uid);
      for (const id of posted.ids) state.myIds.add(id);
      writeJSON(STORE.mine, [...state.myIds]);
      {
        const entry = {
          id: posted.ids[0] || "", ids: posted.ids, uid: card.uid, time: posted.time,
          card: JSON.parse(JSON.stringify(card)),
        };
        state.cards = [entry, ...state.cards.filter((c) => c.uid !== card.uid && !posted.ids.includes(c.id))].slice(0, MAX_CARDS);
        state.loaded = true;
      }
      toast("Card posted — it's on the board for " + hoursText(durHours) + ".");
      setMsg("Posted. It's live on the board for " + hoursText(durHours) + ".", true);
      $("f-note").value = "";
      render();
      const mine = document.querySelector(".card.mine");
      if (mine) mine.scrollIntoView({ block: "nearest", behavior: "smooth" });
      setTimeout(loadBoard, 700);
    } catch (err) {
      setMsg("Couldn't post that card. Check your connection and try again.");
    } finally {
      postBtn.disabled = false;
      postBtn.textContent = "Post card";
    }
  });

  function prefill() {
    const me = readJSON(STORE.me, null);
    if (!me || typeof me !== "object") return;
    if (typeof me.riot === "string") $("f-riot").value = me.riot.slice(0, 48);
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
  const liveGame = () => state.cards.filter((c) => c.card.game === state.game && isLive(c) && !anyIn(state.hidden, c) && !(c.uid && state.deleted.has(c.uid)));
  function visible() {
    const q = state.q.trim().toLowerCase();
    return liveGame().filter(({ card }) => {
      if (state.region && card.region !== state.region) return false;
      if (state.size && String(card.size) !== state.size) return false;
      if (state.mode && card.mode !== state.mode) return false;
      if (!q) return true;
      return [card.riot || "", card.mode, card.region, card.note || "", card.gender, String(card.size), SIZES[card.size], card.party || ""].join(" ").toLowerCase().includes(q);
    });
  }
  function renderStatus() {
    const status = $("board-status");
    if (!state.loaded && state.loading) { status.textContent = "Loading the board…"; return; }
    if (state.error) { status.textContent = ""; return; }
    const live = state.cards.filter((c) => isLive(c));
    $("stat-live").textContent = String(live.length);
    const shown = visible(), all = liveGame();
    status.textContent = all.length
      ? shown.length + (shown.length === 1 ? " card" : " cards") + " on the " + GAMES[state.game].name + " board" + (shown.length !== all.length ? " · " + all.length + " before filters" : "")
      : "";
  }

  const SVG_NS = "http://www.w3.org/2000/svg";
  function icon(name) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const paths = {
      copy: ["M9 9h10v10H9z", "M5 15V5h10"],
      flag: ["M5 21V4", "M5 4h12l-2.5 4L17 12H5"],
      trash: ["M4 7h16", "M9 7V4h6v3", "M6 7l1 13h10l1-13", "M10 11v6", "M14 11v6"],
      clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"],
      x: ["M6 6l12 12", "M18 6 6 18"],
      check: ["M5 13l4 4 10-11"],
      warn: ["M12 3 2 20h20L12 3z", "M12 10v4", "M12 17v.5"],
    }[name] || [];
    for (const d of paths) {
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d);
      svg.append(p);
    }
    return svg;
  }
  function actionButton(label, primary, onCopy) {
    const b = el("button", "act" + (primary ? " primary" : ""));
    b.type = "button";
    b.append(icon("copy"));
    const span = el("span", null, label);
    b.append(span);
    b.addEventListener("click", async () => {
      const ok = await onCopy();
      if (!ok) return;
      b.classList.add("done");
      span.textContent = "Copied";
      setTimeout(() => { b.classList.remove("done"); span.textContent = label; }, 1500);
    });
    return b;
  }

  /* ── delete requests (owner only) ── */
  // A delete posts a tiny tombstone {t:"del", uid} to the board topic. Every
  // client reads it on its next poll and hides the card; the tombstone itself
  // is never rendered. The uid is also kept locally so the card stays gone on
  // this device even before the tombstone reaches a server.
  async function requestDelete(entry, button) {
    const uid = entry.uid || entry.card.uid;
    const ok = uid ? await confirmDelete(!!entry.card.riot) : true;
    if (!ok) return;
    if (button) button.disabled = true;
    if (!uid) {
      for (const cid of entry.ids) remember(state.hidden, STORE.hidden, cid);
      render();
      toast("Hidden on this device.");
      return;
    }
    remember(state.deleted, STORE.deleted, uid);
    remember(state.pendingDel, STORE.pendingDel, uid);
    forget(state.myUids, STORE.myUids, uid);
    render();
    toast("Removing your card…");
    try {
      await postControl(SERVERS, { t: "del", uid, at: Date.now() });
      forget(state.pendingDel, STORE.pendingDel, uid);
      toast("Card removed — it's gone for everyone.");
    } catch {
      toast("Gone on this device. The removal couldn't reach the board yet — it will retry on the next refresh.");
    }
  }

  let dialogResolve = null;
  function confirmDelete(withRiot) {
    const dlg = $("confirm");
    if (!dlg || typeof dlg.showModal !== "function") {
      try { return Promise.resolve(window.confirm("Remove your card from the board for everyone?")); } catch { return Promise.resolve(true); }
    }
    $("confirm-text").textContent = "It disappears from the board for everyone"
      + (withRiot ? " — your Riot ID can post again in 30 minutes." : ".") + " You can post a new card whenever you like.";
    dlg.returnValue = "";
    dlg.showModal();
    return new Promise((resolve) => { dialogResolve = resolve; });
  }
  function closeConfirm(ok) {
    const dlg = $("confirm");
    if (dlg && dlg.open) dlg.close(ok ? "yes" : "no");
    if (dialogResolve) { const r = dialogResolve; dialogResolve = null; r(ok); }
  }
  $("confirm-yes").addEventListener("click", () => closeConfirm(true));
  $("confirm-no").addEventListener("click", () => closeConfirm(false));
  $("confirm").addEventListener("close", () => { if (dialogResolve) { const r = dialogResolve; dialogResolve = null; r($("confirm").returnValue === "yes"); } });
  $("confirm").addEventListener("click", (e) => { if (e.target === $("confirm")) closeConfirm(false); });

  /* ── reports ── */
  // Reports go to their own ntfy topic (REPORTS_TOPIC on every server in
  // SERVER_BASES), never to the board topic, so they cannot show up as cards.
  async function sendReport(entry, reason) {
    const { card } = entry;
    const payload = {
      v: 1, t: "report", uid: entry.uid || "", cardId: entry.uid || entry.id || "",
      riotId: card.riot || "", game: card.game, mode: card.mode, size: card.size,
      region: card.region, age: card.age, note: card.note || "",
      party: card.party || "", discord: card.discord || "",
      reason, at: Date.now(),
    };
    await postControl(REPORT_SERVERS, payload);
  }
  function reportPanel(entry) {
    const key = entry.uid || entry.id;
    const panel = el("div", "report-panel");
    panel.hidden = true;
    panel.id = "report-" + key;
    const title = el("p", "rp-title");
    title.append(icon("flag"), document.createTextNode("Report this card"));
    const reasons = el("div", "rp-reasons");
    reasons.setAttribute("role", "radiogroup");
    reasons.setAttribute("aria-label", "Report reason");
    const group = "rr-" + key + "-" + Math.random().toString(36).slice(2, 7);
    REPORT_REASONS.forEach(([value, label], i) => {
      const lab = el("label", "rp-opt");
      const input = document.createElement("input");
      input.type = "radio"; input.name = group; input.value = value;
      if (i === 0) input.checked = true;
      lab.append(input, el("span", null, label));
      reasons.append(lab);
    });
    const msgLine = el("p", "rp-msg");
    msgLine.setAttribute("role", "status");
    const row = el("div", "rp-actions");
    const send = el("button", "act primary sm", "Send report");
    send.type = "button";
    const cancel = el("button", "act sm", "Cancel");
    cancel.type = "button";
    row.append(send, cancel);
    panel.append(title, reasons, row, msgLine);

    cancel.addEventListener("click", () => {
      panel.hidden = true;
      state.openReports.delete(key);
      const btn = panel.parentNode && panel.parentNode.querySelector(".report-btn");
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
    send.addEventListener("click", async () => {
      const picked = panel.querySelector('input[type="radio"]:checked');
      if (!picked) { msgLine.textContent = "Pick a reason first."; return; }
      send.disabled = true; cancel.disabled = true;
      send.textContent = "Sending…";
      msgLine.textContent = "";
      try {
        await sendReport(entry, picked.value);
        remember(state.reported, STORE.reported, key);
        state.openReports.delete(key);
        toast("Report sent — a moderator will take a look. Thanks.");
        render();
      } catch {
        send.disabled = false; cancel.disabled = false;
        send.textContent = "Send report";
        msgLine.textContent = "Couldn't send the report. Check your connection and try again.";
      }
    });
    return panel;
  }

  function makeCard(entry) {
    const { time, card } = entry;
    const mine = isMine(entry);
    const reportKey = entry.uid || entry.id;
    const node = el("article", "card " + card.game + (mine ? " mine" : ""));
    node.dataset.id = entry.id;
    node.dataset.uid = entry.uid || "";
    const remaining = expiryOf(entry) - Date.now();
    if (remaining <= 20 * 60 * 1000) node.classList.add("soon");

    /* header: sigil + name + meta + hide */
    const top = el("div", "card-top");
    const sigil = el("div", "sigil " + card.game, GAMES[card.game].short);
    sigil.setAttribute("aria-hidden", "true");
    const who = el("div", "who");
    const name = el("b", "name" + (card.riot ? "" : " code-only"), card.riot || "Party code only");
    if (!card.riot) name.title = "This player shared a party code instead of a Riot ID";
    who.append(name);
    const when = el("span", "when");
    const whenText = el("span", null, (mine ? "Your card" : ago(time)) + " · " + left(entry));
    when.append(icon("clock"), whenText);
    who.append(when);
    node._when = whenText;
    node._entry = entry;
    const hide = el("button", "hide-btn");
    hide.type = "button";
    hide.title = "Hide this card on this device";
    hide.setAttribute("aria-label", "Hide this card on this device");
    hide.append(icon("x"));
    hide.addEventListener("click", () => {
      for (const cid of entry.ids) remember(state.hidden, STORE.hidden, cid);
      render();
      toast("Hidden on this device.");
    });
    top.append(sigil, who, hide);
    node.append(top);

    /* chips: size + mode first (what you're playing), then region and who */
    const head = el("div", "headline");
    head.append(el("span", "tag size", SIZES[card.size]), el("span", "tag mode", card.mode), el("span", "tag region", card.region));
    head.append(el("span", "tag who-tag", card.gender + " · " + card.age));
    node.append(head);

    if (mine) {
      const bar = el("div", "mine-bar");
      const badge = el("span", "mine-badge");
      badge.append(icon("check"), el("span", null, "Your card"));
      const del = el("button", "del-btn");
      del.type = "button";
      del.append(icon("trash"), el("span", null, "Remove card"));
      del.title = "Remove this card from the board for everyone";
      del.addEventListener("click", () => requestDelete(entry, del));
      bar.append(badge, el("span", "mine-hint", "Only you see this"), del);
      node.append(bar);
    }

    if (card.note) node.append(el("p", "note", card.note));

    /* contact blocks */
    if (card.party) {
      const box = el("div", "secret party");
      const info = el("div");
      info.append(el("span", "k", "Party code"), el("span", "v code", card.party));
      box.append(info);
      // A party-code-only card already has "Copy party code" as its main button;
      // the code box only gets its own Copy when a Riot ID sits beside it.
      if (card.riot) box.append(actionButton("Copy", false, () => copy(card.party, "party code")));
      node.append(box);
    }
    if (card.discord) {
      const box = el("div", "secret discord");
      const info = el("div");
      info.append(el("span", "k", "Discord"), el("span", "v", card.discord));
      box.append(info, actionButton("Copy", false, () => copy(card.discord, "Discord name")));
      node.append(box);
    }

    /* action row: Copy Riot ID (or Copy party code when there is no Riot ID),
       extra copies, then Report tucked to the right. Never a "Copy card". */
    const acts = el("div", "actions");
    const main = el("div", "actions-main");
    if (card.riot) main.append(actionButton("Copy Riot ID", true, () => copy(card.riot, "Riot ID")));
    else if (card.party) main.append(actionButton("Copy party code", true, () => copy(card.party, "party code")));
    if (card.discord) main.append(actionButton("Copy Discord", false, () => copy(card.discord, "Discord name")));

    const reported = state.reported.has(reportKey);
    const reportBtn = el("button", "report-btn" + (reported ? " done" : ""));
    reportBtn.type = "button";
    reportBtn.append(icon(reported ? "check" : "flag"), el("span", null, reported ? "Reported" : "Report"));
    reportBtn.setAttribute("aria-expanded", "false");
    const panel = reportPanel(entry);
    reportBtn.setAttribute("aria-controls", panel.id);
    if (reported) {
      reportBtn.disabled = true;
      reportBtn.title = "You already reported this card";
    } else {
      reportBtn.addEventListener("click", () => {
        panel.hidden = !panel.hidden;
        if (panel.hidden) state.openReports.delete(reportKey); else state.openReports.add(reportKey);
        reportBtn.setAttribute("aria-expanded", panel.hidden ? "false" : "true");
        if (!panel.hidden) {
          const first = panel.querySelector('input[type="radio"]:checked');
          if (first) first.focus({ preventScroll: true });
        }
      });
    }
    acts.append(main, reportBtn);
    node.append(acts, panel);
    return node;
  }

  // A card's identity and visible content. A card keeps its DOM node while
  // this stays the same, so a refresh only touches what actually changed.
  const cardKey = (entry) => entry.uid || entry.id;
  function cardSig(entry) {
    const c = entry.card;
    return JSON.stringify([
      entry.id, entry.uid || "", entry.ids.join(","), c.game, c.mode, c.size, c.region, c.age, c.gender,
      c.note || "", c.party || "", c.discord || "", c.riot || "", isMine(entry), state.reported.has(cardKey(entry)),
    ]);
  }
  // Tick the "12m ago · 5h left" line in place instead of rebuilding the card.
  function syncCardClock(node, entry) {
    if (node._when) {
      const text = (isMine(entry) ? "Your card" : ago(entry.time)) + " · " + left(entry);
      if (node._when.textContent !== text) node._when.textContent = text;
    }
    node.classList.toggle("soon", expiryOf(entry) - Date.now() <= 20 * 60 * 1000);
  }
  // A re-created card keeps its report panel open if it was open before.
  function restoreOpenReport(node, key) {
    if (!state.openReports.has(key)) return;
    const panel = node.querySelector(".report-panel");
    const btn = node.querySelector(".report-btn");
    if (panel) panel.hidden = false;
    if (btn) btn.setAttribute("aria-expanded", "true");
  }

  function render() {
    const list = $("cards");
    const empty = $("empty");
    const banner = $("banner");
    const clear = $("clear-filters");
    const filtering = !!(state.q.trim() || state.region || state.size || state.mode);

    if (state.error) {
      $("banner-text").textContent = state.error;
      banner.hidden = false;
    } else banner.hidden = true;

    const live = liveGame();
    const rows = visible();
    // Patch the cards in place: reuse every card whose content has not
    // changed, only add new cards and drop the ones that left the board.
    const keep = new Set();
    let at = 0;
    for (const row of rows) {
      const key = cardKey(row);
      const sig = cardSig(row);
      let node = state.cardNodes.get(key);
      if (!node || node._sig !== sig) {
        const fresh = makeCard(row);
        fresh._sig = sig;
        fresh._entry = row;
        restoreOpenReport(fresh, key);
        if (node && node.parentNode === list) node.replaceWith(fresh);
        node = fresh;
        state.cardNodes.set(key, node);
      }
      node._entry = row;
      syncCardClock(node, row);
      keep.add(node);
      const here = list.children[at] || null;
      if (here !== node) list.insertBefore(node, here);
      at += 1;
    }
    for (const node of [...list.children]) {
      if (!keep.has(node)) node.remove();
    }
    for (const [key, node] of [...state.cardNodes]) {
      if (!keep.has(node)) state.cardNodes.delete(key);
    }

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
        $("empty-text").textContent = "Try a different mode, region or party size, or clear the search.";
        clear.hidden = !filtering;
      }
    } else empty.hidden = true;

    renderStatus();
  }

  $("clear-filters").addEventListener("click", () => {
    state.q = ""; state.region = ""; state.size = ""; state.mode = "";
    $("q").value = ""; $("filter-region").value = ""; $("filter-size").value = ""; $("filter-mode").value = "";
    render();
  });
  $("q").addEventListener("input", (e) => { state.q = e.target.value; render(); });
  $("filter-region").addEventListener("change", (e) => { state.region = e.target.value; render(); });
  $("filter-size").addEventListener("change", (e) => { state.size = e.target.value; render(); });
  $("filter-mode").addEventListener("change", (e) => { state.mode = e.target.value; render(); });
  $("refresh-btn").addEventListener("click", () => loadBoard());
  $("banner-retry").addEventListener("click", () => loadBoard());
  document.querySelectorAll("[data-game-btn]").forEach((b) => b.addEventListener("click", () => setGame(b.getAttribute("data-game-btn"), true)));

  /* ───────────── boot ───────────── */
  fillRegions();
  let savedGame = "valorant";
  try { savedGame = localStorage.getItem(STORE.game) || "valorant"; } catch {}
  if (!GAMES[savedGame]) savedGame = "valorant";
  setGame(savedGame, false);
  prefill();
  syncExtras();
  // Remember the last picked card lifetime (1, 3, 6 or 12 hours).
  const durRadios = [...form.querySelectorAll('input[name="dur"]')];
  let savedDur = 0;
  try { savedDur = Number(localStorage.getItem(STORE.duration) || 0); } catch {}
  const durPick = durRadios.find((r) => Number(r.value) === savedDur && DURATIONS.includes(savedDur))
    || durRadios.find((r) => Number(r.value) === DEFAULT_DURATION);
  if (durPick) durPick.checked = true;
  durRadios.forEach((r) => r.addEventListener("change", () => { try { localStorage.setItem(STORE.duration, r.value); } catch {} }));
  if (state.pendingDel.size) flushTombstones();
  loadBoard();

  setInterval(() => {
    if (document.hidden) return;
    render();
    loadBoard();
  }, POLL_MS);
  // Re-render every 30 s so countdowns tick and expired cards drop off.
  setInterval(() => { if (!document.hidden) render(); }, 30 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) loadBoard(); });
})();
