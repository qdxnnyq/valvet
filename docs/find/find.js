/* Valvet Find / LOLVET Find — no-login looking-for-group board.
   Cards are posted as JSON to one topic on a pool of public ntfy servers and
   read back from their message caches. Each server keeps messages for 12
   hours, which is exactly how long a card should live. Every card carries a
   random uid so the copies on different servers show up as one card.
   Nothing here needs an account or a server of our own. */
(() => {
  "use strict";

  const TOPIC = "valvet-find-lfg-7k3m9q2x";
  // Public ntfy servers (no account needed, browser POSTs allowed, 12h cache).
  // Reads poll all of them; a post goes to all of them and needs just one to
  // accept it. envs.net is kept last because it currently caps new topics.
  const SERVERS = [
    "https://ntfy.adminforge.de",
    "https://ntfy.mzte.de",
    "https://ntfy.hostux.net",
    "https://ntfy.envs.net",
  ].map((base) => base + "/" + TOPIC);
  const LIFE_MS = 12 * 3600 * 1000;
  const COOLDOWN_MS = 20 * 1000;
  const POLL_MS = 25 * 1000;
  const MAX_CARDS = 200;

  const GAMES = {
    valorant: {
      name: "Valorant", short: "V", brand: "VALVET", mark: "../assets/mark.svg",
      title: "Valvet Find — looking for group in Valorant and League",
      modes: ["Competitive", "Unrated", "Swiftplay", "Spike Rush", "Premier", "Deathmatch", "Team Deathmatch"],
    },
    league: {
      name: "League", short: "L", brand: "LOLVET", mark: "../assets/mark-lol.svg",
      title: "LOLVET Find — looking for group in League",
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
    myIds: new Set(readJSON("valvet-find-mine", [])),
    hidden: new Set(readJSON("valvet-find-hidden", [])),
    q: "",
    region: "",
    size: "",
    mode: "",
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
    return true;
  }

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
  // mine / hidden when any of its copies is.
  const anyIn = (set, entry) => entry.ids.some((id) => set.has(id));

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
      const texts = await Promise.all(SERVERS.map((base) => readServer(base).catch(() => null)));
      if (texts.every((t) => t === null)) throw new Error("every board server failed");
      const seen = new Map();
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
          let card;
          try { card = JSON.parse(msg.message); } catch { continue; }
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
    if (back) back.firstChild.textContent = g.brand === "LOLVET" ? "LOLVET app " : "Valvet app ";
    document.title = g.title;
    document.querySelectorAll("[data-game-word]").forEach((n) => { n.textContent = g.name; });
    const brand = $("post-brand");
    if (brand) brand.textContent = g.brand === "LOLVET" ? "LOLVET · League mode" : "Valvet · Valorant";
    const foot = $("foot-brand");
    if (foot) foot.textContent = g.brand + " Find";
    $("hero-eyebrow").textContent = g.name + " · looking for group";
    $("hero-title").innerHTML = g.brand === "LOLVET"
      ? "Find someone<br /><em>to queue with.</em>"
      : "Find someone<br /><em>to queue with.</em>";
    fillModes(game, keepMode);
    try { localStorage.setItem("valvet-find-game", game); } catch {}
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

    const last = Number(localStorage.getItem("valvet-find-last-post") || 0);
    if (Date.now() - last < COOLDOWN_MS) {
      const wait = Math.ceil((COOLDOWN_MS - (Date.now() - last)) / 1000);
      setMsg("You just posted — give it " + wait + "s before posting again.");
      return;
    }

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

    const size = Number((form.querySelector('input[name="size"]:checked') || {}).value || 2);
    const card = { v: 1, uid: randomUid(), game: state.game, size, mode: $("f-mode").value, region: $("f-region").value, age, gender: $("f-gender").value, postedAt: Date.now() };
    if (riot) card.riot = riot.full;
    if (note) card.note = note;
    if (discordOn) card.discord = discord;
    if (hasParty) card.party = party;
    if (!validCard(card)) { setMsg("Something on the card didn't look right — check the fields."); return; }

    postBtn.disabled = true;
    postBtn.textContent = "Posting…";
    try {
      const posted = await postCard(card);
      localStorage.setItem("valvet-find-last-post", String(Date.now()));
      writeJSON("valvet-find-me", { game: state.game, riot: riot ? riot.full : "", age, gender: card.gender, region: card.region, discord: discordOn ? discord : "" });
      if (posted.ids.length) {
        // Remember every copy's id so the card reads as "your card" and Hide
        // removes it from all servers on this device.
        for (const id of posted.ids) state.myIds.add(id);
        writeJSON("valvet-find-mine", [...state.myIds]);
        const entry = {
          id: posted.ids[0], ids: posted.ids, uid: card.uid, time: posted.time,
          card: JSON.parse(JSON.stringify(card)),
        };
        state.cards = [entry, ...state.cards.filter((c) => c.uid !== card.uid && !posted.ids.includes(c.id))].slice(0, MAX_CARDS);
        state.loaded = true;
      }
      toast("Card posted — it's on the board for 12 hours.");
      setMsg("Posted. It's live on the board now.", true);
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
    const me = readJSON("valvet-find-me", null);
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
  const liveGame = () => state.cards.filter((c) => c.card.game === state.game && Date.now() - c.time < LIFE_MS && !anyIn(state.hidden, c));
  function visible() {
    const q = state.q.trim().toLowerCase();
    return liveGame().filter(({ card }) => {
      if (state.region && card.region !== state.region) return false;
      if (state.size && String(card.size) !== state.size) return false;
      if (state.mode && card.mode !== state.mode) return false;
      if (!q) return true;
      return [card.riot || "", card.mode, card.region, card.note || "", card.gender, String(card.size), SIZES[card.size]].join(" ").toLowerCase().includes(q);
    });
  }
  function renderStatus() {
    const status = $("board-status");
    if (!state.loaded && state.loading) { status.textContent = "Loading the board…"; return; }
    if (state.error) { status.textContent = ""; return; }
    const live = state.cards.filter((c) => Date.now() - c.time < LIFE_MS);
    $("stat-live").textContent = String(live.length);
    const shown = visible(), all = liveGame();
    status.textContent = all.length
      ? shown.length + (shown.length === 1 ? " card" : " cards") + " on the " + GAMES[state.game].name + " board" + (shown.length !== all.length ? " · " + all.length + " before filters" : "")
      : "";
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
  function actionButton(label, primary, onCopy) {
    const b = el("button", "act" + (primary ? " primary" : ""));
    b.type = "button";
    b.append(copyIcon());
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

  function makeCard(entry) {
    const { time, card } = entry;
    const mine = anyIn(state.myIds, entry);
    const node = el("article", "card" + (mine ? " mine" : ""));
    node.dataset.id = entry.id;

    const top = el("div", "card-top");
    const sigil = el("div", "sigil " + card.game, GAMES[card.game].short);
    sigil.setAttribute("aria-hidden", "true");
    const who = el("div", "who");
    who.append(el("b", null, card.riot || "Party code only"));
    who.append(el("span", "when", ago(time) + " · " + left(time) + (mine ? " · your card" : "")));
    const hide = el("button", "hide-btn", "×");
    hide.type = "button";
    hide.title = "Hide this card on this device";
    hide.setAttribute("aria-label", "Hide this card on this device");
    hide.addEventListener("click", () => {
      for (const cid of entry.ids) state.hidden.add(cid);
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
      box.append(info, actionButton("Copy", false, () => copy(card.party + (card.riot ? " (party code for " + card.riot + ")" : " (party code)"), "party code")));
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
    if (card.riot) {
      acts.append(actionButton("Add Riot ID", true, () => copy(card.riot, "Riot ID")));
      if (card.party) acts.append(actionButton("Copy party code", false, () => copy(card.party + " (party code for " + card.riot + ")", "party code")));
      else if (card.discord) acts.append(actionButton("Copy Discord", false, () => copy(card.discord, "Discord name")));
      else acts.append(actionButton("Copy card", false, () => copy(card.riot + " · " + SIZES[card.size] + " · " + card.mode + " · " + card.region, "card")));
    } else {
      acts.append(actionButton("Copy party code", true, () => copy(card.party + " (party code)", "party code")));
      if (card.discord) acts.append(actionButton("Copy Discord", false, () => copy(card.discord, "Discord name")));
    }
    node.append(acts);
    return node;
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
  try { savedGame = localStorage.getItem("valvet-find-game") || "valorant"; } catch {}
  if (!GAMES[savedGame]) savedGame = "valorant";
  setGame(savedGame, false);
  prefill();
  syncExtras();
  loadBoard();

  setInterval(() => {
    if (document.hidden) return;
    render();
    loadBoard();
  }, POLL_MS);
  setInterval(() => { if (!document.hidden) render(); }, 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) loadBoard(); });
})();
