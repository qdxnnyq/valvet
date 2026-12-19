      function calloutLabel(call) {
        const region = String((call && call.regionName) || "").trim();
        const area = String((call && call.superRegionName) || "").trim();
        if (!region) return "";
        const side = area === "Attacker Side" ? "Attack" : area === "Defender Side" ? "Defense" : area;
        return side && side !== region ? side + " " + region : region;
      }
      function calloutPins(map) {
        const pins = [];
        const seen = new Set();
        for (const call of (map && map.callouts) || []) {
          const label = calloutLabel(call);
          if (!label || seen.has(label)) continue;
          const loc = call.location || {};
          const spot = plotSpot(map, { x: loc.x, y: loc.y });
          if (!spot) continue;
          seen.add(label);
          pins.push({ label, x: spot.x, y: spot.y });
        }
        return pins;
      }
      function mapFrame(map, pins, paper, tone) {
        const stage = el("div", "map-stage");
        const img = document.createElement("img");
        img.className = "map-img";
        img.alt = "";
        img.src = (map && map.displayIcon) || "";
        stage.append(img);
        const layer = el("div", "map-pins");
        const list = pins || [];
        const marks = list.some((pin) => pin.label)
          ? spreadPins(list.filter((pin) => pin.label)).concat(list.filter((pin) => !pin.label))
          : list;
        for (const pin of marks) {
          const mark = el(pin.label ? "span" : "i", pin.label ? "call" : "ink", pin.label || "");
          mark.style.left = pin.x + "%";
          mark.style.top = pin.y + "%";
          layer.append(mark);
        }
        stage.append(layer);
        if (list.some((pin) => !pin.label) && list.some((pin) => pin.label)) stage.classList.add("has-spots");
        if (paper && paper.length) stage.append(heatLayer(paper, tone || "deaths"));
        const bigger = el("button", "tiny map-bigger", "Bigger");
        bigger.type = "button";
        bigger.onclick = () => openMapStage(stage);
        stage.append(bigger);
        return stage;
      }
      function heatLayer(spots, tone) {
        const size = 320;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const kill = tone === "kills";
        ctx.clearRect(0, 0, size, size);
        ctx.globalCompositeOperation = "lighter";
        for (const spot of spots || []) {
          const x = (Number(spot.x) / 100) * size;
          const y = (Number(spot.y) / 100) * size;
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
          const radius = 14;
          const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
          if (kill) {
            glow.addColorStop(0, "rgba(255,236,170,0.55)");
            glow.addColorStop(0.35, "rgba(255,140,40,0.28)");
            glow.addColorStop(1, "rgba(255,70,0,0)");
          } else {
            glow.addColorStop(0, "rgba(255,180,196,0.5)");
            glow.addColorStop(0.4, "rgba(255,48,82,0.22)");
            glow.addColorStop(1, "rgba(80,0,16,0)");
          }
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalCompositeOperation = "source-over";
        for (const spot of spots || []) {
          const x = (Number(spot.x) / 100) * size;
          const y = (Number(spot.y) / 100) * size;
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
          ctx.beginPath();
          ctx.fillStyle = kill ? "#fff6c2" : "#ffe4ea";
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = kill ? "rgba(80,40,0,.85)" : "rgba(40,0,10,.8)";
          ctx.stroke();
        }
        const image = document.createElement("img");
        image.className = "heat";
        image.alt = "";
        image.src = canvas.toDataURL("image/png");
        return image;
      }
      function spreadPins(pins) {
        const weight = (label) => /site|spawn|main|mid/i.test(String(label || "")) ? 2 : 0;
        const ordered = [...(pins || [])].sort((a, b) => weight(b.label) - weight(a.label));
        const placed = [];
        for (const pin of ordered) {
          let x = Number(pin.x);
          let y = Number(pin.y);
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
          let kept = false;
          for (let n = 0; n < 10; n++) {
            const dist = n === 0 ? 0 : 4 + n * 1.6;
            const ang = n * 1.15;
            const nx = Math.max(6, Math.min(94, x + Math.cos(ang) * dist));
            const ny = Math.max(8, Math.min(92, y + Math.sin(ang) * dist * 0.72));
            const clear = placed.every((other) => {
              const dx = other.x - nx;
              const dy = (other.y - ny) * 1.7;
              return dx * dx + dy * dy > 36;
            });
            if (clear) {
              x = nx;
              y = ny;
              kept = true;
              break;
            }
          }
          if (!kept && weight(pin.label) < 2) continue;
          placed.push({ ...pin, x, y });
        }
        return placed;
      }
      // ---------- Search for Maps and Spots ----------
      // Cards remember every word a player might type: the map name plus each
      // callout position ("A Site", "Hookah", "Defense Spawn"...). Typing a
      // position narrows to the maps that have it and lights up the matching
      // callout on the minimap. Cards stay in the page; only hidden changes.
      let mapsQuery = "";
      let mapsCallouts = false;
      let spotsQuery = "";

      function mapSearchBlob(name, map) {
        const parts = [String(name || "")];
        for (const pin of calloutPins(map)) {
          parts.push(pin.label);
          if (pin.x != null) parts.push(pin.x.toFixed(0));
          if (pin.y != null) parts.push(pin.y.toFixed(0));
        }
        return parts.join(" ").toLowerCase();
      }

      function mapSearchRow(placeholder, value, onInput) {
        const box = el("div", "map-search");
        const wrap = el("label", "map-find");
        const icon = document.createElement("span");
        icon.className = "map-find-ico";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = "⌕";
        const input = document.createElement("input");
        input.type = "search";
        input.className = "map-find-q";
        input.placeholder = placeholder;
        input.value = value || "";
        input.setAttribute("aria-label", placeholder);
        input.spellcheck = false;
        input.autocomplete = "off";
        const clear = el("button", "tiny map-find-clear", "Clear");
        clear.type = "button";
        clear.hidden = !value;
        wrap.append(icon, input, clear);
        const count = el("span", "sub map-find-count");
        count.setAttribute("role", "status");
        box.append(wrap, count);
        const run = () => {
          clear.hidden = !input.value;
          onInput(input.value);
        };
        input.oninput = run;
        clear.onclick = () => { input.value = ""; input.focus(); run(); };
        input.onkeydown = (event) => { if (event.key === "Escape") { input.value = ""; run(); input.blur(); } };
        return { box, count };
      }

      // A callout lights up only when every word in the search lands on a word
      // of its label (or its start), so "A Site" does not light "A Main" just
      // because both contain the letter "a".
      function calloutMatchesQuery(label, words) {
        const text = String(label || "").toLowerCase();
        if (!words.length || !text) return false;
        if (words.length > 1 && text.includes(words.join(" "))) return true;
        const tokens = text.split(/[^a-z0-9]+/).filter(Boolean);
        return words.every((word) => tokens.some((token) => token === word || (word.length >= 2 && token.startsWith(word))));
      }

      function filterMapCards(root, query) {
        const words = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
        const cards = [...root.querySelectorAll(":scope > article.desk-card")];
        let shown = 0;
        for (const card of cards) {
          const blob = card.dataset.search || "";
          const hit = words.every((word) => blob.includes(word));
          card.hidden = !hit;
          if (hit) shown += 1;
          for (const call of card.querySelectorAll(".call")) {
            const lit = hit && calloutMatchesQuery(call.textContent, words);
            call.classList.toggle("hit", lit);
          }
        }
        const count = root.querySelector(".map-find-count");
        if (count) count.textContent = words.length ? shown + " of " + cards.length + " maps" : (cards.length ? cards.length + " maps" : "");
        let none = root.querySelector(":scope > .map-search-none");
        if (words.length && !shown) {
          if (!none) {
            none = el("p", "empty map-search-none");
            root.append(none);
          }
          none.textContent = "No map or position matches \"" + String(query).trim() + "\".";
        } else if (none) {
          none.remove();
        }
      }

      async function paintMaps() {
        const root = document.getElementById("maps");
        if (!root) return;
        const rows = mapRows().map((row) => ({ ...row, name: mapName(row.name) }));
        if (!root.querySelector(".map-stage")) root.replaceChildren(el("div", "empty", "Loading minimaps…"));
        const api = await mapBook();
        if (tab !== "maps") return;
        const stats = {};
        for (const row of rows) stats[row.name] = row;
        const names = [];
        const seen = new Set();
        for (const row of rows) if (row.name && !seen.has(row.name)) { seen.add(row.name); names.push(row.name); }
        for (const name of Object.keys(api || {})) {
          const map = api[name];
          if (!map || !map.displayIcon || !Number(map.xMultiplier) || seen.has(name)) continue;
          seen.add(name);
          names.push(name);
        }
        const sig = names.map((name) => name + ":" + ((stats[name] && stats[name].games) || 0)).join("|") + (mapsCallouts ? "|callouts" : "");
        if (root.dataset.sig === sig && root.querySelector(".map-stage")) return;
        root.dataset.sig = sig;
        root.className = "";
        root.replaceChildren();
        if (!names.length) {
          root.append(el("div", "empty", "No minimaps loaded."));
          return;
        }
        const search = mapSearchRow("Search maps or positions, like Haven or A Site", mapsQuery, (value) => {
          mapsQuery = value;
          filterMapCards(root, value);
        });
        root.append(search.box);
        const calloutBtn = el("button", "tiny maps-callouts", mapsCallouts ? "Hide callouts" : "Show callouts");
        calloutBtn.type = "button";
        calloutBtn.setAttribute("aria-pressed", String(mapsCallouts));
        calloutBtn.onclick = () => { mapsCallouts = !mapsCallouts; paintMaps(); };
        search.box.append(calloutBtn);
        for (const name of names) {
          const map = api[name] || {};
          const row = stats[name];
          const rate = row && row.games ? Math.round((row.wins / row.games) * 100) + "%" : "—";
          const card = el("article", "desk-card");
          card.dataset.search = mapSearchBlob(name, map);
          if (!map.displayIcon) {
            card.append(el("h2", null, name));
            card.append(el("p", "sub", "No minimap for this name yet."));
            root.append(card);
            continue;
          }
          warmMap(map.displayIcon);
          const pins = mapsCallouts ? calloutPins(map) : [];
          card.append(mapFrame(map, pins, null));
          card.append(el("h2", null, name + " · " + rate));
          const sideLine = row ? ["ATK " + (row.atkW || 0) + "–" + (row.atkL || 0), "DEF " + (row.defW || 0) + "–" + (row.defL || 0)].join(" · ") : "";
          if (row) card.append(el("p", "sub", row.wins + "–" + row.losses + " · " + row.games + " saved games" + (sideLine ? " · " + sideLine : "")));
          else card.append(el("p", "sub", "No saved games on this map yet."));
          root.append(card);
        }
        filterMapCards(root, mapsQuery);
      }
      const warmedMaps = new Set();
      function warmMap(url) {
        if (!url || warmedMaps.has(url)) return;
        warmedMaps.add(url);
        const img = new Image();
        img.decoding = "async";
        img.src = url;
      }
      let mapBookPromise = null;
      function mapsFrom(data) {
        const book = {};
        for (const map of (data && data.data) || []) {
          if (!map.displayName) continue;
          book[mapName(map.displayName)] = map;
          warmMap(map.displayIcon);
        }
        return book;
      }
      function mapBook() {
        if (!mapBookPromise) {
          mapBookPromise = fetch("https://valorant-api.com/v1/maps").then((res) => res.json()).then((data) => {
            const book = mapsFrom(data);
            if (Object.keys(book).length) return book;
            throw new Error("empty");
          }).catch(() => fetch("/pack/maps.json", { cache: "no-store" }).then((res) => res.json()).then(mapsFrom).catch(() => ({})));
        }
        return mapBookPromise;
      }

      // Lineups pane: open lineupsvalorant.com for any map and agent, even
      // when Valvet isn't watching a live game.
      let lineupFilled = "";
      async function paintLineups() {
        const mapSel = document.getElementById("lineup-map");
        const agentSel = document.getElementById("lineup-agent");
        const open = document.getElementById("lineup-open");
        const note = document.getElementById("lineup-note");
        if (!mapSel || !agentSel || !open) return;
        const api = await mapBook();
        if (tab !== "lineups") return;
        const names = [];
        const seen = new Set();
        const apiNames = new Set(Object.keys(api || {}).map((n) => mapName(n)));
        for (const row of mapRows()) {
          const name = mapName(row.name);
          // Only maps the lineup source knows about (League queues such as
          // ARAM are not lineups maps).
          if (name && apiNames.size && !apiNames.has(name)) continue;
          if (name && !seen.has(name)) { seen.add(name); names.push(name); }
        }
        for (const name of Object.keys(api || {})) {
          if (name && !seen.has(name)) { seen.add(name); names.push(name); }
        }
        names.sort((a, b) => a.localeCompare(b));
        const agents = (typeof AGENTS !== "undefined" ? AGENTS : []).slice();
        const sig = names.join("|") + "#" + agents.join("|");
        if (lineupFilled !== sig) {
          const prevMap = localStorage.getItem("valvet-lineup-map") || "";
          const prevAgent = localStorage.getItem("valvet-lineup-agent") || "";
          mapSel.replaceChildren(el("option", null, "Any map"));
          mapSel.firstChild.value = "";
          for (const name of names) { const option = el("option", null, name); option.value = name; mapSel.append(option); }
          agentSel.replaceChildren(el("option", null, "Any agent"));
          agentSel.firstChild.value = "";
          for (const name of agents) { const option = el("option", null, name); option.value = name; agentSel.append(option); }
          mapSel.value = names.includes(prevMap) ? prevMap : "";
          agentSel.value = agents.includes(prevAgent) ? prevAgent : "";
          const live = (typeof latestState !== "undefined" && latestState) || null;
          const liveMap = live && live.map ? mapName(live.map) : "";
          const you = live ? (live.players || []).find((player) => player && player.you) : null;
          const liveAgent = you && you.agent && you.agent !== "Picking" && you.agent !== "Locked" ? you.agent : "";
          // With no stored pick, default to what you actually play: the live
          // agent/map when in a game, otherwise your most played ones.
          const mostPlayed = (pick) => {
            const book = new Map();
            for (const match of history || []) {
              const key = pick(match);
              if (key) book.set(key, (book.get(key) || 0) + 1);
            }
            const top = [...book.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
            return top ? top[0] : "";
          };
          const topAgent = mostPlayed((match) => {
            const you = (match.players || []).find((player) => player && player.you) || {};
            const name = you.agent && you.agent !== "Picking" && you.agent !== "Locked" ? String(you.agent) : "";
            return name;
          });
          const topMap = mostPlayed((match) => mapName(match.map || "") || "");
          // Always open on something useful: the live pick, then your most
          // played one, then a common default, so the list is never blank.
          const pickFrom = (list, wanted, preferred) => {
            for (const want of wanted) if (want && list.includes(want)) return want;
            if (preferred && list.includes(preferred)) return preferred;
            return list[0] || "";
          };
          if (!prevMap) mapSel.value = pickFrom(names, [liveMap, topMap], "Ascent");
          if (!prevAgent) agentSel.value = pickFrom(agents, [liveAgent, topAgent], "Jett");
          lineupFilled = sig;
        }
        const listEl = document.getElementById("lineup-list");
        const say = () => {
          const map = mapSel.value || "";
          const agent = agentSel.value || "";
          if (note) note.textContent = "Showing " + (agent || "all agents") + " lineups for " + (map || "all maps") + " inside Valvet.";
          return { map, agent };
        };
        const embed = (force) => {
          if (!listEl) return;
          const map = mapSel.value || "";
          const agent = agentSel.value || "";
          const pick = map + "|" + agent;
          if (!force && listEl.dataset.pick === pick) return;
          listEl.dataset.pick = pick;
          if (typeof window.valvetLineupsEmbed === "function") window.valvetLineupsEmbed(listEl, map, agent);
        };
        open.onclick = (event) => {
          event.preventDefault();
          const { map, agent } = say();
          localStorage.setItem("valvet-lineup-map", map);
          localStorage.setItem("valvet-lineup-agent", agent);
          if (typeof openLineups === "function") openLineups(map, agent);
        };
        if (!mapSel.dataset.embedBound) {
          mapSel.dataset.embedBound = "1";
          const onPick = () => {
            const { map, agent } = say();
            localStorage.setItem("valvet-lineup-map", map);
            localStorage.setItem("valvet-lineup-agent", agent);
            embed(false);
          };
          mapSel.addEventListener("change", onPick);
          agentSel.addEventListener("change", onPick);
        }
        if (note && note.textContent && !listEl.dataset.pick) say();
        embed(false);
      }
