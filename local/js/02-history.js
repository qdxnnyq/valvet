      const MODES = [
        ["All", ""],
        ["Competitive", "competitive"],
        ["Unrated", "unrated"],
        ["Swiftplay", "swiftplay"],
        ["Spike Rush", "spikerush"],
        ["Deathmatch", "deathmatch"],
        ["Escalation", "ggteam"],
        ["Team Deathmatch", "hurm"],
        ["Replication", "onefa"],
        ["Premier", "premier"],
        ["Skirmish 2v2", "skirmish"],
        ["Gauntlet", "abilitydraftarena"],
        ["One Site", "aros"],
        ["Knockout", "dodgeball"],
        ["Retake", "fortcollins"],
        ["Custom", "custom"],
      ];
      let modeQueue = "";
      let modeMatches = null;
      let histMap = localStorage.getItem("valvet-hist-map") || "";
      let histAgent = localStorage.getItem("valvet-hist-agent") || "";
      let histParty = localStorage.getItem("valvet-hist-party") || "";
      let histWith = "";
      let hideHistStats = localStorage.getItem("valvet-hist-stats") === "off";
      let histLimit = 40;
      let histFilterSig = "";
      const histStats = document.getElementById("hist-stats");
      function paintHistStatsBtn() {
        if (!histStats) return;
        histStats.textContent = hideHistStats ? "Show stats" : "Hide stats";
        histStats.classList.toggle("solid", !hideHistStats);
      }
      if (histStats) {
        paintHistStatsBtn();
        histStats.onclick = () => {
          hideHistStats = !hideHistStats;
          localStorage.setItem("valvet-hist-stats", hideHistStats ? "off" : "on");
          paintHistStatsBtn();
          recentKey = "";
          drawRecent(modeQueue ? modeMatches || [] : history);
        };
      }
      function youOf(match) {
        const players = match && match.players;
        return (Array.isArray(players) ? players : []).find((player) => player.you) || null;
      }
      function withFriend(match) {
        const you = youOf(match);
        if (!you) return false;
        if (isLolRow(match)) return Number(you.party) >= 2;
        const friends = new Set(((latestState && latestState.friendIds) || []).map((id) => String(id).toLowerCase()));
        return (match.players || []).some((player) => !player.you && player.team && player.team === you.team && friends.has(String(player.puuid || "").toLowerCase()));
      }
      function passesHist(match) {
        if (isLolRow(match)) {
          const mode = lolSmartMode();
          if (mode && !lolSmartOk(match, mode)) return false;
        } else if (typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.passesSmart && !VALVET_EXTRA.passesSmart(match)) return false;
        const you = youOf(match);
        if (histMap && String(match.map || "") !== histMap) return false;
        if (histAgent && String((you && you.agent) || "") !== histAgent) return false;
        const stacked = isLolRow(match) ? Number(you && you.party) >= 2 : (match.knownParty ? !!(you && you.party && you.party !== "?") : withFriend(match));
        if (histParty === "stack" && !stacked) return false;
        if (histParty === "solo" && stacked) return false;
        if (histWith && !((match.players || []).some((player) => String(player.puuid || "").toLowerCase() === histWith))) return false;
        return true;
      }
      function paintHistPicks(rows) {
        const host = document.getElementById("hist-picks");
        if (!host) return;
        const maps = [];
        const agents = [];
        const seenM = new Set();
        const seenA = new Set();
        for (const match of rows || []) {
          if (match.map && !seenM.has(match.map)) { seenM.add(match.map); maps.push(match.map); }
          const agent = (youOf(match) || {}).agent || "";
          if (agent && agent !== "Picking" && !seenA.has(agent)) { seenA.add(agent); agents.push(agent); }
        }
        maps.sort();
        agents.sort();
        const sig = [maps.join(","), agents.join(","), histMap, histAgent, histParty, histWith ? "1" : "", mode, modeQueue].join("|");
        if (host.dataset.sig === sig) return;
        host.dataset.sig = sig;
        host.replaceChildren();
        const queue = document.createElement("select");
        queue.className = "hist-pick";
        queue.setAttribute("aria-label", "Mode");
        for (const [label, id] of MODES) {
          const opt = document.createElement("option");
          opt.value = id;
          opt.textContent = label;
          queue.append(opt);
        }
        queue.value = modeQueue || "";
        queue.onchange = () => {
          const picked = MODES.find((row) => row[1] === queue.value) || MODES[0];
          pickMode(picked[0], picked[1]);
        };
        host.append(queue);
        const pick = (label, current, list, apply) => {
          const select = document.createElement("select");
          select.className = "hist-pick";
          select.setAttribute("aria-label", "Filter by " + label.toLowerCase());
          const any = document.createElement("option");
          any.value = "";
          any.textContent = label;
          select.append(any);
          for (const item of list) {
            const opt = document.createElement("option");
            opt.value = item;
            opt.textContent = item;
            select.append(opt);
          }
          select.value = list.includes(current) ? current : "";
          select.onchange = () => apply(select.value);
          host.append(select);
        };
        const redraw = () => { recentKey = ""; drawRecent(modeQueue ? modeMatches || [] : history); };
        pick("Map", histMap, maps, (value) => { histMap = value; localStorage.setItem("valvet-hist-map", value); redraw(); });
        pick("Agent", histAgent, agents, (value) => { histAgent = value; localStorage.setItem("valvet-hist-agent", value); redraw(); });
        const party = document.createElement("select");
        party.className = "hist-pick";
        party.setAttribute("aria-label", "Party");
        for (const [value, label] of [["", "Party"], ["stack", "Stacked"], ["solo", "Solo"]]) {
          const opt = document.createElement("option");
          opt.value = value;
          opt.textContent = label;
          party.append(opt);
        }
        party.value = histParty === "stack" || histParty === "solo" ? histParty : "";
        party.onchange = () => { histParty = party.value; localStorage.setItem("valvet-hist-party", histParty); redraw(); };
        host.append(party);
        if (histWith) {
          const clear = el("button", "tiny", "Clear player");
          clear.type = "button";
          clear.onclick = () => { histWith = ""; redraw(); };
          host.append(clear);
        }
      }
      function performanceCard(matches) {
        const map = {};
        const agent = {};
        const site = {};
        const guns = {};
        for (const match of matches || []) {
          const you = youOf(match);
          if (!you) continue;
          const win = match.won === true ? 1 : match.won === false ? 0 : null;
          const take = (book, key) => {
            if (!key || win == null) return;
            const row = book[key] || { w: 0, n: 0 };
            row.n += 1;
            row.w += win;
            book[key] = row;
          };
          take(map, match.map || "");
          take(agent, you.agent && you.agent !== "Picking" ? you.agent : "");
          for (const round of match.rounds || []) {
            if (!(round.plant || round.hold) || !round.site) continue;
            const row = site[round.site] || { w: 0, n: 0 };
            row.n += 1;
            if (round.you) row.w += 1;
            site[round.site] = row;
          }
          for (const part of String(you.gunHs || "").split(",")) {
            const bits = part.split(":");
            const ratio = String(bits[1] || "").split("/");
            if (!bits[0] || !Number(ratio[1])) continue;
            const row = guns[bits[0]] || { h: 0, s: 0 };
            row.h += Number(ratio[0]) || 0;
            row.s += Number(ratio[1]) || 0;
            guns[bits[0]] = row;
          }
        }
        const best = (book) => Object.entries(book).sort((a, b) => (b[1].n - a[1].n) || (b[1].w / b[1].n) - (a[1].w / a[1].n))[0];
        const rate = (row) => (row && row.n ? Math.round((row.w / row.n) * 100) + "%" : "");
        const tiles = [];
        const add = (value, label) => {
          const text = String(value || "").trim();
          if (!text || text === "—" || text === "0" || text === "0%") return;
          tiles.push([text, label]);
        };
        const topMap = best(map);
        const topAgent = best(agent);
        const topSite = best(site);
        const gun = Object.entries(guns).sort((a, b) => b[1].s - a[1].s)[0];
        add(topMap ? rate(topMap[1]) : "", topMap ? topMap[0] : "Map");
        add(topAgent ? rate(topAgent[1]) : "", topAgent ? topAgent[0] : "Agent");
        add(topSite ? rate(topSite[1]) : "", topSite ? "Site " + topSite[0] : "Site");
        add(gun && gun[1].s ? Math.round((gun[1].h / gun[1].s) * 100) + "%" : "", gun ? gun[0] + " HS" : "Gun HS");
        let hsN = 0;
        let hsSum = 0;
        let multis = 0;
        const seenMulti = new Set();
        for (const match of matches || []) {
          const you = (match.players || []).find((player) => player.you);
          if (!you) continue;
          const hs = parseInt(String(you.hs || you.aim || "").replace("%", ""), 10);
          if (!Number.isNaN(hs)) { hsN += 1; hsSum += hs; }
          const id = String(you.puuid || "").toLowerCase();
          const byRound = {};
          for (const edge of match.edges || []) {
            const mine = (id && String(edge.kid || "").toLowerCase() === id) || /^you\b/i.test(String(edge.killer || ""));
            if (!mine) continue;
            const key = match.id + ":" + edge.round;
            byRound[key] = (byRound[key] || 0) + 1;
          }
          for (const [key, count] of Object.entries(byRound)) {
            if (count >= 2 && !seenMulti.has(key)) { seenMulti.add(key); multis += 1; }
          }
        }
        add(hsN ? Math.round(hsSum / hsN) + "%" : "", "First bullet");
        add(multis ? String(multis) : "", "Multikills");
        const fight = fightFacts(matches);
        if (fight.n) add(Math.round(fight.head / fight.n) + " / " + Math.round(fight.body / fight.n) + " / " + Math.round(fight.leg / fight.n), "Head / body / legs");
        if (fight.firstK || fight.firstD) add(fight.firstK + " / " + fight.firstD, "First blood");
        if (fight.plants) add(String(fight.plants), "Plants");
        if (fight.defuses) add(String(fight.defuses), "Defuses");
        if (fight.post) add(String(fight.post), "After plant");
        if (fight.trades) add(String(fight.trades), "Trades");
        const pair = (name) => fight.kind[name][1] ? Math.round(fight.kind[name][0] / fight.kind[name][1] * 100) + "%" : "";
        add(pair("pistol"), "Pistol");
        add(pair("bonus"), "Bonus");
        add(pair("gun"), "Gun rounds");
        if (!tiles.length) return null;
        const card = el("div", "perf");
        for (const [value, label] of tiles) {
          const box = el("article");
          box.append(el("b", null, value));
          box.append(el("span", null, label));
          card.append(box);
        }
        return card;
      }
      function fightFacts(matches) {
        const kind = { pistol: [0, 0], bonus: [0, 0], gun: [0, 0] };
        const out = { n: 0, head: 0, body: 0, leg: 0, firstK: 0, firstD: 0, trades: 0, plants: 0, defuses: 0, post: 0, kind };
        for (const match of matches || []) {
          const you = (match.players || []).find((player) => player.you);
          if (!you) continue;
          const id = String(you.puuid || "").toLowerCase();
          const hs = parseInt(you.hs, 10);
          const body = parseInt(you.body, 10);
          const legs = parseInt(you.legs, 10);
          if (!Number.isNaN(hs) && !Number.isNaN(body) && !Number.isNaN(legs)) {
            out.head += hs; out.body += body; out.leg += legs; out.n += 1;
          }
          out.plants += Number(you.plants) || 0;
          out.defuses += Number(you.defuses) || 0;
          const rounds = match.rounds || [];
          const zero = rounds.some((round) => Number(round.n) === 0);
          for (const round of rounds) {
            const num = Number(round.n);
            const slot = zero ? num : num - 1;
            const bucket = slot === 0 || slot === 12 ? "pistol" : slot === 1 || slot === 13 ? "bonus" : "gun";
            if (round.you === true) kind[bucket][0] += 1;
            if (round.you === true || round.you === false) kind[bucket][1] += 1;
            if ((round.how === "Detonate" || round.how === "Defuse") && round.you) out.post += 1;
          }
          for (const edge of match.edges || []) {
            const kid = String(edge.kid || "").toLowerCase();
            const vid = String(edge.vid || "").toLowerCase();
            if (!id) continue;
            if (edge.first && kid === id) out.firstK += 1;
            if (edge.first && vid === id) out.firstD += 1;
            if (edge.trade && kid === id) out.trades += 1;
          }
        }
        return out;
      }
      const actBtn = document.getElementById("hist-act");
      if (actBtn && !actBtn.dataset.bound) {
        actBtn.dataset.bound = "1";
        actBtn.onclick = async () => {
          showAct = !showAct;
          actBtn.classList.toggle("solid", showAct);
          actBtn.setAttribute("aria-pressed", String(showAct));
          actBtn.textContent = showAct ? "Back to this act" : "Previous act";
          if (showAct && !actArchive) {
            try {
              const data = await (await fetch("/api/acts", { cache: "no-store" })).json();
              actArchive = (data && data.matches) || [];
            } catch { actArchive = []; }
          }
          recentKey = "";
          drawRecent(history);
        };
      }
      function showShared(player) {
        const id = String((player && player.puuid) || "").toLowerCase();
        if (!id) return;
        histWith = id;
        histMap = "";
        histAgent = "";
        histParty = "";
        const scrim = document.getElementById("scrim");
        if (scrim) scrim.hidden = true;
        const sheet = document.getElementById("matchbox");
        if (sheet) sheet.hidden = true;
        recentKey = "";
        setTab("history");
      }
      let actArchive = null;
      let showAct = false;
      // ---------- League games in History (LOLVET) ----------
      // League rows come from 16-league.js in Valvet's match shape, with real
      // League numbers on every player: damage, gold, CS, vision, level, rank,
      // party size and the server-side MVP/SVP flags. Nothing here guesses a
      // value the League client did not give us.
      function isLolRow(match) {
        return !!(match && (match.league === true || /^lol-/.test(String(match.id || ""))));
      }
      function lolNum(v, d) { const n = Number(v); return Number.isFinite(n) ? n : (d || 0); }
      function lolShort(n) {
        const v = lolNum(n, 0);
        if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 1 : 2).replace(/\.0+$/, "") + "k";
        return String(Math.round(v));
      }
      function lolKda(p) { return (lolNum(p && p.kills) + lolNum(p && p.assists)) / Math.max(1, lolNum(p && p.deaths)); }
      function lolDur(sec) { const s = lolNum(sec); if (s <= 0) return ""; return Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"); }
      function lolStamp(iso) {
        const d = new Date(iso || "");
        if (isNaN(d.getTime())) return "";
        const now = new Date();
        const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        if (d.toDateString() === now.toDateString()) return time;
        return d.toLocaleDateString([], { month: "short", day: "numeric" }) + " " + time;
      }
      function lolSmartMode() { try { return localStorage.getItem("valvet-hist-smart") || ""; } catch (e) { return ""; } }
      // League smart filter: every option means something League actually has.
      // "Big carry games" = 8 or more kills and a 3.0 KDA (or 25k+ damage).
      function lolSmartOk(match, mode) {
        const you = youOf(match) || {};
        const t = Date.parse(match.when || "");
        const meta = (typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.metaBadges) ? VALVET_EXTRA.metaBadges(match) : { star: false, tags: [] };
        switch (mode) {
          case "wins": return match.won === true;
          case "losses": return match.won === false;
          case "starred": return !!meta.star;
          case "tagged": return !!(meta.tags && meta.tags.length);
          case "week": return Number.isFinite(t) && t >= Date.now() - 7 * 86400000;
          case "month": return Number.isFinite(t) && t >= Date.now() - 30 * 86400000;
          case "friend": return lolNum(you.party) >= 2;
          case "bigkd": return (lolNum(you.kills) >= 8 && lolKda(you) >= 3) || lolNum(you.damage) >= 25000;
          default: return false;
        }
      }
      function lolChampFace(player, cls) {
        const box = el("span", cls || "lol-face");
        if (player && player.agentIcon) {
          const img = document.createElement("img");
          img.alt = "";
          img.src = player.agentIcon;
          img.loading = "lazy";
          box.append(img);
        } else {
          box.append(document.createTextNode(String((player && player.agent) || "?").trim().slice(0, 1).toUpperCase() || "?"));
        }
        return box;
      }
      function lolPartyMates(match, you) {
        if (!you || lolNum(you.party) < 2) return [];
        return (match.players || []).filter((p) => p && !p.you && p.team === you.team && lolNum(p.party) === lolNum(you.party));
      }
      // The expanded League scoreboard: both teams, every real stat column.
      function lolLeagueBoard(match) {
        const players = Array.isArray(match.players) ? match.players : [];
        const you = youOf(match) || {};
        const wrap = el("div", "lol-board");
        const strip = el("div", "lol-board-sum");
        const cell = (label, value) => {
          if (!value) return;
          const c = el("span");
          c.append(el("small", null, label), el("b", null, value));
          strip.append(c);
        };
        cell("Result", match.won === true ? "Win" : match.won === false ? "Loss" : "");
        cell("Team kills", String(lolNum(match.score1)) + " – " + String(lolNum(match.score2)));
        if (you.agent) cell("Your champion", you.agent + (lolNum(you.level) ? " · Lv " + lolNum(you.level) : ""));
        if (lolDur(match.duration)) cell("Duration", lolDur(match.duration));
        if (you.kills != null || you.deaths != null || you.assists != null) cell("Your KDA", [lolNum(you.kills), lolNum(you.deaths), lolNum(you.assists)].join(" / ") + " · " + lolKda(you).toFixed(2));
        if (lolNum(you.damage)) cell("Damage to champions", lolShort(you.damage));
        if (lolNum(you.gold)) cell("Gold", lolShort(you.gold));
        if (lolNum(you.cs)) cell("CS", String(lolNum(you.cs)) + (lolNum(match.duration) > 0 ? " · " + (lolNum(you.cs) / (lolNum(match.duration) / 60)).toFixed(1) + "/min" : ""));
        if (lolNum(you.vision)) cell("Vision score", String(lolNum(you.vision)));
        // Tracker-style rates: kill participation, damage per minute, gold per minute.
        const boardMin = lolNum(match.duration) / 60;
        const boardTeamKills = you.team === "Red" ? lolNum(match.score2) : lolNum(match.score1);
        if (boardTeamKills > 0 && (lolNum(you.kills) || lolNum(you.assists))) {
          cell("Kill participation", Math.min(100, Math.round(((lolNum(you.kills) + lolNum(you.assists)) / boardTeamKills) * 100)) + "%");
        }
        if (boardMin > 0 && lolNum(you.damage)) cell("Damage / min", lolShort(Math.round(lolNum(you.damage) / boardMin)));
        if (boardMin > 0 && lolNum(you.gold)) cell("Gold / min", lolShort(Math.round(lolNum(you.gold) / boardMin)));
        if (strip.childNodes.length) wrap.append(strip);
        if (!players.length) {
          wrap.append(el("p", "sub lol-board-empty", "No scoreboard was saved for this game — it was recorded before players were included."));
          return wrap;
        }
        const topDmg = players.reduce((m, p) => Math.max(m, lolNum(p.damage)), 1);
        const scroll = el("div", "boardstat-scroll");
        const board = el("div", "boardstat lol-boardstat");
        const head = () => {
          const row = el("div", "boardline head");
          for (const label of ["Champion · Player", "KDA", "Damage", "Gold", "CS", "Vision"]) row.append(el("span", null, label));
          return row;
        };
        const isAlly = (p) => (you.team ? p.team === you.team : !!p.you);
        const addTeam = (list, title, tone) => {
          if (!list.length) return;
          board.append(el("div", "boardteam " + tone, title));
          board.append(head());
          const sorted = [...list].sort((a, b) => lolNum(b.damage) - lolNum(a.damage) || lolKda(b) - lolKda(a));
          for (const p of sorted) {
            const row = el("div", "boardline lol-line" + (p.you ? " me" : ""));
            row.dataset.who = whoKey(p);
            const who = el("span", "lol-who");
            who.append(lolChampFace(p));
            const names = el("span", "lol-names");
            names.append(el("b", null, (p.agent || "Champion") + (lolNum(p.level) ? " · Lv " + lolNum(p.level) : "")));
            const sub = el("span", "lol-namesub");
            sub.append(document.createTextNode(shownName(p) + (p.you ? " · You" : "")));
            if (p.rank) sub.append(el("em", "lol-rank", p.rank));
            names.append(sub);
            who.append(names);
            if (p.mvp) who.append(el("span", "badge mvp", "MVP"));
            else if (p.svp) who.append(el("span", "badge svp", "SVP"));
            if (lolNum(p.party) >= 2) who.append(el("span", "squad", "Party of " + lolNum(p.party)));
            row.append(who);
            row.append(el("span", "lol-num", [lolNum(p.kills), lolNum(p.deaths), lolNum(p.assists)].join("/") + " · " + lolKda(p).toFixed(2)));
            const dmg = el("span", "lol-num lol-dmg");
            dmg.append(el("b", null, lolNum(p.damage) ? lolShort(p.damage) : "—"));
            if (lolNum(p.damage)) {
              const bar = el("i", "lol-dmgbar");
              const fill = el("i");
              fill.style.width = Math.max(4, Math.round((lolNum(p.damage) / topDmg) * 100)) + "%";
              bar.append(fill);
              dmg.append(bar);
            }
            row.append(dmg);
            const cs = lolNum(p.cs);
            row.append(el("span", "lol-num", cs ? String(cs) + (lolNum(match.duration) > 0 ? " · " + (cs / (lolNum(match.duration) / 60)).toFixed(1) : "") : "—"));
            row.append(el("span", "lol-num", lolNum(p.gold) ? lolShort(p.gold) : "—"));
            row.append(el("span", "lol-num", lolNum(p.vision) ? String(lolNum(p.vision)) : "—"));
            board.append(row);
          }
        };
        const ally = players.filter(isAlly);
        const foes = players.filter((p) => !isAlly(p));
        addTeam(ally, "Your team · " + (match.won ? "win" : "loss"), "ally");
        addTeam(foes, "Enemy team · " + (match.won ? "loss" : "win"), "enemy");
        scroll.append(board);
        wrap.append(scroll);
        return wrap;
      }
      // One League game as a History card, with a clean League line and the
      // full scoreboard when opened.
      function lolLeagueCard(match, index, matchKey) {
        const you = youOf(match) || {};
        const won = resultOf(match);
        const card = el("article", "game shape-sides lol-game" + (won == null ? "" : won ? " win" : " loss"));
        card.style.setProperty("--i", String(Math.min(index, 12)));
        const button = el("button", "match");
        button.type = "button";
        const result = el("div", "result");
        result.append(el("div", "wl" + (won == null ? "" : won ? " w" : " l"), won == null ? "—" : won ? "Win" : "Loss"));
        result.append(lolChampFace(you, "lol-champ"));
        const grow = el("div", "lol-grow");
        grow.append(el("div", "mapname", match.map || "League"));
        const line = el("div", "sub lol-card-line");
        line.append(el("b", "lol-kda", [lolNum(you.kills), lolNum(you.deaths), lolNum(you.assists)].join(" / ") + " · " + lolKda(you).toFixed(2) + " KDA"));
        const bits = [];
        if (match.mode) bits.push(match.mode);
        if (you.agent) bits.push(you.agent);
        if (lolNum(you.damage)) bits.push(lolShort(you.damage) + " dmg");
        if (lolNum(you.cs)) bits.push(lolNum(you.cs) + " CS");
        if (lolNum(you.gold)) bits.push(lolShort(you.gold) + " gold");
        if (lolNum(you.vision)) bits.push(lolNum(you.vision) + " vision");
        if (lolDur(match.duration)) bits.push(lolDur(match.duration));
        const whenT = Date.parse(match.when || "");
        if (Number.isFinite(whenT) && typeof ago === "function") bits.push(ago(whenT));
        if (bits.length) line.append(el("span", null, bits.join(" · ")));
        grow.append(line);
        const badges = el("div", "sub lol-card-badges");
        if (you.mvp) badges.append(el("span", "badge mvp", "MVP"));
        else if (you.svp) badges.append(el("span", "badge svp", "SVP"));
        if (you.rank) badges.append(el("span", "hrank", you.rank));
        if (typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.metaBadges) {
          const meta = VALVET_EXTRA.metaBadges(match);
          if (meta.star) badges.append(el("span", "pin-star", "★"));
          if (meta.tags.length) badges.append(el("span", "pin-tags", meta.tags.map((t) => "#" + t).join(" ")));
        }
        if (lolNum(you.party) >= 2) {
          const mates = lolPartyMates(match, you);
          const partyBox = el("span", "lol-party");
          partyBox.append(el("b", null, "Party of " + lolNum(you.party)));
          if (mates.length) partyBox.append(el("span", null, mates.map((p) => p.name || p.agent || "Player").join(", ")));
          badges.append(partyBox);
        }
        if (badges.childNodes.length) grow.append(badges);
        const tallyBox = el("div", "line lol-score");
        tallyBox.append(el("b", null, String(lolNum(match.score1))), el("span", "lbl", "Blue"));
        tallyBox.append(el("span", "dash", "–"));
        tallyBox.append(el("b", null, String(lolNum(match.score2))), el("span", "lbl", "Red"));
        button.append(result, grow, tallyBox);
        const details = el("div", "game-details");
        details.id = "history-match-details-" + index;
        details.hidden = true;
        button.setAttribute("aria-controls", details.id);
        const fillOpen = () => {
          const expanded = openMatches.has(matchKey);
          card.classList.toggle("expanded", expanded);
          button.setAttribute("aria-expanded", String(expanded));
          details.hidden = !expanded;
          details.replaceChildren();
          if (expanded) details.append(lolLeagueBoard(match));
        };
        button.onclick = (event) => {
          event.preventDefault();
          if (openMatches.has(matchKey)) openMatches.delete(matchKey);
          else openMatches.add(matchKey);
          fillOpen();
        };
        fillOpen();
        card.append(button, details);
        wireHover(card);
        return card;
      }
      function drawRecent(matches) {
        if (tab !== "history") return;
        const typed = ((document.getElementById("match-query") || {}).value || "").trim();
        const source = showAct ? (actArchive || []) : (modeQueue ? modeMatches || [] : matches || []);
        paintHistPicks(history && history.length ? history : source);
        const filterSig = [typed, histMap, histAgent, histParty, histWith, mode, modeQueue, showAct ? "a" : ""].join("|");
        if (filterSig !== histFilterSig) { histFilterSig = filterSig; histLimit = 40; }
        const showing = queryMatches(typed, (source || []).filter(passesHist));
        const visible = showing.slice(0, histLimit);
        // League awards come from the server's performance score; never let the
        // KDA-only Valvet heuristic overwrite them.
        for (const match of showing) if (!isLolRow(match)) markAwards(match);
        let key = mode + "|" + modeQueue + "|" + typed.toLowerCase() + "|" + histMap + "|" + histAgent + "|" + histParty + "|" + histWith + "|" + (showAct ? "a" : "") + "|" + (hideHistStats ? "0" : "1") + "|" + histLimit + "|" + filterSig;
        for (const match of showing) {
          const won = resultOf(match);
          key += (match.id || "") + ":" + match.score1 + "-" + match.score2 + ":" + (won === true ? "w" : won === false ? "l" : "") + ":" + (rrDelta(match) == null ? "" : rrDelta(match)) + ":";
          for (const player of byKDA(match.players)) key += whoKey(player) + "|" + shownName(player) + "|" + (player.kills || 0) + "|" + (player.deaths || 0) + "|" + (player.assists || 0) + "|" + (player.rank || "") + "|" + (player.peak || "") + "|" + (player.rankPeak ? "p" : "")
            + (isLolRow(match) ? "|" + (player.damage || 0) + "|" + (player.gold || 0) + "|" + (player.cs || 0) + "|" + (player.vision || 0) + "|" + (player.level || 0) + "|" + (player.party || 0) + "|" + (player.mvp ? "M" : "") + (player.svp ? "S" : "") : "") + ";";
        }
        if (key === recentKey) return;
        recentKey = key;
        const recent = document.getElementById("recent");
        if (!recent) return;
        const pane = document.getElementById("pane-history");
        const scroll = pane ? pane.scrollTop : 0;
        const ids = showing.map((match) => match.id || "").join(",");
        recent.dataset.ids = ids;
        recent.classList.add("settled");
        recent.replaceChildren();
        if (modeQueue && modeMatches == null) {
          recent.append(el("div", "empty", "Loading " + mode + "…"));
          if (pane) pane.scrollTop = scroll;
          return;
        }
        if (!showing.length) {
          recent.append(el("div", "empty", showAct && !(actArchive || []).length ? "Last act is not saved on this PC yet. It is kept the next time an act ends." : typed || histMap || histAgent || histParty || histWith ? "Nothing matches that filter." : mode === "All" ? "No games loaded yet." : "No " + mode + " games in the recent list."));
          if (pane) pane.scrollTop = scroll;
          return;
        }
        const pinned = pinnedDuo();
        if (pinned) {
          const banner = el("section", "pinned-duo-card");
          const line = duoLineFor({ name: pinned.name, tag: pinned.tag, puuid: pinned.puuid }, history || []);
          const copy = el("div");
          copy.append(el("div", "eyebrow", "Pinned duo"));
          copy.append(el("h2", null, (line.name || "Player") + (line.tag ? "#" + line.tag : "")));
          copy.append(el("p", "sub", line.games ? line.games + " games together · " + line.text : "No saved games together yet."));
          const actions = el("div", "set-actions");
          const pinnedID = String(pinned.puuid || "").toLowerCase();
          const filtering = !!(pinnedID && histWith === pinnedID);
          if (pinnedID) {
            const filterBtn = el("button", "tiny" + (filtering ? " solid" : ""), filtering ? "Show all" : "Only their games");
            filterBtn.type = "button";
            filterBtn.onclick = () => {
              if (filtering) {
                histWith = "";
              } else {
                histWith = pinnedID;
                histMap = "";
                histAgent = "";
                histParty = "";
              }
              recentKey = "";
              drawRecent(modeQueue ? modeMatches || [] : history);
            };
            actions.append(filterBtn);
          }
          if (typeof ideasShareDuoCard === "function") {
            const shareBtn = el("button", "tiny", "Share card");
            shareBtn.type = "button";
            shareBtn.onclick = () => ideasShareDuoCard({ name: pinned.name, tag: pinned.tag, puuid: pinned.puuid }, shareBtn);
            actions.append(shareBtn);
          }
          const unpin = el("button", "tiny", "Unpin");
          unpin.type = "button";
          unpin.onclick = () => {
            localStorage.removeItem("valvet-pinned-duo");
            partyKey = "";
            if (lastPeople) drawPeople(lastPeople);
            if (typeof paintDuos === "function" && typeof lastPeople !== "undefined") {
              const party = ((lastPeople && lastPeople.party) || []).filter((row) => row && !isLeague(row));
              paintDuos("duos", party, history);
            }
            recentKey = "";
            drawRecent(modeQueue ? modeMatches || [] : history);
          };
          actions.append(unpin);
          banner.append(copy, actions);
          recent.append(banner);
        }
        const perf = hideHistStats ? null : performanceCard(showing);
        if (perf) recent.append(perf);
        const form = hideHistStats ? null : formStrip(showing);
        if (form) recent.append(form);
        const keyCounts = new Map();
        visible.forEach((match, index) => {
          const matchID = String(match.id || "").trim();
          const baseKey = matchID || [match.when || "", match.map || "", match.mode || "", match.score1 || "", match.score2 || ""].join("|");
          const occurrence = keyCounts.get(baseKey) || 0;
          keyCounts.set(baseKey, occurrence + 1);
          const matchKey = (matchID ? "id:" : "fallback:") + baseKey + "#" + occurrence;
          if (isLolRow(match)) {
            recent.append(lolLeagueCard(match, index, matchKey));
            return;
          }
          const won = resultOf(match);
          const shape = histShape(match);
          const card = el("article", "game shape-" + shape + (won == null ? "" : won ? " win" : " loss"));
          const mapArt = (typeof MAP_ART !== "undefined" && MAP_ART[match.map]) || "";
          if (mapArt) card.style.setProperty("--map-art", "url(" + JSON.stringify(mapArt) + ")");
          card.style.setProperty("--i", String(Math.min(index, 12)));
          const button = el("button", "match");
          button.type = "button";
          const grow = el("div");
          grow.append(el("div", "mapname", match.map || "Match"));
          const you = youOf(match);
          const agent = you && you.agent && you.agent !== "Picking" ? you.agent : "";
          const delta = rrDelta(match);
          const sub = el("div", "sub");
          const lead = [match.mode, agent].filter(Boolean).join(" · ");
          if (lead) sub.append(document.createTextNode(lead));
          if (delta != null) {
            if (lead) sub.append(document.createTextNode(" · "));
            sub.append(el("span", "rr-delta " + (delta > 0 ? "up" : delta < 0 ? "down" : ""), (delta > 0 ? "+" : "") + delta + " RR"));
          }
          if (typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.metaBadges) {
            const badges = VALVET_EXTRA.metaBadges(match);
            if (badges.star) sub.append(el("span", "pin-star", " ★"));
            if (badges.tags.length) sub.append(el("span", "pin-tags", " " + badges.tags.map((t) => "#" + t).join(" ")));
          }
          if (sub.childNodes.length) grow.append(sub);
          const yours = match.side === "Attack" ? "Attackers" : match.side === "Defense" ? "Defenders" : "";
          const result = el("div", "result");
          result.append(el("div", "wl" + (won == null ? "" : won ? " w" : " l"), won == null ? "—" : won ? "Win" : "Loss"));
          if (won === true || won === false) result.append(catFace(won === true));
          button.append(result, grow, shape === "ffa" ? ffaTally(match) : tally(match.score1, match.score2, match.team1, match.team2, yours));
          const sides = shape === "sides" ? el("div", "sides") : null;
          if (sides) {
            const colors = partyColors(match.players);
            for (const [team, list] of groups(match.players)) {
              const mine = list.some((player) => player.you) || (you && you.team === team);
              const tone = mine ? "ally" : "enemy";
              const block = sideList(list, team, tone, colors, null, null, { hideUnknownRank: true });
              if (block) sides.append(block);
            }
          }
          const strip = shape === "sides" ? roundStrip(match.rounds, match) : null;
          const summary = shape === "ffa" ? ffaSides(match)
            : shape === "duo" || shape === "pairs" ? pairRow(match, shape)
              : sides;
          const details = el("div", "game-details");
          details.id = "history-match-details-" + index;
          details.hidden = true;
          button.setAttribute("aria-controls", details.id);
          const fillOpen = () => {
            const expanded = openMatches.has(matchKey);
            card.classList.toggle("expanded", expanded);
            button.setAttribute("aria-expanded", String(expanded));
            details.hidden = !expanded;
            summary.hidden = expanded;
            if (strip) strip.hidden = expanded;
            details.replaceChildren();
            if (!expanded) return;
            if (shape === "sides") {
              const scrub = roundScrub(match);
              if (scrub) details.append(scrub);
            }
            details.append(statTable(match.players, shape));
            if (typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.tagBar) {
              const tagBar = VALVET_EXTRA.tagBar(match);
              if (tagBar) details.append(tagBar);
            }
          };
          button.onclick = (event) => {
            event.preventDefault();
            if (openMatches.has(matchKey)) openMatches.delete(matchKey);
            else openMatches.add(matchKey);
            fillOpen();
          };
          fillOpen();
          card.append(button);
          if (strip) card.append(strip);
          card.append(summary, details);
          // One card, one tab stop: the round strip and the player rows stay
          // clickable with the mouse but never trap Tab inside a single card.
          for (const inner of card.querySelectorAll("button")) if (inner !== button) inner.tabIndex = -1;
          wireHover(card);
          recent.append(card);
        });
        if (showing.length > visible.length) {
          const more = el("div", "hist-more");
          const button = el("button", "tiny solid", "Show " + Math.min(40, showing.length - visible.length) + " more of " + showing.length);
          button.type = "button";
          button.onclick = () => {
            histLimit += 40;
            recentKey = "";
            drawRecent(modeQueue ? modeMatches || [] : history);
          };
          more.append(button);
          recent.append(more);
        }
        if (pane) pane.scrollTop = scroll;
      }
      function histShape(match) {
        const text = String((match && match.mode) || "").toLowerCase();
        const players = (match && match.players) || [];
        if (text === "deathmatch") return "ffa";
        if (text === "gauntlet" || /glitched/.test(text)) return "pairs";
        if (text === "skirmish" || /2\s*v\s*2/.test(text)) return "duo";
        const grouped = groups(players);
        if (grouped.length === 2 && players.length > 0 && players.length <= 4 && grouped.every((pair) => pair[1].length <= 2)) return "duo";
        return "sides";
      }
      function killCount(player) {
        const n = Number(player && player.kills);
        return Number.isFinite(n) ? n : 0;
      }
      function ffaTally(match) {
        const players = (match && match.players) || [];
        const you = players.find((player) => player.you) || null;
        const ranked = [...players].sort((a, b) => killCount(b) - killCount(a));
        const winner = ranked[0] || null;
        const mine = you ? killCount(you) : 0;
        const top = winner ? killCount(winner) : 0;
        const wrap = el("div", "line ffa-score");
        wrap.append(el("b", mine >= top && you ? "hi" : "", String(mine)));
        wrap.append(el("span", "lbl", "You"));
        wrap.append(el("span", "dash", "–"));
        wrap.append(el("b", top > mine ? "hi" : "", String(top)));
        wrap.append(el("span", "lbl", you && winner && whoKey(you) === whoKey(winner) ? "Won" : "Winner"));
        return wrap;
      }
      function ffaSides(match) {
        const players = [...((match && match.players) || [])].sort((a, b) => killCount(b) - killCount(a) || String(a.name || "").localeCompare(String(b.name || "")));
        const mid = Math.ceil(players.length / 2);
        const sides = el("div", "sides");
        const colors = partyColors(players);
        const leftPlayers = players.slice(0, mid);
        const rightPlayers = players.slice(mid);
        const youRight = rightPlayers.some((player) => player.you);
        const byKills = (list) => [...(list || [])].sort((a, b) => killCount(b) - killCount(a) || String(a.name || "").localeCompare(String(b.name || "")));
        const left = sideList(leftPlayers, leftPlayers, youRight ? "" : "ally", colors, "", byKills, { hideUnknownRank: true });
        const right = sideList(rightPlayers, rightPlayers, youRight ? "ally" : "", colors, "", byKills, { hideUnknownRank: true });
        if (left) sides.append(left);
        if (right) sides.append(right);
        return sides;
      }
      function pairRow(match, shape) {
        const players = (match && match.players) || [];
        const buckets = new Map();
        for (const player of players) {
          const key = shape === "duo" ? (player.team || "Team") : (player.party && player.party !== "?" ? player.party : player.team || "solo");
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push(player);
        }
        let pairs = [...buckets.values()];
        if (shape === "pairs" && pairs.length < 2) {
          pairs = [];
          for (let i = 0; i < players.length; i += 2) pairs.push(players.slice(i, i + 2));
        }
        const wrap = el("div", "pair-row");
        pairs.forEach((list, index) => {
          const mine = list.some((player) => player.you);
          const card = el("div", "pair" + (mine ? " mine" : ""));
          card.append(el("div", "kicker", mine ? "Your duo" : "Duo " + (index + 1)));
          for (const player of list) {
            const line = el("button", "pair-person" + (player.you ? " me" : ""));
            line.type = "button";
            line.append(el("span", null, String(player.name || "Player").split("#")[0].trim()));
            line.append(el("b", null, killCount(player) + "/" + (Number(player.deaths) || 0)));
            line.onclick = (event) => { event.preventDefault(); event.stopPropagation(); openPlayer(player); };
            card.append(line);
          }
          wrap.append(card);
        });
        return wrap;
      }
      function whoKey(player) {
        const id = String((player && player.puuid) || "").toLowerCase();
        if (id) return id;
        return shownName(player).toLowerCase();
      }
      function wireHover(root) {
        if (!root || root.dataset.hover === "1") return;
        root.dataset.hover = "1";
        root.addEventListener("mouseover", (event) => {
          const node = event.target.closest && event.target.closest("[data-who]");
          const id = node ? node.dataset.who : "";
          root.querySelectorAll("[data-who]").forEach((other) => other.classList.toggle("linked", !!id && other.dataset.who === id));
        });
        root.addEventListener("mouseleave", () => {
          root.querySelectorAll(".linked").forEach((other) => other.classList.remove("linked"));
        });
      }
      function shownName(player) {
        const name = String((player && player.name) || "").trim();
        if (name && name !== "Player" && name !== "Hidden") return name + (player.tag ? " #" + player.tag : "");
        if (player && player.agent) return player.agent;
        return "Player";
      }
      function statTable(players, shape, opts) {
        const scroll = el("div", "boardstat-scroll");
        const board = el("div", "boardstat");
        const colors = partyColors(players);
        scroll.append(board);
        const head = () => {
          const row = el("div", "boardline head");
          const gloss = {
            KDA: ["KDA", "Kills, deaths, and assists in that game."],
            Dmg: ["Damage", "Total damage dealt."],
            "H B L": ["Shots", "Head, body, and leg hits."],
            ADR: ["ADR", "Average damage per round."],
            ACS: ["ACS", "Average combat score."],
          };
          for (const label of ["", "Player", "KDA", "Dmg", "H B L", "ADR", "ACS"]) {
            const cell = el("span", null, label);
            const tip = gloss[label];
            if (tip && typeof bindHoverTip === "function") bindHoverTip(cell, (box) => {
              box.append(el("div", "tip-kicker", tip[0]));
              box.append(el("div", "tip-line", tip[1]));
            });
            row.append(cell);
          }
          return row;
        };
        const addRow = (player) => {
          const row = el("div", "boardline" + (player.you ? " me" : ""));
          row.dataset.who = whoKey(player);
          const agent = el("span");
          if (player.agentIcon) agent.append(face(player));
          const who = el("button", "who");
          who.type = "button";
          who.append(el("span", "nm", shownName(player)));
          who.append(chipRow(player, colors, opts));
          who.onclick = (event) => { event.preventDefault(); event.stopPropagation(); openPlayer(player); };
          row.append(
            agent,
            who,
            el("span", null, (player.kills || "0") + "/" + (player.deaths || "0") + "/" + (player.assists || "0")),
            el("span", null, player.damage || "—"),
            el("span", null, [player.hs, player.body, player.legs].filter(Boolean).join(" ") || "—"),
            el("span", null, player.adr || "—"),
            el("span", null, player.acs || "—")
          );
          board.append(row);
        };
        const grouped = groups(players);
        if (shape === "ffa" || grouped.length < 2) {
          board.append(head());
          const list = shape === "ffa" ? [...(players || [])].sort((a, b) => killCount(b) - killCount(a)) : byKDA(players);
          for (const player of list) addRow(player);
          return scroll;
        }
        grouped.sort((a, b) => Number(b[1].some((player) => player.you)) - Number(a[1].some((player) => player.you)));
        for (const [team, list] of grouped) {
          const yours = list.some((player) => player.you);
          board.append(el("div", "boardteam", (yours ? "Your team" : "Enemy") + (team ? " · " + team : "")));
          board.append(head());
          for (const player of byKDA(list)) addRow(player);
        }
        return scroll;
      }
      let lastShop = null;
      let knownLevel = 0;
      let bundleKey = "";
      function walletLog() {
        try { return JSON.parse(localStorage.getItem("valvet-wallet") || "[]"); } catch { return []; }
      }
      let walletFilter = "all";
      const walletOpen = {};
      function paintWallet(now) {
        // In League mode Watch > Activity is the League Points log instead.
        if (typeof window.valvetIsLol === "function" && window.valvetIsLol() && typeof window.__lolPaintWatchActivity === "function") { window.__lolPaintWatchActivity(); return; }
        // The Watch simulator supplies its own balance; otherwise reuse the last
        // store balance so opening the page never blanks the wallet to "waiting".
        if (typeof devSim !== "undefined" && devSim && devSim.wallet) now = devSim.wallet;
        if (!now && lastShop && (lastShop.vp || lastShop.kc || lastShop.radianite)) now = { vp: Number(lastShop.vp) || 0, kc: Number(lastShop.kc) || 0, rad: Number(lastShop.radianite) || 0 };
        const slot = document.getElementById("wallet-now");
        const log = document.getElementById("wallet-log");
        if (!slot || !log) return;
        slot.className = "wallet-now";
        slot.replaceChildren();
        if (now) {
          slot.append(el("span", null, (now.vp || 0) + " VP"), el("span", null, (now.kc || 0) + " KC"), el("span", null, (now.rad || 0) + " Radianite"));
        } else slot.textContent = "Waiting for the store balance.";
        const rows = walletLog();
        log.replaceChildren();
        const filters = el("div", "wallet-filters");
        for (const name of ["All", "VP", "KC", "Radianite"]) {
          const key = name === "All" ? "all" : name;
          const btn = el("button", "wallet-filter" + (walletFilter === key ? " on" : ""), name);
          btn.type = "button";
          btn.onclick = () => { walletFilter = key; paintWallet(now); };
          filters.append(btn);
        }
        log.append(filters);
        if (!rows.length) {
          log.append(el("div", "sub", "No changes yet. Leave Valvet open while you buy something."));
          return;
        }
        const kinds = walletFilter === "all" ? ["VP", "KC", "Radianite"] : [walletFilter];
        for (const kind of kinds) {
          const list = rows.filter((row) => row.kind === kind);
          const net = list.reduce((sum, row) => sum + (Number(row.delta) || 0), 0);
          const box = el("div", "wallet-group");
          const head = el("button", "wallet-head");
          head.type = "button";
          head.append(el("b", null, (walletOpen[kind] ? "▾ " : "▸ ") + kind));
          head.append(el("span", null, list.length + " · " + (net > 0 ? "+" : "") + net));
          head.onclick = () => { walletOpen[kind] = !walletOpen[kind]; paintWallet(now); };
          box.append(head);
          if (walletOpen[kind]) {
            const body = el("div", "wallet-body");
            if (!list.length) body.append(el("div", "sub", "No " + kind + " changes yet."));
            for (const row of list) {
              const line = el("div", "wallet-row");
              line.append(el("span", null, fmtDateTime(new Date(row.t))));
              line.append(el("b", row.delta < 0 ? "down" : "up", (row.delta > 0 ? "+" : "") + row.delta + " " + row.kind));
              body.append(line);
            }
            box.append(body);
          }
          log.append(box);
        }
      }
      function trackWallet(store) {
        if (!store) return;
        if (typeof devSim !== "undefined" && devSim && devSim.wallet) return;
        const now = { vp: Number(store.vp) || 0, kc: Number(store.kc) || 0, rad: Number(store.radianite) || 0, t: Date.now() };
        if (!(now.vp || now.kc || now.rad)) return;
        let prev = null;
        try { prev = JSON.parse(localStorage.getItem("valvet-wallet-last") || "null"); } catch {}
        if (prev && (prev.vp || prev.kc || prev.rad)) {
          const rows = walletLog();
          let changed = false;
          for (const [key, label] of [["vp", "VP"], ["kc", "KC"], ["rad", "Radianite"]]) {
            const delta = now[key] - (Number(prev[key]) || 0);
            if (!delta || Math.abs(delta) > 200000) continue;
            rows.unshift({ t: now.t, kind: label, delta });
            changed = true;
          }
          if (changed) localStorage.setItem("valvet-wallet", JSON.stringify(rows.slice(0, 80)));
        }
        localStorage.setItem("valvet-wallet-last", JSON.stringify(now));
        paintWallet(now);
      }
      function draw(data) {
        if (new URLSearchParams(location.search).has("demo")) return;
        // League mode feeds Valvet's pages itself (lolAsValvet + drawPeople /
        // paintSeen from the League poll). A stray Valvet /api/state draw must
        // not replace latestState, history, Friends or Seen with Valorant data.
        if (typeof window.valvetIsLol === "function" && window.valvetIsLol()) {
          if (data && data.tray === "settings") setTab("settings");
          return;
        }
        latestState = data || {};
        data = latestState;
        try {
          if (data && data.map) data.map = mapName(data.map);
          if (data && data.tray === "settings") setTab("settings");
          syncRoomHits(data);
          if (data.recent && data.recent.length) mergeHistory(data.recent);
          noteClutchLight();
          if (data.level) knownLevel = data.level;
          const level = data.level || knownLevel;
          paintIdentity(data.you || "This PC", level);
          if (Array.isArray(data.party) || Array.isArray(data.friends)) drawPeople(data);
          refreshTracked(data);
          notePings(data);
          const pen = document.getElementById("penalty-live");
          if (pen) pen.hidden = true;
          maybeInsights();
          if (data.store) {
            lastShop = data.store;
            trackWallet(data.store);
            wishlistHits(data.store);
            if (tab === "store") { drawStore(data.store); drawBundle(data.store); }
          }
        } catch (err) {}
        const note = document.getElementById("note");
        const wait = document.getElementById("wait");
        const waitSub = document.getElementById("wait-sub");
        const status = document.getElementById("status");
        const board = document.getElementById("board");
        const stage = document.getElementById("stage");
        const pane = document.getElementById("pane-live");
        const inMatch = data.phase === "Agent select" || data.phase === "In game" || data.phase === "Loading lobby";
        const simmed = typeof simRunning === "function" && simRunning();
        const demo = sampleLive && !inMatch && (document.body.classList.contains("touring") || firstRunDemo);
        const party = (data.party || []).filter((person) => person && !isLeague(person));
        const stageWant = party.length >= 2 && !inMatch ? party.map((person) => [person.puuid, person.name, person.card, person.rank, person.state, person.partySize].join(":")).join("|") : "";
        if (stage && stageWant !== stageKey) {
          stageKey = stageWant;
          stage.replaceChildren();
          stage.hidden = !stageWant;
          if (stageWant) for (const person of party) stage.append(heroCard(person));
        }
        if (pane) pane.classList.toggle("match", !!inMatch || demo);
        if (pane) pane.classList.toggle("party-live", party.length >= 2 && !inMatch && !demo);
        if (wait) {
          wait.hidden = !!inMatch || demo;
          wait.classList.toggle("riot", !data.ok);
          const riotAsk = document.getElementById("riot-ask");
          const waitScene = wait.querySelector(".wait-scene");
          const firstRun = document.getElementById("first-run");
          const showFirstRun = !inMatch && !demo && !firstRunSeen() && !document.body.classList.contains("touring");
          if (firstRun) firstRun.hidden = !showFirstRun;
          if (riotAsk) riotAsk.hidden = !!data.ok || showFirstRun;
          if (waitScene) waitScene.hidden = !data.ok || showFirstRun;
          if (inMatch && !firstRunSeen()) firstRunDone();
          if (wait.dataset.phase && wait.dataset.phase !== (data.phase || "") && !inMatch) {
            wait.classList.remove("phase");
            void wait.offsetWidth;
            wait.classList.add("phase");
          }
          wait.dataset.phase = data.phase || "";
        }
        if (waitSub) {
          const partyRank = averageRank(party);
          const next = !data.ok ? (data.error || "Start the Riot Client, then leave this window open.") : data.phase === "In queue" ? [data.mode, "In queue", queueAverage(data.mode || data.queue), data.penalty].filter(Boolean).join(" · ") : inMatch ? "" : [partyRank ? "Party " + partyRank : "", data.penalty].filter(Boolean).join(" · ");
          if (waitSub.hidden !== !next) waitSub.hidden = !next;
          if (waitSub.textContent !== next) waitSub.textContent = next;
        }
        paintVeto(data);
        if (!data.ok && !demo) {
          if (status) status.hidden = true;
          if (note) note.hidden = true;
          paintMapArt("");
          applyLiveLayout("");
          if (board && boardKey) { boardKey = ""; board.replaceChildren(); }
        } else if (inMatch) {
          sampleLive = false;
          firstRunDemo = false;
          paintDemoExit();
          if (board) board.dataset.sample = "";
          if (status) status.hidden = false;
          if (note) note.hidden = true;
          try {
            const modeEl = document.getElementById("mode");
            const mapEl = document.getElementById("map");
            const phaseEl = document.getElementById("phase");
            if (modeEl) modeEl.textContent = data.mode || "Live";
            if (mapEl) mapEl.textContent = data.map || "Lobby";
            if (phaseEl) phaseEl.textContent = [data.phase, data.server, mapRecord(history, data.map), data.penalty].filter(Boolean).join(" · ");
            paintMapArt(data.map);
            const livePlayers = (data.players || []).filter((player) => player && (player.name || player.puuid));
            const yours = livePlayers.find((player) => player.you);
            const lineups = document.getElementById("lineups");
            const youAgent = yours && yours.agent && yours.agent !== "Picking" ? yours.agent : "";
            if (lineups) {
              lineups.hidden = !(data.map && youAgent);
              lineups.onclick = (event) => {
                event.preventDefault();
                if (typeof openLineups === "function") openLineups(data.map || "", youAgent);
              };
            }
            const seenKey = [...seenLately(history)].sort().join(",");
            const roomKey = [...roomWatches].sort().join("|");
            const liveKey = JSON.stringify([data.phase, data.map, data.mode, data.server, data.score1, data.score2, data.team1, data.team2, seenKey, roomKey, livePlayers.map((player) => [player.puuid, player.name, player.tag, player.agent, player.rank, player.peak, player.rankPeak, player.rr, player.party, player.partyN, player.hs, player.adr, player.acs, player.team, player.enemy, player.hidden, player.tier, player.level])]);
            if (board && (liveKey !== boardKey || !board.querySelector(".team, .empty"))) {
              boardKey = liveKey;
              const scoreEl = document.getElementById("score");
              if (scoreEl) {
                scoreEl.replaceChildren(tally(data.score1, data.score2, data.team1, data.team2, yours ? yours.team : ""));
                const stamp = [data.score1, data.score2].join("-");
                if (scoreEl.dataset.n && scoreEl.dataset.n !== stamp) {
                  scoreEl.classList.remove("tick");
                  void scoreEl.offsetWidth;
                  scoreEl.classList.add("tick");
                }
                scoreEl.dataset.n = stamp;
              }
              if (!livePlayers.length) board.replaceChildren(el("div", "empty", "Match found. Loading the lobby."));
              else board.replaceChildren(roster(livePlayers, data.mode || data.queue));
              board.classList.toggle("select-stage", data.phase === "Agent select");
              paintSameLobby(data);
              const markBtn = document.getElementById("mark-round");
              if (markBtn) markBtn.hidden = data.phase !== "In game";
            }
          } catch (err) {
            if (board && !board.querySelector(".row, .empty")) board.replaceChildren(el("div", "empty", "Match found. Loading the lobby."));
          }
          const wasLive = lastPhase === "Agent select" || lastPhase === "In game" || lastPhase === "Loading lobby";
          if (!wasLive && tab !== "live") {
            try { setTab("live"); } catch (err) {}
          }
        } else if (demo) {
          if (status) status.hidden = false;
          if (note) note.hidden = true;
          try { tourSampleLive(true, true); } catch (err) {}
        } else {
          status.hidden = true;
          note.hidden = true;
          paintMapArt("");
          applyLiveLayout("");
          const markBtn = document.getElementById("mark-round");
          if (markBtn) markBtn.hidden = true;
          const sameLobby = document.getElementById("same-lobby");
          if (sameLobby) sameLobby.hidden = true;
          if (boardKey) { boardKey = ""; board.replaceChildren(); }
        }
        try {
          if (tab === "history" && !modeQueue) drawRecent(history);
          if (tab === "live") {
            paintDuos("duos", party, history);
            paintToday(history);
            paintStreak(history);
          }
          if (tab === "profile") {
            const profile = document.getElementById("profile");
            if (profile && (profile.querySelector(".calling") || profile.querySelector("#act-compare"))) paintActCompare(profile);
          }
          syncPartyJoin(party, data.ok);
          syncPost(data);
          paintPost();
          syncNight(data.store);
          if (data.ok) {
            syncRounds(data);
            pushStatus(data);
          }
          if (!announced) { announced = true; lastPhase = data.phase || ""; stageLive(data); syncDiscord(data); return; }
          const phase = data.phase || "";
          const popped = lastPhase === "In queue" && (phase === "Agent select" || phase === "Loading lobby");
          if (popped && !simmed) {
            notePop(data);
            lightEvent("queue");
          }
          if (popped && !simmed && localStorage.getItem("valvet-pop") === "on") playQueue();
          if (!simmed && !popped && localStorage.getItem("valvet-chime") === "on" && phase !== lastPhase && (phase === "In game" || phase === "Loading lobby" || phase === "Agent select")) playPack();
          lastPhase = phase;
          noteSession(data);
          if (tab === "session" || tab === "seen") paintDesk();
          stageLive(data);
          syncDiscord(data);
        } catch (err) {
          if (!announced) announced = true;
          lastPhase = data.phase || lastPhase || "";
        }
      }
      async function pickMode(label, queue) {
        mode = label;
        modeQueue = queue;
        modeMatches = queue ? null : [];
        recentKey = "";
        if (!queue) {
          drawRecent(history);
          return;
        }
        drawRecent([]);
        try {
          const res = await fetch("/api/history?queue=" + encodeURIComponent(queue), { cache: "no-store" });
          const data = await res.json();
          if (modeQueue !== queue) return;
          modeMatches = data.matches || [];
        } catch {
          if (modeQueue !== queue) return;
          modeMatches = [];
        }
        recentKey = "";
        drawRecent([]);
      }
      function heroCard(person) {
        const card = el("button", "hero-card");
        card.type = "button";
        if (person.card && String(person.card).startsWith("http")) {
          const img = document.createElement("img");
          img.className = "wide";
          img.alt = "";
          img.src = person.card;
          card.append(img);
        }
        card.append(el("div", "shade"));
        const copy = el("div", "copy");
        copy.append(el("div", "eyebrow", person.you ? "You" : (person.state || "Lobby")));
        copy.append(el("b", null, person.name || "Player"));
        const bits = [person.tag ? "#" + person.tag : "", person.rank, company(person), person.mode].filter(Boolean);
        copy.append(el("div", "sub", bits.join(" · ")));
        card.append(copy);
        card.onclick = () => openPlayer(person);
        return card;
      }
      let collectQuery = "";
      function commas(n) {
        return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      }
      function filterCollection() {
        const q = collectQuery.trim().toLowerCase();
        const nodes = document.querySelectorAll("#loadout .weapon, #loadout .flair-pick, #loadout .buddy-pick, #loadout .collect-card");
        let shown = 0;
        nodes.forEach((node) => {
          // The open champion/weapon rail under the grid is never filtered:
          // you opened it on purpose by clicking a card.
          if (node.closest && node.closest("#armory")) { node.hidden = false; return; }
          const hide = !!q && !node.textContent.toLowerCase().includes(q);
          node.hidden = hide;
          if (!hide) shown += 1;
        });
        // League Collection: skins, emotes, ward skins and chromas live in
        // collapsible groups. While searching, groups with no hits fold their
        // carousel away, counts show matched/total and groups with hits open
        // so matches are never hidden behind a closed summary.
        document.querySelectorAll("#loadout #expressions details.collect-group").forEach((group) => {
          const cards = Array.from(group.querySelectorAll(".collect-card"));
          if (!cards.length) return;
          const visible = cards.filter((card) => !card.hidden).length;
          const rail = group.querySelector(":scope > .scroller");
          if (rail) rail.hidden = !!q && visible === 0;
          const badge = group.querySelector("summary i");
          if (badge) badge.textContent = q ? visible + " / " + cards.length : String(cards.length);
          if (q && visible > 0) group.open = true;
        });
        const count = document.getElementById("collect-count");
        if (count) count.textContent = q ? shown + (shown === 1 ? " match" : " matches") : "";
      }
      function paintLoadout(data) {
        const root = document.getElementById("loadout");
        if (!root || !data) return;
        root.className = "";
        root.replaceChildren();
        const find = el("div", "collect-find");
        const search = document.createElement("input");
        const lolColl = typeof window.valvetIsLol === "function" && window.valvetIsLol();
        search.placeholder = lolColl ? "Skin, emote or ward" : "Weapon, skin, or buddy";
        search.setAttribute("aria-label", "Search collection");
        search.type = "search";
        search.value = collectQuery;
        search.oninput = () => { collectQuery = search.value; filterCollection(); };
        const count = el("span");
        count.id = "collect-count";
        find.append(search, count);
        root.append(find);
        if (data.error && !(data.guns || []).length) {
          root.append(el("div", "empty", data.error));
          return;
        }
        const banner = el("div", "identity");
        // League: a skin picked from the owned skins rail becomes the header
        // card art and stays there across repaints.
        const picked = lolColl ? readJSON("valvet-lol-coll-bg") : null;
        const bannerArt = (picked && picked.icon) || data.card;
        if (bannerArt) banner.style.backgroundImage = "url(" + bannerArt + ")";
        banner.append(el("div", "veil"));
        const copy = el("div", "copy");
        copy.append(el("div", "eyebrow", "Collection"));
        copy.append(el("h1", null, data.title || "Loadout"));
        if (data.value) {
          const worth = el("div", "locker-value");
          worth.append(el("b", null, commas(data.value)));
          worth.append(el("span", null, "VP in skins"));
          copy.append(worth);
        } else if (data.level) copy.append(el("div", "sub", "Level " + data.level));
        banner.append(copy);
        root.append(banner);
        const flair = el("div", "flair");
        for (const item of [...(data.sprays || []), ...(data.expressions || [])]) flair.append(flairCard(item));
        if (flair.childElementCount) root.append(el("h2", null, "Equipped"), flair);
        const expressions = el("div");
        expressions.id = "expressions";
        root.append(expressions);
        // Valvet's Collection scrolls through weapons and opens a weapon's
        // skins. League's Collection shows the collectibles you own instead,
        // so the champion rail that used to sit under it is gone; clicking an
        // owned skin puts its splash on the header card above the list.
        if (!lolColl) {
          root.append(el("h2", null, lolPick("Weapons", "Champions")));
          const rail = el("div", "rail weapon-rail");
          for (const gun of data.guns || []) {
            const card = el("article", "skin weapon");
            card.dataset.id = gun.id || "";
            card.append(gunMedia(gun));
            const body = el("div", "weapon-copy");
            body.append(el("div", "meta", gun.name));
            body.append(el("b", null, gun.skin));
            if (gun.buddy || gun.buddyIcon) {
              const buddy = el("div", "buddy");
              if (gun.buddyIcon) {
                const img = document.createElement("img");
                img.alt = "";
                img.src = gun.buddyIcon;
                buddy.append(img);
              }
              buddy.append(document.createTextNode(gun.buddy || "Buddy"));
              body.append(buddy);
            }
            card.append(body);
            card.onclick = () => openWardrobe(gun);
            rail.append(card);
          }
          root.append(scroller(rail));
        }
        const armory = el("div");
        armory.id = "armory";
        root.append(armory);
        if (!lolColl && !(data.guns || []).length) root.append(el("div", "empty", lolPick("No weapons on the loadout.", "No champions owned on this League account yet.")));
        fillExpressions();
        filterCollection();
      }
      async function loadLoadout(live) {
        const root = document.getElementById("loadout");
        const key = "valvet-cache-loadout";
        const saved = readJSON(key);
        const ok = saved && ((saved.guns || []).length || saved.title || saved.card);
        const force = live === "force";
        const sig = ok ? JSON.stringify([(saved.guns || []).map((gun) => gun.name), saved.title, saved.card]) : "";
        if (ok && root.dataset.sig === sig && root.querySelector(".identity, .collect-find, h1")) {
          /* already on screen */
        } else if (ok) {
          paintLoadout(saved);
          root.dataset.sig = sig;
        }
        const need = force || !ok || !cacheFresh(key, 6 * 60 * 60 * 1000);
        if (!need) return;
        if (!ok && !root.querySelector(".collect-find, .identity, h1")) {
          root.className = "";
          root.replaceChildren(el("div", "empty", "Loading loadout…"));
        }
        try {
          const data = await (await fetch("/api/loadout", { cache: "no-store" })).json();
          if ((data.guns || []).length || data.title || data.card) {
            writeJSON(key, data);
            stampCache(key);
          }
          const nextSig = JSON.stringify([((data.guns) || []).map((gun) => gun.name), data.title, data.card, data.error || ""]);
          if (force || root.dataset.sig !== nextSig) {
            paintLoadout(data);
            root.dataset.sig = nextSig;
          }
        } catch {
          if (!ok) root.replaceChildren(el("div", "empty", "Couldn't load the loadout."));
        }
      }
      let openBundle = "";
      // Featured poster for the League Store: the best sale as Valvet's
      // bundle poster (picture, name, struck old price, RP price).
      function drawBundleLol(shop) {
        const root = document.getElementById("bundle");
        if (!root) return;
        const top = (shop && shop.bundles && shop.bundles[0]) || null;
        const key = "lol|" + (shop && shop.pending ? "pending" : "") + "|" + (shop && shop.error ? shop.error : "") + "|" + JSON.stringify(top || null);
        if (key === bundleKey && root.querySelector(".bundle-poster, .empty")) return;
        bundleKey = key;
        root.className = "";
        root.replaceChildren();
        if (shop && shop.pending) {
          root.className = "empty";
          root.textContent = "Reading the featured League offer…";
          return;
        }
        if (!top) {
          root.className = "empty";
          root.textContent = (shop && shop.error) || "No featured League offer right now.";
          return;
        }
        const fmt = (n) => String(Number(n) || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        const poster = el("div", "bundle-poster");
        if (top.icon) {
          poster.style.backgroundImage = "linear-gradient(100deg, rgba(10,16,23,.2), rgba(10,16,23,.6)), url(" + JSON.stringify(top.icon) + ")";
          const art = document.createElement("img");
          art.className = "bundle-art";
          art.alt = "";
          art.src = top.icon;
          poster.append(art);
        }
        poster.append(el("div", "veil"));
        const copy = el("div", "copy");
        copy.append(el("div", "eyebrow", "Featured offer"));
        copy.append(el("h1", null, top.name || "League offer"));
        if (top.price) {
          const pill = el("div", "price-pill");
          if (top.was && top.was !== top.price) pill.append(el("s", null, fmt(top.was) + " RP"));
          pill.append(document.createTextNode(fmt(top.price) + " RP"));
          copy.append(pill);
        }
        poster.append(copy);
        root.append(poster);
      }
      function drawBundle(shop) {
        if (shop && shop.lol) { drawBundleLol(shop); return; }
        const root = document.getElementById("bundle");
        if (!root) return;
        const bundles = (shop && shop.bundles) || [];
        const key = JSON.stringify(bundles.map((bundle) => [bundle.name, bundle.icon, bundle.price, bundle.was, bundle.left, (bundle.items || []).length])) + "|" + ((shop && shop.error) || "") + "|" + openBundle;
        if (key === bundleKey && root.querySelector(".bundle-poster, .empty")) return;
        bundleKey = key;
        markFresh("bundle", bundles.map((bundle) => bundle.name || bundle.id).filter(Boolean).join("|"));
        root.className = "";
        root.replaceChildren();
        if (!bundles.length) {
          root.className = "empty";
          root.textContent = (shop && shop.error) || "No featured bundle right now. Open Valorant once to load it.";
          return;
        }
        bundles.forEach((bundle) => {
          const id = bundle.name || "Bundle";
          const open = openBundle === id;
          const poster = el("button", "bundle-poster");
          poster.type = "button";
          if (bundle.icon) {
            poster.style.backgroundImage = "linear-gradient(100deg, rgba(10,4,8,.2), rgba(10,4,8,.55)), url(" + JSON.stringify(bundle.icon) + ")";
            const art = document.createElement("img");
            art.className = "bundle-art";
            art.alt = "";
            art.src = bundle.icon;
            poster.append(art);
          }
          poster.append(el("div", "veil"));
          const copy = el("div", "copy");
          copy.append(el("div", "eyebrow", open ? "Open · click to close" : "Featured bundle"));
          copy.append(el("h1", null, bundle.name || "Bundle"));
          const items = bundle.items || [];
          const owned = items.filter((item) => owns(item.name)).length;
          const bits = [items.length ? owned + " of " + items.length + " owned" : "", bundle.left ? bundle.left + " left" : ""].filter(Boolean);
          if (bits.length) copy.append(el("p", "sub", bits.join(" · ")));
          if (bundle.price) {
            const pill = el("div", "price-pill");
            if (bundle.was && bundle.was !== bundle.price) pill.append(el("s", null, bundle.was + " VP"));
            pill.append(document.createTextNode(bundle.price + " VP"));
            copy.append(pill);
          }
          poster.append(copy);
          poster.onclick = () => {
            openBundle = open ? "" : id;
            bundleKey = "";
            drawBundle(shop);
          };
          root.append(poster);
          if (!open) return;
          const grid = el("div", "shop bundle-open");
          if (!items.length) grid.append(el("div", "empty", "Valorant didn't list the items in this bundle."));
          for (const item of items) grid.append(skinCard(item));
          root.append(grid);
        });
      }
      let agentCache = null;
      function cleanText(text) {
        return String(text || "").replace(/<\/?[^<>]*>/g, "").replace(/&nbsp;/g, " ").replace(/\s{2,}/g, " ").trim();
      }
      let agentLastFocus = null;
      function agentSlotLabel(raw) {
        const key = String(raw || "").trim();
        if (!key) return "";
        const map = { ability1: "Basic · C", ability2: "Basic · Q", grenade: "Signature · E", ultimate: "Ultimate · X", passive: "Passive" };
        return map[key.toLowerCase()] || key;
      }
      function closeAgent() {
        const sheet = document.getElementById("agent-sheet");
        if (!sheet || sheet.hidden) return;
        sheet.hidden = true;
        document.querySelectorAll(".agent-pick.on").forEach((node) => node.classList.remove("on"));
        if (agentLastFocus && typeof agentLastFocus.focus === "function" && document.contains(agentLastFocus)) {
          agentLastFocus.focus();
        }
        agentLastFocus = null;
      }
      function drawAgents(list) {
        const root = document.getElementById("agents");
        const sheet = document.getElementById("agent-sheet");
        const body = document.getElementById("agent-sheet-body");
        root.className = "";
        root.replaceChildren();
        const grid = el("div", "agents");
        function show(agent, card) {
          if (!sheet || !body) return;
          if (sheet.hidden) agentLastFocus = card || document.activeElement;
          document.querySelectorAll(".agent-pick.on").forEach((node) => node.classList.remove("on"));
          if (card) card.classList.add("on");
          sheet.hidden = false;
          const role = agent.role || "Agent";
          sheet.style.setProperty("--role", ROLE_COLOR[role] || "#ff5fa2");
          body.replaceChildren();
          body.scrollTop = 0;
          sheet.dataset.agent = agent.id || "";
          const top = el("div", "sheet-top");
          const titles = el("div");
          titles.append(el("div", "eyebrow role-ink", role + " · Agent"));
          top.append(titles);
          const close = el("button", "tiny sheet-close", "Close");
          close.type = "button";
          close.setAttribute("aria-label", "Close agent details");
          close.onclick = (event) => { event.stopPropagation(); closeAgent(); };
          top.append(close);
          body.append(top);
          const hero = el("div", "agent-hero");
          if (agent.icon) {
            const portrait = el("div", "portrait");
            const img = document.createElement("img");
            img.alt = agent.name || "";
            img.decoding = "async";
            img.onerror = () => img.remove();
            img.src = agent.icon;
            portrait.append(img);
            hero.append(portrait);
          }
          const intro = el("div", "agent-intro");
          const heading = el("h1", null, agent.name || "Agent");
          heading.id = "agent-sheet-title";
          intro.append(heading);
          if (agent.desc) intro.append(el("p", "agent-bio", cleanText(agent.desc)));
          intro.append(el("div", "agent-rec", agentRecord(agent.name)));
          hero.append(intro);
          body.append(hero);
          const abilities = (agent.abilities || []).filter((ability) => ability && (ability.name || ability.desc));
          if (abilities.length) {
            body.append(el("h2", null, "Abilities"));
            const list = el("div", "ability-list");
            for (const ability of abilities) {
              const row = el("div", "ability");
              if (ability.icon) {
                const img = document.createElement("img");
                img.alt = "";
                img.loading = "lazy";
                img.decoding = "async";
                img.onerror = () => img.remove();
                img.src = ability.icon;
                row.append(img);
              } else {
                row.append(el("div", "glyph", String(ability.name || "?").slice(0, 1).toUpperCase()));
              }
              const text = el("div", "ability-text");
              const head = el("div", "ability-head");
              head.append(el("b", null, ability.name || "Ability"));
              const slot = agentSlotLabel(ability.slot);
              if (slot) head.append(el("span", "slot-chip", slot));
              text.append(head);
              if (ability.desc) text.append(el("p", "sub", cleanText(ability.desc)));
              row.append(text);
              list.append(row);
            }
            body.append(list);
          }
          requestAnimationFrame(() => close.focus({ preventScroll: true }));
        }
        for (const agent of list || []) {
          const card = el("button", "agent-pick");
          card.type = "button";
          card.setAttribute("aria-haspopup", "dialog");
          card.setAttribute("aria-controls", "agent-sheet");
          if (agent.icon) {
            const img = document.createElement("img");
            img.alt = "";
            img.src = agent.icon;
            card.append(img);
          }
          card.append(el("b", null, agent.name));
          card.append(el("div", "sub", agent.role || ""));
          card.onclick = () => show(agent, card);
          grid.append(card);
        }
        if (!(list || []).length) root.append(el("div", "empty", "Agents load from the web. Check your connection and try again."));
        else root.append(grid);
      }
      function studyHistory(matches, friends) {
        const rivals = new Map();
        const pals = new Map();
        const guns = new Map();
        const maps = new Map();
        let bestKills = null;
        let bestACS = null;
        let kills = 0;
        let deaths = 0;
        let games = 0;
        let wins = 0;
        for (const match of matches || []) {
          const you = (match.players || []).find((player) => player.you);
          if (!you) continue;
          const won = resultOf(match);
          if (won === true || won === false) {
            games += 1;
            if (won) wins += 1;
          }
          const k = Number(you.kills) || 0;
          const d = Number(you.deaths) || 0;
          kills += k;
          deaths += d;
          const acs = Number(String(you.acs || "").replace(/[^\d.]/g, "")) || 0;
          if (!bestKills || k > bestKills.kills) bestKills = { kills: k, map: match.map || "a map" };
          if (acs && (!bestACS || acs > bestACS.acs)) bestACS = { acs, map: match.map || "a map" };
          for (const part of String(you.guns || "").split(",")) {
            const [name, count] = part.split(":");
            const n = Number(count) || 0;
            if (name && n) guns.set(name, (guns.get(name) || 0) + n);
          }
          if (match.map && (won === true || won === false)) {
            const row = maps.get(match.map) || { name: match.map, wins: 0, losses: 0 };
            if (won === true) row.wins += 1;
            else row.losses += 1;
            maps.set(match.map, row);
          }
          for (const player of match.players || []) {
            if (player.you) continue;
            const id = String(player.puuid || "").toLowerCase();
            if (!id) continue;
            const same = !!(player.team && you.team && player.team === you.team);
            const friend = friends && friends.has(id);
            if (same && !friend) continue;
            if (!same && friend) continue;
            if (won !== true && won !== false) continue;
            const book = same ? pals : rivals;
            const row = book.get(id) || { name: shownName(player), wins: 0, losses: 0, games: 0 };
            if (player.name && player.name !== "Player" && player.name !== "Hidden") row.name = shownName(player);
            row.games += 1;
            if (same ? won === true : won === false) row.wins += 1;
            else row.losses += 1;
            book.set(id, row);
          }
        }
        const keep = (row) => row.games >= 2;
        const rival = [...rivals.values()].filter(keep).sort((a, b) => b.games - a.games)[0] || null;
        const chemistry = [...pals.values()].filter(keep).sort((a, b) => b.games - a.games).slice(0, 6);
        const gunRows = [...guns.entries()].map(([name, count]) => ({ name, kills: count })).sort((a, b) => b.kills - a.kills).slice(0, 5);
        const mapRows = [...maps.values()].map((row) => ({ ...row, games: row.wins + row.losses })).sort((a, b) => b.games - a.games).slice(0, 6);
        return { rival, chemistry, bestKills, bestACS, guns: gunRows, maps: mapRows, games, wins, losses: games - wins, kills, deaths };
      }
      function resultOf(match) {
        if (!match) return null;
        if (match.won === true || match.won === false) return match.won;
        const you = (match.players || []).find((player) => player.you);
        const s1 = Number(match.score1);
        const s2 = Number(match.score2);
        if (Number.isFinite(s1) && Number.isFinite(s2) && s1 !== s2) {
          if (you && you.team && you.team === match.team1) return s1 > s2;
          if (you && you.team && you.team === match.team2) return s2 > s1;
        }
        const rounds = match.rounds || [];
        if (rounds.length) {
          const last = rounds[rounds.length - 1];
          const y = Number(last.scoreY) || 0;
          const n = Number(last.scoreN) || 0;
          if (y + n > 0 && y !== n) return y > n;
        }
        return null;
      }
      let insightSig = "";
      let boardSig = "";
      function maybeInsights() {
        if (tab !== "profile") return;
        const board = document.getElementById("insight-slot");
        if (board && profileBoardSig() !== boardSig) paintInsights(board);
        const slot = document.getElementById("profile-habits");
        if (slot && profileHabitSig() !== insightSig) paintProfileHabits(slot);
      }
      const heardPings = new Set();
      try { JSON.parse(localStorage.getItem("valvet-pings") || "[]").forEach((id) => heardPings.add(id)); } catch {}
      function traceBook() {
        return readJSON("valvet-trace-hits") || {};
      }
      function saveTrace(book) {
        localStorage.setItem("valvet-trace-hits", JSON.stringify(book));
      }
      function notePings(data) {
        let fresh = false;
        const book = traceBook();
        for (const row of (data && data.pings) || []) {
          const parts = String(row).split("|");
          const id = parts[0] || "";
          if (!id || heardPings.has(id)) continue;
          heardPings.add(id);
          fresh = true;
          const name = parts[1] || parts.slice(1).join("|");
          const map = parts.length >= 3 ? parts[2] : "";
          const finished = Number(parts[3]) || 0;
          const key = String(name || id).toLowerCase();
          book[key] = { name, map, finished, at: Date.now() };
        }
        if (!fresh) return;
        saveTrace(book);
        localStorage.setItem("valvet-pings", JSON.stringify([...heardPings].slice(-40)));
        const tabBtn = document.getElementById("tab-alerts");
        if (tabBtn && tab !== "alerts") tabBtn.classList.add("trace-ping");
        if (typeof paintSocialBook === "function" && window.__valvetSocial) paintSocialBook(window.__valvetSocial);
        playPlayed(false);
      }
      function showSampleCard() {
        samplePost = true;
        const post = document.getElementById("post");
        if (!post) return;
        post.hidden = false;
        paintPostStats({ title: "Ascent", mode: "Competitive", agent: "Jett", score: "13–8", won: true, kda: "24 / 14 / 5", hs: "28%", adr: "164", acs: "248" });
      }
      function hideSampleCard() {
        if (!samplePost) return;
        samplePost = false;
        const post = document.getElementById("post");
        if (post && !(postCard && Date.now() < postUntil)) post.hidden = true;
      }
      let trendMore = false;
      let clutchMore = false;
      let clutchPick = 0;
      function viewMore(open, hidden, toggle) {
        const button = el("button", "tiny more-toggle", open ? "Show less" : "View more" + (hidden ? " · " + hidden : ""));
        button.type = "button";
        button.onclick = toggle;
        return button;
      }
      function friendIds(data) {
        const ids = new Set();
        for (const id of (data && data.friendIds) || []) ids.add(String(id).toLowerCase());
        for (const person of (data && data.friends) || []) {
          if (person.puuid && !person.you) ids.add(String(person.puuid).toLowerCase());
        }
        return ids;
      }
      function insightCard(kicker, title, sub) {
        const card = el("article");
        card.append(el("div", "eyebrow", kicker));
        card.append(el("b", null, title));
        if (sub) card.append(el("div", "sub", sub));
        return card;
      }
      function paintTrend(days) {
        const rows = (days || []).filter((day) => day && day.games);
        if (!rows.length) return null;
        const wrap = el("div", "trend");
        wrap.append(el("h2", null, "Daily"));
        const last = rows[rows.length - 1];
        const nums = el("div", "trend-nums");
        const chip = (kicker, value, color) => {
          const card = el("article");
          card.append(el("div", "eyebrow", kicker));
          const b = el("b", null, value);
          b.style.color = color;
          card.append(b);
          return card;
        };
        nums.append(chip("HS", (last.hs || 0) + "%", "#ff5fa2"));
        nums.append(chip("ACS", String(last.acs || 0), "#c9a6ff"));
        nums.append(chip("Kills", String(last.kills || 0), "#3dce86"));
        wrap.append(nums);
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 640 292");
        const ns = "http://www.w3.org/2000/svg";
        const add = (name, attrs) => {
          const node = document.createElementNS(ns, name);
          for (const key of Object.keys(attrs)) node.setAttribute(key, attrs[key]);
          svg.append(node);
          return node;
        };
        const defs = document.createElementNS(ns, "defs");
        svg.append(defs);
        let areaSeq = 0;
        const series = [
          { key: "hs", color: "var(--accent)", cap: 100, label: "HS", suffix: "%" },
          { key: "acs", color: "var(--you)", cap: 0, label: "ACS", suffix: "" },
          { key: "kills", color: "var(--good, #3dce86)", cap: 0, label: "Kills", suffix: "" },
        ];
        const legend = el("div", "trend-legend");
        series.forEach((item) => {
          const chip = el("span");
          const dot = el("i");
          dot.style.background = item.color;
          chip.append(dot, document.createTextNode(item.label));
          legend.append(chip);
        });
        wrap.append(legend);
        series.forEach((item, band) => {
          const vals = rows.map((day) => Number(day[item.key]) || 0);
          const max = item.cap || Math.max(1, ...vals);
          const top = 16 + band * 92;
          const h = 62;
          const left = 36;
          const right = 600;
          add("text", { x: "4", y: String(top + 12), fill: item.color, "font-size": "11" }).textContent = item.label;
          add("text", { x: "4", y: String(top + h), fill: "var(--muted, #b89aaa)", "font-size": "10" }).textContent = "0";
          add("text", { x: String(right + 8), y: String(top + 10), fill: "var(--ink, #fff7fa)", "font-size": "12" }).textContent = String(Math.round(max)) + item.suffix;
          for (const step of [0, 0.5, 1]) {
            const y = top + h - step * h;
            add("line", { x1: String(left), y1: String(y), x2: String(right), y2: String(y), stroke: "color-mix(in srgb, var(--ink, #fff7fa) 14%, transparent)", "stroke-width": "1" });
          }
          const pts = vals.map((value, index) => {
            const x = rows.length === 1 ? (left + right) / 2 : left + (index / (rows.length - 1)) * (right - left);
            const y = top + h - (Math.max(0, Math.min(max, value)) / max) * h;
            return [x, y];
          });
          const gid = "trendArea" + (++areaSeq) + "-" + band + "-" + Math.round((window.performance && performance.now ? performance.now() : Date.now()) * 1000);
          const grad = document.createElementNS(ns, "linearGradient");
          grad.setAttribute("id", gid);
          grad.setAttribute("x1", "0"); grad.setAttribute("y1", "0");
          grad.setAttribute("x2", "0"); grad.setAttribute("y2", "1");
          const stopTop = document.createElementNS(ns, "stop");
          stopTop.setAttribute("offset", "0%"); stopTop.setAttribute("stop-color", item.color); stopTop.setAttribute("stop-opacity", "0.34");
          const stopBottom = document.createElementNS(ns, "stop");
          stopBottom.setAttribute("offset", "100%"); stopBottom.setAttribute("stop-color", item.color); stopBottom.setAttribute("stop-opacity", "0");
          grad.append(stopTop, stopBottom);
          defs.append(grad);
          if (pts.length > 1) {
            const floor = (top + h).toFixed(1);
            const area = pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ") + " " + pts[pts.length - 1][0].toFixed(1) + "," + floor + " " + pts[0][0].toFixed(1) + "," + floor;
            add("polygon", { points: area, fill: "url(#" + gid + ")", stroke: "none", "pointer-events": "none" });
          }
          add("polyline", { points: pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" "), fill: "none", stroke: item.color, "stroke-width": "2.5", "stroke-linejoin": "round", "stroke-linecap": "round", "data-series": item.key });
          const end = pts[pts.length - 1];
          pts.forEach((point, index) => {
            const day = rows[index] || {};
            const label = (day.label || day.day || "Day") + " · " + item.label + " " + Math.round(vals[index]) + item.suffix;
            const dot = add("circle", { cx: point[0].toFixed(1), cy: point[1].toFixed(1), r: index === pts.length - 1 ? "3.5" : "2.6", fill: item.color, class: "trend-dot", tabindex: "0", role: "img", "aria-label": label });
            const tip = document.createElementNS(ns, "title");
            tip.textContent = label;
            dot.append(tip);
          });
          add("text", { x: String(Math.min(right - 8, end[0] + 8)), y: String(end[1] - 6), fill: "var(--ink, #fff7fa)", "font-size": "12" }).textContent = String(Math.round(vals[vals.length - 1])) + item.suffix;
        });
        const labels = rows.length > 8 ? rows.filter((_, i) => i === 0 || i === rows.length - 1 || i % 2 === 0) : rows;
        labels.forEach((day) => {
          const index = rows.indexOf(day);
          const x = rows.length === 1 ? 318 : 36 + (index / (rows.length - 1)) * 564;
          add("text", { x: String(x), y: "286", fill: "var(--muted, #b89aaa)", "font-size": "10", "text-anchor": "middle" }).textContent = day.label || "";
        });
        svg.setAttribute("tabindex", "0");
        svg.setAttribute("role", "img");
        svg.setAttribute("aria-label", "Trend chart. Use the left and right arrow keys to move through daily values. The table below lists every day.");
        svg.addEventListener("keydown", (event) => {
          if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "Home" && event.key !== "End") return;
          const dots = [...svg.querySelectorAll(".trend-dot")];
          if (!dots.length) return;
          event.preventDefault();
          let at = dots.indexOf(document.activeElement);
          if (at < 0) at = 0;
          if (event.key === "ArrowRight") at = Math.min(dots.length - 1, at + 1);
          else if (event.key === "ArrowLeft") at = Math.max(0, at - 1);
          else if (event.key === "Home") at = 0;
          else if (event.key === "End") at = dots.length - 1;
          dots[at].focus();
          announce(dots[at].getAttribute("aria-label") || "");
        });
        wrap.append(svg);
        const ordered = rows.slice().reverse();
        const shown = trendMore ? ordered : ordered.slice(0, 7);
        const table = document.createElement("table");
        table.className = "trend-table";
        const head = document.createElement("tr");
        for (const name of ["Day", "Games", "HS", "ACS", "Kills"]) {
          const th = document.createElement("th");
          th.textContent = name;
          head.append(th);
        }
        table.append(head);
        for (const day of shown) {
          const tr = document.createElement("tr");
          for (const value of [day.label || day.day, day.games, (day.hs || 0) + "%", day.acs || 0, day.kills || 0]) {
            const td = document.createElement("td");
            td.textContent = String(value);
            tr.append(td);
          }
          table.append(tr);
        }
        wrap.append(table);
        if (ordered.length > 7) {
          wrap.append(viewMore(trendMore, ordered.length - 7, () => {
            trendMore = !trendMore;
            const slot = document.getElementById("insight-slot");
            if (slot) paintInsights(slot);
          }));
        }
        return wrap;
      }
      function profileBoardSig() {
        const rows = history || [];
        const rec = latestState && latestState.records;
        const head = [rows.length, (rows[0] && rows[0].id) || "", rows.filter((match) => match && (match.edges || []).length).length].join(":");
        const recSig = rec ? [rec.games, rec.wins, rec.losses, rec.bestGun, (rec.friends || []).length, (rec.guns || []).length, (rec.maps || []).length, (rec.days || []).length, (rec.rival && rec.rival.games) || 0].join(":") : "0";
        return head + "|" + recSig + "|" + friendIds(latestState).size;
      }
      function paintInsights(root) {
        if (!root) return;
        boardSig = profileBoardSig();
        root.replaceChildren();
        const rec = latestState && latestState.records;
        if (rec && rec.games) {
          const grid = el("div", "insight");
          grid.append(insightCard("Saved", rec.wins + "–" + rec.losses, rec.games + " games · " + (rec.kd || "—") + " K/D"));
          const heads = insightCard("Headshots", rec.hs || "—", "Across saved games");
          grid.append(heads);
          grid.append(insightCard("ACS", rec.acs ? String(rec.acs) : "—", "Average"));
          grid.append(insightCard("Best kills", rec.bestKills ? String(rec.bestKills) : "—", rec.bestKillsMap || ""));
          grid.append(insightCard("Best ACS", rec.bestACS ? String(rec.bestACS) : "—", rec.bestACSMap || ""));
          grid.append(insightCard("Best weapon", rec.bestGun || "No weapon data yet", "Most finishing kills"));
          grid.append(insightCard("Best map", rec.bestMap || "—", rec.bestMapRate ? rec.bestMapRate + " wins" : ""));
          root.append(grid);
          const trend = paintTrend(rec.days);
          if (trend) root.append(trend);
          root.append(el("h2", null, "Rival"));
          if (rec.rival && rec.rival.games) root.append(insightCard(rec.rival.name, rec.rival.wins + "–" + rec.rival.losses, rec.rival.games + " games against them"));
          else root.append(el("p", "sub", "A rival needs two games against the same enemy."));
          root.append(el("h2", null, "With friends"));
          if ((rec.friends || []).length) {
            const chem = el("div", "insight");
            for (const row of rec.friends) {
              const played = row.wins + row.losses;
              const pct = played ? Math.round((row.wins / played) * 100) + "% wins" : "Together";
              chem.append(insightCard(pct, row.name, row.wins + "–" + row.losses + " · " + row.games + " games"));
            }
            root.append(chem);
          } else root.append(el("p", "sub", "Only people on your Riot friends list, and only after two games together."));
          if ((rec.guns || []).length) {
            root.append(el("h2", null, "Weapons"));
            const gunGrid = el("div", "insight");
            for (const gun of rec.guns) {
              const hs = gun.shots ? gun.hs + "% HS" : "";
              gunGrid.append(insightCard(gun.kills + " kills", gun.name, [hs, "Finishing blows"].filter(Boolean).join(" · ")));
            }
            root.append(gunGrid);
          }
          if ((rec.maps || []).length) {
            root.append(el("h2", null, "Maps"));
            const mapGrid = el("div", "insight");
            for (const map of rec.maps) {
              const pct = map.games ? Math.round((map.wins / map.games) * 100) + "%" : "—";
              mapGrid.append(insightCard(pct + " wins", map.name, map.wins + "–" + map.losses + " · " + map.games + " games"));
            }
            root.append(mapGrid);
          }
          if (rec.note) root.append(el("p", "sub", rec.note));
          const chemRows = duoChemistry(history);
          if (chemRows.length) {
            root.append(el("h2", null, "Chemistry"));
            const chem = el("div", "insight");
            for (const row of chemRows) {
              const bits = [];
              if (row.pistol && row.pistolN) bits.push(row.pistol + "/" + row.pistolN + " pistol rounds won");
              if (row.trades) bits.push(row.trades + " trades");
              if (row.first) bits.push(row.first + " first deaths");
              chem.append(insightCard(row.wins + "–" + row.losses, row.name, bits.join(" · ") || "Together"));
            }
            root.append(chem);
          }
          return;
        }
        const study = studyHistory(history, friendIds(latestState));
        const grid = el("div", "insight");
        grid.append(insightCard("Record", study.bestKills ? study.bestKills.kills + " kills" : "—", study.bestKills ? study.bestKills.map : ""));
        grid.append(insightCard("Best ACS", study.bestACS ? String(study.bestACS.acs) : "—", study.bestACS ? study.bestACS.map : ""));
        grid.append(insightCard("Best weapon", study.guns[0] ? study.guns[0].name : "No weapon data yet", study.guns[0] ? study.guns[0].kills + " kills" : ""));
        root.append(grid);
        root.append(el("h2", null, "Rival"));
        root.append(study.rival
          ? insightCard(study.rival.name, study.rival.wins + "–" + study.rival.losses, study.rival.games + " games against them")
          : el("p", "sub", "A rival needs two games against the same enemy."));
        root.append(el("h2", null, "With friends"));
        const chemRows = duoChemistry(history);
        if (chemRows.length) {
          const chem = el("div", "insight");
          for (const row of chemRows) {
            const played = row.wins + row.losses;
            const pct = played ? Math.round((row.wins / played) * 100) + "%" : "Together";
            const bits = [row.wins + "–" + row.losses];
            if (row.pistol && row.pistolN) bits.push(row.pistol + "/" + row.pistolN + " pistol rounds won");
            if (row.trades) bits.push(row.trades + " trades");
            if (row.first) bits.push(row.first + " first deaths");
            chem.append(insightCard(pct, row.name, bits.join(" · ")));
          }
          root.append(chem);
        } else root.append(el("p", "sub", "Only Riot friends, after two games together. Random teammates are skipped."));
        if (study.maps.length) {
          root.append(el("h2", null, "Maps"));
          const mapGrid = el("div", "insight");
          for (const map of study.maps) {
            const pct = map.games ? Math.round((map.wins / map.games) * 100) + "%" : "—";
            mapGrid.append(insightCard(pct, map.name, map.wins + "–" + map.losses));
          }
          root.append(mapGrid);
        }
      }
      // ---------- Profile ----------
      // Profile only shows things that are about you and live nowhere else:
      // your calling card, the Act comparison, your rank graph and your round
      // tendencies. Records, History, Maps and Rivals keep their own numbers.
      // LOLVET Profile: a League identity card with the summoner icon (stored
      // on disk by the app, so it still shows with the client closed), the
      // ranked standing, KPI tiles and champion, mastery and LP lists.
      function paintLeagueProfile(root) {
        const s = (window.LOLVET && typeof window.LOLVET.snapshot === "function") ? window.LOLVET.snapshot() : null;
        if (!s) {
          if (!root.querySelector(".lp-card")) { root.className = ""; root.replaceChildren(el("div", "empty", "Loading your League profile…")); }
          return;
        }
        const you = s.you || {};
        const ranked = (s.ranked && Array.isArray(s.ranked.entries)) ? s.ranked.entries : [];
        const allLol = (Array.isArray(history) ? history : []).filter(isLolRow);
        // Tracker-style averages over every saved League game: KDA, damage
        // per game, CS per minute, kill participation, MVP / SVP counts.
        const av = { n: 0, k: 0, d: 0, a: 0, dmg: 0, dmgN: 0, cs: 0, min: 0, kp: 0, kpN: 0, mvp: 0, svp: 0 };
        for (const row of allLol) {
          const y = youOf(row);
          if (!y) continue;
          av.n += 1; av.k += lolNum(y.kills); av.d += lolNum(y.deaths); av.a += lolNum(y.assists);
          if (lolNum(y.damage) > 0) { av.dmg += lolNum(y.damage); av.dmgN += 1; }
          const mins = lolNum(row.duration) / 60;
          if (lolNum(y.cs) > 0 && mins > 0) { av.cs += lolNum(y.cs); av.min += mins; }
          const tk = y.team === "Red" ? lolNum(row.score2) : lolNum(row.score1);
          if (tk > 0) { av.kp += ((lolNum(y.kills) + lolNum(y.assists)) / tk) * 100; av.kpN += 1; }
          if (y.mvp) av.mvp += 1;
          if (y.svp) av.svp += 1;
        }
        const avgs = av.n ? {
          kda: ((av.k + av.a) / Math.max(1, av.d)).toFixed(2),
          dmg: av.dmgN ? Math.round(av.dmg / av.dmgN) : 0,
          csmin: av.min > 0 ? Math.round((av.cs / av.min) * 10) / 10 : 0,
          kp: av.kpN ? Math.min(100, Math.round(av.kp / av.kpN)) : 0,
          mvp: av.mvp, svp: av.svp, n: av.n,
        } : null;
        const st = s.stats || {};
        const champs = Array.isArray(st.champions) ? st.champions.slice(0, 6) : [];
        const masteries = (Array.isArray(s.masteries) ? s.masteries : []).slice(0, 6);
        const lpLog = (Array.isArray(s.lpLog) ? s.lpLog : []).slice(0, 8);
        const iconId = lolNum(you.icon);
        // Saved League profile background (a RP/chest backdrop skin); shown
        // behind the identity banner the same way Valvet shows its card.
        const bgArt = typeof you.background === "string" ? you.background.replace(/["\\\n\r]/g, "") : "";
        const sig = JSON.stringify([you, iconId, bgArt, ranked, allLol.length, avgs, st.games, st.winRate, st.wins, st.kda, champs, masteries, lpLog, !!s.stale, s.cachedAt || "", !!s.ok]);
        if (root.dataset.lolSig === sig && root.querySelector(".lp-card")) return;
        root.dataset.lolSig = sig;
        root.className = "";
        root.replaceChildren();

        const top = ranked.find((e) => e.tier) || {};
        const tierName = top.tier ? String(top.tier).charAt(0).toUpperCase() + String(top.tier).slice(1).toLowerCase() : "";
        const title = top.tier ? [tierName, top.division, lolNum(top.lp) + " LP"].filter(Boolean).join(" ") : ((s.ok || s.stale) ? "Unranked" : "No rank yet");
        const champArt = (name) => "/api/league/champimg?p=" + encodeURIComponent(String(name || "") + ".png");
        const rankLabel = (e) => e.label || (e.queue === "RANKED_SOLO_5x5" ? "Solo/Duo" : e.queue === "RANKED_FLEX_SR" ? "Flex 5v5" : e.queue || "Ranked");

        // ---- identity banner ----
        const card = el("section", "lp-card lp-hero" + (bgArt ? " has-bg" : ""));
        if (bgArt) {
          card.style.backgroundImage = "linear-gradient(90deg, rgba(7,13,23,.94) 0%, rgba(7,13,23,.72) 46%, rgba(7,13,23,.24) 100%), linear-gradient(0deg, rgba(7,13,23,.55), transparent 60%), url(" + JSON.stringify(bgArt) + ")";
          card.style.backgroundSize = "cover";
          card.style.backgroundPosition = "center 28%";
        }
        const ava = el("div", "lp-ava" + (tierName ? " t-" + tierName.toLowerCase() : ""));
        if (iconId) {
          const img = document.createElement("img");
          img.className = "lp-ava-img";
          img.alt = "";
          img.decoding = "async";
          img.src = "/api/league/asset?p=" + encodeURIComponent("/lol-game-data/assets/v1/profile-icons/" + iconId + ".jpg");
          img.addEventListener("error", () => img.remove());
          ava.append(img);
        }
        // The letter fallback sits after the image, so it only shows when the icon is missing or fails to load.
        ava.append(el("span", "lp-ava-fallback", String(you.name || "L").slice(0, 1).toUpperCase()));
        if (lolNum(you.level)) ava.append(el("b", "lp-lv", String(lolNum(you.level))));
        const idBox = el("div", "lp-id");
        idBox.append(el("div", "eyebrow", s.ok ? "Connected" : (s.stale ? "Saved on this PC" : "Your League card")));
        idBox.append(el("h2", null, (you.name || "League player") + (you.tag ? " #" + you.tag : "")));
        const meta = el("div", "lp-meta");
        if (lolNum(you.level)) meta.append(el("span", null, "Level " + lolNum(you.level)));
        if (lolNum(st.games)) meta.append(el("span", null, lolNum(st.games) + " saved " + (lolNum(st.games) === 1 ? "game" : "games")));
        idBox.append(meta);
        const rankBox = el("div", "lp-hero-rank" + (top.tier ? " on" : ""));
        if (top.tier) {
          rankBox.append(el("div", "lol-crest " + tierName.toLowerCase(), tierName === "Grandmaster" ? "G" : tierName === "Challenger" ? "C" : tierName === "Master" ? "M" : tierName.slice(0, 1)));
          const rt = el("div", "lp-hero-tier");
          rt.append(el("b", null, title));
          const ranks = ranked.map(rankLabel);
          rt.append(el("span", null, ranks.filter((v, i, a) => a.indexOf(v) === i).join(" · ") || "Ranked"));
          rankBox.append(rt);
        } else {
          rankBox.append(el("span", "lp-unranked", title));
        }
        card.append(ava, idBox, rankBox);
        root.append(card);
        if (s.stale && s.cachedAt) root.append(el("p", "sub lol-stale", "Saved copy from " + lolStamp(s.cachedAt) + " — the last read from this PC. Everything below is that saved data."));

        const box = (name, cls, ...kids) => {
          const b = el("section", "lp-box lp-box-" + cls);
          if (name) b.append(el("h2", null, name));
          kids.forEach((k) => { if (k) b.append(k); });
          return b;
        };
        const tiles = (items) => {
          const wrap = el("div", "lp-tiles");
          items.forEach(([value, label, tone]) => {
            const t = el("div", "lp-tile" + (tone ? " " + tone : ""));
            t.append(el("b", null, String(value)), el("span", null, label));
            wrap.append(t);
          });
          return wrap;
        };

        // ---- main column: ranked + this player's numbers ----
        const main = el("div", "lp-col lp-col-main");
        const side = el("div", "lp-col lp-col-side");
        if (ranked.length) {
          const list = el("div", "lp-rows");
          for (const e of ranked) {
            const tier = e.tier ? String(e.tier).charAt(0).toUpperCase() + String(e.tier).slice(1).toLowerCase() : "";
            const row = el("div", "lp-row lp-row-rank");
            const crest = el("span", "lol-crest " + (tier ? tier.toLowerCase() : ""), tier ? tier.slice(0, 1) : "–");
            const who = el("div", "lp-then");
            who.append(el("b", null, [tier, e.division].filter(Boolean).join(" ") || "Unranked"));
            who.append(el("span", "lp-what", rankLabel(e) + (e.tier ? " · " + lolNum(e.lp) + " LP" : "")));
            row.append(crest, who);
            const n = lolNum(e.wins) + lolNum(e.losses);
            if (n) row.append(el("em", null, lolNum(e.wins) + "W " + lolNum(e.losses) + "L · " + Math.round((lolNum(e.wins) / n) * 100) + "%"));
            list.append(row);
          }
          if (top.series) list.append(el("p", "lol-note", "Promotion series: " + top.series + (top.hotStreak ? " · hot streak" : "") + (top.provisional ? " · provisional" : "")));
          main.append(box("Ranked", "ranked", list));
        }
        if (lolNum(st.games)) {
          const gamesN = lolNum(st.games);
          const winsN = lolNum(st.wins);
          main.append(box("Your games", "games", tiles([
            [gamesN, "games saved"],
            [Math.round(lolNum(st.winRate)) + "% win rate", winsN + "W " + Math.max(0, gamesN - winsN) + "L", lolNum(st.winRate) >= 55 && gamesN >= 2 ? "good" : (gamesN >= 3 && lolNum(st.winRate) <= 40 ? "bad" : "")],
            [lolNum(st.kda) ? lolNum(st.kda).toFixed(2) + " KDA" : "—", "average", lolNum(st.kda) >= 3 ? "good" : ""],
          ])));
        }
        if (avgs) {
          main.append(box("From your saved games", "saved", tiles([
            [avgs.kda + " KDA", "across " + avgs.n + " saved " + (avgs.n === 1 ? "game" : "games")],
            [avgs.dmg ? lolShort(avgs.dmg) : "—", "avg damage"],
            [avgs.csmin ? String(avgs.csmin) : "—", "CS / min"],
            [avgs.kp ? avgs.kp + "%" : "—", "kill participation"],
            [avgs.mvp + " MVP · " + avgs.svp + " SVP", "game awards"],
          ])));
        }
        if (champs.length) {
          const list = el("div", "lp-rows");
          const best = Math.max(1, ...champs.map((c) => lolNum(c.games)));
          for (const c of champs) {
            const row = el("div", "lp-row lp-champ");
            const art = document.createElement("img");
            art.className = "lp-champ-art"; art.alt = ""; art.loading = "lazy";
            art.src = champArt(c.champion);
            art.addEventListener("error", () => art.remove());
            row.append(art);
            const who = el("div", "lp-then");
            who.append(el("b", null, c.champion || "Champion"));
            who.append(el("span", "lp-what", [lolNum(c.games) + (lolNum(c.games) === 1 ? " game" : " games"), c.winRate != null ? Math.round(lolNum(c.winRate)) + "% win rate" : "", lolNum(c.kda) ? lolNum(c.kda).toFixed(2) + " KDA" : ""].filter(Boolean).join(" · ")));
            row.append(who);
            const meter = el("span", "lp-meter");
            const fill = el("i");
            fill.style.width = Math.max(8, Math.round((lolNum(c.games) / best) * 100)) + "%";
            meter.append(fill);
            row.append(meter);
            list.append(row);
          }
          main.append(box("Top champions", "champs", list));
        }

        // ---- side column: mastery + League Points ----
        if (masteries.length) {
          const list = el("div", "lp-rows");
          for (const m of masteries) {
            const name = m.champion || m.championName || "Champion";
            const row = el("div", "lp-row lp-champ");
            const art = document.createElement("img");
            art.className = "lp-champ-art"; art.alt = ""; art.loading = "lazy";
            art.src = champArt(name);
            art.addEventListener("error", () => art.remove());
            row.append(art);
            const who = el("div", "lp-then");
            who.append(el("b", null, name));
            who.append(el("span", "lp-what", ["Mastery " + lolNum(m.level), lolNum(m.points).toLocaleString("en-US") + " points"].join(" · ")));
            row.append(who);
            if (m.grade) row.append(el("em", "lp-grade", String(m.grade)));
            list.append(row);
          }
          side.append(box("Mastery", "mastery", list));
        }
        if (lpLog.length) {
          const list = el("div", "lp-rows lp-lplog");
          for (const e of lpLog) {
            const delta = lolNum(e.delta);
            const row = el("div", "lp-row lp-lp-delta " + (delta > 0 ? "up" : delta < 0 ? "down" : "even"));
            row.append(el("b", null, (delta > 0 ? "+" : "") + delta + " LP"));
            const who = el("div", "lp-then");
            who.append(el("span", "lp-what", [e.tier ? String(e.tier).charAt(0).toUpperCase() + String(e.tier).slice(1).toLowerCase() + " " + (e.division || "") : "", e.label || ""].filter(Boolean).join(" · ")));
            row.append(who);
            const t = Date.parse(e.at || "");
            if (Number.isFinite(t) && typeof ago === "function") row.append(el("em", null, ago(t)));
            list.append(row);
          }
          side.append(box("League Points", "lp", list));
        }

        const grid = el("div", "lp-grid");
        grid.append(main);
        if (side.childNodes.length) grid.append(side);
        root.append(grid);
      }
      function paintProfile(data) {
        const root = document.getElementById("profile");
        if (document.body && document.body.getAttribute("data-game") === "lol") {
          paintLeagueProfile(root);
          return;
        }
        root.className = "";
        root.replaceChildren();
        const card = el("div", "calling");
        if (data.card) card.style.backgroundImage = "url(" + data.card + ")";
        if (data.border) {
          const frame = document.createElement("img");
          frame.className = "frame";
          frame.alt = "";
          frame.src = data.border;
          card.append(frame);
        }
        const id = el("div", "id");
        id.append(el("b", null, (data.name || "You") + (data.tag ? " #" + data.tag : "")));
        id.append(el("div", null, data.title || "No title"));
        id.append(el("div", "sub", [data.level ? "Level " + data.level : "Level unavailable", data.kc ? data.kc + " KC" : ""].filter(Boolean).join(" · ")));
        if (data.level) card.append(el("b", "acct", String(data.level)));
        card.append(id);
        root.append(card);
        const lolMode = typeof window.valvetIsLol === "function" && window.valvetIsLol();
        if (!lolMode) {
          const poster = el("button", "tiny poster-act", "Act poster");
          poster.type = "button";
          poster.title = "Copy your Act poster image to the clipboard";
          poster.onclick = () => copyActPoster(poster);
          card.append(poster);
        }
        const rrSlot = el("div");
        rrSlot.id = "rr-slot";
        root.append(rrSlot);
        paintActCompare(root);
        paintRR(rrSlot);
        if (lolMode) return;
        const board = el("div", "profile-board");
        board.id = "insight-slot";
        root.append(board);
        paintInsights(board);
        const habitSlot = el("div", "profile-habits");
        habitSlot.id = "profile-habits";
        root.append(habitSlot);
        paintProfileHabits(habitSlot);
      }
      function actCell(label, games, wins) {
        const cell = el("div", "act-cell");
        cell.append(el("b", null, games + " games"));
        cell.append(el("div", null, wins + "–" + Math.max(0, games - wins)));
        cell.append(el("div", "sub", label));
        return cell;
      }
      function paintActCompare(root) {
        if (!root) return;
        let games = 0;
        let wins = 0;
        for (const match of history || []) {
          const won = resultOf(match);
          if (won !== true && won !== false) continue;
          games += 1;
          if (won) wins++;
        }
        const box = el("div", "act-compare");
        box.id = "act-compare";
        box.append(el("div", "eyebrow", "Acts"));
        const row = el("div", "act-row");
        row.append(actCell("This act", games, wins));
        const last = latestState && latestState.lastAct;
        if (last && Number(last.games) > 0) row.append(actCell("Last act", Number(last.games) || 0, Number(last.wins) || 0));
        else row.append(el("div", "act-cell", "Last act is not on this PC yet."));
        box.append(row);
        const prev = root.querySelector("#act-compare");
        if (prev) prev.replaceWith(box);
        else {
          const tools = root.querySelector(".profile-tools");
          const rr = root.querySelector("#rr-slot");
          if (tools) tools.after(box);
          else if (rr) root.insertBefore(box, rr);
          else root.append(box);
        }
      }
      async function loadProfile(live) {
        const root = document.getElementById("profile");
        const key = "valvet-cache-card";
        const saved = readJSON(key);
        const ok = saved && (saved.name || saved.card || saved.level);
        if (ok) paintProfile(saved);
        else if (latestState && (latestState.you || knownLevel)) {
          const raw = String(latestState.you || "");
          const cut = raw.lastIndexOf("#");
          paintProfile({ name: cut > 0 ? raw.slice(0, cut) : raw, tag: cut > 0 ? raw.slice(cut + 1) : "", level: knownLevel || latestState.level || 0 });
        } else if (live) {
          root.className = "";
          root.replaceChildren(el("div", "empty", "Loading your card…"));
        }
        const need = !ok || (live && !cacheFresh(key, 30 * 60 * 1000));
        if (!need) return;
        if (!ok && !live) {
          root.className = "";
          root.replaceChildren(el("div", "empty", "Loading your card…"));
        }
        try {
          const data = await (await fetch("/api/card", { cache: "no-store" })).json();
          writeJSON(key, data);
          stampCache(key);
          if (!saved || JSON.stringify(saved) !== JSON.stringify(data)) paintProfile(data);
        } catch {
          if (!ok) root.replaceChildren(el("div", "empty", "Couldn't load your profile."));
        }
      }
      async function loadAgents(live) {
        const root = document.getElementById("agents");
        const key = "valvet-cache-agents";
        if (!agentCache) {
          const saved = readJSON(key);
          if (Array.isArray(saved) && saved.length) agentCache = saved;
        }
        const ok = Array.isArray(agentCache) && agentCache.length;
        const sig = ok ? agentCache.map((agent) => agent.id || agent.name).join("|") : "";
        if (ok && root.dataset.sig === sig && root.querySelector(".agent-pick")) {
          /* already on screen */
        } else if (ok) {
          drawAgents(agentCache);
          root.dataset.sig = sig;
        } else if (live) {
          root.className = "";
          root.replaceChildren(el("div", "empty", "Loading agents…"));
        }
        const force = live === "force";
        const need = force || !ok || !cacheFresh(key, 7 * 24 * 60 * 60 * 1000);
        if (!need) return;
        if (!ok && !live) {
          root.className = "";
          root.replaceChildren(el("div", "empty", "Loading agents…"));
        }
        try {
          const data = await (await fetch("/api/agents", { cache: "no-store" })).json();
          const list = data.agents || [];
          if (!list.length) {
            if (!agentCache) root.replaceChildren(el("div", "empty", "Agents load from the web. Check your connection and try again."));
            return;
          }
          const prev = JSON.stringify(agentCache || []);
          const next = JSON.stringify(list);
          agentCache = list;
          writeJSON(key, list);
          stampCache(key);
          const nextSig = list.map((agent) => agent.id || agent.name).join("|");
          if (force || prev !== next) {
            drawAgents(list);
            root.dataset.sig = nextSig;
          }
        } catch {
          if (!agentCache) root.replaceChildren(el("div", "empty", "Agents load from the web. Check your connection and try again."));
        }
      }
      function missionRow(mission) {
        const row = el("div", "mission");
        const title = el("div");
        title.append(el("b", null, mission.title || "Mission"));
        const meta = [mission.kind, mission.xp ? mission.xp + " XP" : "", mission.ends ? "ends " + mission.ends : "", mission.done ? "Done" : ""].filter(Boolean);
        title.append(el("div", "sub", meta.join(" · ")));
        const goal = Number(mission.goal || 0);
        const progress = Number(mission.progress || 0);
        title.append(el("div", "meta", goal ? progress + " / " + goal : String(progress)));
        const meter = el("div", "meter");
        const fill = document.createElement("span");
        const pct = goal ? Math.max(0, Math.min(100, (progress / goal) * 100)) : (mission.done ? 100 : 0);
        fill.style.width = pct + "%";
        meter.append(fill);
        title.append(meter);
        row.append(title);
        return row;
      }
      function passRewardCard(reward, level) {
        const current = reward.level === level;
        const card = el("article", "reward" + (reward.got ? " got" : "") + (current ? " now" : ""));
        const top = el("div", "reward-top");
        top.append(el("span", "tier", "Tier " + reward.level));
        if (reward.got) top.append(el("span", "flag", "Earned"));
        else if (current) top.append(el("span", "flag", "Current"));
        card.append(top);
        const preview = reward.anim && !String(reward.anim).includes(".mp4") ? reward.anim : reward.icon;
        const stage = el("div", "pedestal");
        if (preview) {
          const img = document.createElement("img");
          img.alt = "";
          img.src = preview;
          stage.append(img);
          card.append(stage);
          card.append(el("b", "reward-name", reward.name || "Reward"));
        } else {
          stage.classList.add("title-only");
          stage.append(el("b", null, reward.name || "Reward"));
          card.append(stage);
          card.classList.add("reward-title");
        }
        card.style.cursor = "pointer";
        card.onclick = () => openZoom({ icon: reward.icon, anim: reward.anim, name: "Tier " + reward.level + " · " + (reward.name || "Reward") + (reward.got ? " · claimed" : "") });
        return card;
      }
      function drawPass(data) {
        const root = document.getElementById("pass");
        root.className = "";
        root.replaceChildren();
        savedBar(root, "valvet-cache-pass", () => loadPass("force"));
        if (data.error && !data.level && !(data.missions || []).length) {
          root.append(el("div", "empty", data.error));
          return;
        }
        const head = el("div", "pass");
        const copy = el("div");
        copy.append(el("div", "eyebrow", data.free ? "Free pass" : "Battle pass"));
        copy.append(el("h1", null, data.name || "Battle pass"));
        const goal = Number(data.next || 0);
        const xp = Number(data.xp || 0);
        if (goal) copy.append(el("div", "sub", xp + " / " + goal + " XP"));
        if (data.ends) {
          const left = el("div", "pass-clock");
          left.id = "pass-left";
          left.dataset.ends = data.ends;
          paintActClock(left, data.ends);
          copy.append(left);
        }
        const meter = el("div", "pass-meter");
        const fill = document.createElement("span");
        fill.style.width = (goal ? Math.max(4, Math.min(100, (xp / goal) * 100)) : 8) + "%";
        meter.append(fill);
        copy.append(meter);
        head.append(copy);
        head.append(el("b", "level", String(data.level || 0)));
        root.append(head);
        if (data.error) root.append(el("p", "sub", data.error));
        const rewards = data.rewards || [];
        if (rewards.length) {
          root.append(el("h2", null, "All rewards · " + rewards.length));
          const grid = el("div", "rewards pass-scroll");
          let current = null;
          for (const reward of rewards) {
            const card = passRewardCard(reward, data.level);
            if (reward.level === data.level) current = card;
            grid.append(card);
          }
          root.append(grid);
          if (current) requestAnimationFrame(() => current.scrollIntoView({ block: "center", inline: "nearest" }));
        }
        for (const track of data.tracks || []) {
          const head2 = el("div", "pass");
          const copy2 = el("div");
          copy2.append(el("div", "eyebrow", track.kind || (track.free ? "Free pass" : "Event pass")));
          copy2.append(el("h1", null, track.name || "Pass"));
          const goal2 = Number(track.next || 0);
          const xp2 = Number(track.xp || 0);
          if (goal2) copy2.append(el("div", "sub", xp2 + " / " + goal2 + " XP"));
          const meter2 = el("div", "pass-meter");
          const fill2 = document.createElement("span");
          fill2.style.width = (goal2 ? Math.max(4, Math.min(100, (xp2 / goal2) * 100)) : 8) + "%";
          meter2.append(fill2);
          copy2.append(meter2);
          head2.append(copy2);
          head2.append(el("b", "level", String(track.level || 0)));
          root.append(head2);
          const rewards2 = track.rewards || [];
          if (!rewards2.length) continue;
          root.append(el("h2", null, (track.kind || "Pass") + " rewards · " + rewards2.length));
          const grid2 = el("div", "rewards");
          for (const reward of rewards2) {
            grid2.append(passRewardCard(reward, track.level));
          }
          root.append(grid2);
        }
      }
      function drawMissions(data) {
        const root = document.getElementById("missions");
        root.className = "";
        root.replaceChildren();
        if (data.error && !(data.missions || []).length) {
          root.append(el("div", "empty", data.error));
          return;
        }
        const kindOf = (mission) => String(mission.kind || "").toLowerCase();
        const daily = (data.missions || []).filter((mission) => kindOf(mission) === "daily");
        const weekly = (data.missions || []).filter((mission) => kindOf(mission) === "weekly");
        root.append(el("h2", null, "Daily"));
        if (!daily.length) root.append(el("div", "empty", "No daily missions."));
        for (const mission of daily) root.append(missionRow(mission));
        root.append(el("h2", null, "Weekly"));
        if (!weekly.length) root.append(el("div", "empty", "No weekly missions."));
        for (const mission of weekly) root.append(missionRow(mission));
      }
      function readJSON(key) {
        try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
      }
      function writeJSON(key, data) {
        try {
          const raw = JSON.stringify(data);
          if (raw && raw.length < 1500000) localStorage.setItem(key, raw);
        } catch {}
      }
      function stampCache(key) {
        try { localStorage.setItem(key + "-at", String(Date.now())); } catch {}
      }
      function cacheFresh(key, ms) {
        const at = Number(localStorage.getItem(key + "-at") || 0);
        return at > 0 && Date.now() - at < ms;
      }
      function savedAgo(key) {
        const at = Number(localStorage.getItem(key + "-at") || 0);
        if (!at) return "";
        const mins = Math.max(0, Math.round((Date.now() - at) / 60000));
        if (mins < 1) return "saved just now";
        if (mins < 60) return "saved " + mins + "m ago";
        const hours = Math.floor(mins / 60);
        if (hours < 48) return "saved " + hours + "h ago";
        return "saved " + Math.floor(hours / 24) + "d ago";
      }
      function savedBar(root, key, refresh) {
        if (!root) return;
        const bar = el("div", "saved-bar");
        bar.append(el("span", null, savedAgo(key) || "Not saved yet"));
        const btn = el("button", "tiny", "Refresh");
        btn.type = "button";
        btn.onclick = (event) => {
          event.preventDefault();
          event.stopPropagation();
          refresh();
        };
        bar.append(btn);
        root.prepend(bar);
      }
      function showCachedPass() {
        const root = document.getElementById("pass");
        if (!root) return;
        const saved = readJSON("valvet-cache-pass");
        if (saved && (saved.level || saved.name || (saved.missions || []).length || (saved.rewards || []).length)) drawPass(saved);
      }
      async function loadPass(live) {
        const root = document.getElementById("pass");
        const key = "valvet-cache-pass";
        const saved = readJSON(key);
        const ok = saved && (saved.level || saved.name || (saved.missions || []).length || (saved.rewards || []).length);
        const sig = ok ? [saved.level, saved.xp, saved.name, (saved.missions || []).map((mission) => (mission.title || "") + (mission.progress || 0)).join(",")].join("|") : "";
        const force = live === "force";
        if (ok && root.dataset.sig === sig && root.querySelector(".pass, .reward, .mission")) {
          /* already on screen */
        } else if (ok) {
          drawPass(saved);
          root.dataset.sig = sig;
        }
        const need = force || !ok || !cacheFresh(key, 30 * 60 * 1000);
        if (!need) return;
        if (!ok) {
          root.className = "";
          root.replaceChildren(el("div", "empty", "Loading battle pass…"));
        }
        try {
          const data = await (await fetch("/api/pass", { cache: "no-store" })).json();
          writeJSON(key, data);
          stampCache(key);
          const nextSig = [data.level, data.xp, data.name, (data.missions || []).map((mission) => (mission.title || "") + (mission.progress || 0)).join(",")].join("|");
          if (force || root.dataset.sig !== nextSig) {
            drawPass(data);
            root.dataset.sig = nextSig;
          }
        } catch {
          if (!ok) root.replaceChildren(el("div", "empty", "Couldn't load the battle pass."));
        }
      }
      document.getElementById("find-player").onsubmit = async (event) => {
        event.preventDefault();
        const note = document.getElementById("find-note");
        const q = document.getElementById("find-q").value.trim();
        note.textContent = "Searching…";
        try {
          const data = await (await fetch("/api/search?q=" + encodeURIComponent(q), { cache: "no-store" })).json();
          if (!data.puuid) {
            note.textContent = data.error || "No player found.";
            if (data.tracker) fetch("/api/open?url=" + encodeURIComponent(data.tracker), { method: "POST" }).catch(() => {});
            return;
          }
          note.textContent = "";
          tone(660, 0.08);
          openPlayer({ puuid: data.puuid, name: data.name, tag: data.tag });
        } catch {
          note.textContent = "Search failed.";
        }
      };
      function sharedGames(player) {
        const id = String((player && player.puuid) || "").toLowerCase();
        if (!id) return [];
        const rows = [];
        for (const match of history || []) {
          const hit = (match.players || []).find((person) => String(person.puuid || "").toLowerCase() === id);
          if (!hit) continue;
          const mine = (match.players || []).find((person) => person.you);
          const same = mine && mine.team && hit.team && mine.team === hit.team;
          let won = null;
          if (match.won === true) won = !!same;
          else if (match.won === false) won = !same;
          const people = (match.players || []).map((person) => ({ ...person, you: String(person.puuid || "").toLowerCase() === id }));
          rows.push({
            map: match.map,
            mode: match.mode,
            agent: hit.agent,
            kills: hit.kills,
            deaths: hit.deaths,
            assists: hit.assists,
            hs: hit.hs,
            score1: match.score1,
            score2: match.score2,
            won,
            players: people,
            rounds: hit.you ? match.rounds : null,
          });
        }
        return rows.slice(0, 8);
      }
      function duoChemistry(matches) {
        const book = new Map();
        for (const match of matches || []) {
          const you = (match.players || []).find((player) => player.you);
          if (!you) continue;
          const youId = String(you.puuid || "").toLowerCase();
          const mates = (match.players || []).filter((player) => !player.you && player.team && you.team && player.team === you.team && player.puuid);
          if (!mates.length) continue;
          for (const mate of mates) {
            const id = String(mate.puuid).toLowerCase();
            const row = book.get(id) || { name: shownName(mate), wins: 0, losses: 0, pistol: 0, pistolN: 0, trades: 0, first: 0 };
            if (mate.name && mate.name !== "Player" && mate.name !== "Hidden") row.name = shownName(mate);
            const won = resultOf(match);
            if (won === true) row.wins += 1;
            else if (won === false) row.losses += 1;
            book.set(id, row);
          }
          for (const round of match.rounds || []) {
            const n = Number(round.n);
            if (n !== 1 && n !== 13) continue;
            for (const mate of mates) {
              const row = book.get(String(mate.puuid).toLowerCase());
              if (!row) continue;
              row.pistolN += 1;
              if (round.you) row.pistol += 1;
            }
          }
          const seen = new Set();
          for (const edge of (match.edges || []).slice().sort((a, b) => a.round - b.round || a.t - b.t)) {
            if (edge.trade) {
              const row = book.get(String(edge.kid || "").toLowerCase());
              if (row) row.trades += 1;
            }
            if (seen.has(edge.round)) continue;
            seen.add(edge.round);
            const vid = String(edge.vid || "").toLowerCase();
            const youDied = (youId && vid === youId) || /^you\b/i.test(String(edge.victim || ""));
            if (!youDied) continue;
            for (const mate of mates) {
              const row = book.get(String(mate.puuid).toLowerCase());
              if (row) row.first += 1;
            }
          }
        }
        return [...book.values()].filter((row) => row.wins + row.losses >= 2).sort((a, b) => (b.wins + b.losses) - (a.wins + a.losses)).slice(0, 6);
      }
      // ---------- Profile: tendencies ----------
      // First kill, first death and saves come from the kill-by-kill timeline,
      // which history rows keep parked in their round packs. The packs load
      // once per match through /api/replay and stay on the row afterwards.
      const tendencyJobs = new Map();
      function profileHabitSig() {
        const rows = history || [];
        return [rows.length, (rows[0] && rows[0].id) || "", rows.filter((match) => match && (match.edges || []).length).length].join(":");
      }
      function tendencyRows(limit) {
        return (history || [])
          .filter((match) => match && (match.rounds || []).length >= 3)
          .slice(0, limit || 20);
      }
      function loadTendencyEdges(rows) {
        const jobs = [];
        for (const match of rows) {
          if (!match.id || (match.edges || []).length || tendencyJobs.has(match.id)) continue;
          const job = (async () => {
            try {
              const data = await (await fetch("/api/replay?id=" + encodeURIComponent(match.id), { cache: "no-store" })).json();
              if (!data || !data.ok) return;
              if ((data.edges || []).length) match.edges = data.edges;
              if ((data.rounds || []).length && !(match.rounds || []).length) match.rounds = data.rounds;
            } catch (error) {}
          })();
          tendencyJobs.set(match.id, job);
          jobs.push(job);
        }
        return jobs;
      }
      async function paintProfileHabits(slot) {
        if (!slot) return;
        const gen = (slot.dataset.gen = String(Number(slot.dataset.gen || 0) + 1));
        insightSig = profileHabitSig();
        const intro = "How your rounds open and close, read from the kill-by-kill timeline of your recent saved games.";
        const rows = tendencyRows(20);
        const fresh = rows.filter((match) => !(match.edges || []).length && !tendencyJobs.has(match.id));
        if (fresh.length) {
          slot.replaceChildren(el("h2", null, "Tendencies"), el("p", "sub", intro), el("p", "sub habit-note", "Reading round details…"));
          const jobs = loadTendencyEdges(fresh);
          await Promise.all(jobs);
          if (slot.dataset.gen !== gen || !slot.isConnected) return;
          insightSig = profileHabitSig();
        }
        slot.replaceChildren();
        slot.append(el("h2", null, "Tendencies"));
        slot.append(el("p", "sub", intro));
        if (!rows.length) {
          slot.append(el("div", "empty", "Tendencies need saved games with round details. They show up after your next finished match."));
          return;
        }
        const data = tendencyCards(rows);
        if (!data.cards.length) {
          slot.append(el("div", "empty", "No round timelines came back for these games yet."));
          return;
        }
        const grid = el("div", "insight habit-grid");
        for (const card of data.cards) grid.append(insightCard(card.value, card.label, card.note));
        slot.append(grid);
        slot.append(el("p", "sub habit-note", "From " + data.rounds + " rounds across " + data.games + " saved " + (data.games === 1 ? "game" : "games") + "."));
      }
      function tendencyCards(matches) {
        let rounds = 0;
        let firstK = 0;
        let firstD = 0;
        let lost = 0;
        let saved = 0;
        let games = 0;
        for (const match of matches || []) {
          const edgesAll = match && match.edges;
          if (!edgesAll || !edgesAll.length || !(match.rounds || []).length) continue;
          const you = (match.players || []).find((player) => player && player.you) || null;
          const youId = String((you && you.puuid) || "").toLowerCase();
          const youName = String((you && you.name) || "").trim().toLowerCase();
          const mine = (id, label) => (youId && String(id || "").toLowerCase() === youId)
            || /^you\b/i.test(String(label || ""))
            || (!!youName && String(label || "").trim().toLowerCase() === youName);
          games += 1;
          for (const round of match.rounds) {
            if (!round) continue;
            const edges = edgesAll
              .filter((edge) => edge && Number(edge.round) === Number(round.n))
              .sort((a, b) => (Number(a.t) || 0) - (Number(b.t) || 0));
            if (!edges.length) continue;
            rounds += 1;
            const first = edges.find((edge) => edge.first) || edges[0];
            if (mine(first.kid, first.killer)) firstK += 1;
            if (mine(first.vid, first.victim)) firstD += 1;
            if (round.you === false) {
              lost += 1;
              if (!edges.some((edge) => mine(edge.vid, edge.victim))) saved += 1;
            }
          }
        }
        if (!rounds) return { cards: [], rounds: 0, games };
        const cards = [
          { value: firstK + " / " + rounds, label: "Swing first", note: "Rounds you took the first kill" },
          { value: firstD + " / " + rounds, label: "Die first", note: "Rounds you were the first death" },
        ];
        if (firstK + firstD > 0) cards.push({ value: Math.round((firstK / (firstK + firstD)) * 100) + "%", label: "Opening duels won", note: firstK + (firstK === 1 ? " first kill · " : " first kills · ") + firstD + (firstD === 1 ? " first death" : " first deaths") });
        if (lost) cards.push({ value: saved + " / " + lost, label: "Saves", note: "Lost rounds you were still alive" });
        return { cards, rounds, games };
      }
      function scoutCard(player) {
        const id = String((player && player.puuid) || "").toLowerCase();
        if (!id) return null;
        const rows = [];
        let yours = 0;
        let theirs = 0;
        for (const match of history || []) {
          const hit = (match.players || []).find((person) => String(person.puuid || "").toLowerCase() === id);
          if (!hit) continue;
          const you = (match.players || []).find((person) => person.you);
          const same = !!(you && you.team && hit.team && you.team === hit.team);
          if (rows.length < 5) rows.push({ map: mapName(match.map) || match.map || "Map", agent: hit.agent || "", won: match.won, same });
          if (!same && (match.won === true || match.won === false)) {
            if (match.won === true) yours += 1;
            else theirs += 1;
          }
        }
        if (!rows.length) return null;
        const card = el("div", "scout");
        card.append(el("div", "eyebrow", "Scout"));
        card.append(el("b", null, (yours + theirs) ? "You " + yours + "–" + theirs : "Shared games"));
        const line = el("div", "scout-line");
        for (const row of rows) {
          const mark = row.won === true ? (row.same ? "W" : "L") : row.won === false ? (row.same ? "L" : "W") : "–";
          line.append(el("span", null, mark + "  " + row.map + (row.agent ? " · " + row.agent : "")));
        }
        card.append(line);
        return card;
      }
      async function copyActPoster(button) {
        const canvas = document.createElement("canvas");
        const W = 1080;
        const H = 1520;
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        let games = 0;
        let wins = 0;
        let kills = 0;
        let deaths = 0;
        let hsN = 0;
        let hsSum = 0;
        const agents = {};
        const maps = {};
        for (const match of history || []) {
          const won = resultOf(match);
          if (won === true || won === false) {
            games += 1;
            if (won) wins += 1;
          }
          const you = (match.players || []).find((player) => player.you);
          if (you) {
            kills += Number(you.kills) || 0;
            deaths += Number(you.deaths) || 0;
            const hs = parseInt(String(you.hs || "").replace("%", ""), 10);
            if (!Number.isNaN(hs)) { hsN += 1; hsSum += hs; }
            if (you.agent && you.agent !== "Picking") agents[you.agent] = (agents[you.agent] || 0) + 1;
          }
          const map = mapName(match.map) || match.map;
          if (map) maps[map] = (maps[map] || 0) + 1;
        }
        const best = (book) => Object.entries(book).sort((a, b) => b[1] - a[1])[0];
        const agent = best(agents);
        const map = best(maps);
        // Most played agent portrait for the poster background.
        const findAgent = (list) => (agent ? list.find((row) => row && row.icon && String(row.name || "").toLowerCase() === String(agent[0]).toLowerCase()) : null);
        let agentList = Array.isArray(agentCache) && agentCache.length ? agentCache : (readJSON("valvet-cache-agents") || []);
        let agentMeta = findAgent(agentList);
        if (agent && !agentMeta) {
          // The Agents page may never have been opened this session; ask for the icons now.
          try {
            const res = await fetch("/api/agents", { cache: "no-store" });
            if (res.ok) {
              const data = await res.json();
              if (Array.isArray(data.agents) && data.agents.length) {
                agentList = data.agents;
                agentCache = agentList;
                writeJSON("valvet-cache-agents", agentList);
                stampCache("valvet-cache-agents");
                agentMeta = findAgent(agentList);
              }
            }
          } catch {}
        }
        const portraitSrc = (agentMeta && agentMeta.icon) || "";
        let portrait = null;
        if (portraitSrc) {
          portrait = await new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            const finish = (value) => { clearTimeout(timer); resolve(value); };
            const timer = setTimeout(() => finish(null), 2500);
            img.onload = () => finish(img.naturalWidth && img.naturalHeight ? img : null);
            img.onerror = () => finish(null);
            img.src = portraitSrc;
          });
        }
        const losses = Math.max(0, games - wins);
        const rate = games ? Math.round((wins / games) * 100) : 0;
        const kd = deaths ? (kills / deaths).toFixed(2) : (kills ? kills.toFixed(2) : "—");
        const hs = hsN ? Math.round(hsSum / hsN) + "%" : "—";
        const last = (rrPoints || [])[(rrPoints || []).length - 1];
        const firstPoint = (rrPoints || [])[0];
        const rank = last && last.rank ? last.rank : "This act";
        const startRank = firstPoint && firstPoint.rank ? firstPoint.rank : "";
        const rr = last && last.rr != null && last.rr !== "" ? String(last.rr) + " RR" : "";
        const duo = (typeof duoRows === "function" ? duoRows() : [])[0];
        const who = String((latestState && latestState.you) || "").trim();
        const box = (x, y, w, h, r) => {
          ctx.beginPath();
          ctx.moveTo(x + r, y);
          ctx.arcTo(x + w, y, x + w, y + h, r);
          ctx.arcTo(x + w, y + h, x, y + h, r);
          ctx.arcTo(x, y + h, x, y, r);
          ctx.arcTo(x, y, x + w, y, r);
          ctx.closePath();
        };
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#1a0c14");
        bg.addColorStop(0.45, "#10080d");
        bg.addColorStop(1, "#09060a");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        const glow = ctx.createRadialGradient(860, 180, 40, 860, 220, 520);
        glow.addColorStop(0, "rgba(255,95,162,.34)");
        glow.addColorStop(1, "rgba(255,95,162,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);
        if (portrait) {
          // Big portrait on the right, bled to the edge and faded into the card.
          const layer = document.createElement("canvas");
          layer.width = W;
          layer.height = H;
          const lx = layer.getContext("2d");
          if (lx) {
            const ph = 980;
            const pw = Math.max(520, ph * (portrait.naturalWidth / portrait.naturalHeight));
            const px = W - pw + Math.min(110, pw * 0.14);
            const py = 54;
            lx.drawImage(portrait, px, py, pw, ph);
            lx.globalCompositeOperation = "destination-in";
            const side = lx.createLinearGradient(Math.min(px, W - 700), 0, W - 260, 0);
            side.addColorStop(0, "rgba(0,0,0,0)");
            side.addColorStop(0.6, "rgba(0,0,0,.82)");
            side.addColorStop(1, "rgba(0,0,0,1)");
            lx.fillStyle = side;
            lx.fillRect(0, 0, W, H);
            const band = lx.createLinearGradient(0, py - 20, 0, py + ph);
            band.addColorStop(0, "rgba(0,0,0,0)");
            band.addColorStop(0.16, "rgba(0,0,0,1)");
            band.addColorStop(0.6, "rgba(0,0,0,1)");
            band.addColorStop(1, "rgba(0,0,0,0)");
            lx.fillStyle = band;
            lx.fillRect(0, 0, W, H);
            ctx.save();
            ctx.globalAlpha = 0.7;
            ctx.drawImage(layer, 0, 0);
            ctx.restore();
          }
        }
        ctx.strokeStyle = "rgba(255,95,162,.35)";
        ctx.lineWidth = 2;
        box(36, 36, W - 72, H - 72, 36);
        ctx.stroke();
        ctx.shadowColor = "rgba(6,2,5,.9)";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "#fff7fa";
        ctx.font = "760 28px Segoe UI, sans-serif";
        ctx.fillText("VAL", 78, 118);
        const valW = ctx.measureText("VAL").width;
        ctx.fillStyle = "#ff5fa2";
        ctx.fillText("VET", 78 + valW + 2, 118);
        ctx.fillStyle = "#b89aaa";
        ctx.font = "650 22px Segoe UI, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText("THIS ACT", W - 78, 114);
        ctx.textAlign = "left";
        if (who) {
          ctx.fillStyle = "#b89aaa";
          ctx.font = "650 26px Segoe UI, sans-serif";
          ctx.fillText(who, 78, 188);
        }
        ctx.fillStyle = "#fff7fa";
        ctx.font = "760 92px Segoe UI, sans-serif";
        ctx.fillText(rank, 78, who ? 300 : 270);
        if (rr) {
          ctx.fillStyle = "#ff5fa2";
          ctx.font = "740 32px Segoe UI, sans-serif";
          ctx.fillText(rr, 82, who ? 352 : 322);
        }
        if (startRank) {
          ctx.fillStyle = "#b89aaa";
          ctx.font = "650 22px Segoe UI, sans-serif";
          ctx.textAlign = "right";
          ctx.fillText("Started " + startRank, W - 82, who ? 348 : 318);
          ctx.textAlign = "left";
        }
        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
        const cardY = who ? 400 : 370;
        box(78, cardY, W - 156, 250, 28);
        ctx.fillStyle = "rgba(13,7,11,.78)";
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.04)";
        ctx.fill();
        ctx.fillStyle = "#fff7fa";
        ctx.font = "760 108px Segoe UI, sans-serif";
        ctx.fillText(rate + "%", 112, cardY + 128);
        ctx.fillStyle = "#b89aaa";
        ctx.font = "650 24px Segoe UI, sans-serif";
        ctx.fillText("WIN RATE", 118, cardY + 168);
        ctx.textAlign = "right";
        ctx.fillStyle = "#9dffc3";
        ctx.font = "760 42px Segoe UI, sans-serif";
        ctx.fillText(String(wins), W - 118, cardY + 96);
        ctx.fillStyle = "#b89aaa";
        ctx.font = "650 20px Segoe UI, sans-serif";
        ctx.fillText("WINS", W - 118, cardY + 128);
        ctx.fillStyle = "#ffb3c0";
        ctx.font = "760 42px Segoe UI, sans-serif";
        ctx.fillText(String(losses), W - 118, cardY + 184);
        ctx.fillStyle = "#b89aaa";
        ctx.font = "650 20px Segoe UI, sans-serif";
        ctx.fillText("LOSSES", W - 118, cardY + 214);
        ctx.textAlign = "left";
        const barX = 118;
        const barY = cardY + 204;
        const barW = 430;
        ctx.fillStyle = "rgba(255,255,255,.08)";
        box(barX, barY, barW, 14, 7);
        ctx.fill();
        ctx.fillStyle = "#ff5fa2";
        box(barX, barY, Math.max(14, barW * (rate / 100)), 14, 7);
        ctx.fill();
        const tiles = [
          { value: kd, label: "K / D" },
          { value: hs, label: "HEADSHOT" },
          { value: String(games), label: "GAMES" },
        ];
        tiles.forEach((tile, index) => {
          const x = 78 + index * 312;
          const y = cardY + 286;
          box(x, y, 292, 168, 24);
          ctx.fillStyle = "rgba(255,255,255,.04)";
          ctx.fill();
          ctx.fillStyle = "#fff7fa";
          ctx.font = "760 54px Segoe UI, sans-serif";
          ctx.fillText(tile.value, x + 28, y + 86);
          ctx.fillStyle = "#b89aaa";
          ctx.font = "650 18px Segoe UI, sans-serif";
          ctx.fillText(tile.label, x + 28, y + 128);
        });
        const feature = (x, y, kicker, title, note) => {
          box(x, y, 452, 210, 24);
          ctx.fillStyle = "rgba(255,95,162,.08)";
          ctx.fill();
          ctx.fillStyle = "#ff5fa2";
          ctx.font = "700 18px Segoe UI, sans-serif";
          ctx.fillText(kicker, x + 28, y + 48);
          ctx.fillStyle = "#fff7fa";
          ctx.font = "760 40px Segoe UI, sans-serif";
          ctx.fillText(String(title || "—").slice(0, 16), x + 28, y + 112);
          ctx.fillStyle = "#b89aaa";
          ctx.font = "600 22px Segoe UI, sans-serif";
          ctx.fillText(note, x + 28, y + 158);
        };
        const featY = cardY + 486;
        feature(78, featY, "AGENT", agent ? agent[0] : "—", agent ? agent[1] + " games" : "No games yet");
        feature(550, featY, "MAP", map ? map[0] : "—", map ? map[1] + " games" : "No games yet");
        const points = (rrPoints || []).slice(-28);
        const sparkY = featY + 246;
        box(78, sparkY, W - 156, 230, 24);
        ctx.fillStyle = "rgba(255,255,255,.035)";
        ctx.fill();
        ctx.fillStyle = "#ff5fa2";
        ctx.font = "700 18px Segoe UI, sans-serif";
        ctx.fillText("RATING", 110, sparkY + 46);
        if (duo && duo.name) {
          ctx.textAlign = "right";
          ctx.fillStyle = "#fff7fa";
          ctx.font = "700 22px Segoe UI, sans-serif";
          ctx.fillText(("Duo " + duo.name + (duo.games ? " · " + duo.games : "")).slice(0, 32), W - 110, sparkY + 46);
          ctx.textAlign = "left";
        }
        if (points.length > 1) {
          const vals = points.map((point) => (Number(point.tier) || 0) * 100 + (Number(point.rr) || 0));
          const min = Math.min(...vals);
          const max = Math.max(...vals);
          const span = Math.max(1, max - min);
          ctx.beginPath();
          vals.forEach((value, index) => {
            const x = 120 + (index / (vals.length - 1)) * (W - 280);
            const y = sparkY + 180 - ((value - min) / span) * 100;
            if (index) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
          });
          ctx.strokeStyle = "#ff5fa2";
          ctx.lineWidth = 4;
          ctx.lineJoin = "round";
          ctx.stroke();
        } else {
          ctx.fillStyle = "#b89aaa";
          ctx.font = "600 22px Segoe UI, sans-serif";
          ctx.fillText("Rating shows after a few ranked games.", 110, sparkY + 120);
        }
        ctx.fillStyle = "#6e5562";
        ctx.font = "600 18px Segoe UI, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("VALVET", 86, H - 78);
        if (button) button.textContent = "Saving…";
        canvas.toBlob(async (blob) => {
          if (!blob) {
            if (button) button.textContent = "Act poster";
            return;
          }
          const data = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(blob);
          });
          const stamp = new Date();
          const name = "valvet-act-" + stamp.getFullYear() + "-" + String(stamp.getMonth() + 1).padStart(2, "0") + "-" + String(stamp.getDate()).padStart(2, "0") + ".png";
          try {
            const res = await fetch("/api/picture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, data }) });
            const body = await res.json();
            if (button) button.textContent = body && body.ok ? "Saved to Pictures" : "Act poster";
          } catch {
            if (button) button.textContent = "Act poster";
          }
          setTimeout(() => { if (button) button.textContent = "Act poster"; }, 2200);
        }, "image/png");
      }
      function attachDeathBeat(match) {
        const host = document.getElementById("post-death");
        if (!host || !match || !match.id) return;
        if (host.dataset.id === String(match.id)) return;
        host.dataset.id = String(match.id);
        host.replaceChildren();
        const you = (match.players || []).find((player) => player.you);
        const youId = String((you && you.puuid) || "").toLowerCase();
        const deaths = (match.edges || []).filter((edge) => {
          const vid = String(edge.vid || "").toLowerCase();
          return (youId && vid === youId) || /^you\b/i.test(String(edge.victim || ""));
        });
        if (!deaths.length && !(match.deaths || []).length) {
          host.hidden = true;
          return;
        }
        host.hidden = false;
        const box = el("div", "death-beat");
        const canvas = document.createElement("canvas");
        canvas.width = 520;
        canvas.height = 168;
        box.append(canvas, el("div", "sub", "Your last death"));
        host.append(box);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const art = MAP_ART[mapName(match.map) || match.map || ""] || "";
        const img = new Image();
        if (art) img.src = art;
        const started = performance.now();
        const draw = (now) => {
          if (host.dataset.id !== String(match.id)) return;
          const t = Math.min(1, (now - started) / 8000);
          ctx.clearRect(0, 0, 520, 168);
          ctx.fillStyle = "#10080d";
          ctx.fillRect(0, 0, 520, 168);
          if (img.complete && img.naturalWidth) {
            ctx.globalAlpha = 0.28;
            ctx.drawImage(img, 0, 0, 520, 168);
            ctx.globalAlpha = 1;
          }
          const x = 36 + t * 430;
          const y = 84 + Math.sin(t * Math.PI) * -26;
          ctx.strokeStyle = "rgba(255,95,162,.9)";
          ctx.lineWidth = 3;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(36, 96);
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.fillStyle = "#fff7fa";
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, Math.PI * 2);
          ctx.fill();
          if (t < 1 && document.body.dataset.motion !== "calm") requestAnimationFrame(draw);
        };
        if (document.body.dataset.motion === "calm") draw(started + 8000);
        else requestAnimationFrame(draw);
      }
      function profileRow(match) {
        markAwards(match);
        const you = (match.players || []).find((player) => player.you);
        const wrap = el("div", "pgame");
        const row = el("button", "pmatch" + (match.won === true ? " win" : match.won === false ? " loss" : ""));
        row.type = "button";
        const left = el("div");
        const title = el("div");
        title.append(el("b", null, mapName(match.map) || "Match"));
        if (you && you.mvp) title.append(document.createTextNode(" "), el("span", "badge mvp", "MVP"));
        else if (you && you.svp) title.append(document.createTextNode(" "), el("span", "badge svp", "SVP"));
        left.append(title);
        const kda = match.kills != null && match.kills !== "" ? match.kills + "/" + (match.deaths || "0") + (match.assists != null && match.assists !== "" ? "/" + match.assists : "") : "";
        left.append(el("div", "sub", [match.mode, match.agent, kda, match.hs ? match.hs + " HS" : ""].filter(Boolean).join(" · ")));
        const right = el("div", "pscore");
        if (match.won === true || match.won === false) right.append(catFace(match.won === true));
        right.append(el("b", null, score(match.score1) + "–" + score(match.score2)));
        if (match.won === true) right.append(el("span", null, "Win"));
        else if (match.won === false) right.append(el("span", null, "Loss"));
        row.append(left, right);
        row.onclick = () => openMatchSheet(match);
        wrap.append(row);
        return wrap;
      }
      function dropRoundMark() {
        if (!latestState || latestState.phase !== "In game") return;
        const round = (Number(latestState.score1) || 0) + (Number(latestState.score2) || 0) + 1;
        const rows = readJSON("valvet-marks");
        const marks = Array.isArray(rows) ? rows : [];
        marks.unshift({ at: Date.now(), round, map: latestState.map || "" });
        localStorage.setItem("valvet-marks", JSON.stringify(marks.slice(0, 24)));
        const btn = document.getElementById("mark-round");
        if (btn) {
          btn.textContent = "Marked " + round;
          setTimeout(() => { if (btn.textContent.indexOf("Marked") === 0) btn.textContent = "Mark round"; }, 1200);
        }
      }
      function paintSameLobby(data) {
        const node = document.getElementById("same-lobby");
        if (!node) return;
        const live = data && (data.phase === "Agent select" || data.phase === "In game" || data.phase === "Loading lobby");
        const ids = new Set(((data && data.players) || []).filter((player) => player && player.puuid && !player.you).map((player) => String(player.puuid).toLowerCase()));
        if (!live || ids.size < 3) { node.hidden = true; return; }
        let best = null;
        for (const match of history || []) {
          const names = [];
          const seen = new Set();
          for (const player of match.players || []) {
            const id = String(player.puuid || "").toLowerCase();
            if (!id || player.you || !ids.has(id) || seen.has(id)) continue;
            seen.add(id);
            if (player.name) names.push(player.name);
          }
          if (seen.size >= 3 && (!best || seen.size > best.n)) best = { n: seen.size, names, map: match.map };
        }
        if (!best) { node.hidden = true; return; }
        const text = best.n + " from " + (mapName(best.map) || "an older game") + " · " + best.names.slice(0, 4).join(", ");
        if (node.textContent !== text) node.textContent = text;
        node.hidden = false;
      }
      function markedRoundSet(match) {
        const rows = readJSON("valvet-marks");
        const marks = Array.isArray(rows) ? rows : [];
        const when = Date.parse((match && match.when) || 0);
        const out = new Set();
        for (const mark of marks) {
          if (!mark || !mark.round) continue;
          if (mark.map && match && match.map && mapName(mark.map) !== mapName(match.map)) continue;
          if (when && mark.at && (when < mark.at - 120000 || when > mark.at + 3 * 3600000)) continue;
          out.add(Number(mark.round));
        }
        return out;
      }
      if (!document.body.dataset.markKey) {
        document.body.dataset.markKey = "1";
        document.addEventListener("keydown", (event) => {
          if (event.key !== "b" && event.key !== "B") return;
          if (event.metaKey || event.ctrlKey || event.altKey) return;
          const tag = event.target && event.target.tagName;
          if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
          dropRoundMark();
        });
        const markBtn = document.getElementById("mark-round");
        if (markBtn) markBtn.onclick = () => dropRoundMark();
      }
      function roundScrub(match) {
        const rounds = (match && match.rounds) || [];
        if (!rounds.length) return null;
        const wrap = el("div", "scrub");
        const view = el("div", "scrub-view");
        const row = el("div", "scrub-row");
        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = "1";
        slider.max = String(rounds.length);
        slider.value = String(rounds.length);
        slider.setAttribute("aria-label", "Round scrubber: " + rounds.length + " rounds. Use arrow keys, Home, and End.");
        view.setAttribute("aria-live", "polite");
        const prev = el("button", "tiny", "Prev");
        const next = el("button", "tiny", "Next");
        prev.type = "button";
        next.type = "button";
        prev.setAttribute("aria-label", "Previous round");
        next.setAttribute("aria-label", "Next round");
        const paint = () => {
          const at = Math.max(1, Math.min(rounds.length, Number(slider.value) || rounds.length));
          slider.value = String(at);
          slider.setAttribute("aria-valuetext", "Round " + at + " of " + rounds.length);
          const round = rounds[at - 1];
          let yours = 0;
          let theirs = 0;
          for (let i = 0; i < at; i++) {
            if (rounds[i].you) yours += 1;
            else theirs += 1;
          }
          if (round.scoreY || round.scoreN) {
            yours = round.scoreY || 0;
            theirs = round.scoreN || 0;
          }
          const youBuy = ((match.buys || []).find((row) => Number(row.round) === Number(round.n) && String(row.id || "").toLowerCase() === String(((match.players || []).find((player) => player.you) || {}).puuid || "").toLowerCase())) || null;
          const buyBit = youBuy && youBuy.buy ? youBuy.buy + (youBuy.gun ? " " + youBuy.gun : "") : "";
          view.replaceChildren(el("b", null, "Round " + (round.n || at)), el("div", "scrub-score", yours + "–" + theirs), el("div", "sub", [round.you ? "Won" : "Lost", round.how, round.side, buyBit, round.vs ? "1v" + round.vs : ""].filter(Boolean).join(" · ")));
          ticks.replaceChildren();
          if (round.plant || round.hold) ticks.append(el("span", "scrub-tick", round.plant ? "Plant" : "Hold"));
          const youId = String((((match.players || []).find((player) => player.you)) || {}).puuid || "").toLowerCase();
          for (const edge of match.edges || []) {
            if (Number(edge.round) !== Number(round.n || at)) continue;
            const kid = String(edge.kid || "").toLowerCase();
            const vid = String(edge.vid || "").toLowerCase();
            const kill = (youId && kid === youId) || /^you\b/i.test(String(edge.killer || ""));
            const death = (youId && vid === youId) || /^you\b/i.test(String(edge.victim || ""));
            if (!kill && !death) continue;
            const tick = el("button", "tiny scrub-tick", kill ? "Kill" : "Death");
            tick.type = "button";
            tick.onclick = (event) => {
              event.preventDefault();
              event.stopPropagation();
              ticks.querySelectorAll(".scrub-tick").forEach((node) => node.classList.remove("on"));
              tick.classList.add("on");
            };
            ticks.append(tick);
          }
        };
        const ticks = el("div", "scrub-ticks");
        prev.onclick = (event) => { event.preventDefault(); event.stopPropagation(); slider.value = String(Number(slider.value) - 1); paint(); };
        next.onclick = (event) => { event.preventDefault(); event.stopPropagation(); slider.value = String(Number(slider.value) + 1); paint(); };
        slider.oninput = paint;
        slider.onkeydown = (event) => {
          if (event.key === "Home") { event.preventDefault(); slider.value = "1"; paint(); }
          else if (event.key === "End") { event.preventDefault(); slider.value = String(rounds.length); paint(); }
        };
        row.append(prev, slider, next);
        wrap.append(view, row, ticks);
        paint();
        return wrap;
      }
      function roundStrip(rounds, match) {
        if (!rounds || !rounds.length) return null;
        const marks = match ? markedRoundSet(match) : new Set();
        const wrap = el("div", "round-wrap");
        const line = el("div", "round-line");
        let sawPlant = false;
        let sawClutch = false;
        for (const round of rounds) {
          const how = String(round.how || "");
          const bomb = how === "Detonate" || how === "Defuse";
          const clutch = (Number(round.vs) || 0) > 0;
          if (bomb) sawPlant = true;
          if (clutch && round.you) sawClutch = true;
          const cls = [
            round.you ? "win" : "loss",
            marks.has(Number(round.n)) ? "marked" : "",
            bomb ? "plant" : "",
            clutch && round.you ? "clutch" : "",
            Number(round.fail) ? "fail" : "",
          ].filter(Boolean).join(" ");
          const pip = el("i", cls, String(round.n));
          bindHoverTip(pip, (tip) => {
            tip.append(el("div", "tip-kicker", "Round " + round.n));
            tip.append(el("b", null, round.you ? "Won" : "Lost"));
            const extra = [round.how, round.side].filter(Boolean).join(" · ");
            if (extra) tip.append(el("div", "tip-line", extra));
            if (round.scoreY != null || round.scoreN != null) {
              tip.append(el("div", "tip-line", "Score " + (round.scoreY || 0) + "–" + (round.scoreN || 0)));
            }
            if (clutch && round.you) tip.append(el("div", "tip-line", "1v" + round.vs + " clutch"));
          });
          line.append(pip);
        }
        wrap.append(line);
        if (match) {
          const legend = el("div", "round-legend");
          const item = (cls, label) => {
            const bit = el("span");
            bit.append(el("i", cls), document.createTextNode(label));
            legend.append(bit);
          };
          item("win", "Won");
          item("loss", "Lost");
          if (sawClutch) item("win clutch", "Clutch");
          if (sawPlant) item("win plant", "Bomb");
          wrap.append(legend);
        }
        return wrap;
      }
      function openMatchSheet(match) {
        const box = document.getElementById("matchbox");
        document.getElementById("sheet-kicker").textContent = [match.mode, match.agent, match.won === true ? "Win" : match.won === false ? "Loss" : ""].filter(Boolean).join(" · ");
        document.getElementById("sheet-title").textContent = (match.map || "Match") + "   " + score(match.score1) + "–" + score(match.score2);
        const body = document.getElementById("sheet-body");
        body.replaceChildren();
        markAwards(match);
        const players = match.players || [];
        if (!players.length) {
          body.append(el("div", "empty", "That game came back without the full scoreboard."));
          box.hidden = false;
          return;
        }
        const sides = el("div", "sides");
        const you = players.find((player) => player.you);
        const colors = partyColors(players);
        for (const [team, list] of groups(players)) {
          const mine = list.some((player) => player.you) || (you && you.team === team);
          const block = sideList(list, team, mine ? "ally" : "enemy", colors, null, null, { hideUnknownRank: true });
          if (block) sides.append(block);
        }
        const strip = roundStrip(match.rounds, match);
        const scrub = roundScrub(match);
        if (scrub) body.append(scrub);
        if (strip) body.append(strip);
        const tools = el("div", "set-actions");
        const play = el("button", "tiny solid", "Play the round");
        play.type = "button";
        play.onclick = () => openDirector(match);
        tools.append(play);
        if (typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.reviewButton) {
          const review = VALVET_EXTRA.reviewButton(match);
          if (review) tools.append(review);
        }
        body.append(tools);
        body.append(sides, statTable(players, undefined, { hideUnknownRank: true }));
        wireHover(body);
        box.hidden = false;
      }
      document.getElementById("sheet-close").onclick = () => {
        const box = document.getElementById("matchbox");
        box.hidden = true;
        box.classList.remove("notes");
      };
      document.getElementById("matchbox").onclick = (event) => { if (event.target.id === "matchbox") event.currentTarget.hidden = true; };
      let comparePair = [];
      function playerSummary(seed, data) {
        const id = String((seed && seed.puuid) || (data && data.puuid) || "").toLowerCase();
        let games = 0;
        let wins = 0;
        let kills = 0;
        let deaths = 0;
        let assists = 0;
        let hs = 0;
        let hsN = 0;
        for (const match of history || []) {
          const hit = (match.players || []).find((person) => String(person.puuid || "").toLowerCase() === id);
          if (!hit) continue;
          games += 1;
          const you = (match.players || []).find((person) => person.you);
          const same = !!(you && you.team && hit.team && you.team === hit.team);
          const won = resultOf(match);
          const theirs = hit.you || same ? won : won == null ? null : !won;
          if (theirs === true) wins += 1;
          kills += Number(hit.kills) || 0;
          deaths += Number(hit.deaths) || 0;
          assists += Number(hit.assists) || 0;
          const rate = Number(String(hit.hs || "").replace(/[^\d.]/g, ""));
          if (rate) { hs += rate; hsN += 1; }
        }
        return {
          id,
          name: (data && data.name) || (seed && seed.name) || "Player",
          tag: (data && data.tag) || (seed && seed.tag) || "",
          rank: (data && data.rank) || (seed && seed.rank) || "",
          games,
          wins,
          kills,
          deaths,
          assists,
          hs: hsN ? Math.round(hs / hsN) : 0,
        };
      }
      function rememberCompare(seed, data) {
        const row = playerSummary(seed, data);
        if (!row.id) return;
        comparePair = comparePair.filter((item) => item.id !== row.id);
        comparePair.push(row);
        if (comparePair.length > 2) comparePair = comparePair.slice(-2);
      }
      function compareBoard() {
        if (comparePair.length < 2) return null;
        const [a, b] = comparePair;
        const rate = (row) => (row.games ? (row.wins / row.games) * 100 : 0);
        const kd = (row) => (row.deaths ? row.kills / row.deaths : row.kills);
        const metrics = [
          { label: "Win rate together", av: rate(a), bv: rate(b), show: (v) => Math.round(v) + "%" },
          { label: "Games together", av: a.games || 0, bv: b.games || 0, show: (v) => String(Math.round(v)) },
          { label: "Kills", av: a.kills || 0, bv: b.kills || 0, show: (v) => String(Math.round(v)) },
          { label: "Deaths", av: a.deaths || 0, bv: b.deaths || 0, show: (v) => String(Math.round(v)), lower: true },
          { label: "K/D", av: kd(a), bv: kd(b), show: (v) => v.toFixed(2) },
          { label: "Headshots", av: a.hs || 0, bv: b.hs || 0, show: (v) => (v ? Math.round(v) + "%" : "—") },
        ];
        const board = el("div", "compare-board compare-modern");
        const head = el("div", "compare-head");
        head.append(el("span", null, ""));
        for (const row of comparePair) {
          const col = el("div", "compare-name");
          col.append(el("b", null, row.name + (row.tag ? " #" + row.tag : "")));
          col.append(el("span", "sub", row.rank || "Unranked"));
          head.append(col);
        }
        board.append(head);
        for (const metric of metrics) {
          const line = el("div", "compare-row");
          line.append(el("span", "compare-label", metric.label));
          const aWin = metric.lower ? metric.av < metric.bv : metric.av > metric.bv;
          const bWin = metric.lower ? metric.bv < metric.av : metric.bv > metric.av;
          const av = el("b", aWin ? "win" : "", metric.show(metric.av));
          const bv = el("b", bWin ? "win" : "", metric.show(metric.bv));
          line.append(av, bv);
          board.append(line);
        }
        return board;
      }
      // A few known players get a fixed dossier picture instead of their
      // last-played agent. Listed by Riot ID (normalised, lowercased); the old
      // and current names are both kept so a rename does not lose the picture.
      // Once a dossier matches a name, its PUUID is remembered locally so the
      // picture stays even if the player renames again.
      const DOSSIER_PORTRAITS = [
        { name: "ankerias", tag: "1111", art: "/pack/portraits/ankerias.jpg" },
        { name: "pyhä paskannus", tag: "lehmä", art: "/pack/portraits/ankerias.jpg" },
        { name: "pissprinceoωo", tag: "oωo", art: "/pack/portraits/pissprinceo.webp" },
        { name: "celestia", tag: "2275", art: "/pack/portraits/celestia.jpg" },
      ];
      function dossierPortrait(...people) {
        const clean = (value) => String(value == null ? "" : value).normalize("NFC").trim().toLowerCase();
        const saved = readJSON("valvet-dossier-puuids") || {};
        for (const who of people) {
          const puuid = clean(who && who.puuid);
          if (puuid && saved[puuid]) return saved[puuid];
        }
        for (const who of people) {
          const name = clean(who && who.name);
          const tag = clean(who && who.tag);
          if (!name || !tag) continue;
          const hit = DOSSIER_PORTRAITS.find((row) => row.name.normalize("NFC") === name && row.tag.normalize("NFC") === tag);
          if (!hit) continue;
          const puuid = clean(who && who.puuid);
          if (puuid && saved[puuid] !== hit.art) {
            saved[puuid] = hit.art;
            writeJSON("valvet-dossier-puuids", saved);
          }
          return hit.art;
        }
        return "";
      }
      function renderProfile(seed, data) {
        const slot = document.getElementById("dossier");
        slot.replaceChildren();
        const hero = el("div", "hero");
        const portrait = dossierPortrait(seed, data);
        const img = portrait ? face({ agentIcon: portrait }) : face(seed && seed.agentIcon ? seed : (data && data.agentIcon ? data : seed));
        const id = el("div", "who");
        const mine = !!(seed && seed.you);
        const name = mine ? (seed.name || (data && data.name) || "You") : ((data && data.name) || seed.name || "Player");
        const tag = mine ? (seed.tag || (data && data.tag) || "") : ((data && data.tag) || seed.tag || "");
        id.append(el("h3", null, name));
        if (tag) id.append(el("div", "sub", "#" + tag));
        const incoming = (data && data.rank) || "";
        const seedRank = (seed && seed.rank) || "";
        const rank = (incoming && incoming !== "Unranked" ? incoming : "") || (seedRank && seedRank !== "Unranked" ? seedRank : "") || incoming || seedRank;
        const rr = (data && data.rr) || seed.rr;
        const peak = (data && data.peak) || (seed && seed.peak) || "";
        const peakOnly = !!(seed && seed.rankPeak) || (!rr && peak && (!rank || rank === peak));
        const rankIcon = (data && String(data.rankIcon || "").indexOf("/pack/rank/") === 0 && data.rankIcon) || (seed && String(seed.rankIcon || "").indexOf("/pack/rank/") === 0 && seed.rankIcon) || (data && data.rankIcon) || (seed && seed.rankIcon) || "";
        const paintRank = (text, peakLine) => {
          if (!text && !rankIcon) return;
          const node = el("div", "rankline coin" + (peakLine ? " peak" : ""));
          if (rankIcon) {
            const badge = document.createElement("img");
            badge.className = "rankimg";
            badge.alt = "";
            badge.src = String(rankIcon).indexOf("/pack/") === 0 ? rankIcon : cachedArt(rankIcon);
            node.append(badge);
          }
          if (text) node.append(document.createTextNode(text));
          id.append(node);
        };
        if (peakOnly && (rank || peak)) paintRank("Peak " + (peak || rank), true);
        else paintRank([rank ? rank + (rr ? " · " + rr + " RR" : "") : data ? "" : "Loading rank…", peak && peak !== rank ? "Peak " + peak : ""].filter(Boolean).join(" · "));
        const was = (data && data.was) || seed.was || "";
        if (was) id.append(el("div", "sub", "Also " + was));
        const tools = el("div", "profile-tools");
        const watchBtn = el("button", "tiny", onWatchList(seed) ? "Watching" : "Watch");
        watchBtn.type = "button";
        watchBtn.onclick = async (event) => {
          event.preventDefault();
          event.stopPropagation();
          const whoTag = (data && data.tag) || seed.tag || "";
          const whoName = (data && data.name) || seed.name || "";
          if (!whoName || !whoTag) {
            watchBtn.textContent = "Needs a name#tag";
            return;
          }
          watchBtn.textContent = "Saving…";
          try {
            const book = await (await fetch("/api/social?q=" + encodeURIComponent(whoName + "#" + whoTag), { method: "POST" })).json();
            if (book && Array.isArray(book.watch)) watch = book.watch;
            watchBtn.textContent = "Watching";
          } catch {
            watchBtn.textContent = "Watch";
          }
        };
        const shared = el("button", "tiny", "Together");
        shared.type = "button";
        shared.onclick = (event) => { event.preventDefault(); event.stopPropagation(); showShared(seed); };
        const riotID = (name + (tag ? "#" + tag : "")).replace(/#$/, "");
        const copyID = el("button", "tiny", "Copy ID");
        copyID.type = "button";
        copyID.onclick = (event) => {
          event.preventDefault();
          event.stopPropagation();
          const done = () => { copyID.textContent = "Copied"; setTimeout(() => { copyID.textContent = "Copy ID"; }, 900); };
          if (!riotID || riotID === "Player") return;
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(riotID).then(done).catch(done);
          else done();
        };
        const avoidBtn = el("button", "tiny", isAvoided(seed) ? "Avoiding" : "Avoid");
        avoidBtn.type = "button";
        avoidBtn.onclick = (event) => {
          event.preventDefault();
          event.stopPropagation();
          const whoName = ((data && data.name) || seed.name || "").trim();
          const whoTag = ((data && data.tag) || seed.tag || "").trim();
          const pid = String((data && data.puuid) || seed.puuid || "").toLowerCase();
          if (!whoName) return;
          let rows = avoidList().filter((row) => !((pid && String(row.puuid || "").toLowerCase() === pid) || (String(row.name || "").toLowerCase() === whoName.toLowerCase() && String(row.tag || "").toLowerCase() === whoTag.toLowerCase())));
          if (avoidBtn.textContent !== "Avoiding") rows = [{ name: whoName, tag: whoTag, puuid: pid }].concat(rows).slice(0, 40);
          writeJSON("valvet-avoid", rows);
          avoidBtn.textContent = isAvoided({ name: whoName, tag: whoTag, puuid: pid }) ? "Avoiding" : "Avoid";
          if (latestState) paintAvoidLive(latestState);
        };
        const compareBtn = el("button", "tiny", "Compare");
        compareBtn.type = "button";
        compareBtn.onclick = (event) => {
          event.preventDefault();
          event.stopPropagation();
          rememberCompare(seed, data);
          compareBtn.textContent = "Added";
          renderProfile(seed, data);
        };
        const open = el("button", "tiny", "vtl.lol");
        open.type = "button";
        open.onclick = () => openTracker(seed);
        tools.append(watchBtn, shared, copyID, avoidBtn, compareBtn, open);
        hero.append(img, id, tools);
        slot.append(hero);
        const board = compareBoard();
        if (board) slot.append(board);
        const apiGames = (data && data.matches) || [];
        const together = sharedGames(seed);
        const games = apiGames.length ? apiGames : together;
        slot.append(el("div", "kicker", games.length ? "Games" : data ? "Games" : "Games"));
        if (!games.length) {
          if (!data) return;
          slot.append(el("div", "sub", data.error ? data.error : "No games yet."));
          return;
        }
        for (const match of games) slot.append(profileRow(match));
      }
      async function openPlayer(player) {
        if (!player || !player.puuid) return;
        const phase = (latestState && latestState.phase) || "";
        const live = phase === "In game" || phase === "Loading lobby" || phase === "Agent select";
        document.getElementById("scrim").hidden = false;
        const local = { matches: sharedGames(player), cached: true };
        renderProfile(player, local);
        if (live) return;
        const job = fetch("/api/player?id=" + encodeURIComponent(player.puuid), { cache: "no-store" });
        try {
          renderProfile(player, await (await job).json());
        } catch {
          renderProfile(player, { error: "Couldn't load that history.", matches: sharedGames(player) });
        }
      }
