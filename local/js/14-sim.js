// ---------- Developer simulators ----------
// A small scripted fake Riot state, driven from Settings > Developer. Every
// scenario builds plain state objects in the same shape /api/state returns and
// feeds them through draw(), so the real Live page, Friends list and post-game
// card are what you are looking at. Nothing is sent to Riot or Discord and the
// simulated history/RR is put back the moment you exit.
var devSim = null;
var devSimSaved = null;
function simRunning() { return !!devSim; }
function simTick() { return devSim ? devSim.state : null; }

function devSimInit() {
  const deck = document.getElementById("sim-deck");
  if (!deck || deck.dataset.bound === "1") return;
  deck.dataset.bound = "1";
  const status = document.getElementById("sim-status");
  const exit = document.getElementById("sim-exit");
  const say = (text) => { if (status) status.textContent = text || ""; };
  const AGENTS = ["Jett", "Sova", "Omen", "Reyna", "Cypher", "Raze", "Sage", "Neon", "Phoenix", "Killjoy"];
  const CREW = [["Rin", "rin"], ["Mika", "mika"], ["Sol", "sol"], ["Ash", "ash"], ["Kai", "kai"]];

  function youRow(extra) {
    return Object.assign({ name: "SimTester", tag: "sim", puuid: "sim-you", you: true, state: "In lobby", product: "valorant", level: 120, rank: "Diamond 2", agent: "Jett" }, extra || {});
  }
  function crew(stateFor) {
    return CREW.map(([name, tag], i) => {
      const extra = stateFor(i) || {};
      return Object.assign({ name, tag, puuid: "sim-f" + (i + 1), product: "valorant", level: 80 + i * 13, rank: ["Diamond 1", "Platinum 3", "Diamond 2", "Ascendant 1", "Platinum 1"][i], state: "Online" }, extra);
    });
  }
  // `states` is a list of 5 entries: a string ("Online", "Offline"...) or an
  // object with state plus map/mode/score.
  function crewWith(states) {
    return crew((i) => {
      const want = states[i];
      return typeof want === "string" ? { state: want } : (want || {});
    });
  }
  // Your lobby party: you plus Mika and Rin, sharing one party id and size so
  // the friends list and the Live hero show real party companions (3/5).
  function partyRows(stateName) {
    const say = stateName || "In lobby";
    const mate = (name, tag, puuid) => ({ name, tag, puuid, you: false, product: "valorant", level: 110, rank: "Diamond 2", state: say, partyId: "sim-party", partySize: 3, maxParty: 5 });
    return [
      youRow({ state: say, partyId: "sim-party", partySize: 3, maxParty: 5 }),
      mate("Mika", "mika", "sim-m1"),
      mate("Rin", "rin", "sim-m2"),
    ];
  }
  function base(phase, extra) {
    return Object.assign({
      ok: true, phase: phase || "Menu", you: "SimTester#sim", level: 120,
      map: "", mode: "", queue: "Competitive", server: "Frankfurt",
      score1: 0, score2: 0, team1: "Attackers", team2: "Defenders",
      players: [], party: partyRows(), friends: crewWith(["In lobby", "In lobby", "Online", "Online", "Offline"]),
      recent: [], readAt: "",
    }, extra || {});
  }
  // Ten players. `agents` is a list of 10 names; anything missing shows as
  // "Picking" so the board looks like agent select.
  function roster(agents, opts) {
    const o = opts || {};
    const allies = ["SimTester", "Mika", "Rin", "Sol", "Ash"];
    const foes = ["Nova", "Kite", "Ivy", "Lux", "Eve"];
    const tags = [["SimTester", "sim"], ["Mika", "mika"], ["Rin", "rin"], ["Sol", "sol"], ["Ash", "ash"], ["Nova", "nova"], ["Kite", "kite"], ["Ivy", "ivy"], ["Lux", "lux"], ["Eve", "eve"]];
    const ranks = ["Diamond 2", "Diamond 1", "Platinum 3", "Diamond 2", "Platinum 1", "Ascendant 2", "Diamond 3", "Diamond 1", "Platinum 2", "Diamond 2"];
    return tags.map(([name, tag], i) => {
      const ally = i < 5;
      const agent = agents[i] || "Picking";
      const row = { name, tag, puuid: i === 0 ? "sim-you" : (ally ? "sim-m" + i : "sim-e" + (i - 5)), team: ally ? "Attackers" : "Defenders", agent, rank: ranks[i], level: 90 + i * 9, locked: agent !== "Picking" };
      if (!ally) row.enemy = true;
      if (i === 0) row.you = true;
      // You, Mika and Rin queued together: same party key, so the board draws
      // party stripes / "P3" markers like a real premade.
      if (i < 3) { row.party = "sim-party"; row.partyN = 3; }
      if (o.stats) {
        row.kills = String(ally ? [o.youKills != null ? o.youKills : 0, 12, 10, 8, 7][i] : [0, 7, 6, 5, 4][i] + Math.floor((o.round || 0) / 3));
        row.deaths = String(ally ? [o.youDeaths != null ? o.youDeaths : 0, 16, 17, 18, 16][i] : [0, 9, 10, 11, 8][i] + Math.floor((o.round || 0) / 4));
        row.assists = String(i === 0 ? 5 : 3 + (i % 4));
      }
      return row;
    });
  }
  // A finished match shaped like the ones /api/history returns.
  function finished(won) {
    const now = Date.now();
    const rounds = [];
    for (let n = 1; n <= 22; n += 1) {
      const side = n <= 12 ? "Attackers" : "Defenders";
      const youWon = n % 2 === 0 ? won : !won;
      rounds.push({ n, side, won: youWon, you: youWon, team: side });
    }
    const players = roster(AGENTS, { stats: true, round: 22 });
    Object.assign(players[0], { kills: won ? "24" : "16", deaths: won ? "15" : "19", assists: "6", hs: won ? "27" : "18", acs: won ? "245" : "164", adr: won ? "160" : "118", rr: "64", rank: "Diamond 2" });
    const match = {
      id: "sim-match-" + now + "-0000000000000000000000",
      started: now, when: new Date(now).toISOString(), map: won ? "Ascent" : "Lotus", mode: "Competitive", agent: "Jett",
      score1: won ? 13 : 11, score2: won ? 11 : 13, team1: "Attackers", team2: "Defenders", won, players, rounds,
      edges: [{ round: 3, kid: "sim-you", vid: "sim-e0", killer: "SimTester", victim: "Nova", first: true, head: true }],
    };
    // Same award pass the History list runs: the top KDA on each side gets
    // mvp / svp, so the post-game card can show yours.
    if (typeof markAwards === "function") markAwards(match);
    return match;
  }

  function keepHistory() {
    if (devSimSaved) return;
    devSimSaved = { history, rrPoints: rrPoints.slice(), weekRR: Number(weekRR) || 0, postCard, postUntil };
  }
  function advance() {
    const s = devSim;
    if (!s) return;
    clearTimeout(s.timer);
    if (s.i >= s.steps.length) {
      say(s.label + " finished. The last frame stays until you exit the simulator.");
      return;
    }
    const step = s.steps[s.i];
    s.i += 1;
    try { step.apply(s); } catch (error) { say("Simulator error: " + error.message); }
    try { draw(s.state); } catch (error) { say("Simulator error: " + error.message); }
    if (s.i < s.steps.length) {
      say((s.note || s.label) + " — step " + s.i + " of " + s.steps.length + ".");
      s.timer = setTimeout(advance, s.steps[s.i].wait == null ? 800 : s.steps[s.i].wait);
    } else {
      say(s.label + " finished. The last frame stays until you exit the simulator.");
    }
  }
  function stop(silent) {
    if (devSim) clearTimeout(devSim.timer);
    devSim = null;
    if (exit) exit.hidden = true;
    deck.querySelectorAll("[data-sim]").forEach((btn) => btn.classList.remove("on"));
    if (devSimSaved) {
      history = devSimSaved.history;
      rrPoints = devSimSaved.rrPoints;
      weekRR = devSimSaved.weekRR;
      // A simulated post-game card must not linger after leaving the simulator.
      postCard = devSimSaved.postCard;
      postUntil = devSimSaved.postUntil;
      devSimSaved = null;
      try { paintPost(); } catch (error) {}
    }
    if (silent) return;
    say("");
    try { tick(); } catch (error) {}
  }
  function run(key, label, steps) {
    if (devSim) { clearTimeout(devSim.timer); devSim = null; }
    keepHistory();
    const s = { key, label, steps, i: 0, state: null, timer: 0, note: "" };
    devSim = s;
    if (exit) exit.hidden = false;
    deck.querySelectorAll("[data-sim]").forEach((btn) => btn.classList.toggle("on", btn.dataset.sim === key));
    // Jump to the Live page so the scenario is visible straight away; Settings
    // remembers the Developer tab, so one click on Settings brings the deck back.
    try { if (typeof setTab === "function") setTab("live"); } catch (error) {}
    advance();
  }

  const lockedAgents = AGENTS.slice();
  const pending = () => lockedAgents.map(() => "Picking");

  const scenarios = {
    // Queue, pop, empty lobby, then everyone picks and locks in.
    queue() {
      const picking = pending();
      picking[0] = "Jett";
      const steps = [];
      steps.push({ wait: 0, apply(s) { s.state = base("In queue", { mode: "Competitive" }); s.state.party = partyRows("In queue"); s.state.friends = crewWith(["In queue", "In queue", "Online", "Online", "Offline"]); } });
      steps.push({ wait: 1800, apply(s) { s.state = base("Agent select", { map: "Ascent", mode: "Competitive", players: [] }); s.note = "Match found, lobby loading"; } });
      steps.push({ wait: 1300, apply(s) { s.state = base("Agent select", { map: "Ascent", mode: "Competitive", players: roster(picking) }); s.note = "Agent select, you locked Jett"; } });
      for (let i = 1; i < AGENTS.length; i += 1) {
        steps.push({ wait: 600, apply(s) {
          picking[i] = AGENTS[i];
          s.state = base("Agent select", { map: "Ascent", mode: "Competitive", players: roster(picking) });
          s.note = ["Mika", "Rin", "Sol", "Ash", "Nova", "Kite", "Ivy", "Lux", "Eve"][i - 1] + " locked " + AGENTS[i];
        } });
      }
      return steps;
    },
    // Straight to agent select with half the lobby still choosing.
    select() {
      const picking = pending();
      picking[0] = "Jett";
      picking[1] = "Sova";
      picking[5] = "Reyna";
      const order = [2, 6, 3, 7, 4, 8, 9];
      const steps = [];
      steps.push({ wait: 0, apply(s) { s.state = base("Agent select", { map: "Bind", mode: "Competitive", players: roster(picking), party: partyRows("Agent select"), friends: crewWith(["Agent select", "Agent select", "Online", "Online", "Offline"]) }); s.note = "Agent select"; } });
      for (const i of order) {
        steps.push({ wait: 650, apply(s) { picking[i] = AGENTS[i]; s.state = base("Agent select", { map: "Bind", mode: "Competitive", players: roster(picking) }); s.note = "Lock-in " + AGENTS[i]; } });
      }
      return steps;
    },
    // You are already in a game; the score ticks a few rounds.
    live() {
      const steps = [];
      const scores = [[3, 1], [4, 1], [4, 2], [5, 2], [6, 2], [6, 3]];
      scores.forEach(([a, b], n) => {
        steps.push({ wait: n === 0 ? 0 : 1100, apply(s) {
          s.state = base("In game", { party: partyRows("In game"), map: "Ascent", mode: "Competitive", score1: a, score2: b, players: roster(AGENTS, { stats: true, round: n * 2, youKills: 6 + n, youDeaths: 2 + Math.floor(n / 2) }) });
          s.note = "In game " + a + "–" + b;
        } });
      });
      return steps;
    },
    // In game from 0–0 to 13–9, round by round, then the post-game card.
    play() {
      const steps = [];
      let us = 0;
      let them = 0;
      let r = 0;
      steps.push({ wait: 0, apply(s) { s.state = base("In game", { party: partyRows("In game"), map: "Ascent", mode: "Competitive", score1: 0, score2: 0, players: roster(AGENTS, { stats: true, round: 0 }) }); s.note = "Game start 0–0"; } });
      while (us < 13 && them < 13) {
        r += 1;
        if (them < 9 && (us + them) % 3 === 0) them += 1; else us += 1;
        const a = us;
        const b = them;
        const round = r;
        steps.push({ wait: r === 1 ? 900 : 620, apply(s) {
          s.state = base("In game", { party: partyRows("In game"), map: "Ascent", mode: "Competitive", score1: a, score2: b, players: roster(AGENTS, { stats: true, round, youKills: Math.round(24 * round / 22), youDeaths: Math.round(15 * round / 22) }) });
          s.note = "Round " + round + " · " + a + "–" + b;
        } });
      }
      steps.push({ wait: 1300, apply(s) { s.state = base("Menu", { party: partyRows("In lobby"), recent: [finished(true)] }); s.note = "Match over, post-game card"; } });
      return steps;
    },
    win() {
      return [
        { wait: 0, apply(s) { s.state = base("In game", { party: partyRows("In game"), map: "Ascent", mode: "Competitive", score1: 12, score2: 11, players: roster(AGENTS, { stats: true, round: 22, youKills: 24, youDeaths: 15 }) }); s.note = "In game 12–11"; } },
        { wait: 1100, apply(s) { s.state = base("In game", { party: partyRows("In game"), map: "Ascent", mode: "Competitive", score1: 13, score2: 11, players: roster(AGENTS, { stats: true, round: 23, youKills: 26, youDeaths: 16 }) }); s.note = "Round won, 13–11"; } },
        { wait: 1400, apply(s) { s.state = base("Menu", { party: partyRows("In lobby"), recent: [finished(true)] }); s.note = "Post-game card"; } },
      ];
    },
    loss() {
      return [
        { wait: 0, apply(s) { s.state = base("In game", { party: partyRows("In game"), map: "Lotus", mode: "Competitive", score1: 11, score2: 12, players: roster(AGENTS, { stats: true, round: 22, youKills: 15, youDeaths: 18 }) }); s.note = "In game 11–12"; } },
        { wait: 1100, apply(s) { s.state = base("In game", { party: partyRows("In game"), map: "Lotus", mode: "Competitive", score1: 11, score2: 13, players: roster(AGENTS, { stats: true, round: 23, youKills: 16, youDeaths: 19 }) }); s.note = "Round lost, 11–13"; } },
        { wait: 1400, apply(s) { s.state = base("Menu", { party: partyRows("In lobby"), recent: [finished(false)] }); s.note = "Post-game card"; } },
      ];
    },
    // Friends moving through the states Riot reports for them.
    friends() {
      const timeline = [
        ["In queue", "Online", "Online", "Online", "Online"],
        ["Agent select", "Online", "Online", "Online", "Online"],
        [{ state: "In game", map: "Ascent", mode: "Competitive", score: "3–1" }, { state: "In queue" }, "Online", "Online", "Online"],
        [{ state: "In game", map: "Ascent", mode: "Competitive", score: "4–2" }, { state: "In queue" }, "In lobby", "Online", "Online"],
        ["Online", { state: "In queue" }, { state: "Agent select" }, "Online", "Online"],
        ["Online", { state: "In game", map: "Bind", mode: "Competitive", score: "5–4" }, { state: "Agent select" }, "Online", "Online"],
        ["Online", { state: "In game", map: "Bind", mode: "Competitive", score: "6–4" }, { state: "In game", map: "Haven", mode: "Competitive", score: "1–0" }, "Online", "AFK"],
        ["Online", { state: "In game", map: "Bind", mode: "Competitive", score: "9–6" }, { state: "In game", map: "Haven", mode: "Competitive", score: "7–5" }, "Online", "AFK"],
        ["Offline", "Online", { state: "In game", map: "Haven", mode: "Competitive", score: "9–8" }, "Online", "Online"],
        ["Online", "Online", "Online", "Online", "Online"],
      ];
      return timeline.map((states, n) => ({ wait: n === 0 ? 0 : 1300, apply(s) { s.state = base("Menu", { friends: crewWith(states) }); s.note = "Friends update " + (n + 1) + " of " + timeline.length; } }));
    },
    // A fresh RR point lands and the Live page's rank numbers update.
    rr() {
      const steps = [];
      steps.push({ wait: 0, apply(s) {
        s.state = base("Menu");
        const at = Date.now();
        const point = { tier: 18, rr: 64, rank: "Diamond 2", when: at, earned: 19, id: "sim-rr-" + at };
        rrPoints = rrPoints.concat([point]);
        weekRR = (Number(weekRR) || 0) + 19;
        const today = document.getElementById("today");
        if (today) today.dataset.key = "";
        paintToday(history);
        paintRR(document.getElementById("rr-slot"));
        if (typeof setTab === "function") setTab("live");
        s.note = "Rank and RR +19";
      } });
      steps.push({ wait: 1800, apply(s) {
        const at = Date.now();
        const last = rrPoints[rrPoints.length - 1] || {};
        const point = { tier: 18, rr: 45, rank: "Diamond 2", when: at, earned: -19, id: "sim-rr-" + at };
        rrPoints = rrPoints.concat([point]);
        weekRR = (Number(weekRR) || 0) - 19;
        const today = document.getElementById("today");
        if (today) today.dataset.key = "";
        paintToday(history);
        paintRR(document.getElementById("rr-slot"));
        s.note = "Rank and RR −19";
      } });
      return steps;
    },
  };
  const labels = { queue: "Match found flow", select: "Agent select and lock-ins", live: "Live game found", play: "Full game", win: "Post-game card (win)", loss: "Post-game card (loss)", friends: "Friend status changes", rr: "Rank and RR change" };

  deck.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-sim]");
    if (!btn) return;
    const key = btn.dataset.sim;
    if (!scenarios[key]) return;
    run(key, labels[key] || key, scenarios[key]());
  });
  if (exit) exit.onclick = () => stop(false);
  window.devSimStop = () => stop(false);
  // Leaving Settings (switching tabs) should not leave a half-played scenario
  // running forever; the simulator keeps going but the status follows the deck.
  window.devSimActive = () => !!devSim;
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", devSimInit);
  else devSimInit();
}
