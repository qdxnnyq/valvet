// Extras: rank-up planner, rank benchmarks, agent-pick advice, match tags and
// smart filters, VCT reminders, webhooks, restore points,
// encrypted folder sync, command palette, sidebar editing, settings search,
// streamer mode, review workspace.
const VALVET_EXTRA = (() => {
  const pref = (key) => { try { return localStorage.getItem("valvet-" + key) || ""; } catch (error) { return ""; } };
  const setPref = (key, value) => { try { localStorage.setItem("valvet-" + key, value); } catch (error) {} };
  const readBag = (key) => {
    try { const rows = JSON.parse(localStorage.getItem(key) || "{}"); return rows && typeof rows === "object" ? rows : {}; } catch (error) { return {}; }
  };
  const writeBag = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) {} };
  const matches = () => (typeof history !== "undefined" && Array.isArray(history) ? history : []);
  const mine = (match) => (typeof youOf === "function" ? youOf(match) : ((match && match.players) || []).find((p) => p && p.you)) || null;
  const mapLabel = (name) => { try { return typeof mapName === "function" ? (mapName(name) || name) : name; } catch (error) { return name; } };
  const byId = (id) => { try { return document.getElementById(id); } catch (error) { return null; } };
  const num = (value, fallback) => { const n = Number(value); return Number.isFinite(n) ? n : fallback; };
  const guard = (fn, fallback) => { try { return fn(); } catch (error) { return fallback; } };

  function matchKey(match) {
    if (!match) return "";
    if (match.id) return String(match.id);
    return [match.when || "", match.map || "", match.mode || "", match.score1 || "", match.score2 || ""].join("|");
  }

  // ---------- 1. Rank-up planner ----------
  function rankPlan(points) {
    if (!Array.isArray(points) || !points.length) return null;
    const last = points[points.length - 1];
    const tier = num(last.tier, 0);
    if (tier < 3 || tier >= 27) return { text: "You are at the top of the ladder.", log: [], games: 0 };
    const need = Math.max(0, 100 - num(last.rr, 0));
    const recent = points.slice(-10).map((p) => num(p.earned, 0));
    const avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
    const nextName = (typeof RANK_NAMES !== "undefined" && RANK_NAMES[tier + 1]) || "the next rank";
    let text;
    if (need === 0) text = "One more win takes you to " + nextName + ".";
    else if (avg > 0.2) {
      const games = Math.ceil(need / avg);
      text = need + " RR to " + nextName + " · about " + games + " game" + (games === 1 ? "" : "s") + " at +" + avg.toFixed(1) + " RR a game.";
    } else {
      text = need + " RR to " + nextName + " · recent games average " + (avg > 0 ? "+" : "") + avg.toFixed(1) + " RR, so the pace needs to climb first.";
    }
    return { text, log: points.slice(-8).reverse(), games: avg > 0.2 ? Math.ceil(need / avg) : 0 };
  }
  function paintPlanner(slot) {
    if (!slot) return;
    const plan = rankPlan(typeof rrPoints !== "undefined" ? rrPoints : []);
    if (!plan) return;
    const box = el("div", "rr-plan");
    box.append(el("h3", null, "Rank-up planner"));
    box.append(el("p", "rr-plan-line", plan.text));
    if (plan.log.length) {
      const log = el("div", "rr-log");
      for (const row of plan.log) {
        const line = el("div", "rr-log-row");
        const when = row.when ? guard(() => fmtDate(new Date(num(row.when, 0))), "") : "";
        line.append(el("span", null, (row.rank || "") + " " + num(row.rr, 0) + " RR" + (when ? " · " + when : "")));
        const earned = num(row.earned, 0);
        line.append(el("b", "rr-earned" + (earned < 0 ? " neg" : ""), (earned > 0 ? "+" : "") + earned + " RR"));
        log.append(line);
      }
      box.append(log);
    }
    slot.append(box);
  }

  // ---------- 2. Same-rank benchmarks (static baselines) ----------
  const BENCH = {
    Iron: { hs: [14, 19, 24, 29], acs: [130, 160, 190, 225], kd: [0.78, 0.9, 1.02, 1.18], win: [44, 48, 53, 59] },
    Bronze: { hs: [15, 20, 25, 31], acs: [140, 172, 205, 240], kd: [0.82, 0.94, 1.07, 1.23], win: [45, 49, 54, 60] },
    Silver: { hs: [16, 21, 27, 33], acs: [150, 185, 220, 255], kd: [0.86, 0.98, 1.11, 1.28], win: [46, 50, 55, 61] },
    Gold: { hs: [17, 23, 29, 35], acs: [160, 198, 234, 270], kd: [0.9, 1.02, 1.16, 1.33], win: [47, 51, 56, 62] },
    Platinum: { hs: [18, 24, 30, 37], acs: [170, 210, 248, 284], kd: [0.94, 1.06, 1.2, 1.38], win: [48, 52, 57, 63] },
    Diamond: { hs: [19, 25, 32, 39], acs: [180, 222, 260, 298], kd: [0.98, 1.1, 1.25, 1.43], win: [49, 53, 58, 64] },
    Ascendant: { hs: [20, 26, 33, 40], acs: [190, 232, 272, 310], kd: [1.02, 1.14, 1.29, 1.47], win: [50, 54, 59, 65] },
    Immortal: { hs: [21, 27, 34, 42], acs: [200, 244, 284, 322], kd: [1.06, 1.18, 1.33, 1.52], win: [51, 55, 60, 66] },
    Radiant: { hs: [22, 28, 36, 44], acs: [210, 255, 296, 335], kd: [1.1, 1.22, 1.38, 1.57], win: [53, 57, 62, 68] },
  };
  function rankGroup(tier) {
    const t = num(tier, 0);
    if (t >= 27) return "Radiant";
    if (t >= 24) return "Immortal";
    if (t >= 21) return "Ascendant";
    if (t >= 18) return "Diamond";
    if (t >= 15) return "Platinum";
    if (t >= 12) return "Gold";
    if (t >= 9) return "Silver";
    if (t >= 6) return "Bronze";
    return "Iron";
  }
  // percentile(): share of players at this rank who score BELOW the value.
  function percentile(value, cuts) {
    const top = [3, 12, 28, 55];
    const areas = [75, 25, 10, 2];
    if (!Number.isFinite(value) || !Array.isArray(cuts)) return null;
    let est = 0;
    for (let i = 0; i < cuts.length; i++) {
      if (value >= cuts[i]) est += areas[i];
    }
    const idx = cuts.findIndex((cut) => value < cut);
    let remain = est;
    if (idx > 0) {
      const lo = cuts[idx - 1];
      const hi = idx < cuts.length ? cuts[idx] : lo + 10;
      remain += areas[idx - 1] * Math.max(0, 1 - (value - lo) / Math.max(1, hi - lo));
    } else if (idx === 0) {
      remain += 3 * Math.max(0, 1 - (cuts[0] - value) / Math.max(1, cuts[0]));
    } else {
      remain = 100;
    }
    return Math.max(1, Math.min(99, Math.round(100 - remain)));
  }
  function actStats(rows) {
    let games = 0, wins = 0, kills = 0, deaths = 0, hsSum = 0, hsN = 0, acsSum = 0, acsN = 0, mrr = 0, mrrN = 0, acs = 0;
    for (const match of rows) {
      const you = mine(match);
      if (!you) continue;
      const hs = num(you.hs, NaN);
      const score = num(you.acs, NaN);
      if (!Number.isFinite(hs) && !Number.isFinite(score) && !you.kills) continue;
      games += 1;
      if (match.won === true) wins += 1;
      kills += num(you.kills, 0);
      deaths += num(you.deaths, 0);
      if (Number.isFinite(hs)) { hsSum += hs; hsN += 1; }
      if (Number.isFinite(score)) { acsSum += score; acsN += 1; }
      mrr += num(match.rr, num(match.rrDelta, 0));
      mrrN += 1;
    }
    void acs; void mrr; void mrrN;
    return {
      games,
      win: games ? (wins / games) * 100 : null,
      hs: hsN ? hsSum / hsN : null,
      acs: acsN ? acsSum / acsN : null,
      kd: deaths ? kills / deaths : (kills ? kills : null),
    };
  }
  function benchRows(tier, stats) {
    const cut = BENCH[rankGroup(tier)];
    const rows = [];
    const add = (label, value, key, unit) => {
      const top = percentile(value, cut ? cut[key] : null);
      if (value == null || top == null) return;
      rows.push({ label, value: Math.round(value * 10) / 10 + unit, top });
    };
    add("HS%", stats.hs, "hs", "%");
    add("ACS", stats.acs, "acs", "");
    add("K/D", stats.kd, "kd", "");
    add("Win rate", stats.win, "win", "%");
    return rows;
  }
  function paintBench() {
    const host = byId("bench-card");
    if (!host) return;
    const rows = matches().filter(Boolean);
    const stats = actStats(rows);
    const last = typeof rrPoints !== "undefined" && rrPoints.length ? rrPoints[rrPoints.length - 1] : null;
    const group = last ? rankGroup(last.tier) : "Gold";
    const list = benchRows(last ? last.tier : 12, stats);
    if (!list.length) { host.replaceChildren(); return; }
    host.replaceChildren();
    host.append(el("div", "eyebrow", "How you compare · " + group + " baseline" + (last ? " (" + (last.rank || "") + ")" : "")));
    const grid = el("div", "bench-grid");
    for (const row of list) {
      const tile = el("div", "bench-tile");
      tile.append(el("span", null, row.label + " · this act"));
      tile.append(el("b", null, row.value));
      tile.append(el("em", null, "Top " + row.top + "% for " + group));
      const bar = el("div", "bench-bar");
      const fill = el("span");
      fill.style.width = Math.max(4, Math.min(100, 100 - row.top)) + "%";
      bar.append(fill);
      tile.append(bar);
      grid.append(tile);
    }
    host.append(grid);
  }

  // ---------- 3. Agent-pick advice ----------
  function bestAgent(map) {
    const target = String(mapLabel(map || "") || "").toLowerCase();
    if (!target) return null;
    const book = {};
    for (const match of matches()) {
      const you = mine(match);
      if (!you || !you.agent || you.agent === "Picking") continue;
      if (String(mapLabel(match.map || "") || "").toLowerCase() !== target) continue;
      const row = book[you.agent] || { agent: you.agent, icon: "", games: 0, wins: 0, kills: 0, deaths: 0, hs: 0, hsN: 0 };
      if (!row.icon && you.agentIcon) row.icon = you.agentIcon;
      row.games += 1;
      if (match.won === true) row.wins += 1;
      row.kills += num(you.kills, 0);
      row.deaths += num(you.deaths, 0);
      const hs = num(you.hs, NaN);
      if (Number.isFinite(hs)) { row.hs += hs; row.hsN += 1; }
      book[you.agent] = row;
    }
    // A single game is luck, not a pattern: only agents with at least two
    // saved games on this map are recommended.
    const rows = Object.values(book).filter((row) => row.games >= 2).map((row) => ({
      ...row,
      win: row.games ? row.wins / row.games : 0,
      kd: row.deaths ? row.kills / row.deaths : row.kills,
    })).sort((a, b) => (b.win - a.win) || (b.games - a.games) || (b.kd - a.kd));
    if (!rows.length) return null;
    const best = rows[0];
    const win = Math.round(best.win * 100);
    const reason = win + "% win rate on " + mapLabel(map) + " across " + best.games + " games" + (best.win > 0.5 ? ", your strongest pick there." : ".");
    const avoid = rows.filter((row) => row.win < 0.5).sort((a, b) => a.win - b.win).slice(0, 2);
    return { best, reason, alts: rows.slice(1, 3), avoid };
  }
  // Roles your live team is still missing during agent select, so the pick can
  // say what the comp needs instead of only what wins most.
  function adviceNeeds(state) {
    const have = new Set();
    for (const player of (state && state.players) || []) {
      if (!player || player.you) continue;
      const role = guard(() => (typeof studioRole === "function" ? studioRole(player.agent) : ""), "");
      if (role) have.add(role);
    }
    const names = typeof STUDIO_ROLE_NAMES !== "undefined" ? STUDIO_ROLE_NAMES : [];
    if (!have.size || !names.length) return [];
    return names.filter((role) => !have.has(role));
  }
  // First-duel habit on this map from saved games, so the card can add one
  // concrete note without growing the page.
  function adviceHabit(map) {
    const target = String(mapLabel(map || "") || "").toLowerCase();
    let firstK = 0;
    let firstD = 0;
    for (const match of matches()) {
      if (String(mapLabel(match.map || "") || "").toLowerCase() !== target) continue;
      const you = mine(match);
      const id = String((you && you.puuid) || "").toLowerCase();
      if (!id) continue;
      for (const edge of match.edges || []) {
        if (!edge || !edge.first) continue;
        if (String(edge.kid || "").toLowerCase() === id) firstK += 1;
        if (String(edge.vid || "").toLowerCase() === id) firstD += 1;
      }
    }
    if (firstK + firstD < 4) return "";
    const share = Math.round((firstD / (firstK + firstD)) * 100);
    return "Opening duels on " + mapLabel(map) + ": you die first " + share + "% of the time (" + firstK + "K / " + firstD + "D).";
  }
  function paintAdvice() {
    const box = byId("agent-advice");
    if (!box) return;
    const state = typeof latestState !== "undefined" && latestState ? latestState : null;
    const phase = state && state.phase;
    if (!state || phase !== "Agent select" || !state.map) { box.hidden = true; return; }
    const pick = bestAgent(state.map);
    if (!pick) { box.hidden = true; return; }
    const needs = adviceNeeds(state);
    const habit = adviceHabit(state.map);
    const pickRole = guard(() => (typeof studioRole === "function" ? studioRole(pick.best.agent) : ""), "");
    const fills = pickRole && needs.includes(pickRole) ? pickRole : "";
    const sig = state.map + "|" + pick.best.agent + "|" + pick.reason + "|" + needs.join(",") + "|" + habit + "|" + pick.avoid.map((row) => row.agent).join(",");
    if (box.dataset.sig === sig && !box.hidden) return;
    box.dataset.sig = sig;
    box.replaceChildren();
    const line = el("div", "advice-main");
    const art = guard(() => (pick.best.icon && typeof cachedArt === "function" ? cachedArt(pick.best.icon) : "") || (typeof agentArt === "function" ? agentArt(pick.best.agent) : ""), "");
    if (art) {
      const img = document.createElement("img");
      img.alt = "";
      img.src = art;
      img.onerror = () => img.remove();
      line.append(img);
    }
    const text = el("div", "advice-copy");
    const head = el("div", "advice-head");
    head.append(el("div", "eyebrow", "Agent pick for " + mapLabel(state.map)));
    if (fills) head.append(el("span", "advice-chip", "Fills " + fills));
    else if (needs.length) head.append(el("span", "advice-chip", "Team lacks " + needs.join(" / ")));
    text.append(head);
    text.append(el("b", null, "Try " + pick.best.agent));
    text.append(el("div", "sub", pick.reason));
    const conf = el("div", "advice-bar");
    conf.title = Math.round(pick.best.win * 100) + "% win rate on this map";
    const fill = document.createElement("span");
    fill.style.width = Math.max(4, Math.min(100, Math.round(pick.best.win * 100))) + "%";
    conf.append(fill);
    text.append(conf);
    line.append(text);
    box.append(line);
    const notes = [];
    if (habit) notes.push(habit);
    if (pick.avoid.length) notes.push("Avoid: " + pick.avoid.map((row) => row.agent + " (" + Math.round(row.win * 100) + "%)").join(", "));
    if (pick.alts.length) notes.push("Also solid: " + pick.alts.map((row) => row.agent + " (" + Math.round(row.win * 100) + "%)").join(", "));
    if (notes.length) box.append(el("p", "advice-alt", notes.join(" · ")));
    box.hidden = false;
  }

  // ---------- 4. Tags, stars, smart filters ----------
  function metaAll() { return readBag("valvet-match-meta"); }
  function metaOf(match) {
    const row = metaAll()[matchKey(match)];
    return row && typeof row === "object" ? { star: !!row.star, tags: Array.isArray(row.tags) ? row.tags : [] } : { star: false, tags: [] };
  }
  function saveMeta(match, meta) {
    const all = metaAll();
    const key = matchKey(match);
    const clean = { star: !!meta.star, tags: (meta.tags || []).map((t) => String(t).trim().slice(0, 20)).filter(Boolean).slice(0, 6) };
    if (!clean.star && !clean.tags.length) delete all[key]; else all[key] = clean;
    writeBag("valvet-match-meta", all);
    try { if (typeof recentKey !== "undefined") recentKey = ""; } catch (error) {}
    if (typeof drawRecent === "function" && typeof tab !== "undefined" && tab === "history") drawRecent(matches());
  }
  function smartFilter() { return pref("hist-smart"); }
  function passesSmart(match) {
    const mode = smartFilter();
    if (!mode) return true;
    const meta = metaOf(match);
    switch (mode) {
      case "wins": return match.won === true;
      case "losses": return match.won === false;
      case "close": {
        const a = Math.max(num(match.score1, 0), num(match.score2, 0));
        const b = Math.min(num(match.score1, 0), num(match.score2, 0));
        return a === 13 && b === 11;
      }
      case "stomp": return Math.min(num(match.score1, 0), num(match.score2, 0)) <= 4 && match.won === true;
      case "starred": return meta.star;
      case "tagged": return meta.tags.length > 0;
      case "week": {
        const when = Date.parse(match.when || 0);
        return Number.isFinite(when) && when >= Date.now() - 7 * 86400000;
      }
      case "friend": return guard(() => typeof withFriend === "function" && withFriend(match), false);
      case "bigkd": {
        const you = (match.players || []).find((player) => player && player.you);
        if (!you) return false;
        const kills = num(you.kills, 0);
        const deaths = num(you.deaths, 0);
        return kills >= 15 && kills / Math.max(1, deaths) >= 1.5;
      }
      case "highhs": {
        const you = (match.players || []).find((player) => player && player.you);
        return !!you && num(String(you.hs || "").replace("%", ""), 0) >= 25;
      }
      case "overtime": return Math.max(num(match.score1, 0), num(match.score2, 0)) >= 14;
      case "month": {
        const when = Date.parse(match.when || 0);
        return Number.isFinite(when) && when >= Date.now() - 30 * 86400000;
      }
      default: return true;
    }
  }
  function metaBadges(match) { return metaOf(match); }
  function searchBlob(match) {
    const meta = metaOf(match);
    return (meta.star ? "starred " : "") + meta.tags.join(" ");
  }
  function tagBar(match) {
    const meta = metaOf(match);
    const bar = el("div", "tag-bar");
    const star = el("button", "star-btn" + (meta.star ? " on" : ""), meta.star ? "★" : "☆");
    star.type = "button";
    star.title = meta.star ? "Remove star" : "Star this match";
    star.setAttribute("aria-label", star.title);
    star.setAttribute("aria-pressed", meta.star ? "true" : "false");
    star.onclick = (event) => { event.preventDefault(); event.stopPropagation(); meta.star = !meta.star; saveMeta(match, meta); };
    bar.append(star);
    for (const tag of meta.tags) {
      const chip = el("button", "tag-chip", "#" + tag);
      chip.type = "button";
      chip.title = "Remove tag";
      chip.onclick = (event) => { event.preventDefault(); event.stopPropagation(); meta.tags = meta.tags.filter((t) => t !== tag); saveMeta(match, meta); };
      bar.append(chip);
    }
    const input = document.createElement("input");
    input.className = "tag-input";
    input.placeholder = "+ tag";
    input.setAttribute("aria-label", "Add a tag");
    input.onclick = (event) => event.stopPropagation();
    input.onkeydown = (event) => {
      if (event.key !== "Enter" && event.key !== ",") return;
      event.preventDefault();
      event.stopPropagation();
      const value = input.value.trim().replace(/^#/, "").slice(0, 20);
      if (!value) return;
      if (meta.tags.indexOf(value) < 0) meta.tags.push(value);
      saveMeta(match, meta);
    };
    bar.append(input);
    return bar;
  }

  // ---------- 6. VCT calendar reminders ----------
  const worldNow = () => new Date();
  function parseEventRange(raw) {
    const text = String(raw || "").trim();
    const iso = text.match(/(\d{4}-\d{2}-\d{2})\s*(?:-|–|—|to)\s*(\d{4}-\d{2}-\d{2})/i);
    if (iso) {
      const a = new Date(iso[1] + "T00:00:00"), b = new Date(iso[2] + "T23:59:59");
      if (!Number.isNaN(a.getTime()) && !Number.isNaN(b.getTime())) return [a, b];
    }
    return null;
  }
  function vctUpcoming() {
    const page = readBag("valvet-cache-esports");
    const events = Array.isArray(page.events) ? page.events : (() => { try { return JSON.parse(localStorage.getItem("valvet-cache-esports") || "{}").events || []; } catch (error) { return []; } })();
    void page;
    const now = worldNow();
    const out = [];
    for (const event of events) {
      if (!event || !event.name) continue;
      const status = String(event.status || "").toLowerCase();
      if (/inactive|complet|finish|cancel|past/.test(status)) continue;
      const range = parseEventRange(event.dates);
      if (range) {
        const days = (range[0].getTime() - now.getTime()) / 86400000;
        if (days > -1 && days < 2) {
          const live = days < 0;
          out.push({
            name: event.name,
            when: live ? "is running now" : days < 1 ? "starts today" : "starts tomorrow",
            status, live: live || /ongo|live|progress|running/.test(status),
            from: range[0], until: range[1] || new Date(range[0].getTime() + 5 * 86400000),
          });
        }
      } else if (/ongo|live|progress|running/.test(status) || status === "active") {
        out.push({ name: event.name, when: "is live now", status, live: true });
      }
    }
    return out.slice(0, 3);
  }
  function paintVctRemind() {
    const note = document.querySelector(".vct-bar .vct-note");
    if (!note) return;
    const rows = vctUpcoming();
    if (!rows.length || pref("vct-remind") !== "on") { note.hidden = true; note.textContent = ""; return; }
    const now = worldNow().getTime();
    note.textContent = rows.map((r) => {
      let left = "";
      try {
        const end = r.until ? r.until.getTime() : 0;
        const start = r.from ? r.from.getTime() : 0;
        if (end && end > now && (r.live || /live|ongoing/i.test(String(r.status || "")))) left = " · live, ends in " + Math.max(1, Math.round((end - now) / 3600000)) + "h";
        else if (start && start > now) left = " · starts in " + Math.max(1, Math.round((start - now) / 3600000)) + "h";
      } catch (error) {}
      return r.name + " " + r.when + left;
    }).join(" · ");
    note.hidden = false;
  }
  function vctButton() {
    const root = byId("esports");
    if (!root || root.querySelector(".vct-bar")) return;
    const bar = el("div", "vct-bar");
    const remind = el("label", "vct-remind");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = pref("vct-remind") === "on";
    box.onchange = () => { setPref("vct-remind", box.checked ? "on" : "off"); paintVctRemind(); };
    remind.append(box, el("span", null, "Show VCT reminders here (live now or starting within two days)"));
    bar.append(remind);
    const note = el("p", "sub vct-note");
    note.hidden = true;
    bar.append(note);
    const first = root.firstChild;
    if (first && first.classList && first.classList.contains("saved-bar")) first.after(bar); else root.prepend(bar);
    paintVctRemind();
  }

  // ---------- 7. Outbound webhooks ----------
  function hookEvent(event, data) {
    const url = pref("webhook-url").trim();
    if (!url) return Promise.resolve();
    return fetch("/api/webhook", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, event, data: data || {} }),
    }).then((res) => res.json()).then((out) => {
      const note = byId("set-webhook-note");
      if (note) note.textContent = out && out.ok ? "Last webhook: " + event + " delivered." : "Webhook failed: " + ((out && out.error) || "no response");
      return out;
    }).catch(() => null);
  }
  let lastPhase = "";
  let lastRank = "";
  function hookTick() {
    const state = typeof latestState !== "undefined" && latestState ? latestState : null;
    const inMatch = !!(state && (state.phase === "Agent select" || state.phase === "In game" || state.phase === "Loading lobby"));
    const prevIn = lastPhase === "Agent select" || lastPhase === "In game" || lastPhase === "Loading lobby";
    if (state) {
      if (inMatch && !prevIn && (pref("webhook-found") === "on" || true) && pref("webhook-url")) {
        if (pref("webhook-found") !== "off") hookEvent("match_found", { map: state.map || "", mode: state.mode || "", phase: state.phase || "" });
      }
      if (!inMatch && prevIn && pref("webhook-ended") !== "off") hookEvent("match_ended", { map: lastMap || "", mode: lastMode || "" });
      if (inMatch) { lastMap = state.map || lastMap; lastMode = state.mode || lastMode; }
      lastPhase = state.phase || "";
    }
    const points = typeof rrPoints !== "undefined" ? rrPoints : [];
    if (points.length) {
      const last = points[points.length - 1];
      const tag = (last.tier || "") + "|" + (last.rank || "");
      if (lastRank && tag !== lastRank && pref("webhook-rank") !== "off" && pref("webhook-url")) {
        hookEvent("rank_change", { rank: last.rank || "", rr: last.rr, earned: last.earned, previous: lastRank });
      }
      lastRank = tag;
    }
    if (hookTick.armed) hookTick.armed = false;
  }
  let lastMap = "", lastMode = "";

  // ---------- 8. Restore points ----------
  async function backupsCall(action, name) {
    const res = await fetch("/api/backups", {
      method: action ? "POST" : "GET", headers: { "Content-Type": "application/json" },
      body: action ? JSON.stringify({ action, name: name || "" }) : undefined,
    });
    return res.json();
  }
  function paintBackups(data) {
    const list = byId("backup-list");
    const note = byId("backup-note");
    const undo = byId("backup-undo");
    if (!list) return;
    list.replaceChildren();
    const rows = (data && data.backups) || [];
    if (!rows.length) list.append(el("p", "sub", "No restore points yet. Press Create restore point to make one now."));
    for (const row of rows.slice(0, 8)) {
      const line = el("div", "backup-row");
      const text = el("div", "grow");
      const when = guard(() => fmtStamp(row.when), row.when || "");
      text.append(el("b", null, (row.auto ? "Auto" : row.reason === "before-restore" ? "Safety before restore" : "Manual") + " · " + when));
      text.append(el("small", null, (row.files || []).length + " files · " + Math.max(1, Math.round(num(row.bytes, 0) / 1024)) + " KB"));
      line.append(text);
      const restore = el("button", "tiny", "Restore");
      restore.type = "button";
      restore.onclick = async () => {
        if (note) note.textContent = "Restoring…";
        const out = await backupsCall("restore", row.name).catch(() => null);
        if (note) note.textContent = out && out.ok ? out.message : (out && out.error) || "Restore failed.";
        if (out && out.ok) { paintBackups(out); return; }
      };
      line.append(restore);
      list.append(line);
    }
    if (undo) undo.hidden = !(data && data.undo);
    const every = byId("backup-every");
    if (every && data && data.every) every.value = data.every;
    const everyNote = byId("backup-every-note");
    if (everyNote && data && data.every) {
      everyNote.textContent = data.every === "off"
        ? "Automatic restore points are off. Create restore point still works any time."
        : data.every === "manual"
          ? "Restore points are only made when you press Create restore point."
          : data.every === "weekly"
            ? "A new restore point is saved once a week while Valvet is open, and the newest 12 are kept."
            : data.every === "monthly"
              ? "A new restore point is saved once a month while Valvet is open, and the newest 12 are kept."
              : "Once a day is the default. A new restore point is saved when you open Valvet if the newest one is more than a day old, and the newest 12 are kept.";
    }
    if (note && data && !note.textContent) note.textContent = "";
  }
  async function loadBackups() {
    try { paintBackups(await backupsCall("")); } catch (error) { const note = byId("backup-note"); if (note) note.textContent = "Couldn't read restore points."; }
  }

  // ---------- 9. Encrypted folder sync ----------
  async function syncCall(action) {
    const folder = (byId("set-sync-folder") || {}).value || "";
    const passphrase = (byId("set-sync-pass") || {}).value || "";
    const note = byId("set-sync-note");
    if (note) note.textContent = action === "status" ? "Checking…" : "Working…";
    try {
      const res = await fetch("/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, folder, passphrase }) });
      const out = await res.json();
      if (note) note.textContent = out && out.ok ? (out.message || "Done.") : (out && out.error) || "Sync failed.";
      if (out && out.ok && action === "status" && out.exists) note.textContent = "Encrypted sync file found (" + Math.round(num(out.size, 0) / 1024) + " KB, " + guard(() => fmtStamp(out.modified), out.modified) + ").";
      if (out && out.ok && action !== "status" && action !== "push") {
        if (typeof loadAct === "function") guard(() => loadAct(true));
        if (typeof drawRecent === "function" && typeof tab !== "undefined" && tab === "history") guard(() => drawRecent(matches()));
      }
    } catch (error) { if (note) note.textContent = "Sync failed."; }
  }

  // ---------- 10. Command palette ----------
  let paletteItems = [];
  let paletteIndex = 0;
  let paletteLastFocus = null;
  function paletteSources() {
    const items = [];
    const seenPages = new Set();
    if (typeof TABS !== "undefined") {
      for (const name of TABS) {
        if (guard(() => tabHidden(name), false)) continue;
        const button = byId("tab-" + name);
        const label = button && button.textContent ? button.textContent.trim() : name;
        if (!label || seenPages.has(name)) continue;
        seenPages.add(name);
        items.push({ kind: "Page", title: label, sub: "Go to page", run: () => setTab(name, true) });
      }
    }
    const bag = metaAll();
    const players = new Map();
    for (const match of matches()) {
      for (const player of match.players || []) {
        if (!player || !player.name) continue;
        const key = String(player.name + "#" + (player.tag || "")).toLowerCase();
        if (!players.has(key)) players.set(key, { name: player.name, tag: player.tag || "" });
      }
      if (match.map) items.push({ kind: "Match", title: mapLabel(match.map) + " " + score(match.score1) + "–" + score(match.score2), sub: [match.agent, guard(() => fmtDate(match.when), "")].filter(Boolean).join(" · "), run: () => guard(() => openMatchSheet(match)) });
      if (bag[matchKey(match)]) for (const t of bag[matchKey(match)].tags || []) items.push({ kind: "Tag", title: "#" + t, sub: "Filter history by tag", run: () => { const q = byId("match-query"); if (q) q.value = t; setTab("history", true); if (typeof drawRecent === "function") drawRecent(matches()); } });
      if (players.size > 60) break;
    }
    for (const player of [...players.values()].slice(0, 60)) {
      items.push({ kind: "Player", title: player.name + (player.tag ? "#" + player.tag : ""), sub: "Search history for this player", run: () => { const q = byId("match-query"); if (q) q.value = player.name; setTab("history", true); if (typeof drawRecent === "function") drawRecent(matches()); } });
    }
    if (typeof MAP_DEFS !== "undefined" && MAP_DEFS) { for (const key of Object.keys(MAP_DEFS)) items.push({ kind: "Map", title: mapLabel(key), sub: "Open maps", run: () => setTab("maps", true) }); }
    document.querySelectorAll("#pane-settings .set-card").forEach((card) => {
      const title = guard(() => card.querySelector("h2"), null);
      const text = title && title.textContent ? title.textContent.trim() : "";
      if (!text) return;
      const tab = card.dataset.set || "look";
      items.push({ kind: "Setting", title: text, sub: "Settings · " + tab, run: () => paletteSetting(tab, text) });
    });
    // Actions: quick switches that would otherwise take a few clicks.
    const clickChip = (name) => {
      const chip = [...document.querySelectorAll("#swatches .theme-chip, #sample-swatches .theme-chip")].find((node) => ((node.querySelector("span") || {}).textContent || "").trim() === name);
      if (chip) chip.click();
    };
    const actions = [
      { title: "Collapse or expand the sidebar", sub: "Mini-rail switch", run: () => { const b = byId("rail-toggle"); if (b) b.click(); } },
      { title: "Open keyboard shortcuts", sub: "Help overlay", run: () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "?", bubbles: true })) },
      { title: "Toggle streamer mode", sub: "Hide Riot IDs and notes", run: () => { setPref("streamer", pref("streamer") === "on" ? "off" : "on"); guard(() => applyStreamer()); } },
      { title: "Copy system report", sub: "Version, platform, saved data counts", run: () => guard(() => moreCopyReport()) },
      { title: "Clear the history smart filter", sub: "Show every saved match", run: () => { const s = byId("hist-smart"); if (s) { s.value = ""; s.dispatchEvent(new Event("change")); } } },
      { title: "Export a backup file", sub: "Settings to valvet-backup.json", run: () => { const b = byId("set-export"); if (b) b.click(); } },
      { title: "Save the current history view", sub: "Keeps smart filter, picks, and search", run: () => guard(() => gapsSaveCurrentView()) },
    ];
    for (const name of ["Valvet", "Ember", "VCT Red", "Sunset", "Ocean", "Forest", "Sakura", "Mono"]) {
      actions.push({ title: "Theme: " + name, sub: "Switch the colours", run: () => clickChip(name) });
    }
    for (const action of actions) items.push({ kind: "Action", title: action.title, sub: action.sub, run: action.run });
    // Friends in the client, saved history views, and journal notes.
    const live = (typeof latestState !== "undefined" && latestState) || null;
    const friendRows = [...((live && live.friends) || []), ...((live && live.party) || [])];
    const seenFriends = new Set();
    for (const person of friendRows) {
      if (!person || !person.name) continue;
      const key = String(person.name + "#" + (person.tag || "")).toLowerCase();
      if (seenFriends.has(key)) continue;
      seenFriends.add(key);
      items.push({ kind: "Friend", title: person.name + (person.tag ? "#" + person.tag : ""), sub: "Show on Friends", run: () => setTab("friends", true) });
    }
    try {
      const journal = typeof studioJournalRead === "function" ? studioJournalRead() : {};
      for (const entry of Object.entries(journal || {}).slice(0, 8)) {
        if (!entry[1]) continue;
        items.push({ kind: "Note", title: String(entry[1]).slice(0, 70), sub: "Journal note · open Coach", run: () => setTab("coach", true) });
      }
    } catch (error) {}
    try {
      const views = JSON.parse(localStorage.getItem("valvet-hist-views") || "[]");
      for (const view of Array.isArray(views) ? views : []) {
        if (!view || !view.name) continue;
        items.push({ kind: "View", title: view.name, sub: "Apply saved history view", run: () => { setTab("history", true); guard(() => gapsApplyView(view)); } });
      }
    } catch (error) {}
    return items.slice(0, 340);
  }
  function paletteSetting(tabName, text) {
    setTab("settings", true);
    guard(() => applySetTab(tabName));
    const q = byId("set-search");
    if (q) { q.value = text; q.dispatchEvent(new Event("input")); }
    guard(() => {
      for (const card of document.querySelectorAll("#pane-settings .set-card")) {
        if (!card.hidden && /h2/i.test("h2") && String(card.textContent || "").includes(text)) { card.scrollIntoView({ block: "center" }); const heading = card.querySelector("h2"); if (heading) heading.classList.add("flash-hit"); break; }
      }
    });
  }
  const PALETTE_KINDS = { Page: 8, Action: 7, View: 6, Friend: 5, Player: 4, Map: 3, Match: 2, Tag: 2, Note: 1, Setting: 1, Recent: 9 };
  function paletteRecentRead() {
    try { const list = JSON.parse(localStorage.getItem("valvet-search-recent") || "[]"); return Array.isArray(list) ? list.filter((row) => row && row.title).slice(0, 5) : []; } catch (error) { return []; }
  }
  function paletteRemember(item) {
    if (!item || item.kind === "Recent") return;
    try {
      const list = paletteRecentRead().filter((row) => !(row.title === item.title && row.kind === item.kind));
      list.unshift({ kind: item.kind, title: item.title, sub: item.sub || "" });
      localStorage.setItem("valvet-search-recent", JSON.stringify(list.slice(0, 5)));
    } catch (error) {}
  }
  function paletteScore(item, q, words) {
    const title = String(item.title || "").toLowerCase();
    const hay = (item.kind + " " + item.title + " " + (item.sub || "")).toLowerCase();
    if (!words.every((w) => hay.includes(w))) return -1;
    let score = (PALETTE_KINDS[item.kind] || 0) * 2;
    if (!q) return score;
    if (title === q) score += 120;
    else if (title.startsWith(q)) score += 80;
    else if (title.includes(q)) score += 45;
    for (const w of words) {
      const tokens = title.split(/[\s·#\/\-]+/);
      if (tokens.some((t) => t.startsWith(w))) score += 22;
      else if (title.includes(w)) score += 8;
    }
    score -= title.length * 0.15;
    return score;
  }
  function paletteMark(text, q) {
    const raw = String(text || "");
    if (!q) return [document.createTextNode(raw)];
    const at = raw.toLowerCase().indexOf(q);
    if (at < 0) return [document.createTextNode(raw)];
    const mark = document.createElement("mark");
    mark.textContent = raw.slice(at, at + q.length);
    return [document.createTextNode(raw.slice(0, at)), mark, document.createTextNode(raw.slice(at + q.length))];
  }
  function paintPalette() {
    const list = byId("cmdk-list");
    if (!list) return;
    const q = ((byId("cmdk-input") || {}).value || "").trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    const rank = paletteItems
      .map((item, index) => ({ item, index, score: paletteScore(item, q, words) }))
      .filter((row) => row.score >= 0)
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map((row) => row.item);
    let all = rank;
    if (!q) {
      const recent = paletteRecentRead().map((row) => ({
        kind: "Recent",
        title: row.title,
        sub: "Recent · " + row.kind,
        run: () => { const hit = paletteItems.find((item) => item.title === row.title && item.kind === row.kind); if (hit) guard(() => hit.run()); },
      }));
      all = recent.concat(rank);
    }
    paletteIndex = Math.max(0, Math.min(paletteIndex, Math.max(0, all.length - 1)));
    list.replaceChildren();
    if (!all.length) { list.append(el("div", "empty", "No matches for \u201c" + q + "\u201d. Try a player, map, page, or action name.")); return; }
    all.slice(0, 60).forEach((item, index) => {
      const row = el("button", "cmdk-item" + (index === paletteIndex ? " on" : ""));
      row.type = "button";
      row.setAttribute("role", "option");
      const title = el("span");
      title.append(...paletteMark(item.title, q));
      row.append(title, el("small", null, item.kind + " · " + (item.sub || "")));
      row.onmouseenter = () => { paletteIndex = index; };
      row.onclick = () => { closePalette(); paletteRemember(item); guard(() => item.run()); };
      list.append(row);
      if (index === paletteIndex) palettePick = item;
    });
    paletteShown = all;
  }
  let paletteShown = [];
  let palettePick = null;
  function openPalette() {
    const box = byId("cmdk");
    if (!box) return;
    paletteLastFocus = document.activeElement || null;
    paletteItems = guard(() => paletteSources(), []);
    paletteIndex = 0;
    const input = byId("cmdk-input");
    if (input) { input.value = ""; }
    paintPalette();
    box.hidden = false;
    if (input) input.focus();
  }
  function closePalette() {
    const box = byId("cmdk");
    if (box) box.hidden = true;
    if (paletteLastFocus && paletteLastFocus.focus) guard(() => paletteLastFocus.focus());
  }
  function paletteKey(event) {
    const box = byId("cmdk");
    if (!box || box.hidden) return;
    if (event.key === "Escape") { event.preventDefault(); closePalette(); return; }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!paletteShown.length) return;
      paletteIndex = (paletteIndex + (event.key === "ArrowDown" ? 1 : -1) + paletteShown.length) % paletteShown.length;
      paintPalette();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const item = paletteShown[paletteIndex] || palettePick;
      if (!item) return;
      closePalette();
      paletteRemember(item);
      guard(() => item.run());
    }
  }

  // ---------- 11. Sidebar favourites and ordering ----------
  function navGroups() {
    const nav = document.querySelector("nav.nav");
    if (!nav) return [];
    const groups = [];
    let current = { label: null, buttons: [] };
    for (const kid of [...nav.children]) {
      if (kid.classList && kid.classList.contains("nav-label")) { if (current.buttons.length || current.label) groups.push(current); current = { label: kid, buttons: [] }; }
      else if (kid.tagName === "BUTTON" && kid.id && kid.id.startsWith("tab-")) current.buttons.push(kid);
    }
    groups.push(current);
    return groups;
  }
  function navOrder() { const rows = readBag("valvet-nav-order"); return Array.isArray(rows.order) ? rows.order : []; }
  function navPins() { const rows = readBag("valvet-nav-order"); return Array.isArray(rows.pins) ? rows.pins : []; }
  // Sidebar groups always open expanded. Folding only lasts while Valvet is
  // running, so a stray click can never hide a group after a restart.
  let foldedNow = {};
  function foldedGroups() { return foldedNow; }
  function saveNav(order, pins) { writeBag("valvet-nav-order", { order: order || navOrder(), pins: pins || navPins() }); syncSidebar(); }
  function navGroupKey(label) {
    if (!label.dataset.navKey) label.dataset.navKey = label.textContent.trim();
    return label.dataset.navKey;
  }
  // The order the sidebar ships with, captured before any reorder touches the
  // DOM. Reset falls back to this instead of whatever order is on screen.
  const navDefault = [];
  function syncSidebar() {
    const nav = document.querySelector("nav.nav");
    if (!nav) return;
    if (!navDefault.length) {
      for (const kid of nav.children) {
        if (kid.tagName === "BUTTON" && kid.id && kid.id.startsWith("tab-")) navDefault.push(kid.id);
      }
    }
    const savedOrder = navOrder();
    const order = savedOrder.length ? savedOrder : navDefault;
    const pins = new Set(navPins());
    const folded = foldedGroups();
    guard(() => { if (localStorage.getItem("valvet-nav-folded") != null) localStorage.removeItem("valvet-nav-folded"); });
    const kids = [...nav.children];
    for (const group of navGroups()) {
      // Find the fixed node that ends this group (the next label, or null to append).
      const labelAt = group.label ? kids.indexOf(group.label) : -1;
      let end = null;
      if (labelAt >= 0) { for (let i = labelAt + 1; i < kids.length; i++) { if (kids[i].classList && kids[i].classList.contains("nav-label")) { end = kids[i]; break; } } }
      const sorted = group.buttons.slice().sort((a, b) => {
        const pa = pins.has(a.id) ? 0 : 1, pb = pins.has(b.id) ? 0 : 1;
        if (pa !== pb) return pa - pb;
        const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      });
      const key = group.label ? navGroupKey(group.label) : "";
      const isFolded = !!folded[key];
      for (const button of sorted) {
        if (button.nextSibling !== end && (end ? button !== end.previousSibling || true : nav.lastChild !== button)) nav.insertBefore(button, end);
        button.classList.toggle("nav-pinned", pins.has(button.id));
        if (group.label) {
          // A folded group keeps the page you are on visible; the rest wait behind
          // the group label, which always stays so it can be opened again.
          const keep = isFolded && button.classList.contains("on");
          button.dataset.folded = isFolded ? "1" : "0";
          button.hidden = guard(() => tabHidden(button.id.replace(/^tab-/, "")), false) || (isFolded && !keep);
        }
      }
      if (!group.label) continue;
      const label = group.label;
      if (label.dataset.bound !== "1") {
        label.dataset.bound = "1";
        label.classList.add("nav-fold");
        label.setAttribute("role", "button");
        label.setAttribute("tabindex", "0");
        const toggle = () => {
          const name = navGroupKey(label);
          foldedNow[name] = !foldedNow[name];
          syncSidebar();
        };
        label.addEventListener("click", toggle);
        label.addEventListener("keydown", (event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          toggle();
        });
      }
      const avail = group.buttons.filter((button) => !guard(() => tabHidden(button.id.replace(/^tab-/, "")), false));
      const hidden = isFolded ? avail.filter((button) => button.hidden).length : 0;
      const pages = (n) => n + " " + (n === 1 ? "page" : "pages");
      let count = label.querySelector(".nav-fold-count");
      if (hidden > 0) {
        if (!count) { count = el("span", "nav-fold-count"); label.append(count); }
        count.textContent = String(hidden);
      } else if (count) {
        count.remove();
      }
      label.classList.toggle("folded", isFolded);
      label.setAttribute("aria-expanded", isFolded ? "false" : "true");
      label.setAttribute("aria-label", isFolded ? "Show " + (hidden > 0 ? pages(hidden) + " hidden in " : "") + key : "Fold " + key + " (" + pages(avail.length) + ")");
      label.title = isFolded ? (hidden > 0 ? "Show " + pages(hidden) + " hidden in " + key : "Show " + key) : "Fold " + key + " (" + pages(avail.length) + ")";
    }
    guard(() => applyHiddenNav());
  }
  function openNavEdit() {
    const box = byId("nav-edit");
    const body = byId("nav-edit-body");
    if (!box || !body) return;
    body.replaceChildren();
    const order = navOrder().length ? navOrder() : navDefault;
    const pins = new Set(navPins());
    for (const group of navGroups()) {
      const wrap = el("div", "nav-edit-group");
      if (group.label) wrap.append(el("h3", null, navGroupKey(group.label)));
      const ids = group.buttons.map((b) => b.id).sort((a, b) => {
        const ia = order.indexOf(a), ib = order.indexOf(b);
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      });
      for (const id of ids) {
        const button = byId(id);
        if (!button) continue;
        const row = el("div", "nav-edit-row");
        row.append(el("span", null, button.textContent.trim()));
        const pin = el("button", "tiny" + (pins.has(id) ? " on" : ""), pins.has(id) ? "Pinned" : "Pin");
        pin.type = "button";
        pin.onclick = () => { if (pins.has(id)) pins.delete(id); else pins.add(id); saveNav(undefined, [...pins]); openNavEdit(); };
        const up = el("button", "tiny", "↑"); up.type = "button"; up.setAttribute("aria-label", "Move up");
        const down = el("button", "tiny", "↓"); down.type = "button"; down.setAttribute("aria-label", "Move down");
        const swap = (delta) => {
          const list = ids.slice();
          const at = list.indexOf(id);
          const to = at + delta;
          if (to < 0 || to >= list.length) return;
          list.splice(at, 1); list.splice(to, 0, id);
          const merged = navOrder().filter((x) => !list.includes(x)).concat(list);
          saveNav(merged, [...pins]);
          openNavEdit();
        };
        up.onclick = () => swap(-1);
        down.onclick = () => swap(1);
        row.append(pin, up, down);
        wrap.append(row);
      }
      body.append(wrap);
    }
    box.hidden = false;
  }
  function closeNavEdit() { const box = byId("nav-edit"); if (box) box.hidden = true; }

  // ---------- 12. Settings search and per-tab reset ----------
  function settingsSearch() {
    const input = byId("set-search");
    if (!input) return;
    const q = input.value.trim().toLowerCase();
    const note = byId("set-search-note");
    const cards = [...document.querySelectorAll("#pane-settings .set-card")];
    const allowed = (() => { try { return [localStorage.getItem("valvet-set-tab") || "look"]; } catch (error) { return ["look"]; } })();
    void allowed;
    if (!q) {
      if (note) note.hidden = true;
      cards.forEach((card) => { card.dataset.searchHidden = ""; });
      guard(() => applySetTab(localStorage.getItem("valvet-set-tab") || "look"));
      return;
    }
    let hits = 0;
    for (const card of cards) {
      if (card.id === "developer-card") { card.hidden = true; continue; }
      const match = String(card.textContent || "").toLowerCase().includes(q);
      card.hidden = !match;
      if (match) hits += 1;
    }
    if (note) { note.hidden = false; note.textContent = hits ? hits + " settings card" + (hits === 1 ? "" : "s") + " match \"" + input.value.trim() + "\"." : "No settings match \"" + input.value.trim() + "\"."; }
  }
  const RESET_KEYS = {
    look: ["valvet-colours", "valvet-corners", "valvet-motion", "valvet-glass", "valvet-text-scale", "valvet-high-contrast", "valvet-size", "valvet-compact", "valvet-minimal", "valvet-cats", "valvet-light", "valvet-light-power", "valvet-lights", "valvet-backdrop", "valvet-dpi", "valvet-edpi-target", "valvet-friend-edpi"],
    sound: ["valvet-sound", "valvet-volume", "valvet-result-volume", "valvet-pack", "valvet-soundpack", "valvet-chime", "valvet-win", "valvet-loss", "valvet-ready", "valvet-join", "valvet-alert-profile", "valvet-friend-sound", "valvet-watch-sound", "valvet-played-sound", "valvet-quiet-from", "valvet-quiet-to"],
    window: ["valvet-hidden-tabs", "valvet-polling"],
    share: ["valvet-share-discord"],
    discord: ["valvet-discord", "valvet-discord-url", "valvet-discord-status", "valvet-discord-app", "valvet-discord-rounds", "valvet-discord-live", "valvet-discord-end", "valvet-discord-watch", "valvet-discord-unfriend"],
    storage: ["valvet-backup-every"],
    keys: ["valvet-keys"],
    extras: ["valvet-streamer", "valvet-broadcast-layout", "valvet-density", "valvet-webhook-url", "valvet-webhook-found", "valvet-webhook-ended", "valvet-webhook-rank"],
  };
  function resetTab() {
    const tabName = guard(() => localStorage.getItem("valvet-set-tab") || "look", "look");
    for (const key of RESET_KEYS[tabName] || []) guard(() => localStorage.removeItem(key));
    const note = byId("set-search-note");
    if (note) { note.hidden = false; note.textContent = "Reset " + tabName + " settings. Reloading to apply…"; }
    setPref("set-tab", tabName);
    setTimeout(() => { try { location.reload(); } catch (error) {} }, 350);
  }

  // ---------- 13. Streamer mode + density ----------
  function applyStreamer() {
    const on = pref("streamer") === "on";
    document.body.classList.toggle("streamer", on);
    const box = byId("set-streamer");
    if (box) box.checked = on;
  }
  function applyDensity() {
    document.body.dataset.density = pref("density") === "on" ? "compact" : "standard";
    const box = byId("set-density");
    if (box) box.checked = pref("density") === "on";
  }
  function broadcastURL() {
    const params = ["t=" + encodeURIComponent(window.valvetToken || "")];
    const layout = pref("broadcast-layout") || "full";
    if (layout && layout !== "full") params.push("layout=" + encodeURIComponent(layout));
    if (pref("streamer") === "on") params.push("streamer=1");
    return "/broadcast?" + params.join("&");
  }

  // ---------- 14. Review workspace ----------
  function notesAll() { return readBag("valvet-review-notes"); }
  function roundNotesAll() { return readBag("valvet-review-rounds"); }
  function screenshotRows() { try { const rows = JSON.parse(localStorage.getItem("valvet-review-screenshots") || "[]"); return Array.isArray(rows) ? rows : []; } catch (error) { return []; } }
  function scrimRows() { try { const rows = JSON.parse(localStorage.getItem("valvet-scrim-rounds") || "[]"); return Array.isArray(rows) ? rows : []; } catch (error) { return []; } }
  let reviewMatch = null;
  function reviewSheetText(match) {
    const you = mine(match) || {};
    const key = matchKey(match);
    const notes = notesAll()[key] || "";
    const rounds = roundNotesAll()[key] || {};
    const lines = [];
    lines.push("# Match review · " + mapLabel(match.map || "") + " " + score(match.score1) + "–" + score(match.score2));
    lines.push("");
    lines.push("- When: " + guard(() => fmtStamp(match.when), match.when || ""));
    lines.push("- Result: " + (match.won === true ? "Win" : match.won === false ? "Loss" : "Unknown") + (match.mode ? " · " + match.mode : ""));
    lines.push("- You: " + (you.agent || "Unknown agent") + " · " + score(you.kills) + "/" + score(you.deaths) + "/" + score(you.assists) + " · HS " + score(you.hs) + "% · ACS " + score(you.acs));
    if (notes) { lines.push("", "## Notes", notes); }
    const roundKeys = Object.keys(rounds).filter((k) => rounds[k]);
    if (roundKeys.length) {
      lines.push("", "## Round markers");
      for (const k of roundKeys) lines.push("- Round " + k + ": " + rounds[k]);
    }
    const shots = screenshotRows().filter((row) => row && String(row.agent || "").toLowerCase() === String(you.agent || "").toLowerCase());
    if (shots.length) { lines.push("", "## Screenshot entries"); for (const row of shots.slice(0, 6)) lines.push("- " + (row.date || "").slice(0, 10) + " · " + (row.map || "") + " · " + score(row.kills) + "/" + score(row.deaths) + "/" + score(row.assists) + " · ACS " + score(row.acs)); }
    const scrims = scrimRows().filter((row) => row && String(row.map || "").toLowerCase() === String(mapLabel(match.map || "")).toLowerCase());
    if (scrims.length) { lines.push("", "## Scrim entries on this map"); for (const row of scrims.slice(0, 6)) lines.push("- " + (row.date || "").slice(0, 10) + " · atk " + row.attackWon + "/" + row.attackTotal + " · def " + row.defenseWon + "/" + row.defenseTotal + " · pistol " + row.pistolWon + "/" + row.pistolTotal + " · postplant " + row.postplantWon + "/" + row.postplantTotal); }
    return lines.join("\n") + "\n";
  }
  function exportReview() {
    if (!reviewMatch) return;
    const blob = new Blob([reviewSheetText(reviewMatch)], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "valvet-review-" + guard(() => String(reviewMatch.when || "").slice(0, 10), "match") + ".md";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function openReview(match) {
    const box = byId("review-ws");
    const body = byId("review-ws-body");
    if (!box || !body || !match) return;
    reviewMatch = match;
    const you = mine(match) || {};
    const key = matchKey(match);
    const setTitle = byId("review-ws-kicker");
    if (setTitle) setTitle.textContent = ["Match review", match.mode, match.won === true ? "Win" : match.won === false ? "Loss" : ""].filter(Boolean).join(" · ");
    const title = byId("review-ws-title");
    if (title) title.textContent = mapLabel(match.map || "Match") + " " + score(match.score1) + "–" + score(match.score2) + (you.agent ? " · " + you.agent : "");
    body.replaceChildren();

    const notesBlock = el("div", "review-block");
    notesBlock.append(el("h3", null, "Notes"));
    const area = document.createElement("textarea");
    area.value = notesAll()[key] || "";
    area.placeholder = "What worked, what to fix next game…";
    area.setAttribute("aria-label", "Match notes");
    let noteTimer = 0;
    area.oninput = () => { clearTimeout(noteTimer); noteTimer = setTimeout(() => { const all = notesAll(); const text = area.value.trim(); if (text) all[key] = text; else delete all[key]; writeBag("valvet-review-notes", all); }, 350); };
    notesBlock.append(area);
    body.append(notesBlock);

    const marksBlock = el("div", "review-block");
    marksBlock.append(el("h3", null, "Round by round"));
    const rounds = match.rounds || [];
    const savedRounds = roundNotesAll()[key] || {};
    if (!rounds.length) marksBlock.append(el("p", "sub", "Round data for this match is not saved on this PC."));
    else {
      // Round-by-round viewer: pick a round to see the side, how it ended, the
      // duels recorded for it, and a marker you can write for later.
      const edgesByRound = {};
      for (const edge of match.edges || []) {
        const r = String(num(edge.round, 0));
        (edgesByRound[r] = edgesByRound[r] || []).push(edge);
      }
      const zero = rounds.some((round) => Number(round.n) === 0);
      const strip = el("div", "rv-strip");
      const detail = el("div", "rv-detail");
      const pick = (round, chip) => {
        for (const node of strip.querySelectorAll(".rv-chip")) node.classList.toggle("on", node === chip);
        const n = String(num(round.n, 0) || "");
        detail.replaceChildren();
        const head = el("div", "rv-head");
        head.append(el("b", null, "Round " + n + " · " + (round.you ? "Won" : "Lost")));
        const first = zero ? 0 : 1, second = zero ? 12 : 13;
        const slot = zero ? Number(round.n) : Number(round.n) - 1;
        const half = slot < 0 || slot >= 12 ? "Second half" : "First half";
        const pistol = slot === 0 || slot === 12 || Number(round.n) === first || Number(round.n) === second;
        const bits = [];
        if (round.side) bits.push("You were " + round.side);
        if (half) bits.push(half);
        if (round.how) bits.push(round.how);
        if (Number(round.vs) > 0 && round.you) bits.push("1v" + round.vs + " clutch");
        if (Number(round.fail)) bits.push("Failed to plant");
        if (pistol) bits.push("Pistol round");
        if (round.scoreY != null || round.scoreN != null) bits.push("Score " + (round.scoreY || 0) + "–" + (round.scoreN || 0));
        head.append(el("span", "sub", bits.join(" · ")));
        detail.append(head);
        const edges = edgesByRound[n] || [];
        if (edges.length) {
          const youId = String((you && you.puuid) || "").toLowerCase();
          const list = el("div", "rv-edges");
          for (const edge of edges.slice(0, 8)) {
            const mine = Number(edge.round) > 0 && (((youId && String(edge.vid || "").toLowerCase() === youId) || /^you\b/i.test(String(edge.victim || ""))) || ((youId && String(edge.kid || "").toLowerCase() === youId) || /^you\b/i.test(String(edge.killer || ""))));
            const row = el("div", "rv-edge" + (/^you\b/i.test(String(edge.killer || "")) || (youId && String(edge.kid || "").toLowerCase() === youId) ? " got" : " gave") + (edge.first ? " first" : ""));
            const who = (edge.killer || "?") + " → " + (edge.victim || "?") + (edge.head || edge.hs ? " · head" : "");
            row.append(el("i", null, edge.first ? "First" : "Duel"), el("span", null, who));
            list.append(row);
            void mine;
          }
          detail.append(list);
        } else {
          detail.append(el("p", "sub", "No duels were recorded for this round."));
        }
        const input = document.createElement("input");
        input.value = savedRounds[n] || "";
        input.placeholder = "Marker for round " + n;
        input.setAttribute("aria-label", "Round " + n + " marker");
        input.oninput = () => { const all = roundNotesAll(); const bag = all[key] || {}; if (input.value.trim()) bag[n] = input.value.trim().slice(0, 120); else delete bag[n]; all[key] = bag; writeJSON("valvet-review-rounds", all); };
        detail.append(input);
      };
      let lastChip = null;
      rounds.slice(0, 30).forEach((round) => {
        const chip = el("button", "rv-chip " + (round.you ? "w" : "l") + (round.how === "Detonate" || round.how === "Defuse" ? " plant" : "") + ((Number(round.vs) || 0) > 0 && round.you ? " clutch" : ""), String(round.n));
        chip.type = "button";
        chip.title = "Round " + round.n + " · " + (round.you ? "Won" : "Lost") + (round.how ? " · " + round.how : "");
        chip.onclick = () => pick(round, chip);
        strip.append(chip);
        if (!lastChip) lastChip = chip;
      });
      marksBlock.append(strip, detail);
      if (rounds[0]) pick(rounds[0], lastChip);
      const keep = el("details", "rv-markers");
      keep.append(el("summary", null, "All round markers"));
      const list = el("div", "review-rounds");
      for (const round of rounds.slice(0, 30)) {
        const n = String(num(round.n, 0) || "");
        const row = el("div", "review-round");
        row.append(el("span", null, "R" + n + " · " + (round.you ? "Won" : "Lost") + (round.how ? " · " + round.how : "")));
        const input = document.createElement("input");
        input.value = savedRounds[n] || "";
        input.placeholder = "Marker for round " + n;
        input.setAttribute("aria-label", "Round " + n + " marker");
        input.oninput = () => { const all = roundNotesAll(); const bag = all[key] || {}; if (input.value.trim()) bag[n] = input.value.trim().slice(0, 120); else delete bag[n]; all[key] = bag; writeJSON("valvet-review-rounds", all); };
        row.append(input);
        list.append(row);
      }
      keep.append(list);
      marksBlock.append(keep);
    }
    body.append(marksBlock);

    const shotBlock = el("div", "review-block");
    shotBlock.append(el("h3", null, "Screenshots"));
    const shots = screenshotRows().filter((row) => row && String(row.agent || "").toLowerCase() === String(you.agent || "").toLowerCase());
    if (!shots.length) shotBlock.append(el("p", "sub", "No screenshot entries for " + (you.agent || "this agent") + " yet. Add one under Records."));
    else for (const row of shots.slice(0, 5)) shotBlock.append(el("div", "review-marker", String(row.date || "").slice(0, 10) + " · " + (row.map || "") + " · " + score(row.kills) + "/" + score(row.deaths) + "/" + score(row.assists) + " · ACS " + score(row.acs)));
    body.append(shotBlock);

    const scrimBlock = el("div", "review-block");
    scrimBlock.append(el("h3", null, "Scrim entries on " + mapLabel(match.map || "this map")));
    const scrims = scrimRows().filter((row) => row && String(row.map || "").toLowerCase() === String(mapLabel(match.map || "")).toLowerCase());
    if (!scrims.length) scrimBlock.append(el("p", "sub", "No scrim entries for this map yet."));
    else for (const row of scrims.slice(0, 5)) scrimBlock.append(el("div", "review-marker", String(row.date || "").slice(0, 10) + " · atk " + row.attackWon + "/" + row.attackTotal + " · def " + row.defenseWon + "/" + row.defenseTotal + " · pistol " + row.pistolWon + "/" + row.pistolTotal));
    body.append(scrimBlock);

    const actions = el("div", "set-actions");
    const copy = el("button", "tiny", "Copy review sheet");
    copy.type = "button";
    copy.onclick = () => { guard(() => navigator.clipboard.writeText(reviewSheetText(reviewMatch))); copy.textContent = "Copied"; setTimeout(() => { copy.textContent = "Copy review sheet"; }, 1200); };
    const exp = el("button", "tiny solid", "Export review sheet (.md)");
    exp.type = "button";
    exp.onclick = exportReview;
    actions.append(copy, exp);
    body.append(actions);
    box.hidden = false;
  }
  function closeReview() { const box = byId("review-ws"); if (box) box.hidden = true; }
  function reviewButton(match) {
    const button = el("button", "tiny", "Review workspace");
    button.type = "button";
    button.onclick = () => openReview(match);
    return button;
  }

  // ---------- 15. Lazy/skeleton placeholders ----------
  function skeleton(pane, rootId) {
    const root = byId(rootId);
    if (!root) return;
    const text = String(root.textContent || "");
    if (root.dataset.skel === "1") return;
    if (!/show up|Loading|starts when|records show up|^$/i.test(text) || root.querySelector("article, .card, .set-card, .sport-card")) return;
    if (root.querySelector(".skeleton")) return;
    const holder = el("div", "empty skeleton");
    holder.setAttribute("aria-hidden", "true");
    holder.append(el("i"), el("i"), el("i"));
    root.append(holder);
    root.dataset.skel = "1";
    setTimeout(() => { guard(() => { const node = root.querySelector(".skeleton"); if (node) node.remove(); root.dataset.skel = ""; }); }, 900);
    void pane;
  }
  function afterTab(next, user) {
    if (user) announce(tr("status.tab", { name: next }));
    if (next === "history") { paintBench(); }
    if (next === "esports") setTimeout(() => guard(vctButton), 60);
    if (next === "settings") {
      guard(loadBackups);
      guard(() => { const q = byId("set-search"); if (q && q.value) settingsSearch(); });
    }
    const skelRoot = { history: "recent", profile: "profile", session: "session", records: "records", coach: "coach", rivals: "rivals", highlights: "highlights", queues: "queues", esports: "esports" };
    if (skelRoot[next]) skeleton(next, skelRoot[next]);
    paintAdvice();
    paintVctRemind();
  }

  // ---------- 16. Settings wiring ----------
  function initSettings() {
    const bind = (id, key, event) => {
      const node = byId(id);
      if (!node) return;
      if (node.type === "checkbox") node.checked = pref(key) === "on";
      else if (node.type !== "password") node.value = pref(key);
      node[event || "onchange"] = () => {
        const value = node.type === "checkbox" ? (node.checked ? "on" : "off") : node.value;
        setPref(key, value);
        if (key === "streamer") applyStreamer();
        if (key === "density") applyDensity();
        if (key === "webhook-url") { const note = byId("set-webhook-note"); if (note) note.textContent = value.trim() ? "Saved. Pick which events to send, then Send test." : "No webhook yet."; }
      };
    };
    bind("set-streamer", "streamer"); bind("set-broadcast-layout", "broadcast-layout"); bind("set-density", "density");
    bind("set-webhook-url", "webhook-url"); bind("set-webhook-found", "webhook-found", "onchange"); bind("set-webhook-ended", "webhook-ended"); bind("set-webhook-rank", "webhook-rank");
    ["webhook-found", "webhook-ended", "webhook-rank"].forEach((key) => { const node = byId("set-" + key); if (node && pref(key) === "") node.checked = true; });
    guard(() => applyStreamer()); guard(() => applyDensity());

    const openOv = byId("set-broadcast-open");
    if (openOv) openOv.onclick = () => window.open(broadcastURL(), "valvet-broadcast", "width=1100,height=260");
    const saveHook = byId("set-webhook-save");
    if (saveHook) saveHook.onclick = async () => {
      const url = ((byId("set-webhook-url") || {}).value || "").trim();
      const note = byId("set-webhook-note");
      if (!url) { if (note) note.textContent = "Add a webhook URL first."; return; }
      setPref("webhook-url", url);
      if (note) note.textContent = "Checking the webhook with a test event…";
      const out = await hookEvent("test", { message: "Test from Valvet settings" });
      if (note) note.textContent = out && out.ok ? "Saved. Test event delivered." : "Saved, but the test failed: " + ((out && out.error) || "no response");
    };
    const testHook = byId("set-webhook-test");
    if (testHook) testHook.onclick = () => hookEvent("test", { message: "Test from Valvet settings" });

    const syncNow = byId("set-sync-now"); if (syncNow) syncNow.onclick = () => syncCall("sync");
    const syncPush = byId("set-sync-push"); if (syncPush) syncPush.onclick = () => syncCall("push");
    const syncPull = byId("set-sync-pull"); if (syncPull) syncPull.onclick = () => syncCall("pull");
    const syncFolder = byId("set-sync-folder"); if (syncFolder && pref("sync-folder")) syncFolder.value = pref("sync-folder");
    if (syncFolder) syncFolder.onchange = () => { setPref("sync-folder", syncFolder.value.trim()); if (syncFolder.value.trim()) guard(() => syncCall("status")); };

    const backupCreate = byId("backup-create");
    if (backupCreate) backupCreate.onclick = async () => {
      const note = byId("backup-note"); if (note) note.textContent = "Creating restore point…";
      const out = await backupsCall("create").catch(() => null);
      if (out && out.ok) paintBackups(out);
      if (note) note.textContent = out && out.ok ? "Restore point created." : (out && out.error) || "Couldn't create a restore point.";
    };
    const every = byId("backup-every");
    if (every) every.onchange = async () => {
      const note = byId("backup-note"); if (note) note.textContent = "Saving schedule…";
      const out = await backupsCall("schedule", every.value).catch(() => null);
      if (out && out.ok) { paintBackups(out); if (note) note.textContent = "Schedule saved."; }
      else if (note) note.textContent = "Couldn't save the schedule.";
    };
    const undo = byId("backup-undo");
    if (undo) undo.onclick = async () => {
      const note = byId("backup-note"); if (note) note.textContent = "Undoing…";
      const out = await backupsCall("undo").catch(() => null);
      if (note) note.textContent = out && out.ok ? out.message : (out && out.error) || "Nothing to undo.";
      if (out && out.ok) paintBackups(out);
    };
    const navEdit = byId("set-nav-edit"); if (navEdit) navEdit.onclick = () => { setTab("settings", true); guard(openNavEdit); };

    const search = byId("set-search"); if (search) search.oninput = () => guard(settingsSearch);
    const resetTabBtn = byId("set-reset-tab"); if (resetTabBtn) resetTabBtn.onclick = resetTab;
    const navReset = byId("nav-edit-reset");
    if (navReset) navReset.onclick = () => { guard(() => { localStorage.removeItem("valvet-nav-order"); foldedNow = {}; }); syncSidebar(); openNavEdit(); };
    const navDone = byId("nav-edit-done"); if (navDone) navDone.onclick = closeNavEdit;
    const navClose = byId("nav-edit-close"); if (navClose) navClose.onclick = closeNavEdit;
    const reviewClose = byId("review-ws-close"); if (reviewClose) reviewClose.onclick = closeReview;
    const reviewBox = byId("review-ws"); if (reviewBox) reviewBox.onclick = (event) => { if (event.target === reviewBox) closeReview(); };
  }

  function initKeys() {
    document.addEventListener("keydown", (event) => {
      if (keysMatch("palette", event)) { event.preventDefault(); openPalette(); return; }
      if (keysMatch("streamer", event)) { event.preventDefault(); setPref("streamer", pref("streamer") === "on" ? "off" : "on"); applyStreamer(); return; }
      paletteKey(event);
      if (event.key === "Escape") { closeNavEdit(); closeReview(); }
    });
    const input = byId("cmdk-input"); if (input) input.oninput = () => { paletteIndex = 0; paintPalette(); };
    const cmdk = byId("cmdk"); if (cmdk) cmdk.onclick = (event) => { if (event.target === cmdk) closePalette(); };
    const smart = byId("hist-smart");
    if (smart) {
      smart.value = pref("hist-smart");
      const syncSmart = () => {
        for (const opt of smart.options) {
          if (!opt.dataset.label) opt.dataset.label = opt.textContent;
          opt.textContent = smart.value && opt.value === smart.value ? "Smart filter: " + opt.dataset.label : opt.dataset.label;
        }
        smart.classList.toggle("on", !!smart.value);
      };
      smart.onchange = () => {
        setPref("hist-smart", smart.value);
        syncSmart();
        guard(() => { if (typeof recentKey !== "undefined") recentKey = ""; });
        guard(() => drawRecent(matches()));
      };
      syncSmart();
    }
  }

  function init() {
    if (typeof document === "undefined" || !document.addEventListener) return;
    initSettings();
    initKeys();
    guard(() => syncSidebar());
    let loops = 0;
    setInterval(() => {
      guard(paintAdvice);
      loops += 1;
      if (loops % 5 === 0) guard(paintVctRemind);
      guard(() => { if (typeof latestState !== "undefined" && latestState) hookTick(); });
    }, 4000);
    setTimeout(() => { guard(paintVctRemind); }, 1500);
  }

  // Wrap the rank panel once so the planner appears beside the graph.
  guard(() => {
    if (typeof paintRR === "function") {
      const basePaintRR = paintRR;
      paintRR = function wrappedPaintRR(slot) {
        basePaintRR(slot);
        guard(() => paintPlanner(slot));
      };
    }
  });
  // Esports re-renders wipe #esports, so put the VCT controls back after each paint.
  guard(() => {
    if (typeof paintEsports === "function") {
      const basePaintEsports = paintEsports;
      paintEsports = function wrappedPaintEsports(data) {
        basePaintEsports(data);
        guard(() => vctButton());
      };
    }
  });
  // ---------- 17. Every dropdown uses the Sound settings menu ----------
  (function selectMenus() {
    let open = null;
    const close = (restore) => {
      if (!open) return;
      const current = open;
      open = null;
      document.removeEventListener("mousedown", current.onOutside, true);
      document.removeEventListener("keydown", current.onKeydown, true);
      window.removeEventListener("scroll", current.onScroll, true);
      window.removeEventListener("resize", current.onScroll, true);
      current.menu.remove();
      current.trigger.setAttribute("aria-expanded", "false");
      if (restore) guard(() => current.trigger.focus());
    };
    const show = (node) => {
      close(false);
      const menu = el("div", "sound-menu select-menu");
      menu.setAttribute("role", "listbox");
      menu.setAttribute("aria-label", node.getAttribute("aria-label") || "Choose an option");
      const rect = node.getBoundingClientRect();
      menu.style.left = Math.max(8, rect.left) + "px";
      menu.style.top = Math.min(window.innerHeight - 12, rect.bottom + 4) + "px";
      menu.style.width = Math.max(180, rect.width) + "px";
      menu.style.maxHeight = Math.max(140, window.innerHeight - rect.bottom - 16) + "px";
      for (const option of [...node.options]) {
        if (!option.value && option.hidden) continue;
        const row = el("button", null, option.textContent);
        row.type = "button";
        row.setAttribute("role", "option");
        const on = option.value === node.value;
        row.setAttribute("aria-selected", on ? "true" : "false");
        if (on) row.classList.add("on");
        row.addEventListener("click", (event) => {
          event.preventDefault();
          if (node.value !== option.value) {
            node.value = option.value;
            node.dispatchEvent(new Event("change", { bubbles: true }));
          }
          close(true);
        });
        menu.append(row);
      }
      const onOutside = (event) => {
        if (event.target === node || node.contains(event.target) || menu.contains(event.target)) return;
        close(false);
      };
      const onKeydown = (event) => {
        const options = [...menu.querySelectorAll('[role="option"]')];
        const index = options.indexOf(document.activeElement);
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(true); return; }
        if (event.key === "Tab") { close(false); return; }
        if (event.key === "Enter" || event.key === " ") {
          if (index >= 0) { event.preventDefault(); event.stopPropagation(); options[index].click(); }
          return;
        }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) || !options.length) return;
        event.preventDefault();
        event.stopPropagation();
        const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1
          : (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
        options[next].focus();
      };
      const onScroll = (event) => { if (event && event.target && menu.contains(event.target)) return; close(false); };
      open = { trigger: node, menu, onOutside, onKeydown, onScroll };
      document.body.append(menu);
      document.addEventListener("mousedown", onOutside, true);
      document.addEventListener("keydown", onKeydown, true);
      window.addEventListener("scroll", onScroll, true);
      window.addEventListener("resize", onScroll, true);
      node.setAttribute("aria-haspopup", "listbox");
      node.setAttribute("aria-expanded", "true");
      const active = menu.querySelector('[role="option"].on') || menu.querySelector('[role="option"]');
      if (active) active.focus();
    };
    const eligible = (target) => {
      const node = target && target.closest ? target.closest("select") : null;
      if (!node || node.multiple || Number(node.size) > 1) return null;
      if (node.dataset.hear === "1" || node.closest(".sound-menu")) return null;
      return node;
    };
    document.addEventListener("mousedown", (event) => {
      if (event.button !== 0) return;
      const node = eligible(event.target);
      if (!node) return;
      event.preventDefault();
      event.stopPropagation();
      node.focus();
      if (open && open.trigger === node) close(false); else show(node);
    }, true);
    document.addEventListener("keydown", (event) => {
      if (!["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key)) return;
      const node = eligible(event.target);
      if (!node || open) return;
      event.preventDefault();
      event.stopPropagation();
      show(node);
    }, true);
  })();

  setTimeout(() => { try { init(); } catch (error) {} }, 0);


  // Thin scroll indicator pinned to the window's right edge. It shows while
  // a pane is scrolling, fades out, and names the pane when hovered.
  (() => {
    const bar = document.createElement("div");
    bar.className = "app-scroll";
    bar.setAttribute("aria-hidden", "true");
    const thumb = document.createElement("i");
    const tip = document.createElement("b");
    tip.className = "app-scroll-tip";
    bar.append(thumb, tip);
    document.body.append(bar);
    let timer = 0;
    let last = null;
    let hovering = false;
    const scroller = (node) => {
      if (!node || node.nodeType !== 1) return null;
      if (node.matches && node.matches(".settings-scroll, #board")) return node;
      if (node.tagName === "SECTION" && node.id && node.id !== "pane-settings" && node.closest && node.closest("main")) return node;
      return null;
    };
    const labelFor = (target) => {
      if (!target) return "";
      if (target.matches && target.matches(".settings-scroll")) return "Settings";
      if (target.id === "board") return "Live";
      const pane = target.id || "";
      const tab = pane.indexOf("pane-") === 0 ? document.getElementById("tab-" + pane.slice(5)) : null;
      const name = tab && tab.textContent ? tab.textContent.trim() : "";
      if (name) return name;
      if (target.id && target.id !== "board" && target.matches && target.matches("section")) {
        const title = target.querySelector("h1");
        if (title && title.textContent) return title.textContent.trim().slice(0, 24);
      }
      return "";
    };
    const paint = (target) => {
      const max = target.scrollHeight - target.clientHeight;
      const rect = target.getBoundingClientRect();
      if (max <= 2 || rect.height < 120) { bar.classList.remove("on", "hover"); hovering = false; return; }
      const top = Math.max(42, rect.top + 6);
      const bottom = Math.min(window.innerHeight - 8, rect.bottom - 6);
      const track = Math.max(24, bottom - top);
      const h = Math.max(30, Math.min(track, (target.clientHeight / target.scrollHeight) * track));
      const y = top + Math.max(0, Math.min(1, target.scrollTop / max)) * (track - h);
      bar.style.top = top + "px";
      bar.style.height = track + "px";
      thumb.style.height = h + "px";
      thumb.style.transform = "translateY(" + (y - top).toFixed(1) + "px)";
      const text = labelFor(target);
      if (text) { tip.textContent = text; tip.hidden = false; } else { tip.textContent = ""; tip.hidden = true; }
      tip.style.top = Math.max(0, Math.min(track - 22, (y - top) + h / 2 - 11)).toFixed(1) + "px";
      bar.classList.add("on");
      clearTimeout(timer);
      timer = setTimeout(() => { if (last === target && !hovering) { bar.classList.remove("on", "hover"); hovering = false; } }, 1000);
    };
    document.addEventListener("scroll", (event) => {
      const target = scroller(event.target);
      if (!target) return;
      last = target;
      paint(target);
    }, true);
    document.addEventListener("wheel", (event) => {
      const target = scroller(event.target);
      if (!target) return;
      last = target;
      requestAnimationFrame(() => paint(target));
    }, { capture: true, passive: true });
    bar.addEventListener("mouseenter", () => { hovering = true; if (last) { bar.classList.add("on", "hover"); clearTimeout(timer); } });
    bar.addEventListener("mouseleave", () => {
      hovering = false;
      bar.classList.remove("hover");
      clearTimeout(timer);
      timer = setTimeout(() => bar.classList.remove("on"), 380);
    });
    window.addEventListener("resize", () => { if (last && bar.classList.contains("on")) paint(last); });
  })();

  // ---------- 14. App-styled tooltips for every title ----------
  // Elements that carry a title get the app's own tooltip instead of the
  // browser's grey box. The title text is moved aside while hovered so the
  // browser never draws its own, then put back when the pointer leaves.
  (() => {
    let tip = null;
    let current = null;
    const tipEl = () => {
      if (tip && tip.isConnected) return tip;
      tip = document.createElement("div");
      tip.className = "app-tip";
      tip.id = "app-tip";
      tip.setAttribute("role", "tooltip");
      tip.hidden = true;
      document.body.append(tip);
      return tip;
    };
    const restore = () => {
      if (current && current.dataset && current.dataset.tipTitle !== undefined) {
        if (!current.getAttribute("title")) current.setAttribute("title", current.dataset.tipTitle);
        delete current.dataset.tipTitle;
      }
      current = null;
    };
    const hide = () => {
      restore();
      if (tip) tip.hidden = true;
    };
    const show = (node) => {
      if (!node || node.nodeType !== 1) return;
      if (node.dataset && node.dataset.tip === "1") return;
      const raw = node.getAttribute("title");
      if (!raw || !raw.trim()) return;
      node.dataset.tipTitle = raw;
      node.removeAttribute("title");
      current = node;
      const box = tipEl();
      box.textContent = raw.trim();
      box.hidden = false;
      const r = node.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      let left = r.left + (r.width - b.width) / 2;
      let top = r.bottom + 8;
      if (top + b.height > window.innerHeight - 6) top = r.top - b.height - 8;
      left = Math.max(6, Math.min(left, window.innerWidth - b.width - 6));
      if (top < 6) top = Math.min(r.bottom + 8, Math.max(6, window.innerHeight - b.height - 6));
      box.style.left = Math.round(left) + "px";
      box.style.top = Math.round(top) + "px";
    };
    document.addEventListener("mouseover", (event) => {
      const from = event.target;
      if (!from || !from.closest) return;
      if (current && (from === current || (current.contains && current.contains(from)))) return;
      const node = from.closest("[title]");
      if (node) show(node);
    });
    document.addEventListener("mouseout", (event) => {
      if (!current) return;
      const to = event.relatedTarget;
      if (to && ((current.contains && current.contains(to)) || (to.closest && to.closest("[title]") === current))) return;
      hide();
    });
    document.addEventListener("click", hide, true);
    document.addEventListener("scroll", hide, true);
    document.addEventListener("wheel", hide, { capture: true, passive: true });
    window.addEventListener("blur", hide);
    window.addEventListener("resize", hide);
  })();

  return {
    rankPlan, percentile, rankGroup, benchRows, bestAgent, passesSmart, searchBlob, metaBadges, tagBar, reviewButton, openReview, skeleton,
    reviewSheetText, broadcastURL, syncSidebar, openPalette, closePalette, openNavEdit, resetTab,
    paintBench, paintAdvice, paintVctRemind, applyStreamer, applyDensity, hookEvent, afterTab, navOrder, RESET_KEYS,
  };
})();
