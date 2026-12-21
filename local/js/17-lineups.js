// ---------- Lineups, inside Valvet ----------
// The Lineups button on Live and the Lineups tab used to open
// lineupsvalorant.com in the system browser. That site refuses to be framed
// (X-Frame-Options: SAMEORIGIN), so this viewer asks Valvet's own server for
// the same lineups the site shows (/api/lineups/search, /api/lineups/item) and
// every picture comes through /api/lineups/img. Nothing is fetched from the
// internet by the app window itself, and "Open on lineupsvalorant.com" stays
// one click away for the full site.
(function () {
  const SITE = "https://lineupsvalorant.com/";
  let view = null;
  let lastFocus = null;
  let optsKey = "";
  let scrollLock = false;
  const cur = { map: "", agent: "", start: 0, total: 0, items: [], busy: false, seq: 0, detail: null, detailSeq: 0, error: "", note: "", popular: false, fromEmbed: false };

  function n0(v) { const x = Number(v); return isFinite(x) ? x : 0; }
  function compact(n) {
    n = n0(n);
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M";
    if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + "k";
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function node(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function mapOptions() {
    const out = [];
    const sel = document.getElementById("lineup-map");
    if (sel && sel.options) for (const o of sel.options) if (o.value) out.push(o.value);
    return out;
  }
  function agentOptions() {
    const out = [];
    const sel = document.getElementById("lineup-agent");
    if (sel && sel.options) for (const o of sel.options) if (o.value) out.push(o.value);
    if (!out.length && typeof AGENTS !== "undefined" && Array.isArray(AGENTS)) for (const a of AGENTS) out.push(String(a));
    return out;
  }

  function siteUrl() {
    const q = [];
    if (cur.map) q.push("map=" + encodeURIComponent(cur.map));
    if (cur.agent) q.push("agent=" + encodeURIComponent(cur.agent));
    const base = SITE + "?" + q.join("&");
    return q.length ? base : SITE;
  }
  function openExternally(url) {
    // The Go server checks the address against its allow-list for
    // lineupsvalorant.com and opens it in the default browser.
    const target = String(url || "").trim() || siteUrl();
    fetch("/api/open?url=" + encodeURIComponent(target), { cache: "no-store" }).catch(() => {});
  }

  function build() {
    if (view) return view;
    const root = node("div", "lu-view");
    root.id = "lineups-view";
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "lineups-view-title");
    const card = node("div", "lu-card");
    const bar = node("header", "lu-bar");
    const heading = node("div", "lu-heading");
    const kicker = node("span", "lu-kicker", "Lineups");
    kicker.append(node("small", null, "inside Valvet · from lineupsvalorant.com"));
    const title = node("h2", null, "Lineups");
    title.id = "lineups-view-title";
    const sub = node("p", "lu-sub");
    sub.id = "lineups-view-sub";
    heading.append(kicker, title, sub);
    const actions = node("div", "lu-actions");
    // One click back to the list from any lineup, without hunting for the
    // small in-body back link.
    const backBtn = node("button", "tiny lu-top-back", "← All lineups");
    backBtn.type = "button";
    backBtn.id = "lineups-view-back";
    backBtn.title = "Back to the lineup list";
    backBtn.addEventListener("click", () => { backToList(); });
    const siteBtn = node("button", "tiny", "Open on site ↗");
    siteBtn.type = "button";
    siteBtn.id = "lineups-view-site";
    siteBtn.title = "Open this search on lineupsvalorant.com in your browser";
    const closeBtn = node("button", "tiny solid", "Close");
    closeBtn.type = "button";
    closeBtn.id = "lineups-view-close";
    actions.append(backBtn, siteBtn, closeBtn);
    bar.append(heading, actions);

    const filters = node("div", "lu-filters");
    const mapLabel = node("label", "field");
    mapLabel.append(node("span", null, "Map"));
    const mapSel = document.createElement("select");
    mapSel.id = "lineups-view-map";
    mapSel.setAttribute("aria-label", "Map");
    mapLabel.append(mapSel);
    const agentLabel = node("label", "field");
    agentLabel.append(node("span", null, "Agent"));
    const agentSel = document.createElement("select");
    agentSel.id = "lineups-view-agent";
    agentSel.setAttribute("aria-label", "Agent");
    agentLabel.append(agentSel);
    const go = node("button", "tiny", "Search");
    go.type = "button";
    go.id = "lineups-view-go";
    filters.append(mapLabel, agentLabel, go);

    const body = node("div", "lu-body");
    body.id = "lineups-view-body";
    body.tabIndex = -1;
    card.append(bar, filters, body);
    root.append(card);
    document.body.append(root);

    function fillFilters() {
      const maps = mapOptions();
      const agents = agentOptions();
      const key = maps.join("|") + "#" + agents.join("|");
      if (key !== optsKey) {
        optsKey = key;
        mapSel.replaceChildren(node("option", null, "Any map"));
        mapSel.firstChild.value = "";
        for (const m of maps) { const o = node("option", null, m); o.value = m; mapSel.append(o); }
        agentSel.replaceChildren(node("option", null, "Any agent"));
        agentSel.firstChild.value = "";
        for (const a of agents) { const o = node("option", null, a); o.value = a; agentSel.append(o); }
      }
      mapSel.value = maps.indexOf(cur.map) >= 0 ? cur.map : (cur.map ? "" : "");
      agentSel.value = agents.indexOf(cur.agent) >= 0 ? cur.agent : (cur.agent ? "" : "");
      if (cur.map && mapSel.value !== cur.map) {
        const o = node("option", null, cur.map); o.value = cur.map; mapSel.append(o); mapSel.value = cur.map;
      }
      if (cur.agent && agentSel.value !== cur.agent) {
        const o = node("option", null, cur.agent); o.value = cur.agent; agentSel.append(o); agentSel.value = cur.agent;
      }
    }

    mapSel.addEventListener("change", () => { cur.map = mapSel.value || ""; cur.start = 0; load(); });
    agentSel.addEventListener("change", () => { cur.agent = agentSel.value || ""; cur.start = 0; load(); });
    go.addEventListener("click", () => { cur.map = mapSel.value || ""; cur.agent = agentSel.value || ""; cur.start = 0; load(); });
    siteBtn.addEventListener("click", () => openExternally((cur.detail && cur.detail.id && cur.detail.site) || siteUrl()));
    closeBtn.addEventListener("click", close);
    root.addEventListener("mousedown", (e) => { if (e.target === root) close(); });
    root.__fillFilters = fillFilters;
    view = root;
    return view;
  }

  function subLine() {
    const parts = [cur.agent || "All agents", cur.map || "Any map"];
    if (cur.busy) parts.push("loading…");
    else if (cur.detail) parts.push("lineup #" + cur.detail.id);
    else if (!cur.error) {
      const shown = cur.items.length;
      if (cur.total > shown) parts.push(shown + " of " + compact(cur.total) + " lineups");
      else if (cur.total) parts.push(cur.total + (cur.total === 1 ? " lineup" : " lineups"));
      else parts.push("no lineups");
    }
    return parts.join(" · ");
  }

  function backToList() {
    // A lineup opened straight from the Lineups tab's own list has no list
    // inside the viewer to go back to: closing returns to that tab.
    if (cur.fromEmbed) {
      cur.detail = null;
      cur.detailSeq++;
      close();
      return;
    }
    cur.detail = null;
    cur.detailSeq++;
    render();
    const b = view && view.querySelector("#lineups-view-body");
    if (b) b.scrollTop = cur.scrollTop || 0;
    const again = document.getElementById("lineups-view-back");
    if (again && typeof again.focus === "function") { try { again.focus({ preventScroll: true }); } catch (e) {} }
  }

  function render() {
    if (!view) return;
    view.classList.toggle("in-detail", !!cur.detail);
    view.__fillFilters();
    const sub = view.querySelector("#lineups-view-sub");
    const body = view.querySelector("#lineups-view-body");
    if (sub) sub.textContent = subLine();
    const keepFocus = document.activeElement && document.activeElement.closest && document.activeElement.closest("#lineups-view") ? document.activeElement.id : "";
    body.replaceChildren();

    if (cur.detail) { renderDetail(body); }
    else if (cur.busy && !cur.items.length) {
      body.append(node("div", "lu-loading", "Fetching lineups from lineupsvalorant.com…"));
    } else {
      renderList(body);
    }
    if (keepFocus) { const again = document.getElementById(keepFocus); if (again && typeof again.focus === "function") { try { again.focus({ preventScroll: true }); } catch (e) {} } }
  }

  function renderList(body) {
    const head = node("div", "lu-head");
    const left = node("b");
    if (cur.popular) left.textContent = "Popular lineups" + (cur.map ? " on " + cur.map : "");
    else if (cur.agent || cur.map) left.textContent = "Top " + (cur.agent || "") + " lineups" + (cur.map ? " on " + cur.map : "");
    else left.textContent = "Top lineups";
    const right = node("span");
    if (cur.total > cur.items.length) right.textContent = "Showing " + cur.items.length + " of " + compact(cur.total);
    else if (cur.total) right.textContent = cur.total + (cur.total === 1 ? " lineup" : " lineups");
    head.append(left, right);
    body.append(head);

    if (cur.error) {
      const bad = node("p", "lu-note bad", cur.error);
      bad.setAttribute("role", "alert");
      body.append(bad);
    }
    if (cur.note) body.append(node("p", "lu-note", cur.note));

    if (!cur.items.length) {
      if (cur.busy) { body.append(node("div", "lu-loading", "Searching…")); return; }
      const empty = node("div", "lu-empty");
      empty.append(node("b", null, "No lineups to show here"), node("span", null, cur.error ? "Valvet could not reach lineupsvalorant.com just now. Try again in a moment." : "lineupsvalorant.com has nothing for this map and agent yet. Try another map or agent, or open the full site."));
      const open = node("button", "tiny", "Open lineupsvalorant.com ↗");
      open.type = "button";
      open.addEventListener("click", () => openExternally(siteUrl()));
      empty.append(open);
      body.append(empty);
      return;
    }

    const grid = node("div", "lu-grid");
    for (const item of cur.items) grid.append(tile(item));
    body.append(grid);

    if (cur.total > cur.items.length) {
      const more = node("div", "lu-more");
      const btn = node("button", "tiny", "Show more lineups");
      btn.type = "button";
      btn.id = "lineups-view-more";
      btn.disabled = !!cur.busy;
      btn.addEventListener("click", () => { cur.start = cur.items.length; load(true); });
      more.append(btn);
      body.append(more);
    }
    if (cur.busy) body.append(node("div", "lu-loading", "Loading more lineups…"));

    const src = node("p", "lu-src", "Lineups, pictures and step guides come from lineupsvalorant.com. Valvet shows them here instead of sending you to the browser; nothing loads from the site inside the app window except through Valvet's own server.");
    body.append(src);
  }

  function tile(item) {
    const btn = node("button", "lu-tile");
    btn.type = "button";
    btn.dataset.id = String(item.id || "");
    const shot = node("div", "lu-shot");
    if (item.thumb) {
      const img = document.createElement("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = "";
      img.src = item.thumb;
      img.addEventListener("error", () => { shot.classList.add("noimg"); img.remove(); });
      shot.append(img);
    }
    if (item.agentIcon) {
      const a = document.createElement("img");
      a.className = "lu-agent";
      a.loading = "lazy";
      a.alt = item.agent ? item.agent + " icon" : "";
      a.src = item.agentIcon;
      a.addEventListener("error", () => a.remove());
      shot.append(a);
    }
    const icons = Array.isArray(item.abilityIcons) ? item.abilityIcons.slice(0, 3) : [];
    if (icons.length) {
      const wrap = node("div", "lu-abil");
      for (const src of icons) {
        const a = document.createElement("img");
        a.loading = "lazy";
        a.alt = "";
        a.src = src;
        a.addEventListener("error", () => a.remove());
        wrap.append(a);
      }
      shot.append(wrap);
    }
    const info = node("div", "lu-info");
    info.append(node("span", "lu-title", item.title || "Lineup"));
    const from = String(item.start || "").trim();
    const to = String(item.end || "").trim();
    let pos = "";
    if (from && to && from !== to) pos = "From " + from + " to " + to;
    else if (from) pos = from;
    if (pos) info.append(node("span", "lu-pos", pos));
    const chips = node("div", "lu-chips");
    if (item.map) chips.append(node("span", "lu-chip map", item.map));
    const abil = Array.isArray(item.abilities) ? item.abilities.filter(Boolean).join(" · ") : "";
    if (abil) chips.append(node("span", "lu-chip", abil));
    if (item.agent && !abil) chips.append(node("span", "lu-chip", item.agent));
    if (chips.childNodes.length) info.append(chips);
    btn.append(shot, info);
    btn.addEventListener("click", () => openItem(item));
    return btn;
  }

  function openItem(item) {
    const id = n0(item && item.id);
    if (!id) return;
    // Tiles also live in the Lineups tab's embedded list, where the viewer
    // has never been opened. Build and show it before rendering the detail,
    // otherwise render() has nothing to paint into and the click does nothing.
    const fromEmbed = !view || view.hidden;
    if (fromEmbed) {
      cur.fromEmbed = true;
      showView();
    } else {
      cur.fromEmbed = false;
    }
    cur.detail = { id: id, loading: true, item: item };
    const seq = ++cur.detailSeq;
    render();
    const body = view.querySelector("#lineups-view-body");
    if (body) body.scrollTop = 0;
    fetch("/api/lineups/item?id=" + encodeURIComponent(id), { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data) => {
        if (seq !== cur.detailSeq || !cur.detail) return;
        if (!data || !data.ok) {
          cur.detail = { id: id, loading: false, error: (data && data.error) || "lineupsvalorant.com did not send this lineup. Try again in a moment.", item: item };
        } else {
          cur.detail = data;
        }
        render();
      });
  }

  function renderDetail(body) {
    const d = cur.detail;
    const back = node("button", "tiny lu-back", "← Back to lineups");
    back.type = "button";
    back.id = "lineups-view-back";
    back.addEventListener("click", backToList);
    body.append(back);
    const seed = d.item || {};
    const titleText = d.title || seed.title || "Lineup";
    body.append(node("h3", "lu-detail-title", titleText));
    const meta = node("div", "lu-detail-meta");
    const map = d.map || seed.map || "";
    if (map) meta.append(node("span", "lu-chip map", map));
    const from = String(d.start || seed.start || "").trim();
    const to = String(d.end || seed.end || "").trim();
    if (from && to && from !== to) meta.append(node("span", "lu-chip", "From " + from + " to " + to));
    else if (from) meta.append(node("span", "lu-chip", from));
    const abil = (Array.isArray(d.abilities) && d.abilities.length ? d.abilities : (seed.abilities || [])).filter(Boolean);
    const agent = d.agent || seed.agent || "";
    if (agent) meta.append(node("span", "lu-chip", (abil.length ? abil.join(" · ") + " · " : "") + agent));
    else if (abil.length) meta.append(node("span", "lu-chip", abil.join(" · ")));
    if (n0(d.views)) meta.append(node("span", "lu-chip", compact(d.views) + " views"));
    if (n0(d.likes)) meta.append(node("span", "lu-chip", compact(d.likes) + " likes"));
    if (d.author) meta.append(node("span", "lu-chip", "by " + d.author + (d.verified ? " ✓" : "")));
    body.append(meta);

    if (d.loading) { body.append(node("div", "lu-loading", "Loading the step-by-step guide…")); return; }
    if (d.error) {
      const bad = node("p", "lu-note bad", d.error);
      bad.setAttribute("role", "alert");
      body.append(bad);
      const open = node("button", "tiny", "Open this lineup on lineupsvalorant.com ↗");
      open.type = "button";
      open.addEventListener("click", () => openExternally(d.site || seed.site || SITE));
      body.append(open);
      return;
    }

    const grid = node("div", "lu-detail");
    const steps = node("div", "lu-steps");
    const images = Array.isArray(d.images) ? d.images : [];
    images.forEach((src, i) => {
      const fig = node("figure", "lu-step");
      const img = document.createElement("img");
      img.loading = i === 0 ? "eager" : "lazy";
      img.src = src;
      img.alt = titleText + " — step " + (i + 1) + " of " + images.length;
      fig.append(img, node("figcaption", null, "Step " + (i + 1) + " of " + images.length + " · position and aim"));
      steps.append(fig);
    });
    const text = node("div", "lu-text");
    const lines = Array.isArray(d.lines) ? d.lines : [];
    lines.forEach((line, i) => text.append(node("p", i === 0 && lines.length > 1 ? "lead" : null, line)));
    if (!lines.length) text.append(node("p", "lead", "This lineup has no written steps on lineupsvalorant.com — the pictures carry it."));
    const open = node("button", "tiny", "Open on lineupsvalorant.com ↗");
    open.type = "button";
    open.addEventListener("click", () => openExternally(d.site || SITE));
    text.append(open);
    grid.append(steps, text);
    body.append(grid);
    if (images.length) {
      let ok = 0;
      steps.querySelectorAll("img").forEach((img) => { img.addEventListener("load", () => { ok++; }); });
    }
    body.append(node("p", "lu-src", "Step pictures and text are the author's, from lineupsvalorant.com" + (d.author ? " (by " + d.author + ")" : "") + ". Valvet shows them read-only; saving, liking and commenting stay on the site."));
  }

  async function load(append) {
    const seq = ++cur.seq;
    cur.busy = true;
    cur.error = "";
    if (!append) { cur.items = []; cur.total = 0; cur.note = ""; cur.popular = false; cur.start = 0; cur.detail = null; cur.detailSeq++; cur.scrollTop = 0; }
    const scrollTop = view ? view.querySelector("#lineups-view-body").scrollTop : 0;
    render();
    if (!append && view) view.querySelector("#lineups-view-body").scrollTop = 0;
    const q = ["start=" + encodeURIComponent(cur.start)];
    if (cur.map) q.push("map=" + encodeURIComponent(cur.map));
    if (cur.agent) q.push("agent=" + encodeURIComponent(cur.agent));
    let data = null;
    try {
      const res = await fetch("/api/lineups/search?" + q.join("&"), { cache: "no-store" });
      if (res.ok) data = await res.json();
    } catch (e) { data = null; }
    if (seq !== cur.seq) return;
    cur.busy = false;
    if (!data || !data.ok) {
      if (!append) { cur.items = []; cur.total = 0; }
      cur.error = (data && data.error) || "lineupsvalorant.com did not answer. Check the connection and try again.";
    } else {
      const items = Array.isArray(data.items) ? data.items : [];
      cur.items = append ? cur.items.concat(items) : items;
      cur.total = n0(data.total);
      cur.note = data.note || "";
      cur.popular = !!data.popular;
      cur.error = items.length ? "" : cur.error;
    }
    render();
    if (append && view) { const b = view.querySelector("#lineups-view-body"); if (b) b.scrollTop = scrollTop; }
  }

  function onKey(e) {
    if (!view || view.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
  }

  // Build (if needed), fill the filter lists and show the viewer. Shared by
  // the Live/Lineups buttons and by a tile click in the embedded list.
  function showView() {
    const root = build();
    fillFromPage(root);
    if (root.hidden) {
      lastFocus = document.activeElement;
      root.hidden = false;
      document.addEventListener("keydown", onKey, true);
    }
    return root;
  }

  function openLineups(map, agent) {
    cur.map = String(map || "").trim();
    cur.agent = String(agent || "").trim();
    cur.start = 0;
    cur.detail = null;
    cur.fromEmbed = false;
    cur.items = [];
    cur.total = 0;
    cur.error = "";
    cur.note = "";
    const root = showView();
    const closeBtn = root.querySelector("#lineups-view-close");
    if (closeBtn) closeBtn.focus();
    load();
  }

  function fillFromPage(root) {
    // The Lineups tab may not have been painted yet (the viewer can open from
    // Live), so borrow its map and agent lists if they are there.
    if (!mapOptions().length && typeof paintLineups === "function") { try { paintLineups(); } catch (e) {} }
    if (root && root.__fillFilters) root.__fillFilters();
  }

  function close() {
    if (!view || view.hidden) return;
    view.hidden = true;
    document.removeEventListener("keydown", onKey, true);
    cur.seq++;
    cur.detailSeq++;
    cur.fromEmbed = false;
    const back = lastFocus && document.contains(lastFocus) ? lastFocus : null;
    lastFocus = null;
    if (back && typeof back.focus === "function") { try { back.focus({ preventScroll: true }); } catch (e) {} }
  }

  // The Lineups page keeps its own list on the page, so it never looks blank:
  // it asks for lineups for the chosen map and agent (defaulting to the most
  // played ones) and draws the same tiles the pop-up uses.
  let embedSeq = 0;
  async function embedInto(root, map, agent) {
    if (!root) return;
    const seq = ++embedSeq;
    root.replaceChildren(node("div", "lu-loading", "Fetching lineups…"));
    const q = ["start=0"];
    if (map) q.push("map=" + encodeURIComponent(map));
    if (agent) q.push("agent=" + encodeURIComponent(agent));
    let data = null;
    try {
      const res = await fetch("/api/lineups/search?" + q.join("&"), { cache: "no-store" });
      if (res.ok) data = await res.json();
    } catch (e) { data = null; }
    if (seq !== embedSeq) return;
    root.replaceChildren();
    const head = node("div", "lu-head");
    head.append(node("b", null, agent ? agent + " lineups" + (map ? " on " + map : "") : "Top lineups" + (map ? " on " + map : "")));
    const items = data && data.ok && Array.isArray(data.items) ? data.items : [];
    const total = data && data.ok ? n0(data.total) : 0;
    if (items.length) head.append(node("span", null, total > items.length ? "Showing " + items.length + " of " + compact(total) : String(total || items.length) + (total === 1 ? " lineup" : " lineups")));
    root.append(head);
    if (!items.length) {
      root.append(node("p", "lu-note", data && data.ok ? "No lineups for this pick yet. Try another map or agent above." : "Lineups could not be loaded right now. Try again in a moment."));
      return;
    }
    const grid = node("div", "lu-grid");
    for (const item of items) grid.append(tile(item));
    root.append(grid);
    root.append(node("p", "lu-src", "Lineups and pictures come from lineupsvalorant.com. Pick a tile to read it here."));
  }
  window.valvetLineupsEmbed = embedInto;

  window.openLineups = openLineups;
  window.closeLineups = close;
})();
