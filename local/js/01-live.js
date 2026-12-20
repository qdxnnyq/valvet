      function isRankedSelect(mode) {
        return latestState && latestState.phase === "Agent select" && /competitive/.test(String(mode || "").toLowerCase());
      }
      function enemyBrief(player) {
        const rich = typeof gapsEnemyRead === "function" ? gapsEnemyRead(player) : "";
        if (rich) return rich;
        const id = String((player && player.puuid) || "").toLowerCase();
        if (!id) return "";
        const rows = [];
        const agents = {};
        let beaten = false;
        for (const match of history || []) {
          const modeName = String(match.mode || match.queue || "").toLowerCase();
          if (modeName && !/competitive/.test(modeName)) continue;
          const them = (match.players || []).find((row) => String((row && row.puuid) || "").toLowerCase() === id);
          if (!them) continue;
          rows.push(them);
          if (them.agent && them.agent !== "Picking") agents[them.agent] = (agents[them.agent] || 0) + 1;
          const you = (match.players || []).find((row) => row && row.you);
          const same = !!(you && them.team && you.team && them.team === you.team);
          if (!same && match.won === true) beaten = true;
          if (rows.length >= 5) break;
        }
        if (!rows.length) return "";
        const top = Object.entries(agents).sort((a, b) => b[1] - a[1])[0];
        const bits = [rows.length + " recent"];
        if (top) bits.push(top[0] + (top[1] > 1 ? " ×" + top[1] : ""));
        if (beaten) bits.push("beaten");
        return bits.join(" · ");
      }
      function boardShape(players, mode) {
        const text = String(mode || "").toLowerCase();
        const grouped = groups(players);
        const counts = grouped.map((pair) => pair[1].length);
        if (/deathmatch/.test(text) || (grouped.length === 1 && (counts[0] || 0) >= 8)) return "ffa";
        if (/gauntlet|glitched/.test(text)) return "pairs";
        if (/skirmish/.test(text) || (grouped.length === 2 && counts.every((n) => n <= 2) && counts.reduce((sum, n) => sum + n, 0) <= 4)) return "duo";
        return "sides";
      }
      function applyLiveLayout(shape) {
        const pane = document.getElementById("pane-live");
        if (!pane) return;
        pane.classList.toggle("layout-ffa", shape === "ffa");
        pane.classList.toggle("layout-duo", shape === "duo");
        pane.classList.toggle("layout-pairs", shape === "pairs");
      }
      function partyColors(players) {
        const list = Array.isArray(players) ? players : [];
        const order = [];
        const you = list.find((player) => player && player.you && player.party && player.party !== "?");
        if (you) order.push(you.party);
        for (const player of list) if (player && player.party && player.party !== "?" && !order.includes(player.party)) order.push(player.party);
        const palette = "ABCDEFGH";
        const map = {};
        order.forEach((id, index) => { map[id] = palette[index] || "H"; });
        return map;
      }
      function roster(players, mode) {
        const shape = boardShape(players, mode);
        applyLiveLayout(shape);
        const youRow = players.find((player) => player && player.you) || null;
        const youTeam = youRow && youRow.team ? youRow.team : "";
        const isOpponent = (player) => !!player && !player.you && (!!player.enemy || (!!youTeam && !!player.team && player.team !== youTeam));
        const grid = el("div", "grid");
        const grouped = groups(players);
        grouped.sort((a, b) => Number(b[1].some((player) => player.you)) - Number(a[1].some((player) => player.you)));
        grouped.forEach(([team, list], index) => {
          const yours = list.some((player) => player.you);
          const enemy = list.some((player) => player.enemy) && !yours;
          const fighting = list.some((player) => player.fight);
          const card = el("section", "team" + (yours ? " ally" : enemy ? " enemy" : "") + (fighting ? " now" : ""));
          const head = el("div", "team-head");
          const left = el("div");
          const title = shape === "duo" ? (yours ? "Your duo" : "Their duo") : shape === "pairs" ? (yours ? "Your duo" : fighting ? "Fighting now" : "Duo " + index) : team;
          left.append(el("div", "eyebrow", shape === "ffa" ? "Everyone" : yours ? "Your side" : enemy ? "Enemy" : "Players"));
          left.append(el("div", "team-name", title + " · " + list.length));
          const avg = averageRank(list);
          const avgBox = el("div", "team-avg");
          avgBox.append(el("span", null, "avg of " + rankedCount(list) + " ranked"));
          avgBox.append(el("b", null, avg || "—"));
          head.append(left, avgBox);
          card.append(head);
          const host = shape === "ffa" ? el("div", "ffa-grid") : card;
          if (shape === "ffa") card.append(host);
          const colors = partyColors(players);
          for (const player of list) {
            const tone = colors[player.party] || "";
            const row = el("div", "row" + (playerTracked(player) ? " tracked" : "") + (player.you ? " self" : "") + (tone ? " p" + tone : ""));
            if (player.agentIcon) row.style.setProperty("--wash", "url(\"" + String(player.agentIcon).replace(/"/g, "") + "\")");
            const img = face(player);
            img.className = "agent";
            const id = el("div", "live-id");
            const top = el("div", "live-sub");
            top.append(nameButton(player));
            const agent = player.agent && player.agent !== "Picking" ? player.agent : "";
            if (agent) top.append(el("span", "live-agent", agent));
            id.append(top);
            if (isRankedSelect(mode) && isOpponent(player)) {
              const brief = enemyBrief(player);
              if (brief) {
                const briefEl = el("div", "live-brief", brief);
                briefEl.title = brief;
                id.append(briefEl);
              }
            }
            const side = el("div", "live-side");
            const rank = rankMark(player, true);
            if (rank) side.append(rank);
            if (player.ult === "ready") side.append(el("span", "ult-badge ready", "ULT"));
            else if (player.ult) side.append(el("span", "ult-badge", "ULT " + player.ult));
            if (tone) side.append(el("span", "squad s" + tone, "P" + tone));
            else if (player.party === "?") side.append(el("span", "squad unknown", "P?"));
            row.append(img, id, side);
            host.append(row);
          }
          grid.append(card);
        });
        return grid;
      }
      function playedCount(puuid) {
        const id = String(puuid || "").toLowerCase();
        if (!id) return 0;
        let n = 0;
        for (const match of history || []) {
          if ((match.players || []).some((player) => String(player.puuid || "").toLowerCase() === id)) n += 1;
        }
        return n;
      }
      function tally(score1, score2, team1, team2, yours) {
        const wrap = el("div", "line");
        const n1 = score1 == null ? null : Number(score1);
        const n2 = score2 == null ? null : Number(score2);
        const ok = n1 != null && n2 != null && !Number.isNaN(n1) && !Number.isNaN(n2);
        const add = (n, team, lead, you) => {
          wrap.append(el("b", lead ? "hi" : "", score(n)));
          const label = sideLabel(team);
          if (label) wrap.append(el("span", "lbl", label));
        };
        add(n1, team1, ok && n1 > n2, yours === team1);
        wrap.append(el("span", "dash", "–"));
        add(n2, team2, ok && n2 > n1, yours === team2);
        return wrap;
      }
      function kdaValue(player) {
        const kills = Number(player && player.kills) || 0;
        const deaths = Number(player && player.deaths) || 0;
        const assists = Number(player && player.assists) || 0;
        return ((kills + assists) / Math.max(1, deaths)) * 1000 + kills * 3 + assists;
      }
      function byKDA(list) {
        return [...(Array.isArray(list) ? list : [])].sort((a, b) => kdaValue(b) - kdaValue(a) || String(a.puuid || a.name || "").localeCompare(String(b.puuid || b.name || "")));
      }
      function markAwards(match) {
        const players = (match && match.players) || [];
        const s1 = Number(match && match.score1);
        const s2 = Number(match && match.score2);
        let win = "";
        let lose = "";
        if (Number.isFinite(s1) && Number.isFinite(s2) && s1 !== s2) {
          win = s1 > s2 ? match.team1 : match.team2;
          lose = s1 > s2 ? match.team2 : match.team1;
        } else if (match && (match.won === true || match.won === false)) {
          const you = players.find((player) => player.you);
          const yours = (you && you.team) || "";
          const other = ((players.find((player) => player.team && player.team !== yours) || {}).team) || "";
          win = match.won ? yours : other;
          lose = match.won ? other : yours;
        }
        const best = (team) => byKDA(players.filter((player) => !team || player.team === team))[0];
        const mvp = best(win);
        const svp = best(lose);
        const mvpKey = mvp ? whoKey(mvp) : "";
        const svpKey = svp ? whoKey(svp) : "";
        for (const player of players) {
          const key = whoKey(player);
          player.mvp = !!mvpKey && key === mvpKey;
          player.svp = !!svpKey && key === svpKey && !player.mvp;
        }
      }
      const nameMemory = new Map();
      function keepNames(rows) {
        return (rows || []).map((match) => {
          if (!match || typeof match !== "object") return match;
          const players = (match.players || []).filter(Boolean).map((player) => {
            const key = (match.id || "") + "|" + String(player.puuid || "").toLowerCase();
            const name = String(player.name || "").trim();
            if (name && name !== "Player" && name !== "Hidden") {
              nameMemory.set(key, { name: player.name, tag: player.tag || "" });
              return player;
            }
            const saved = nameMemory.get(key);
            return saved ? { ...player, name: saved.name, tag: player.tag || saved.tag } : player;
          });
          return { ...match, players };
        });
      }
      function rankFace(icon, label) {
        const face = el("span", "face");
        if (icon) {
          const badge = document.createElement("img");
          badge.className = "rankimg";
          badge.alt = "";
          badge.src = cachedArt(icon);
          face.append(badge);
        }
        face.append(el("b", null, label || "—"));
        return face;
      }
      function rankCoin(player) {
        const rank = el("button", "rank coin" + (player.rankPeak ? " peak" : ""));
        rank.type = "button";
        bindHoverTip(rank, (tip) => {
          tip.append(el("div", "tip-kicker", player.rankPeak ? "Peak" : "Rank"));
          tip.append(el("b", null, rankText(player)));
          const line = player.rankPeak ? "No active rank. This is the peak." : (player.peak && player.peak !== player.rank ? "Click to flip the peak." : "");
          if (line) tip.append(el("div", "tip-line", line));
        });
        const inner = el("span", "coin-inner");
        const front = rankFace(player.rankIcon, player.rankPeak ? "Peak" : (player.rank || "—"));
        const back = rankFace(player.peakIcon || player.rankIcon, player.peak || (player.rankPeak ? player.rank : "Peak"));
        back.classList.add("back");
        inner.append(front, back);
        rank.append(inner);
        return rank;
      }
      function rankText(player) {
        if (!player || !player.rank) return "—";
        const name = player.rankPeak ? "Peak " + player.rank : player.rank;
        if (player.rr && !player.rankPeak) return name + "  " + player.rr + " RR";
        return name;
      }
      function shortRank(name) {
        const text = String(name || "").trim();
        if (!text || text === "Unranked") return text;
        const parts = text.split(/\s+/);
        const word = { Iron: "Iron", Bronze: "Bronze", Silver: "Silver", Gold: "Gold", Platinum: "Plat", Diamond: "Diamond", Ascendant: "Asc", Immortal: "Imm", Radiant: "Radiant" };
        const head = word[parts[0]] || parts[0];
        return parts[1] ? head + " " + parts[1] : head;
      }
      function rankMark(player, hideUnknown) {
        if (!player) return null;
        const peakName = player.peak || (player.rankPeak ? player.rank : "");
        const currentName = player.rankPeak ? "" : (player.rank && player.rank !== "Unranked" ? player.rank : "");
        const currentIcon = player.rankPeak ? "" : (player.rankIcon || "");
        const peakIcon = player.peakIcon || (player.rankPeak ? player.rankIcon : "");
        const same = peakName && currentName && peakName === currentName;
        if (!currentName && !currentIcon && !peakName && !peakIcon) {
          if (hideUnknown) return null;
          const box = el("span", "ranks");
          box.append(el("span", "hrank", "Unranked"));
          return box;
        }
        const box = el("span", "ranks");
        const pill = (icon, text, peak) => {
          const wrap = el("span", "hrank" + (peak ? " is-peak" : ""));
          if (icon) {
            const img = document.createElement("img");
            img.className = "rankimg";
            img.alt = "";
            img.src = String(icon).indexOf("/pack/") === 0 ? icon : cachedArt(icon);
            wrap.append(img);
          }
          if (text) wrap.append(document.createTextNode(shortRank(text)));
          return wrap;
        };
        if (currentName || currentIcon) box.append(pill(currentIcon, currentName, false));
        else box.append(pill("", "Unranked", false));
        if (peakName && !same) {
          const node = pill(peakIcon, peakName, true);
          bindHoverTip(node, (tip) => {
            tip.append(el("div", "tip-kicker", "Peak"));
            tip.append(el("b", null, peakName));
          });
          box.append(node);
        }
        return box.childNodes.length ? box : null;
      }
      function chipRow(player, colors, opts) {
        const chips = el("span", "chips");
        if (player && player.mvp) chips.append(el("span", "badge mvp", "MVP"));
        else if (player && player.svp) chips.append(el("span", "badge svp", "SVP"));
        const rank = rankMark(player, !!(opts && opts.hideUnknownRank));
        if (rank) chips.append(rank);
        if (player && player.party && colors && colors[player.party]) {
          const mark = colors[player.party];
          chips.append(el("span", "squad s" + mark, "Party " + mark));
        } else if (player && player.party === "?") chips.append(el("span", "squad unknown", "Party ?"));
        return chips;
      }
      function sideList(players, team, tone, colors, titleText, sortFn, opts) {
        const raw = Array.isArray(team) ? [...team] : (players || []).filter((player) => player.team === team);
        const list = (sortFn || byKDA)(raw);
        const label = Array.isArray(team) ? "" : sideLabel(team);
        if (!list.length) return null;
        const block = el("div", "sidecol " + (tone || ""));
        const avg = averageRank(list);
        const title = titleText != null ? titleText : ((label || (tone === "ally" ? "Your side" : tone === "enemy" ? "Enemy" : "Players")) + (avg ? " · avg " + avg : ""));
        if (title) block.append(el("div", "kicker", title));
        for (const player of list) {
          const button = el("button", "person" + (player.you ? " me" : ""));
          button.type = "button";
          button.dataset.who = whoKey(player);
          if (player.agentIcon) button.append(face(player));
          button.append(el("span", "nm", shownName(player)));
          button.append(chipRow(player, colors, opts));
          button.append(el("b", "kda", (player.kills || "0") + "/" + (player.deaths || "0") + "/" + (player.assists || "0")));
          button.onclick = (event) => { event.preventDefault(); event.stopPropagation(); openPlayer(player); };
          block.append(button);
        }
        return block;
      }
      // Riot sends states in mixed case ("In game", "online", "MENUS"...).
      // statusText makes one clean label; statusClass picks the pill colour.
      function statusText(state) {
        const low = String(state || "").trim().toLowerCase();
        if (!low) return "Online";
        if (low === "in game" || low === "ingame" || low === "playing") return "In game";
        if (low === "agent select" || low === "agentselect" || low === "pregame" || low === "select") return "Agent select";
        if (low === "in queue" || low === "inqueue" || low === "matchmaking" || low === "queued") return "In queue";
        if (low === "in lobby" || low === "inlobby" || low === "menus" || low === "lobby") return "In lobby";
        if (low === "online") return "Online";
        if (low === "afk" || low === "away" || low === "idle") return "AFK";
        if (low === "offline") return "Offline";
        return String(state).trim();
      }
      function statusClass(state) {
        const label = statusText(state);
        if (label === "Offline") return "offline";
        if (label === "In game") return "ingame";
        if (label === "Agent select" || label === "In champ select") return "select";
        if (label === "In queue") return "queue";
        if (label === "AFK") return "afk";
        if (label === "Online") return "online";
        if (label === "In lobby") return "inlobby";
        return "lobby";
      }
      function statusPlaying(state) {
        const cls = statusClass(state);
        return cls === "ingame" || cls === "select" || cls === "queue";
      }
      // Header suffix for a band of friends: "2 in game · 3 online".
      function friendBandSummary(list) {
        const rows = list || [];
        const playing = rows.filter((person) => statusPlaying(person && person.state)).length;
        const online = rows.length - playing;
        if (playing && online) return rows.length + " · " + playing + " in game, " + online + " online";
        if (playing) return rows.length + " · " + (playing === 1 ? "1 in game" : playing + " in game");
        return rows.length + " online";
      }
      function company(person) {
        const n = Number(person.partySize || 0);
        if (!n) return "";
        const max = Number(person.maxParty || 0) || 5;
        return n + "/" + max;
      }
      function brandArt(kind) {
        const img = document.createElement("img");
        img.className = "art";
        img.alt = kind === "league" ? "League" : "Riot";
        img.src = "/brand/" + (kind === "league" ? "league" : "riot");
        img.onerror = () => img.remove();
        return img;
      }
      function personCard(person) {
        const offline = String(person.state || "").toLowerCase() === "offline";
        const card = el("button", "pcard" + (person.you ? " you" : "") + (offline ? " offline" : ""));
        card.type = "button";
        if (offline || person.product === "league" || person.product === "riot") {
          card.append(brandArt(offline ? "riot" : person.product));
        } else if (person.card && String(person.card).startsWith("http")) {
          const img = document.createElement("img");
          img.className = "art";
          img.alt = "";
          img.src = cachedArt(person.card);
          img.onerror = () => {
            if (img.dataset.fallback) return;
            img.dataset.fallback = "1";
          img.src = cachedArt(String(person.card).replace("/wideart.png", "/smallart.png"));
          };
          card.append(img);
        } else {
          card.append(el("div", "art"));
        }
        const body = el("div", "body");
        const row = el("div", "who-row");
        const name = el("b");
        name.append(document.createTextNode(person.name || "Player"));
        if (person.tag) name.title = person.name + "#" + person.tag;
        row.append(name);
        body.append(row);
        const withWho = company(person);
        const modeName = String(person.mode || "").trim();
        const status = el("div", "status-line");
        const label = statusText(person.state);
        const pill = el("span", "pill " + statusClass(person.state), label);
        pill.title = label === "In game" ? "In a match right now" : label === "Online" ? "Online, not in a match" : label;
        status.append(pill);
        body.append(status);
        const bits = el("div", "live-bits");
        if (modeName && modeName.toLowerCase() !== "match") bits.append(el("span", null, modeName));
        if (person.level) bits.append(el("span", null, "Lv " + person.level));
        if (withWho) bits.append(el("span", null, withWho));
        if (bits.childNodes.length) body.append(bits);
        const note = friendNote(person.puuid);
        if (note) body.append(el("div", "friend-note", note));
        const extra = [person.map, person.score, person.rank].filter(Boolean);
        const together = person.you ? "" : lastTogether(person.puuid, history);
        if (together) extra.push(together);
        if (extra.length) body.append(el("div", "subline", extra.join(" · ")));
        card.append(body);
        card.onclick = () => openPlayer(person);
        card.__valvetPerson = person;
        if (typeof ideasStampPartyAgent === "function") ideasStampPartyAgent(card, person);
        const wrap = el("div", "pcard-wrap");
        wrap.append(card);
        if (person.puuid && !person.you) {
          const pin = el("button", "note-pin" + (note ? " on" : ""), "Note");
          pin.type = "button";
          pin.setAttribute("aria-label", note ? "Edit note" : "Add note");
          pin.onclick = (event) => {
            event.preventDefault();
            event.stopPropagation();
            openFriendNote(person);
          };
          wrap.append(pin);
          const pinned = isPinnedDuo(person);
          const duoPin = el("button", "note-pin duo-pin" + (pinned ? " on" : ""), pinned ? "Pinned" : "Pin duo");
          duoPin.type = "button";
          duoPin.setAttribute("aria-label", pinned ? "Unpin duo " + (person.name || "") : "Pin duo " + (person.name || ""));
          duoPin.onclick = (event) => {
            event.preventDefault();
            event.stopPropagation();
            pinDuo(person);
          };
          wrap.append(duoPin);
        }
        return wrap;
      }
      function closeFriendNote() {
        const pop = document.getElementById("note-pop");
        if (pop) pop.hidden = true;
      }
      function openFriendNote(person) {
        const pop = document.getElementById("note-pop");
        const field = document.getElementById("note-text");
        const title = document.getElementById("note-title");
        if (!pop || !field || !person || !person.puuid) return;
        if (!pop.dataset.bound) {
          pop.dataset.bound = "1";
          pop.addEventListener("click", (event) => { if (event.target === pop) closeFriendNote(); });
          document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && !pop.hidden) {
              event.preventDefault();
              closeFriendNote();
            }
          });
          const commit = (text) => {
            saveFriendNote(pop.dataset.puuid || "", text);
            closeFriendNote();
            partyKey = "";
            if (lastPeople) drawPeople(lastPeople);
          };
          const saveBtn = document.getElementById("note-save");
          const clearBtn = document.getElementById("note-clear");
          const cancelBtn = document.getElementById("note-cancel");
          if (saveBtn) saveBtn.onclick = () => commit((field.value || "").trim());
          if (clearBtn) clearBtn.onclick = () => { field.value = ""; commit(""); };
          if (cancelBtn) cancelBtn.onclick = () => closeFriendNote();
        }
        pop.dataset.puuid = person.puuid;
        if (title) title.textContent = person.name || "Friend";
        field.value = friendNote(person.puuid);
        pop.hidden = false;
        field.focus();
      }
      function paintSocial(partyId, friendsId, partyTitle, friendsTitle, listParty, listFriends) {
        const party = document.getElementById(partyId);
        const friends = document.getElementById(friendsId);
        if (!party || !friends) return;
        party.replaceChildren();
        friends.replaceChildren();
        const title = document.getElementById(partyTitle);
        if (title) title.textContent = listParty.length ? "Your lobby" : "Lobby";
        const lolMode = !!(window.valvetIsLol && window.valvetIsLol());
        if (!listParty.length) party.append(el("div", "empty", lolMode ? "Open the Riot Client or the League client to sign in. Your lobby shows up here while either client is open." : "Open the Riot Client to sign in. Your lobby shows up here even if Valorant is closed."));
        for (const person of pinnedFirst(listParty)) party.append(personCard(person));
        const friendsHead = document.getElementById(friendsTitle);
        const band = friends.closest(".friend-band");
        if (!listFriends.length) {
          if (band) band.hidden = true;
          return;
        }
        if (band) band.hidden = false;
        if (friendsHead) friendsHead.textContent = "Valorant · " + friendBandSummary(listFriends);
        const grid = el("div", "friends");
        for (const person of pinnedFirst(listFriends)) grid.append(personCard(person));
        friends.append(grid);
      }
      function isLeague(person) {
        return String((person && person.product) || "").toLowerCase() === "league";
      }
      function isRiot(person) {
        return String((person && person.product) || "").toLowerCase() === "riot";
      }
      function paintGroup(rootId, titleId, label, list, summary) {
        const root = document.getElementById(rootId);
        const title = document.getElementById(titleId);
        if (!root || !title) return;
        const card = root.closest(".desk-card");
        root.replaceChildren();
        if (!list.length) {
          if (card) card.hidden = true;
          title.textContent = label;
          return;
        }
        if (card) card.hidden = false;
        // League friends read the same as the Valorant band: "League · 4 · 3 in game, 1 online".
        title.textContent = label + " · " + (summary || list.length);
        const grid = el("div", "friends");
        for (const person of list) grid.append(personCard(person));
        root.append(grid);
      }
      function paintLeague(list) {
        paintGroup("league", "league-title", "League", list, friendBandSummary(list));
      }
      // League rank for the Live band: Riot puts friends who are in a match or
      // in queue on League first, before people who are only sitting online.
      function leagueStatusRank(person) {
        const cls = statusClass(person && person.state);
        if (cls === "ingame") return 0;
        if (cls === "select") return 1;
        if (cls === "queue") return 2;
        if (cls === "inlobby") return 3;
        return 4;
      }
      function paintLiveLeague(list) {
        const root = document.getElementById("live-league");
        const title = document.getElementById("live-league-title");
        const band = document.getElementById("live-league-band");
        if (!root) return;
        root.replaceChildren();
        if (!list.length) {
          if (band) band.hidden = true;
          return;
        }
        if (band) band.hidden = false;
        const rows = list.slice().sort((a, b) => leagueStatusRank(a) - leagueStatusRank(b));
        // Same wording and look as the Valorant band above: "League · 4 · 3 in game, 1 online".
        if (title) title.textContent = "League · " + friendBandSummary(rows);
        const grid = el("div", "friends");
        for (const person of rows) grid.append(personCard(person));
        root.append(grid);
      }
      function drawPeople(data) {
        lastPeople = data;
        const lolMode = !!(window.valvetIsLol && window.valvetIsLol());
        const partySrc = data.party || [];
        const allFriends = data.friends || [];
        const offlineSrc = allFriends.filter((person) => String(person.state || "").toLowerCase() === "offline");
        const friendsSrc = allFriends.filter((person) => String(person.state || "").toLowerCase() !== "offline");
        if (knownLevel) {
          for (const person of partySrc) if (person.you && !person.level) person.level = knownLevel;
        }
        const friendQuery = document.getElementById("friend-query");
        if (friendQuery && !friendQuery.dataset.bound) {
          friendQuery.dataset.bound = "1";
          friendQuery.addEventListener("input", () => { partyKey = ""; if (lastPeople) drawPeople(lastPeople); });
        }
        const q = ((friendQuery && friendQuery.value) || "").trim().toLowerCase();
        const hit = (person) => !q || ((person.name || "") + " #" + (person.tag || "") + " " + (person.rank || "")).toLowerCase().includes(q);
        const together = [...partySrc, ...friendsSrc, ...offlineSrc].map((person) => (person.puuid || "") + ":" + lastTogether(person.puuid, history)).join("|");
        const noteSig = [...partySrc, ...friendsSrc, ...offlineSrc].map((person) => friendNote(person.puuid)).join("\n");
        const key = JSON.stringify([partySrc, friendsSrc, offlineSrc, knownLevel, together, showOfflineFriends, noteSig, q]);
        seenFeedObservation = sessionLogic.seenObservation(data, Date.now(), seenFreshnessMs());
        if (sessionLogic.isNewSeenObservation(seenFeedObservation, seenObservationToken)) {
          seenObservationToken = seenFeedObservation.token;
          stampSeen([].concat(partySrc, allFriends), seenFeedObservation);
        }
        if (key === partyKey) return;
        partyKey = key;
        // League mode: your lobby strip is the real party, including people
        // whose presence says League (the old filter dropped your own card).
        const party = lolMode ? partySrc.slice() : partySrc.filter((person) => !isLeague(person));
        const online = (data.friends || []).filter((person) => !isLeague(person) && !isRiot(person));
        const mates = party.filter((person) => !person.you);
        const valorantLive = friendsSrc.filter((person) => !isLeague(person) && !isRiot(person));
        const leagueLive = friendsSrc.filter(isLeague);
        const valorant = [];
        const seenFriend = new Set();
        for (const person of valorantLive.concat(mates).concat(online)) {
          const id = String(person.puuid || person.name || "").toLowerCase();
          if (!id || seenFriend.has(id)) continue;
          seenFriend.add(id);
          valorant.push(person);
        }
        const league = leagueLive.filter(hit);
        const riot = friendsSrc.filter((person) => isRiot(person) && !seenFriend.has(String(person.puuid || person.name || "").toLowerCase())).filter(hit);
        const valorantShown = valorant.filter(hit);
        const offlineShown = offlineSrc.filter(hit);
        paintSocial("party", "friends", "party-title", "friends-title", party, valorantLive);
        const friends2 = document.getElementById("friends-2");
        const valorantHead = document.getElementById("friends-title-2");
        const valorantCard = friends2 ? friends2.closest(".desk-card") : null;
        const leagueCard = document.getElementById("league") ? document.getElementById("league").closest(".desk-card") : null;
        if (friends2) {
          friends2.replaceChildren();
          if (valorantHead) valorantHead.textContent = valorantShown.length ? "Valorant · " + friendBandSummary(valorantShown) : "Valorant";
          if (valorantShown.length) {
            const grid = el("div", "friends");
            for (const person of pinnedFirst(valorantShown)) grid.append(personCard(person));
            friends2.append(grid);
          } else if (q) friends2.append(el("div", "empty", "No friends match that."));
        }
        if (valorantCard) valorantCard.hidden = lolMode || (!valorantShown.length && !q);
        paintLeague(league);
        if (leagueCard) leagueCard.hidden = !league.length;
        paintLiveLeague(leagueLive);
        paintGroup("riot", "riot-title", "Riot", riot.filter((person) => !isRiotMobile(person)));
        paintGroup("mobile", "mobile-title", "Riot Mobile", riot.filter((person) => isRiotMobile(person)));
        const offlineCard = document.getElementById("offline-card");
        if (showOfflineFriends) {
          for (const card of document.querySelectorAll("#pane-friends .desk-card")) {
            card.hidden = card !== offlineCard;
          }
          if (offlineCard) {
            offlineCard.hidden = false;
            const title = document.getElementById("offline-title");
            const root = document.getElementById("offline-friends");
            if (title) title.textContent = offlineShown.length ? "Offline · " + offlineShown.length : "Offline";
            if (root) {
              root.replaceChildren();
              if (!offlineShown.length) {
                offlineCard.hidden = true;
              } else {
                const grid = el("div", "friends");
                for (const person of pinnedFirst(offlineShown)) grid.append(personCard(person));
                root.append(grid);
              }
            }
          }
        } else if (offlineCard) offlineCard.hidden = true;
        const onlineBtn = document.getElementById("friends-online");
        const offlineBtn = document.getElementById("friends-offline");
        if (onlineBtn && offlineBtn && !onlineBtn.dataset.bound) {
          onlineBtn.dataset.bound = "1";
          onlineBtn.onclick = () => {
            showOfflineFriends = false;
            localStorage.setItem("valvet-friends-offline", "off");
            partyKey = "";
            if (lastPeople) drawPeople(lastPeople);
          };
          offlineBtn.onclick = () => {
            showOfflineFriends = true;
            localStorage.setItem("valvet-friends-offline", "on");
            partyKey = "";
            if (lastPeople) drawPeople(lastPeople);
          };
        }
        if (onlineBtn) onlineBtn.classList.toggle("solid", !showOfflineFriends);
        if (offlineBtn) offlineBtn.classList.toggle("solid", showOfflineFriends);
        pingCareQueue([...party, ...online, ...league]);
      }
      // League Store in Valvet's own Store layout: the same hero, wallet,
      // .shop grid and .skin cards, filled with RP, Blue Essence, the sales
      // from the League client and the loot tab. Read-only.
      function drawStoreLol(shop) {
        const root = document.getElementById("store");
        if (!root) return;
        const key = "lol|" + JSON.stringify(shop);
        if (key === storeKey) return;
        storeKey = key;
        const fmt = (n) => String(Number(n) || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        const when = (iso) => {
          const d = new Date(iso || "");
          if (isNaN(d.getTime())) return "";
          return d.toLocaleDateString([], { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        };
        root.replaceChildren();
        if (shop.pending) {
          root.append(el("div", "empty", "Reading your wallet, sales and loot from the League client…"));
          return;
        }
        if (shop.error) {
          root.append(el("div", "empty", (shop.error || "League client is not open") + " — open League and sign in, then reopen Store. Everything here is read from the League client on this PC."));
          return;
        }
        const hero = el("div", "shop-hero");
        const copy = el("div", "copy");
        copy.append(el("div", "eyebrow", "Daily store"));
        copy.append(el("h1", null, "Featured"));
        const wallet = el("div", "wallet");
        wallet.append(el("span", null, fmt(shop.rp) + " Riot Points"), el("span", null, fmt(shop.be) + " Blue Essence"));
        if (shop.oe) wallet.append(el("span", null, fmt(shop.oe) + " Orange Essence"));
        if (shop.me) wallet.append(el("span", null, fmt(shop.me) + " Mythic Essence"));
        copy.append(wallet);
        if (shop.stale) copy.append(el("p", "wish-note", "League client is closed · showing the last saved store" + (shop.cachedAt ? " from " + when(shop.cachedAt) : "") + "."));
        hero.append(copy);
        root.append(hero);
        root.append(el("h2", null, "On sale now · " + (shop.sales || []).length));
        const grid = el("div", "shop");
        if (!(shop.sales || []).length) grid.append(el("div", "empty", "No League store sales right now. Open League and check back after the next store refresh."));
        for (const x of shop.sales || []) {
          const card = el("article", "skin");
          if (x.tile) {
            const img = document.createElement("img");
            img.alt = "";
            img.src = x.tile;
            card.append(img);
          }
          const body = el("div");
          if (x.discount) body.append(el("span", "new-tag", "−" + x.discount + "%"));
          body.append(el("b", null, x.name || "Store item"));
          const sub = [x.champion, x.kind === "CHAMPION_SKIN" ? "Skin" : String(x.kind || "").replace(/_/g, " ").toLowerCase()].filter(Boolean).join(" · ");
          if (sub) body.append(el("div", "sub", sub));
          const price = el("div", "price");
          if (x.original && x.original > x.price) price.append(el("s", null, fmt(x.original) + " RP"));
          price.append(document.createTextNode(fmt(x.price) + " RP"));
          body.append(price);
          card.append(body);
          grid.append(card);
        }
        root.append(grid);
        const heads = ["Loot & crafting", fmt(shop.chests) + (Number(shop.chests) === 1 ? " chest" : " chests"), fmt(shop.keys) + (Number(shop.keys) === 1 ? " key" : " keys")];
        root.append(el("h2", null, heads.join(" · ")));
        const lootGrid = el("div", "shop");
        if (!(shop.loot || []).length) lootGrid.append(el("div", "empty", "Nothing in the loot tab."));
        for (const x of shop.loot || []) {
          const card = el("article", "skin");
          if (x.tile) {
            const img = document.createElement("img");
            img.alt = "";
            img.src = x.tile;
            card.append(img);
          }
          const body = el("div");
          body.append(el("b", null, (x.name || "Loot") + (Number(x.count) > 1 ? " ×" + x.count : "")));
          const bits = [];
          if (x.type) bits.push(String(x.type).replace(/_/g, " ").toLowerCase());
          if (x.rarity && x.rarity !== "None") bits.push(String(x.rarity).toLowerCase());
          if (x.value) bits.push(x.value + " orange essence each");
          if (bits.length) body.append(el("div", "sub", bits.join(" · ")));
          const price = el("div", "price");
          price.textContent = "×" + (Number(x.count) || 1);
          body.append(price);
          card.append(body);
          lootGrid.append(card);
        }
        root.append(lootGrid);
        const foot = el("p", "lol-note lol-footnote", "The store tab is read-only: LOLVET shows your wallet, current sales and loot from the League client's local API. Nothing here buys, opens chests or crafts, and nothing is sent anywhere.");
        root.append(foot);
      }
      function drawStore(shop) {
        if (shop && shop.lol) { drawStoreLol(shop); return; }
        nightEnds = Number(shop && shop.nightEnds) || 0;
        nightOpen = ((shop && shop.night) || []).length > 0;
        const key = JSON.stringify(shop || {}) + "|" + ownedNames.join("|");
        if (key === storeKey) {
          paintNightClock();
          return;
        }
        storeKey = key;
        const offerSig = ((shop && shop.offers) || []).map((item) => item.id || item.name).filter(Boolean).join("|");
        markFresh("store", offerSig);
        const seenStore = readJSON("valvet-store-seen") || { sig: "", names: [] };
        const offerNames = ((shop && shop.offers) || []).map((item) => String(item.name || "").toLowerCase()).filter(Boolean);
        const freshNames = new Set();
        if (seenStore.sig && seenStore.sig !== offerSig) {
          const old = new Set(seenStore.names || []);
          for (const name of offerNames) if (!old.has(name)) freshNames.add(name);
        }
        if (seenStore.sig !== offerSig) writeJSON("valvet-store-seen", { sig: offerSig, names: offerNames });
        const root = document.getElementById("store");
        root.replaceChildren();
        const offers = ((shop && shop.offers) || []).filter((item) => !(hideOwned && owns(item.name)));
        const hero = el("div", "shop-hero");
        const copy = el("div", "copy");
        copy.append(el("div", "eyebrow", "Daily store"));
        copy.append(el("h1", null, "Featured"));
        const wallet = el("div", "wallet");
        if (shop && shop.vp) wallet.append(el("span", null, shop.vp + " VP"));
        if (shop && shop.radianite) wallet.append(el("span", null, shop.radianite + " Radianite"));
        if (shop && shop.kc) wallet.append(el("span", null, shop.kc + " KC"));
        if (shop && shop.resets) wallet.append(el("span", null, "Resets " + shop.resets));
        copy.append(wallet);
        const hits = wishlistHits(shop);
        if (hits.length) copy.append(el("p", "wish-note", "Wishlist in the store · " + hits.join(", ")));
        const ownedBtn = el("button", "tiny", hideOwned ? "Show owned" : "Hide owned");
        ownedBtn.type = "button";
        ownedBtn.onclick = () => {
          hideOwned = !hideOwned;
          localStorage.setItem("valvet-hide-owned", hideOwned ? "on" : "off");
          storeKey = "";
          const wishRoot = document.getElementById("wish-list");
          if (wishRoot) wishRoot.dataset.key = "";
          if (lastShop) drawStore(lastShop);
        };
        copy.append(ownedBtn);
        paintWishList(shop);
        hero.append(copy);
        root.append(hero);
        const pinned = offers.filter((item) => wished(item.name));
        const rest = offers.filter((item) => !wished(item.name));
        if (pinned.length) {
          root.append(el("h2", null, "Wishlist"));
          const pinGrid = el("div", "shop");
          for (const item of pinned) pinGrid.append(skinCard({ ...item, fresh: freshNames.has(String(item.name || "").toLowerCase()) }));
          root.append(pinGrid);
        }
        const grid = el("div", "shop");
        if (!offers.length) grid.append(el("div", "empty", (shop && shop.error) || "Store loads once Valorant is open."));
        for (const item of rest) grid.append(skinCard({ ...item, fresh: freshNames.has(String(item.name || "").toLowerCase()) }));
        root.append(grid);
        const kingdom = ((shop && shop.kingdom) || []).filter((item) => !(hideOwned && owns(item.name)));
        root.append(el("h2", null, ["Kingdom credits", shop && shop.kc ? shop.kc + " KC" : "", shop && shop.kingdomLeft ? shop.kingdomLeft + " left" : ""].filter(Boolean).join(" · ")));
        const kingdomGrid = el("div", "shop");
        if (!kingdom.length) kingdomGrid.append(el("div", "empty", "No Kingdom Credit offers right now."));
        for (const item of kingdom) kingdomGrid.append(skinCard(item));
        root.append(kingdomGrid);
        const night = ((shop && shop.night) || []).filter((item) => !(hideOwned && owns(item.name)));
        const nightHead = el("div", "night-head");
        nightHead.append(el("h2", null, "Night market"));
        const clock = el("div", "night-clock", "");
        clock.id = "night-clock";
        nightHead.append(clock);
        root.append(nightHead);
        paintNightClock();
        if (night.length) {
          const nightGrid = el("div", "shop");
          for (const item of night) nightGrid.append(skinCard(item));
          root.append(nightGrid);
        }
      }
      function ownedKey(name) {
        return String(name || "").trim().toLowerCase().replace(/ level \d+$/, "");
      }
      function localOwned() {
        try {
          const rows = JSON.parse(localStorage.getItem("valvet-bought") || "[]");
          return Array.isArray(rows) ? rows : [];
        } catch { return []; }
      }
      function rememberOwned(name) {
        const key = ownedKey(name);
        if (!key) return;
        const rows = localOwned().filter((item) => ownedKey(item) !== key);
        rows.push(String(name).trim());
        localStorage.setItem("valvet-bought", JSON.stringify(rows.slice(-200)));
      }
      function owns(name) {
        const key = ownedKey(name);
        if (!key) return false;
        return ownedNames.concat(localOwned()).some((item) => ownedKey(item) === key);
      }
      function wished(name) {
        const key = String(name || "").trim().toLowerCase();
        if (!key) return false;
        return loadWish().some((item) => {
          const want = item.toLowerCase();
          return want === key || key.startsWith(want + " level");
        });
      }
      function loadWish() {
        try { return JSON.parse(localStorage.getItem("valvet-wish") || "[]"); } catch { return []; }
      }
      function toggleWish(name) {
        const clean = String(name || "").trim();
        if (!clean) return;
        const next = loadWish().filter((item) => item.toLowerCase() !== clean.toLowerCase());
        if (next.length === loadWish().length) next.push(clean);
        localStorage.setItem("valvet-wish", JSON.stringify(next.slice(0, 24)));
        localStorage.removeItem("valvet-wish-sig");
      }
      function wishMatches(shop) {
        const want = new Set(loadWish().map((item) => item.toLowerCase()));
        const hits = [];
        for (const item of [...((shop && shop.offers) || []), ...((shop && shop.night) || [])]) {
          if (item.name && want.has(String(item.name).toLowerCase()) && !hits.includes(item.name)) hits.push(item.name);
        }
        return hits;
      }
      function wishlistHits(shop) {
        const hits = wishMatches(shop);
        const sig = hits.slice().sort().join("|") + "|" + ((shop && shop.resets) || "");
        if (hits.length && localStorage.getItem("valvet-wish-sig") !== sig) {
          localStorage.setItem("valvet-wish-sig", sig);
          playWish();
          if (localStorage.getItem("valvet-wish-note") === "on") {
            fetch("/api/notify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ title: "Valvet", text: hits.slice(0, 3).join(", ") + (hits.length > 1 ? " are in the store" : " is in the store") }),
            }).catch(() => {});
          }
        }
        return hits;
      }
      let kcItems = [];
      let wishAll = false;
      let hideOwned = localStorage.getItem("valvet-hide-owned") === "on";
      function wishPool(shop) {
        const map = new Map();
        const add = (item, tag) => {
          const name = item && item.name;
          if (!name || name === "Kingdom offer") return;
          const key = name.toLowerCase();
          const prev = map.get(key);
          if (!prev) map.set(key, { name, icon: item.icon || "", tag });
          else if (!prev.icon && item.icon) prev.icon = item.icon;
        };
        for (const item of (shop && shop.kingdom) || []) add(item, "In KC store");
        for (const item of (shop && shop.offers) || []) add(item, "In daily store");
        for (const item of (shop && shop.night) || []) add(item, "In night market");
        for (const item of kcItems) add(item, item.currency || "Kingdom");
        return [...map.values()];
      }
      function paintWishList(shop) {
        const root = document.getElementById("wish-list");
        const tools = document.getElementById("wish-tools");
        if (!root) return;
        const q = (document.getElementById("wish-q") && document.getElementById("wish-q").value || "").trim().toLowerCase();
        const hits = new Set(wishMatches(shop).map((name) => name.toLowerCase()));
        let rows = wishPool(shop).filter((item) => !q || item.name.toLowerCase().includes(q));
        if (hideOwned) rows = rows.filter((item) => !owns(item.name));
        rows.sort((a, b) => {
          const aw = wished(a.name) ? 0 : 1;
          const bw = wished(b.name) ? 0 : 1;
          if (aw !== bw) return aw - bw;
          const ah = hits.has(a.name.toLowerCase()) ? 0 : 1;
          const bh = hits.has(b.name.toLowerCase()) ? 0 : 1;
          if (ah !== bh) return ah - bh;
          return a.name.localeCompare(b.name);
        });
        const total = rows.length;
        if (!q && !wishAll) rows = rows.slice(0, 80);
        const key = q + "|" + wishAll + "|" + (hideOwned ? "hide" : "show") + "|" + ownedNames.length + "|" + rows.map((item) => item.name + (wished(item.name) ? "*" : "") + (owns(item.name) ? "#" : "")).join("|") + "|" + [...hits].sort().join("|");
        if (root.dataset.key === key) return;
        root.dataset.key = key;
        root.replaceChildren();
        if (tools) {
          tools.replaceChildren();
          const ownedBtn = el("button", "tiny", hideOwned ? "Show owned" : "Hide owned");
          ownedBtn.type = "button";
          ownedBtn.onclick = () => {
            hideOwned = !hideOwned;
            localStorage.setItem("valvet-hide-owned", hideOwned ? "on" : "off");
            root.dataset.key = "";
            storeKey = "";
            if (lastShop) drawStore(lastShop);
            else paintWishList(null);
          };
          tools.append(ownedBtn);
          if (!q && total > 80) {
            const more = el("button", "tiny", wishAll ? "Show fewer" : "Show all " + total);
            more.type = "button";
            more.onclick = () => { wishAll = !wishAll; root.dataset.key = ""; paintWishList(lastShop); };
            tools.append(more);
          }
        }
        if (!rows.length) {
          root.append(el("div", "empty", kcItems.length ? "Nothing matches that search." : "Open Valorant once to load the Kingdom Credits items."));
          return;
        }
        for (const item of rows) {
          const on = wished(item.name);
          const live = hits.has(item.name.toLowerCase());
          const mine = owns(item.name);
          const card = el("article", "wish-pick" + (on ? " on" : "") + (live ? " hot" : "") + (mine ? " owned" : ""));
          if (item.icon) {
            const img = document.createElement("img");
            img.alt = "";
            img.loading = "lazy";
            img.src = item.icon;
            card.append(img);
          } else card.append(el("div", "art"));
          card.append(el("b", null, item.name));
          card.append(el("span", null, mine ? "Owned" : live ? "In the store now" : on ? "Wished" : item.tag));
          const pin = el("button", "tiny pin", on ? "Wished" : "Wish");
          pin.type = "button";
          pin.onclick = (event) => {
            event.preventDefault();
            event.stopPropagation();
            toggleWish(item.name);
            root.dataset.key = "";
            storeKey = "";
            if (lastShop) drawStore(lastShop);
            else paintWishList(null);
          };
          card.append(pin);
          card.onclick = () => openZoom({ icon: item.icon, name: item.name, wishName: item.name });
          root.append(card);
        }
      }
      function openZoom(item) {
        const src = item && (item.anim || item.icon);
        if (!item || (!src && !item.name)) return;
        const img = document.getElementById("zoom-img");
        const vid = document.getElementById("zoom-vid");
        const video = src && (String(src).includes(".mp4") || String(src).includes("video"));
        if (video) {
          img.hidden = true;
          vid.hidden = false;
          vid.src = src;
          vid.play().catch(() => {});
        } else {
          vid.pause();
          vid.hidden = true;
          vid.removeAttribute("src");
          img.hidden = !src;
          if (src) img.src = src;
        }
        document.getElementById("zoom-name").textContent = [item.name, item.price ? item.price + (item.currency === "KC" ? " KC" : " VP") : ""].filter(Boolean).join(" · ");
        const wish = document.getElementById("zoom-wish");
        if (wish) {
          if (item.wishName) {
            wish.hidden = false;
            const paint = () => { wish.textContent = wished(item.wishName) ? "Remove wish" : "Add to wishlist"; };
            paint();
            wish.onclick = (event) => {
              event.stopPropagation();
              toggleWish(item.wishName);
              paint();
              const root = document.getElementById("wish-list");
              if (root) root.dataset.key = "";
              storeKey = "";
              if (lastShop) drawStore(lastShop);
              else paintWishList(null);
            };
          } else {
            wish.hidden = true;
            wish.onclick = null;
          }
        }
        document.getElementById("zoom").hidden = false;
      }
      function skinCard(item) {
        const card = el("article", "skin");
        if (item.icon) {
          const img = document.createElement("img");
          img.alt = "";
          img.src = item.icon;
          card.append(img);
        }
        const body = el("div");
        const mine = owns(item.name);
        if (mine) card.classList.add("owned");
        if (item.fresh) {
          card.classList.add("fresh-skin");
          body.append(el("span", "new-tag", "New"));
        }
        body.append(el("b", null, item.name || "Skin"));
        const price = el("div", "price");
        const unit = item.currency === "KC" ? " KC" : " VP";
        if (mine) price.textContent = "Owned";
        else {
          if (item.was && item.was !== item.price) price.append(el("s", null, item.was + unit));
          price.append(document.createTextNode((item.price || "—") + (item.price ? unit : "")));
        }
        body.append(price);
        if (!mine && item.currency === "KC" && item.offer) {
          const buy = el("button", "tiny", "Buy");
          buy.type = "button";
          buy.onclick = async (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (buy.dataset.arm !== "1") {
              buy.dataset.arm = "1";
              buy.textContent = "Confirm";
              return;
            }
            buy.textContent = "Buying…";
            try {
              const data = await (await fetch("/api/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ offer: item.offer, price: item.price }) })).json();
              buy.textContent = data.error || "Owned";
              if (!data.error) {
                rememberOwned(item.name);
                ownedNames = ownedNames.concat([item.name]);
                storeKey = "";
                const wishRoot = document.getElementById("wish-list");
                if (wishRoot) wishRoot.dataset.key = "";
                if (lastShop) drawStore(lastShop);
              }
            } catch {
              buy.textContent = "Failed";
            }
          };
          body.append(buy);
        }
        card.append(body);
        const wish = el("button", "tiny wish", wished(item.name) ? "Wished" : "Wish");
        wish.type = "button";
        if (wished(item.name)) card.classList.add("wished");
        wish.onclick = (event) => {
          event.preventDefault();
          event.stopPropagation();
          toggleWish(item.name);
          storeKey = "";
          if (lastShop) drawStore(lastShop);
        };
        body.append(wish);
        if (item.icon) card.onclick = () => openZoom(item);
        return card;
      }
