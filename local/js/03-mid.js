      let latestState = null;
      let ownedNames = [];
      let roomPeople = [];
      let lfgPeople = [];
      let boardRates = {};
      let roomWatches = new Set();
      let roomPinged = new Set();
      let roomPing = "";
      function valvetID() {
        let id = localStorage.getItem("valvet-id");
        if (!id) {
          id = Math.random().toString(36).slice(2, 10);
          localStorage.setItem("valvet-id", id);
        }
        return id;
      }
      function valvetNick() {
        return (localStorage.getItem("valvet-nick") || (latestState && latestState.you) || "Player").trim() || "Player";
      }
      function ensureCode() {
        let code = localStorage.getItem("valvet-code") || "";
        if (!/^[A-Z0-9]{8}$/.test(code)) {
          const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
          code = "";
          for (let i = 0; i < 8; i++) code += abc[Math.floor(Math.random() * abc.length)];
          localStorage.setItem("valvet-code", code);
        }
        return code;
      }
      function loadWith() {
        try { return JSON.parse(localStorage.getItem("valvet-with") || "[]"); } catch { return []; }
      }
      function saveWith(rows) {
        localStorage.setItem("valvet-with", JSON.stringify(rows.slice(0, 30)));
      }
      function riotID() {
        const you = String((latestState && latestState.you) || "").trim();
        if (!you || you === "This PC" || you === "Waiting") return "";
        return you;
      }
      const PLAY_MODES = ["Competitive", "Unrated", "Swiftplay", "Spike Rush", "Deathmatch", "Premier", "Escalation", "Team Deathmatch", "Replication", "Custom"];
      const PLAY_ROLES = ["Duelist", "Initiator", "Controller", "Sentinel", "Flex"];
      function loadList(key) {
        try {
          const rows = JSON.parse(localStorage.getItem(key) || "[]");
          return Array.isArray(rows) ? rows.filter((row) => typeof row === "string") : [];
        } catch { return []; }
      }
      function loadModes() { return loadList("valvet-modes"); }
      function loadRoles() { return loadList("valvet-roles"); }
      function lookingOn() {
        const until = Number(localStorage.getItem("valvet-until") || 0);
        if (localStorage.getItem("valvet-looking") === "on" && until && Date.now() > until) {
          localStorage.setItem("valvet-looking", "off");
          localStorage.setItem("valvet-ready", "off");
          localStorage.removeItem("valvet-until");
          paintLooking();
          return false;
        }
        return localStorage.getItem("valvet-looking") === "on";
      }
      function paintLooking() {
        const on = localStorage.getItem("valvet-looking") === "on";
        const button = document.getElementById("look-go");
        const state = document.getElementById("look-state");
        if (button) {
          button.textContent = on ? "Take post down" : "Post to the board";
          button.classList.toggle("on", on);
        }
        if (state) state.textContent = on ? "Your post is on the board. It stays for about 12 hours, or until you take it down." : "Not posted. Write what you want, then post it to the board.";
        const status = document.getElementById("duo-status");
        if (status && !on) status.textContent = "You have not posted yet.";
      }
      function myRankTier() {
        const you = ((latestState && latestState.players) || []).find((player) => player.you);
        return rankTier(you && you.rank);
      }
      function rankTier(text) {
        const raw = String(text || "");
        for (let i = RANK_NAMES.length - 1; i >= 3; i--) if (raw.startsWith(RANK_NAMES[i])) return i;
        return 0;
      }
      function inRankRange(tier, low, high) {
        const a = tierOf(low);
        const b = tierOf(high);
        if (!a && !b) return true;
        if (!tier) return true;
        const min = a && b ? Math.min(a, b) : (a || b);
        const max = a && b ? Math.max(a, b) : (a || b);
        return tier >= min && tier <= max;
      }
      function myRiot() {
        const live = riotID().trim();
        if (live) return live;
        const posted = (lfgPeople || []).find((row) => row.id === valvetID());
        return String((posted && posted.riot) || "").trim();
      }
      function isMine(person) {
        if (!person) return false;
        if (person.id && person.id === valvetID()) return true;
        const riot = String(person.riot || "").trim().toLowerCase();
        const mine = myRiot().trim().toLowerCase();
        return riot !== "" && mine !== "" && riot === mine;
      }
      function showInFind(person) {
        if (!person || isMine(person) || !person.looking) return false;
        if (person.id === "diag" || String(person.riot || "").toLowerCase() === "diag#0000") return false;
        if (loadBlock().includes(person.id)) return false;
        const server = localStorage.getItem("valvet-filter-server") || "";
        const queue = localStorage.getItem("valvet-filter-queue") || "";
        const mode = localStorage.getItem("valvet-filter-mode") || "";
        const gender = localStorage.getItem("valvet-filter-gender") || "";
        const ageMin = Number(localStorage.getItem("valvet-filter-age-min") || 0);
        const ageMax = Number(localStorage.getItem("valvet-filter-age-max") || 0);
        if (server && person.server !== server) return false;
        if (queue && person.queue !== queue && !(person.modes || []).includes(queue)) return false;
        if (mode && !(person.modes || []).includes(mode) && person.queue !== mode) return false;
        if (gender && person.gender !== gender) return false;
        if ((ageMin || ageMax) && !person.age) return false;
        if (ageMin && person.age < ageMin) return false;
        if (ageMax && person.age > ageMax) return false;
        return true;
      }
      function loadGiven() {
        try {
          const bag = JSON.parse(localStorage.getItem("valvet-given-rates") || "{}");
          return bag && typeof bag === "object" ? bag : {};
        } catch { return {}; }
      }
      function rateFor(person) {
        const key = String((person && person.riot) || "").trim().toLowerCase();
        if (!key) return { avg: 0, n: 0 };
        return boardRates[key] || { avg: 0, n: 0 };
      }
      function boardAge() {
        const n = Math.round(Number(localStorage.getItem("valvet-age") || 0));
        if (!n || n < 16 || n > 99) return 0;
        return n;
      }
      function savedGames() {
        const rec = latestState && latestState.records;
        const n = Number(rec && rec.games) || 0;
        if (n > 0) return n;
        return (history || []).length;
      }
      function boardFacts(person) {
        const rate = rateFor(person);
        const bits = [];
        if (person.age) bits.push(person.age + " yrs");
        if (person.gender) bits.push(person.gender);
        if (person.server) bits.push(person.server);
        if (person.queue) bits.push(person.queue);
        const modes = (person.modes || []).join(", ");
        if (modes) bits.push(modes);
        const roles = (person.roles || []).join(", ");
        if (roles) bits.push(roles);
        if (person.low || person.high) bits.push((person.low || "Any") + "–" + (person.high || "Any"));
        if (person.agent) bits.push(person.agent);
        if (person.games) bits.push(person.games + " games");
        if (rate.n) bits.push(Number(rate.avg).toFixed(1) + " from " + rate.n);
        if (person.phase && person.phase !== "In menu" && person.phase !== "In client") bits.push(person.phase + (person.map ? " · " + person.map : ""));
        return bits.join(" · ");
      }
      function partyRecord(person) {
        const cut = String(person.riot || "").split("#");
        if (cut.length < 2 || !cut[1]) return "";
        let games = 0;
        let wins = 0;
        let last = "";
        for (const match of history || []) {
          const hit = (match.players || []).find((player) => String(player.name || "").toLowerCase() === cut[0].toLowerCase() && String(player.tag || "").toLowerCase() === cut[1].toLowerCase());
          if (!hit) continue;
          const won = resultOf(match);
          if (won !== true && won !== false) continue;
          games += 1;
          if (won) wins += 1;
          if (!last) last = match.map || "";
        }
        if (!games) return "No recent games together";
        return games + " together · " + wins + "–" + (games - wins) + (last ? " · last " + last : "");
      }
      function inviteText() {
        return [riotID(), loadRoles().join(", "), loadModes().join(", "), ensureCode()].filter(Boolean).join(" · ");
      }
      function paintChipList(rootId, names, key) {
        const root = document.getElementById(rootId);
        if (!root) return;
        const picked = new Set(loadList(key));
        root.replaceChildren();
        for (const name of names) {
          const button = el("button", picked.has(name) ? "on" : "", name);
          button.type = "button";
          button.onclick = () => {
            const next = new Set(loadList(key));
            if (next.has(name)) next.delete(name);
            else next.add(name);
            localStorage.setItem(key, JSON.stringify(names.filter((mode) => next.has(mode))));
            paintChipList(rootId, names, key);
            pushRoom(lookingOn());
          };
          root.append(button);
        }
      }
      function paintModes() {
        paintChipList("modes", PLAY_MODES, "valvet-modes");
        paintChipList("roles", PLAY_ROLES, "valvet-roles");
      }
      async function addByCode(raw) {
        const code = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
        if (code.length < 4 || code === ensureCode()) return;
        let person = null;
        try {
          const rows = (await (await fetch("/api/room?code=" + encodeURIComponent(code), { cache: "no-store" })).json()).people || [];
          person = rows.find((row) => row.id && row.id !== valvetID() && row.room === code) || rows.find((row) => row.id && row.id !== valvetID());
        } catch {}
        addWith(person || { id: "code:" + code, nick: code, room: code, riot: "" });
      }
      function addWith(person) {
        if (!person || !person.id || !person.room || person.id === valvetID()) return;
        const rows = loadWith().filter((row) => row.id !== person.id);
        rows.push({ id: person.id, nick: person.riot || person.nick || "Player", room: person.room });
        saveWith(rows);
        refreshRoom();
        pushRoom(lookingOn());
      }
      function dropWith(id) {
        saveWith(loadWith().filter((row) => row.id !== id));
        refreshRoom();
      }
      function roomHit(player) {
        if (!player || player.you) return false;
        const full = ((player.name || "") + (player.tag ? "#" + player.tag : "")).toLowerCase();
        const name = String(player.name || "").toLowerCase();
        return roomWatches.has(full) || (name && roomWatches.has(name));
      }
      function syncRoomHits(data) {
        for (const player of (data && data.players) || []) {
          if (!roomHit(player)) continue;
          const key = ((player.name || "") + "#" + (player.tag || "")).toLowerCase();
          if (roomPinged.has(key)) continue;
          roomPinged.add(key);
          roomPing = (player.name || "Player") + (player.tag ? "#" + player.tag : "");
          if (!quietNow()) playPack();
        }
      }
      function loadBlock() {
        try {
          const rows = JSON.parse(localStorage.getItem("valvet-block") || "[]");
          return Array.isArray(rows) ? rows : [];
        } catch { return []; }
      }
      function blockPerson(id) {
        const rows = loadBlock().filter((row) => row !== id);
        rows.push(id);
        localStorage.setItem("valvet-block", JSON.stringify(rows.slice(-80)));
        refreshRoom();
      }
      function myParty() {
        const party = (latestState && latestState.party) || [];
        const me = party.find((person) => person.you) || {};
        const size = Number(me.partySize || party.length || 1) || 1;
        const max = Number(me.maxParty || 5) || 5;
        return { size, max, full: size >= max && max > 1 };
      }
      const duoSeen = new Map();
      function paintPeople(root, rows, empty, mode) {
        if (!root) return;
        root.className = rows.length ? "duo-list" : "duo-list empty";
        root.replaceChildren();
        if (!rows.length) {
          root.textContent = empty;
          return;
        }
        const added = new Set(loadWith().map((row) => row.id));
        for (const person of rows) {
          const board = mode === "board";
          const changed = duoSeen.has(person.id) && duoSeen.get(person.id) !== ((person.ready ? "1" : "0") + "|" + (person.score || ""));
          duoSeen.set(person.id, (person.ready ? "1" : "0") + "|" + (person.score || ""));
          const row = el("div", "duo-person" + (board ? " board" : "") + (person.ready ? " ready" : "") + (person.full ? " full" : "") + (changed ? " pulse" : ""));
          const left = el("div");
          const top = el("div", "duo-top");
          top.append(el("b", null, person.riot || person.nick || "Player"));
          if (person.ready) top.append(el("span", "pill", "Ready"));
          if (!board && person.full) top.append(el("span", "pill", "Full party"));
          else if (!board && person.party) top.append(el("span", "pill", person.party));
          if (person.rank) top.append(el("span", "pill", person.rank));
          left.append(top);
          if (board) {
            if (person.note) left.append(el("div", "sub", person.note));
            const facts = boardFacts(person);
            if (facts) left.append(el("div", "sub", facts));
            const together = partyRecord(person);
            if (together && together.indexOf("together") !== -1) left.append(el("div", "sub", together));
            if (String(person.riot || "").includes("#") && !isMine(person)) {
              const given = Number(loadGiven()[String(person.riot).toLowerCase()] || 0);
              const stars = el("div", "rate-row");
              for (let n = 1; n <= 5; n++) {
                const star = el("button", "tiny" + (given === n ? " on" : ""), String(n));
                star.type = "button";
                star.title = "Rate after you played with them";
                star.onclick = () => ratePerson(person, n);
                stars.append(star);
              }
              left.append(stars);
            }
          } else {
            const facts = [person.agent, (person.roles || []).join(" "), (person.modes || []).join(" "), person.server, person.phase, person.map, person.score].filter(Boolean).join(" · ");
            if (facts) left.append(el("div", "sub", facts));
          }
          if (person.discord) {
            const chip = el("button", "pill discord", person.discord);
            chip.type = "button";
            chip.onclick = () => navigator.clipboard.writeText(person.discord).catch(() => {});
            left.append(chip);
          }
          if (mode === "drop") {
            const record = partyRecord(person);
            if (record) left.append(el("div", "sub", record));
          }
          row.append(left);
          const actions = el("div");
          if ((mode === "add" || mode === "board") && !person.full && !added.has(person.id)) {
            const button = el("button", "tiny", "Add");
            button.type = "button";
            button.onclick = () => addWith(person);
            actions.append(button);
          }
          if (mode === "add" || mode === "board") {
            const block = el("button", "tiny", "Block");
            block.type = "button";
            block.onclick = () => blockPerson(person.id);
            actions.append(block);
          }
          if (mode === "drop") {
            const button = el("button", "tiny", "Remove");
            button.type = "button";
            button.onclick = () => dropWith(person.id);
            actions.append(button);
          }
          if (actions.childElementCount) row.append(actions);
          root.append(row);
        }
      }
      function paintRoom() {
        const code = ensureCode();
        const node = document.getElementById("my-code");
        if (node) node.textContent = node.dataset.open === "1" ? code : "········";
        const other = document.getElementById("my-code-2");
        if (other) other.textContent = code;
        const hero = document.getElementById("duo-you");
        if (hero) {
          const riot = riotID();
          const bits = [riot || "Open Valorant once to show your Riot ID"];
          if (lookingOn()) bits.push("posted");
          if (localStorage.getItem("valvet-share-discord") === "on" && localStorage.getItem("valvet-discord-name")) bits.push("Discord on the post");
          hero.textContent = bits.join(" · ");
        }
        const mine = valvetID();
        const live = roomPeople.filter((person) => person.id !== mine);
        const others = loadWith().map((row) => live.find((person) => person.id === row.id || person.room === row.room) || { id: row.id, nick: row.nick, room: row.room, phase: "Offline" });
        paintPeople(document.getElementById("room-people"), others, "Nobody added yet.", "drop");
        const phase = (latestState && latestState.phase) || "";
        const duo = others.filter((person) => person.phase && person.phase === phase && phase !== "In menu" && phase !== "In client");
        const duoRoot = document.getElementById("room-duo");
        if (duoRoot) {
          duoRoot.className = duo.length ? "" : "empty";
          duoRoot.textContent = duo.length ? duo.map((person) => person.nick + " is also " + person.phase).join(" · ") : "Nobody you added is queueing with you yet.";
        }
        const mineWish = new Set(loadWish().map((name) => name.toLowerCase()));
        const owned = new Set(ownedNames.map((name) => name.toLowerCase()));
        const lines = [];
        for (const person of others) {
          for (const name of person.wish || []) {
            if (!mineWish.has(name.toLowerCase())) continue;
            const bits = [name, person.nick];
            if (owned.has(name.toLowerCase())) bits.push("you own it");
            if ((person.owned || []).some((item) => item.toLowerCase() === name.toLowerCase())) bits.push("they own it");
            lines.push(bits.join(" · "));
          }
        }
        const wishRoot = document.getElementById("room-wishes");
        if (wishRoot) {
          wishRoot.className = lines.length ? "duo-list" : "duo-list empty";
          wishRoot.replaceChildren();
          if (!lines.length) wishRoot.textContent = "Wishes you and someone you added both want show up here.";
          else for (const line of lines) wishRoot.append(el("div", "room-card", line));
        }
        const status = document.getElementById("duo-status");
        if (status) {
          const mine = lfgPeople.find((person) => person.id === valvetID());
          if (!lookingOn()) status.textContent = "You have not posted yet.";
          else if (roomPostOk === false) status.textContent = "The board rejected the last post. Leave this open. Valvet tries again.";
          else if (mine) status.textContent = "Your post is on the board.";
          else status.textContent = "Posted. Waiting for the board to show it.";
        }
        paintPeople(document.getElementById("room-lfg"), lfgPeople.filter(showInFind), "Nobody has posted yet.", "board");
        paintLeaders();
        const watches = new Set();
        for (const person of others) for (const name of person.watch || []) watches.add(String(name).toLowerCase());
        roomWatches = watches;
      }
      function paintLeaders() {
        const root = document.getElementById("room-leaders");
        if (!root) return;
        const rows = lfgPeople.filter((person) => person.looking).map((person) => {
          const rate = rateFor(person);
          return { person, avg: Number(rate.avg) || 0, n: Number(rate.n) || 0, games: Number(person.games) || 0 };
        }).filter((row) => row.n > 0 && row.avg >= 4).sort((a, b) => b.games - a.games || b.avg - a.avg || String(a.person.riot || a.person.nick || "").localeCompare(String(b.person.riot || b.person.nick || "")));
        root.className = rows.length ? "duo-list" : "duo-list empty";
        root.replaceChildren();
        if (!rows.length) {
          root.textContent = "No one with a 4 or 5 average is on the board yet.";
          return;
        }
        rows.forEach((row, index) => {
          const line = el("div", "duo-person board");
          const left = el("div");
          left.append(el("b", null, (index + 1) + ". " + (row.person.riot || row.person.nick || "Player")));
          left.append(el("div", "sub", row.games + " games · " + row.avg.toFixed(1) + " from " + row.n + (row.n === 1 ? " rating" : " ratings")));
          line.append(left);
          root.append(line);
        });
      }
      async function ratePerson(person, stars) {
        if (isMine(person)) return;
        const target = String(person.riot || "").trim();
        if (!target.includes("#")) return;
        const bag = loadGiven();
        bag[target.toLowerCase()] = stars;
        localStorage.setItem("valvet-given-rates", JSON.stringify(bag));
        paintRoom();
        try {
          await fetch("/api/rate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from: valvetID(), riot: myRiot(), target, stars }) });
        } catch {}
        lastRatePush = Date.now();
        refreshRoom(true);
      }
      async function refreshRoom() {
        return;
      }
      let roomPostOk = null;
      let roomWasLive = false;
      let lastPrivateAt = 0;
      let lastPrivateSig = "";
      let lastBoardAt = 0;
      let lastBoardSig = "";
      let lastRatePush = 0;
      async function sendRoom(person) {
        try {
          const res = await fetch("/api/room", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(person) });
          if (!res.ok) return false;
          const data = await res.json();
          return !!data.ok;
        } catch {
          return false;
        }
      }
      function currentPerson(looking) {
        const state = latestState || {};
        const you = (state.players || []).find((player) => player.you);
        return {
          id: valvetID(),
          nick: valvetNick(),
          game: "valorant",
          phase: state.phase || "In menu",
          map: state.map || "",
          mode: state.mode || "",
          score: state.score1 != null && state.score2 != null ? state.score1 + "-" + state.score2 : "",
          rank: localStorage.getItem("valvet-hide-rank") === "on" ? "" : ((you && you.rank) || ""),
          riot: riotID(),
          agent: localStorage.getItem("valvet-agent") || "",
          party: myParty().size + "/" + myParty().max,
          full: myParty().full,
          ready: false,
          looking: !!looking,
          board: true,
          room: ensureCode(),
          modes: loadModes(),
          roles: loadRoles(),
          server: localStorage.getItem("valvet-server") || "",
          low: localStorage.getItem("valvet-rank-low") || "",
          high: localStorage.getItem("valvet-rank-high") || "",
          discord: localStorage.getItem("valvet-share-discord") === "on" ? (localStorage.getItem("valvet-discord-name") || "") : "",
          until: Number(localStorage.getItem("valvet-until") || 0),
          wish: loadWish().slice(0, 8),
          watch: (watch || []).map((item) => item.name + "#" + item.tag).slice(0, 8),
          owned: [],
          ping: "",
          age: boardAge(),
          gender: localStorage.getItem("valvet-gender") || "",
          note: localStorage.getItem("valvet-note") || "",
          queue: localStorage.getItem("valvet-queue") || "",
          games: savedGames(),
        };
      }
      async function pushRates(force) {
        const bag = loadGiven();
        const keys = Object.keys(bag);
        if (!keys.length) return;
        const now = Date.now();
        if (!force && now - lastRatePush < 20 * 60 * 1000) return;
        lastRatePush = now;
        const mine = myRiot().trim().toLowerCase();
        for (const target of keys) {
          const stars = Number(bag[target]);
          if (!stars) continue;
          if (mine && target.toLowerCase() === mine) continue;
          await fetch("/api/rate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from: valvetID(), riot: myRiot(), target, stars }) }).catch(() => {});
        }
      }
      async function pushRoom(force) {
        const posted = lookingOn();
        const sharing = loadWith().length > 0;
        if (!posted && !sharing && !roomWasLive && !force) return;
        const person = currentPerson(posted);
        const now = Date.now();
        const privateSig = [person.phase, person.map, person.score, person.riot, person.party].join("|");
        let doPrivate = sharing || roomWasLive;
        if (doPrivate && !force && privateSig === lastPrivateSig && now - lastPrivateAt < 4 * 60 * 1000) doPrivate = false;
        if (doPrivate && !force && now - lastPrivateAt < 15000) doPrivate = false;
        if (!doPrivate) return;
        if (posted || sharing) {
          if (!localStorage.getItem("valvet-room-consent")) {
            const ok = await appAsk("Post your room card?", [
              "Valvet shares your room card through ntfy.sh, a public message relay.",
              "The channel name comes from your room code, so anyone who knows or guesses that code could read what is posted: Riot ID, Discord name, rank range, party size and notes.",
              "Do not share your room code publicly.",
            ], "Post my card", "Cancel");
            if (!ok) return;
            localStorage.setItem("valvet-room-consent", "on");
          }
        }
        lastPrivateAt = now;
        lastPrivateSig = privateSig;
        const quiet = { ...person, looking: false, board: false, note: "", age: 0, gender: "", ping: "" };
        await sendRoom(quiet);
        for (const friend of loadWith()) {
          if (!friend.room || friend.room === person.room) continue;
          await sendRoom({ ...quiet, room: friend.room });
        }
        roomWasLive = posted || sharing;
        paintRoom();
      }
      async function loadPatches(live) {
        const root = document.getElementById("patches");
        const key = "valvet-cache-patches";
        const saved = readJSON(key);
        const ok = Array.isArray(saved) && saved.length;
        if (ok && !(root.dataset.ready === "1" && root.childElementCount)) {
          paintPatchList(saved);
          root.dataset.ready = "1";
        } else if (ok) {
          const label = root.querySelector(".saved-bar span");
          if (label) label.textContent = savedAgo("valvet-cache-patches") || "Not saved yet";
        } else if (!ok) {
          root.className = "";
          root.replaceChildren(el("div", "empty", "Loading patch notes…"));
        }
        const force = live === "force";
        const need = force || !ok || !cacheFresh(key, 24 * 60 * 60 * 1000);
        if (!need) return;
        try {
          const data = await (await fetch("/api/patches", { cache: "no-store" })).json();
          const notes = data.notes || [];
          if (!notes.length) {
            if (!ok) root.replaceChildren(el("div", "empty", data.error || "No patch notes yet."));
            return;
          }
          writeJSON(key, notes);
          stampCache(key);
          if (force || JSON.stringify(saved) !== JSON.stringify(notes)) {
            paintPatchList(notes);
            root.dataset.ready = "1";
          }
        } catch {
          if (!ok) root.replaceChildren(el("div", "empty", "Couldn't load patch notes."));
        }
      }
      let patchMine = false;
      function paintPatchList(notes) {
        const root = document.getElementById("patches");
        const allNotes = notes || [];
        const newest = allNotes[0] || {};
        markFresh("patches", [newest.title, newest.date, newest.id].filter(Boolean).join("|"));
        root.className = "";
        root.replaceChildren();
        savedBar(root, "valvet-cache-patches", () => loadPatches("force"));
        const bar = el("div", "modes");
        const lolMode = typeof window.valvetIsLol === "function" && window.valvetIsLol();
        const pickNames = lolMode ? ((typeof window.valvetChampionNames === "function" && window.valvetChampionNames()) || []) : Object.keys(AGENT_LIGHT);
        const all = el("button", patchMine ? "" : "on", "All");
        const mine = el("button", patchMine ? "on" : "", lolMode ? "My champions" : "My agents");
        all.type = "button";
        mine.type = "button";
        all.onclick = () => { patchMine = false; paintPatchList(allNotes); };
        mine.onclick = () => { patchMine = true; paintPatchList(allNotes); };
        bar.append(all, mine);
        root.append(bar);
        const agents = myAgentList();
        if (patchMine) {
          const pick = el("div", "agent-picks");
          const chosen = new Set(agents);
          for (const name of pickNames) {
            const button = el("button", chosen.has(name) ? "on" : "", name);
            button.type = "button";
            button.onclick = () => {
              const next = new Set(myAgentList());
              if (next.has(name)) next.delete(name);
              else next.add(name);
              writeJSON("valvet-my-agents", [...next]);
              paintPatchList(allNotes);
            };
            pick.append(button);
          }
          root.append(pick);
        }
        const rows = patchMine ? allNotes.filter((note) => agents.some((name) => String((note.title || "") + " " + (note.blurb || "") + " " + (note.body || "")).toLowerCase().includes(name.toLowerCase()))) : allNotes;
        root.append(el("h2", null, (patchMine ? (lolMode ? "Your champions · " : "Your agents · ") : "Patch notes · ") + rows.length));
        if (patchMine && !agents.length) {
          root.append(el("div", "empty", lolMode ? "Pick the champions you play." : "Pick the agents you play."));
          return;
        }
        if (!rows.length) {
          root.append(el("div", "empty", "No patch notes for those agents."));
          return;
        }
        const grid = el("div", "patch-grid");
        for (const note of rows) {
          const card = el("button", "patch-card");
          card.type = "button";
          if (note.image) {
            const img = document.createElement("img");
            img.alt = "";
            img.src = note.image;
            card.append(img);
          }
          const body = el("div");
          body.append(el("div", "eyebrow", note.date || "Patch"));
          body.append(el("b", null, note.title || "Patch notes"));
          if (note.blurb) body.append(el("div", "sub", note.blurb));
          card.append(body);
          card.onclick = () => openPatch(note);
          grid.append(card);
        }
        root.append(grid);
      }
      async function openPatch(note) {
        const root = document.getElementById("patches");
        root.className = "";
        root.replaceChildren(el("div", "empty", "Loading " + (note.title || "patch") + "…"));
        try {
          const data = await (await fetch("/api/patch?path=" + encodeURIComponent(note.path || ""), { cache: "no-store" })).json();
          root.replaceChildren();
          const top = el("div", "patch-top");
          const back = el("button", "tiny", "All patches");
          back.type = "button";
          back.onclick = () => { root.dataset.ready = ""; loadPatches(true); };
          const noteURL = note.url || ("https://playvalorant.com" + note.path);
          const link = el("button", "tiny", note.url ? "Open on leagueoflegends.com" : "Open on playvalorant.com");
          link.type = "button";
          link.onclick = () => fetch("/api/open?url=" + encodeURIComponent(noteURL)).catch(() => {});
          top.append(back, link);
          root.append(top);
          const read = el("div", "patch-read");
          read.append(el("div", "eyebrow", note.date || ""));
          read.append(el("h2", null, data.title || note.title || "Patch notes"));
          const text = data.body || data.error || note.blurb || "";
          for (const line of String(text).split("\n")) {
            const clean = line.trim();
            if (!clean) continue;
            if (clean.startsWith("§")) read.append(el("h3", null, clean.replace(/^§\s*/, "")));
            else if (clean.startsWith("•")) read.append(el("p", "bullet", clean));
            else read.append(el("p", null, clean));
          }
          root.append(read);
        } catch {
          root.replaceChildren(el("div", "empty", "Couldn't open that patch."));
        }
      }
      function sportCard(item, live) {
        const card = el("article", "sport-card");
        if (item.icon) {
          const img = document.createElement("img");
          img.alt = "";
          img.loading = "lazy";
          img.decoding = "async";
          img.onerror = () => img.remove();
          img.src = item.icon;
          card.append(img);
        }
        const body = el("div");
        body.append(el("b", null, item.name || "Bundle"));
        const price = el("div", "price");
        if (live) {
          if (item.was && item.was !== item.price) price.append(el("s", null, item.was + " VP"));
          price.append(document.createTextNode((item.price || "—") + (item.price ? " VP" : "")));
          if (item.left) price.append(document.createTextNode(" · " + item.left));
        } else price.textContent = "Not in the store";
        body.append(price);
        if (live && item.offer && item.price) {
          const buy = el("button", "tiny", "Buy");
          buy.type = "button";
          buy.onclick = async () => {
            if (buy.dataset.arm !== "1") { buy.dataset.arm = "1"; buy.textContent = "Confirm"; return; }
            buy.textContent = "Buying…";
            try {
              const data = await (await fetch("/api/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ offer: item.offer, price: item.price, currency: "VP" }) })).json();
              buy.textContent = data.error || "Owned";
              if (!data.error) rememberOwned(item.name);
            } catch { buy.textContent = "Failed"; }
          };
          body.append(buy);
        }
        card.append(body);
        card.onclick = async (event) => {
          if (event.target.closest("button")) return;
          const open = card.querySelector(".items");
          if (open) { open.remove(); return; }
          const list = el("div", "items");
          list.append(el("div", "sub", "Loading what's inside…"));
          body.append(list);
          let pieces = item.items || [];
          if (pieces.length < 2) {
            try {
              const data = await (await fetch("/api/esports/items?name=" + encodeURIComponent(item.name || ""), { cache: "no-store" })).json();
              if ((data.items || []).length) pieces = data.items;
            } catch {}
          }
          list.replaceChildren();
          if (item.desc) list.append(el("p", "sub", item.desc));
          if (!pieces.length) list.append(el("div", "sub", "No item list for this one yet."));
          for (const piece of pieces) list.append(el("div", "sub", [piece.currency, piece.name || "Item"].filter(Boolean).join(" · ")));
        };
        return card;
      }
      let esportCache = null;
      function esportKey(data) {
        if (!data) return "";
        const offers = (data.offers || []).map((item) => (item.name || "") + ":" + (item.price || 0) + ":" + (item.offer || "")).join(",");
        const catalog = (data.catalog || []).map((item) => (item.name || "") + ":" + (item.icon || "")).join(",");
        const events = (data.events || []).map((item) => (item.name || "") + ":" + (item.status || "") + ":" + (item.image || "")).join(",");
        return offers + "|" + catalog + "|" + events;
      }
      async function loadEsports(live) {
        const pane = document.getElementById("pane-esports");
        if (live !== "force" && (tabHidden("esports") || !pane || pane.hidden)) return;
        const root = document.getElementById("esports");
        const key = "valvet-cache-esports";
        if (!esportCache) {
          const saved = readJSON(key);
          if (saved && ((saved.events || []).length || (saved.offers || []).length || (saved.catalog || []).length)) esportCache = saved;
        }
        const ok = !!(esportCache && ((esportCache.events || []).length || (esportCache.offers || []).length || (esportCache.catalog || []).length));
        if (ok && root.dataset.sig !== esportKey(esportCache)) paintEsports(esportCache);
        else if (ok) {
          const label = root.querySelector(".saved-bar span");
          if (label) label.textContent = savedAgo("valvet-cache-esports") || "Not saved yet";
        } else if (!ok && !root.querySelector(".sport-card, .event-card")) {
          root.className = "";
          root.replaceChildren(el("div", "empty", "Loading the esports store…"));
        }
        const force = live === "force";
        const cachedEvents = (esportCache && esportCache.events) || [];
        const missingArt = ok && cachedEvents.length > 0 && !cachedEvents.some((event) => /^\/api\/art\?/.test(String((event && event.image) || "")));
        const need = force || !ok || missingArt || !cacheFresh(key, 6 * 60 * 60 * 1000);
        if (!need) return;
        if (root.dataset.fetching === "1") return;
        root.dataset.fetching = "1";
        try {
          const data = await (await fetch("/api/esports", { cache: "no-store" })).json();
          const next = esportKey(data);
          const prev = esportKey(esportCache);
          if ((data.catalog || []).length || (data.offers || []).length || (data.events || []).length) {
            esportCache = data;
            const slim = {
              offers: data.offers || [],
              events: data.events || [],
              catalog: (data.catalog || []).map((item) => ({ name: item.name, icon: item.icon })),
            };
            writeJSON(key, slim);
            stampCache(key);
          }
          if ((force || (next && next !== prev)) && ((data.catalog || []).length || (data.offers || []).length || (data.events || []).length)) paintEsports(data);
          else if (!esportCache) root.replaceChildren(el("div", "empty", data.error || "Events load from the web. Check your connection and try again."));
        } catch {
          if (!esportCache) root.replaceChildren(el("div", "empty", "Events load from the web. Check your connection and try again."));
        } finally {
          root.dataset.fetching = "";
        }
      }
      function paintEsports(data) {
        const root = document.getElementById("esports");
        root.className = "";
        const offers = data.offers || [];
        const catalog = data.catalog || [];
        root.replaceChildren();
        savedBar(root, "valvet-cache-esports", () => loadEsports("force"));
          const events = (data.events || []).filter((event) => {
            const s = String(event.status || "").toLowerCase();
            if (!s || /inactive|complet|finish|cancel|past/.test(s)) return false;
            return /ongo|live|upcom|soon|progress|running/.test(s) || s === "active" || s === "not started";
          });
          if (events.length) {
            root.append(el("h2", null, "Events"));
            const row = el("div", "event-row");
            const prev = el("button", "event-arrow", "‹");
            const next = el("button", "event-arrow", "›");
            prev.type = "button";
            next.type = "button";
            prev.setAttribute("aria-label", "Previous");
            next.setAttribute("aria-label", "Next");
            const frame = el("div", "event-window");
            const rail = el("div", "event-rail");
            const liveNow = (status) => {
              const s = String(status || "").toLowerCase();
              return /ongo|live|progress|running/.test(s) || s === "active";
            };
            for (const event of events) {
              const card = el("article", "event-card");
              if (event.image) {
                const img = document.createElement("img");
                img.alt = "";
                img.loading = "lazy";
                img.decoding = "async";
                img.onerror = () => img.remove();
                img.src = event.image;
                card.append(img);
              }
              const box = el("div");
              if (liveNow(event.status)) box.append(el("div", "live-pip", "Live"));
              else if (event.dates) box.append(el("div", "date-chip", event.dates));
              box.append(el("b", null, event.name));
              card.append(box);
              if (event.url) {
                card.onclick = () => fetch("/api/open?url=" + encodeURIComponent(event.url)).catch(() => {});
              }
              rail.append(card);
            }
            frame.append(rail);
            row.append(prev, frame, next);
            let index = 0;
            const step = () => {
              const width = frame.clientWidth || 1;
              const card = 272;
              const visible = Math.max(1, Math.floor((width + 12) / card));
              const max = Math.max(0, events.length - visible);
              index = Math.max(0, Math.min(index, max));
              rail.style.transform = "translateX(" + (-index * card) + "px)";
              prev.disabled = index <= 0;
              next.disabled = index >= max;
            };
            prev.onclick = () => { index -= 1; step(); };
            next.onclick = () => { index += 1; step(); };
            root.append(row);
            requestAnimationFrame(step);
          } else {
            root.append(el("h2", null, "Events"));
            root.append(el("div", "empty", "No active or upcoming events."));
          }
          const lolOnly = typeof window.valvetIsLol === "function" && window.valvetIsLol();
          if (lolOnly && !offers.length && !catalog.length) {
            if (!events.length) root.append(el("div", "empty", "No esports news right now."));
            root.dataset.sig = esportKey(data);
            return;
          }
          root.append(el("h2", null, "In the store"));
          root.append(el("p", "sub", "Team capsules and esports bundles you can buy right now."));
          if (!offers.length) root.append(el("div", "empty", "Nothing is for sale in the esports store right now."));
          else {
            const grid = el("div", "sport-grid");
            for (const item of offers) grid.append(sportCard(item, true));
            root.append(grid);
          }
          root.append(el("h2", null, "All esports bundles"));
          const search = document.createElement("input");
          search.className = "wish-search";
          search.placeholder = "Search teams";
          const grid = el("div", "sport-grid");
          let shown = 24;
          const paint = () => {
            const q = search.value.trim().toLowerCase();
            grid.replaceChildren();
            const rows = catalog.filter((item) => !q || String(item.name || "").toLowerCase().includes(q));
            if (!rows.length) {
              grid.append(el("div", "empty", catalog.length ? "No bundle matches." : "The esports list hasn't loaded."));
              return;
            }
            const limit = Math.min(rows.length, q ? Math.max(shown, 48) : shown);
            for (const item of rows.slice(0, limit)) grid.append(sportCard(item, false));
            if (rows.length > limit) {
              const more = el("button", "tiny solid sport-more", "Show more");
              more.type = "button";
              more.onclick = (event) => { event.preventDefault(); event.stopPropagation(); shown += 24; paint(); };
              grid.append(more);
            }
          };
          search.oninput = () => { shown = 24; paint(); };
          root.append(search, grid);
          paint();
          if (typeof gapsEsportsExtras === "function") gapsTry(() => gapsEsportsExtras(root, data));
          root.dataset.sig = esportKey(data);
      }
      const BIG_NOTES = new Set(["1.7.13", "1.7.22", "1.7.28", "1.7.42", "1.8.0"]);
      function visibleNotes() {
        const seen = new Set();
        const out = [];
        for (const note of [...APP_NOTES.slice(0, 5), ...APP_NOTES.filter((row) => row.big || BIG_NOTES.has(row.ver))]) {
          if (!note || seen.has(note.ver)) continue;
          seen.add(note.ver);
          out.push(note);
        }
        return out;
      }
      const ROLE_COLOR = { Duelist: "#ff5a6a", Initiator: "#5ec8ff", Controller: "#c9a6ff", Sentinel: "#3dce86" };
      const NOTES_VER = "__VALVET__";
      const APP_NOTES = [
        { ver: "1.10.82", title: "Lolvet sidebar, League ranks and Riot presence", lines: [
          "Lolvet's sidebar follows Valvet's grouped navigation, with independent League page preferences.",
          "League Live now shows player ranks and live party groups.",
          "League friend cards reflect the Riot Client's current Online or In game status and game mode, including ARAM: Mayhem, Arena, and TFT modes when available. Timestamped saved data remains the fallback when fresh Riot presence is unavailable.",
        ] },
        { ver: "1.10.81", title: "LOLVET Collection header card back to the original look with the whole picture", lines: [
          "LOLVET Collection: the header card is back to its original card look, with the picked skin shown whole on the right instead of cropped and no blurred backdrop card.",
        ] },
        { ver: "1.10.80", title: "LOLVET Builds fit one screen, League friends show mode and party size", lines: [
          "LOLVET Builds: full builds with many item sets, situational items and augments stay on one screen without scrolling, from 1280x720 laptops to 1080p.",
          "League friends show their game mode and party size (2/5) on friend cards in Valvet and LOLVET, like Valorant friends do.",
          "LOLVET Profile header keeps the original identity look with the saved background splash shown whole beside it instead of cropped.",
        ] },
        { ver: "1.10.79", title: "TFT and League In game from packedData, full Collection header art", lines: [
          "League and TFT friends in game show In game with their queue (TFT, TFT Ranked, Ranked Solo, ...) even when Riot's private presence only has their rank; the match state is read from the packedData presence blob.",
          "Friend presence report now decodes packedData per presence.",
          "Lolvet Collection header card shows the picked skin large and uncropped on the right with a blurred copy of the art filling the card.",
        ] },
        { ver: "1.10.78", title: "Friend presence report in Developer settings and a fitted Collection header skin", lines: [
          "Settings > Developer has a Friend presence report button: run it while friends are in a game and it saves a file with the raw Riot and League friend data next to what Valvet and Lolvet show.",
          "Lolvet Collection shows the whole picked skin on the Collection header card instead of cropping it.",
          "The website writes Lolvet with only the first letter capital, matching Valvet.",
        ] },
        { ver: "1.10.77", title: "League friends show In game again, and Collection header picks work", lines: [
          "League friends in a match now show \"In game\" in both Valvet and LOLVET, including when the Riot Client labels the League row with an unexpected product name.",
          "The League client friend list is read through both the v1 and v2 endpoints and LOLVET uses the same League overlay as Valvet for party and friend cards.",
          "LOLVET Collection: clicking any owned skin picture sets it as the Collection header card background and remembers it.",
        ] },
        { ver: "1.10.76", title: "League friends show In game again, a cleaner Collection and one-screen builds", lines: [
          "League friends now show \"In game\" even when the Riot Client also lists a Valorant row that is only online, and the friend list no longer goes blank when the League client is slow to answer.",
          "LOLVET Collection: clicking an owned skin sets it as the header card background and remembers it; chromas are gone from the Collection.",
          "LOLVET Builds fits each mode on one screen with items and recommended augments, and the ARAM bench shows champion portraits instead of text pills.",
          "LOLVET Live shows the team kill score and keeps it updating during a game; the developer simulations were tidied up so the Live board and champion select no longer overlap or clip.",
        ] },
        { ver: "1.10.75", title: "Pick your games on first open, a new link picture and a rebuilt League Collection", lines: [
          "First open now asks which games you play — Valorant and League of Legends, one slider each — before the tutorial. Pick just one and the other disappears from the app; change it any time in Settings → Look → Change games.",
          "LOLVET Collection: owned skins, emotes, ward skins and chromas are left/right rail carousels (no more champions list at the bottom), the search box filters inside them, and clicking an owned skin or chroma opens every skin for that champion.",
          "LOLVET chromas load again: emotes, wards and chromas are read in parallel with a longer budget on the collection read.",
          "LOLVET Builds puts ARAM Mayhem in two columns with recommended augments above the items so the whole build fits on one screen.",
          "League friends in an active game show \"In game\" and their mode, \"last together\" uses the right game's history, the scrollbar can be dragged after it fades, and links to the site now preview a Valvet lobby board card.",
        ] },
        { ver: "1.10.74", title: "League Live ranks, pictures, profile and Mayhem builds", lines: [
          "League Live shows friend ranks and icons again, tags premade groups (Party A/B) in live and champ-select games, and keeps the lobby tidy with several friends in it.",
          "League pictures fall back to the public CommunityDragon mirror and stay cached on disk when the client cannot serve them.",
          "LOLVET Profile gets a League hero with your summoner icon and saved background skin; last-played in LOLVET now follows League history.",
          "ARAM Mayhem builds hide runes and show recommended augments first, with a toggle for the full list, tier filters and search.",
          "LOLVET Collection puts owned items first in collapsible groups, and Valvet Find's \"0 logins\" pill is now \"Free · no account needed\".",
        ] },
        { ver: "1.10.73", title: "Collection pictures, can-leave hint, ARAM bench, Find polish", lines: [
          "LOLVET Collection now loads champion portraits, skin tiles, chromas, emotes and ward skins, with a letter tile only when a picture is missing.",
          "Pick helper tells you when you can leave without losing LP outside ranked, and ARAM / ARAM: Mayhem live games show the bench above the players.",
          "Valvet Find no longer pins the promo bar or header over the board, and refreshes patch cards in place so an open report panel and your scroll position stay put.",
          "Sidebar and presence polish: the same sidebar in Valvet and LOLVET with keyboard navigation, and friend states that update reliably.",
        ] },
        { ver: "1.10.72", title: "Find tab, offline loadout art, League pages", lines: [
          "Find is now a tab in Valvet and LOLVET: read and post party cards on the public Valvet Find board without leaving the app.",
          "Loadout champion icons, skin tiles, ward skins, emotes and chromas stay available with the League client closed.",
          "LOLVET drops the Game tab and Clutches, rebuilds the Profile page, adds Sessions, rank benchmark tiles and refreshed queue cards.",
          "Five more LOLVET simulators in Settings -> Developer: ranked Rift, Arena, reconnecting, new account and high-rank climb.",
        ] },
        { ver: "1.10.71", title: "LOLVET Live: online vs in game, ranks, tighter layout", lines: [
          "League friends who are in a game look different from friends who are just online: gold pill for in game, blue queue, violet champ select, green lobby, grey online.",
          "The League live board shows each player's rank, your party tags and a team average from League data only.",
          "LOLVET's idle Live tab no longer scrolls: smaller wait card, party strip and friend cards, with the friends list scrolling only when it has to.",
          "ARAM: Mayhem builds appear next to the augments, with a picker when more than one build exists.",
        ] },
        { ver: "1.10.70", title: "LOLVET card art and sidebar", lines: [
          "League friends in LOLVET show their real player card or summoner icon, not the blue League logo tile.",
          "LOLVET's sidebar now uses Valvet's tab size, spacing and rows, with no inner scrollbar.",
        ] },
        { ver: "1.10.69", title: "LOLVET Watch is Valvet's Watch, Live order fix", lines: [
          "LOLVET Watch reads Valvet's own saved Watch list, so both modes show and edit the same players.",
          "Last map hits match too; Activity keeps League Points and leaves out the Store wishlist.",
          "Live shows the Valorant band on top in Valvet and the League band on top in LOLVET.",
        ] },
        { ver: "1.10.68", title: "Friends on top, lobby fix, LOLVET Watch", lines: [
          "Friends sort the people playing first: in game, then select or queue, then in lobby, then online.",
          "LOLVET shows your Valorant friends under the League band right away, and keeps in-game League friends on top.",
          "Your own card no longer disappears from Your lobby while the League client is open.",
          "LOLVET Watch shows League Points in Activity and leaves out the Store wishlist.",
        ] },
        { ver: "1.10.67", title: "Translated recap and goal lines", lines: [
          "The Weekly digest and Goals cards now translate their recap lines in every language, including Greek and Polish.",
        ] },
        { ver: "1.10.66", title: "Live fix, lineups open again, new Builds page", lines: [
          "The League client is not open note stays in League mode now and no longer shows up on the Live Valorant page.",
          "Clicking a lineup in the Lineups tab opens it again, with Back closing it back to the tab's list.",
          "Champion builds got a rework: cleaner pick card, stat bars, grouped runes, colour-coded skill order, and Mayhem augments grouped by tier with tier filters and a search box.",
        ] },
        { ver: "1.10.65", title: "No more background vtl.lol fetches", lines: [
          "Valvet never fetches vtl.lol in the background anymore, so it cannot trigger Cloudflare blocks on your browser. The vtl.lol button on a player card still opens the page in your browser when clicked.",
          "Live name fallbacks stop at Riot's own name service and alias lookup plus the names saved from History.",
        ] },
        { ver: "1.10.64", title: "Own name book from History", lines: [
          "Every name History shows is now saved to names.json. Players who hide their name in a live game (Riot returns nothing for them) show up on the live board once you have met them in any saved match.",
        ] },
        { ver: "1.10.63", title: "Live names: detached lookup, full alias headers, clear logs", lines: [
          "The live name lookup now finishes in the background even if the poll request ends early, and saves what it finds to names.json for the next poll.",
          "The Riot alias fallback sends full auth headers now, and valvet.log records the exact name-service status, alias attempts and session fields when a live player stays unnamed.",
        ] },
        { ver: "1.10.62", title: "Live names: more retries, session fallback", lines: [
          "The live name lookup now reuses the last complete Riot session when the client answers thinly at game start, waits longer, retries on the next poll, then falls back to the Riot alias lookup and vtl.lol.",
          "Names already learned from History, profiles or earlier live games come straight from names.json. Failures are logged to valvet.log so the cause is visible.",
        ] },
        { ver: "1.10.61", title: "Real names in live games", lines: [
          "Live game players get their real name#tag now: when the name service misses, Valvet falls back to the Riot alias lookup and vtl.lol, just like History.",
          "Learned names are saved to names.json and reloaded on start, so players already in your saved games show up named in a live game immediately.",
        ] },
        { ver: "1.10.60", title: "Quiet bell, no P? badges, safer switch back", lines: [
          "The bell only shows name changes, unfriends, Watch-list games and wishlist skins in the store. Saved games and rank updates are gone.",
          "Players without a party no longer get a P? / Party ? marker on Live or scoreboards.",
          "Switching back from LOLVET Live repaints your Valvet Live page from your own snapshot right away, so your party is back immediately.",
        ] },
        { ver: "1.10.59", title: "Valorant party fully back after LOLVET", lines: [
          "Switching back from LOLVET clears League's leftovers on Live and repaints your lobby strip, party hero cards and Valorant friends from your own snapshot.",
        ] },
        { ver: "1.10.58", title: "Valvet party code untouched by LOLVET", lines: [
          "Valvet's party strip, empty-lobby message and Valorant online card are back to the original code; League's party handling is kept separate inside LOLVET.",
          "Switching back from LOLVET puts your Valvet snapshot and history back before the pages repaint.",
        ] },
        { ver: "1.10.57", title: "LOLVET builds, champion skins and real friend status", lines: [
          "Builds opens inside LOLVET with a champion search and a mode dropdown (ARAM Mayhem first, then ARAM, Ranked Solo/Duo with roles, URF): item sets, runes, shards, spells, skill order, Mayhem weapons and augments. The open button sends the exact Blitz page to your browser.",
          "Champions open their own page with every skin and the recommended items. Collection lays out emotes, ward skins and chromas in a grid.",
          "Live and Watch show friends In game, In queue or In lobby with queue, champion and rank instead of a flat Online. Records adds gold, CS, vision, damage, MVP, multikills, first bloods and spree. Profile no longer shows match history, and Store is gone from LOLVET.",
          "Pages sit still while idle: polls only repaint when data changed, and History smart filters are League only.",
        ] },
        { ver: "1.10.56", title: "No more random close after an hour", lines: [
          "Fixes the crash about an hour after launch (too many callback functions). The window tracker now reuses one Windows callback instead of creating a new one every 2 seconds.",
        ] },
        { ver: "1.10.55", title: "LOLVET Store, Collection and League stats", lines: [
          "LOLVET Store is Valvet's own Store page from the League client: RP and Blue Essence wallet, current sales with pictures and prices, featured offer, loot and crafting, all read-only.",
          "Collection shows every skin for a champion when you click them, plus Emotes, Ward skins and Chromas. History, Records, Highlights, Clutches, Coach, Rivals, Queues and splits now speak League: KDA, average damage, CS/min, LP change, queues and champions.",
        ] },
        { ver: "1.10.54", title: "LOLVET Seen, History and Builds", lines: [
          "LOLVET Seen keeps Right now and your own card when only the Riot Client is open. History and Queues stay League-only, so Valorant matches no longer show up there.",
          "Lineups is replaced by Builds, which opens blitz.gg champion builds in your browser. The top update bar no longer repeats the release notes.",
        ] },
        { ver: "1.10.53", title: "LOLVET Friends and Seen", lines: [
          "LOLVET Friends and Seen now run Valvet's own Riot Client lobby reader and Valvet's own Friends/Seen pages end to end, fed by League data. The separate League friends and seen copy is gone, and Seen, notes, offline, pinned and avoid books are the same books Valvet uses in both modes.",
          "When Riot stops answering, the last good lobby is kept so Seen keeps its saved times. Also fixes the Windows staticcheck build error.",
        ] },
        { ver: "1.10.52", title: "Crash verdicts", lines: [
          "The crash report now says for each recent run whether it was closed on purpose (which button or menu), Windows shut it down, or it died: Go fatal error, native exception, WebView2 browser exit, or no trace with the last heartbeat and the gap to the next launch.",
          "The close source is identified (X button, Alt+F4 or taskbar Close window, tray Close, in-app button), WebView2 exits are marked as not a user close, sleep gaps are logged, and the report keeps the top of stderr.log so the fatal error line is never cut off.",
        ] },
        { ver: "1.10.51", big: true, title: "LOLVET", lines: [
          "LOLVET Friends and Seen are now exact copies of Valvet's pages: same bands, same cards, same last-seen book (kept separately from Valvet), stamped on every poll so history is never missed. League friends come first, then Valorant, Riot and Riot Mobile, with every status read from the Riot Client's presence.",
          "LOLVET Live always shows Waiting for a live game and only adds a small League client is not open note when the client is closed. Headshots are gone from League's today bar.",
          "LOLVET Lobby shows you from the Riot Client even when the League client is closed, and lists the people sharing your lobby.",
        ] },
        { ver: "1.10.50", big: true, title: "Valvet", lines: [
          "Valvet now writes its own error output to stderr.log in its data folder. A hard crash of the program itself (a fatal error, an uncaught panic in any goroutine or an access violation) now leaves a full stack trace, and crashes in WebView2 callbacks are recorded there with the exception code and address. The crash report includes it.",
          "On start Valvet notes when the previous run ended without an exit line, and the crash report also lists Windows sleep, resume and shutdown events, so a gap in the log caused by the PC sleeping is told apart from Valvet dying.",
        ] },
        { ver: "1.10.49", big: true, title: "Valvet", lines: [
          "Crash logging is much more detailed now. valvet.log records which window message closed the window (close button, tray, Alt+F4, Windows shutdown), tracks Valvet's WebView2 processes from start to exit with their exit codes such as access violation 0xC0000005, and writes a heartbeat every minute with memory and handle use.",
          "At startup Valvet logs the Windows build, WebView2 runtime version and RAM, copies recent Valvet or WebView2 crash entries from the Windows event log into the log, and page errors are logged too.",
          "Settings → Log has a new Save crash report button. It writes one text file with the system details, the current and previous log and the recent Windows crash events, ready to send to the developer next time Valvet closes on its own.",
        ] },
        { ver: "1.10.48", big: true, title: "Valvet", lines: [
          "LOLVET's News, Patches and Esports tabs now run on Valvet's own pages with League data: Riot's League news, League patch notes with a full reader and a My champions filter, and League esports news and events.",
          "Champions opens Valvet's Agents page with League champions: passive and Q/W/E/R explained from Riot's Data Dragon, search, roles and the ability sheet.",
          "Profile, Collection and Watch use Valvet's pages too: your League card and ranked climb, the champions and skins you own, and the watch list with add and remove.",
          "The Lineups tab in LOLVET uses Valvet's Lineups page, and the Store and Clash tabs keep the League wallet, sales, loot and Clash standing read from the League client.",
          "Valvet now logs its start, normal exits and any crash with a stack to valvet.log, so a sudden close can be traced next time.",
          "The after-game card stays for five minutes or until your next game, and pick advice no longer pops up while a Swiftplay or other non-ranked queue is filling.",
        ] },
        { ver: "1.10.47", big: true, title: "Valvet", lines: [
          "LOLVET opens on Live with Valvet-style people bands, then champion select, the live game, the lobby or the Waiting for a live game scene.",
          "Friends and Seen use Valvet's own person cards and orbs, and the Seen tab is back in the League nav.",
          "Champions lists every champion from Riot's Data Dragon with a panel of recommended items that switches between game modes.",
          "The League Game tab shows Valvet's Game page, and Settings has League simulators for champion select, a live game and friend states.",
          "Lineups details now open as a full page with a clear way back to the list.",
        ] },
        { ver: "1.10.46", big: true, title: "Valvet", lines: [
          "LOLVET friends now come from the Riot Client, so Friends works with League closed and only shows the League client when a League tab really needs it.",
          "League Live shows the same Waiting for a live game card as Valvet Live when no game is running.",
          "Settings keeps Valvet's own colours in LOLVET mode instead of mixing in the League gold.",
          "LOLVET History reads the League client's match history page by page, so games played before LOLVET was installed show up too.",
          "The League client is now found even when it is installed outside the default folder, so LOLVET tabs work with League open.",
        ] },
        { ver: "1.10.45", big: true, title: "Valvet", lines: [
          "LOLVET: flip the switch under the logo and Valvet becomes a League of Legends companion, with League live and champion select, Friends, History, Queues, Champions, Coach and more, all from the League client on this PC.",
          "Every League mode gets the layout it should: ARAM, Brawl, Arena, Nexus Blitz, Swarm and Teamfight Tactics no longer show dragons, Baron or turrets they do not have.",
          "Recommended builds are built inside the app from your own saved games, and champion select shows the items for your pick.",
          "Lineups now open inside Valvet with map and agent pickers and step-by-step pictures, with the full site one click away.",
        ] },
        { ver: "1.10.44", big: true, title: "Valvet", lines: [
          "First launch walks you through three steps and lets you preview Valvet with sample data before your first real game.",
          "Coach reads your saved games and points at what costs you rounds and what works, with the sample size shown.",
          "The last-game card is a 1200x630 picture you can share in one click, and Friends gets a duo share card.",
          "League friends on Live show as in game or in queue, tab switching is much faster, and the app is easier with a keyboard and screen reader.",
        ] },
        { ver: "1.10.43", big: true, title: "Valvet", lines: [
          "Settings > Shortcuts is easier to use: a clear listening state with Cancel and Turn off buttons, per-row Reset, warnings that keep listening when a key is taken, and colour-coded notes.",
          "Store history now counts days, wishlist hits, night-market skins and repeats, and shows each day as a card of skin artwork chips with wishlist highlights.",
          "Live puts League friends who are in game or in queue first and shows the split in the band header. Premier's team card and manual roster card are cleanly separated.",
        ] },
        { ver: "1.10.42", big: true, title: "Valvet", lines: [
          "Agent select in Competitive and Unrated now has a card above the board: it checks your team comp, names the missing role and suggests which of your agents fills it. In ranked it also shows your record on that map, agent by agent.",
          "Store has a second tab, Store history, that remembers each day's offers and night market on your PC, counts wishlisted appearances and spots night-market repeats.",
          "Patches opens with What changed for you, History exports matches as CSV or JSON and saves a Recap image of today's games, Rivals has a Scouting sheet tab, and Coach opens with a weekly digest.",
        ] },
        { ver: "1.10.41", big: true, title: "Valvet", lines: [
          "Settings > Alerts no longer has the extra Where alerts go card; Discord alerts and webhooks sit right at the top.",
          "Settings > Shortcuts now switches back to English cleanly after Greek or any other language, including the shortcut help panel.",
          "Developer simulators now show agent artwork and the agent colour wash on Live rows, just like a real match.",
        ] },
        { ver: "1.10.40", big: true, title: "Valvet", lines: [
          "The last-game card on Live has a new look: map art, your agent, a big score, a clean stat strip and badges like MVP, ace and clutch.",
          "Watch opens on your watch list together with Unfriended you and Name changes; Activity keeps the wallet and wishlist. The Streak cell is gone from the top of Live.",
          "Developer simulators gained overtime, MVP, Watch and Riot Client closed scenarios, plus Pause and Next step. The tutorial and the README got the same pass.",
        ] },
        { ver: "1.10.39", big: true, title: "Valvet", lines: [
          "Text that pages write while you use the app (cards, tables, empty states, buttons and toasts) now follows the language picker, including in Greek and Polish.",
          "Lines built around numbers and names, such as game counts, win-loss splits, coach notes and queue stats, are translated as well.",
        ] },
        { ver: "1.10.38", big: true, title: "Valvet", lines: [
          "A pass over the whole app: the sidebar is grouped into Play, Results, Maps, Feeds and Tools, the featured bundle now lives on the Store page, and Settings has new Alerts and Backup & sync tabs.",
          "Wording is plainer across Live, History, Highlights, Rivals, Coach, Seen and Watch. Watch is split into Watch list and Activity, Maps hides callouts until you ask, and the history cards are one Tab stop each.",
          "The app can now be shown in Greek and Polish, and the static text of the window follows the language picker. Developer tools are a visible switch on Settings > About.",
        ] },
        { ver: "1.10.37", big: true, title: "Valvet", lines: [
          "Live: win rates are gone. The agent-pick advice card, the expected win percentage on the live board, and the map win percentage in This week were removed.",
        ] },
        { ver: "1.10.36", big: true, title: "Valvet", lines: [
          "Two more players have fixed profile pictures: a Sage drawing for pissprinceoωo#oωo and a Raze close-up for Celestia#2275. They stay with the player after a rename.",
          "Opening a game from someone else's profile now shows the real names of everyone in that game instead of only agent names.",
          "That game sheet is cleaned up: no UNRANKED pills for unknown ranks, bigger agent pictures, tidy rows, and one column on phones.",
          "The Act poster button on Profile is now a small chip in the corner of your calling card instead of a full-width bar.",
        ] },
        { ver: "1.10.35", big: true, title: "Valvet", lines: [
          "Shaders start on and Mouse glow starts off. Reset look brings both back to that.",
          "Look: Soft, Round, Sharp, Full, Calm and Still now change the corners and motion of the whole app, not just the preview card.",
          "Store pictures no longer flash, and the wave through the Waiting for a live game card is back.",
          "Act poster now puts your most-played agent in the background.",
          "Opening a player profile shows their current name instead of an old one.",
        ] },
        { ver: "1.10.34", big: true, title: "Valvet", lines: [
          "Shaders no longer sweep or fade headings. Titles stay steady on every page, including Waiting for a live game.",
          "Agent mastery is gone from the agent sheet and Profile. Clicking an agent shows their role, abilities and bio only.",
          "Engine diagnostics sit next to Backup in Settings > Extras instead of at the bottom.",
          "Battle pass title rewards are centred on the same pink glow tile as every other reward.",
        ] },
        { ver: "1.10.33", big: true, title: "Valvet", lines: [
          "Friends in game: people playing Swiftplay and other modes now show as In game on Live and Friends, with their mode, map, and score, instead of just online.",
          "Clutches shows its list again, including older 1vX rounds from your saved round packs. Profile keeps its insight cards and Daily chart, without the Agent mastery heading and error text.",
          "Live only shows RR today, Rank, and This week RR when you played a ranked game. The battlepass Free track label is gone, and the waiting heading no longer pulses.",
          "Collection weapon videos fill the whole card. Look has a new Mouse glow switch that turns off only the cursor spotlight.",
          "Engine diagnostics moved to Settings > Extras, page and settings descriptions are clearer, and the simulator uses a 3-person party with party stripes, MVP/SVP, and a tidier post-game card that closes itself.",
        ] },
        { ver: "1.10.32", big: true, title: "Valvet", lines: [
          "New title bar: drag from the top, window buttons at the top right, and the sidebar sits right under it. Valvet reopens at the size and spot you left it.",
          "Startup options all work, including Riot mode that waits in the background and opens when Riot does. The installer offers Update when Valvet is already installed.",
          "Settings is reorganized with Storage, Shortcuts and About tabs, a Recommended check frequency, restore-point schedules, and Uninstall in About.",
          "Shaders are remade: drifting aurora, cursor spotlight, prism headings and lit rims. Collection and Battlepass cards are rebuilt.",
          "Maps and Spots have search, and Spots maps show callouts. Live and Friends show who is in game, and Profile, Coach and Highlights are reworked.",
        ] },
        { ver: "1.10.31", big: true, title: "Valvet", lines: ["The sidebar is cleaned up: the logo is level, search is a small icon next to it, and the bell moved up beside it. The collapse button is a proper panel icon and the collapsed rail is tidier.", "The thin page-top line is gone. Records' saved match trends list is redesigned, and the notes, check-ins, exports, screenshot import, and scrim import cards are removed from Records.", "Queues now leads with the player you play the most games with."] },
        { ver: "1.10.30", big: true, title: "Valvet", lines: ["Enemy read on the live board now shows meetings, your record, their usual agent and role, their K/D, and the last result.", "New Highlights page: best games, kills, K/D, aim, aces, clutches, and streaks; click a standout round to open it in Match review.", "History saved views keep the smart filter, picks, and search together and come back from one picker.", "Coach has four trend cards that draw in; Queues adds a squad chemistry card; esports adds live countdowns; search is ranked with highlights and recents, esports countdowns, ranked search with highlights and recents, and search across friends, notes, and views.", "Empty pages show loading bars while they fill in."] },
        { ver: "1.10.29", big: true, title: "Valvet", lines: ["The top bar is gone; window buttons float in the corner. The last-game card is compact with Details and a close button.", "New Coach and Rivals pages, a lock-in banner for your agent pick, an MVP mark on the live board, and an activity bell by your name.", "History has four new smart filters, Settings has a sidebar mini-rail and motion preview, and Alt+1-9 jumps between pages."] },
        { ver: "1.10.28", big: true, title: "Valvet", lines: ["The recommended agent now needs at least two games on that map before it suggests a pick.", "Today's games on the live page show your five newest with a +N more button instead of one long row."] },
        { ver: "1.10.27", big: true, title: "Valvet", lines: ["Lineups now has its own page: pick any map and agent to check lineups without being in a game.", "The recommended agent card on the live board shows the agent picture again, including Brimstone, Hush, Waylay, Veto and Miks."] },
        { ver: "1.10.26", big: true, title: "Valvet", lines: ["The take-a-break session nudge is removed, along with its settings.", "Your own row on the live board now has the same agent portrait behind it as everyone else."] },
        { ver: "1.10.25", big: true, title: "Valvet", lines: ["Live parties now show for other players too, including the enemy team, using recent completed games when Riot does not expose a player's party directly.", "Your own row on the live board keeps the same text layout as every other row.", "Every party row now has the same width and padding."] },
        { ver: "1.10.24", big: true, title: "Valvet", lines: ["Session guard no longer warns about a loss streak; it only nudges after a long session, and the loss streak setting is gone.", "The Agent pick suggestion on Live now only shows during agent select and leaves when the game starts, so the scoreboard is not pushed down.", "Days now start at local midnight instead of 6:00 am in stats and Session.", "The top window bar is slimmer with only the window buttons on the right.", "Live: the helper text under the live area is gone, and party grouping is more reliable with better Brazil and OCE region handling."] },
        { ver: "1.10.23", big: true, title: "Valvet", lines: ["Sidebar groups start open every time Valvet launches, so a stray click can never hide a group after a restart.", "Session shows a whole calendar month, with arrows to step back and forward and a This month button to jump back.", "Settings has a new About tab with Check for update, the version line, and Report a bug or send feedback. Backup is just backup and restore points now.", "The developer log records more to help track down problems: tab switches and button clicks, failed requests, which outside services were called, and app and browser details. It still never stores URLs, bodies, tokens, or player names."] },
        { ver: "1.10.22", big: true, title: "Valvet", lines: ["Folding a sidebar group keeps its name in place with a small arrow and a count of hidden pages. Click the name to open the group again, and the page you are on stays visible.", "Tooltips use Valvet's own style instead of the browser's grey box, and the room card sharing question uses a Valvet card."] },
        { ver: "1.10.21", big: true, title: "Valvet", lines: ["Round result marks now follow the right team after a side swap, so History and match details show the correct wins and losses.", "Round marks use clearer tiles with a gold dot for planted rounds and a ring for a clutch, History cards get faint map art, and charts have gradient areas. Hovering the scroll thumb names the pane.", "Settings wording is clearer, and the live board highlights your own row."] },
        { ver: "1.10.20", big: true, title: "Valvet", lines: ["Check for update and Download and install now find the newest Valvet reliably, even from older builds like 1.10.17, and no longer depend on a cached copy of the version file.", "The release checksum is saved before the release goes out, so an update is ready to install as soon as it appears.", "Settings controls, checkboxes, and sliders follow your chosen accent colour."] },
        { ver: "1.10.19", big: true, title: "Valvet", lines: ["Download and install now works when the release page and version file disagree, and no longer says Valvet is already up to date when it isn't.", "If an update isn't ready yet, the button says so and suggests trying again in a minute."] },
        { ver: "1.10.18", big: true, title: "Valvet", lines: ["The tutorial has a Back button, and the left and right arrow keys move between steps.", "Stars and tags on History sit inside a game you open instead of on every row; starred and tagged games show a small mark on the row.", "The Game page wording now says Valorant's own video settings."] },
        { ver: "1.10.17", big: true, title: "Valvet", lines: ["Game shows Valorant's own video settings with Valorant's names: Material, Texture, Detail, and UI quality are Low, Medium, or High. Resolution, display mode, aspect ratio, frame limits, VSync, Reflex, and Multithreaded rendering are listed too.", "Live only now hides every page except Live and Settings again.", "What's new shows the notes for the version you updated to.", "The tutorial is refreshed for the current app."] },
        { ver: "1.9.29", title: "Valvet", lines: ["Live refresh timing is available in Settings. Keyboard focus is easier to see."] },
        { ver: "1.9.28", title: "Valvet", lines: ["Offline view now shows only offline friends. What's new shows only this release and scrolls when needed."] },
        { ver: "1.9.26", title: "Valvet", lines: ["The tutorial shows an example lobby, with agents, ranks, peaks, and parties, until a real match starts.", "The replay file list is gone. Play the round is still on a match.", "A friend's eDPI sits next to yours, with who is higher."] },
        { ver: "1.9.25", title: "Valvet", lines: ["Ranked agent select shows the last five games, the main agent, and if you have beaten them.", "Custom and Premier lobbies show your map win rates. The act poster can be saved, with rank start, rank end, and your most played duo.", "The session clock is the length of today's games."] },
        { ver: "1.9.24", title: "Valvet", lines: ["Session time counts the full length of today's games."] },
        { ver: "1.9.16", title: "Valvet", lines: ["When a match is found, the live lobby shows again. Your side is on the left and theirs is on the right."] },
        { ver: "1.8.43", title: "Valvet", lines: ["History filters use the dark menu, and a name in the search finds that player's games.", "Each map shows attack and defense. Two players can sit side by side.", "A bundle says how many pieces you own. The other team's agents copy as one line.", "Drop an mp3 on a sound row. Clutches split into 1v1, 1v2, and 1v3.", "Backup is one file. Parties stay on when stat lookups are paused."] },
        { ver: "1.8.34", title: "Valvet", lines: ["The live board is the same as before. Names, agent, party, and rank. No KDA on the rows."] },
        { ver: "1.8.33", title: "Valvet", lines: ["The window title is VAL in white and VET in pink, same as the sidebar.", "Check for update is under Settings, Backup and feedback.", "Your name on the left opens your profile. Party marks stay on stacks of 2 to 5."] },
        { ver: "1.8.32", title: "Valvet", lines: ["The name is VALVET again. VAL is white, VET is pink, and the window title is pink.", "Play the round saves an mp4. The folder stays closed.", "Storage opens the round videos folder.", "A profile shows the rank and the agent picture without waiting on every game."] },
      ];
      function mapName(name) {
        const raw = String(name || "").trim();
        if (!raw) return "";
        const bit = raw.split(/[\\/]/).filter(Boolean).pop() || raw;
        const known = __MAPS__;
        return known[bit.toLowerCase()] || raw;
      }
      function actParts(iso) {
        const end = Date.parse(iso || "");
        if (!end) return null;
        let ms = end - Date.now();
        if (ms <= 0) return { d: 0, h: 0, m: 0, over: true };
        const d = Math.floor(ms / 86400000);
        ms -= d * 86400000;
        const h = Math.floor(ms / 3600000);
        ms -= h * 3600000;
        const m = Math.floor(ms / 60000);
        return { d, h, m };
      }
      function paintActClock(node, iso) {
        if (!node) return;
        const parts = actParts(iso);
        node.className = "pass-clock";
        node.replaceChildren();
        if (!parts) return;
        if (parts.over) {
          node.append(el("span", null, "Act ended"));
          return;
        }
        for (const [n, label] of [[parts.d, "days"], [parts.h, "hours"], [parts.m, "min"]]) {
          const chip = el("i");
          chip.append(el("b", null, String(n)));
          chip.append(el("span", null, label));
          node.append(chip);
        }
      }
      function actLeft(iso) {
        const end = Date.parse(iso || "");
        if (!end) return "";
        let ms = end - Date.now();
        if (ms <= 0) return "Act ended";
        const d = Math.floor(ms / 86400000);
        ms -= d * 86400000;
        const h = Math.floor(ms / 3600000);
        ms -= h * 3600000;
        const m = Math.floor(ms / 60000);
        return d + "d " + h + "h " + m + "m left";
      }
      function dayStart(ts) {
        const d = new Date(ts);
        d.setHours(0, 0, 0, 0);
        return d.getTime();
      }
      function clockSpan(ms) {
        const n = Math.max(0, Math.round(ms / 60000));
        const h = Math.floor(n / 60);
        const m = n % 60;
        return (h ? h + "h " : "") + m + "m";
      }
      function hsRing(pct) {
        const n = Math.max(0, Math.min(100, Number(pct) || 0));
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 36 36");
        svg.setAttribute("class", "hs-ring");
        const track = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        track.setAttribute("cx", "18");
        track.setAttribute("cy", "18");
        track.setAttribute("r", "14");
        track.setAttribute("fill", "none");
        track.setAttribute("stroke", "rgba(255,255,255,.16)");
        track.setAttribute("stroke-width", "3");
        const arc = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        const c = 2 * Math.PI * 14;
        arc.setAttribute("cx", "18");
        arc.setAttribute("cy", "18");
        arc.setAttribute("r", "14");
        arc.setAttribute("fill", "none");
        arc.setAttribute("stroke", "#ff5fa2");
        arc.setAttribute("stroke-width", "3");
        arc.setAttribute("stroke-linecap", "butt");
        arc.setAttribute("stroke-dasharray", (c * n / 100).toFixed(2) + " " + (c * (1 - n / 100)).toFixed(2));
        arc.setAttribute("transform", "rotate(-90 18 18)");
        const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
        label.setAttribute("x", "18");
        label.setAttribute("y", "19");
        label.setAttribute("text-anchor", "middle");
        label.setAttribute("dominant-baseline", "middle");
        label.setAttribute("fill", "#fff7fa");
        label.setAttribute("font-size", "8");
        label.setAttribute("font-weight", "700");
        label.textContent = n ? n + "" : "–";
        svg.append(track, arc, label);
        return svg;
      }
      function deskClock(ms, label) {
        const face = el("div", "session-hero");
        const copy = el("div");
        copy.append(el("div", "eyebrow", label || "Today"));
        copy.append(el("b", "time", clockSpan(ms)));
        face.append(copy);
        return face;
      }
      function myAgentList() {
        const saved = readJSON("valvet-my-agents");
        return Array.isArray(saved) ? saved.map((name) => String(name || "")).filter(Boolean) : [];
      }
      function agentRows() {
        const rec = latestState && latestState.records;
        if (rec && (rec.agents || []).length) return rec.agents;
        const book = {};
        for (const match of history || []) {
          const you = (match.players || []).find((player) => player.you);
          if (!you || !you.agent) continue;
          const won = resultOf(match);
          if (won !== true && won !== false) continue;
          const row = book[you.agent] || { name: you.agent, wins: 0, losses: 0, games: 0, hsSum: 0, hsN: 0, acsSum: 0, acsN: 0, kills: 0, deaths: 0, assists: 0, damage: 0, damageN: 0, cs: 0, minutes: 0, mvp: 0, svp: 0 };
          row.games += 1;
          if (won) row.wins += 1;
          else row.losses += 1;
          row.kills += Number(you.kills || 0);
          row.deaths += Number(you.deaths || 0);
          row.assists += Number(you.assists || 0);
          if (Number(you.damage) > 0) { row.damage += Number(you.damage); row.damageN += 1; }
          if (Number(you.cs) > 0 && Number(match.duration) > 0) { row.cs += Number(you.cs); row.minutes += Number(match.duration) / 60; }
          if (you.mvp) row.mvp += 1;
          if (you.svp) row.svp += 1;
          const hs = parseInt(you.hs, 10);
          if (!Number.isNaN(hs)) { row.hsSum += hs; row.hsN += 1; }
          const acs = parseInt(you.acs, 10);
          if (!Number.isNaN(acs)) { row.acsSum += acs; row.acsN += 1; }
          book[you.agent] = row;
        }
        return Object.values(book).map((row) => ({
          name: row.name, wins: row.wins, losses: row.losses, games: row.games, kills: row.kills, deaths: row.deaths,
          assists: row.assists,
          hs: row.hsN ? Math.round(row.hsSum / row.hsN) : 0,
          acs: row.acsN ? Math.round(row.acsSum / row.acsN) : 0,
          kda: Math.round(((row.kills + row.assists) / Math.max(1, row.deaths)) * 100) / 100,
          dmg: row.damageN ? Math.round(row.damage / row.damageN) : 0,
          csmin: row.minutes > 0 ? Math.round((row.cs / row.minutes) * 10) / 10 : 0,
          mvp: row.mvp, svp: row.svp,
        })).sort((a, b) => b.games - a.games);
      }
      function mapRows() {
        const book = {};
        for (const match of history || []) {
          const name = mapName(match.map);
          if (!name || (match.won !== true && match.won !== false)) continue;
          const row = book[name] || { name, wins: 0, losses: 0, games: 0, atkW: 0, atkL: 0, defW: 0, defL: 0 };
          row.games += 1;
          if (match.won) row.wins += 1;
          else row.losses += 1;
          for (const round of match.rounds || []) {
            if (round.you !== true && round.you !== false) continue;
            const side = String(round.side || "");
            if (/attack/i.test(side)) {
              if (round.you) row.atkW += 1;
              else row.atkL += 1;
            } else if (/defen/i.test(side)) {
              if (round.you) row.defW += 1;
              else row.defL += 1;
            }
          }
          book[name] = row;
        }
        const rows = Object.values(book).sort((a, b) => b.games - a.games);
        if (rows.length) return rows;
        const rec = latestState && latestState.records;
        return (rec && rec.maps) || [];
      }
      function friendBook() {
        const ids = new Set();
        const names = new Set();
        for (const id of (latestState && latestState.friendIds) || []) {
          const key = String(id || "").toLowerCase();
          if (key) ids.add(key);
        }
        for (const person of (latestState && latestState.friends) || []) {
          const id = String(person.puuid || "").toLowerCase();
          if (id) ids.add(id);
          if (person.name) names.add(((person.name || "") + "#" + (person.tag || "")).toLowerCase());
        }
        return { ids, names };
      }
      function isFriendRow(row) {
        const book = friendBook();
        if (!book.ids.size && !book.names.size) return false;
        const id = String((row && row.puuid) || "").toLowerCase();
        if (id && book.ids.has(id)) return true;
        return book.names.has((((row && row.name) || "") + "#" + ((row && row.tag) || "")).toLowerCase());
      }
      function duoRows() {
        const rec = latestState && latestState.records;
        if (rec && (rec.duos || []).length) return rec.duos;
        const book = {};
        for (const match of history || []) {
          const you = (match.players || []).find((player) => player.you);
          if (!you) continue;
          for (const player of match.players || []) {
            if (!player || player.you || player.enemy) continue;
            if (you.team && player.team && player.team !== you.team) continue;
            if (!isFriendRow(player)) continue;
            const id = String(player.puuid || "").toLowerCase();
            if (!id) continue;
            const won = resultOf(match);
            if (won !== true && won !== false) continue;
            const row = book[id] || { name: player.name || "Player", tag: player.tag || "", puuid: player.puuid || "", wins: 0, losses: 0, games: 0, ms: 0 };
            row.games += 1;
            row.ms += matchMs(match);
            if (won) row.wins += 1;
            else row.losses += 1;
            if (player.name) row.name = player.name;
            book[id] = row;
          }
        }
        return Object.values(book).map((row) => ({ ...row, minutes: Math.round((row.ms || 0) / 60000) })).sort((a, b) => b.games - a.games);
      }
      function clutchRows() {
        const out = [];
        for (const match of history || []) {
          for (const round of match.rounds || []) {
            if (!round.vs) continue;
            out.push({
              id: match.id || "",
              map: match.map || "Map",
              when: match.when || "",
              mode: match.mode || "",
              score: match.score1 != null && match.score2 != null ? match.score1 + "–" + match.score2 : "",
              agent: ((match.players || []).find((player) => player.you) || {}).agent || "",
              n: round.n,
              vs: round.vs,
              fail: round.fail === true || round.you === false,
              how: round.how || "",
              side: round.side || "",
            });
          }
        }
        return out;
      }
      let clutchSeen = -1;
      let clutchKey = "";
      function noteClutchLight() {
        const newest = (history && history[0]) || null;
        if (!newest || !newest.id) return;
        let n = 0;
        for (const round of newest.rounds || []) if (round && round.vs) n++;
        if (clutchSeen < 0) {
          clutchSeen = n;
          clutchKey = newest.id;
          return;
        }
        if (clutchKey === newest.id && n > clutchSeen) lightEvent("clutch");
        clutchKey = newest.id;
        clutchSeen = n;
      }
      function deskTable(headers, rows) {
        const table = document.createElement("table");
        table.className = "desk-table";
        const head = document.createElement("tr");
        for (const name of headers) {
          const th = document.createElement("th");
          th.textContent = name;
          head.append(th);
        }
        table.append(head);
        for (const cells of rows) {
          const tr = document.createElement("tr");
          for (const value of cells) {
            const td = document.createElement("td");
            td.textContent = value == null ? "" : String(value);
            tr.append(td);
          }
          table.append(tr);
        }
        return table;
      }
      function formStrip(matches) {
        const rows = (matches || []).filter((match) => match.won === true || match.won === false).slice(0, 18);
        if (!rows.length) return null;
        const strip = el("div", "form-strip");
        bindHoverTip(strip, (tip) => {
          tip.append(el("div", "tip-kicker", "Form"));
          tip.append(el("b", null, "Last " + rows.length + " results"));
        });
        for (const match of rows) {
          const pip = el("i", match.won ? "w" : "l");
          bindHoverTip(pip, (tip) => {
            tip.append(el("div", "tip-kicker", match.won ? "Win" : "Loss"));
            tip.append(el("b", null, match.map || "Match"));
            if (match.mode) tip.append(el("div", "tip-line", match.mode));
          });
          strip.append(pip);
        }
        return strip;
      }
      function paintRecords() {
        const root = document.getElementById("records");
        if (!root) return;
        const rows = agentRows();
        root.className = "";
        // League stat lines arrive a few games per sync: fold their totals
        // into the signature so newly enriched games repaint the page.
        const lolStatSum = (history || []).filter(isLolRow).reduce((t, m) => {
          const y = youOf(m) || {};
          return t + lolNum(m.gold, 0) + lolNum(m.cs, 0) + lolNum(m.vision, 0) + lolNum(m.damage, 0) + lolNum(y.gold, 0) + lolNum(y.cs, 0) + lolNum(y.vision, 0) + lolNum(y.damage, 0) + lolNum(m.double, 0) + lolNum(m.triple, 0) + lolNum(m.quadra, 0) + lolNum(m.penta, 0) + lolNum(m.spree, 0) + (m.firstBlood ? 1 : 0) + (y.mvp ? 1 : 0) + (y.svp ? 1 : 0);
        }, 0);
        const recSig = rows.map((row) => [row.name, row.games, row.wins, row.hs, row.acs].join(":")).join("|") + "|" + (localStorage.getItem("valvet-rec-sort") || "games") + "|" + ((history || []).length) + "|" + lolStatSum + "|" + (localStorage.getItem("valvet-review-revision") || "");
        if (root.dataset.sig === recSig && root.querySelector(".rec-hero, .empty")) return;
        root.dataset.sig = recSig;
        root.replaceChildren();
        if (!rows.length) {
          root.append(el("div", "empty", lolPick("No agent records yet. Games save on this PC while Valorant is open.", "No League records yet. Games save on this PC while the League client is open.")));
          paintReviewTools(root);
          return;
        }
        const rec = (latestState && latestState.records) || {};
        const sum = (key) => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);
        const games = rec.games || sum("games");
        const wins = rec.wins || sum("wins");
        const losses = rec.losses || sum("losses");
        const kills = rec.kills || sum("kills");
        const deaths = rec.deaths || sum("deaths");
        const hsGames = rows.reduce((total, row) => total + ((row.hs && row.games) ? row.hs * row.games : 0), 0);
        const acsGames = rows.reduce((total, row) => total + ((row.acs && row.games) ? row.acs * row.games : 0), 0);
        const hs = rec.hs || (games ? Math.round(hsGames / games) + "%" : "—");
        const acs = rec.acs || (games ? Math.round(acsGames / games) : "—");
        const kd = rec.kd || (deaths ? (kills / deaths).toFixed(2) : kills ? kills + ".00" : "—");
        const lolRec = typeof window.valvetIsLol === "function" && window.valvetIsLol();
        const assists = rec.assists || sum("assists");
        const kda = rec.kda != null ? rec.kda : (deaths ? ((kills + assists) / deaths).toFixed(2) : (kills + assists) ? (kills + assists) + ".00" : "—");
        const dmgRows = rows.filter((row) => row.dmg > 0);
        const dmg = rec.dmg || (dmgRows.length ? Math.round(dmgRows.reduce((total, row) => total + row.dmg * row.games, 0) / dmgRows.reduce((total, row) => total + row.games, 0)) : "—");
        const csRows = rows.filter((row) => row.csmin > 0);
        const csmin = csRows.length ? Math.round((csRows.reduce((total, row) => total + row.csmin * row.games, 0) / csRows.reduce((total, row) => total + row.games, 0)) * 10) / 10 : "—";
        const topChamp = rows.slice().sort((a, b) => (b.wins / Math.max(1, b.games)) - (a.wins / Math.max(1, a.games)) || b.games - a.games)[0];
        const hero = el("div", "rec-hero");
        const heroCells = lolRec
          ? [[wins + "–" + losses, "Record"], [kda, "KDA"], [dmg === "—" ? "—" : String(dmg).replace(/\B(?=(\d{3})+(?!\d))/g, ","), "Avg damage"], [csmin, "CS / min"]]
          : [[wins + "–" + losses, "Record"], [kd, "K/D"], [hs, "HS"], [acs, "ACS"]];
        for (const [value, label] of heroCells) {
          const card = el("article", "rec-stat");
          card.append(el("b", null, String(value)));
          card.append(el("span", null, label));
          hero.append(card);
        }
        const podium = el("div", "rec-podium");
        const picks = lolRec ? [
          ["Best champion", topChamp ? topChamp.name + " · " + Math.round(topChamp.wins * 100 / Math.max(1, topChamp.games)) + "% win rate" : "—"],
          ["Most games", rows[0] ? rows[0].name + " · " + rows[0].games + (rows[0].games === 1 ? " game" : " games") : "—"],
          ["Best game", rec.bestKills ? rec.bestKills + " kills" + (rec.bestKillsMap ? " · " + rec.bestKillsMap : "") : "—"],
        ] : [
          ["Best map", rec.bestMap ? rec.bestMap + (rec.bestMapRate ? " · " + rec.bestMapRate : "") : "—"],
          ["Best weapon", rec.bestGun || "No weapon data yet"],
          ["Best game", rec.bestKills ? rec.bestKills + " kills" + (rec.bestKillsMap ? " · " + rec.bestKillsMap : "") : "—"],
        ];
        for (const [label, value] of picks) {
          const card = el("article", "rec-pick");
          card.append(el("span", null, label));
          card.append(el("b", null, value));
          podium.append(card);
        }
        const form = formStrip(history);
        const sortKey = localStorage.getItem("valvet-rec-sort") || "games";
        const sortBar = el("div", "rec-sort");
        const ordered = rows.slice().sort((a, b) => {
          const rate = (row) => row.games ? row.wins / row.games : 0;
          const ratio = (row) => lolRec ? (row.kda || 0) : (row.deaths ? row.kills / row.deaths : row.kills || 0);
          if (sortKey === "win") return rate(b) - rate(a) || b.games - a.games;
          if (sortKey === "kd") return ratio(b) - ratio(a) || b.games - a.games;
          if (sortKey === "hs") return (lolRec ? (b.csmin || 0) - (a.csmin || 0) : (b.hs || 0) - (a.hs || 0)) || b.games - a.games;
          return b.games - a.games;
        });
        const sortOpts = lolRec ? [["games", "Games"], ["win", "Win rate"], ["kd", "KDA"]] : [["games", "Games"], ["win", "Win rate"], ["kd", "K/D"], ["hs", "HS"]];
        for (const [id, label] of sortOpts) {
          const button = el("button", "tiny" + (sortKey === id ? " solid" : ""), label);
          button.type = "button";
          button.onclick = () => { localStorage.setItem("valvet-rec-sort", id); paintRecords(); };
          sortBar.append(button);
        }
        const listHead = el("div", "rec-list-head");
        listHead.append(el("b", "rec-list-title", "Saved match trends"));
        listHead.append(sortBar);
        const list = el("div", "rec-list");
        const maxGames = Math.max(1, ...ordered.map((row) => row.games || 0));
        ordered.forEach((row, index) => {
          const rate = row.games ? Math.round((row.wins / row.games) * 100) : 0;
          const ratio = row.deaths ? (row.kills / row.deaths).toFixed(2) : row.kills ? row.kills + ".00" : "—";
          const card = el("article", "rec-row" + (index < 3 ? " top" : ""));
          card.append(el("div", "rankn", String(index + 1)));
          const mid = el("div", "rec-main");
          mid.append(el("b", "rec-name", row.name));
          mid.append(el("div", "sub", row.games + (row.games === 1 ? " game" : " games") + " · " + row.wins + "W · " + row.losses + "L"));
          const side = el("div", "side");
          const winCell = el("div", "rec-side-cell rec-win" + (row.games ? (rate >= 50 ? " up" : " down") : ""));
          winCell.append(el("span", null, "Win rate"), el("b", null, rate + "%"));
          side.append(winCell);
          const kdCell = el("div", "rec-side-cell");
          kdCell.append(el("span", null, lolPick("K/D", "KDA")), el("b", null, lolRec && row.kda != null ? Number(row.kda).toFixed(2) : ratio));
          side.append(kdCell);
          if (lolRec) {
            if (row.dmg) {
              const dmgCell = el("div", "rec-side-cell");
              dmgCell.append(el("span", null, "Avg damage"), el("b", null, String(row.dmg).replace(/\B(?=(\d{3})+(?!\d))/g, ",")));
              side.append(dmgCell);
            }
            if (row.csmin) {
              const csCell = el("div", "rec-side-cell rec-cs");
              csCell.append(el("span", null, "CS / min"), el("b", null, String(row.csmin)));
              side.append(csCell);
            }
          } else if (row.hs) {
            const hsCell = el("div", "rec-side-cell");
            hsCell.append(el("span", null, "HS"), el("b", null, row.hs + "%"));
            side.append(hsCell);
          }
          const barwrap = el("div", "barwrap");
          const bar = el("div", "rec-bar");
          const fill = document.createElement("span");
          fill.style.width = Math.max(6, Math.round(((row.games || 0) / maxGames) * 100)) + "%";
          bar.append(fill);
          barwrap.append(bar);
          card.append(mid, side, barwrap);
          list.append(card);
        });
        root.append(hero, podium);
        if (lolRec) {
          const hr = (history || []).filter(isLolRow);
          const acc = { n: 0, gold: 0, goldN: 0, cs: 0, csN: 0, vis: 0, visN: 0, dmg: 0, dmgN: 0, mvp: 0, svp: 0, dbl: 0, tri: 0, quad: 0, pent: 0, fb: 0, spree: 0 };
          for (const m of hr) {
            const y = youOf(m) || {};
            acc.n += 1;
            const g = lolNum(m.gold) || lolNum(y.gold), c = lolNum(m.cs) || lolNum(y.cs), v = lolNum(m.vision) || lolNum(y.vision), d = lolNum(m.damage) || lolNum(y.damage, 0);
            if (g > 0) { acc.gold += g; acc.goldN += 1; }
            if (c > 0) { acc.cs += c; acc.csN += 1; }
            if (v > 0) { acc.vis += v; acc.visN += 1; }
            if (d > 0) { acc.dmg += d; acc.dmgN += 1; }
            if (y.mvp) acc.mvp += 1;
            if (y.svp) acc.svp += 1;
            acc.dbl += lolNum(m.double, 0); acc.tri += lolNum(m.triple, 0); acc.quad += lolNum(m.quadra, 0); acc.pent += lolNum(m.penta, 0);
            if (m.firstBlood) acc.fb += 1;
            acc.spree = Math.max(acc.spree, lolNum(m.spree, 0));
          }
          if (acc.n) {
            const fmt = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
            const multi = [acc.pent ? acc.pent + " Penta" : "", acc.quad ? acc.quad + " Quadra" : "", acc.tri ? acc.tri + " Triple" : "", acc.dbl ? acc.dbl + " Double" : ""].filter(Boolean).join(" · ") || "None yet";
            const cells = [
              [acc.goldN ? fmt(Math.round(acc.gold / acc.goldN)) : "—", "Avg gold"],
              [acc.csN ? Math.round(acc.cs / acc.csN) : "—", "Avg CS"],
              [acc.visN ? Math.round(acc.vis / acc.visN) : "—", "Avg vision"],
              [acc.dmgN ? fmt(Math.round(acc.dmg / acc.dmgN)) : "—", "Avg damage"],
              [acc.mvp + " / " + acc.svp, "MVP / SVP"],
              [multi, "Multikills"],
              [acc.fb + " / " + acc.n, "First bloods"],
              [acc.spree ? acc.spree + " kills" : "—", "Best spree"],
            ];
            const extra = el("div", "rec-hero lol-rec-extra");
            for (const [value, label] of cells) {
              const c = el("article", "rec-stat");
              c.append(el("b", null, String(value)));
              c.append(el("span", null, label));
              extra.append(c);
            }
            root.append(extra);
          }
        }
        if (form) root.append(form);
        root.append(listHead, list);
        paintReviewTools(root);
      }
      function openMapStage(stage) {
        const box = el("div", "map-lightbox");
        const close = el("button", "tiny solid map-close", "Close");
        close.type = "button";
        const shut = () => {
          box.remove();
          document.removeEventListener("keydown", onKey);
        };
        const onKey = (event) => { if (event.key === "Escape") shut(); };
        close.onclick = (event) => { event.stopPropagation(); shut(); };
        const clone = stage.cloneNode(true);
        const bigger = clone.querySelector(".map-bigger");
        if (bigger) bigger.remove();
        box.append(close, clone);
        box.onclick = (event) => { if (event.target === box) shut(); };
        document.addEventListener("keydown", onKey);
        document.body.append(box);
      }
      function plotSpot(map, spot) {
        const xm = Number(map && map.xMultiplier);
        const ym = Number(map && map.yMultiplier);
        if (!map || !xm || !ym) return null;
        const x = Number(spot.y) * xm + Number(map.xScalarToAdd || 0);
        const y = Number(spot.x) * ym + Number(map.yScalarToAdd || 0);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        if (x < -0.04 || x > 1.04 || y < -0.04 || y > 1.04) return null;
        return { x: Math.max(0, Math.min(100, x * 100)), y: Math.max(0, Math.min(100, y * 100)) };
      }
