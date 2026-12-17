// i18n lives in one shared scope so the concatenated bundle can call
// tr()/fmtDate()/fmtNumber() from any file. Locale choice also drives
// Intl date, time, number, and percent formatting.
const I18N = (() => {
  const SUPPORTED = ["en-US", "en-GB", "es", "fr", "de", "pt-BR"];
  const DEFAULT_LOCALE = "en-US";
  const LANGUAGE_NAMES = {
    "en-US": "English (US)", "en-GB": "English (UK)", "es": "Español", "fr": "Français", "de": "Deutsch", "pt-BR": "Português (Brasil)",
  };
  const NAV = {
    "en-US": {
      "nav.live": "Live", "nav.friends": "Friends", "nav.history": "History", "nav.session": "Session",
      "nav.seen": "Seen", "nav.store": "Store", "nav.bundle": "Bundle", "nav.esports": "Esports",
      "nav.loadout": "Collection", "nav.agents": "Agents", "nav.profile": "Profile", "nav.pass": "Pass",
      "nav.records": "Records", "nav.coach": "Coach", "nav.rivals": "Rivals", "nav.maps": "Maps", "nav.lineups": "Lineups", "nav.deaths": "Spots", "nav.clutches": "Clutches", "nav.highlights": "Highlights",
      "nav.queues": "Queues", "nav.team": "Premier", "nav.news": "News", "nav.patches": "Patches",
      "nav.alerts": "Watch", "nav.crosshairs": "Crosshairs", "nav.game": "Game", "nav.settings": "Settings",
      "group.play": "Play", "group.locker": "Locker", "group.book": "Book", "group.more": "More",
    },
    "en-GB": {
      "nav.live": "Live", "nav.friends": "Friends", "nav.history": "History", "nav.session": "Session",
      "nav.seen": "Seen", "nav.store": "Store", "nav.bundle": "Bundle", "nav.esports": "Esports",
      "nav.loadout": "Collection", "nav.agents": "Agents", "nav.profile": "Profile", "nav.pass": "Pass",
      "nav.records": "Records", "nav.coach": "Coach", "nav.rivals": "Rivals", "nav.maps": "Maps", "nav.lineups": "Lineups", "nav.deaths": "Spots", "nav.clutches": "Clutches", "nav.highlights": "Highlights",
      "nav.queues": "Queues", "nav.team": "Premier", "nav.news": "News", "nav.patches": "Patch notes",
      "nav.alerts": "Watch", "nav.crosshairs": "Crosshairs", "nav.game": "Game", "nav.settings": "Settings",
      "group.play": "Play", "group.locker": "Locker", "group.book": "Book", "group.more": "More",
    },
    "es": {
      "nav.live": "En vivo", "nav.friends": "Amigos", "nav.history": "Historial", "nav.session": "Sesión",
      "nav.seen": "Vistos", "nav.store": "Tienda", "nav.bundle": "Pase", "nav.esports": "Esports",
      "nav.loadout": "Colección", "nav.agents": "Agentes", "nav.profile": "Perfil", "nav.pass": "Pase",
      "nav.records": "Récords", "nav.coach": "Coach", "nav.rivals": "Rivals", "nav.maps": "Mapas", "nav.lineups": "Lineups", "nav.deaths": "Zonas", "nav.clutches": "Clutches", "nav.highlights": "Temps forts",
      "nav.queues": "Colas", "nav.team": "Premier", "nav.news": "Noticias", "nav.patches": "Parches",
      "nav.alerts": "Seguimiento", "nav.crosshairs": "Mirillas", "nav.game": "Juego", "nav.settings": "Ajustes",
      "group.play": "Jugar", "group.locker": "Taquilla", "group.book": "Libro", "group.more": "Más",
    },
    "fr": {
      "nav.live": "En direct", "nav.friends": "Amis", "nav.history": "Historique", "nav.session": "Session",
      "nav.seen": "Vus", "nav.store": "Boutique", "nav.bundle": "Pack", "nav.esports": "Esports",
      "nav.loadout": "Collection", "nav.agents": "Agents", "nav.profile": "Profil", "nav.pass": "Passe",
      "nav.records": "Records", "nav.coach": "Coach", "nav.rivals": "Rivals", "nav.maps": "Cartes", "nav.lineups": "Lineups", "nav.deaths": "Positions", "nav.clutches": "Clutches", "nav.highlights": "Destacados",
      "nav.queues": "Files", "nav.team": "Premier", "nav.news": "Actus", "nav.patches": "Notes de version",
      "nav.alerts": "Suivi", "nav.crosshairs": "Réticules", "nav.game": "Jeu", "nav.settings": "Réglages",
      "group.play": "Jouer", "group.locker": "Casier", "group.book": "Carnet", "group.more": "Plus",
    },
    "de": {
      "nav.live": "Live", "nav.friends": "Freunde", "nav.history": "Verlauf", "nav.session": "Sitzung",
      "nav.seen": "Gesehen", "nav.store": "Shop", "nav.bundle": "Bundle", "nav.esports": "Esports",
      "nav.loadout": "Sammlung", "nav.agents": "Agenten", "nav.profile": "Profil", "nav.pass": "Pass",
      "nav.records": "Rekorde", "nav.coach": "Coach", "nav.rivals": "Rivals", "nav.maps": "Karten", "nav.lineups": "Lineups", "nav.deaths": "Orte", "nav.clutches": "Clutches", "nav.highlights": "Highlights",
      "nav.queues": "Warteschlangen", "nav.team": "Premier", "nav.news": "News", "nav.patches": "Patches",
      "nav.alerts": "Beobachtung", "nav.crosshairs": "Fadenkreuze", "nav.game": "Spiel", "nav.settings": "Einstellungen",
      "group.play": "Spielen", "group.locker": "Spind", "group.book": "Buch", "group.more": "Mehr",
    },
    "pt-BR": {
      "nav.live": "Ao vivo", "nav.friends": "Amigos", "nav.history": "Histórico", "nav.session": "Sessão",
      "nav.seen": "Vistos", "nav.store": "Loja", "nav.bundle": "Pacote", "nav.esports": "Esports",
      "nav.loadout": "Coleção", "nav.agents": "Agentes", "nav.profile": "Perfil", "nav.pass": "Passe",
      "nav.records": "Recordes", "nav.coach": "Coach", "nav.rivals": "Rivals", "nav.maps": "Mapas", "nav.lineups": "Lineups", "nav.deaths": "Locais", "nav.clutches": "Clutches", "nav.highlights": "Destaques",
      "nav.queues": "Filas", "nav.team": "Premier", "nav.news": "Notícias", "nav.patches": "Atualizações",
      "nav.alerts": "Monitorar", "nav.crosshairs": "Miras", "nav.game": "Jogo", "nav.settings": "Configurações",
      "group.play": "Jogar", "group.locker": "Armário", "group.book": "Livro", "group.more": "Mais",
    },
  };
  const EXTRA = {
    "en-US": {
      "status.tab": "{name} tab", "status.update": "Update {version} is available",
      "ui.close": "Close", "ui.save": "Save", "ui.cancel": "Cancel", "ui.loading": "Loading…",
      "ui.search": "Search", "ui.noMatches": "No matches.", "ui.more": "Show more", "ui.less": "Show less",
      "ui.settingsSearch": "Search settings", "ui.resetTab": "Reset this tab", "ui.calendar": "Add VCT calendar",
      "ui.remind": "Remind me one day before", "ui.streamer": "Streamer mode", "ui.sessions": "Session guard",
      "ui.break": "Take a break", "ui.webhook": "Outbound webhooks", "ui.backup": "Local restore points",
      "ui.sync": "Encrypted folder sync", "ui.command": "Command palette",
    },
    "en-GB": {
      "status.tab": "{name} tab", "status.update": "Update {version} is available",
      "ui.close": "Close", "ui.save": "Save", "ui.cancel": "Cancel", "ui.loading": "Loading…",
      "ui.search": "Search", "ui.noMatches": "No matches.", "ui.more": "Show more", "ui.less": "Show less",
      "ui.settingsSearch": "Search settings", "ui.resetTab": "Reset this tab", "ui.calendar": "Add VCT calendar",
      "ui.remind": "Remind me one day before", "ui.streamer": "Streamer mode", "ui.sessions": "Session guard",
      "ui.break": "Take a break", "ui.webhook": "Outbound webhooks", "ui.backup": "Local restore points",
      "ui.sync": "Encrypted folder sync", "ui.command": "Command palette",
    },
    "es": {
      "status.tab": "Pestaña {name}", "status.update": "La actualización {version} está disponible",
      "ui.close": "Cerrar", "ui.save": "Guardar", "ui.cancel": "Cancelar", "ui.loading": "Cargando…",
      "ui.search": "Buscar", "ui.noMatches": "Sin resultados.", "ui.more": "Mostrar más", "ui.less": "Mostrar menos",
      "ui.settingsSearch": "Buscar ajustes", "ui.resetTab": "Restablecer esta pestaña", "ui.calendar": "Añadir calendario VCT",
      "ui.remind": "Recordarme un día antes", "ui.streamer": "Modo streamer", "ui.sessions": "Control de sesión",
      "ui.break": "Tomar un descanso", "ui.webhook": "Webhooks salientes", "ui.backup": "Puntos de restauración",
      "ui.sync": "Sincronización cifrada", "ui.command": "Paleta de comandos",
    },
    "fr": {
      "status.tab": "Onglet {name}", "status.update": "La mise à jour {version} est disponible",
      "ui.close": "Fermer", "ui.save": "Enregistrer", "ui.cancel": "Annuler", "ui.loading": "Chargement…",
      "ui.search": "Rechercher", "ui.noMatches": "Aucun résultat.", "ui.more": "Afficher plus", "ui.less": "Afficher moins",
      "ui.settingsSearch": "Rechercher dans les réglages", "ui.resetTab": "Réinitialiser cet onglet", "ui.calendar": "Ajouter le calendrier VCT",
      "ui.remind": "Me rappeler un jour avant", "ui.streamer": "Mode streamer", "ui.sessions": "Garde de session",
      "ui.break": "Faire une pause", "ui.webhook": "Webhooks sortants", "ui.backup": "Points de restauration",
      "ui.sync": "Synchronisation chiffrée", "ui.command": "Palette de commandes",
    },
    "de": {
      "status.tab": "Tab {name}", "status.update": "Update {version} ist verfügbar",
      "ui.close": "Schließen", "ui.save": "Speichern", "ui.cancel": "Abbrechen", "ui.loading": "Wird geladen…",
      "ui.search": "Suchen", "ui.noMatches": "Keine Treffer.", "ui.more": "Mehr anzeigen", "ui.less": "Weniger anzeigen",
      "ui.settingsSearch": "Einstellungen durchsuchen", "ui.resetTab": "Diesen Tab zurücksetzen", "ui.calendar": "VCT-Kalender hinzufügen",
      "ui.remind": "Einen Tag vorher erinnern", "ui.streamer": "Streamer-Modus", "ui.sessions": "Sitzungsschutz",
      "ui.break": "Pause machen", "ui.webhook": "Ausgehende Webhooks", "ui.backup": "Wiederherstellungspunkte",
      "ui.sync": "Verschlüsselte Ordnersynchronisierung", "ui.command": "Befehlspalette",
    },
    "pt-BR": {
      "status.tab": "Aba {name}", "status.update": "A atualização {version} está disponível",
      "ui.close": "Fechar", "ui.save": "Salvar", "ui.cancel": "Cancelar", "ui.loading": "Carregando…",
      "ui.search": "Pesquisar", "ui.noMatches": "Nenhum resultado.", "ui.more": "Mostrar mais", "ui.less": "Mostrar menos",
      "ui.settingsSearch": "Pesquisar configurações", "ui.resetTab": "Redefinir esta aba", "ui.calendar": "Adicionar calendário VCT",
      "ui.remind": "Lembrar um dia antes", "ui.streamer": "Modo streamer", "ui.sessions": "Proteção de sessão",
      "ui.break": "Fazer uma pausa", "ui.webhook": "Webhooks de saída", "ui.backup": "Pontos de restauração",
      "ui.sync": "Sincronização criptografada", "ui.command": "Paleta de comandos",
    },
  };
  const STRINGS = {};
  for (const locale of SUPPORTED) STRINGS[locale] = Object.assign({}, NAV[locale], EXTRA[locale]);
  const state = { locale: DEFAULT_LOCALE };

  function normalize(value) {
    const tag = String(value || "").replace("_", "-");
    if (SUPPORTED.includes(tag)) return tag;
    if (/^en(-|$)/i.test(tag)) return tag.toLowerCase() === "en-gb" ? "en-GB" : DEFAULT_LOCALE;
    return "";
  }

  function pickLocale() {
    try {
      const saved = normalize(localStorage.getItem("valvet-locale"));
      if (saved) return saved;
    } catch (error) {}
    const nav = typeof navigator !== "undefined" ? navigator : {};
    const langs = Array.isArray(nav.languages) && nav.languages.length ? nav.languages : [nav.language];
    for (const lang of langs) {
      const exact = normalize(lang);
      if (exact) return exact;
    }
    return DEFAULT_LOCALE;
  }

  function setLocale(value) {
    const next = normalize(value);
    if (!next) return state.locale;
    state.locale = next;
    try { localStorage.setItem("valvet-locale", next); } catch (error) {}
    if (typeof document !== "undefined") {
      if (document.documentElement) document.documentElement.lang = next;
      apply();
    }
    return next;
  }

  function t(key, vars) {
    const table = STRINGS[state.locale] || STRINGS[DEFAULT_LOCALE];
    let text = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : key;
    if (vars) {
      for (const name of Object.keys(vars)) text = text.split("{" + name + "}").join(String(vars[name]));
    }
    return text;
  }

  function has(key) {
    const table = STRINGS[state.locale] || STRINGS[DEFAULT_LOCALE];
    return Object.prototype.hasOwnProperty.call(table, key);
  }

  function apply(root) {
    const scope = root || (typeof document !== "undefined" ? document : null);
    if (!scope || !scope.querySelectorAll) return;
    for (const node of scope.querySelectorAll("[data-i18n]")) {
      const key = node.getAttribute("data-i18n");
      if (key) node.textContent = t(key);
    }
    for (const node of scope.querySelectorAll("[data-i18n-placeholder]")) {
      const key = node.getAttribute("data-i18n-placeholder");
      if (key) node.setAttribute("placeholder", t(key));
    }
    // Page hero titles follow the sidebar labels so switching language changes
    // the whole shell, not just the nav.
    for (const pane of scope.querySelectorAll('section[id^="pane-"]')) {
      const name = String(pane.id || "").replace(/^pane-/, "");
      const key = "nav." + name;
      if (!has(key)) continue;
      const title = pane.querySelector(".page-hero h1");
      if (title) title.textContent = t(key);
    }
    const localeSelect = scope.querySelector ? scope.querySelector("#set-locale") : null;
    if (localeSelect) localeSelect.value = state.locale;
  }

  function fmtDate(value, options) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const opts = Object.assign({ year: "numeric", month: "short", day: "numeric" }, options || {});
    return new Intl.DateTimeFormat(state.locale, opts).format(date);
  }

  function fmtTime(value, options) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(state.locale, options || { hour: "numeric", minute: "2-digit" }).format(date);
  }

  function fmtDateTime(value, options) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const opts = options || { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" };
    return new Intl.DateTimeFormat(state.locale, opts).format(date);
  }

  function fmtStamp(value) {
    return fmtDateTime(value, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function fmtNumber(value, options) {
    const n = Number(value);
    if (!Number.isFinite(n)) return "";
    return new Intl.NumberFormat(state.locale, options || {}).format(n);
  }

  function fmtPercent(value, digits) {
    const n = Number(value);
    if (!Number.isFinite(n)) return "";
    return new Intl.NumberFormat(state.locale, {
      style: "percent", minimumFractionDigits: digits || 0, maximumFractionDigits: digits || 0,
    }).format(n);
  }

  state.locale = pickLocale();
  if (typeof document !== "undefined") {
    if (document.documentElement) document.documentElement.lang = state.locale;
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => apply());
    else apply();
  }

  return {
    t, apply, has, setLocale, locale: () => state.locale, fmtDate, fmtTime, fmtDateTime, fmtStamp,
    fmtNumber, fmtPercent, supported: SUPPORTED.slice(), languageName: (code) => LANGUAGE_NAMES[code] || code,
  };
})();

function tr(key, vars) { return I18N.t(key, vars); }
function fmtDate(value, options) { return I18N.fmtDate(value, options); }
function fmtNumber(value, options) { return I18N.fmtNumber(value, options); }
function fmtPercent(value, digits) { return I18N.fmtPercent(value, digits); }
function fmtTime(value, options) { return I18N.fmtTime(value, options); }
function fmtDateTime(value, options) { return I18N.fmtDateTime(value, options); }
function fmtStamp(value) { return I18N.fmtStamp(value); }

// announce() writes to the shared polite live region so screen readers hear
// tab switches and async status changes without moving focus.
function announce(text) {
  const node = typeof document !== "undefined" && document.getElementById ? document.getElementById("sr-status") : null;
  if (!node || !text) return;
  node.textContent = "";
  node.textContent = String(text);
}

      (function valvetFetchToken() {
        const meta = document.querySelector('meta[name="valvet-token"]');
        const token = (meta && meta.content) || "";
        if (!token || typeof window.fetch !== "function") return;
        const raw = window.fetch.bind(window);
        window.valvetToken = token;
        window.fetch = function (input, init) {
          const req = Object.assign({}, init || {});
          const url = typeof input === "string" ? input : (input && input.url) || "";
          const same = !/^[a-z][a-z0-9+.-]*:\/\//i.test(url) || url.startsWith(location.origin + "/") || url === location.origin;
          if (same) {
            const method = String(req.method || (input && input.method) || "GET").toUpperCase();
            if (method !== "GET" && method !== "HEAD") {
              const headers = new Headers(req.headers || (input && input.headers) || undefined);
              headers.set("X-Valvet-Token", token);
              req.headers = headers;
            }
            req.credentials = "same-origin";
          }
          return raw(input, req);
        };
      })();
      (function migrateValvetKeys() {
        const legacy = "velvet-";
        const found = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith(legacy)) found.push(key);
        }
        for (const key of found) {
          const next = "valvet-" + key.slice(legacy.length);
          if (localStorage.getItem(next) == null) localStorage.setItem(next, localStorage.getItem(key) || "");
          localStorage.removeItem(key);
        }
        const read = Storage.prototype.getItem;
        const write = Storage.prototype.setItem;
        const drop = Storage.prototype.removeItem;
        const mapKey = (key) => (typeof key === "string" && key.startsWith(legacy) ? "valvet-" + key.slice(legacy.length) : key);
        Storage.prototype.getItem = function (key) {
          const next = mapKey(key);
          const value = read.call(this, next);
          if (value != null || next === key) return value;
          return read.call(this, key);
        };
        Storage.prototype.setItem = function (key, value) {
          const next = mapKey(key);
          write.call(this, next, String(value));
          if (next !== key) drop.call(this, key);
          if (typeof next === "string" && next.startsWith("valvet-")) markPrefsDirty();
        };
        Storage.prototype.removeItem = function (key) {
          const next = mapKey(key);
          drop.call(this, next);
          if (next !== key) drop.call(this, key);
          markPrefsDirty();
        };
      })();
      let prefsTimer = 0;
      let prefsSent = "";
      function markPrefsDirty() {
        clearTimeout(prefsTimer);
        prefsTimer = setTimeout(rememberPrefs, 400);
      }
      function rememberPrefs() {
        const bag = {};
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith("valvet-")) bag[key] = localStorage.getItem(key) || "";
        }
        if (!Object.keys(bag).length) return;
        const text = JSON.stringify(bag);
        if (text === prefsSent) return;
        prefsSent = text;
        try {
          const req = new XMLHttpRequest();
          req.open("POST", "/api/prefs", false);
          req.setRequestHeader("Content-Type", "application/json");
          req.send(text);
        } catch {}
      }
      function restorePrefs() {
        try {
          const req = new XMLHttpRequest();
          req.open("GET", "/api/prefs", false);
          req.send();
          const disk = JSON.parse(req.responseText || "{}");
          if (!disk || typeof disk !== "object") return;
          Object.keys(disk).forEach((key) => {
            if (!key.startsWith("valvet-") || typeof disk[key] !== "string") return;
            const cur = localStorage.getItem(key);
            if (cur == null || cur === "") localStorage.setItem(key, disk[key]);
          });
        } catch {}
        rememberPrefs();
      }
      restorePrefs();
      window.addEventListener("beforeunload", rememberPrefs);
      let watch = [];
      let unfriends = [];
      let unfriendReady = false;
      const alerted = new Set();
      let trackedNow = new Set();
      function trackKey(name, tag) {
        return String(name || "").trim().toLowerCase() + "#" + String(tag || "").trim().toLowerCase();
      }
      const watchHeard = new Set();
      function watchToken(player) {
        const id = String((player && player.puuid) || "").toLowerCase();
        if (id) return id;
        const key = trackKey(player && player.name, player && player.tag);
        return key !== "#" ? key : "";
      }
      function onWatchList(player) {
        if (!player) return false;
        const key = trackKey(player.name, player.tag);
        const id = String(player.puuid || "").toLowerCase();
        const watched = key !== "#" && watch.some((item) => trackKey(item.name, item.tag) === key);
        const unfriendHit = unfriends.some((item) => (item.puuid && id && String(item.puuid).toLowerCase() === id) || trackKey(item.name, item.tag) === key);
        return watched || unfriendHit;
      }
      function noteWatch(data) {
        const present = new Set();
        let arrived = false;
        const take = (player) => {
          if (!player || player.you || !onWatchList(player)) return;
          const token = watchToken(player);
          if (!token) return;
          present.add(token);
          if (!watchHeard.has(token)) arrived = true;
        };
        for (const player of (data && data.players) || []) take(player);
        for (const player of (data && data.party) || []) take(player);
        for (const token of [...watchHeard]) if (!present.has(token)) watchHeard.delete(token);
        if (!arrived) return;
        for (const token of present) watchHeard.add(token);
        playWatch();
      }
      function refreshTracked(data) {
        trackedNow = new Set();
        const party = new Set((data.party || []).filter((person) => person && person.puuid && !person.you).map((person) => person.puuid.toLowerCase()));
        const friends = new Set((data.friendIds || []).map((id) => String(id).toLowerCase()));
        for (const person of [...(data.friends || []), ...(data.party || [])]) {
          if (person && person.puuid && !person.you) friends.add(person.puuid.toLowerCase());
        }
        const you = (data.players || []).find((player) => player.you);
        const yourParty = you && you.party !== "?" ? you.party : "";
        const live = data.phase === "Agent select" || data.phase === "In game" || data.phase === "Loading lobby";
        if (!live) alerted.clear();
        let fresh = false;
        let freshWatch = false;
        const names = [];
        for (const player of data.players || []) {
          if (!player || player.you) continue;
          const id = String(player.puuid || "").toLowerCase();
          const key = trackKey(player.name, player.tag);
          const watched = key !== "#" && watch.some((item) => trackKey(item.name, item.tag) === key);
          const unfriendHit = unfriends.some((item) => (item.puuid && id && String(item.puuid).toLowerCase() === id) || trackKey(item.name, item.tag) === key);
          const inParty = (id && party.has(id)) || (yourParty && player.party && player.party !== "?" && player.party === yourParty);
          const randomFriend = !!(id && friends.has(id) && !inParty);
          if (!watched && !randomFriend && !unfriendHit) continue;
          trackedNow.add(id || key);
          if (live && !alerted.has(id || key)) {
            alerted.add(id || key);
            fresh = true;
            if (watched || unfriendHit) freshWatch = true;
            const label = (player.name || "Player") + (player.tag ? "#" + player.tag : "");
            names.push(unfriendHit ? label + " (unfriended you)" : label);
          }
        }
        if (fresh && !freshWatch) alertTone();
        noteWatch(data);
        paintWatchLive(data);
        paintAvoidLive(data);
        if (names.length && discordBooted && localStorage.getItem("valvet-discord") === "on" && localStorage.getItem("valvet-discord-watch") !== "off") {
          postDiscord("In your game", names.join("\n"));
        }
      }
      function quietNow() {
        const from = localStorage.getItem("valvet-quiet-from") || "";
        const to = localStorage.getItem("valvet-quiet-to") || "";
        if (!from || !to || from === to) return false;
        const mins = (value) => { const [h, m] = value.split(":").map(Number); return h * 60 + (m || 0); };
        const now = new Date();
        const cur = now.getHours() * 60 + now.getMinutes();
        const start = mins(from);
        const end = mins(to);
        return start < end ? cur >= start && cur < end : cur >= start || cur < end;
      }
      function alertTone() {
        if (quietNow()) return;
        playSaved("friend", false);
      }
      function playSting() {
        playNotes([740, 988, 740, 1480, 1976], "square", 0.08, true, { step: 0.055, decay: 11 });
      }
      function playSaved(kind, force) {
        const defaults = { friend: "pack", watch: "none", played: "none" };
        const pick = localStorage.getItem("valvet-" + kind + "-sound") || defaults[kind] || "soft";
        if (pick === "none") return;
        if (!force && (quietNow() || localStorage.getItem("valvet-sound") === "off")) return;
        if (pick === "pack") { playPack(!!force); return; }
        if (pick === "sting") { playSting(); return; }
        if (pick === "watch") { playSaved("watch", !!force); return; }
        if (pick === "custom") { playFile("/api/media?kind=" + kind, !!force); return; }
        if (pick === "meow") { playFile("/sounds/meow", !!force, 1, true); return; }
        const pack = SOUND_PACKS[pick];
        if (pack && pack.file) { playFile(pack.file, !!force, 1, true); return; }
        if (pack) playNotes(pack.notes, pack.wave, pack.dur || 0.18, !!force, pack);
      }
      function playWatch(force) {
        playSaved("watch", !!force);
      }
      function playPlayed(force) {
        playSaved("played", !!force);
      }
      function playWish(force) {
        if (!force && (quietNow() || localStorage.getItem("valvet-sound") === "off")) return;
        playNotes([1046, 1318, 1568, 2093, 1568], "bell", 0.22, true, { step: 0.085, decay: 1.55 });
      }
      function paintWatchLive(data) {
        const node = document.getElementById("watch-live");
        if (!node) return;
        const names = [];
        const seen = new Set();
        const take = (player) => {
          if (!player || player.you || !onWatchList(player)) return;
          const name = shownName(player);
          if (!name || seen.has(name)) return;
          seen.add(name);
          names.push(name);
        };
        for (const player of (data && data.players) || []) take(player);
        for (const player of (data && data.party) || []) take(player);
        node.hidden = !names.length;
        const phase = (data && data.phase) || "";
        const where = phase === "In game" || phase === "Agent select" || phase === "Loading lobby" ? "in this game" : "in this lobby";
        node.textContent = names.length ? "Watch list " + where + " · " + names.join(", ") : "";
      }
      function avoidList() {
        const rows = readJSON("valvet-avoid");
        return Array.isArray(rows) ? rows : [];
      }
      function isAvoided(player) {
        if (!player) return false;
        const id = String(player.puuid || "").toLowerCase();
        const name = String(player.name || "").toLowerCase();
        const tag = String(player.tag || "").toLowerCase();
        return avoidList().some((row) => (id && String(row.puuid || "").toLowerCase() === id) || (name && String(row.name || "").toLowerCase() === name && String(row.tag || "").toLowerCase() === tag));
      }
      function paintAvoidLive(data) {
        const node = document.getElementById("avoid-live");
        if (!node) return;
        const names = [];
        const seen = new Set();
        const take = (player) => {
          if (!player || player.you || !isAvoided(player)) return;
          const name = shownName(player);
          if (!name || seen.has(name)) return;
          seen.add(name);
          names.push(name);
        };
        for (const player of (data && data.players) || []) take(player);
        for (const player of (data && data.party) || []) take(player);
        node.hidden = !names.length;
        node.textContent = names.length ? "Avoid list in this lobby · " + names.join(", ") : "";
      }
      function playerTracked(player) {
        const id = String(player.puuid || "").toLowerCase();
        return trackedNow.has(id) || trackedNow.has(trackKey(player.name, player.tag));
      }
      let tab = "live";
      let mode = "All";
      let history = [];
      let actLoaded = 0;
      function mergeHistory(rows) {
        if (!rows || !rows.length) return;
        const by = new Map();
        const weight = (match) => ((match.rounds || []).length * 3) + ((match.deaths || []).length) + ((match.kills || []).length) + ((match.edges || []).length) + ((match.players || []).length * 2) + (match.won === true || match.won === false ? 6 : 0);
        for (const row of history) if (row && row.id) by.set(String(row.id).toLowerCase(), row);
        const named = (match) => ((match && match.players) || []).filter((player) => {
          const name = String((player && player.name) || "").trim();
          return name && name !== "Player" && name !== "Hidden";
        }).length;
        const rankScore = (player) => (player && player.rank && player.rank !== "Unranked" ? 2 : 0) + (player && player.peak ? 2 : 0) + (player && player.rankIcon ? 1 : 0);
        const takeRank = (dst, src) => {
          if (!dst || !src || rankScore(src) <= rankScore(dst)) return false;
          if (src.rank) dst.rank = src.rank;
          if (src.rankIcon) dst.rankIcon = src.rankIcon;
          if (src.peak) dst.peak = src.peak;
          if (src.peakIcon) dst.peakIcon = src.peakIcon;
          if (src.rr) dst.rr = src.rr;
          dst.rankPeak = !!src.rankPeak;
          dst.tier = src.tier || dst.tier;
          return true;
        };
        const mergeRanks = (dst, src) => {
          const by = new Map();
          for (const player of (src && src.players) || []) {
            if (!player) continue;
            by.set(String(player.puuid || "").toLowerCase(), player);
          }
          let changed = false;
          for (const player of (dst && dst.players) || []) {
            if (!player) continue;
            const next = by.get(String(player.puuid || "").toLowerCase());
            if (takeRank(player, next)) changed = true;
          }
          return changed;
        };
        for (const row of keepNames(rows)) {
          if (!row || !row.id) continue;
          if (row.map) row.map = mapName(row.map);
          const id = String(row.id).toLowerCase();
          const prev = by.get(id);
          if (prev) mergeRanks(prev, row);
          if (prev) {
            const nextW = weight(row);
            const prevW = weight(prev);
            if (nextW < prevW || named(row) + 1 < named(prev)) continue;
            if (nextW === prevW && named(row) <= named(prev)) continue;
            mergeRanks(row, prev);
          }
          by.set(id, row);
        }
        history = [...by.values()].sort((a, b) => (Number(b.started) || 0) - (Number(a.started) || 0) || String(b.when || "").localeCompare(String(a.when || "")));
        for (const match of history) {
          if (match.won == null) {
            const won = resultOf(match);
            if (won === true || won === false) match.won = won;
          }
        }
      }
      async function loadAct(force) {
        if (!force && Date.now() - actLoaded < 45000) return;
        actLoaded = Date.now();
        try {
          const data = await (await fetch("/api/history", { cache: "no-store" })).json();
          mergeHistory(data.matches || []);
          if (tab === "history" && !modeQueue) drawRecent(history);
          if (tab === "deaths") { const root = document.getElementById("deaths"); if (root) root.dataset.sig = ""; paintDeaths(); }
          if (tab === "clutches") { const root = document.getElementById("clutches"); if (root) root.dataset.sig = ""; paintClutches(); }
          if (tab === "queues") { const root = document.getElementById("queues"); if (root) root.dataset.sig = ""; paintQueues(); }
          if (tab === "records" || tab === "session" || tab === "profile") paintDesk();
        } catch {
          if (tab === "history" && !history.length) {
            const recent = document.getElementById("recent");
            if (recent) recent.replaceChildren(el("div", "empty", "Couldn't load matches."));
          }
        }
      }
      let samplePost = false;
      let announced = false;
      let discordBooted = false;
      let discordPhase = "";
      let lastLive = null;
      let lastPhase = "";
      let clipAudio = null;
      const SOUND_PACKS = {
        soft: { wave: "sine", step: 0.1, dur: 0.22, decay: 6, notes: [880, 1175, 1568] },
        ping: { wave: "triangle", step: 0.08, dur: 0.14, decay: 8, notes: [740, 988, 1480] },
        chime: { wave: "bell", step: 0.16, dur: 0.42, decay: 2.4, notes: [523, 784, 1046] },
        arcade: { wave: "square", step: 0.055, dur: 0.08, decay: 10, notes: [440, 554, 659, 880, 1174] },
        radar: { wave: "sine", step: 0.18, dur: 0.07, decay: 14, notes: [1320, 1320, 1760] },
        drop: { wave: "saw", step: 0.07, dur: 0.28, decay: 3.2, notes: [294, 196, 131, 98] },
        spark: { wave: "square", step: 0.035, dur: 0.05, decay: 16, notes: [1568, 2093, 2637, 3136] },
        bell: { wave: "bell", step: 0, dur: 0.7, decay: 1.8, notes: [880] },
        neon: { wave: "saw", step: 0.075, dur: 0.16, decay: 5, notes: [392, 494, 587, 784, 988] },
        siren: { wave: "sine", step: 0.13, dur: 0.12, decay: 4, notes: [740, 1175, 740, 1175] },
        honk: { wave: "square", step: 0.02, dur: 0.1, decay: 4, notes: [220, 180, 140] },
        boing: { wave: "sine", step: 0.05, dur: 0.18, decay: 3, notes: [180, 320, 540, 240] },
        coin: { wave: "square", step: 0.06, dur: 0.08, decay: 8, notes: [988, 1318] },
        drama: { wave: "saw", step: 0.12, dur: 0.2, decay: 2.2, notes: [196, 185, 174, 146] },
        trombone: { wave: "saw", step: 0.08, dur: 0.16, decay: 3, notes: [233, 196, 174, 130] },
        airhorn: { wave: "square", step: 0.01, dur: 0.26, decay: 1.5, notes: [440, 466, 440, 494] },
        cricket: { wave: "triangle", step: 0.03, dur: 0.04, decay: 12, notes: [3200, 1800, 3200, 1800] },
        typewriter: { wave: "square", step: 0.07, dur: 0.03, decay: 18, notes: [180, 220, 140, 260, 190] },
        slot: { wave: "square", step: 0.06, dur: 0.05, decay: 9, notes: [660, 880, 660, 880, 1320] },
        probe: { wave: "alien", step: 0.09, dur: 0.12, decay: 6, notes: [1480, 1760, 2100, 1320, 2400] },
        mothership: { wave: "alien", step: 0.16, dur: 0.34, decay: 2.2, notes: [92, 110, 78, 140, 64] },
        abduct: { wave: "alien", step: 0.08, dur: 0.2, decay: 3.4, notes: [220, 330, 494, 740, 1174, 1760] },
        signal: { wave: "alien", step: 0.045, dur: 0.07, decay: 9, notes: [2100, 880, 2460, 640, 2800, 1200] },
        ufo: { wave: "alien", step: 0.11, dur: 0.18, decay: 4, notes: [523, 784, 392, 988, 311, 1568] },
        knock: { file: "/sounds/knock" },
        bloom: { file: "/sounds/bloom" },
        pulse: { file: "/sounds/pulse" },
        clutch: { file: "/sounds/clutch" },
      };
      function soundPack() {
        return SOUND_PACKS[localStorage.getItem("valvet-soundpack") || "soft"] || SOUND_PACKS.soft;
      }
      function volumeGain() {
        const raw = Number(localStorage.getItem("valvet-volume"));
        const pct = Number.isFinite(raw) ? raw : 15;
        const t = Math.max(0, Math.min(1, pct / 100));
        return Math.pow(t, 2.15);
      }
      function resultVolume() {
        const raw = localStorage.getItem("valvet-result-volume");
        const pct = raw == null || raw === "" ? 40 : Number(raw);
        return Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 40)) / 100;
      }
      function waveSample(wave, phase, t, freq) {
        if (wave === "square") return Math.sin(phase) >= 0 ? 0.62 : -0.62;
        if (wave === "triangle") return (2 / Math.PI) * Math.asin(Math.max(-1, Math.min(1, Math.sin(phase))));
        if (wave === "saw") return (2 * ((freq * t) % 1) - 1) * 0.42;
        if (wave === "bell") {
          return Math.sin(phase) * 0.72 + Math.sin(phase * 2) * 0.22 + Math.sin(phase * 3.02) * 0.1 + Math.sin(phase * 4.2) * 0.05;
        }
        if (wave === "alien") {
          const wobble = 1 + Math.sin(t * 34) * 0.22 + Math.sin(t * 7) * 0.08;
          const chirp = Math.sin(2 * Math.PI * freq * wobble * t);
          const ring = Math.sin(2 * Math.PI * freq * 1.51 * t + Math.sin(t * 19) * 3) * 0.28;
          return (chirp * 0.72 + ring) * 0.85;
        }
        return Math.sin(phase);
      }
      function wavBlob(samples, rate) {
        const n = samples.length;
        const buf = new ArrayBuffer(44 + n * 2);
        const view = new DataView(buf);
        const write = (offset, text) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); };
        write(0, "RIFF");
        view.setUint32(4, 36 + n * 2, true);
        write(8, "WAVE");
        write(12, "fmt ");
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, rate, true);
        view.setUint32(28, rate * 2, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        write(36, "data");
        view.setUint32(40, n * 2, true);
        for (let i = 0; i < n; i++) {
          const x = Math.max(-1, Math.min(1, samples[i]));
          view.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
        }
        return new Blob([buf], { type: "audio/wav" });
      }
      function playNotes(notes, wave, seconds, force, pack) {
        if (!force && localStorage.getItem("valvet-sound") === "off") return Promise.resolve(false);
        const base = pack && pack.volume != null ? pack.volume : volumeGain();
        const vol = base * (pack && pack.gain != null ? pack.gain : 1);
        if (vol <= 0.001) return Promise.resolve(false);
        const rate = 22050;
        const step = pack && pack.step != null ? pack.step : 0.09;
        const decay = pack && pack.decay ? pack.decay : 7;
        const dur = seconds || 0.16;
        const total = Math.max(dur + 0.05, notes.length * step + dur);
        const count = Math.max(1, Math.floor(rate * total));
        const samples = new Float32Array(count);
        notes.forEach((freq, index) => {
          const start = Math.floor(rate * index * step);
          const len = Math.floor(rate * dur);
          for (let s = 0; s < len && start + s < count; s++) {
            const t = s / rate;
            const env = Math.min(1, s / 70) * Math.exp(-t * decay);
            const phase = 2 * Math.PI * freq * t;
            samples[start + s] += waveSample(wave, phase, t, freq) * env * vol;
          }
        });
        let peak = 0.001;
        for (let i = 0; i < count; i++) peak = Math.max(peak, Math.abs(samples[i]));
        const cap = 0.92;
        if (peak > cap) {
          const scale = cap / peak;
          for (let i = 0; i < count; i++) samples[i] *= scale;
        }
        const url = URL.createObjectURL(wavBlob(samples, rate));
        const audio = document.createElement("audio");
        audio.src = url;
        audio.volume = 1;
        document.body.append(audio);
        if (clipAudio && clipAudio !== audio) { try { clipAudio.pause(); clipAudio.remove(); } catch {} }
        clipAudio = audio;
        const cleanup = () => { URL.revokeObjectURL(url); if (audio.parentNode) audio.remove(); };
        audio.onended = cleanup;
        const played = audio.play();
        if (played && typeof played.then === "function") {
          return played.then(() => true).catch(() => { cleanup(); return false; });
        }
        return Promise.resolve(true);
      }
      function tone(freq, dur) {
        playNotes([freq], "sine", Math.max(0.06, dur || 0.08), false, { step: 0, dur: dur || 0.08, decay: 8 });
      }
      let soundCtx = null;
      function soundContext() {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        if (!soundCtx) soundCtx = new Ctx();
        if (soundCtx.state === "suspended") soundCtx.resume();
        return soundCtx;
      }
      function playFile(url, force, gain, absolute) {
        if (!force && localStorage.getItem("valvet-sound") === "off") return Promise.resolve(false);
        const pct = Number(localStorage.getItem("valvet-volume"));
        const scale = gain == null ? 1 : gain;
        const base = absolute ? 1 : ((Number.isFinite(pct) ? pct : 15) / 100);
        const level = Math.max(0, Math.min(1, base * scale));
        if (level <= 0) return Promise.resolve(false);
        return fetch(url, { cache: "no-store" }).then((res) => {
          if (!res.ok) throw new Error("sound");
          return res.arrayBuffer();
        }).then((buf) => {
          const ctx = soundContext();
          if (!ctx) throw new Error("sound");
          const ready = ctx.state === "suspended" ? ctx.resume() : Promise.resolve();
          return ready.then(() => ctx.decodeAudioData(buf.slice(0))).then((decoded) => {
            const src = ctx.createBufferSource();
            const amp = ctx.createGain();
            amp.gain.value = level;
            src.buffer = decoded;
            src.connect(amp);
            amp.connect(ctx.destination);
            src.start(0);
            return true;
          });
        }).catch(() => false);
      }
      function playPack(force) {
        if ((localStorage.getItem("valvet-soundpack") || "") === "none") return Promise.resolve(false);
        if ((localStorage.getItem("valvet-soundpack") || "") === "custom") {
          playFile("/api/media?kind=notify", !!force);
          return Promise.resolve(true);
        }
        if ((localStorage.getItem("valvet-soundpack") || "") === "meow") {
          playFile("/sounds/meow", !!force, 1, true);
          return Promise.resolve(true);
        }
        const pack = soundPack();
        if (pack.file) {
          playFile(pack.file, !!force, 1, true);
          return Promise.resolve(true);
        }
        return playNotes(pack.notes, pack.wave, pack.dur || 0.18, !!force, pack);
      }
      const RESULT_SOUNDS = {
        gg: { file: "/sounds/gg" },
        cheer: { notes: [523, 659, 784, 1046], wave: "triangle", step: 0.09, dur: 0.18, decay: 4 },
        fanfare: { notes: [392, 523, 659, 784, 1046], wave: "bell", step: 0.11, dur: 0.26, decay: 2.2 },
        spark: { notes: [880, 1174, 1568, 2093], wave: "square", step: 0.05, dur: 0.08, decay: 12 },
        sad: { file: "/sounds/sad" },
        low: { notes: [330, 262, 196, 147], wave: "sine", step: 0.12, dur: 0.28, decay: 3 },
        drop: { notes: [494, 370, 247, 165], wave: "saw", step: 0.08, dur: 0.22, decay: 3.4 },
        hush: { notes: [440, 349, 294], wave: "triangle", step: 0.14, dur: 0.3, decay: 2.6 },
        meow: { file: "/sounds/meow" },
        coin: { notes: [988, 1318, 1568], wave: "square", step: 0.06, dur: 0.08, decay: 8 },
        trombone: { notes: [233, 196, 174, 130], wave: "saw", step: 0.08, dur: 0.16, decay: 3 },
      };
      function playResult(kind, force) {
        const pick = localStorage.getItem(kind === "loss" ? "valvet-loss" : "valvet-win") || (kind === "loss" ? "sad" : "gg");
        if (pick === "none") return;
        if (!force && quietNow()) return;
        const vol = resultVolume();
        if (vol <= 0) return;
        if (pick === "custom") {
          playFile("/api/media?kind=" + (kind === "loss" ? "loss" : "win"), true, vol, true);
          return;
        }
        const sound = RESULT_SOUNDS[pick] || RESULT_SOUNDS[kind === "loss" ? "sad" : "gg"];
        if (sound.file) {
          const ran = playFile(sound.file, true, vol, true);
          if (ran && typeof ran.then === "function") {
            ran.then((ok) => {
              if (ok) return;
              const tone = kind === "loss" ? RESULT_SOUNDS.low : RESULT_SOUNDS.cheer;
              playNotes(tone.notes, tone.wave, tone.dur || 0.18, true, { ...tone, gain: 1, volume: vol });
            });
          }
          return;
        }
        playNotes(sound.notes, sound.wave, sound.dur || 0.18, !!force, { ...sound, gain: 1, volume: vol });
      }
      function playJoin() {
        return playNotes([494, 659, 880], "triangle", 0.12, false, { step: 0.07, decay: 5 });
      }
      function playQueue() {
        return playNotes([784, 1046, 1318], "square", 0.08, false, { step: 0.05, decay: 8 });
      }
      const MAP_ART = {
        Ascent: "/pack/map/Ascent.png",
        Split: "/pack/map/Split.png",
        Fracture: "/pack/map/Fracture.png",
        Bind: "/pack/map/Bind.png",
        Breeze: "/pack/map/Breeze.png",
        District: "/pack/map/District.png",
        Kasbah: "/pack/map/Kasbah.png",
        Drift: "/pack/map/Drift.png",
        Glitch: "/pack/map/Glitch.png",
        Piazza: "/pack/map/Piazza.png",
        Abyss: "/pack/map/Abyss.png",
        Lotus: "/pack/map/Lotus.png",
        Sunset: "/pack/map/Sunset.png",
        Pearl: "/pack/map/Pearl.png",
        Icebox: "/pack/map/Icebox.png",
        Haven: "/pack/map/Haven.png",
        Corrode: "/pack/map/Corrode.png",
        Summit: "/pack/map/Summit.png",
      };
      function paintMapArt(name) {
        const wash = document.getElementById("map-wash");
        if (!wash) return;
        const art = MAP_ART[name || ""] || "";
        wash.style.backgroundImage = art ? "url(" + art + ")" : "";
        const pane = document.getElementById("pane-live");
        if (pane) pane.dataset.map = String(name || "");
      }
      function edgeFlash(kind) {
        const node = document.getElementById("flash");
        if (!node) return;
        node.hidden = false;
        node.className = "flash " + kind;
        clearTimeout(edgeFlash.timer);
        edgeFlash.timer = setTimeout(() => { node.hidden = true; node.className = "flash"; }, 720);
      }
      function paintStreak(matches) {
        const root = document.getElementById("you-streak");
        if (!root) return;
        const five = (matches || []).filter((match) => match.won === true || match.won === false).slice().sort((a, b) => Date.parse(b.when || 0) - Date.parse(a.when || 0)).slice(0, 5).reverse();
        const key = five.map((match) => (match.won ? "w" : "l") + (match.id || "")).join("");
        if (root.dataset.key === key) return;
        root.dataset.key = key;
        root.replaceChildren();
        for (const match of five) root.append(el("i", match.won ? "w" : "l"));
      }
      let partySeen = new Set();
      let partyReady = false;
      function syncPartyJoin(party, ok) {
        if (!ok) return;
        const ids = new Set((party || []).filter((person) => !person.you && person.puuid).map((person) => String(person.puuid).toLowerCase()));
        if (!partyReady) {
          partySeen = ids;
          partyReady = true;
          return;
        }
        let joined = false;
        for (const id of ids) if (!partySeen.has(id)) joined = true;
        partySeen = ids;
        if (joined && localStorage.getItem("valvet-join") === "on") playJoin();
      }
      let resultWait = 0;
      let resultPlayed = "";
      let beforeMatch = "";
      let sawLiveGame = false;
      let postCard = null;
      let postUntil = 0;
      let postTimer = 0;
      let postTimerUntil = 0;
      const POST_LINGER_MS = 20000;
      let wasLive = false;
      let heldLive = null;
      function hsLabel(you) {
        if (!you || you.hs == null || you.hs === "") return "";
        const raw = String(you.hs).trim();
        if (!raw || raw === "—" || raw === "-") return "";
        return raw.includes("%") ? raw : raw + "%";
      }
      function finishedYou(before) {
        const match = (history || [])[0];
        if (!match || !match.id || match.id === before) return null;
        return match;
      }
      function syncPost(data) {
        const phase = data.phase || "";
        const playing = phase === "In game";
        const live = !!(data.ok && (phase === "Agent select" || phase === "In game" || phase === "Loading lobby"));
        if (playing) {
          sawLiveGame = true;
          if (!beforeMatch) beforeMatch = ((history || [])[0] && history[0].id) || "none";
        }
        if (live) {
          heldLive = { map: data.map, mode: data.mode, you: (data.players || []).find((player) => player.you) };
          wasLive = true;
          return;
        }
        if (wasLive && sawLiveGame) {
          const match = finishedYou(beforeMatch) || (history || [])[0];
          postCard = buildPost(heldLive, match && match.id !== beforeMatch ? match : null);
          postUntil = Date.now() + POST_LINGER_MS;
          fillPostRR();
          resultWait = Date.now() + 90000;
          sawLiveGame = false;
        }
        wasLive = false;
      }
      function buildPost(held, match) {
        const you = (match && (match.players || []).find((player) => player.you)) || (held && held.you) || null;
        const hs = hsLabel(you);
        const kda = you && (you.kills || you.deaths || you.assists) ? (you.kills || "0") + " / " + (you.deaths || "0") + " / " + (you.assists || "0") : "";
        const score = match && match.score1 != null && match.score2 != null ? match.score1 + "–" + match.score2 : "";
        return {
          title: (match && match.map) || (held && held.map) || "Match over",
          mode: (match && match.mode) || (held && held.mode) || "",
          kda,
          hs,
          acs: you && (you.acs || you.score) ? String(you.acs || you.score) : "",
          adr: you && you.adr ? String(you.adr) : "",
          score,
          won: match && (match.won === true || match.won === false) ? match.won : null,
          mvp: !!(you && you.mvp),
          svp: !!(you && you.svp && !you.mvp),
          line: [kda, hs ? hs + " HS" : "", you && you.adr ? you.adr + " ADR" : "", you && (you.acs || you.score) ? (you.acs || you.score) + " ACS" : ""].filter(Boolean).join(" · "),
          rounds: match && match.rounds,
        };
      }
      function catFace(won) {
        const box = document.createElement("div");
        box.className = "mood-box " + (won ? "win" : "loss");
        const img = document.createElement("img");
        img.className = "mood";
        img.alt = "";
        img.src = won ? "/yippee.gif" : "/cry.gif";
        box.append(img);
        return box;
      }
      function paintPostStats(card) {
        const host = document.getElementById("post-stats");
        const score = document.getElementById("post-score");
        const node = document.getElementById("post");
        if (node) node.classList.toggle("win", card && card.won === true);
        if (node) node.classList.toggle("loss", card && card.won === false);
        if (score) {
          const next = (card && card.score) || "";
          if (score.dataset.score !== next) {
            score.dataset.score = next;
            score.replaceChildren();
            if (next) {
              const text = document.createTextNode(next);
              score.append(text);
              const tag = document.createElement("span");
              tag.textContent = card.won === true ? "Win" : card.won === false ? "Loss" : (card.mode || "Score");
              score.append(tag);
              const node = document.getElementById("post");
              if (node) {
                node.classList.remove("reveal");
                void node.offsetWidth;
                node.classList.add("reveal");
              }
              const parts = String(next).match(/(\d+)\s*[–-]\s*(\d+)/);
              if (parts) {
                const a = Number(parts[1]);
                const b = Number(parts[2]);
                let step = 0;
                clearInterval(score.timer);
                score.timer = setInterval(() => {
                  step += 1;
                  text.textContent = Math.round(a * step / 10) + "–" + Math.round(b * step / 10);
                  if (step >= 10) clearInterval(score.timer);
                }, 45);
              }
            }
          }
        }
        const cat = document.getElementById("post-cat");
        if (cat) {
          const showCat = !!(card && (card.won === true || card.won === false));
          cat.hidden = !showCat;
          cat.className = "mood-box post-cat " + (card && card.won ? "win" : "loss");
          if (showCat) {
            let img = cat.querySelector("img");
            if (!img) {
              img = document.createElement("img");
              img.alt = "";
              cat.append(img);
            }
            const src = card.won ? "/yippee.gif" : "/cry.gif";
            if (img.getAttribute("src") !== src) img.src = src;
          }
        }
        if (!host) return;
        host.replaceChildren();
        const bits = [["KDA", card && card.kda], ["HS", card && card.hs], ["ADR", card && card.adr], ["ACS", card && card.acs]];
        for (const [label, value] of bits) {
          if (!value) continue;
          const cell = document.createElement("span");
          const strong = document.createElement("b");
          strong.textContent = value;
          const name = document.createElement("i");
          name.textContent = label;
          cell.append(strong, name);
          host.append(cell);
        }
      }
      async function fillPostRR() {
        try {
          const data = await (await fetch("/api/rr", { cache: "no-store" })).json();
          const last = (data.points || []).slice(-1)[0];
          if (!postCard || !last || last.delta == null || String(postCard.line).includes("RR")) return;
          postCard.line = [postCard.line, (Number(last.delta) >= 0 ? "+" : "") + last.delta + " RR"].filter(Boolean).join(" · ");
          paintPost();
        } catch {}
      }
      function paintPost() {
        const node = document.getElementById("post");
        if (!node) return;
        const pane = document.getElementById("pane-live");
        const show = !!(postCard && Date.now() < postUntil && pane && !pane.classList.contains("match"));
        // Auto-close on time, even when no new poll comes in to repaint the card.
        if (show) {
          if (postTimerUntil !== postUntil) {
            clearTimeout(postTimer);
            postTimerUntil = postUntil;
            postTimer = setTimeout(() => {
              postTimer = 0;
              postTimerUntil = 0;
              paintPost();
            }, Math.max(40, postUntil - Date.now() + 30));
          }
        } else if (postTimer) {
          clearTimeout(postTimer);
          postTimer = 0;
          postTimerUntil = 0;
        }
        if (!show && samplePost) {
          node.hidden = false;
          return;
        }
        if (show) samplePost = false;
        node.hidden = !show;
        if (!show) return;
        document.getElementById("post-title").textContent = postCard.title;
        document.getElementById("post-line").textContent = postCard.mode || "";
        paintPostStats(postCard);
        const paintRounds = () => {
          const host = document.getElementById("post-rounds");
          if (!host) return;
          host.replaceChildren();
          const strip = roundStrip(postCard.rounds);
          if (strip) host.append(strip);
        };
        paintRounds();
        const arrived = (history || [])[0];
        if (arrived && arrived.id && arrived.id !== beforeMatch && arrived.id !== resultPlayed) {
          const next = buildPost(heldLive, arrived);
          if (postCard.won === true || postCard.won === false) next.won = postCard.won;
          postCard = next;
          document.getElementById("post-title").textContent = postCard.title;
          document.getElementById("post-line").textContent = postCard.mode || "";
          paintPostStats(postCard);
          paintRounds();
          attachDeathBeat(arrived);
        }
        if (!resultWait || Date.now() > resultWait) return;
        const ended = (history || [])[0];
        if (!ended || !ended.id || ended.id === beforeMatch || ended.id === resultPlayed) return;
        if (ended.won !== true && ended.won !== false) return;
        const when = Date.parse(ended.when || "");
        if (Number.isFinite(when) && Date.now() - when > 20 * 60 * 1000) return;
        resultPlayed = ended.id;
        beforeMatch = ended.id;
        resultWait = 0;
        const next = buildPost(heldLive, ended);
        next.line = [next.line, ended.won ? "Win" : "Loss"].filter(Boolean).join(" · ");
        postCard = next;
        document.getElementById("post-title").textContent = postCard.title;
        document.getElementById("post-line").textContent = postCard.mode || "";
        paintPostStats(postCard);
        paintRounds();
        playResult(ended.won ? "win" : "loss");
      }
      let nightReady = false;
      let nightWas = false;
      function syncNight(shop) {
        const open = ((shop && shop.night) || []).length > 0;
        if (nightReady && open && !nightWas && localStorage.getItem("valvet-night") === "on") {
          playNotes([784, 988, 1174, 1568], "triangle", 0.16, false, { step: 0.08, decay: 4 });
        }
        nightWas = open;
        nightReady = true;
      }
      function discordURL() {
        return (localStorage.getItem("valvet-discord-url") || "").trim();
      }
      function postDiscord(title, text) {
        const url = discordURL();
        if (!url || localStorage.getItem("valvet-discord") !== "on") return;
        fetch("/api/discord", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url, title, text }),
        }).catch(() => {});
      }
      function syncDiscord(data) {
        if (typeof simRunning === "function" && simRunning()) return;
        const phase = data.phase || "";
        const live = phase === "Agent select" || phase === "In game" || phase === "Loading lobby";
        const key = live ? [phase, data.map || "", data.mode || ""].join("|") : "";
        if (live) {
          lastLive = {
            map: data.map || "",
            mode: data.mode || "",
            server: data.server || "",
            score1: data.score1,
            score2: data.score2,
          };
        }
        if (!discordBooted) {
          discordBooted = true;
          discordPhase = key;
          return;
        }
        if (localStorage.getItem("valvet-discord") !== "on" || !discordURL()) {
          discordPhase = key;
          if (!live) lastLive = null;
          return;
        }
        if (live && key !== discordPhase && localStorage.getItem("valvet-discord-live") === "on") {
          const bits = [data.mode, data.server].filter(Boolean);
          if (data.score1 != null && data.score2 != null) bits.push(data.score1 + " – " + data.score2);
          postDiscord(phase + (data.map ? " · " + data.map : ""), bits.join(" · ") || "Match found");
        }
        if (!live && discordPhase && localStorage.getItem("valvet-discord-end") === "on" && lastLive && lastLive.score1 != null && lastLive.score2 != null) {
          postDiscord("Match over" + (lastLive.map ? " · " + lastLive.map : ""), lastLive.score1 + " – " + lastLive.score2 + (lastLive.mode ? " · " + lastLive.mode : ""));
          lastLive = null;
        }
        discordPhase = key;
      }
      let roundMark = null;
      let statusKey = "";
      let nightEnds = 0;
      let nightOpen = false;
      function yourRound(data) {
        const you = (data.players || []).find((player) => player.you);
        const side = you && you.team;
        const left = Number(data.score1);
        const right = Number(data.score2);
        if (!Number.isFinite(left) || !Number.isFinite(right)) return null;
        if (side === "Defenders") return { us: right, them: left };
        return { us: left, them: right };
      }
      function syncRounds(data) {
        if (typeof simRunning === "function" && simRunning()) return;
        const phase = data.phase || "";
        if (phase !== "In game") {
          roundMark = null;
          return;
        }
        const now = yourRound(data);
        if (!now) return;
        if (!roundMark) {
          roundMark = now;
          return;
        }
        if (now.us === roundMark.us && now.them === roundMark.them) return;
        const prev = roundMark;
        roundMark = now;
        const line = now.us + " – " + now.them + (data.map ? " · " + data.map : "");
        if (now.us > prev.us && now.them === prev.them) {
          lightEvent("kill");
          if (localStorage.getItem("valvet-discord-rounds") !== "off") postDiscord("Round won", line);
        } else if (now.them > prev.them && now.us === prev.us) {
          lightEvent("death");
          if (localStorage.getItem("valvet-discord-rounds") !== "off") postDiscord("Round lost", line);
        }
      }
      function discordStatusText(data) {
        const phase = data.phase || "In menu";
        const title = data.map ? phase + " · " + data.map : phase;
        const bits = [data.mode, data.server].filter(Boolean);
        const party = (data.party || []).length;
        if (party > 1) bits.push(party + " in party");
        if (data.score1 != null && data.score2 != null && (phase === "In game" || phase === "Loading lobby")) bits.push(data.score1 + " – " + data.score2);
        return { title, text: bits.join(" · ") || "Waiting for a game" };
      }
      async function pushStatus(data) {
        if (typeof simRunning === "function" && simRunning()) return;
        const status = discordStatusText(data);
        const key = status.title + "|" + status.text;
        const app = (localStorage.getItem("valvet-discord-app") || "").trim();
        if (app && localStorage.getItem("valvet-discord") === "on" && key !== statusKey) {
          fetch("/api/presence", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ clientId: app, details: status.title, state: status.text }),
          }).catch(() => {});
        }
        if (localStorage.getItem("valvet-discord") !== "on" || localStorage.getItem("valvet-discord-status") === "off" || !discordURL()) {
          statusKey = key;
          return;
        }
        if (key === statusKey) return;
        statusKey = key;
        try {
          const result = await (await fetch("/api/discord", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              url: discordURL(),
              title: status.title,
              text: status.text,
              status: true,
              message: localStorage.getItem("valvet-discord-msg") || "",
            }),
          })).json();
          if (result && result.message) localStorage.setItem("valvet-discord-msg", result.message);
        } catch {}
      }
      function pinnedDuo() {
        const row = readJSON("valvet-pinned-duo");
        return row && (row.puuid || row.name) ? row : null;
      }
      function samePinnedDuo(a, b) {
        if (!a || !b) return false;
        const ap = String(a.puuid || "").toLowerCase();
        const bp = String(b.puuid || "").toLowerCase();
        if (ap && bp && ap === bp) return true;
        const an = String(a.name || "").toLowerCase();
        const bn = String(b.name || "").toLowerCase();
        if (!an || an !== bn) return false;
        const at = String(a.tag || "").toLowerCase();
        const bt = String(b.tag || "").toLowerCase();
        return !at || !bt || at === bt;
      }
      function isPinnedDuo(person) {
        const pin = pinnedDuo();
        return !!(pin && person && !person.you && samePinnedDuo(pin, person));
      }
      function pinnedFirst(rows) {
        return [...(rows || [])].sort((a, b) => (isPinnedDuo(b) ? 1 : 0) - (isPinnedDuo(a) ? 1 : 0));
      }
      function pinDuo(person) {
        if (!person || person.you) return;
        if (isPinnedDuo(person)) {
          localStorage.removeItem("valvet-pinned-duo");
        } else {
          writeJSON("valvet-pinned-duo", { puuid: person.puuid || "", name: person.name || "", tag: person.tag || "" });
        }
        partyKey = "";
        if (lastPeople) drawPeople(lastPeople);
        const party = ((lastPeople && lastPeople.party) || []).filter((row) => row && !isLeague(row));
        if (typeof paintDuos === "function") paintDuos("duos", party, history);
        if (tab === "history") {
          recentKey = "";
          drawRecent(modeQueue ? modeMatches || [] : history);
        }
      }
      function duoLineFor(mate, matches) {
        const id = String(mate.puuid || "").toLowerCase();
        const name = String(mate.name || "").toLowerCase();
        const tag = String(mate.tag || "").toLowerCase();
        let games = 0;
        let wins = 0;
        let rounds = 0;
        for (const match of matches || []) {
          const players = match.players || [];
          const them = players.find((player) => {
            const pid = String(player.puuid || "").toLowerCase();
            if (id && pid && pid === id) return true;
            if (!name) return false;
            return String(player.name || "").toLowerCase() === name && (!tag || String(player.tag || "").toLowerCase() === tag);
          });
          const me = players.find((player) => player.you);
          if (!them || !me) continue;
          if (them.enemy || (me.team && them.team && me.team !== them.team)) continue;
          const won = resultOf(match);
          if (won !== true && won !== false) continue;
          games++;
          const s1 = Number(match.score1);
          const s2 = Number(match.score2);
          if (Number.isFinite(s1) && Number.isFinite(s2)) rounds += s1 + s2;
          if (won) wins++;
        }
        return {
          name: mate.name || "Player",
          tag: mate.tag || "",
          games,
          text: games ? wins + "–" + (games - wins) + " · " + Math.round((wins / games) * 100) + "% · " + (rounds / games).toFixed(1) + " rounds" : "No games together in recent history",
        };
      }
      function duoLines(party, matches) {
        const rows = [];
        const pin = pinnedDuo();
        if (pin) rows.push({ ...duoLineFor({ name: pin.name, tag: pin.tag, puuid: pin.puuid }, matches), pinned: true });
        for (const mate of (party || []).filter((person) => person && !person.you && person.puuid)) {
          if (pin && samePinnedDuo(pin, mate)) continue;
          rows.push(duoLineFor(mate, matches));
        }
        return rows;
      }
      function paintDuos(id, party, matches) {
        const root = document.getElementById(id);
        if (!root) return;
        const lines = duoLines(party, matches);
        const key = JSON.stringify(lines);
        if (root.dataset.key === key) return;
        root.dataset.key = key;
        root.replaceChildren();
        for (const line of lines) {
          const row = el("div", "duo" + (line.pinned ? " pinned" : ""));
          row.append(el("b", null, (line.pinned ? "Pinned duo · " : "") + line.name + (line.tag ? "#" + line.tag : "")));
          row.append(el("span", null, line.text));
          root.append(row);
        }
      }
      function paintNightClock() {
        const leftNode = document.getElementById("pass-left");
        if (leftNode && leftNode.dataset.ends) paintActClock(leftNode, leftNode.dataset.ends);
        const node = document.getElementById("night-clock");
        if (!node) return;
        if (!nightEnds) {
          node.textContent = nightOpen ? "" : "Not up right now";
          return;
        }
        const left = nightEnds - Math.floor(Date.now() / 1000);
        if (left <= 0) {
          node.textContent = nightOpen ? "Ended" : "Not up right now";
          return;
        }
        const days = Math.floor(left / 86400);
        const hours = Math.floor((left % 86400) / 3600);
        const mins = Math.floor((left % 3600) / 60);
        const secs = left % 60;
        const pad = (n) => String(n).padStart(2, "0");
        const clock = (days ? days + "d " : "") + pad(hours) + ":" + pad(mins) + ":" + pad(secs);
        node.textContent = (nightOpen ? "Closes in " : "Up in ") + clock;
      }
      const openMatches = new Set();
      let recentKey = "";
      let partyKey = "";
      let lastPeople = null;
      let showOfflineFriends = localStorage.getItem("valvet-friends-offline") === "on";
      let storeKey = "";
      let boardKey = "";
      let stageKey = "";
      function paintIdentity(name, level) {
        const title = document.getElementById("you-name");
        const sub = document.getElementById("you-level");
        const clean = name || "This PC";
        const line = level ? "Level " + level : "";
        if (title && title.textContent !== clean) title.textContent = clean;
        if (sub && sub.textContent !== line) sub.textContent = line;
      }

      function el(tag, cls, text) {
        const node = document.createElement(tag);
        if (cls) node.className = cls;
        if (text != null) node.textContent = text;
        return node;
      }
      // App-styled question card used instead of the browser's native confirm box.
      function appAsk(title, lines, okText, cancelText) {
        return new Promise((resolve) => {
          const lastFocus = document.activeElement;
          const wrap = el("div", "app-ask");
          const card = el("div", "app-ask-card");
          card.setAttribute("role", "alertdialog");
          card.setAttribute("aria-modal", "true");
          card.setAttribute("aria-labelledby", "app-ask-title");
          const head = el("h2", null, title);
          head.id = "app-ask-title";
          card.append(head);
          for (const line of lines || []) card.append(el("p", null, line));
          const actions = el("div", "app-ask-actions");
          const cancel = el("button", "tiny", cancelText || "Cancel");
          cancel.type = "button";
          const ok = el("button", "tiny solid", okText || "Continue");
          ok.type = "button";
          actions.append(cancel, ok);
          card.append(actions);
          wrap.append(card);
          const close = (answer) => {
            document.removeEventListener("keydown", onKey, true);
            wrap.remove();
            if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (err) {} }
            resolve(answer);
          };
          const onKey = (event) => {
            if (event.key === "Escape") { event.preventDefault(); close(false); }
          };
          wrap.addEventListener("click", (event) => { if (event.target === wrap) close(false); });
          cancel.onclick = () => close(false);
          ok.onclick = () => close(true);
          document.addEventListener("keydown", onKey, true);
          document.body.append(wrap);
          ok.focus();
        });
      }
      function score(n) { return n == null || Number.isNaN(Number(n)) ? "–" : String(n); }
      function sideLabel(name) {
        if (name === "Attackers") return "ATK";
        if (name === "Defenders") return "DEF";
        return name || "";
      }
      function cachedArt(url) {
        const text = String(url || "");
        const tier = text.match(/competitivetiers\/[^/]+\/(\d+)\//i);
        if (tier) return "/pack/rank/" + tier[1] + ".png";
        if (!/^https:\/\/([a-z0-9-]+\.)?valorant-api\.com\//i.test(text)) return text;
        return "/api/art?u=" + encodeURIComponent(text);
      }
      function agentArt(name) {
        const icons = {
          Jett: "add6443a-41bd-e414-f6ad-e58d267f4e95",
          Fade: "dade69b4-4f5a-8528-247b-219e5a1facd6",
          Chamber: "22697a3d-45bf-8dd7-4fec-84a9e28c69d7",
          Clove: "1dbf2edd-4729-0984-3115-daa5eed44993",
          Deadlock: "cc8b64c8-4b25-4ff9-6e7f-37b4da43d235",
          Harbor: "95b78ed7-4637-86d9-7e41-71ba8c293152",
          Sage: "569fdd95-4d10-43ab-ca70-79becc718b46",
          Omen: "8e253930-4c05-31dd-1b6c-968525494517",
          Reyna: "a3bfb853-43b2-7238-a4f1-ad90e9e46bcc",
          Killjoy: "1e58de9c-4950-5125-93e9-a0aee9f98746",
          Phoenix: "eb93336a-449b-9c1b-0a54-a891f7921d69",
          Sova: "320b2a48-4d9b-a075-30f1-1f93a9b638fa",
          Viper: "707eab51-4836-f488-046a-cda6bf494859",
          Cypher: "117ed9e3-49f3-6512-3ccf-0cada7e3823b",
          Raze: "f94c3b30-42be-e959-889c-5aa313dba261",
          Breach: "5f8d3a7f-467b-97f3-062c-13acf203c006",
          Skye: "6f2a04ca-43e0-be17-7f36-b3908627744d",
          Yoru: "7f94d92c-4234-0a36-9646-3a87eb8b5c89",
          Astra: "41fb69c1-4189-7b37-f117-bcaf1e96f1bf",
          "KAY/O": "601dbbe7-43ce-be57-2a40-4abd24953621",
          Neon: "bb2a4828-46eb-8cd1-e765-15848195d751",
          Gekko: "e370fa57-4757-3604-3648-499e1f642d3f",
          Iso: "0e38b510-41a8-5780-5e8f-568b2a4f2d6c",
          Vyse: "efba5359-4016-a1e5-7626-b1ae76895940",
          Tejo: "b444168c-4e35-8076-db47-ef9bf368f384",
          Brimstone: "9f0d8ba9-4140-b941-57d3-a7ad57c6b417",
          Hush: "ddd5a15c-4fbe-42fa-3789-11a55ca5ee04",
          Waylay: "df1cb487-4902-002e-5c17-d28e83e78588",
          Veto: "92eeef5d-43b5-1d4a-8d03-b3927a09034b",
          Miks: "7c8a4701-4de6-9355-b254-e09bc2a34b72"
        };
        const id = icons[String(name || "").trim()];
        return id ? cachedArt("https://media.valorant-api.com/agents/" + id + "/displayicon.png") : "";
      }
      function face(player) {
        const img = document.createElement("img");
        img.alt = "";
        const icon = (player && player.agentIcon) || agentArt(player && player.agent);
        if (icon) img.src = cachedArt(icon);
        return img;
      }
      function nameButton(player) {
        const button = el("button", "who");
        button.type = "button";
        button.append(document.createTextNode(player.name || "Player"));
        if (player.tag) button.append(el("span", "meta", " #" + player.tag));
        button.onclick = (event) => { event.preventDefault(); event.stopPropagation(); openPlayer(player); };
        return button;
      }
      function groups(players) {
        const order = [];
        const map = new Map();
        for (const player of Array.isArray(players) ? players : []) {
          if (!player) continue;
          const team = player.team || "Lobby";
          if (!map.has(team)) { map.set(team, []); order.push(team); }
          map.get(team).push(player);
        }
        const rank = (team) => (team === "Attackers" ? 0 : team === "Defenders" ? 1 : 2);
        order.sort((a, b) => rank(a) - rank(b));
        return order.map((team) => [team, map.get(team)]);
      }
      function statLine(player) {
        const bits = [];
        if (player.agent) bits.push(player.agent);
        const kills = player.kills;
        const deaths = player.deaths;
        const assists = player.assists;
        if (kills != null && kills !== "" || deaths != null && deaths !== "" || assists != null && assists !== "") {
          bits.push((kills || "0") + "/" + (deaths || "0") + "/" + (assists || "0"));
        }
        if (player.score) bits.push(player.score + " ACS");
        if (player.hs) bits.push(player.hs + " HS");
        if (player.adr) bits.push(player.adr + " ADR");
        if (player.was) bits.push("was " + player.was);
        if (player.rank) bits.push(player.rank + (player.rr ? " " + player.rr : ""));
        return bits.join(" · ");
      }
      function biggestStack(list) {
        const counts = {};
        for (const player of list || []) {
          if (!player.party || player.party === "?") continue;
          const size = Number(player.partyN) || 0;
          counts[player.party] = Math.max(counts[player.party] || 0, size);
        }
        let max = 0;
        for (const size of Object.values(counts)) max = Math.max(max, size);
        if (max >= 2) return max;
        const seen = {};
        for (const player of list || []) {
          if (!player.party || player.party === "?") continue;
          seen[player.party] = (seen[player.party] || 0) + 1;
        }
        for (const size of Object.values(seen)) max = Math.max(max, size);
        return max;
      }
      function ago(ms) {
        const mins = Math.max(1, Math.round((Date.now() - ms) / 60000));
        if (mins < 60) return mins + "m ago";
        const hours = Math.round(mins / 60);
        if (hours < 36) return hours + "h ago";
        return Math.round(hours / 24) + "d ago";
      }
      function lastTogether(puuid, matches) {
        const id = String(puuid || "").toLowerCase();
        if (!id) return "";
        let best = 0;
        let map = "";
        for (const match of matches || []) {
          const when = Date.parse(match.when || "");
          if (!Number.isFinite(when) || when < best) continue;
          const them = (match.players || []).find((player) => String(player.puuid || "").toLowerCase() === id);
          const me = (match.players || []).find((player) => player.you);
          if (!them || !me) continue;
          if (them.enemy || (me.team && them.team && me.team !== them.team)) continue;
          best = when;
          map = match.map || "";
        }
        if (!best) return "";
        return "Last together " + ago(best) + (map ? " · " + map : "");
      }
      function hsPercent(value) {
        const n = parseFloat(String(value == null ? "" : value).replace(/[^\d.]/g, ""));
        return Number.isFinite(n) ? n : NaN;
      }
      function matchStart(match) {
        const started = Number(match && match.started);
        if (Number.isFinite(started) && started > 0) return started < 1e12 ? started * 1000 : started;
        const when = Date.parse((match && match.when) || "");
        return Number.isFinite(when) ? when : 0;
      }
      function todayStats(matches) {
        const start = dayStart(Date.now());
        let wins = 0;
        let losses = 0;
        let hsSum = 0;
        let hsN = 0;
        let kills = 0;
        let deaths = 0;
        const list = [];
        for (const match of matches || []) {
          const when = matchStart(match);
          if (!when || when < start) continue;
          if (match.won === true) wins += 1;
          else if (match.won === false) losses += 1;
          const me = (match.players || []).find((player) => player.you);
          const hs = hsPercent(me && me.hs);
          if (Number.isFinite(hs)) { hsSum += hs; hsN += 1; }
          kills += Number((me && me.kills) || 0);
          deaths += Number((me && me.deaths) || 0);
          list.push(match);
        }
        return { wins, losses, games: wins + losses, hs: hsN ? Math.round(hsSum / hsN) : null, kills, deaths, list };
      }
      function rrGraph(points, height) {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 320 90");
        svg.setAttribute("class", "rr-graph");
        if (height) svg.style.height = height + "px";
        const vals = (points || []).map((point) => Number(point.tier) * 100 + Number(point.rr));
        if (vals.length < 2) return svg;
        const min = Math.min(...vals);
        const max = Math.max(...vals);
        const span = Math.max(8, max - min);
        const coords = vals.map((value, index) => {
          const x = 8 + (index / (vals.length - 1)) * 304;
          const y = 78 - ((value - min) / span) * 64;
          return [x, y];
        });
        const line = coords.map((pair, index) => (index ? "L" : "M") + pair[0].toFixed(1) + " " + pair[1].toFixed(1)).join(" ");
        const fill = document.createElementNS("http://www.w3.org/2000/svg", "path");
        fill.setAttribute("class", "fill");
        fill.setAttribute("d", line + " L" + coords[coords.length - 1][0].toFixed(1) + " 88 L" + coords[0][0].toFixed(1) + " 88 Z");
        const stroke = document.createElementNS("http://www.w3.org/2000/svg", "path");
        stroke.setAttribute("class", "line");
        stroke.setAttribute("d", line);
        svg.append(fill, stroke);
        const base = document.createElementNS("http://www.w3.org/2000/svg", "line");
        base.setAttribute("x1", "8");
        base.setAttribute("x2", "312");
        base.setAttribute("y1", "78");
        base.setAttribute("y2", "78");
        base.setAttribute("class", "rr-base");
        svg.append(base);
        const list = points || [];
        coords.forEach((pair, index) => {
          const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          dot.setAttribute("cx", pair[0].toFixed(1));
          dot.setAttribute("cy", pair[1].toFixed(1));
          dot.setAttribute("r", "3");
          dot.setAttribute("class", "rr-dot" + (index === coords.length - 1 ? " last" : ""));
          const point = list[index] || {};
          const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
          title.textContent = [(point.rank || "Rank") + " " + (point.rr != null ? point.rr + " RR" : ""), point.earned != null ? ((Number(point.earned) >= 0 ? "+" : "") + point.earned + " RR") : "", point.when ? new Date(Number(point.when)).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""].filter(Boolean).join(" · ");
          dot.append(title);
          svg.append(dot);
        });
        return svg;
      }
      let rrPoints = [];
      let weekRR = 0;
      const RANK_NAMES = ["", "", "", "Iron 1", "Iron 2", "Iron 3", "Bronze 1", "Bronze 2", "Bronze 3", "Silver 1", "Silver 2", "Silver 3", "Gold 1", "Gold 2", "Gold 3", "Platinum 1", "Platinum 2", "Platinum 3", "Diamond 1", "Diamond 2", "Diamond 3", "Ascendant 1", "Ascendant 2", "Ascendant 3", "Immortal 1", "Immortal 2", "Immortal 3", "Radiant"];
      function isRankedMode(mode) {
        return /competitive|premier|ranked/i.test(String(mode || ""));
      }
      function tierOf(rank) {
        const index = RANK_NAMES.indexOf(rank || "");
        return index > 2 ? index : 0;
      }
      function averageRank(list) {
        const tiers = [];
        for (const person of list || []) {
          let tier = Number(person.tier) || 0;
          if (tier < 3) tier = tierOf(person.rank);
          if (tier < 3) tier = tierOf(person.peak);
          if (tier >= 3) tiers.push(tier);
        }
        if (!tiers.length) return "";
        const avg = Math.round(tiers.reduce((sum, tier) => sum + tier, 0) / tiers.length);
        return RANK_NAMES[avg] || "";
      }
      function mapRecord(matches, map) {
        const rows = (matches || []).filter((match) => match && match.map === map && (match.won === true || match.won === false));
        if (!rows.length || !map) return "";
        const wins = rows.filter((match) => match.won).length;
        return wins + "–" + (rows.length - wins) + " on this map";
      }
      function seenLately(matches) {
        const ids = new Set();
        const cutoff = Date.now() - 24 * 60 * 60 * 1000;
        for (const match of matches || []) {
          if (!match) continue;
          const at = Date.parse(match.when || "");
          if (Number.isNaN(at) || at < cutoff) continue;
          for (const player of match.players || []) {
            if (player && !player.you && player.puuid) ids.add(String(player.puuid).toLowerCase());
          }
        }
        return ids;
      }
      function agentRecord(name) {
        let games = 0;
        let wins = 0;
        let losses = 0;
        let kills = 0;
        let deaths = 0;
        let assists = 0;
        let hs = 0;
        let hsN = 0;
        for (const match of history || []) {
          const you = (match.players || []).find((player) => player.you && player.agent === name);
          if (!you) continue;
          games += 1;
          if (match.won === true) wins += 1;
          if (match.won === false) losses += 1;
          kills += Number(you.kills || 0);
          deaths += Number(you.deaths || 0);
          assists += Number(you.assists || 0);
          const rate = parseInt(you.hs, 10);
          if (!Number.isNaN(rate)) { hs += rate; hsN += 1; }
        }
        if (!games) return "No recent games on this agent.";
        const kda = (kills / games).toFixed(1) + "/" + (deaths / games).toFixed(1) + "/" + (assists / games).toFixed(1);
        return wins + "–" + losses + " in the last games · " + kda + (hsN ? " · " + Math.round(hs / hsN) + "% HS" : "");
      }
      function rrDelta(match) {
        const id = String((match && match.id) || "").toLowerCase().replace(/-/g, "");
        if (!id) return null;
        const mode = String((match && match.mode) || "").toLowerCase();
        if (mode && !/competitive|premier|ranked/.test(mode)) return null;
        const hit = (rrPoints || []).find((point) => String(point.id || "").toLowerCase().replace(/-/g, "") === id);
        if (!hit || hit.earned == null || hit.earned === "") return null;
        const n = Number(hit.earned);
        return Number.isFinite(n) ? n : null;
      }
      function weekRecap(matches) {
        const start = Date.now() - 7 * 86400000;
        const maps = {};
        const agents = {};
        let games = 0;
        let wins = 0;
        let ranked = 0;
        for (const match of matches || []) {
          const when = matchStart(match);
          if (!when || when < start || (match.won !== true && match.won !== false)) continue;
          games += 1;
          if (match.won === true) wins += 1;
          if (isRankedMode(match.mode || match.queue)) ranked += 1;
          const you = (match.players || []).find((player) => player.you);
          const take = (book, key) => {
            if (!key) return;
            const row = book[key] || { w: 0, n: 0 };
            row.n += 1;
            if (match.won === true) row.w += 1;
            book[key] = row;
          };
          take(maps, match.map || "");
          take(agents, you && you.agent && you.agent !== "Picking" ? you.agent : "");
        }
        const best = (book) => Object.entries(book).sort((a, b) => (b[1].n - a[1].n) || ((b[1].w / b[1].n) - (a[1].w / a[1].n)))[0];
        return { games, wins, ranked, map: best(maps), agent: best(agents), rr: ranked ? (Number(weekRR) || 0) : 0 };
      }
      let todayOpen = "";
      let todaySource = null;
      const TODAY_SHOWN = 5;
      function paintToday(matches) {
        const root = document.getElementById("today");
        if (!root) return;
        todaySource = matches;
        const stats = todayStats(matches);
        const week = weekRecap(matches);
        const last = rrPoints.length ? rrPoints[rrPoints.length - 1] : null;
        const kd = !stats.games ? "—" : stats.deaths ? (stats.kills / stats.deaths).toFixed(2) : stats.kills.toFixed(2);
        const ids = [String((stats.list || []).length), todayOpen].concat((stats.list || []).slice(0, 8).map((match) => (match.id || "") + ":" + match.score1 + "-" + match.score2 + ":" + match.won));
        const decided = (matches || []).filter((match) => studioYou(match) && (match.won === true || match.won === false)).sort((a, b) => matchStart(b) - matchStart(a));
        let streak = "—";
        if (decided.length) {
          const first = decided[0].won === true;
          let run = 0;
          for (const match of decided) { if ((match.won === true) === first) run += 1; else break; }
          streak = (first ? "W" : "L") + run;
        }
        const dayStartMs = dayStart(Date.now());
        const rrToday = (rrPoints || []).filter((point) => Number(point.when || 0) >= dayStartMs).reduce((sum, point) => sum + (Number(point.earned) || 0), 0);
        const rrTodayText = rrToday ? (rrToday > 0 ? "+" : "") + rrToday : "—";
        // Ranked means Competitive or Premier. Unrated, Swiftplay, Deathmatch
        // and the rest never move RR, so they must not bring the RR cells back.
        const rankedToday = (stats.list || []).some((match) => isRankedMode(match.mode || match.queue));
        const key = JSON.stringify([stats.wins, stats.losses, stats.games, stats.hs, stats.kills, stats.deaths, last && last.rank, last && last.rr, ids, week.games, week.wins, week.ranked, week.rr, week.map && week.map[0], week.agent && week.agent[0], streak, rrToday, rrTodayText, rankedToday]);
        if (root.dataset.key === key) return;
        root.dataset.key = key;
        root.replaceChildren();
        const bar = el("div", "today-bar");
        const cell = (kicker, value) => {
          const box = el("div", "today-cell");
          box.append(el("span", null, kicker), el("b", null, value));
          return box;
        };
        bar.append(
          cell("Today", stats.games ? stats.wins + "–" + stats.losses : "No games"),
          cell("HS", stats.hs == null ? "—" : stats.hs + "%"),
          cell("K/D", kd),
          cell("Streak", streak)
        );
        // RR only means something on a day you actually played ranked. On rest
        // days and after unranked games the bar stays short.
        const playedToday = rankedToday || rrToday !== 0;
        if (playedToday) {
          bar.append(
            cell("RR today", rrTodayText),
            cell("Rank", last ? (last.rank || "RR") + " " + last.rr : "—")
          );
        }
        root.append(bar);
        const row = el("div", "today-games");
        const all = stats.list || [];
        const dayKey = String(dayStart(Date.now()));
        const expanded = todayOpen === dayKey;
        for (const match of (expanded ? all : all.slice(0, TODAY_SHOWN))) {
          const you = (match.players || []).find((player) => player.you);
          const agent = you && you.agent && you.agent !== "Picking" ? you.agent : "";
          const score = match.score1 != null && match.score2 != null ? match.score1 + "–" + match.score2 : "";
          const pill = el("button", "today-pill" + (match.won === true ? " w" : match.won === false ? " l" : ""), [match.map || match.mode || "Game", agent, score].filter(Boolean).join(" · "));
          pill.type = "button";
          pill.onclick = () => openMatchSheet(match);
          row.append(pill);
        }
        if (all.length > TODAY_SHOWN) {
          const more = el("button", "today-pill today-more", expanded ? "Show fewer" : "+" + (all.length - TODAY_SHOWN) + " more");
          more.type = "button";
          more.setAttribute("aria-expanded", expanded ? "true" : "false");
          more.onclick = () => {
            todayOpen = expanded ? "" : dayKey;
            root.dataset.key = "";
            paintToday(todaySource || history);
          };
          row.append(more);
        }
        if (row.childElementCount) root.append(row);
        if (week.games || week.rr) {
          const mapBit = week.map && week.map[1].n ? week.map[0] + " " + Math.round((week.map[1].w / week.map[1].n) * 100) + "%" : "";
          const agentBit = week.agent ? week.agent[0] : "";
          const rrBit = week.ranked ? (week.rr > 0 ? "+" : "") + week.rr + " RR" : "";
          const line = el("div", "week-bar");
          line.append(el("span", null, "This week"));
          line.append(el("b", null, [week.games ? week.wins + "–" + (week.games - week.wins) : "No games", rrBit, mapBit, agentBit].filter(Boolean).join(" · ")));
          root.append(line);
        }
      }
      function paintRR(slot) {
        if (!slot) return;
        slot.replaceChildren();
        slot.append(el("h2", null, "Rank this act"));
        if (rrPoints.length < 2) {
          slot.append(el("div", "empty", "Ranked games show up here after a competitive match."));
          return;
        }
        const last = rrPoints[rrPoints.length - 1];
        const first = rrPoints[0];
        const delta = (last.tier * 100 + last.rr) - (first.tier * 100 + first.rr);
        slot.append(el("p", "sub", last.rank + " " + last.rr + " RR · " + (delta >= 0 ? "+" : "") + delta + " across " + rrPoints.length + " games"));
        slot.append(rrGraph(rrPoints));
        const goal = Number(localStorage.getItem("valvet-rr-goal") || 0);
        const weekStart = Date.now() - 7 * 86400000;
        const weekPoints = (rrPoints || []).filter((point) => Number(point.when || 0) >= weekStart);
        if (goal > 0 && weekPoints.length) {
          const week = weekPoints.reduce((sum, point) => sum + (Number(point.earned) || 0), 0);
          slot.append(el("p", "sub goal", "This week " + (week >= 0 ? "+" : "") + week + " RR · goal " + goal));
          const meter = el("div", "meter");
          const bar = document.createElement("span");
          bar.style.width = Math.max(0, Math.min(100, (week / goal) * 100)) + "%";
          meter.append(bar);
          slot.append(meter);
        }
      }
      async function openTracker(player) {
        if (!player || !player.puuid) return;
        await fetch("/api/rank?id=" + encodeURIComponent(player.puuid));
      }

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
      function meanTier(list) {
        const tiers = (list || []).map((player) => Number(player.tier) || 0).filter((n) => n >= 3);
        if (!list || !list.length || tiers.length < 2 || tiers.length * 2 < list.length) return 0;
        return tiers.reduce((sum, n) => sum + n, 0) / tiers.length;
      }
      function expectedWin(players) {
        const grouped = groups(players);
        if (grouped.length < 2) return null;
        let yours = null;
        let other = null;
        for (const pair of grouped) {
          if (pair[1].some((player) => player.you)) yours = pair[1];
          else if (!other) other = pair[1];
        }
        if (!yours || !other) return null;
        const a = meanTier(yours);
        const b = meanTier(other);
        if (!a || !b) return null;
        const chance = 1 / (1 + Math.exp(-(a - b) * 0.22));
        return Math.max(1, Math.min(99, Math.round(chance * 100)));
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
          avgBox.append(el("span", null, "Average"));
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
            const rank = rankMark(player);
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
        const chance = expectedWin(players);
        if (chance != null) {
          const banner = el("div", "expect");
          banner.append(el("b", null, chance + "%"));
          banner.append(el("span", null, "expected"));
          grid.prepend(banner);
        }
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
      function rankMark(player) {
        if (!player) return null;
        const peakName = player.peak || (player.rankPeak ? player.rank : "");
        const currentName = player.rankPeak ? "" : (player.rank && player.rank !== "Unranked" ? player.rank : "");
        const currentIcon = player.rankPeak ? "" : (player.rankIcon || "");
        const peakIcon = player.peakIcon || (player.rankPeak ? player.rankIcon : "");
        const same = peakName && currentName && peakName === currentName;
        if (!currentName && !currentIcon && !peakName && !peakIcon) {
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
      function chipRow(player, colors) {
        const chips = el("span", "chips");
        if (player && player.mvp) chips.append(el("span", "badge mvp", "MVP"));
        else if (player && player.svp) chips.append(el("span", "badge svp", "SVP"));
        const rank = rankMark(player);
        if (rank) chips.append(rank);
        if (player && player.party && colors && colors[player.party]) {
          const mark = colors[player.party];
          chips.append(el("span", "squad s" + mark, "Party " + mark));
        } else if (player && player.party === "?") chips.append(el("span", "squad unknown", "Party ?"));
        return chips;
      }
      function sideList(players, team, tone, colors, titleText, sortFn) {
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
          button.append(chipRow(player, colors));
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
        if (label === "Agent select") return "select";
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
        if (!listParty.length) party.append(el("div", "empty", "Open the Riot Client. Your lobby shows up here even if Valorant is closed."));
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
      function paintGroup(rootId, titleId, label, list) {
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
        title.textContent = label + " · " + list.length;
        const grid = el("div", "friends");
        for (const person of list) grid.append(personCard(person));
        root.append(grid);
      }
      function paintLeague(list) {
        paintGroup("league", "league-title", "League", list);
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
        if (title) title.textContent = "League · " + list.length;
        const grid = el("div", "friends");
        for (const person of list) grid.append(personCard(person));
        root.append(grid);
      }
      function drawPeople(data) {
        lastPeople = data;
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
        const party = partySrc.filter((person) => !isLeague(person));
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
        if (valorantCard) valorantCard.hidden = !valorantShown.length && !q;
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
      function drawStore(shop) {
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
          root.append(el("div", "empty", kcItems.length ? "Nothing matches that search." : "Open Valorant once so the Kingdom list can load."));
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
        const friends = new Set(((latestState && latestState.friendIds) || []).map((id) => String(id).toLowerCase()));
        return (match.players || []).some((player) => !player.you && player.team && player.team === you.team && friends.has(String(player.puuid || "").toLowerCase()));
      }
      function passesHist(match) {
        if (typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.passesSmart && !VALVET_EXTRA.passesSmart(match)) return false;
        const you = youOf(match);
        if (histMap && String(match.map || "") !== histMap) return false;
        if (histAgent && String((you && you.agent) || "") !== histAgent) return false;
        const stacked = match.knownParty ? !!(you && you.party && you.party !== "?") : withFriend(match);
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
      function drawRecent(matches) {
        if (tab !== "history") return;
        const typed = ((document.getElementById("match-query") || {}).value || "").trim();
        const source = showAct ? (actArchive || []) : (modeQueue ? modeMatches || [] : matches || []);
        paintHistPicks(history && history.length ? history : source);
        const filterSig = [typed, histMap, histAgent, histParty, histWith, mode, modeQueue, showAct ? "a" : ""].join("|");
        if (filterSig !== histFilterSig) { histFilterSig = filterSig; histLimit = 40; }
        const showing = queryMatches(typed, (source || []).filter(passesHist));
        const visible = showing.slice(0, histLimit);
        for (const match of showing) markAwards(match);
        let key = mode + "|" + modeQueue + "|" + typed.toLowerCase() + "|" + histMap + "|" + histAgent + "|" + histParty + "|" + histWith + "|" + (showAct ? "a" : "") + "|" + (hideHistStats ? "0" : "1") + "|" + histLimit + "|" + filterSig;
        for (const match of showing) {
          const won = resultOf(match);
          key += (match.id || "") + ":" + match.score1 + "-" + match.score2 + ":" + (won === true ? "w" : won === false ? "l" : "") + ":" + (rrDelta(match) == null ? "" : rrDelta(match)) + ":";
          for (const player of byKDA(match.players)) key += whoKey(player) + "|" + shownName(player) + "|" + (player.kills || 0) + "|" + (player.deaths || 0) + "|" + (player.assists || 0) + "|" + (player.rank || "") + "|" + (player.peak || "") + "|" + (player.rankPeak ? "p" : "") + ";";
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
              const block = sideList(list, team, tone, colors);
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
        const left = sideList(leftPlayers, leftPlayers, youRight ? "" : "ally", colors, "", byKills);
        const right = sideList(rightPlayers, rightPlayers, youRight ? "ally" : "", colors, "", byKills);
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
      function statTable(players, shape) {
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
          who.append(chipRow(player, colors));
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
            if (tab === "store") drawStore(data.store);
            if (tab === "bundle") drawBundle(data.store);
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
        const demo = sampleLive && document.body.classList.contains("touring") && !inMatch;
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
          if (riotAsk) riotAsk.hidden = !!data.ok;
          if (waitScene) waitScene.hidden = !data.ok;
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
        if (typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.paintAdvice) VALVET_EXTRA.paintAdvice();
        if (!data.ok && !demo) {
          if (status) status.hidden = true;
          if (note) note.hidden = true;
          paintMapArt("");
          applyLiveLayout("");
          if (board && boardKey) { boardKey = ""; board.replaceChildren(); }
        } else if (inMatch) {
          sampleLive = false;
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
                const url = "https://lineupsvalorant.com/?map=" + encodeURIComponent(data.map || "") + "&agent=" + encodeURIComponent(youAgent);
                fetch("/api/open?url=" + encodeURIComponent(url)).catch(() => {});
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
          try { tourSampleLive(true); } catch (err) {}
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
          const hide = !!q && !node.textContent.toLowerCase().includes(q);
          node.hidden = hide;
          if (!hide) shown += 1;
        });
        const count = document.getElementById("collect-count");
        if (count) count.textContent = q ? shown + (shown === 1 ? " match" : " matches") : "";
      }
      function masteryView(row) {
        const box = el("div");
        box.append(el("h2", null, "Mastery"));
        if (!hasMastery(row)) {
          box.append(el("div", "empty", "Valorant didn't return an Act or Lifetime level for this agent."));
          return box;
        }
        box.append(masteryStats(row));
        box.append(el("p", "sub", "Act level resets each Act. Accents at 4, 7 and 10, then you can overlevel. Lifetime level never resets. Rewards open on the lifetime track and cost Kingdom Credits."));
        const meter = el("div", "pass-meter");
        const fill = document.createElement("span");
        const act = Math.max(0, Math.min(10, Number(row.act || 0)));
        fill.style.width = (act * 10 || 4) + "%";
        meter.append(fill);
        box.append(meter);
        box.append(el("h2", null, "Rewards"));
        const rewards = row.rewards || [];
        if (!rewards.length) {
          box.append(el("div", "empty", "No reward track came back from Valorant."));
          return box;
        }
        const rail = el("div", "rail");
        for (const level of rewards) {
          const card = el("article", "skin weapon" + (level.open || level.got ? "" : " locked"));
          const src = level.anim && !String(level.anim).includes(".mp4") ? level.anim : level.icon;
          if (src) {
            const img = document.createElement("img");
            img.className = "gun";
            img.alt = "";
            img.src = src;
            card.append(img);
          }
          card.append(el("b", null, level.name || "Reward"));
          const bits = ["Level " + level.level, level.kind, level.got ? "owned" : level.open ? "unlocked" : "locked", level.cost ? commas(level.cost) + " KC" : ""].filter(Boolean);
          card.append(el("div", "sub", bits.join(" · ")));
          if (level.open && !level.got && level.offer && level.cost) {
            const buy = el("button", "tiny", "Buy");
            buy.type = "button";
            buy.onclick = async (event) => {
              event.stopPropagation();
              if (buy.dataset.arm !== "1") { buy.dataset.arm = "1"; buy.textContent = "Confirm"; return; }
              buy.textContent = "Buying…";
              const result = await (await fetch("/api/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ offer: level.offer, price: level.cost }) })).json();
              buy.textContent = result.error || "Bought";
            };
            card.append(buy);
          }
          if (level.icon || level.anim) card.onclick = () => openZoom({ icon: level.icon, anim: level.anim, name: level.name });
          rail.append(card);
        }
        box.append(scroller(rail));
        return box;
      }
      function hasMastery(row) {
        return Number(row && row.act || 0) > 0 || Number(row && row.lifetime || 0) > 0 || Number(row && row.points || 0) > 0;
      }
      function masteryStats(row) {
        const stats = el("div", "mastery-stats");
        const bit = (value, label) => {
          const box = el("div");
          box.append(el("b", null, String(value)));
          box.append(el("span", null, label));
          return box;
        };
        if (!hasMastery(row)) return stats;
        stats.append(bit(row.act || 0, "Act"));
        stats.append(bit(row.lifetime || 0, "Lifetime"));
        if (row.points) stats.append(bit(commas(row.points), "MP"));
        return stats;
      }
      function paintLoadout(data) {
        const root = document.getElementById("loadout");
        if (!root || !data) return;
        root.className = "";
        root.replaceChildren();
        const find = el("div", "collect-find");
        const search = document.createElement("input");
        search.placeholder = "Weapon, skin, or buddy";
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
        if (data.card) banner.style.backgroundImage = "url(" + data.card + ")";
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
        root.append(el("h2", null, "Weapons"));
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
        const armory = el("div");
        armory.id = "armory";
        root.append(armory);
        if (!(data.guns || []).length) root.append(el("div", "empty", "No weapons on the loadout."));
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
        if (!ok) {
          root.className = "";
          root.replaceChildren(el("div", "empty", "Loading loadout…"));
        }
        try {
          const data = await (await fetch("/api/loadout", { cache: "no-store" })).json();
          if ((data.guns || []).length || data.title || data.card) {
            writeJSON(key, data);
            stampCache(key);
          }
          const nextSig = JSON.stringify([((data.guns) || []).map((gun) => gun.name), data.title, data.card]);
          if (force || root.dataset.sig !== nextSig) {
            paintLoadout(data);
            root.dataset.sig = nextSig;
          }
        } catch {
          if (!ok) root.replaceChildren(el("div", "empty", "Couldn't load the loadout."));
        }
      }
      let openBundle = "";
      function drawBundle(shop) {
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
          root.textContent = (shop && shop.error) || "No featured bundle right now. Open Valorant.";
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
        async function show(agent, card) {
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
          const gear = el("div", "agent-mastery");
          gear.append(el("div", "empty", "Loading act and lifetime levels…"));
          body.append(gear);
          requestAnimationFrame(() => close.focus({ preventScroll: true }));
          try {
            const data = await (await fetch("/api/gear?id=" + encodeURIComponent(agent.id || ""), { cache: "no-store" })).json();
            if (sheet.dataset.agent !== (agent.id || "")) return;
            const row = ((data.agents || [])[0]) || null;
            gear.replaceChildren();
            if (data.error && !row) {
              gear.append(el("h2", null, "Mastery"));
              gear.append(el("div", "empty", data.error));
            } else if (!row || !hasMastery(row)) {
              gear.append(el("h2", null, "Mastery"));
              gear.append(el("div", "empty", (data && data.error) || "Valorant didn't return Act or Lifetime levels for this agent. Open their mastery screen in game once, then try again."));
            } else {
              gear.append(masteryView(row));
            }
          } catch {
            if (sheet.dataset.agent === (agent.id || "")) {
              gear.replaceChildren(el("h2", null, "Mastery"), el("div", "empty", "Couldn't load Agent Mastery."));
            }
          }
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
        if (!(list || []).length) root.append(el("div", "empty", "Couldn't load agents."));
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
        document.getElementById("post-title").textContent = "Ascent";
        document.getElementById("post-line").textContent = "Competitive";
        paintPostStats({ score: "13–8", won: true, mode: "Win", kda: "24 / 14 / 5", hs: "28%", adr: "164", acs: "248" });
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
          grid.append(insightCard("Best weapon", rec.bestGun || "—", "Most finishing kills"));
          grid.append(insightCard("Best map", rec.bestMap || "—", rec.bestMapRate ? rec.bestMapRate + " wins" : ""));
          root.append(grid);
          const trend = paintTrend(rec.days);
          if (trend) root.append(trend);
          root.append(el("h2", null, "Rival"));
          if (rec.rival && rec.rival.games) root.append(insightCard(rec.rival.wins + "–" + rec.rival.losses, rec.rival.name, rec.rival.games + " games against them"));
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
              if (row.pistolN) bits.push(row.pistol + "/" + row.pistolN + " pistols");
              if (row.trades) bits.push(row.trades + " trades");
              if (row.first) bits.push("died first " + row.first);
              chem.append(insightCard(row.wins + "–" + row.losses, row.name, bits.join(" · ") || "Together"));
            }
            root.append(chem);
          }
          return;
        }
        const study = studyHistory(history, friendIds(latestState));
        const grid = el("div", "insight");
        grid.append(insightCard("Saved", study.wins + "–" + study.losses, study.games ? study.games + " recent games" : "Waiting for games"));
        grid.append(insightCard("Record", study.bestKills ? study.bestKills.kills + " kills" : "—", study.bestKills ? study.bestKills.map : ""));
        grid.append(insightCard("Best ACS", study.bestACS ? String(study.bestACS.acs) : "—", study.bestACS ? study.bestACS.map : ""));
        grid.append(insightCard("Best weapon", study.guns[0] ? study.guns[0].name : "—", study.guns[0] ? study.guns[0].kills + " kills" : ""));
        root.append(grid);
        root.append(el("h2", null, "Rival"));
        root.append(study.rival
          ? insightCard(study.rival.wins + "–" + study.rival.losses, study.rival.name, study.rival.games + " games")
          : el("p", "sub", "A rival needs two games against the same enemy."));
        root.append(el("h2", null, "With friends"));
        const chemRows = duoChemistry(history);
        if (chemRows.length) {
          const chem = el("div", "insight");
          for (const row of chemRows) {
            const played = row.wins + row.losses;
            const pct = played ? Math.round((row.wins / played) * 100) + "%" : "Together";
            const bits = [row.wins + "–" + row.losses];
            if (row.pistolN) bits.push(row.pistol + "/" + row.pistolN + " pistols");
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
      // your calling card, the Act comparison, your rank graph, your round
      // tendencies and the whole Agent mastery list. Records, History, Maps
      // and Rivals keep their own numbers.
      function paintProfile(data) {
        const root = document.getElementById("profile");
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
        const tools = el("div", "profile-tools");
        const poster = el("button", "tiny", "Act poster");
        poster.type = "button";
        poster.onclick = () => copyActPoster(poster);
        tools.append(poster);
        root.append(tools);
        const rrSlot = el("div");
        rrSlot.id = "rr-slot";
        root.append(rrSlot);
        paintActCompare(root);
        paintRR(rrSlot);
        const board = el("div", "profile-board");
        board.id = "insight-slot";
        root.append(board);
        paintInsights(board);
        const habitSlot = el("div", "profile-habits");
        habitSlot.id = "profile-habits";
        root.append(habitSlot);
        paintProfileHabits(habitSlot);
        paintProfileMastery(root, data);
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
      // Whole Agent mastery, every agent that came back with an Act or
      // Lifetime level, highest first.
      function paintProfileMastery(root, data) {
        const list = ((data && data.agents) || []).filter(hasMastery);
        if (!list.length) return;
        const box = el("section", "profile-mastery");
        box.id = "profile-mastery";
        const grid = el("div", "mastery-grid");
        for (const agent of list) {
          const card = el("article", "mastery-card");
          const top = el("div", "mastery-top");
          if (agent.icon) {
            const img = document.createElement("img");
            img.className = "agent";
            img.alt = "";
            img.src = agent.icon;
            top.append(img);
          }
          const who = el("div", "mastery-who");
          who.append(el("b", null, agent.name || "Agent"));
          if (agent.accent) who.append(el("span", "sub", agent.accent));
          top.append(who);
          card.append(top);
          const stats = el("div", "mastery-line");
          const stat = (value, label) => {
            const bit = el("div", "m-stat");
            bit.append(el("b", null, String(value)), el("span", null, label));
            return bit;
          };
          const actMax = Number(agent.actMax) || 10;
          const act = Number(agent.act || 0);
          const over = Number(agent.over || 0);
          stats.append(stat(over ? actMax + " +" + over : act + " / " + actMax, "Act"));
          stats.append(stat(agent.lifetime || 0, "Lifetime"));
          if (agent.points) stats.append(stat(commas(agent.points), "MP"));
          card.append(stats);
          const meter = el("div", "m-meter");
          const fill = document.createElement("span");
          fill.style.width = Math.max(0, Math.min(100, (act / actMax) * 100)) + "%";
          meter.append(fill);
          card.append(meter);
          grid.append(card);
        }
        box.append(grid);
        root.append(box);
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
        const oldAgents = (saved && saved.agents) || [];
        const hadMastery = oldAgents.some(hasMastery);
        // Agent mastery is the slow part of the card call and can miss while
        // Riot is still starting. While Profile is open, an empty mastery list
        // is retried every few seconds instead of waiting out the 30 minute cache.
        const masteryRetry = live && !hadMastery && !cacheFresh(key, 8 * 1000);
        const need = !ok || (live && (!cacheFresh(key, 30 * 60 * 1000) || masteryRetry));
        if (!need) return;
        if (!ok && !live) {
          root.className = "";
          root.replaceChildren(el("div", "empty", "Loading your card…"));
        }
        try {
          const data = await (await fetch("/api/card", { cache: "no-store" })).json();
          const next = Object.assign({}, data);
          const gotMastery = (next.agents || []).some(hasMastery);
          if (!gotMastery && hadMastery) {
            // A failed refresh must not throw away the mastery list already on screen.
            next.agents = oldAgents;
            if (next.name || next.card || next.level) next.error = "";
          }
          writeJSON(key, next);
          stampCache(key);
          if (!saved || JSON.stringify(saved) !== JSON.stringify(next)) paintProfile(next);
          else if (!gotMastery && !hadMastery) paintProfile(next);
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
            if (!agentCache) root.replaceChildren(el("div", "empty", "Couldn't load agents."));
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
          if (!agentCache) root.replaceChildren(el("div", "empty", "Couldn't load agents."));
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
        if (preview) {
          const stage = el("div", "pedestal");
          const img = document.createElement("img");
          img.alt = "";
          img.src = preview;
          stage.append(img);
          card.append(stage);
        }
        card.append(el("b", "reward-name", reward.name || "Reward"));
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
      function copyActPoster(button) {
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
        ctx.strokeStyle = "rgba(255,95,162,.35)";
        ctx.lineWidth = 2;
        box(36, 36, W - 72, H - 72, 36);
        ctx.stroke();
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
        const cardY = who ? 400 : 370;
        box(78, cardY, W - 156, 250, 28);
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
          const block = sideList(list, team, mine ? "ally" : "enemy", colors);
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
        body.append(sides, statTable(players));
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
      function renderProfile(seed, data) {
        const slot = document.getElementById("dossier");
        slot.replaceChildren();
        const hero = el("div", "hero");
        const img = face(seed && seed.agentIcon ? seed : (data && data.agentIcon ? data : seed));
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
          const bits = [riot || "Open Valorant to show your Riot ID"];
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
        const all = el("button", patchMine ? "" : "on", "All");
        const mine = el("button", patchMine ? "on" : "", "My agents");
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
          for (const name of Object.keys(AGENT_LIGHT)) {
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
        root.append(el("h2", null, (patchMine ? "Your agents · " : "Patch notes · ") + rows.length));
        if (patchMine && !agents.length) {
          root.append(el("div", "empty", "Pick the agents you play."));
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
          const link = el("button", "tiny", "Open on playvalorant.com");
          link.type = "button";
          link.onclick = () => fetch("/api/open?url=" + encodeURIComponent("https://playvalorant.com" + note.path)).catch(() => {});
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
          else if (!esportCache) root.replaceChildren(el("div", "empty", data.error || "Couldn't load the esports store."));
        } catch {
          if (!esportCache) root.replaceChildren(el("div", "empty", "Couldn't load the esports store."));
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
          const row = book[you.agent] || { name: you.agent, wins: 0, losses: 0, games: 0, hsSum: 0, hsN: 0, acsSum: 0, acsN: 0, kills: 0, deaths: 0 };
          row.games += 1;
          if (won) row.wins += 1;
          else row.losses += 1;
          row.kills += Number(you.kills || 0);
          row.deaths += Number(you.deaths || 0);
          const hs = parseInt(you.hs, 10);
          if (!Number.isNaN(hs)) { row.hsSum += hs; row.hsN += 1; }
          const acs = parseInt(you.acs, 10);
          if (!Number.isNaN(acs)) { row.acsSum += acs; row.acsN += 1; }
          book[you.agent] = row;
        }
        return Object.values(book).map((row) => ({
          name: row.name, wins: row.wins, losses: row.losses, games: row.games, kills: row.kills, deaths: row.deaths,
          hs: row.hsN ? Math.round(row.hsSum / row.hsN) : 0,
          acs: row.acsN ? Math.round(row.acsSum / row.acsN) : 0,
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
        const recSig = rows.map((row) => [row.name, row.games, row.wins, row.hs, row.acs].join(":")).join("|") + "|" + (localStorage.getItem("valvet-rec-sort") || "games") + "|" + ((history || []).length) + "|" + (localStorage.getItem("valvet-review-revision") || "");
        if (root.dataset.sig === recSig && root.querySelector(".rec-hero, .empty")) return;
        root.dataset.sig = recSig;
        root.replaceChildren();
        if (!rows.length) {
          root.append(el("div", "empty", "No agent records yet. Games save on this PC while Valorant is open."));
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
        const hero = el("div", "rec-hero");
        for (const [value, label] of [[wins + "–" + losses, "Record"], [kd, "K/D"], [hs, "HS"], [acs, "ACS"]]) {
          const card = el("article", "rec-stat");
          card.append(el("b", null, String(value)));
          card.append(el("span", null, label));
          hero.append(card);
        }
        const podium = el("div", "rec-podium");
        const picks = [
          ["Best map", rec.bestMap ? rec.bestMap + (rec.bestMapRate ? " · " + rec.bestMapRate : "") : "—"],
          ["Best gun", rec.bestGun || "—"],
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
          const ratio = (row) => row.deaths ? row.kills / row.deaths : row.kills || 0;
          if (sortKey === "win") return rate(b) - rate(a) || b.games - a.games;
          if (sortKey === "kd") return ratio(b) - ratio(a) || b.games - a.games;
          if (sortKey === "hs") return (b.hs || 0) - (a.hs || 0) || b.games - a.games;
          return b.games - a.games;
        });
        for (const [id, label] of [["games", "Games"], ["win", "Win rate"], ["kd", "K/D"], ["hs", "HS"]]) {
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
          kdCell.append(el("span", null, "K/D"), el("b", null, ratio));
          side.append(kdCell);
          if (row.hs) {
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
        const duel = el("section", "duel");
        duel.append(el("div", "eyebrow", "Head to head"));
        duel.append(el("h2", null, "Agent duel"));
        const picksRow = el("div", "duel-picks");
        const leftPick = document.createElement("select");
        const rightPick = document.createElement("select");
        for (const row of ordered) {
          leftPick.append(new Option(row.name, row.name));
          rightPick.append(new Option(row.name, row.name));
        }
        const savedDuel = readJSON("valvet-duel") || {};
        if (savedDuel.a && ordered.some((row) => row.name === savedDuel.a)) leftPick.value = savedDuel.a;
        if (savedDuel.b && ordered.some((row) => row.name === savedDuel.b)) rightPick.value = savedDuel.b;
        else if (ordered[1]) rightPick.value = ordered[1].name;
        const board = el("div", "duel-board");
        const drawDuel = () => {
          writeJSON("valvet-duel", { a: leftPick.value, b: rightPick.value });
          const left = ordered.find((row) => row.name === leftPick.value);
          const right = ordered.find((row) => row.name === rightPick.value);
          board.replaceChildren();
          if (!left || !right) return;
          const ratio = (row) => row.deaths ? row.kills / row.deaths : row.kills || 0;
          const metrics = [
            ["Games", left.games || 0, right.games || 0],
            ["Win %", left.games ? Math.round((left.wins / left.games) * 100) : 0, right.games ? Math.round((right.wins / right.games) * 100) : 0],
            ["K/D", Number(ratio(left).toFixed(2)), Number(ratio(right).toFixed(2))],
            ["HS", left.hs || 0, right.hs || 0],
            ["ACS", left.acs || 0, right.acs || 0],
          ];
          for (const [label, l, r] of metrics) {
            const line = el("div", "duel-metric");
            const max = Math.max(Number(l), Number(r), 0.01);
            const leftNum = el("div", "num" + (l > r ? " lead" : ""));
            leftNum.textContent = String(l);
            const rightNum = el("div", "num" + (r > l ? " lead" : ""));
            rightNum.textContent = String(r);
            const leftBar = el("div", "duel-track flip");
            const leftFill = document.createElement("span");
            leftFill.style.width = Math.round((Number(l) / max) * 100) + "%";
            leftBar.append(leftFill);
            const rightBar = el("div", "duel-track");
            const rightFill = document.createElement("span");
            rightFill.style.width = Math.round((Number(r) / max) * 100) + "%";
            rightBar.append(rightFill);
            line.append(leftNum, leftBar, el("div", "lab", label), rightBar, rightNum);
            board.append(line);
          }
        };
        leftPick.onchange = drawDuel;
        rightPick.onchange = drawDuel;
        picksRow.append(leftPick, rightPick);
        duel.append(picksRow, board);
        drawDuel();
        root.append(hero, podium);
        if (form) root.append(form);
        root.append(listHead, list, duel);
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

(function (root, create) {
  const api = create();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.valvetSessionLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function dayStart(value) {
    const date = new Date(Number(value));
    if (Number.isNaN(date.getTime())) return 0;
    date.setHours(0, 0, 0, 0);
    return date.getTime();
  }

  function dayKeys(now, count) {
    const first = dayStart(now);
    if (!first || !Number.isInteger(count) || count < 1) return [];
    const date = new Date(first);
    const keys = [];
    for (let i = count - 1; i >= 0; i--) {
      const current = new Date(date);
      current.setDate(current.getDate() - i);
      keys.push(current.getTime());
    }
    return keys;
  }

  function splitInterval(start, end) {
    start = Number(start);
    end = Number(end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];
    const rows = [];
    let cursor = start;
    while (cursor < end) {
      const key = dayStart(cursor);
      const boundary = new Date(key);
      boundary.setDate(boundary.getDate() + 1);
      const stop = Math.min(end, boundary.getTime());
      rows.push({ key, start: cursor, end: stop });
      cursor = stop;
    }
    return rows;
  }

  function mergeIntervals(intervals) {
    const sorted = (intervals || [])
      .filter((row) => row && Number.isFinite(Number(row.start)) && Number.isFinite(Number(row.end)) && Number(row.end) > Number(row.start))
      .map((row) => ({ start: Number(row.start), end: Number(row.end) }))
      .sort((a, b) => a.start - b.start);
    const merged = [];
    for (const row of sorted) {
      const last = merged[merged.length - 1];
      if (last && row.start <= last.end) last.end = Math.max(last.end, row.end);
      else merged.push(row);
    }
    return merged;
  }

  function intervalDuration(intervals) {
    return mergeIntervals(intervals).reduce((sum, row) => sum + row.end - row.start, 0);
  }

  function subtractIntervals(intervals, cuts) {
    const sources = mergeIntervals(intervals);
    const exclusions = mergeIntervals(cuts);
    const result = [];
    for (const source of sources) {
      let cursor = source.start;
      for (const cut of exclusions) {
        if (cut.end <= cursor) continue;
        if (cut.start >= source.end) break;
        if (cut.start > cursor) result.push({ start: cursor, end: Math.min(cut.start, source.end) });
        cursor = Math.max(cursor, cut.end);
        if (cursor >= source.end) break;
      }
      if (cursor < source.end) result.push({ start: cursor, end: source.end });
    }
    return result;
  }

  function recoverOpenSession(open, now, staleGap, legacyCap) {
    if (!open || !Number.isFinite(Number(open.start)) || Number(open.start) <= 0) return { closed: null, active: null };
    const start = Number(open.start);
    const end = Number(now);
    const gap = Number(staleGap);
    const cap = Number(legacyCap);
    if (!Number.isFinite(end) || !Number.isFinite(gap) || gap <= 0 || !Number.isFinite(cap) || cap <= 0) return { closed: null, active: open };
    const lastObserved = Number(open.lastObserved);
    if (Number.isFinite(lastObserved) && lastObserved >= start) {
      if (end - lastObserved <= gap) return { closed: null, active: open };
      return { closed: { ...open, end: lastObserved }, active: null };
    }
    if (end - start <= cap) return { closed: null, active: open };
    return {
      closed: { ...open, end: start + cap },
      active: null,
    };
  }

  function seenObservation(data, now, maxAge) {
    if (!data) return { status: "unknown", at: 0, token: "" };
    if (!data.ok) return { status: "error", at: 0, token: "" };
    const token = String(data.presenceAt || "");
    const at = Date.parse(token);
    const age = Number(now) - at;
    const valid = Number.isFinite(at) && age >= -30000;
    if (!valid) return { status: "stale", at: 0, token };
    if (data.presenceFresh === true && age <= Number(maxAge)) return { status: "fresh", at, token };
    return { status: age <= Number(maxAge) ? "cached" : "stale", at, token };
  }

  function isNewSeenObservation(observation, previousToken) {
    if (!observation || observation.status !== "fresh" || !observation.token) return false;
    const at = Date.parse(observation.token);
    const previousAt = Date.parse(previousToken || "");
    return Number.isFinite(at) && (!Number.isFinite(previousAt) || at > previousAt);
  }

  return {
    dayStart,
    dayKeys,
    splitInterval,
    mergeIntervals,
    intervalDuration,
    subtractIntervals,
    recoverOpenSession,
    seenObservation,
    isNewSeenObservation,
  };
});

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
        const sig = names.map((name) => name + ":" + ((stats[name] && stats[name].games) || 0)).join("|");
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
          const pins = calloutPins(map);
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
        for (const row of mapRows()) {
          const name = mapName(row.name);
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
          if (!prevMap && liveMap && names.includes(liveMap)) mapSel.value = liveMap;
          if (!prevAgent && liveAgent && agents.includes(liveAgent)) agentSel.value = liveAgent;
          lineupFilled = sig;
        }
        open.onclick = (event) => {
          event.preventDefault();
          const map = mapSel.value || "";
          const agent = agentSel.value || "";
          localStorage.setItem("valvet-lineup-map", map);
          localStorage.setItem("valvet-lineup-agent", agent);
          const query = [];
          if (map) query.push("map=" + encodeURIComponent(map));
          if (agent) query.push("agent=" + encodeURIComponent(agent));
          const target = "https://lineupsvalorant.com/" + (query.length ? "?" + query.join("&") : "");
          fetch("/api/open?url=" + encodeURIComponent(target)).then((res) => {
            if (note) note.textContent = res.ok ? "Opened lineupsvalorant.com for " + (agent || "all agents") + " on " + (map || "all maps") + "." : "Couldn't open the browser.";
          }).catch(() => { if (note) note.textContent = "Couldn't open the browser."; });
        };
      }

      function heatSpots(match, mode) {
        if (mode !== "kills") return match.deaths || [];
        const you = ((match.players || []).find((player) => player.you) || {}).name || "";
        if (!you) return match.kills || [];
        const landed = (match.edges || []).filter((edge) => edge && (!you || edge.killer === you) && (Number(edge.vx) || Number(edge.vy))).map((edge) => ({ x: edge.vx, y: edge.vy, round: edge.round }));
        if (landed.length) return landed;
        return match.kills || [];
      }
      async function paintDeaths() {
        const root = document.getElementById("deaths");
        if (!root) return;
        const mode = localStorage.getItem("valvet-heat") === "kills" ? "kills" : "deaths";
        const groups = {};
        for (const match of history || []) {
          const spots = heatSpots(match, mode);
          const name = mapName(match.map);
          if (!spots.length || !name) continue;
          groups[name] = (groups[name] || []).concat(spots);
        }
        const names = Object.keys(groups);
        const sig = mode + "|" + names.map((name) => name + ":" + groups[name].length).join("|");
        if (root.dataset.sig === sig && root.querySelector(".map-stage, .empty, .heat-switch")) return;
        root.dataset.sig = sig;
        root.className = "";
        root.replaceChildren();
        const bar = el("div", "heat-switch");
        for (const [id, label] of [["deaths", "Deaths"], ["kills", "Kills"]]) {
          const button = el("button", "tiny" + (mode === id ? " solid" : ""), label);
          button.type = "button";
          button.onclick = () => {
            localStorage.setItem("valvet-heat", id);
            root.dataset.sig = "";
            paintDeaths();
          };
          bar.append(button);
        }
        root.append(bar);
        if (!names.length) {
          root.append(el("div", "empty", mode === "kills" ? "Kill spots show up after the next games Valvet reads." : "Death spots show up after the next games Valvet reads. Older history does not have the coordinates."));
          return;
        }
        const book = await mapBook();
        if (tab !== "deaths" || root.dataset.sig !== sig) return;
        const search = mapSearchRow("Search spots by map or position, like Ascent or A Main", spotsQuery, (value) => {
          spotsQuery = value;
          filterMapCards(root, value);
        });
        root.append(search.box);
        for (const name of names) {
          const map = book[name] || {};
          const plotted = groups[name].map((spot) => plotSpot(map, spot)).filter(Boolean);
          const card = el("article", "desk-card");
          card.dataset.search = mapSearchBlob(name, map);
          card.append(el("div", "eyebrow", mode === "kills" ? "Kills" : "Deaths"));
          card.append(el("h2", null, name + " · " + plotted.length));
          card.append(el("p", "sub", mode === "kills" ? plotted.length + " kills. Gold is where they were standing. The dot is the exact spot." : plotted.length + " deaths. Red pools where you died. The dot is the exact spot."));
          if (!map.displayIcon) {
            card.append(el("p", "sub", "No minimap for " + name + "."));
          } else {
            warmMap(map.displayIcon);
            // Callout names sit under the spots at low opacity so they help
            // you read the map without hiding where the dots are.
            card.append(mapFrame(map, calloutPins(map).concat(plotted), plotted, mode));
            const save = el("button", "tiny", "Save picture");
            save.type = "button";
            save.onclick = async () => {
              if (save.dataset.busy === "1") return;
              save.dataset.busy = "1";
              save.textContent = "Saving…";
              try {
                await saveHeatPicture(map, plotted, mode, name);
                save.textContent = "Saved to Pictures";
              } catch {
                save.textContent = "Couldn't save";
              }
              setTimeout(() => { save.dataset.busy = ""; save.textContent = "Save picture"; }, 1800);
            };
            card.append(save);
            if (!plotted.length) card.append(el("p", "sub", groups[name].length + " spots saved. They sit outside this minimap, so they are not drawn on the edge."));
          }
          root.append(card);
        }
        filterMapCards(root, spotsQuery);
      }
      function playClutch(row) {
        const phase = (latestState && latestState.phase) || "";
        if (phase === "In game" || phase === "Loading lobby" || phase === "Agent select") return;
        const match = (history || []).find((item) => row && row.id && item.id === row.id) || (history || []).find((item) => (item.rounds || []).some((round) => round.vs));
        if (match) openDirector(match);
      }
      function sessionLadder() {
        if (!rrPoints || rrPoints.length < 2) return null;
        const first = rrPoints[0];
        const last = rrPoints[rrPoints.length - 1];
        const box = el("div", "ladder");
        box.append(el("div", "eyebrow", "This act"));
        box.append(el("b", null, (first.rank || "Rank") + "  →  " + (last.rank || "Rank")));
        const track = el("div", "ladder-track");
        const marker = document.createElement("i");
        const start = (Number(first.tier) || 0) * 100 + (Number(first.rr) || 0);
        const end = (Number(last.tier) || 0) * 100 + (Number(last.rr) || 0);
        const span = Math.max(40, Math.abs(end - start));
        marker.style.left = Math.max(6, Math.min(94, 50 + ((end - start) / span) * 40)) + "%";
        track.append(marker);
        box.append(track);
        const delta = end - start;
        box.append(el("div", "sub", (delta >= 0 ? "+" : "") + delta + " RR across " + rrPoints.length + " games"));
        return box;
      }
      const clutchRoundJobs = new Map();
      // Older saved games keep their round details in parked round packs;
      // /api/replay hands them back once so the clutch list can read them.
      function loadClutchRounds() {
        const jobs = [];
        for (const match of (history || []).slice(0, 20)) {
          if (!match || !match.id || (match.rounds || []).length || clutchRoundJobs.has(match.id)) continue;
          const job = (async () => {
            try {
              const data = await (await fetch("/api/replay?id=" + encodeURIComponent(match.id), { cache: "no-store" })).json();
              if (data && data.ok && (data.rounds || []).length) match.rounds = data.rounds;
            } catch (error) {}
          })();
          clutchRoundJobs.set(match.id, job);
          jobs.push(job);
        }
        return jobs;
      }
      function paintClutches() {
        const root = document.getElementById("clutches");
        if (!root) return;
        const jobs = loadClutchRounds();
        if (jobs.length) {
          Promise.all(jobs).then(() => {
            root.dataset.sig = "";
            if (tab === "clutches") paintClutches();
          });
        }
        const rows = clutchRows();
        const clutchSig = clutchPick + "|" + (clutchMore ? "1" : "0") + "|" + rows.map((row) => [row.map, row.n, row.fail ? 1 : 0, row.vs, row.agent].join(":")).join("|");
        if (root.dataset.sig === clutchSig && (root.querySelector(".clutch-row") || root.querySelector(".empty"))) return;
        root.dataset.sig = clutchSig;
        root.className = "";
        root.replaceChildren();
        if (!rows.length) {
          root.append(el("div", "empty", "1vX rounds show up after the next games. Valvet marks a clutch when you were the last one alive."));
          return;
        }
        const held = rows.filter((row) => !row.fail).length;
        const rate = rows.length ? Math.round((held / rows.length) * 100) : 0;
        const board = el("div", "clutch-board");
        const rateCard = el("div", "clutch-rate");
        rateCard.append(el("b", null, rate + "%"));
        rateCard.append(el("span", null, held + " held · " + (rows.length - held) + " died"));
        const split = el("div", "clutch-split");
        for (let n = 1; n <= 3; n++) {
          const group = rows.filter((row) => Number(row.vs) === n);
          const wins = group.filter((row) => !row.fail).length;
          const pct = group.length ? Math.round((wins / group.length) * 100) : 0;
          const card = el("button", "clutch-pick" + (clutchPick === n ? " on" : ""));
          card.type = "button";
          card.append(el("div", "lab", "1v" + n));
          card.append(el("b", null, group.length ? pct + "%" : "—"));
          card.append(el("em", null, group.length ? wins + " held · " + (group.length - wins) + " died" : "none"));
          const meter = el("div", "clutch-meter");
          const fill = document.createElement("span");
          fill.style.width = (group.length ? pct : 0) + "%";
          meter.append(fill);
          card.append(meter);
          card.onclick = () => {
            clutchPick = clutchPick === n ? 0 : n;
            root.dataset.sig = "";
            paintClutches();
          };
          split.append(card);
        }
        board.append(rateCard, split);
        const playAll = el("button", "tiny solid", "Play clutches");
        playAll.type = "button";
        playAll.onclick = () => playClutch(rows[0]);
        board.append(playAll);
        root.append(board);
        const list = el("div", "clutch-list");
        const picked = clutchPick ? rows.filter((row) => Number(row.vs) === clutchPick) : rows;
        const shown = clutchMore ? picked : picked.slice(0, 8);
        shown.forEach((row) => {
          const card = el("article", "clutch-row " + (row.fail ? "died" : "held"));
          card.append(el("div", "vs", "1v" + row.vs));
          const mid = el("div");
          mid.append(el("b", null, [row.map || "Map", row.agent, "Round " + row.n].filter(Boolean).join(" · ")));
          const when = row.when ? fmtDateTime(new Date(row.when)) : "";
          mid.append(el("div", "sub", [row.side, row.how, row.mode, row.score, when].filter(Boolean).join(" · ")));
          card.append(mid, el("div", "end", row.fail ? "Died" : "Held"));
          card.onclick = () => playClutch(row);
          list.append(card);
        });
        root.append(list);
        if (picked.length > 8) {
          root.append(viewMore(clutchMore, picked.length - 8, () => {
            clutchMore = !clutchMore;
            root.dataset.sig = "";
            paintClutches();
          }));
        }
      }
      function paintQueues() {
        const root = document.getElementById("queues");
        if (!root) return;
        let rows = duoRows();
        const duoSig = rows.map((row) => [row.name, row.tag, row.games, row.wins, row.minutes].join(":")).join("|");
        if (root.dataset.sig === duoSig && (root.querySelector(".duo-card") || root.querySelector(".empty"))) return;
        root.dataset.sig = duoSig;
        root.className = "";
        root.replaceChildren();
        if (!rows.length) {
          root.append(el("div", "empty", "No Riot friends in the saved games yet."));
          return;
        }
        const extras = typeof studioDuoExtras === "function" ? studioDuoExtras() : new Map();
        const most = rows.filter((row) => (row.games || 0) >= 1).slice().sort((a, b) => (b.games || 0) - (a.games || 0) || (b.wins || 0) - (a.wins || 0))[0];
        if (most) {
          const line = el("p", "sub duo-lead");
          line.dataset.kind = "most-games";
          line.textContent = "Most games together: " + (most.name || "Player") + (most.tag ? " #" + most.tag : "") + " · " + most.games + (most.games === 1 ? " game" : " games") + " · " + Math.round((most.wins / most.games) * 100) + "% wins.";
          root.append(line);
        }
        const strip = el("div", "duo-list-modern");
        rows.forEach((row, index) => {
          const games = row.games || 0;
          const pct = games ? Math.round((row.wins / games) * 100) : 0;
          const card = el("article", "duo-card");
          card.style.animationDelay = Math.min(index, 14) * 40 + "ms";
          card.append(el("div", "duo-mark", (row.name || "?").slice(0, 1).toUpperCase()));
          const body = el("div");
          body.append(el("b", null, (row.name || "Player") + (row.tag ? " #" + row.tag : "")));
          body.append(el("div", "sub", games + " games · " + clockSpan((row.minutes || 0) * 60000) + " together"));
          const extra = extras.get(String(row.puuid || "").toLowerCase());
          if (extra) {
            const maps = Object.entries(extra.maps || {}).filter(([, m]) => m.games >= 1).sort((a, b) => (b[1].wins / b[1].games) - (a[1].wins / a[1].games) || b[1].games - a[1].games);
            const bits = [];
            if (maps.length) {
              const [mapTitle, m] = maps[0];
              bits.push("Best on " + mapTitle + " · " + Math.round((m.wins / m.games) * 100) + "% (" + m.games + ")");
            }
            if (extra.last) bits.push("Last " + fmtDate(new Date(extra.last), { month: "short", day: "numeric" }));
            if (bits.length) body.append(el("div", "sub duo-extra", bits.join(" · ")));
          }
          const bar = el("div", "duo-bar");
          const fill = document.createElement("span");
          fill.style.width = pct + "%";
          bar.append(fill);
          body.append(bar);
          const stat = el("div", "duo-stat");
          stat.append(el("b", null, pct + "%"));
          stat.append(el("span", null, row.wins + "–" + row.losses));
          card.append(body, stat);
          strip.append(card);
        });
        root.append(strip);
        if (typeof gapsSquadChemistry === "function") {
          const chem = gapsTry(gapsSquadChemistry, null);
          if (chem) root.append(chem);
        }
      }
      function loadTeam() {
        const saved = readJSON("valvet-team");
        return saved && typeof saved === "object" ? { name: saved.name || "", roster: saved.roster || [] } : { name: "", roster: [] };
      }
      function saveTeam(team) {
        writeJSON("valvet-team", team);
      }
      function rankFor(riot) {
        const needle = String(riot || "").toLowerCase();
        const lists = [...((latestState && latestState.friends) || []), ...((latestState && latestState.party) || [])];
        for (const person of lists) {
          const id = (person.name || "") + "#" + (person.tag || "");
          if (id.toLowerCase() === needle && person.rank) return person.rank;
        }
        for (const match of history || []) {
          for (const player of match.players || []) {
            const id = (player.name || "") + "#" + (player.tag || "");
            if (id.toLowerCase() === needle && player.rank) return player.rank;
          }
        }
        return "";
      }
      function paintTeamList() {
        const list = document.getElementById("team-list");
        if (!list) return;
        const team = loadTeam();
        list.replaceChildren();
        if (!team.roster.length) list.append(el("div", "empty", "Nobody on the roster yet."));
        for (const riot of team.roster) {
          const row = el("div", "alert-row");
          const rank = rankFor(riot);
          row.append(el("b", null, riot + (rank ? " · " + rank : "")));
          const remove = el("button", "tiny", "Remove");
          remove.type = "button";
          remove.onclick = () => {
            const next = loadTeam();
            next.roster = next.roster.filter((name) => name !== riot);
            saveTeam(next);
            paintTeamList();
          };
          row.append(remove);
          list.append(row);
        }
      }
      function paintTeam() {
        const root = document.getElementById("team");
        if (!root) return;
        if (root.dataset.ready === "1") { paintTeamList(); return; }
        root.dataset.ready = "1";
        root.className = "";
        root.replaceChildren();
        const card = el("section", "set-card");
        card.append(el("div", "eyebrow", "Custom"));
        card.append(el("h2", null, "Roster"));
        const grid = el("div", "field-grid");
        const name = el("label", "field wide");
        name.append(el("span", null, "Team name"));
        const nameInput = document.createElement("input");
        nameInput.id = "team-name";
        nameInput.maxLength = 32;
        nameInput.value = loadTeam().name;
        nameInput.placeholder = "Premier or a stack";
        name.append(nameInput);
        const add = el("label", "field wide");
        add.append(el("span", null, "Add Name#Tag"));
        const addInput = document.createElement("input");
        addInput.id = "team-add";
        addInput.placeholder = "Name#Tag";
        addInput.maxLength = 32;
        add.append(addInput);
        grid.append(name, add);
        const go = el("button", "look-go", "Add to the roster");
        go.type = "button";
        go.onclick = () => {
          const team = loadTeam();
          team.name = nameInput.value.trim();
          const riot = addInput.value.trim();
          if (riot.includes("#") && !team.roster.some((item) => item.toLowerCase() === riot.toLowerCase())) team.roster.push(riot);
          saveTeam(team);
          addInput.value = "";
          paintTeamList();
        };
        nameInput.onchange = () => {
          const team = loadTeam();
          team.name = nameInput.value.trim();
          saveTeam(team);
        };
        card.append(grid, go);
        root.append(card);
        const list = el("div");
        list.id = "team-list";
        root.append(list);
        paintTeamList();
      }
      async function loadPremier() {
        const root = document.getElementById("team");
        if (!root) return;
        paintTeam();
        let data = {};
        try { data = await (await fetch("/api/premier", { cache: "no-store" })).json(); }
        catch { data = { error: "No Premier team on this client" }; }
        let card = document.getElementById("premier-card");
        if (!card) {
          card = el("section", "set-card");
          card.id = "premier-card";
          root.prepend(card);
        }
        card.replaceChildren();
        card.append(el("div", "eyebrow", "Premier"));
        const roster = (data && data.roster) || [];
        if (!data || (!data.name && !roster.length)) {
          card.append(el("h2", null, "Not in a Premier team"));
          card.append(el("p", "sub", (data && data.error) || "The roster below is only for when this client has no Premier team."));
          return;
        }
        const typed = root.querySelector(".set-card:not(#premier-card)");
        if (typed) typed.hidden = true;
        const list = document.getElementById("team-list");
        if (list) list.hidden = true;
        card.append(el("h2", null, [data.name || "Premier", data.tag ? "#" + data.tag : ""].filter(Boolean).join(" ")));
        const bits = [data.division, data.points ? data.points + " pts" : "", data.when ? "When " + data.when : ""].filter(Boolean).join(" · ");
        if (bits) card.append(el("p", "sub", bits));
        if (data.maps) card.append(el("p", "sub", "Maps " + data.maps));
        if (!roster.length) card.append(el("p", "sub", "The client named the team and did not send the roster."));
        for (const mate of roster) card.append(el("div", "sub", [mate.name || "Player", mate.tag ? "#" + mate.tag : "", mate.role].filter(Boolean).join(" ")));
      }
      function guessMatchLength(match) {
        const mode = String((match && match.mode) || "").toLowerCase();
        if (/deathmatch|escalation|replication/.test(mode)) return 10 * 60000;
        if (/spike|swift|snowball|hurm/.test(mode)) return 14 * 60000;
        const rounds = ((match && match.rounds) || []).length;
        if (rounds) return rounds * 100000;
        return 35 * 60000;
      }
      function matchMs(match) {
        const n = Number(match && match.length) || 0;
        if (n >= 100000) return n;
        if (n > 0) return n * 1000;
        return guessMatchLength(match);
      }
      const sessionLogic = globalThis.valvetSessionLogic;
      const maxOpenSessionGapMs = 5 * 60 * 1000;
      const legacyOpenSessionCapMs = 3 * 60 * 60 * 1000;
      let sessionReadToken = "";
      let seenObservationToken = "";
      let seenFeedObservation = { status: "unknown", at: 0, token: "" };
      function pollingMode() {
        const mode = localStorage.getItem("valvet-polling") || "recommended";
        return mode === "responsive" || mode === "low-impact" || mode === "balanced" ? mode : "recommended";
      }
      function seenFreshnessMs() {
        return pollingMode() === "responsive" ? 20000 : pollingMode() === "low-impact" ? 75000 : 45000;
      }
      function savedSessions() {
        return (readJSON("valvet-sessions") || []).filter((row) => row && Number(row.start) > 0 && Number(row.end) > Number(row.start));
      }
      function sessionDaySlices(key, now) {
        const rows = savedSessions();
        const recovered = sessionLogic.recoverOpenSession(readJSON("valvet-session-open"), now, maxOpenSessionGapMs, legacyOpenSessionCapMs);
        if (recovered.closed) rows.push(recovered.closed);
        const slices = [];
        const add = (row, end, live) => {
          for (const part of sessionLogic.splitInterval(Number(row.start), Number(end))) {
            if (part.key === key) slices.push({ ...part, queue: row.queue || "Game", map: row.map || "", live: !!live });
          }
        };
        for (const row of rows) add(row, row.end, false);
        if (recovered.active) add(recovered.active, now, true);
        return slices;
      }
      function matchStart(match) {
        const start = Number(match && match.started) || Date.parse((match && match.when) || "");
        return Number.isFinite(start) ? start : 0;
      }
      function matchDaySlices(key) {
        const slices = [];
        for (const match of history || []) {
          const start = matchStart(match);
          if (!start) continue;
          for (const part of sessionLogic.splitInterval(start, start + matchMs(match))) {
            if (part.key === key) slices.push({ ...part, match });
          }
        }
        return slices;
      }
      function monthBars(offset) {
        const now = Date.now();
        const cursor = new Date(now);
        const first = new Date(cursor.getFullYear(), cursor.getMonth() + (Number(offset) || 0), 1);
        const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
        const keys = [];
        // Noon keeps each day in its own Valvet day (days start at local midnight).
        for (let day = 1; day <= count; day++) keys.push(sessionLogic.dayStart(new Date(first.getFullYear(), first.getMonth(), day, 12).getTime()));
        const grouped = new Map(keys.map((key) => [key, []]));
        const add = (start, end) => {
          for (const part of sessionLogic.splitInterval(start, end)) {
            if (grouped.has(part.key)) grouped.get(part.key).push(part);
          }
        };
        for (const row of savedSessions()) add(Number(row.start), Number(row.end));
        const recovered = sessionLogic.recoverOpenSession(readJSON("valvet-session-open"), now, maxOpenSessionGapMs, legacyOpenSessionCapMs);
        if (recovered.closed) add(Number(recovered.closed.start), Number(recovered.closed.end));
        if (recovered.active) add(Number(recovered.active.start), now);
        for (const match of history || []) {
          const start = matchStart(match);
          if (start) add(start, start + matchMs(match));
        }
        const today = sessionLogic.dayStart(now);
        return keys.map((key) => ({
          key,
          ms: sessionLogic.intervalDuration(grouped.get(key)),
          now: key === today,
        }));
      }
      let sessionDay = 0;
      let sessionMonth = 0;
      function repaintSession() {
        const root = document.getElementById("session");
        if (root) root.dataset.sig = "";
        paintSession();
      }
      function dayMatches(key) {
        return (history || []).filter((match) => {
          const start = matchStart(match);
          return start && dayStart(start) === key;
        }).sort((a, b) => matchStart(b) - matchStart(a));
      }
      function sessionDayView(key, now) {
        const sessions = sessionDaySlices(key, now);
        const matches = matchDaySlices(key);
        const intervals = sessions.concat(matches);
        const uncovered = sessionLogic.subtractIntervals(sessions, matches);
        const items = matches.map(({ match, start, end }) => ({ kind: "match", match, start, end }));
        for (const interval of uncovered) {
          const source = sessions.find((row) => row.start <= interval.start && row.end >= interval.end) || {};
          items.push({ ...interval, kind: "session", queue: source.queue || "Session", map: source.map || "", live: !!source.live });
        }
        items.sort((a, b) => b.start - a.start);
        return { total: sessionLogic.intervalDuration(intervals), items };
      }
      function paintMonth(bars, offset) {
        const card = el("section", "month");
        const total = bars.reduce((sum, bar) => sum + bar.ms, 0);
        const view = Number(offset) || 0;
        const top = el("div", "month-top");
        const nav = el("div", "month-nav");
        const prev = el("button", "month-step", "‹");
        prev.type = "button";
        prev.title = "Previous month";
        prev.setAttribute("aria-label", "Previous month");
        prev.onclick = () => { sessionMonth -= 1; sessionDay = 0; repaintSession(); };
        const nowDate = new Date();
        const shownMonth = new Date(nowDate.getFullYear(), nowDate.getMonth() + view, 1);
        const title = el("b", null, fmtDate(shownMonth, { month: "long", year: "numeric", day: undefined }));
        const next = el("button", "month-step", "›");
        next.type = "button";
        next.title = "Next month";
        next.setAttribute("aria-label", "Next month");
        next.disabled = view >= 0;
        next.onclick = () => { if (sessionMonth >= 0) return; sessionMonth += 1; sessionDay = 0; repaintSession(); };
        nav.append(prev, title, next);
        if (view !== 0) {
          const here = el("button", "tiny month-this", "This month");
          here.type = "button";
          here.onclick = () => { sessionMonth = 0; sessionDay = 0; repaintSession(); };
          nav.append(here);
        }
        top.append(nav);
        top.append(el("span", null, clockSpan(total) + " played · select a day"));
        const calendar = el("div", "month-calendar");
        for (const day of ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]) calendar.append(el("span", "month-weekday", day));
        const first = new Date(bars[0].key);
        for (let i = 0; i < first.getDay(); i++) calendar.append(el("span", "month-weekday blank", ""));
        const max = Math.max(1, ...bars.map((bar) => bar.ms));
        for (const bar of bars) {
          const date = new Date(bar.key);
          const button = el("button", "month-day" + (bar.now ? " now" : "") + (sessionDay === bar.key ? " on" : "") + (bar.ms ? " played" : ""));
          button.type = "button";
          button.style.setProperty("--play", Math.max(8, Math.round((bar.ms / max) * 55)) + "%");
          button.title = fmtDate(date, { weekday: "long", month: "long", day: "numeric" }) + " · " + clockSpan(bar.ms);
          button.append(el("b", null, String(date.getDate())));
          if (bar.ms) button.append(el("span", null, clockSpan(bar.ms)));
          button.onclick = () => {
            sessionDay = sessionDay === bar.key ? 0 : bar.key;
            repaintSession();
          };
          calendar.append(button);
        }
        card.append(top, calendar);
        return card;
      }
      function paintDayMatches(key, now, view) {
        const wrap = el("div", "day-matches");
        const label = fmtDate(new Date(key), { weekday: "long", month: "short", day: "numeric" });
        wrap.append(el("h2", null, (sessionDay ? "Selected day · " : "Today · ") + label));
        wrap.append(el("p", "sub", "Saved live sessions and match history are combined; overlapping time counts once."));
        if (!view.items.length) {
          wrap.append(el("div", "empty", "No saved matches or tracked playtime for this day."));
          return wrap;
        }
        for (const item of view.items) {
          const match = item.match;
          const row = el(match ? "button" : "article", "session-row" + (item.live ? " live" : ""));
          if (match) {
            row.type = "button";
            row.onclick = () => openMatchSheet(match);
          }
          const start = item.start;
          const matchContinued = match && start > matchStart(match);
          row.append(el("div", "when", item.live && item.end >= now - 1000 ? "Now" : matchContinued ? "Continued" : fmtTime(new Date(start), { hour: "2-digit", minute: "2-digit" })));
          const mid = el("div");
          if (match) {
            mid.append(el("b", null, match.map || "Match"));
            const bits = [match.mode, match.won === true ? "Win" : match.won === false ? "Loss" : "", match.score1 != null && match.score2 != null ? match.score1 + "–" + match.score2 : ""].filter(Boolean);
            mid.append(el("div", "sub", bits.join(" · ") || "Saved match · click for details"));
            row.append(mid, el("div", null, clockSpan(item.end - item.start)));
          } else {
            mid.append(el("b", null, item.map || (item.live ? "Current session" : "Tracked playtime")));
            mid.append(el("div", "sub", item.queue + (item.map ? "" : " · time not covered by saved match details")));
            row.append(mid, el("div", null, clockSpan(item.end - item.start)));
          }
          wrap.append(row);
        }
        return wrap;
      }
      function paintSessionInsights() {
        const matches = (history || []).filter((match) => matchStart(match)).sort((a, b) => matchStart(b) - matchStart(a));
        if (matches.length < 2) return null;
        const recent = matches.slice(0, 5);
        const previous = matches.slice(5, 10);
        const card = el("section", "session-insights");
        card.append(el("div", "eyebrow", "Saved match insights"));
        card.append(el("h2", null, "Your recent trend"));
        const stats = el("div", "session-insight-grid");
        const add = (label, current, previousValue, suffix, format) => {
          if (!current.length) return;
          const value = current.reduce((sum, item) => sum + item.value, 0) / current.length;
          const compare = previousValue.length ? previousValue.reduce((sum, item) => sum + item.value, 0) / previousValue.length : null;
          const display = format(value);
          const difference = label.indexOf("Win rate") === 0 ? String(Math.round((value - compare) * 100)) : format(value - compare);
          const change = compare == null ? "Previous 5: not enough saved data" : (value > compare ? "+" : "") + difference + suffix + " vs previous 5";
          const cell = el("div", "session-insight");
          cell.append(el("span", null, label), el("b", null, display), el("small", null, change));
          stats.append(cell);
        };
        add("Win rate · last 5", recent.map((match) => resultOf(match)).filter((won) => won === true || won === false).map((won) => ({ value: won ? 1 : 0 })),
          previous.map((match) => resultOf(match)).filter((won) => won === true || won === false).map((won) => ({ value: won ? 1 : 0 })),
          " pts", (value) => Math.round(value * 100) + "%");
        const avg = (rows, selector) => rows.map((match) => {
          const you = (match.players || []).find((player) => player.you);
          const value = Number(selector(match, you));
          return Number.isFinite(value) && value > 0 ? { value } : null;
        }).filter(Boolean);
        add("Average ACS · last 5", avg(recent, (match, you) => (you && you.acs) || match.acs),
          avg(previous, (match, you) => (you && you.acs) || match.acs), "", (value) => String(Math.round(value)));
        const kd = (rows) => {
          const kills = rows.reduce((sum, match) => {
            const you = (match.players || []).find((player) => player.you);
            return sum + (Number((you && you.kills) || match.kills) || 0);
          }, 0);
          const deaths = rows.reduce((sum, match) => {
            const you = (match.players || []).find((player) => player.you);
            return sum + (Number((you && you.deaths) || match.deaths) || 0);
          }, 0);
          return deaths ? [{ value: kills / deaths }] : [];
        };
        add("K/D · last 5", kd(recent), kd(previous), "", (value) => value.toFixed(2));
        if (!stats.childElementCount) return null;
        card.append(stats, el("p", "sub", "Based only on saved match results and player stats. Recent five compared with the five before them."));
        return card;
      }
      function weekStartMs(now) {
        const date = new Date(Number(now));
        date.setHours(0, 0, 0, 0);
        const offset = (date.getDay() + 6) % 7;
        date.setDate(date.getDate() - offset);
        return date.getTime();
      }
      function weekBucket(matches) {
        let wins = 0;
        let losses = 0;
        let kills = 0;
        let deaths = 0;
        const agents = new Map();
        const maps = new Map();
        for (const match of matches || []) {
          const won = resultOf(match);
          if (won === true) wins++;
          else if (won === false) losses++;
          const you = (match.players || []).find((player) => player.you) || {};
          kills += Number((you.kills != null ? you.kills : match.kills) || 0);
          deaths += Number((you.deaths != null ? you.deaths : match.deaths) || 0);
          const agent = you.agent && you.agent !== "Picking" ? String(you.agent) : "";
          if (agent) agents.set(agent, (agents.get(agent) || 0) + 1);
          const map = String(match.map || "");
          if (map) maps.set(map, (maps.get(map) || 0) + 1);
        }
        const top = (table) => [...table.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] || null;
        const decided = wins + losses;
        return {
          games: (matches || []).length,
          wins,
          losses,
          winRate: decided ? wins / decided : null,
          kd: deaths ? kills / deaths : null,
          topAgent: top(agents),
          topMap: top(maps),
        };
      }
      function paintWeeklyDigest() {
        const now = Date.now();
        const thisStart = weekStartMs(now);
        const nextDate = new Date(thisStart);
        nextDate.setDate(nextDate.getDate() + 7);
        const thisEnd = nextDate.getTime();
        const prevDate = new Date(thisStart);
        prevDate.setDate(prevDate.getDate() - 7);
        const prevStart = prevDate.getTime();
        const rows = (history || []).filter((match) => {
          const start = matchStart(match);
          return start && start >= prevStart && start < thisEnd;
        });
        const cur = weekBucket(rows.filter((match) => matchStart(match) >= thisStart));
        const prev = weekBucket(rows.filter((match) => matchStart(match) < thisStart));
        const card = el("section", "session-insights weekly-digest");
        card.append(el("div", "eyebrow", "Weekly digest"));
        card.append(el("h2", null, "This week vs last week"));
        if (!cur.games && !prev.games) {
          card.append(el("p", "sub", "No saved matches this week or last week yet."));
          return card;
        }
        const grid = el("div", "session-insight-grid");
        const cell = (label, value, note) => {
          const node = el("div", "session-insight");
          node.append(el("span", null, label), el("b", null, value), el("small", null, note));
          grid.append(node);
        };
        const pct = (value) => (value == null ? "—" : Math.round(value * 100) + "%");
        const num = (value) => (value == null ? "—" : value.toFixed(2));
        cell("Games", String(cur.games), "Last week " + prev.games);
        cell("Win rate", pct(cur.winRate), "Last week " + pct(prev.winRate));
        cell("K/D", num(cur.kd), "Last week " + num(prev.kd));
        cell("Top agent", cur.topAgent ? cur.topAgent[0] : "—",
          cur.topAgent ? cur.topAgent[1] + (cur.topAgent[1] === 1 ? " game" : " games") + (prev.topAgent ? " · last week " + prev.topAgent[0] : "") : "No agent data");
        cell("Most-played map", cur.topMap ? cur.topMap[0] : "—",
          cur.topMap ? cur.topMap[1] + (cur.topMap[1] === 1 ? " game" : " games") + (prev.topMap ? " · last week " + prev.topMap[0] : "") : "No map data");
        card.append(grid, el("p", "sub", "Uses saved match history on this PC. Weeks start on Monday."));
        return card;
      }
      function csvCell(value) {
        const text = value == null ? "" : String(value);
        return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
      }
      function sessionRecap(key, now, view) {
        const matches = (view.items || []).filter((item) => item.match).map((item) => item.match)
          .sort((a, b) => matchStart(a) - matchStart(b));
        const rows = matches.map((match) => {
          const you = (match.players || []).find((player) => player.you) || {};
          const won = resultOf(match);
          const start = matchStart(match);
          return {
            id: match.id || "",
            started_at: start ? new Date(start).toISOString() : "",
            map: match.map || "",
            mode: match.mode || "",
            result: won === true ? "Win" : won === false ? "Loss" : "",
            score: match.score1 != null && match.score2 != null ? match.score1 + "-" + match.score2 : "",
            agent: you.agent && you.agent !== "Picking" ? you.agent : "",
            kills: Number((you.kills != null ? you.kills : match.kills) || 0),
            deaths: Number((you.deaths != null ? you.deaths : match.deaths) || 0),
            assists: Number((you.assists != null ? you.assists : match.assists) || 0),
            acs: Number((you.acs != null ? you.acs : match.acs) || 0),
          };
        });
        const totals = rows.reduce((acc, row) => {
          acc.kills += row.kills;
          acc.deaths += row.deaths;
          acc.assists += row.assists;
          if (row.result === "Win") acc.wins += 1;
          if (row.result === "Loss") acc.losses += 1;
          return acc;
        }, { kills: 0, deaths: 0, assists: 0, wins: 0, losses: 0 });
        return {
          day: new Date(key).toISOString(),
          generated_at: new Date(now).toISOString(),
          playtime_minutes: Math.round((view.total || 0) / 60000),
          matches_played: rows.length,
          wins: totals.wins,
          losses: totals.losses,
          kills: totals.kills,
          deaths: totals.deaths,
          assists: totals.assists,
          matches: rows,
        };
      }
      function recapCsv(data) {
        const head = ["started_at", "map", "mode", "result", "score", "agent", "kills", "deaths", "assists", "acs"];
        const lines = [head.join(",")];
        for (const row of data.matches || []) {
          lines.push([row.started_at, row.map, row.mode, row.result, row.score, row.agent, row.kills, row.deaths, row.assists, row.acs].map(csvCell).join(","));
        }
        return lines.join("\r\n");
      }
      async function copyRecap(text) {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
          }
        } catch {}
        try {
          const area = document.createElement("textarea");
          area.value = text;
          area.style.position = "fixed";
          area.style.opacity = "0";
          document.body.append(area);
          area.select();
          const ok = document.execCommand("copy");
          area.remove();
          return ok;
        } catch {
          return false;
        }
      }
      function paintSessionRecap(key, now, view) {
        const data = sessionRecap(key, now, view);
        const card = el("section", "session-insights session-recap");
        card.append(el("div", "eyebrow", "Recap"));
        const head = el("div", "recap-head");
        head.append(el("h2", null, "Copy this session"));
        const actions = el("div", "set-actions");
        const jsonBtn = el("button", "tiny", "Copy JSON");
        const csvBtn = el("button", "tiny", "Copy CSV");
        jsonBtn.type = "button";
        csvBtn.type = "button";
        const status = el("p", "sub",
          "Matches: " + data.matches_played + " · Playtime: " + clockSpan(view.total || 0) +
          (data.wins + data.losses ? " · " + data.wins + "–" + data.losses : ""));
        status.setAttribute("role", "status");
        jsonBtn.onclick = async () => {
          const ok = await copyRecap(JSON.stringify(data, null, 2));
          status.textContent = ok ? "Copied JSON recap." : "Couldn't copy JSON.";
        };
        csvBtn.onclick = async () => {
          const ok = await copyRecap(recapCsv(data));
          status.textContent = ok ? "Copied CSV recap." : "Couldn't copy CSV.";
        };
        actions.append(jsonBtn, csvBtn);
        head.append(actions);
        card.append(head, status);
        return card;
      }
      function paintSession() {
        const root = document.getElementById("session");
        if (!root) return;
        const now = Date.now();
        const today = sessionLogic.dayStart(now);
        const key = sessionDay || today;
        const view = sessionDayView(key, now);
        const detailSig = view.items.map((item) => {
          const match = item.match || {};
          const you = (match.players || []).find((player) => player.you) || {};
          return [match.id, match.map, match.mode, match.won, match.score1, match.score2, you.kills, you.deaths, you.acs,
            Math.floor(item.start / 60000), Math.floor(item.end / 60000), item.kind].join(":");
        }).join("|");
        const trendSig = (history || []).slice(0, 10).map((match) => {
          const you = (match.players || []).find((player) => player.you) || {};
          return [match.id, match.won, match.kills, match.deaths, match.acs, you.kills, you.deaths, you.acs].join(":");
        }).join("|");
        const weekSig = (history || []).slice(0, 60).map((match) => {
          const you = (match.players || []).find((player) => player.you) || {};
          return [match.id, match.map, match.won, you.agent, you.kills, you.deaths].join(":");
        }).join("|");
        const sessionSig = [key, sessionMonth, Math.floor(view.total / 60000), detailSig, trendSig, weekSig].join("~");
        if (root.dataset.sig === sessionSig && root.querySelector(".session-hero, .empty")) return;
        root.dataset.sig = sessionSig;
        root.className = "";
        root.replaceChildren();
        root.append(paintMonth(monthBars(sessionMonth), sessionMonth));
        const ladder = sessionLadder();
        if (ladder) root.append(ladder);
        root.append(deskClock(view.total, sessionDay ? "Selected day" : "Today"));
        root.append(paintSessionRecap(key, now, view));
        root.append(paintWeeklyDigest());
        const insights = paintSessionInsights();
        if (insights) root.append(insights);
        root.append(paintDayMatches(key, now, view));
      }
      function isRiotMobile(person) {
        const state = String((person && person.state) || "").trim().toLowerCase();
        const mode = String((person && person.mode) || "").trim().toLowerCase();
        const product = String((person && person.product) || "").trim().toLowerCase();
        return !!(person && person.mobile) || state === "mobile" || mode === "mobile" || mode === "riot mobile" || product === "bacon" || product.includes("mobile") || product.includes("bacon");
      }
      function onDesktop(person) {
        if (!person || isRiotMobile(person)) return false;
        const state = String(person.state || "").trim().toLowerCase();
        if (!state || state === "offline") return false;
        return true;
      }
      function isAway(person) {
        const state = String((person && person.state) || "").trim().toLowerCase();
        return state === "afk" || state === "away" || state === "idle";
      }
      function friendNotes() {
        const book = readJSON("valvet-friend-notes");
        return book && typeof book === "object" ? book : {};
      }
      function friendNote(id) {
        const key = String(id || "").toLowerCase();
        if (!key) return "";
        return String(friendNotes()[key] || "");
      }
      function saveFriendNote(id, text) {
        const key = String(id || "").toLowerCase();
        if (!key) return;
        const book = friendNotes();
        if (text) book[key] = text;
        else delete book[key];
        writeJSON("valvet-friend-notes", book);
      }
      const queueWas = new Map();
      function pingCareQueue(people) {
        const notes = friendNotes();
        for (const person of people || []) {
          const id = String(person.puuid || "").toLowerCase();
          if (!id) continue;
          const state = String(person.state || "");
          const prev = queueWas.get(id) || "";
          queueWas.set(id, state);
          if (!notes[id] || !prev || prev === "In queue" || state !== "In queue") continue;
          const name = person.name || "A friend";
          fetch("/api/notify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "Valvet", text: name + " queued" + (notes[id] ? " · " + notes[id] : "") }) }).catch(() => {});
          if (typeof playQueue === "function") playQueue();
        }
      }
      const seenTouch = new Map();
      function stampSeen(people, observation) {
        if (!observation || observation.status !== "fresh" || !observation.at) return;
        const book = readJSON("valvet-last-seen") || {};
        const now = observation.at;
        const here = new Set();
        let dirty = false;
        const put = (id, next) => {
          const prev = book[id];
          book[id] = next;
          if (!prev || prev.at !== next.at || prev.since !== next.since || prev.live !== next.live || prev.state !== next.state || prev.map !== next.map || prev.mode !== next.mode || prev.product !== next.product || prev.playSince !== next.playSince || prev.name !== next.name || prev.observedAt !== next.observedAt) dirty = true;
        };
        for (const person of people || []) {
          if (!person) continue;
          const id = String(person.puuid || "").toLowerCase();
          if (!id) continue;
          here.add(id);
          const prev = book[id] || {};
          if (isRiotMobile(person)) {
            const fake = !prev.real && prev.at && now - prev.at < 45 * 60000;
            if (!prev.real && !(prev.at > 0) && !fake) {
              if (book[id]) { delete book[id]; dirty = true; }
              continue;
            }
            put(id, {
              ...prev,
              name: person.name || prev.name || "Player",
              tag: person.tag || prev.tag || "",
              at: fake ? 0 : (prev.at || 0),
              observedAt: observation.token,
              live: false,
              since: 0,
              playSince: 0,
              mobileNow: true,
            });
            continue;
          }
          const online = onDesktop(person);
          const prevObserved = Date.parse(prev.observedAt || "");
          const arrived = online && (!prev.live || !Number.isFinite(prevObserved) || now - prevObserved > seenFreshnessMs());
          const state = online ? (person.state || "Online") : (prev.state || "Offline");
          const playing = /in game|agent select|loading/i.test(state);
          const wasPlaying = /in game|agent select|loading/i.test(String(prev.state || ""));
          if (online) seenTouch.set(id, now);
          let at = prev.at || 0;
          if (online) at = now;
          else if (prev.live && seenTouch.has(id)) at = seenTouch.get(id);
          put(id, {
            name: person.name || prev.name || "Player",
            tag: person.tag || prev.tag || "",
            at,
            observedAt: observation.token,
            since: online ? (arrived || !prev.since ? now : prev.since) : 0,
            playSince: playing ? (wasPlaying && prev.playSince ? prev.playSince : now) : 0,
            live: online,
            desk: online ? true : !!prev.desk,
            real: online ? true : !!prev.real,
            mobileNow: false,
            product: online ? (person.product || prev.product || "") : (prev.product || ""),
            state,
            mode: online ? (person.mode || "") : (prev.mode || ""),
            map: online ? (person.map || "") : (prev.map || ""),
          });
        }
        if (observation.status === "fresh") {
          for (const id of Object.keys(book)) {
            if (here.has(id) || !book[id] || !book[id].live) continue;
            const at = seenTouch.has(id) ? seenTouch.get(id) : book[id].at;
            put(id, { ...book[id], live: false, at, observedAt: observation.token, since: 0, playSince: 0 });
          }
        }
        if (dirty) writeJSON("valvet-last-seen", book);
      }
      function paintSeen() {
        const root = document.getElementById("seen");
        if (!root) return;
        const feed = seenFeedObservation || { status: "unknown", at: 0, token: "" };
        const feedNote = document.getElementById("seen-feed-state");
        if (feedNote) {
          const time = feed.at ? fmtTime(new Date(feed.at)) : "";
          const notes = {
            fresh: "Client presence updated " + time + ".",
            cached: "Showing cached client presence from " + time + "; last-seen timestamps are unchanged.",
            stale: "Client presence is stale; saved last-seen timestamps are preserved.",
            error: "Could not refresh client presence; saved last-seen timestamps are preserved.",
            unknown: "Waiting for a fresh client presence response.",
          };
          feedNote.textContent = notes[feed.status] || notes.unknown;
          feedNote.hidden = false;
        }
        const book = readJSON("valvet-last-seen") || {};
        const rows = Object.entries(book).map(([id, row]) => {
          const current = !!(row && row.live && feed.status === "fresh" && row.observedAt === feed.token);
          return { ...row, id, live: current, stale: !!(row && row.live && !current) };
        }).filter((row) => row && row.at && String(row.state || "").toLowerCase() !== "mobile" && String(row.product || "") !== "bacon").sort((a, b) => Number(!!b.live) - Number(!!a.live) || (b.at || 0) - (a.at || 0));
        const sig = feed.status + ":" + feed.token + "|" + rows.map((row) => [row.name, row.live ? 1 : 0, row.stale ? 1 : 0, row.state, row.map, row.mode, row.product, row.at, row.playSince || 0].join(":")).join("|");
        if (root.dataset.sig === sig) return;
        root.dataset.sig = sig;
        const oldTip = document.getElementById("seen-tip");
        if (oldTip) oldTip.hidden = true;
        root.className = "";
        root.replaceChildren();
        if (!rows.length) {
          root.append(el("div", "empty", "Shows when a friend is online or AFK in the Riot Client or League. Riot Mobile is ignored."));
          return;
        }
        const place = (row) => {
          const state = String(row.state || "");
          const away = /afk|away|idle/i.test(state);
          const product = row.product || "";
          if (product === "league") {
            if (away) return "League · AFK";
            if (state && state !== "Online" && state !== "Offline") return "League · " + state;
            return "League";
          }
          if (product === "riot") return away ? "Riot Client · AFK" : "Riot Client";
          const map = row.map || "";
          if (map && product === "valorant") return map;
          if (product === "valorant") return away ? "Valorant · AFK" : (state && state !== "Online" && state !== "Offline" && state !== "In game" ? state : "Valorant");
          return away ? "AFK" : (state || "Riot Client");
        };
        const clockLabel = (at) => {
          const clock = new Date(at);
          const time = fmtTime(clock);
          const today = new Date();
          const yest = new Date(today);
          yest.setDate(today.getDate() - 1);
          if (clock.toDateString() === today.toDateString()) return time;
          if (clock.toDateString() === yest.toDateString()) return "Yesterday " + time;
          return fmtDate(clock, { month: "short", day: "numeric" }) + " " + time;
        };
        const orbFor = (row) => {
          const age = row.at ? (Date.now() - row.at) / 3600000 : 48;
          const away = isAway(row);
          const tone = row.live && away ? "afk" : row.live ? "live" : age < 6 ? "recent" : "old";
          const playing = row.live && !away && /in game|agent select|loading/i.test(String(row.state || ""));
          const spent = playing && row.playSince ? Date.now() - row.playSince : 0;
          const clock = spent >= 60000 ? Math.floor(spent / 60000) + "m" : spent > 0 ? "<1m" : "";
          const orb = el("article", "seen-orb " + tone + (playing ? " ingame" : "") + (row.stale ? " stale" : ""));
          const where = place(row);
          const halo = el("div", "halo");
          halo.append(el("div", "face", (row.name || "?").slice(0, 1).toUpperCase()));
          orb.append(halo);
          orb.append(el("b", null, row.name || "Friend"));
          if (row.live) {
            orb.append(el("span", "live-tag", away ? "AFK" : "Now"));
            orb.append(el("span", "where", where));
          } else {
            orb.append(el("time", null, clockLabel(row.at)));
            orb.append(el("span", "where", "Was " + where + (row.stale ? " · status not current" : "")));
          }
          const show = () => showSeenTip(orb, row, where, clock, clockLabel(row.live ? (row.since || row.at) : row.at));
          orb.addEventListener("mouseenter", show);
          orb.addEventListener("mouseleave", hideSeenTip);
          return orb;
        };
        const split = el("div", "seen-split");
        const live = rows.filter((row) => row.live && !isAway(row));
        const away = rows.filter((row) => row.live && isAway(row));
        const past = rows.filter((row) => !row.live);
        if (live.length) {
          const block = el("section", "now");
          block.append(el("h2", null, "Right now"));
          const grid = el("div", "seen-orbs");
          live.forEach((row) => grid.append(orbFor(row)));
          block.append(grid);
          split.append(block);
        }
        if (away.length) {
          const block = el("section", "away");
          block.append(el("h2", null, "AFK"));
          const grid = el("div", "seen-orbs");
          away.forEach((row) => grid.append(orbFor(row)));
          block.append(grid);
          split.append(block);
        }
        if (past.length) {
          const block = el("section");
          block.append(el("h2", null, "Last seen"));
          const grid = el("div", "seen-orbs");
          past.forEach((row) => grid.append(orbFor(row)));
          block.append(grid);
          split.append(block);
        }
        root.append(split);
      }
      function seenTipEl() {
        let tip = document.getElementById("seen-tip");
        if (tip) return tip;
        tip = el("div", "seen-tip");
        tip.id = "seen-tip";
        tip.hidden = true;
        document.body.append(tip);
        return tip;
      }
      function hideSeenTip() {
        const tip = document.getElementById("seen-tip");
        if (tip) tip.hidden = true;
      }
      function showSeenTip(anchor, row, where, clock, whenLabel) {
        const tip = seenTipEl();
        tip.replaceChildren();
        const away = isAway(row);
        tip.append(el("div", "tip-kicker", row.live ? (away ? "AFK" : "Online now") : "Last seen"));
        const name = el("b");
        name.append(document.createTextNode(row.name || "Friend"));
        if (row.tag) name.append(el("span", null, " #" + row.tag));
        tip.append(name);
        if (where) tip.append(el("div", "tip-line", where));
        const bits = [];
        if (row.live && clock) bits.push("In it " + clock);
        if (whenLabel) bits.push(row.live ? "Since " + whenLabel : whenLabel);
        if (bits.length) tip.append(el("div", "tip-line", bits.join(" · ")));
        const person = findSeenPerson(row.id);
        const rank = (person && person.rank) || rankFromHistory(row.id);
        const party = person && typeof company === "function" ? company(person) : "";
        if (rank) tip.append(el("div", "tip-line", rank));
        if (party) tip.append(el("div", "tip-line", "Party " + party));
        const last = lastTogether(row.id, history);
        if (last) tip.append(el("div", "tip-line", last));
        const note = friendNote(row.id);
        if (note) tip.append(el("div", "tip-note", note));
        tip.hidden = false;
        const box = anchor.getBoundingClientRect();
        const tipBox = tip.getBoundingClientRect();
        let left = box.left + (box.width - tipBox.width) / 2;
        let top = box.bottom + 10;
        if (top + tipBox.height > window.innerHeight - 8) top = box.top - tipBox.height - 10;
        left = Math.max(8, Math.min(left, window.innerWidth - tipBox.width - 8));
        if (top < 8) top = 8;
        tip.style.left = Math.round(left) + "px";
        tip.style.top = Math.round(top) + "px";
      }
      function findSeenPerson(id) {
        const key = String(id || "").toLowerCase();
        if (!key || typeof lastPeople === "undefined" || !lastPeople) return null;
        const lists = [].concat(lastPeople.party || [], lastPeople.friends || []);
        return lists.find((person) => String(person.puuid || "").toLowerCase() === key) || null;
      }
      function rankFromHistory(id) {
        const key = String(id || "").toLowerCase();
        if (!key) return "";
        for (const match of history || []) {
          const player = (match.players || []).find((row) => String(row.puuid || "").toLowerCase() === key && row.rank);
          if (player) return player.rank;
        }
        return "";
      }
      function placeSeenTip(anchor) {
        const tip = document.getElementById("seen-tip");
        if (!tip || tip.hidden || !anchor) return;
        const box = anchor.getBoundingClientRect();
        const tipBox = tip.getBoundingClientRect();
        let left = box.left + (box.width - tipBox.width) / 2;
        let top = box.bottom + 10;
        if (top + tipBox.height > window.innerHeight - 8) top = box.top - tipBox.height - 10;
        left = Math.max(8, Math.min(left, window.innerWidth - tipBox.width - 8));
        if (top < 8) top = 8;
        tip.style.left = Math.round(left) + "px";
        tip.style.top = Math.round(top) + "px";
      }
      function bindHoverTip(node, fill) {
        if (!node || node.dataset.tip === "1" || typeof fill !== "function") return;
        node.dataset.tip = "1";
        node.addEventListener("mouseenter", () => {
          const tip = seenTipEl();
          tip.replaceChildren();
          fill(tip);
          tip.hidden = false;
          placeSeenTip(node);
        });
        node.addEventListener("mouseleave", hideSeenTip);
      }
      function noteSession(data) {
        const observedAt = Date.parse((data && data.readAt) || "");
        const token = String((data && data.readAt) || "");
        if (!data || !data.ok || !Number.isFinite(observedAt) || !token || token === sessionReadToken) return;
        sessionReadToken = token;
        const phase = (data && data.phase) || "";
        const playing = phase === "In game" || phase === "Agent select" || phase === "Loading lobby";
        const open = readJSON("valvet-session-open");
        const now = observedAt;
        const rows = readJSON("valvet-sessions") || [];
        const recovered = sessionLogic.recoverOpenSession(open, now, maxOpenSessionGapMs, legacyOpenSessionCapMs);
        if (recovered.closed) rows.push(recovered.closed);
        if (playing) {
          if (!recovered.active) writeJSON("valvet-session-open", { start: now, queue: data.queue || data.mode || "Game", map: data.map || "" });
          else {
            const next = { ...recovered.active, lastObserved: now, map: data.map || open.map || "", queue: data.queue || data.mode || open.queue || "Game" };
            writeJSON("valvet-session-open", next);
          }
        } else if (recovered.active) {
          rows.push({ ...recovered.active, end: now, queue: recovered.active.queue || data.mode || "Game" });
          localStorage.removeItem("valvet-session-open");
        } else if (open && recovered.closed) {
          localStorage.removeItem("valvet-session-open");
        } else if (open && !recovered.active) {
          localStorage.removeItem("valvet-session-open");
        }
        if (recovered.closed || (!playing && open)) {
          const cut = sessionLogic.dayKeys(now, 30)[0];
          writeJSON("valvet-sessions", rows.filter((row) => row && row.end >= cut).slice(-400));
        }
        if (tab === "session") paintSession();
      }
      function paintDesk() {
        if (tab === "records") paintRecords();
        if (tab === "maps") paintMaps();
        if (tab === "lineups") paintLineups();
        if (tab === "clutches") paintClutches();
        if (tab === "queues") paintQueues();
        if (tab === "deaths") paintDeaths();
        if (tab === "session") paintSession();
        if (tab === "seen") paintSeen();
        if (tab === "team") paintTeam();
        if (tab === "coach") { paintCoach(); if (typeof gapsCoachExtras === "function") gapsCoachExtras(); }
        if (tab === "highlights" && typeof gapsPaintHighlights === "function") gapsPaintHighlights();
        if (tab === "rivals") paintRivals();
      }
      async function loadNews(live) {
        const root = document.getElementById("news");
        if (!root) return;
        const key = "valvet-cache-news2";
        const saved = readJSON(key);
        const ok = Array.isArray(saved) && saved.length;
        const sig = ok ? saved.map((note) => (note.title || "") + (note.date || "")).join("|") : "";
        if (ok && root.dataset.sig === sig && root.querySelector(".patch-card")) {
          /* already on screen */
        } else if (ok) {
          paintNews(saved);
          root.dataset.sig = sig;
        }
        const force = live === "force";
        const need = force || !ok || !cacheFresh(key, 6 * 60 * 60 * 1000);
        if (!need) return;
        if (!ok) root.replaceChildren(el("div", "empty", "Loading Valorant news…"));
        try {
          const data = await (await fetch("/api/news", { cache: "no-store" })).json();
          const notes = data.notes || [];
          if (!notes.length) {
            if (!ok) root.replaceChildren(el("div", "empty", data.error || "No announcements yet."));
            return;
          }
          writeJSON(key, notes);
          stampCache(key);
          const nextSig = notes.map((note) => (note.title || "") + (note.date || "")).join("|");
          if (force || root.dataset.sig !== nextSig) {
            paintNews(notes);
            root.dataset.sig = nextSig;
          }
        } catch {
          if (!ok) root.replaceChildren(el("div", "empty", "Couldn't load Valorant news."));
        }
      }
      function paintNews(notes) {
        const root = document.getElementById("news");
        if (!root) return;
        root.className = "";
        root.replaceChildren();
        savedBar(root, "valvet-cache-news2", () => loadNews("force"));
        const bundles = notes.filter((note) => note.bundle);
        const rest = notes.filter((note) => !note.bundle);
        const gridFor = (title, rows) => {
          if (!rows.length) return;
          root.append(el("h2", null, title));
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
            body.append(el("div", "eyebrow", [note.kind || "News", note.date].filter(Boolean).join(" · ")));
            body.append(el("b", null, note.title || "Announcement"));
            if (note.blurb) body.append(el("div", "sub", note.blurb));
            card.append(body);
            card.onclick = () => {
              if (note.path) fetch("/api/open?url=" + encodeURIComponent("https://playvalorant.com" + note.path)).catch(() => {});
            };
            grid.append(card);
          }
          root.append(grid);
        };
        gridFor("Bundles", bundles);
        gridFor("News", rest);
      }
      const freshSig = {};
      function markFresh(name, sig) {
        if (!sig) return;
        freshSig[name] = sig;
        const button = document.getElementById("tab-" + name);
        const seen = localStorage.getItem("valvet-seen-" + name) || "";
        if (!seen) {
          localStorage.setItem("valvet-seen-" + name, sig);
          if (button) button.classList.remove("fresh");
          return;
        }
        const show = seen !== sig && tab !== name;
        if (tab === name) localStorage.setItem("valvet-seen-" + name, sig);
        if (button) button.classList.toggle("fresh", show);
      }
      function hiddenTabs() {
        try {
          const rows = JSON.parse(localStorage.getItem("valvet-hidden-tabs") || "[]");
          return Array.isArray(rows) ? rows : [];
        } catch { return []; }
      }
      function tabHidden(name) {
        if (name === "live" || name === "settings") return false;
        return hiddenTabs().indexOf(name) >= 0;
      }
      function applyHiddenNav() {
        const nav = document.querySelector("nav.nav");
        if (!nav) return;
        const kids = [...nav.children];
        for (let i = 0; i < kids.length; i++) {
          if (!kids[i].classList || !kids[i].classList.contains("nav-label")) continue;
          // A folded group header always stays in place so it can be clicked to open again.
          const folded = kids[i].classList.contains("folded");
          let any = false;
          for (let j = i + 1; j < kids.length; j++) {
            if (kids[j].classList && kids[j].classList.contains("nav-label")) break;
            if (kids[j].tagName !== "BUTTON") continue;
            if (folded ? !tabHidden(kids[j].id.replace(/^tab-/, "")) : !kids[j].hidden) any = true;
          }
          kids[i].hidden = !any;
        }
        const shown = [...nav.querySelectorAll("button")].filter((button) => !button.hidden).length;
        nav.dataset.fill = shown <= 8 ? "few" : shown <= 16 ? "some" : "many";
      }
      const TABS = ["live", "friends", "history", "session", "seen", "store", "bundle", "patches", "esports", "loadout", "agents", "profile", "pass", "records", "maps", "lineups", "deaths", "clutches", "highlights", "queues", "coach", "rivals", "team", "news", "alerts", "crosshairs", "game", "settings"];
      let quietNav = false;
      function setTab(next, user) {
        const tabStarted = performance.now();
        hideSeenTip();
        if (next === "together") next = "live";
        if (document.body.classList.contains("minimal") && next !== "live" && next !== "settings") next = "live";
        if (tabHidden(next)) next = "live";
        tab = next;
        if (user) {
          const active = document.getElementById("tab-" + next);
          announce(tr("status.tab", { name: active && active.textContent ? active.textContent : next }));
        }
        localStorage.setItem("valvet-tab", next);
        for (const name of TABS) {
          const pane = document.getElementById("pane-" + name);
          const button = document.getElementById("tab-" + name);
          if (!pane || !button) continue;
          const on = tab === name;
          pane.hidden = !on;
          button.hidden = tabHidden(name);
          button.className = on ? "on" : "";
          button.setAttribute("aria-selected", on ? "true" : "false");
          if (button.tabIndex !== undefined) button.tabIndex = on ? 0 : -1;
          if (!on && freshSig[name] && localStorage.getItem("valvet-seen-" + name) !== freshSig[name]) button.classList.add("fresh");
          if (on && freshSig[name]) localStorage.setItem("valvet-seen-" + name, freshSig[name]);
          if (on) {
            pane.classList.remove("enter");
            void pane.offsetWidth;
            pane.classList.add("enter");
          }
        }
        const traceBtn = document.getElementById("tab-alerts");
        if (next === "alerts") {
          localStorage.setItem("valvet-trace-seen", String(Date.now()));
          if (traceBtn) traceBtn.classList.remove("trace-ping");
          document.querySelectorAll("#watch-list .fresh").forEach((row) => row.classList.remove("fresh"));
        } else if (traceBtn && traceBtn.classList.contains("trace-ping") === false) {
          const seenAt = Number(localStorage.getItem("valvet-trace-seen") || 0);
          const book = readJSON("valvet-trace-hits") || {};
          if (Object.values(book).some((row) => row && row.at > seenAt)) traceBtn.classList.add("trace-ping");
        }
        if (next === "history" || next === "deaths" || next === "clutches" || next === "queues" || next === "coach" || next === "rivals" || next === "highlights" || next === "profile" || next === "records" || next === "session") loadAct(false);
        if (next === "history") drawRecent(modeQueue ? modeMatches || [] : history);
        if (next === "store" && lastShop) drawStore(lastShop);
        if (next === "live") {
          const party = ((latestState && latestState.party) || []).filter((person) => person && !isLeague(person));
          paintToday(history);
          paintStreak(history);
          paintDuos("duos", party, history);
        }
        if (next === "loadout") loadLoadout(!!user);
        if (next === "bundle" && lastShop) { bundleKey = ""; drawBundle(lastShop); }
        if (next === "patches") loadPatches(!!user);
        if (next === "esports") loadEsports(!!user);
        if (next === "team") loadPremier();
        if (next === "agents") loadAgents(!!user);
        if (next === "profile") {
          loadProfile(!!user);
          if (user) { tickMastery(); tickRR(); }
        }
        if (next === "pass") loadPass(!!user);
        if (next === "records" || next === "maps" || next === "lineups" || next === "deaths" || next === "clutches" || next === "queues" || next === "coach" || next === "rivals" || next === "highlights" || next === "session" || next === "seen" || next === "team") paintDesk();
        if (next === "news") loadNews(!!user);
        if (next === "friends" || next === "alerts") loadSocial();
        if (next === "alerts") paintWallet();
        if (next === "store" || next === "loadout") refreshOwned();
        if (next === "crosshairs") drawXH();
        if (next === "together") refreshRoom(true);
        if (next === "game") loadGame(!!user);
        if (next === "settings") { loadStorage(); }
        applyHiddenNav();
        if (typeof VALVET_EXTRA !== "undefined") {
          if (VALVET_EXTRA.syncSidebar) { try { VALVET_EXTRA.syncSidebar(); } catch (err) {} }
          if (VALVET_EXTRA.afterTab) { try { VALVET_EXTRA.afterTab(next, user); } catch (err) {} }
        }
        if (typeof recordDevUITiming === "function") recordDevUITiming(next, performance.now() - tabStarted);
        if (typeof recordDevTab === "function") recordDevTab(next + (next === "settings" ? ":" + (localStorage.getItem("valvet-set-tab") || "look") : ""));
      }
      async function loadGame(live) {
        const root = document.getElementById("game");
        const key = "valvet-cache-game";
        const saved = readJSON(key);
        const ok = saved && (saved.rows || []).length;
        const sig = ok ? (saved.rows || []).map((row) => (row.label || row.name || "") + (row.value || "")).join("|") : "";
        if (ok && root.dataset.sig === sig && root.querySelector(".set-card")) {
          /* already on screen */
        } else if (ok) {
          paintGame(saved);
          root.dataset.sig = sig;
        }
        const need = !ok || (live === "force") || (live && !cacheFresh(key, 6 * 60 * 60 * 1000));
        if (!need) return;
        if (!ok) { root.className = "empty"; root.textContent = "Reading the local Valorant config…"; }
        try {
          const data = await (await fetch("/api/game", { cache: "no-store" })).json();
          if (data && (data.rows || []).length) {
            writeJSON(key, data);
            stampCache(key);
          }
          const nextSig = (data.rows || []).map((row) => (row.label || row.name || "") + (row.value || "")).join("|");
          if (!saved || root.dataset.sig !== nextSig) {
            paintGame(data);
            root.dataset.sig = nextSig;
          }
        } catch {
          if (!ok) root.textContent = "Couldn't read the game settings.";
        }
      }
      function paintGame(data) {
        const root = document.getElementById("game");
        const copy = document.getElementById("game-copy");
        if (copy) copy.onclick = async () => {
          const text = (data && data.text) || "";
          try { await navigator.clipboard.writeText(text); } catch {}
          copy.textContent = text ? "Copied" : "Nothing to copy";
          setTimeout(() => { copy.textContent = "Copy"; }, 1200);
        };
        const rows = (data && data.rows) || [];
        if (!rows.length) {
          root.className = "empty";
          root.textContent = (data && data.error) || "Open Valorant once on this PC.";
          return;
        }
        root.className = "set-grid";
        root.replaceChildren();
        let card = null;
        let group = "";
        let sens = "";
        let scoped = "1";
        for (const row of rows) {
          if (row.group !== group) {
            group = row.group;
            card = el("section", "set-card");
            card.append(el("div", "eyebrow", group || "Game"));
            card.append(el("h2", null, group || "Game"));
            root.append(card);
          }
          if (row.label === "Sensitivity") sens = row.value;
          if (row.label === "Scoped sensitivity") scoped = row.value;
          const line = el("label", "set-row" + (row.label === "Sensitivity" ? " sens-hero" : row.group === "Mouse" ? " mouse-quiet" : ""));
          line.append(el("span", null, row.label || ""));
          line.append(el("b", null, row.value || ""));
          card.append(line);
        }
        const mouse = root.querySelector(".set-card");
        if (mouse && sens) mouse.append(edpiBox(sens, scoped));
      }
      function edpiBox(sensText, scopedText) {
        const sens = Number(String(sensText || "").replace(",", "."));
        const scoped = Number(String(scopedText || "1").replace(",", ".")) || 1;
        const box = el("div", "edpi");
        box.append(el("div", "eyebrow", "eDPI"));
        const field = el("label", "edpi-in");
        field.append(el("span", null, "Mouse DPI"));
        const input = document.createElement("input");
        input.type = "number";
        input.min = "50";
        input.max = "36000";
        input.step = "50";
        input.value = localStorage.getItem("valvet-dpi") || "800";
        field.append(input);
        const chips = el("div", "edpi-chips");
        for (const dpi of [400, 800, 1600, 3200]) {
          const button = el("button", "tiny", String(dpi));
          button.type = "button";
          button.onclick = () => { input.value = String(dpi); draw(); };
          chips.append(button);
        }
        const want = el("label", "edpi-in");
        want.append(el("span", null, "Want eDPI"));
        const target = document.createElement("input");
        target.type = "number";
        target.min = "1";
        target.max = "20000";
        target.step = "1";
        target.placeholder = "280";
        target.value = localStorage.getItem("valvet-edpi-target") || "";
        want.append(target);
        const friend = document.createElement("input");
        friend.type = "number";
        friend.min = "1";
        friend.max = "20000";
        friend.step = "1";
        friend.placeholder = "eDPI";
        friend.setAttribute("aria-label", "Friend eDPI");
        friend.value = localStorage.getItem("valvet-friend-edpi") || "";
        const out = el("div", "edpi-out");
        const versus = el("div", "edpi-vs");
        const meter = el("div", "edpi-meter");
        meter.hidden = true;
        const pretty = (n) => {
          if (!Number.isFinite(n)) return "—";
          const text = n >= 100 ? String(Math.round(n)) : String(Math.round(n * 100) / 100);
          return text;
        };
        const draw = () => {
          const dpi = Number(input.value);
          localStorage.setItem("valvet-dpi", input.value || "");
          localStorage.setItem("valvet-edpi-target", target.value || "");
          localStorage.setItem("valvet-friend-edpi", friend.value || "");
          out.replaceChildren();
          const chip = (k, v) => {
            const card = el("article");
            card.append(el("span", null, k), el("b", null, v));
            return card;
          };
          const ready = Number.isFinite(sens) && sens > 0 && Number.isFinite(dpi) && dpi > 0;
          const edpi = ready ? dpi * sens : 0;
          if (!ready) out.append(chip("eDPI", "—"));
          else {
            const cm = (2.54 * 360) / (dpi * sens * 0.07);
            out.append(chip("eDPI", pretty(edpi)));
            out.append(chip("cm/360", pretty(cm) + " cm"));
            out.append(chip("in/360", pretty(cm / 2.54) + " in"));
            if (scoped && scoped !== 1) out.append(chip("Scoped eDPI", pretty(edpi * scoped)));
            const goal = Number(target.value);
            if (Number.isFinite(goal) && goal > 0) out.append(chip("Set sens", pretty(goal / dpi)));
          }
          const theirs = Number(friend.value);
          const youCard = el("article");
          youCard.append(el("span", null, "You"));
          youCard.append(el("b", null, edpi ? pretty(edpi) : "—"));
          youCard.append(el("em", null, ready ? pretty(dpi) + " DPI" : "Your eDPI"));
          const themCard = el("article");
          themCard.append(el("span", null, "Friend"));
          themCard.append(friend);
          const gap = Number.isFinite(theirs) && theirs > 0 && edpi ? Math.round(edpi - theirs) : null;
          themCard.append(el("em", null, gap == null ? "Type their eDPI" : gap === 0 ? "Same as you" : gap > 0 ? "You are " + gap + " higher" : "They are " + Math.abs(gap) + " higher"));
          versus.replaceChildren(youCard, themCard);
          meter.hidden = gap == null;
          meter.replaceChildren();
          if (gap != null) {
            const top = Math.max(edpi, theirs, 1);
            const youBar = el("i", "you");
            const themBar = el("i", "them");
            youBar.style.width = Math.round((edpi / top) * 100) + "%";
            themBar.style.width = Math.round((theirs / top) * 100) + "%";
            meter.append(youBar, themBar);
          }
        };
        input.oninput = draw;
        target.oninput = draw;
        friend.oninput = draw;
        box.append(field, chips, want, versus, meter, out, el("p", "sub hint", "eDPI is DPI × sensitivity. cm/360 uses Valorant's 0.07 yaw."));
        draw();
        return box;
      }
      function moveTab(from, step) {
        const order = TABS.map((name) => document.getElementById("tab-" + name)).filter((btn) => btn && !btn.hidden);
        if (!order.length) return;
        const at = order.indexOf(from);
        const target = order[(at + step + order.length) % order.length];
        if (!target) return;
        target.focus();
        target.click();
      }
      for (const name of TABS) {
        const btn = document.getElementById("tab-" + name);
        btn.onclick = () => setTab(name, true);
        btn.addEventListener("keydown", (event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowRight") { event.preventDefault(); moveTab(btn, 1); }
          else if (event.key === "ArrowUp" || event.key === "ArrowLeft") { event.preventDefault(); moveTab(btn, -1); }
          else if (event.key === "Home") { event.preventDefault(); moveTab(btn, -TABS.length); }
          else if (event.key === "End") { event.preventDefault(); moveTab(btn, TABS.length); }
        });
      }
      const shortcutsPop = document.getElementById("shortcuts");
      const shortcutsClose = document.getElementById("shortcuts-close");
      let shortcutsReturn = null;
      function shortcutsShut() {
        if (!shortcutsPop || shortcutsPop.hidden) return;
        shortcutsPop.hidden = true;
        if (shortcutsReturn && typeof shortcutsReturn.focus === "function") shortcutsReturn.focus();
        shortcutsReturn = null;
      }
      function shortcutsOpen() {
        if (!shortcutsPop || !shortcutsPop.hidden) return;
        const tour = document.getElementById("tour");
        if (tour && !tour.hidden) return;
        shortcutsReturn = document.activeElement;
        shortcutsPop.hidden = false;
        if (shortcutsClose) shortcutsClose.focus();
      }
      if (shortcutsPop) {
        shortcutsPop.addEventListener("click", (event) => { if (event.target === shortcutsPop) shortcutsShut(); });
        shortcutsPop.addEventListener("keydown", (event) => {
          if (event.key !== "Tab") return;
          const focusable = [...shortcutsPop.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])')].filter((node) => !node.disabled && node.offsetParent !== null);
          if (!focusable.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        });
        if (shortcutsClose) shortcutsClose.onclick = shortcutsShut;
        document.addEventListener("keydown", (event) => {
          const node = event.target;
          const tag = String((node && node.tagName) || "").toLowerCase();
          const typing = tag === "input" || tag === "textarea" || tag === "select" || !!(node && node.isContentEditable);
          if (event.key === "Escape") {
            if (!shortcutsPop.hidden) {
              event.preventDefault();
              shortcutsShut();
              return;
            }
            if (typing && node && node.matches && node.matches("#find-q, #match-query, #friend-query, input[type='search']")) {
              event.preventDefault();
              node.blur();
            }
            return;
          }
          if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
          if (keysMatch("help", event)) {
            if (typing) return;
            event.preventDefault();
            if (shortcutsPop.hidden) shortcutsOpen(); else shortcutsShut();
            return;
          }
          if (keysMatch("search", event) && !typing && shortcutsPop.hidden) {
            const find = document.getElementById("find-q");
            if (find && !find.hidden && find.offsetParent !== null) {
              event.preventDefault();
              find.focus();
              if (find.select) find.select();
            }
          }
        });
      }
      document.getElementById("zoom-close").onclick = () => { document.getElementById("zoom").hidden = true; };
      document.getElementById("close").onclick = () => { document.getElementById("scrim").hidden = true; };
      document.getElementById("zoom").onclick = (event) => { if (event.target.id === "zoom") event.currentTarget.hidden = true; };
      const agentSheet = document.getElementById("agent-sheet");
      if (agentSheet) {
        agentSheet.onclick = (event) => { if (event.target.id === "agent-sheet") closeAgent(); };
        agentSheet.addEventListener("keydown", (event) => {
          if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeAgent(); return; }
          if (event.key !== "Tab") return;
          const focusable = [...agentSheet.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((node) => !node.disabled && node.getClientRects().length > 0);
          if (!focusable.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        });
        document.addEventListener("keydown", (event) => {
          if (event.key === "Escape" && !agentSheet.hidden) closeAgent();
        });
      }
      function lastSeenMap(item) {
        if (!item) return "";
        const id = String(item.puuid || "").toLowerCase();
        const name = String(item.name || "").toLowerCase();
        const tag = String(item.tag || "").toLowerCase();
        const live = ((latestState && latestState.players) || []).some((player) => {
          if (player.you) return false;
          if (id && String(player.puuid || "").toLowerCase() === id) return true;
          return name && String(player.name || "").toLowerCase() === name && String(player.tag || "").toLowerCase() === tag;
        });
        if (live) return "";
        for (const match of history || []) {
          const hit = (match.players || []).find((player) => {
            if (id && String(player.puuid || "").toLowerCase() === id) return true;
            return name && String(player.name || "").toLowerCase() === name && String(player.tag || "").toLowerCase() === tag;
          });
          if (hit && match.map) return "Last map " + match.map;
        }
        return "";
      }
      function paintSocialBook(data) {
        watch = data.watch || [];
        const nextGone = data.unfriends || [];
        if (unfriendReady && localStorage.getItem("valvet-discord-unfriend") !== "off") {
          const prev = new Set(unfriends.map((item) => (item.puuid || trackKey(item.name, item.tag)).toLowerCase()));
          for (const item of nextGone) {
            const id = (item.puuid || trackKey(item.name, item.tag)).toLowerCase();
            if (!prev.has(id)) postDiscord("Unfriended you", (item.name || "Player") + (item.tag ? "#" + item.tag : ""));
          }
        }
        unfriends = nextGone;
        unfriendReady = true;
        window.__valvetSocial = data;
        const list = document.getElementById("watch-list");
        const gone = document.getElementById("unfriends");
        if (!list || !gone) return;
        list.replaceChildren();
        if (!watch.length) list.append(el("div", "empty", "Nobody on the watch list yet."));
        for (const item of watch) {
          const row = el("div", "alert-row");
          const copy = el("div");
          copy.append(el("b", null, item.name + "#" + item.tag));
          const key = String(item.name + "#" + item.tag).toLowerCase();
          const hit = (readJSON("valvet-trace-hits") || {})[key] || {};
          const seenAt = Number(localStorage.getItem("valvet-trace-seen") || 0);
          if (hit.at && hit.at > seenAt) row.classList.add("fresh");
          const last = hit.map ? "Last map " + hit.map : lastSeenMap(item);
          const bits = [];
          if (last) bits.push(last);
          if (hit.finished) {
            const when = new Date(hit.finished);
            if (!Number.isNaN(when.getTime())) bits.push("Finished " + fmtDateTime(when));
          }
          if (bits.length) copy.append(el("div", "sub", bits.join(" · ")));
          row.append(copy);
          const remove = el("button", "tiny", "Remove");
          remove.type = "button";
          remove.onclick = () => changeWatch("DELETE", item.name + "#" + item.tag);
          row.append(remove);
          list.append(row);
        }
        gone.className = "";
        gone.replaceChildren();
        const rows = data.unfriends || [];
        if (!rows.length) gone.append(el("div", "empty", "No unfriends yet. Leave Valvet open with the Riot Client."));
        for (const item of rows) {
          const row = el("div", "alert-row");
          const copy = el("div");
          copy.append(el("b", null, (item.name || "Player") + (item.tag ? "#" + item.tag : "")));
          const when = item.when ? new Date(item.when) : null;
          copy.append(el("div", "sub", when && !Number.isNaN(when.getTime()) ? fmtStamp(when) : "Removed"));
          row.append(copy);
          if (item.puuid) {
            const open = el("button", "tiny", "Profile");
            open.type = "button";
            open.onclick = () => openPlayer({ puuid: item.puuid, name: item.name, tag: item.tag });
            row.append(open);
          }
          gone.append(row);
        }
        const names = document.getElementById("renames");
        if (!names) return;
        names.className = "";
        names.replaceChildren();
        const changed = data.renames || [];
        if (!changed.length) names.append(el("div", "empty", "No name changes yet. Leave Valvet open with the Riot Client."));
        for (const item of changed) {
          const row = el("div", "alert-row");
          const copy = el("div");
          const oldName = item.from + (item.fromTag ? "#" + item.fromTag : "");
          const newName = item.to + (item.toTag ? "#" + item.toTag : "");
          copy.append(el("b", null, oldName + "  →  " + newName));
          const when = item.when ? new Date(item.when) : null;
          copy.append(el("div", "sub", when && !Number.isNaN(when.getTime()) ? fmtStamp(when) : "Changed"));
          row.append(copy);
          names.append(row);
        }
      }
      async function loadSocial() {
        try { paintSocialBook(await (await fetch("/api/social", { cache: "no-store" })).json()); } catch {}
      }
      async function changeWatch(method, q) {
        const res = await fetch("/api/social?q=" + encodeURIComponent(q), { method, cache: "no-store" });
        paintSocialBook(await res.json());
      }
      paintWishList(lastShop);
      const wishSearch = document.getElementById("wish-q");
      if (wishSearch) wishSearch.oninput = () => {
        const root = document.getElementById("wish-list");
        if (root) root.dataset.key = "";
        paintWishList(lastShop);
      };
      async function loadKC() {
        try {
          const data = await (await fetch("/api/kc", { cache: "no-store" })).json();
          kcItems = data.items || [];
          const root = document.getElementById("wish-list");
          if (root) root.dataset.key = "";
          paintWishList(lastShop);
        } catch {}
      }
      loadKC();
      // Only an explicit click resizes the native window. On launch the window
      // reopens at the exact size and monitor saved last time, so applying the
      // stored preset here would throw that away on every start.
      function applySize(name, resize) {
        const allowed = { compact: 1, standard: 1, wide: 1, large: 1 };
        const size = allowed[name] ? name : "standard";
        localStorage.setItem("valvet-size", size);
        document.body.dataset.size = size;
        document.querySelectorAll("#sizes button").forEach((button) => button.classList.toggle("on", button.dataset.size === size));
        if (resize && typeof valvetResize === "function") valvetResize(size).catch(() => {});
      }
      document.querySelectorAll("#sizes button").forEach((button) => {
        button.onclick = () => applySize(button.dataset.size, true);
      });
      applySize(localStorage.getItem("valvet-size") || "standard");
      const polling = document.getElementById("set-polling");
      if (polling) {
        polling.value = pollingMode();
        polling.onchange = () => {
          localStorage.setItem("valvet-polling", polling.value);
          tickGen += 1;
          tick().finally(armTick);
        };
      }
      const textScale = document.getElementById("set-text-scale");
      const applyTextScale = (value) => {
        const allowed = { normal: 1, large: 1, larger: 1 };
        const size = allowed[value] ? value : "normal";
        localStorage.setItem("valvet-text-scale", size);
        document.body.dataset.textScale = size;
        if (textScale) textScale.value = size;
      };
      if (textScale) {
        applyTextScale(localStorage.getItem("valvet-text-scale") || "normal");
        textScale.onchange = () => applyTextScale(textScale.value);
      }
      const localeSelect = document.getElementById("set-locale");
      if (localeSelect) {
        const applyLocale = (value) => {
          const next = I18N.setLocale(value);
          localeSelect.value = next;
        };
        localeSelect.value = I18N.locale();
        localeSelect.onchange = () => applyLocale(localeSelect.value);
      }
      const highContrast = document.getElementById("set-high-contrast");
      if (highContrast) {
        highContrast.checked = localStorage.getItem("valvet-high-contrast") === "on";
        document.body.classList.toggle("high-contrast", highContrast.checked);
        highContrast.onchange = () => {
          localStorage.setItem("valvet-high-contrast", highContrast.checked ? "on" : "off");
          document.body.classList.toggle("high-contrast", highContrast.checked);
        };
      }
      async function paintLaunch() {
        let mode = "off";
        try { mode = (await (await fetch("/api/launch", { cache: "no-store" })).json()).mode || "off"; } catch {}
        document.querySelectorAll("#launch button").forEach((button) => button.classList.toggle("on", button.dataset.launch === mode));
      }
      document.querySelectorAll("#launch button").forEach((button) => {
        button.onclick = async () => {
          await fetch("/api/launch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: button.dataset.launch }) });
          paintLaunch();
        };
      });
      paintLaunch();
      const goal = document.getElementById("set-goal");
      if (goal) {
        goal.value = localStorage.getItem("valvet-rr-goal") || "";
        goal.onchange = () => {
          const n = Math.max(0, Math.min(500, Number(goal.value) || 0));
          if (n) localStorage.setItem("valvet-rr-goal", String(n));
          else localStorage.removeItem("valvet-rr-goal");
          const slot = document.getElementById("rr-slot");
          if (slot) paintRR(slot);
        };
      }
      const openFolder = document.getElementById("set-folder");
      if (openFolder) openFolder.onclick = () => fetch("/api/folder", { method: "POST" }).catch(() => {});
      const openRounds = document.getElementById("set-rounds");
      if (openRounds) openRounds.onclick = () => fetch("/api/folder?which=rounds", { method: "POST" }).catch(() => {});
      let storageStatus = "";
      function sizeLabel(bytes) {
        const n = Number(bytes) || 0;
        if (n < 1024) return fmtNumber(n) + " B";
        if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
        if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + " MB";
        return (n / (1024 * 1024 * 1024)).toFixed(2) + " GB";
      }
      function renderStorage(data, note) {
        const node = document.getElementById("storage-use");
        const detail = document.getElementById("storage-detail");
        const cleared = document.getElementById("storage-cleared");
        const list = document.getElementById("storage-list");
        if (note != null) storageStatus = note;
        if (!data || !data.ok) {
          if (node) node.textContent = "Couldn't read the folder.";
          if (cleared) cleared.textContent = storageStatus || "";
          return;
        }
        if (node) node.textContent = data.label || "";
        if (detail) detail.textContent = data.detail || "";
        if (cleared) cleared.textContent = storageStatus || data.cleared || "";
        if (openRounds) openRounds.textContent = data.videos && data.videos !== "0 B" ? "Round videos · " + data.videos : "Round videos";
        if (!list) return;
        list.textContent = "";
        (data.items || []).forEach((item) => {
          const row = el("div", "storage-row");
          const head = el("div", "storage-head");
          head.append(el("b", null, item.label), el("span", "sub", item.size || "0 B"));
          row.append(head);
          let line = item.detail || "";
          if (item.count) line = (line ? line + " " : "") + (item.count === 1 ? "1 file." : fmtNumber(item.count) + " files.");
          if (line) row.append(el("div", "sub", line));
          if (item.clearable) {
            const actions = el("div", "set-actions");
            const button = el("button", "tiny", "Clear");
            button.type = "button";
            button.setAttribute("aria-label", "Clear " + item.label);
            button.onclick = async () => {
              button.disabled = true;
              try {
                const next = await (await fetch("/api/storage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clear: item.id }) })).json();
                storageStatus = (next && next.cleared) || "";
                renderStorage(next);
              } catch {
                storageStatus = "Couldn't clear that.";
                renderStorage(data);
              }
              button.disabled = false;
            };
            actions.append(button);
            row.append(actions);
          }
          list.append(row);
        });
      }
      async function loadStorage() {
        if (!document.getElementById("storage-use")) return;
        try {
          renderStorage(await (await fetch("/api/storage", { cache: "no-store" })).json());
        } catch {
          renderStorage(null);
        }
      }
      const tokenRotate = document.getElementById("set-token-rotate");
      const tokenNote = document.getElementById("set-token-note");
      if (tokenRotate) tokenRotate.onclick = async () => {
        tokenRotate.disabled = true;
        if (tokenNote) tokenNote.textContent = "Creating a new token…";
        try {
          const data = await (await fetch("/api/token", { method: "POST" })).json();
          if (data && data.ok) {
            if (tokenNote) tokenNote.textContent = "New token saved. Reloading…";
            setTimeout(() => location.reload(), 500);
            return;
          }
          if (tokenNote) tokenNote.textContent = (data && data.error) || "Couldn't rotate the token.";
        } catch {
          if (tokenNote) tokenNote.textContent = "Couldn't rotate the token.";
        }
        tokenRotate.disabled = false;
      };
      loadStorage();
      document.getElementById("set-export").onclick = async () => {
        const social = await (await fetch("/api/social", { cache: "no-store" })).json().catch(() => ({}));
        const bag = { valvet: 27, watch: social.watch || [] };
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith("valvet-")) bag[key] = localStorage.getItem(key);
        }
        const button = document.getElementById("set-export");
        const blob = new Blob([JSON.stringify(bag, null, 2)], { type: "application/json" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "valvet-backup.json";
        link.click();
        if (button) {
          button.textContent = "Exported";
          setTimeout(() => { button.textContent = "Export"; }, 1200);
        }
        setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      };
      document.getElementById("set-import").onclick = () => document.getElementById("set-file").click();
      document.getElementById("set-file").onchange = async (event) => {
        const file = event.target.files && event.target.files[0];
        event.target.value = "";
        if (!file) return;
        let bag;
        try { bag = JSON.parse(await file.text()); }
        catch { return; }
        if (!bag || typeof bag !== "object") return;
        Object.keys(bag).forEach((key) => {
          if (typeof bag[key] !== "string") return;
          const next = key.startsWith("velvet-") ? "valvet-" + key.slice(7) : key;
          if (next.startsWith("valvet-")) localStorage.setItem(next, bag[key]);
        });
        const social = await (await fetch("/api/social", { cache: "no-store" })).json().catch(() => ({ watch: [] }));
        for (const item of social.watch || []) await fetch("/api/social?q=" + encodeURIComponent(item.name + "#" + item.tag), { method: "DELETE" });
        for (const item of bag.watch || []) await fetch("/api/social?q=" + encodeURIComponent(item.name + "#" + item.tag), { method: "POST" });
        applySize(localStorage.getItem("valvet-size") || "standard");
        loadSocial();
        location.reload();
      };
      document.getElementById("room-ready") && (document.getElementById("room-ready").onchange = () => {});
      const lookGo = document.getElementById("look-go");
      if (lookGo) lookGo.onclick = () => {
        const ageEl = document.getElementById("board-age");
        const noteEl = document.getElementById("board-note");
        const genderEl = document.getElementById("board-gender");
        const queueEl = document.getElementById("board-queue");
        if (ageEl) localStorage.setItem("valvet-age", ageEl.value.trim());
        if (noteEl) localStorage.setItem("valvet-note", noteEl.value.trim());
        if (genderEl) localStorage.setItem("valvet-gender", genderEl.value);
        if (queueEl) localStorage.setItem("valvet-queue", queueEl.value);
        const on = !lookingOn();
        if (on) {
          const age = Number(localStorage.getItem("valvet-age") || 0);
          if (age && age < 16) {
            const state = document.getElementById("look-state");
            if (state) state.textContent = "Leave age empty, or enter 16 or older.";
            return;
          }
        }
        localStorage.setItem("valvet-looking", on ? "on" : "off");
        localStorage.setItem("valvet-ready", "off");
        if (on) {
          const mins = Number((document.getElementById("look-for") || {}).value || 0);
          if (mins) localStorage.setItem("valvet-until", String(Date.now() + mins * 60000));
          else localStorage.removeItem("valvet-until");
        } else localStorage.removeItem("valvet-until");
        paintLooking();
        rememberPrefs();
        pushRoom(true);
      };
      paintLooking();
      async function postCardBlob() {
        if (!postCard) return null;
        const canvas = document.createElement("canvas");
        canvas.width = 960;
        canvas.height = 420;
        const pen = canvas.getContext("2d");
        pen.fillStyle = "#12080d";
        pen.fillRect(0, 0, 960, 420);
        pen.fillStyle = "#ff5fa2";
        pen.fillRect(0, 0, 12, 420);
        pen.font = "700 22px Segoe UI";
        pen.fillText("VALVET", 48, 64);
        pen.fillStyle = "#fff7fa";
        pen.font = "700 48px Segoe UI";
        pen.fillText(String(postCard.title || "Match over").slice(0, 28), 48, 170);
        pen.fillStyle = "#b89aaa";
        pen.font = "28px Segoe UI";
        pen.fillText(String(postCard.score || "").slice(0, 12), 48, 230);
        pen.fillStyle = "#b89aaa";
        pen.font = "28px Segoe UI";
        pen.fillText(String(postCard.line || "").slice(0, 52), 48, 290);
        const rounds = (postCard.rounds || []).slice(0, 30);
        rounds.forEach((round, index) => {
          const x = 48 + (index % 15) * 28;
          const y = 330 + Math.floor(index / 15) * 28;
          pen.fillStyle = round.you ? "#ff5fa2" : "#3a2a32";
          pen.fillRect(x, y, 22, 18);
        });
        return await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      }
      const postCopy = document.getElementById("post-copy");
      if (postCopy) postCopy.onclick = async () => {
        const blob = await postCardBlob();
        if (!blob) return;
        try {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          postCopy.textContent = "Copied";
        } catch {
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = "valvet-match.png";
          link.click();
          postCopy.textContent = "Saved";
        }
        setTimeout(() => { postCopy.textContent = "Copy card"; }, 1200);
      };
      const postSave = document.getElementById("post-save");
      if (postSave) postSave.onclick = async () => {
        const blob = await postCardBlob();
        if (!blob) return;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "valvet-match.png";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1500);
        postSave.textContent = "Saved";
        setTimeout(() => { postSave.textContent = "Save image"; }, 1200);
      };
      ensureCode();
      paintModes();
      function copyId(button) {
        const code = ensureCode();
        const label = button.textContent;
        navigator.clipboard.writeText(code).catch(() => {});
        button.textContent = "Copied";
        setTimeout(() => { button.textContent = label; }, 1200);
      }
      const copyCode = document.getElementById("copy-code");
      if (copyCode) copyCode.onclick = () => copyId(copyCode);
      const showCode = document.getElementById("show-code");
      if (showCode) showCode.onclick = () => {
        const node = document.getElementById("my-code");
        if (!node) return;
        const open = node.dataset.open !== "1";
        node.dataset.open = open ? "1" : "";
        showCode.textContent = open ? "Hide" : "Show";
        paintRoom();
      };
      paintRoom();
      function bindAdd(formId, inputId) {
        const form = document.getElementById(formId);
        if (!form) return;
        form.onsubmit = (event) => {
          event.preventDefault();
          const input = document.getElementById(inputId);
          addByCode(input.value);
          input.value = "";
        };
      }
      bindAdd("add-code", "add-code-q");
      document.getElementById("copy-invite").onclick = async () => {
        const button = document.getElementById("copy-invite");
        try { await navigator.clipboard.writeText(inviteText()); } catch {}
        button.textContent = "Copied";
        setTimeout(() => { button.textContent = "Copy invite"; }, 1200);
      };
      function fillRanks(id, key) {
        const select = document.getElementById(id);
        if (!select) return;
        select.append(new Option("Any", ""));
        for (const name of RANK_NAMES) if (name) select.append(new Option(name, name));
        select.value = localStorage.getItem(key) || "";
        select.onchange = () => { localStorage.setItem(key, select.value); pushRoom(lookingOn()); refreshRoom(); };
      }
      fillRanks("rank-low", "valvet-rank-low");
      fillRanks("rank-high", "valvet-rank-high");
      const serverPick = document.getElementById("stack-server");
      if (serverPick) {
        serverPick.value = localStorage.getItem("valvet-server") || "";
        serverPick.onchange = () => { localStorage.setItem("valvet-server", serverPick.value); pushRoom(lookingOn()); refreshRoom(); };
      }
      const lookFor = document.getElementById("look-for");
      if (lookFor) {
        lookFor.value = localStorage.getItem("valvet-look-for") || "0";
        lookFor.onchange = () => {
          localStorage.setItem("valvet-look-for", lookFor.value);
          if (localStorage.getItem("valvet-looking") === "on") {
            const mins = Number(lookFor.value || 0);
            if (mins) localStorage.setItem("valvet-until", String(Date.now() + mins * 60000));
            else localStorage.removeItem("valvet-until");
          }
          pushRoom(lookingOn());
        };
      }
      const AGENTS = ["Astra", "Breach", "Brimstone", "Chamber", "Clove", "Cypher", "Deadlock", "Fade", "Gekko", "Harbor", "Hush", "Iso", "Jett", "KAY/O", "Killjoy", "Miks", "Neon", "Omen", "Phoenix", "Raze", "Reyna", "Sage", "Skye", "Sova", "Tejo", "Veto", "Viper", "Vyse", "Waylay", "Yoru"];
      const agentPick = document.getElementById("want-agent");
      if (agentPick) {
        for (const name of AGENTS) agentPick.append(new Option(name, name));
        agentPick.value = localStorage.getItem("valvet-agent") || "";
        agentPick.onchange = () => { localStorage.setItem("valvet-agent", agentPick.value); pushRoom(lookingOn()); };
      }
      const hideRank = document.getElementById("hide-rank");
      if (hideRank) {
        hideRank.checked = localStorage.getItem("valvet-hide-rank") === "on";
        hideRank.onchange = () => { localStorage.setItem("valvet-hide-rank", hideRank.checked ? "on" : "off"); pushRoom(lookingOn()); };
      }
      document.addEventListener("pointermove", (event) => {
        const card = event.target.closest && event.target.closest(".duo-person");
        document.querySelectorAll(".duo-person").forEach((node) => { if (node !== card) { node.style.setProperty("--rx", "0deg"); node.style.setProperty("--ry", "0deg"); } });
        if (!card) return;
        const box = card.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width - 0.5;
        const y = (event.clientY - box.top) / box.height - 0.5;
        card.style.setProperty("--ry", (x * 8).toFixed(2) + "deg");
        card.style.setProperty("--rx", (-y * 6).toFixed(2) + "deg");
      });
      const discordName = document.getElementById("discord-name");
      const shareDiscord = document.getElementById("share-discord");
      if (shareDiscord && discordName) {
        shareDiscord.checked = localStorage.getItem("valvet-share-discord") === "on";
        discordName.value = localStorage.getItem("valvet-discord-name") || "";
        shareDiscord.onchange = () => { localStorage.setItem("valvet-share-discord", shareDiscord.checked ? "on" : "off"); pushRoom(lookingOn()); };
        discordName.onchange = () => { localStorage.setItem("valvet-discord-name", discordName.value.trim()); pushRoom(lookingOn()); };
      }
      function bindBoard(id, key) {
        const node = document.getElementById(id);
        if (!node) return;
        node.value = localStorage.getItem(key) || "";
        node.onchange = () => {
          localStorage.setItem(key, String(node.value || "").trim());
          if (lookingOn()) pushRoom(true);
        };
      }
      bindBoard("board-note", "valvet-note");
      bindBoard("board-age", "valvet-age");
      bindBoard("board-gender", "valvet-gender");
      bindBoard("board-queue", "valvet-queue");
      function bindFilter(id, key) {
        const node = document.getElementById(id);
        if (!node) return;
        node.value = localStorage.getItem(key) || "";
        node.onchange = () => {
          localStorage.setItem(key, String(node.value || "").trim());
          paintRoom();
        };
      }
      const filterMode = document.getElementById("filter-mode");
      if (filterMode) for (const name of PLAY_MODES) filterMode.append(new Option(name, name));
      bindFilter("filter-server", "valvet-filter-server");
      bindFilter("filter-queue", "valvet-filter-queue");
      bindFilter("filter-mode", "valvet-filter-mode");
      bindFilter("filter-gender", "valvet-filter-gender");
      bindFilter("filter-age-min", "valvet-filter-age-min");
      bindFilter("filter-age-max", "valvet-filter-age-max");
      setInterval(() => {
        if (tab !== "together" && !lookingOn()) return;
        refreshRoom();
        if (lookingOn()) pushRoom(false);
      }, 20000);
      let ownedAt = 0;
      async function refreshOwned() {
        if (ownedNames.length && Date.now() - ownedAt < 10 * 60 * 1000) return;
        try {
          ownedNames = (await (await fetch("/api/owned", { cache: "no-store" })).json()).names || [];
          ownedAt = Date.now();
          storeKey = "";
          const wishRoot = document.getElementById("wish-list");
          if (wishRoot) wishRoot.dataset.key = "";
          if (lastShop && tab === "store") drawStore(lastShop);
        } catch {}
      }
      document.getElementById("watch-form").onsubmit = async (event) => {
        event.preventDefault();
        const q = document.getElementById("watch-q").value.trim();
        if (!q.includes("#")) return;
        document.getElementById("watch-q").value = "";
        await changeWatch("POST", q);
        tone(660, 0.06);
      };
      loadSocial();
      const savedTab = localStorage.getItem("valvet-tab");
      if (localStorage.getItem("valvet-tour") === "done" && savedTab && savedTab !== "missions" && TABS.includes(savedTab) && savedTab !== "live") setTab(savedTab);
      document.getElementById("scrim").onclick = (event) => { if (event.target.id === "scrim") event.currentTarget.hidden = true; };

      const XH_KEY = "valvet-crosshairs";
      function loadXH() { try { return JSON.parse(localStorage.getItem(XH_KEY) || "[]"); } catch { return []; } }
      function readCrosshair(code) {
        const parts = String(code || "").split(";").filter((part) => part !== "");
        const map = {};
        let i = parts[0] === "0" ? 1 : 0;
        let section = "P";
        while (i < parts.length) {
          const key = parts[i++];
          if (key === "P" || key === "A" || key === "S") { section = key; continue; }
          const value = parts[i++];
          if (section === "P") map[key] = value;
        }
        return map;
      }
      function paintCrosshair(canvas, code, spread) {
        const ctx = canvas.getContext("2d");
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "#141018";
        ctx.fillRect(0, 0, w, h);
        const map = readCrosshair(code);
        const colors = ["#f2f2f2", "#00ff00", "#7cff00", "#d6ff00", "#ffe600", "#2ee6ff", "#ff5fa2", "#ff3b3b", "#ffffff"];
        let color = colors[Number(map.c)] || "#f2f2f2";
        if (String(map.c) === "8" && map.u) {
          const hex = String(map.u).replace(/[^0-9a-fA-F]/g, "");
          if (hex.length >= 6) color = "#" + hex.slice(-6);
        }
        const unit = Math.min(w, h) / 52;
        const cx = Math.round(w / 2);
        const cy = Math.round(h / 2);
        const fade = (value, fallback) => {
          if (value == null || value === "") return fallback;
          const n = Number(value);
          return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
        };
        const outlineOn = map.h !== "0";
        const outThick = Math.max(0, Number(map.t) || 1);
        const outOp = fade(map.o, 0.5);
        const rect = (x, y, rw, rh, fill, alpha) => {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = fill;
          ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(rw)), Math.max(1, Math.round(rh)));
        };
        const bar = (x, y, rw, rh, alpha) => {
          if (outlineOn && outThick > 0) {
            const t = outThick * unit * 0.28;
            rect(x - t, y - t, rw + t * 2, rh + t * 2, "#000", alpha * outOp);
          }
          rect(x, y, rw, rh, color, alpha);
        };
        const arms = (prefix, enabled) => {
          if (!enabled) return;
          const len = map[prefix + "l"] == null ? (prefix === "0" ? 6 : 2) : Number(map[prefix + "l"]);
          const thick = map[prefix + "t"] == null ? 2 : Number(map[prefix + "t"]);
          const gap = map[prefix + "o"] == null ? (prefix === "0" ? 2 : 8) : Number(map[prefix + "o"]);
          const alpha = fade(map[prefix + "a"], 1);
          if (len <= 0 || thick <= 0 || alpha <= 0) return;
          const L = len * unit;
          const T = Math.max(1, thick * unit * 0.42);
          const G = gap * unit + (Number(spread) || 0);
          bar(cx - G - L, cy - T / 2, L, T, alpha);
          bar(cx + G, cy - T / 2, L, T, alpha);
          bar(cx - T / 2, cy - G - L, T, L, alpha);
          bar(cx - T / 2, cy + G, T, L, alpha);
        };
        arms("0", map["0b"] !== "0");
        arms("1", map["1b"] === "1");
        if (map.d === "1") {
          const size = Math.max(1, (Number(map.z) || 2) * unit * 0.42);
          bar(cx - size / 2, cy - size / 2, size, size, fade(map.a, 1));
        }
        if (spread > 0) {
          ctx.globalAlpha = 0.45;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, 8 + spread * 1.7, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      function flairCard(item) {
        const card = el("article", "collect-card");
        if (item.anim || item.icon) {
          const img = document.createElement("img");
          img.alt = "";
          img.src = item.anim || item.icon;
          card.append(img);
        }
        card.append(el("div", "meta", item.slot || item.kind || ""));
        card.append(el("b", null, item.name || item.kind || "Equipped"));
        return card;
      }
      async function equipPiece(body) {
        const data = await (await fetch("/api/loadout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
        if (data.error && !(data.guns || []).length) return data.error;
        await loadLoadout("force");
        return "";
      }
      function confirmEquip(button, run) {
        button.addEventListener("click", async (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (button.dataset.busy === "1") return;
          const label = button.querySelector("b");
          if (button.dataset.arm !== "1") {
            button.dataset.arm = "1";
            if (label) {
              button.dataset.prev = label.textContent;
              label.textContent = "Confirm";
            }
            return;
          }
          button.dataset.arm = "";
          button.dataset.busy = "1";
          try { await run(); }
          finally {
            button.dataset.busy = "";
            if (label && button.isConnected && button.dataset.prev) label.textContent = button.dataset.prev;
          }
        });
      }
      async function openWardrobe(gun) {
        const panel = document.getElementById("armory");
        if (!panel) return;
        document.querySelectorAll(".weapon").forEach((node) => node.classList.toggle("on", node.dataset.id === gun.id));
        panel.replaceChildren(el("h2", null, gun.name || "Weapon"), el("div", "empty", "Loading skins you own…"));
        try {
          const data = await (await fetch("/api/loadout?weapon=" + encodeURIComponent(gun.id || ""), { cache: "no-store" })).json();
          panel.replaceChildren(el("h2", null, (gun.name || "Weapon") + " · skins you own"));
          if (data.error) panel.append(el("div", "empty", data.error));
          const skins = el("div", "rail");
          for (const skin of data.skins || []) {
            const pick = el("button", "skin weapon");
            pick.type = "button";
            if (skin.icon) {
              const img = document.createElement("img");
              img.className = "gun";
              img.alt = "";
              img.src = skin.icon;
              pick.append(img);
            }
            pick.append(el("b", null, skin.name || "Skin"));
            confirmEquip(pick, async () => {
              panel.append(el("div", "sub", "Saving…"));
              const err = await equipPiece({ weapon: gun.id, skin: skin.id, level: skin.level });
              if (err) panel.append(el("div", "empty", err));
            });
            skins.append(pick);
          }
          panel.append(scroller(skins));
          if ((data.buddies || []).length) {
            panel.append(el("h2", null, "Buddies"));
            const row = el("div", "rail");
            for (const buddy of data.buddies) {
              const button = el("button", "buddy-pick weapon");
              button.type = "button";
              if (buddy.icon) {
                const img = document.createElement("img");
                img.className = "gun";
                img.alt = "";
                img.src = buddy.icon;
                button.append(img);
              }
              button.append(el("b", null, buddy.name || "Buddy"));
              confirmEquip(button, async () => { await equipPiece({ weapon: gun.id, buddy: buddy.id, instance: buddy.instance }); });
              row.append(button);
            }
            panel.append(scroller(row));
          }
          filterCollection();
        } catch {
          panel.replaceChildren(el("div", "empty", "Couldn't open this weapon."));
        }
      }
      function scroller(row) {
        const wrap = el("div", "scroller");
        const prev = el("button", "nudge", "‹");
        const next = el("button", "nudge", "›");
        prev.type = "button";
        next.type = "button";
        prev.setAttribute("aria-label", "Scroll left");
        next.setAttribute("aria-label", "Scroll right");
        const glide = () => (motionReduced() ? "auto" : "smooth");
        prev.onclick = (event) => { event.preventDefault(); event.stopPropagation(); row.scrollBy({ left: -280, behavior: glide() }); };
        next.onclick = (event) => { event.preventDefault(); event.stopPropagation(); row.scrollBy({ left: 280, behavior: glide() }); };
        wrap.append(prev, row, next);
        return wrap;
      }
      function trackShadeLight(event) {
        if (!document.body.classList.contains("fx") || document.body.classList.contains("no-glow")) return;
        document.body.style.setProperty("--cx", event.clientX + "px");
        document.body.style.setProperty("--cy", event.clientY + "px");
        // Spotlight inside hovered cards: the card's own sheen follows the cursor.
        const card = event.target && event.target.closest ? event.target.closest(".skin, .duo-person") : null;
        if (card) {
          const box = card.getBoundingClientRect();
          if (box.width > 0 && box.height > 0) {
            card.style.setProperty("--mx", Math.round(((event.clientX - box.left) / box.width) * 100) + "%");
            card.style.setProperty("--my", Math.round(((event.clientY - box.top) / box.height) * 100) + "%");
          }
        }
      }
      function motionReduced() {
        return document.body.dataset.motion === "still" ||
          (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      }
      function syncMotionMedia() {
        const reduced = motionReduced();
        document.querySelectorAll("video.gun").forEach((video) => {
          video.loop = !reduced;
          video.autoplay = !reduced;
          if (reduced) video.pause();
          else if (video.paused) video.play().catch(() => {});
        });
      }
      function startShade() {
        const canvas = document.getElementById("shade");
        if (canvas) canvas.dataset.live = "";
      }
      function attachRim(stage, img) {
        const draw = () => {
          if (!document.body.classList.contains("fx") || stage.querySelector("canvas.rim") || !img.naturalWidth) return;
          const w = 320;
          const h = 180;
          const src = document.createElement("canvas");
          src.width = w;
          src.height = h;
          const sx = src.getContext("2d", { willReadFrequently: true });
          if (!sx) return;
          sx.drawImage(img, 0, 0, w, h);
          let pixels;
          try { pixels = sx.getImageData(0, 0, w, h); } catch { return; }
          const out = sx.createImageData(w, h);
          const d = pixels.data;
          const o = out.data;
          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const i = (y * w + x) * 4;
              const a = d[i + 3];
              const edge = Math.abs(a - d[i - 4 + 3]) + Math.abs(a - d[i + 4 + 3]) + Math.abs(a - d[((y - 1) * w + x) * 4 + 3]) + Math.abs(a - d[((y + 1) * w + x) * 4 + 3]);
              if (edge > 40 && a > 12) {
                o[i] = 255; o[i + 1] = 214; o[i + 2] = 232; o[i + 3] = Math.min(210, edge);
              }
            }
          }
          const rim = document.createElement("canvas");
          rim.className = "rim";
          rim.width = w;
          rim.height = h;
          rim.getContext("2d").putImageData(out, 0, 0);
          stage.append(rim);
        };
        if (img.complete) draw();
        else img.addEventListener("load", draw, { once: true });
      }
      function gunMedia(gun) {
        const stage = el("div", "turntable");
        if (gun.anim) {
          const vid = document.createElement("video");
          vid.className = "gun";
          vid.src = gun.anim;
          vid.muted = true;
          vid.loop = !motionReduced();
          vid.autoplay = !motionReduced();
          vid.playsInline = true;
          vid.onerror = () => {
            const img = document.createElement("img");
            img.className = "gun";
            img.alt = "";
            img.src = gun.icon || "";
            vid.replaceWith(img);
            attachRim(stage, img);
          };
          stage.append(vid);
          return stage;
        }
        const img = document.createElement("img");
        img.className = "gun";
        img.alt = "";
        img.src = gun.icon || "";
        stage.append(img);
        attachRim(stage, img);
        return stage;
      }
      let expressionSlot = 0;
      async function fillExpressions() {
        const root = document.getElementById("expressions");
        if (!root) return;
        root.replaceChildren(el("h2", null, "Sprays and flex"), el("div", "empty", "Loading what you own…"));
        try {
          const data = await (await fetch("/api/loadout?weapon=flair", { cache: "no-store" })).json();
          root.replaceChildren(el("h2", null, "Sprays and flex"));
          if (data.error) root.append(el("div", "empty", data.error));
          const note = el("div", "sub", "Pick a slot, then a spray or flex.");
          root.append(note);
          const slots = el("div", "rail");
          (data.slots || []).forEach((item, index) => {
            const button = el("button", "flair-pick");
            button.type = "button";
            if (item.icon) {
              const img = document.createElement("img");
              img.alt = "";
              img.src = item.icon;
              button.append(img);
            }
            button.append(el("b", null, "Slot " + (index + 1)));
            if (index === expressionSlot) button.style.outline = "2px solid var(--accent)";
            button.onclick = () => { expressionSlot = index; fillExpressions(); };
            slots.append(button);
          });
          if (!slots.childElementCount) slots.append(el("div", "empty", "No expression slots on this loadout."));
          root.append(scroller(slots));
          const paint = (title, rows, kind) => {
            root.append(el("h2", null, title));
            const rail = el("div", "rail");
            if (!rows.length) rail.append(el("div", "empty", "None owned."));
            for (const item of rows) {
              const button = el("button", "flair-pick weapon");
              button.type = "button";
              if (item.icon) {
                const img = document.createElement("img");
                img.className = "gun";
                img.alt = "";
                img.src = item.icon;
                button.append(img);
              }
              button.append(el("b", null, item.name || kind));
              confirmEquip(button, async () => {
                note.textContent = "Saving " + (item.name || kind) + "…";
                const err = await equipPiece({ kind, skin: item.id, slot: expressionSlot, type: item.type || "" });
                note.textContent = err || "Saved to slot " + (expressionSlot + 1) + ".";
              });
              rail.append(button);
            }
            root.append(scroller(rail));
          };
          paint("Your sprays", data.sprays || [], "spray");
          paint("Your flex", data.flex || [], "flex");
          filterCollection();
        } catch {
          root.replaceChildren(el("div", "empty", "Couldn't load sprays and flex."));
        }
      }
      function crosshairCard(item, onDelete) {
        const card = el("article", "xh-card" + (item.current ? " current" : ""));
        const canvas = document.createElement("canvas");
        canvas.width = 320;
        canvas.height = 320;
        paintCrosshair(canvas, item.code);
        card.append(canvas);
        const label = item.current ? "Using · " + (item.name || "Current") : (item.name || "Crosshair");
        card.append(el("b", null, label));
        card.append(el("code", null, item.code));
        const buttons = el("div", "add");
        const copyBtn = el("button", "tiny", "Copy");
        copyBtn.type = "button";
        copyBtn.onclick = async () => {
          try { await navigator.clipboard.writeText(item.code); copyBtn.textContent = "Copied"; tone(700, 0.05); }
          catch { copyBtn.textContent = "Copy failed"; }
        };
        buttons.append(copyBtn);
        if (onDelete) {
          const remove = el("button", "tiny", "Delete");
          remove.type = "button";
          remove.onclick = onDelete;
          buttons.append(remove);
        }
        card.append(buttons);
        return card;
      }
      function drawXH() {
        const list = loadXH();
        const root = document.getElementById("crosshairs");
        if (!root) return;
        root.replaceChildren();
        if (!list.length) root.append(el("div", "empty", "Nothing saved yet. Paste a code and import it."));
        list.forEach((item, index) => {
          root.append(crosshairCard(item, () => {
            const next = loadXH();
            next.splice(index, 1);
            localStorage.setItem(XH_KEY, JSON.stringify(next));
            drawXH();
          }));
        });
      }
      document.getElementById("xh-form").onsubmit = (event) => {
        event.preventDefault();
        const name = document.getElementById("xh-name").value.trim() || "Crosshair";
        const code = document.getElementById("xh-code").value.trim();
        if (!code) return;
        const next = loadXH();
        next.push({ name, code });
        localStorage.setItem(XH_KEY, JSON.stringify(next));
        document.getElementById("xh-code").value = "";
        drawXH();
        tone(640, 0.06);
      };
      const preview = document.getElementById("xh-preview");
      const previewCode = document.getElementById("xh-code");
      const paintPreview = () => paintCrosshair(preview, previewCode.value.trim() || "0;P;c;5;h;0;0l;4;0o;2;0a;1;0f;0;1b;0");
      previewCode.oninput = paintPreview;
      paintPreview();
      document.getElementById("xh-export").onclick = async () => {
        const text = loadXH().map((item) => (item.name || "Crosshair") + "\n" + item.code).join("\n\n");
        const button = document.getElementById("xh-export");
        if (!text) { button.textContent = "Nothing saved"; return; }
        try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; }
        catch { button.textContent = "Copy failed"; }
      };
      const PRO_HAIRS = [
        ["TenZ", "0;P;c;5;h;0;0l;4;0o;2;0a;1;1b;0"],
        ["ZmjjKK", "0;s;1;P;c;7;u;000000FF;h;0;0l;3;0v;3;0g;1;0o;2;0a;1;0f;0;1b;0;S;c;0;s;1.2;o;1"],
        ["aspas", "0;s;1;P;c;5;o;1;0l;4;0v;3;0g;1;0o;0;0a;1;0f;0;1b;0;S;c;0;s;1.2;o;1"],
        ["yay", "0;s;1;P;o;1;d;1;z;1;0b;0;1b;0;S;o;1"],
        ["Demon1", "0;s;1;P;o;1;d;1;m;1;0b;0;1b;0"],
        ["Leo", "0;P;h;0;0l;3;0o;0;0a;1;0f;0;1b;0"],
        ["Derke", "0;P;c;8;b;1;t;1;o;1;z;2;a;1;0t;2;0l;6;0v;6;0o;3;0a;0.8;0s;1;0e;1;1t;2;1l;2;1v;2;1o;10;1a;0.35;1s;1;1e;1;u;FFFFFF;d;1;h;1;0g;0;1g;0;0f;0;1f;1;0m;0;1m;1;0b;0;1b;0;m;0"],
        ["Boaster", "0;s;1;P;c;1;o;1;d;1;0l;0;0o;2;0a;1;0f;0;1b;0;S;c;1;o;1"],
        ["Chronicle", "0;P;c;7;o;1;f;0;0t;1;0l;3;0v;3;0g;1;0o;2;0a;1;0f;0;1b;0"],
        ["Less", "0;s;1;P;c;8;u;000000FF;h;0;b;1;f;0;0l;4;0o;0;0a;1;0f;0;1b;0"]
      ];
      const proBtn = document.getElementById("xh-pros");
      if (proBtn) proBtn.onclick = () => {
        const next = loadXH();
        const have = new Set(next.map((item) => item.code));
        for (const [name, code] of PRO_HAIRS) if (!have.has(code)) next.push({ name, code });
        localStorage.setItem(XH_KEY, JSON.stringify(next.slice(0, 40)));
        drawXH();
        proBtn.textContent = "Added";
        setTimeout(() => { proBtn.textContent = "Add 10 pro codes"; }, 900);
      };
      drawXH();

      try {
        const THEMES = {
          Valvet: { bg: "#10080d", panel: "#1b1218", accent: "#ff5fa2", you: "#c9a6ff", enemy: "#ff5fa2" },
          Ice: { bg: "#0c1118", panel: "#141b26", accent: "#7ec8ff", you: "#7ec8ff", enemy: "#ff7a9c" },
          Gold: { bg: "#12100c", panel: "#1c1914", accent: "#e2b657", you: "#e2b657", enemy: "#e07a5f" },
          Night: { bg: "#101012", panel: "#18181c", accent: "#f4f4f6", you: "#9ad0ff", enemy: "#ff8aa0" },
          Mint: { bg: "#071410", panel: "#10201a", accent: "#3dce9a", you: "#9dffc3", enemy: "#ff7a9c" },
          Blood: { bg: "#14080c", panel: "#241016", accent: "#ff3355", you: "#ffb3c0", enemy: "#ff5fa2" },
          Violet: { bg: "#0e0a16", panel: "#1a1428", accent: "#b388ff", you: "#d4c2ff", enemy: "#ff7ad9" },
          Ember: { bg: "#140e0a", panel: "#24180f", accent: "#ff8a3d", you: "#ffd0a8", enemy: "#ff5f7a" },
          "VCT Red": { bg: "#0f0709", panel: "#1e0e12", accent: "#ff2e4d", you: "#ff9aa8", enemy: "#ff5fa2" },
          Sunset: { bg: "#120c10", panel: "#22141c", accent: "#ff8f5e", you: "#ffc6a6", enemy: "#ff6d8f" },
          Ocean: { bg: "#07111a", panel: "#0e1d2b", accent: "#2fa8ff", you: "#9fd8ff", enemy: "#ff7a9c" },
          Forest: { bg: "#08120d", panel: "#10211a", accent: "#4cc27a", you: "#a6e8c0", enemy: "#ff8f7a" },
          Sakura: { bg: "#130b12", panel: "#241524", accent: "#ff9ecb", you: "#ffd1e6", enemy: "#a99bff" },
          Mono: { bg: "#0d0d0f", panel: "#19191d", accent: "#e8e8ee", you: "#c4c4d0", enemy: "#ff8aa0" },
        };
        const THEME_KEY = "valvet-colours";
        let theme = { ...THEMES.Valvet };
        try { const saved = JSON.parse(localStorage.getItem(THEME_KEY) || "null"); if (saved && saved.bg) theme = saved; } catch {}
        function applyTheme(next) {
          const root = document.documentElement.style;
          root.setProperty("--bg", next.bg);
          root.setProperty("--panel", next.panel);
          root.setProperty("--accent", next.accent);
          root.setProperty("--you", next.you);
          root.setProperty("--enemy", next.enemy);
          // Don't pin an inline background: it would outrank the stylesheet
          // (body.glass, body.fx shaders). The colour already lives in --bg.
          if (!document.body.classList.contains("custom-bg")) document.body.style.removeProperty("background");
          if (window.valvetChrome) valvetChrome(next.bg, next.accent);
        }
        applyTheme(theme);
        const motion = document.getElementById("set-motion");
        const corners = document.getElementById("set-corners");
        const cats = document.getElementById("set-cats");
        const applyShape = () => {
          const motionValue = (motion && motion.value) || localStorage.getItem("valvet-motion") || "full";
          const cornerValue = (corners && corners.value) || localStorage.getItem("valvet-corners") || "soft";
          document.body.dataset.motion = motionValue;
          document.body.dataset.corners = cornerValue;
          syncMotionMedia();
          document.body.classList.toggle("no-cats", !!(cats && !cats.checked));
          markThemes();
        };
        function markThemes() {
          const motionValue = document.body.dataset.motion || localStorage.getItem("valvet-motion") || "full";
          const cornerValue = document.body.dataset.corners || localStorage.getItem("valvet-corners") || "soft";
          document.querySelectorAll("#sample-shape [data-corners]").forEach((btn) => btn.classList.toggle("on", btn.dataset.corners === cornerValue));
          document.querySelectorAll("#sample-shape [data-motion]").forEach((btn) => btn.classList.toggle("on", btn.dataset.motion === motionValue));
          document.querySelectorAll("#swatches .theme-chip, #sample-swatches .theme-chip").forEach((chip) => {
            const label = ((chip.querySelector("span") || {}).textContent) || "";
            const preset = THEMES[label];
            chip.classList.toggle("on", !!(preset && preset.bg === theme.bg && preset.accent === theme.accent));
          });
          const sampleGlass = document.getElementById("sample-glass");
          const glassBox = document.getElementById("set-glass");
          if (sampleGlass && glassBox) sampleGlass.checked = !!glassBox.checked;
        }
        if (motion) {
          motion.value = localStorage.getItem("valvet-motion") || "full";
          motion.onchange = () => { localStorage.setItem("valvet-motion", motion.value); applyShape(); };
        }
        if (corners) {
          corners.value = localStorage.getItem("valvet-corners") || "soft";
          corners.onchange = () => { localStorage.setItem("valvet-corners", corners.value); applyShape(); };
        }
        if (cats) {
          cats.checked = localStorage.getItem("valvet-cats") !== "off";
          cats.onchange = () => { localStorage.setItem("valvet-cats", cats.checked ? "on" : "off"); applyShape(); };
        }
        applyShape();
        const sound = document.getElementById("set-sound");
        const chime = document.getElementById("set-chime");
        const join = document.getElementById("set-join");
        const pop = document.getElementById("set-pop");
        const night = document.getElementById("set-night");
        const compact = document.getElementById("set-compact");
        const volume = document.getElementById("set-volume");
        const volumeN = document.getElementById("set-volume-n");
        const resultVolumeInput = document.getElementById("set-result-volume");
        const resultVolumeN = document.getElementById("set-result-volume-n");
        const pack = document.getElementById("set-pack");
        const discord = document.getElementById("set-discord");
        const discordURLInput = document.getElementById("set-discord-url");
        const discordLive = document.getElementById("set-discord-live");
        const discordEnd = document.getElementById("set-discord-end");
        const discordWatch = document.getElementById("set-discord-watch");
        const discordStatus = document.getElementById("set-discord-status");
        const discordRounds = document.getElementById("set-discord-rounds");
        const discordUnfriend = document.getElementById("set-discord-unfriend");
        const discordApp = document.getElementById("set-discord-app");
        sound.checked = localStorage.getItem("valvet-sound") !== "off";
        chime.checked = localStorage.getItem("valvet-chime") === "on";
        join.checked = localStorage.getItem("valvet-join") === "on";
        pop.checked = localStorage.getItem("valvet-pop") === "on";
        night.checked = localStorage.getItem("valvet-night") === "on";
        const wishNote = document.getElementById("set-wish-note");
        if (wishNote) {
          wishNote.checked = localStorage.getItem("valvet-wish-note") === "on";
          wishNote.onchange = () => {
            localStorage.setItem("valvet-wish-note", wishNote.checked ? "on" : "off");
            if (wishNote.checked) localStorage.removeItem("valvet-wish-sig");
          };
        }
        compact.checked = localStorage.getItem("valvet-compact") === "on";
        volume.value = localStorage.getItem("valvet-volume") || "15";
        volumeN.textContent = volume.value + "%";
        if (resultVolumeInput && resultVolumeN) {
          resultVolumeInput.value = localStorage.getItem("valvet-result-volume") || "40";
          resultVolumeN.textContent = resultVolumeInput.value + "%";
        }
        const savedPack = localStorage.getItem("valvet-soundpack") || "soft";
        pack.value = SOUND_PACKS[savedPack] || savedPack === "custom" ? savedPack : "soft";
        discord.checked = localStorage.getItem("valvet-discord") === "on";
        discordURLInput.value = localStorage.getItem("valvet-discord-url") || "";
        discordApp.value = localStorage.getItem("valvet-discord-app") || "";
        discordStatus.checked = localStorage.getItem("valvet-discord-status") !== "off";
        discordRounds.checked = localStorage.getItem("valvet-discord-rounds") !== "off";
        discordUnfriend.checked = localStorage.getItem("valvet-discord-unfriend") !== "off";
        discordLive.checked = localStorage.getItem("valvet-discord-live") === "on";
        discordEnd.checked = localStorage.getItem("valvet-discord-end") === "on";
        discordWatch.checked = localStorage.getItem("valvet-discord-watch") !== "off";
        document.body.classList.toggle("compact", compact.checked);
        const glass = document.getElementById("set-glass");
        const fx = document.getElementById("set-fx");
        const glow = document.getElementById("set-fx-glow");
        const syncLook = () => {
          document.body.classList.toggle("glass", !!(glass && glass.checked));
          document.body.classList.toggle("fx", !!(fx && fx.checked));
          document.body.classList.toggle("no-glow", !!(glow && !glow.checked));
          startShade();
          if (document.body.classList.contains("fx")) {
            document.addEventListener("pointermove", trackShadeLight);
          }
          markThemes();
        };
        if (glass) {
          glass.checked = localStorage.getItem("valvet-glass") === "on";
          glass.onchange = () => {
            localStorage.setItem("valvet-glass", glass.checked ? "on" : "off");
            syncLook();
          };
        }
        if (fx) {
          fx.checked = localStorage.getItem("valvet-fx") === "on";
          fx.onchange = () => {
            localStorage.setItem("valvet-fx", fx.checked ? "on" : "off");
            syncLook();
          };
        }
        if (glow) {
          glow.checked = localStorage.getItem("valvet-fx-glow") !== "off";
          glow.onchange = () => {
            localStorage.setItem("valvet-fx-glow", glow.checked ? "on" : "off");
            syncLook();
          };
        }
        syncLook();
        const minimal = document.getElementById("set-minimal");
        const paintLiveOnlyBar = () => {
          const on = document.body.classList.contains("minimal");
          const bar = document.getElementById("live-only-bar");
          if (!bar) return;
          bar.hidden = !on;
          if (!on) return;
          bar.replaceChildren();
          const text = el("span", null, "Live only is on. Only the Live page is shown. Turn it off here or in Settings.");
          const offBtn = el("button", "tiny", "Turn off");
          offBtn.type = "button";
          offBtn.onclick = () => {
            localStorage.setItem("valvet-minimal", "off");
            const box = document.getElementById("set-minimal");
            if (box) box.checked = false;
            rememberPrefs();
            document.body.classList.remove("minimal");
            bar.hidden = true;
            applyMinimal(false);
            announce("Live only is off");
          };
          bar.append(text, offBtn);
        };
        const applyMinimal = (on) => {
          document.body.classList.toggle("minimal", !!on);
          paintLiveOnlyBar();
          if (on && tab !== "live") setTab("live");
        };
        if (minimal) {
          minimal.checked = localStorage.getItem("valvet-minimal") === "on";
          minimal.onchange = () => {
            localStorage.setItem("valvet-minimal", minimal.checked ? "on" : "off");
            rememberPrefs();
            applyMinimal(minimal.checked);
          };
          if (minimal.checked) applyMinimal(true);
        }
        const gmail = document.getElementById("set-gmail");
        if (gmail) {
          gmail.value = localStorage.getItem("valvet-gmail") || "";
          gmail.addEventListener("change", () => {
            localStorage.setItem("valvet-gmail", gmail.value.trim());
            rememberPrefs();
          });
        }
        const gmailSend = document.getElementById("set-gmail-send");
        if (gmailSend) gmailSend.onclick = () => {
          const email = gmail ? gmail.value.trim() : "";
          if (email) localStorage.setItem("valvet-gmail", email);
          rememberPrefs();
          const bag = {};
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && (key.startsWith("valvet-") || key.startsWith("valvet-"))) bag[key] = localStorage.getItem(key) || "";
          }
          const text = JSON.stringify(bag);
          if (text.length > 1500) {
            const link = document.createElement("a");
            link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
            link.download = "valvet-backup.json";
            link.click();
          }
          const note = text.length > 1500 ? "Attach valvet-backup.json from your downloads. That file is the Valvet backup." : text;
          const url = "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(email) + "&su=" + encodeURIComponent("Valvet backup") + "&body=" + encodeURIComponent(note);
          fetch("/api/open?url=" + encodeURIComponent(url)).catch(() => {});
        };
        const notesButton = document.getElementById("app-notes");
        if (notesButton) notesButton.onclick = () => {
          const box = document.getElementById("matchbox");
          document.getElementById("sheet-kicker").textContent = "Versions";
          document.getElementById("sheet-title").textContent = "App notes";
          const body = document.getElementById("sheet-body");
          body.replaceChildren();
          const seenVer = localStorage.getItem("valvet-notes-seen") || "";
          const newer = (a, b) => {
            const pa = String(a || "").split(".").map(Number);
            const pb = String(b || "").split(".").map(Number);
            for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
              const x = pa[i] || 0, y = pb[i] || 0;
              if (x !== y) return x > y;
            }
            return false;
          };
          for (const note of visibleNotes()) {
            const card = el("article", "note-card");
            const fresh = seenVer && note.ver !== seenVer && newer(note.ver, seenVer);
            if (fresh) card.classList.add("new");
            const head = el("header");
            head.append(el("h3", null, note.title || "Valvet"));
            const ver = el("span", "note-ver", note.ver);
            if (fresh) ver.append(el("i", "note-new", "new"));
            head.append(ver);
            card.append(head);
            const list = el("ul");
            for (const line of note.lines) list.append(el("li", null, line));
            card.append(list);
            body.append(card);
          }
          if (typeof NOTES_VER === "string" && /^\d+\.\d+/.test(NOTES_VER)) localStorage.setItem("valvet-notes-seen", NOTES_VER);
          if (box) box.classList.add("notes");
          box.hidden = false;
        };
        document.addEventListener("pointermove", (event) => {
          const card = event.target.closest && event.target.closest(".skin, .duo-person");
          if (!card) return;
          const box = card.getBoundingClientRect();
          if (!box.width || !box.height) return;
          card.style.setProperty("--mx", ((event.clientX - box.left) / box.width * 100) + "%");
          card.style.setProperty("--my", ((event.clientY - box.top) / box.height * 100) + "%");
        });
        const nick = document.getElementById("set-nick");
        const looking = document.getElementById("set-looking");
        if (nick) {
          nick.value = localStorage.getItem("valvet-nick") || "";
          nick.onchange = () => localStorage.setItem("valvet-nick", nick.value.trim());
        }
        if (looking) {
          looking.checked = localStorage.getItem("valvet-looking") === "on";
          looking.onchange = () => {
            if (looking.checked) {
              const mins = Number((document.getElementById("look-for") || {}).value || 0);
              if (mins) localStorage.setItem("valvet-until", String(Date.now() + mins * 60000));
              else localStorage.removeItem("valvet-until");
            } else localStorage.removeItem("valvet-until");
            localStorage.setItem("valvet-looking", looking.checked ? "on" : "off");
            rememberPrefs();
            pushRoom(lookingOn());
            paintLooking();
          };
        }
        sound.onchange = () => localStorage.setItem("valvet-sound", sound.checked ? "on" : "off");
        chime.onchange = () => localStorage.setItem("valvet-chime", chime.checked ? "on" : "off");
        join.onchange = () => localStorage.setItem("valvet-join", join.checked ? "on" : "off");
        pop.onchange = () => localStorage.setItem("valvet-pop", pop.checked ? "on" : "off");
        night.onchange = () => localStorage.setItem("valvet-night", night.checked ? "on" : "off");
        const quietFrom = document.getElementById("set-quiet-from");
        const quietTo = document.getElementById("set-quiet-to");
        let activeSoundMenu = null;
        const closeSoundMenu = (restoreFocus) => {
          if (!activeSoundMenu) return;
          const current = activeSoundMenu;
          activeSoundMenu = null;
          document.removeEventListener("mousedown", current.onOutside, true);
          document.removeEventListener("keydown", current.onKeydown, true);
          current.trigger.setAttribute("aria-expanded", "false");
          current.menu.remove();
          if (restoreFocus) current.trigger.focus();
        };
        const showSoundMenu = (trigger, menu) => {
          closeSoundMenu(false);
          const onOutside = (event) => {
            if (event.target === trigger || trigger.contains(event.target) || menu.contains(event.target)) return;
            closeSoundMenu(false);
          };
          const onKeydown = (event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            closeSoundMenu(true);
          };
          menu.addEventListener("keydown", (event) => {
            if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
            const options = [...menu.querySelectorAll('[role="option"]')];
            if (!options.length) return;
            const index = options.indexOf(document.activeElement);
            const next = event.key === "Home" ? 0
              : event.key === "End" ? options.length - 1
                : (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
            event.preventDefault();
            options[next].focus();
          });
          activeSoundMenu = { trigger, menu, onOutside, onKeydown };
          document.body.append(menu);
          document.addEventListener("mousedown", onOutside, true);
          document.addEventListener("keydown", onKeydown, true);
          trigger.setAttribute("aria-expanded", "true");
          const selected = menu.querySelector('[aria-selected="true"]') || menu.querySelector("button");
          if (selected) selected.focus();
        };
        if (quietFrom && quietTo) {
          const dressTime = (input) => {
            if (!input || input.dataset.dressed) return;
            input.dataset.dressed = "1";
            const wrap = document.createElement("span");
            wrap.className = "time-field";
            const text = document.createElement("input");
            text.id = input.id + "-text";
            text.type = "text";
            text.inputMode = "numeric";
            text.placeholder = "00:00";
            text.maxLength = 5;
            text.spellcheck = false;
            text.autocomplete = "off";
            text.value = input.value || "";
            const open = document.createElement("button");
            open.type = "button";
            open.className = "time-open";
            open.textContent = "▾";
            open.setAttribute("aria-label", input.id === "set-quiet-from" ? "Choose quiet hours start time" : "Choose quiet hours end time");
            open.setAttribute("aria-haspopup", "listbox");
            open.setAttribute("aria-expanded", "false");
            const commit = (value) => {
              const bits = String(value || "").trim().match(/^(\d{1,2}):(\d{2})$/);
              const next = bits ? String(Math.min(23, Number(bits[1]))).padStart(2, "0") + ":" + String(Math.min(59, Number(bits[2]))).padStart(2, "0") : "";
              text.value = next;
              input.value = next;
              input.dispatchEvent(new Event("change"));
            };
            text.addEventListener("keydown", (event) => {
              if (event.key === "Backspace" && text.selectionStart === text.selectionEnd) {
                const at = text.selectionStart || 0;
                if (at > 0 && text.value[at - 1] === ":") {
                  event.preventDefault();
                  const digits = (text.value.slice(0, at - 1) + text.value.slice(at)).replace(/\D/g, "").slice(0, -1);
                  text.value = digits.length > 2 ? digits.slice(0, 2) + ":" + digits.slice(2) : digits;
                  text.setSelectionRange(text.value.length, text.value.length);
                }
              }
              if (event.key === "Enter") { event.preventDefault(); commit(text.value); text.blur(); }
            });
            text.addEventListener("input", () => {
              const digits = text.value.replace(/\D/g, "").slice(0, 4);
              const next = digits.length >= 2 ? digits.slice(0, 2) + ":" + digits.slice(2) : digits;
              if (text.value !== next) {
                text.value = next;
                text.setSelectionRange(next.length, next.length);
              }
            });
            text.addEventListener("blur", () => commit(text.value));
            open.onclick = (event) => {
              event.preventDefault();
              if (activeSoundMenu && activeSoundMenu.trigger === open) {
                closeSoundMenu(false);
                return;
              }
              const menu = document.createElement("div");
              menu.className = "sound-menu";
              menu.setAttribute("role", "listbox");
              menu.setAttribute("aria-label", input.id === "set-quiet-from" ? "Quiet hours start time" : "Quiet hours end time");
              const rect = wrap.getBoundingClientRect();
              menu.style.left = Math.max(8, rect.left) + "px";
              menu.style.top = Math.min(window.innerHeight - 12, rect.bottom + 4) + "px";
              menu.style.width = Math.max(140, rect.width) + "px";
              menu.style.maxHeight = "240px";
              for (let hour = 0; hour < 24; hour++) {
                for (const minute of [0, 30]) {
                  const value = String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
                  const row = document.createElement("button");
                  row.type = "button";
                  row.setAttribute("role", "option");
                  row.textContent = value;
                  row.setAttribute("aria-selected", value === text.value ? "true" : "false");
                  if (value === text.value) row.classList.add("on");
                  row.addEventListener("click", (click) => {
                    click.preventDefault();
                    commit(value);
                    closeSoundMenu(true);
                  });
                  menu.append(row);
                }
              }
              showSoundMenu(open, menu);
            };
            input.hidden = true;
            input.parentNode.insertBefore(wrap, input);
            wrap.append(text, open, input);
          };
          quietFrom.value = localStorage.getItem("valvet-quiet-from") || "";
          quietTo.value = localStorage.getItem("valvet-quiet-to") || "";
          dressTime(quietFrom);
          dressTime(quietTo);
          const saveQuiet = () => {
            localStorage.setItem("valvet-quiet-from", quietFrom.value || "");
            localStorage.setItem("valvet-quiet-to", quietTo.value || "");
          };
          quietFrom.onchange = saveQuiet;
          quietTo.onchange = saveQuiet;
        }
        let volumeTimer = 0;
        volume.oninput = () => {
          localStorage.setItem("valvet-volume", volume.value);
          volumeN.textContent = volume.value + "%";
          clearTimeout(volumeTimer);
          volumeTimer = setTimeout(() => playPack(true), 140);
        };
        if (resultVolumeInput && resultVolumeN) {
          let resultTimer = 0;
          resultVolumeInput.oninput = () => {
            localStorage.setItem("valvet-result-volume", resultVolumeInput.value);
            resultVolumeN.textContent = resultVolumeInput.value + "%";
            clearTimeout(resultTimer);
            resultTimer = setTimeout(() => playResult("win", true), 140);
          };
        }
        function hearSelect(node, play) {
          if (!node || node.dataset.hear === "1") return;
          node.dataset.hear = "1";
          let heard = 0;
          const once = () => {
            const now = Date.now();
            if (now - heard < 280) return;
            heard = now;
            play();
          };
          if (typeof play === "function") node.addEventListener("change", once);
          node.setAttribute("aria-haspopup", "listbox");
          node.setAttribute("aria-expanded", "false");
          const toggleMenu = () => {
            if (activeSoundMenu && activeSoundMenu.trigger === node) {
              closeSoundMenu(false);
              return;
            }
            const menu = document.createElement("div");
            menu.className = "sound-menu";
            menu.setAttribute("role", "listbox");
            menu.setAttribute("aria-label", node.getAttribute("aria-label") || "Choose an option");
            const rect = node.getBoundingClientRect();
            menu.style.left = Math.max(8, rect.left) + "px";
            menu.style.top = Math.min(window.innerHeight - 12, rect.bottom + 4) + "px";
            menu.style.width = Math.max(180, rect.width) + "px";
            menu.style.maxHeight = Math.max(140, window.innerHeight - rect.bottom - 16) + "px";
            for (const option of [...node.options]) {
              if (!option.value && option.hidden) continue;
              const row = document.createElement("button");
              row.type = "button";
              row.setAttribute("role", "option");
              row.textContent = option.textContent;
              row.setAttribute("aria-selected", option.value === node.value ? "true" : "false");
              if (option.value === node.value) row.classList.add("on");
              row.addEventListener("click", (click) => {
                click.preventDefault();
                node.value = option.value;
                node.dispatchEvent(new Event("change"));
                closeSoundMenu(true);
              });
              menu.append(row);
            }
            showSoundMenu(node, menu);
          };
          node.addEventListener("mousedown", (event) => {
            if (event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            node.focus();
            toggleMenu();
          });
          node.addEventListener("keydown", (event) => {
            if (!["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key)) return;
            event.preventDefault();
            toggleMenu();
          });
        }
        hearSelect(pack, () => { localStorage.setItem("valvet-soundpack", pack.value); playPack(true); });
        const winPick = document.getElementById("set-win");
        const lossPick = document.getElementById("set-loss");
        if (winPick) {
          winPick.value = localStorage.getItem("valvet-win") || "gg";
          hearSelect(winPick, () => { localStorage.setItem("valvet-win", winPick.value); playResult("win", true); });
        }
        if (lossPick) {
          lossPick.value = localStorage.getItem("valvet-loss") || "sad";
          hearSelect(lossPick, () => { localStorage.setItem("valvet-loss", lossPick.value); playResult("loss", true); });
        }
        const bindFile = (id, kind, after) => {
          const input = document.getElementById(id);
          if (!input) return;
          if (!input.dataset.dressed) {
            input.dataset.dressed = "1";
            const wrap = document.createElement("span");
            wrap.className = "file-field";
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "tiny solid";
            btn.textContent = "Choose";
            const name = document.createElement("b");
            name.textContent = "None";
            btn.onclick = (event) => { event.preventDefault(); input.click(); };
            input.addEventListener("change", () => {
              const file = input.files && input.files[0];
              name.textContent = file ? file.name : "None";
            });
            input.classList.add("file-hidden");
            input.parentNode.insertBefore(wrap, input);
            wrap.append(btn, name, input);
          }
          input.onchange = () => send(input.files && input.files[0]);
          const row = input.closest(".set-row") || input;
          row.addEventListener("dragover", (event) => { event.preventDefault(); row.classList.add("drop"); });
          row.addEventListener("dragleave", () => row.classList.remove("drop"));
          row.addEventListener("drop", (event) => {
            event.preventDefault();
            row.classList.remove("drop");
            const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
            send(file);
          });
          function send(file) {
            if (!file) return;
            fetch("/api/media?kind=" + kind, { method: "POST", body: file }).then((res) => { if (res.ok && after) after(); }).catch(() => {});
          }
        };
        bindFile("set-notify-file", "notify", () => { localStorage.setItem("valvet-soundpack", "custom"); pack.value = "custom"; playPack(true); });
        bindFile("set-win-file", "win", () => { localStorage.setItem("valvet-win", "custom"); if (winPick) winPick.value = "custom"; playResult("win", true); });
        bindFile("set-loss-file", "loss", () => { localStorage.setItem("valvet-loss", "custom"); if (lossPick) lossPick.value = "custom"; playResult("loss", true); });
        const bindSound = (id, kind) => {
          const node = document.getElementById(id);
          if (!node) return;
          const defaults = { friend: "pack", watch: "none", played: "none" };
          node.value = localStorage.getItem("valvet-" + kind + "-sound") || defaults[kind];
          hearSelect(node, () => { localStorage.setItem("valvet-" + kind + "-sound", node.value); playSaved(kind, true); });
        };
        bindSound("set-friend-sound", "friend");
        bindSound("set-watch-sound", "watch");
        bindSound("set-played-sound", "played");
        const alertProfile = document.getElementById("set-alert-profile");
        const alertProfiles = {
          all: { sound: true, chime: true, join: true, pop: true, night: true, wish: true, friend: "pack", watch: "sting", played: "watch" },
          match: { sound: true, chime: true, join: false, pop: false, night: false, wish: false, friend: "pack", watch: "sting", played: "watch" },
          quiet: { sound: false, chime: false, join: false, pop: false, night: false, wish: false, friend: "none", watch: "none", played: "none" },
        };
        const setProfile = (name) => {
          const profile = alertProfiles[name];
          if (!profile) return;
          const check = (node, key, value) => {
            if (node) node.checked = value;
            localStorage.setItem("valvet-" + key, value ? "on" : "off");
          };
          check(sound, "sound", profile.sound);
          check(chime, "chime", profile.chime);
          check(join, "join", profile.join);
          check(pop, "pop", profile.pop);
          check(night, "night", profile.night);
          check(wishNote, "wish-note", profile.wish);
          for (const kind of ["friend", "watch", "played"]) {
            const node = document.getElementById("set-" + kind + "-sound");
            if (node) node.value = profile[kind];
            localStorage.setItem("valvet-" + kind + "-sound", profile[kind]);
          }
          localStorage.setItem("valvet-alert-profile", name);
          if (alertProfile) alertProfile.value = name;
        };
        if (alertProfile) {
          const savedProfile = localStorage.getItem("valvet-alert-profile") || "custom";
          alertProfile.value = alertProfiles[savedProfile] ? savedProfile : "custom";
          hearSelect(alertProfile);
          alertProfile.onchange = () => setProfile(alertProfile.value);
          const markCustom = () => {
            if (alertProfile.value === "custom") return;
            alertProfile.value = "custom";
            localStorage.setItem("valvet-alert-profile", "custom");
          };
          for (const node of [sound, chime, join, pop, night, wishNote, pack,
            document.getElementById("set-friend-sound"), document.getElementById("set-watch-sound"), document.getElementById("set-played-sound")]) {
            if (node) node.addEventListener("change", markCustom);
          }
        }
        bindFile("set-friend-file", "friend", () => { localStorage.setItem("valvet-friend-sound", "custom"); const node = document.getElementById("set-friend-sound"); if (node) node.value = "custom"; playSaved("friend", true); });
        bindFile("set-watch-file", "watch", () => { localStorage.setItem("valvet-watch-sound", "custom"); const node = document.getElementById("set-watch-sound"); if (node) node.value = "custom"; playSaved("watch", true); });
        bindFile("set-played-file", "played", () => { localStorage.setItem("valvet-played-sound", "custom"); const node = document.getElementById("set-played-sound"); if (node) node.value = "custom"; playSaved("played", true); });
        function shadeHex(hex, amount) {
          const n = parseInt(String(hex || "").slice(1), 16);
          if (!Number.isFinite(n)) return "#10080d";
          const mix = (channel) => Math.max(0, Math.min(255, Math.round(channel * amount)));
          return "#" + [mix((n >> 16) & 255), mix((n >> 8) & 255), mix(n & 255)].map((value) => value.toString(16).padStart(2, "0")).join("");
        }
        function samplePalette(img) {
          const canvas = document.createElement("canvas");
          canvas.width = 32;
          canvas.height = 32;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, 32, 32);
          const data = ctx.getImageData(0, 0, 32, 32).data;
          let accent = { sat: 0, color: "#ff5fa2" };
          let dark = { light: 1, color: "#10080d" };
          for (let i = 0; i < data.length; i += 16) {
            const red = data[i], green = data[i + 1], blue = data[i + 2];
            const max = Math.max(red, green, blue) / 255;
            const min = Math.min(red, green, blue) / 255;
            const light = (max + min) / 2;
            const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * light - 1));
            const color = "#" + [red, green, blue].map((value) => value.toString(16).padStart(2, "0")).join("");
            if (light < dark.light) dark = { light, color };
            if (sat > accent.sat && light > 0.22 && light < 0.82) accent = { sat, color };
          }
          return { bg: shadeHex(dark.color, 0.42), panel: shadeHex(dark.color, 0.72), accent: accent.color, you: accent.color, enemy: accent.color };
        }
        function applyPalette(colors) {
          const root = document.documentElement.style;
          root.setProperty("--bg", colors.bg);
          root.setProperty("--panel", colors.panel);
          root.setProperty("--accent", colors.accent);
          root.setProperty("--you", colors.you);
          root.setProperty("--enemy", colors.enemy);
          document.body.classList.add("custom-bg");
          document.body.style.background = "linear-gradient(180deg, rgba(6,3,6,.4), rgba(6,3,6,.7)), url(/api/media?kind=background)";
        }
        function loadBackdrop() {
          const img = new Image();
          img.onload = () => applyPalette(samplePalette(img));
          img.src = "/api/media?kind=background&t=" + Date.now();
        }
        const bg = document.getElementById("set-bg");
        const bgFile = document.getElementById("set-bg-file");
        const bgClear = document.getElementById("set-bg-clear");
        if (bg && bgFile) bg.onclick = () => bgFile.click();
        if (bgFile) bgFile.onchange = () => {
          const file = bgFile.files && bgFile.files[0];
          if (!file) return;
          fetch("/api/media?kind=background", { method: "POST", body: file }).then((res) => {
            if (!res.ok) return;
            localStorage.setItem("valvet-backdrop", "on");
            loadBackdrop();
          }).catch(() => {});
        };
        if (bgClear) bgClear.onclick = () => {
          localStorage.setItem("valvet-backdrop", "off");
          document.body.classList.remove("custom-bg");
          fetch("/api/media?kind=background", { method: "DELETE" }).catch(() => {});
          applyTheme(theme);
        };
        if (localStorage.getItem("valvet-backdrop") === "on") loadBackdrop();
        const saveDiscord = () => {
          localStorage.setItem("valvet-discord", discord.checked ? "on" : "off");
          localStorage.setItem("valvet-discord-url", discordURLInput.value.trim());
          localStorage.setItem("valvet-discord-app", discordApp.value.trim());
          localStorage.setItem("valvet-discord-status", discordStatus.checked ? "on" : "off");
          localStorage.setItem("valvet-discord-rounds", discordRounds.checked ? "on" : "off");
          localStorage.setItem("valvet-discord-unfriend", discordUnfriend.checked ? "on" : "off");
          localStorage.setItem("valvet-discord-live", discordLive.checked ? "on" : "off");
          localStorage.setItem("valvet-discord-end", discordEnd.checked ? "on" : "off");
          localStorage.setItem("valvet-discord-watch", discordWatch.checked ? "on" : "off");
          rememberPrefs();
        };
        discord.onchange = saveDiscord;
        discordURLInput.oninput = saveDiscord;
        discordApp.oninput = saveDiscord;
        discordStatus.onchange = () => { saveDiscord(); statusKey = ""; };
        discordRounds.onchange = saveDiscord;
        discordUnfriend.onchange = saveDiscord;
        discordLive.onchange = saveDiscord;
        discordEnd.onchange = saveDiscord;
        discordWatch.onchange = saveDiscord;
        document.getElementById("set-discord-test").onclick = async () => {
          const note = document.getElementById("discord-note");
          const url = discordURLInput.value.trim();
          const app = discordApp.value.trim();
          localStorage.setItem("valvet-discord-url", url);
          localStorage.setItem("valvet-discord-app", app);
          if (!url && !app) { note.textContent = "Paste a webhook or an application id."; return; }
          note.textContent = "Sending…";
          let channel = "";
          let profile = "";
          if (url) {
            try {
              const result = await (await fetch("/api/discord", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ url, title: "Valvet is connected", text: "Match alerts from this PC will land in this channel." }),
              })).json();
              channel = result.ok ? "Channel alert sent." : (result.error || "Discord rejected the webhook.");
            } catch {
              channel = "Couldn't reach Discord.";
            }
          }
          if (app) {
            try {
              const result = await (await fetch("/api/presence", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ clientId: app, details: "Valvet", state: "Connected" }),
              })).json();
              profile = result.ok ? "Profile status is live." : (result.error || "Profile status failed.");
            } catch {
              profile = "Couldn't reach Discord.";
            }
          }
          note.textContent = [channel, profile].filter(Boolean).join(" ");
        };
        compact.onchange = () => {
          localStorage.setItem("valvet-compact", compact.checked ? "on" : "off");
          document.body.classList.toggle("compact", compact.checked);
        };
        const fields = [["bg", "Background"], ["panel", "Cards"], ["accent", "Accent"], ["you", "Your side"], ["enemy", "Enemy"]];
        const pickers = document.getElementById("pickers");
        function paintPickers() {
          pickers.replaceChildren();
          for (const [key, label] of fields) {
            const row = el("label", "set-row");
            row.append(el("span", null, label));
            const input = document.createElement("input");
            input.type = "color";
            input.value = theme[key];
            input.oninput = () => { theme = { ...theme, [key]: input.value }; localStorage.setItem(THEME_KEY, JSON.stringify(theme)); applyTheme(theme); markThemes(); };
            row.append(input);
            pickers.append(row);
          }
        }
        function themeChip(name, preset) {
          const dot = el("button", "theme-chip");
          dot.type = "button";
          const swatch = document.createElement("i");
          swatch.style.background = preset.accent;
          dot.append(swatch, el("span", null, name));
          dot.onclick = () => { theme = { ...preset }; localStorage.setItem(THEME_KEY, JSON.stringify(theme)); applyTheme(theme); paintPickers(); markThemes(); };
          return dot;
        }
        const swatchHost = document.getElementById("swatches");
        const sampleHost = document.getElementById("sample-swatches");
        for (const [name, preset] of Object.entries(THEMES)) {
          if (swatchHost) swatchHost.append(themeChip(name, preset));
          if (sampleHost) sampleHost.append(themeChip(name, preset));
        }
        const sampleShape = document.getElementById("sample-shape");
        if (sampleShape && !sampleShape.dataset.bound) {
          sampleShape.dataset.bound = "1";
          sampleShape.addEventListener("click", (event) => {
            const btn = event.target.closest("button");
            if (!btn) return;
            if (btn.dataset.corners) {
              localStorage.setItem("valvet-corners", btn.dataset.corners);
              if (corners) corners.value = btn.dataset.corners;
            }
            if (btn.dataset.motion) {
              localStorage.setItem("valvet-motion", btn.dataset.motion);
              if (motion) motion.value = btn.dataset.motion;
            }
            applyShape();
          });
        }
        const sampleGlass = document.getElementById("sample-glass");
        const glassBox = document.getElementById("set-glass");
        if (sampleGlass && glassBox && !sampleGlass.dataset.bound) {
          sampleGlass.dataset.bound = "1";
          sampleGlass.onchange = () => {
            glassBox.checked = sampleGlass.checked;
            glassBox.dispatchEvent(new Event("change"));
          };
        }
        paintPickers();
        markThemes();
        const resetLook = document.getElementById("reset-look");
        if (resetLook) resetLook.onclick = () => {
          theme = { ...THEMES.Valvet };
          localStorage.setItem(THEME_KEY, JSON.stringify(theme));
          applyTheme(theme);
          localStorage.setItem("valvet-corners", "soft");
          localStorage.setItem("valvet-motion", "full");
          localStorage.setItem("valvet-glass", "off");
          applyTextScale("normal");
          localStorage.setItem("valvet-high-contrast", "off");
          document.body.classList.remove("high-contrast");
          if (highContrast) highContrast.checked = false;
          if (corners) corners.value = "soft";
          if (motion) motion.value = "full";
          const box = document.getElementById("set-glass");
          if (box) {
            box.checked = false;
            box.dispatchEvent(new Event("change"));
          }
          applyShape();
          paintPickers();
          markThemes();
        };
      } catch {}

      async function tickRR() {
        if (document.body.classList.contains("minimal") && tab === "live") return;
        try {
          const data = await (await fetch("/api/rr", { cache: "no-store" })).json();
          rrPoints = data.points || [];
          weekRR = Number(data.week) || 0;
          const today = document.getElementById("today");
          if (today) today.dataset.key = "";
          paintToday(history);
          if (tab === "history") drawRecent(modeQueue ? modeMatches || [] : history);
          paintRR(document.getElementById("rr-slot"));
        } catch {}
      }
      function stateQuery() {
        const bits = [];
        if (document.body.classList.contains("minimal")) bits.push("live=1");
        if (document.hidden) bits.push("asleep=1");
        bits.push("poll=" + encodeURIComponent(pollingMode()));
        const hidden = hiddenTabs();
        if (["store", "bundle", "esports"].every((name) => hidden.indexOf(name) >= 0)) bits.push("store=0");
        if (["history", "session", "records", "maps", "deaths", "clutches", "queues", "profile", "team"].every((name) => hidden.indexOf(name) >= 0)) bits.push("book=0");
        return bits.length ? "?" + bits.join("&") : "";
      }
      function paintLiveDiagnostics(stats) {
        const target = document.getElementById("set-live-diagnostics");
        if (!target) return;
        if (!stats || !Number.isFinite(Number(stats.readMs))) {
          target.textContent = "Waiting for the first refresh.";
          return;
        }
        const parts = ["Poll " + Number(stats.readMs) + " ms", (Number(stats.requests) || 0) + " requests"];
        if (stats.slowest && Number(stats.slowestMs) > 0) {
          parts.push("Slowest " + stats.slowest + " " + Number(stats.slowestMs) + " ms");
        }
        target.textContent = parts.join(" · ");
      }
      async function tick() {
        // While a developer simulator is running it owns the Live page; real
        // polls keep their timer but draw the simulated state instead.
        const mock = typeof simTick === "function" ? simTick() : null;
        if (mock) { draw(mock); return; }
        try {
          const res = await fetch("/api/state" + stateQuery(), { cache: "no-store" });
          const data = await res.json();
          draw(data);
          paintLiveDiagnostics(data && data.diagnostics);
        } catch {
          seenFeedObservation = { status: "error", at: 0, token: "" };
          if (tab === "seen") paintSeen();
          const phase = (latestState && latestState.phase) || "";
          if (phase === "Agent select" || phase === "In game" || phase === "Loading lobby") return;
          draw({ ok: false, error: "Close this window and open Valvet again.", recent: history });
        }
      }
      let tickGen = 0;
      function armTick() {
        const gen = ++tickGen;
        const phase = (latestState && latestState.phase) || "";
        const active = phase === "In game" || phase === "Agent select" || phase === "Loading lobby" || phase === "In queue" || phase === "In lobby";
        const ranksDue = ((latestState && latestState.players) || []).some((player) => player && player.puuid && (!player.rank || (player.rank === "Unranked" && !(Number(player.tier) >= 3))));
        const presets = {
          recommended: { live: 15000, select: 6000, idle: 6000, hidden: 120000 },
          balanced: { live: 15000, select: 6000, idle: 6000, hidden: 6000 },
          responsive: { live: 2500, select: 2000, idle: 3000, hidden: 30000 },
          "low-impact": { live: 15000, select: 10000, idle: 15000, hidden: 120000 },
        };
        const preset = presets[pollingMode()] || presets.recommended;
        const wait = document.hidden ? preset.hidden : phase === "Loading lobby" || phase === "In game" ? preset.live : phase === "Agent select" ? preset.select : active ? preset.idle : preset.idle;
        setTimeout(() => {
          if (gen !== tickGen) return;
          tick().finally(() => { if (gen === tickGen) armTick(); });
        }, wait);
      }
      document.addEventListener("visibilitychange", () => {
        tickGen += 1;
        if (document.hidden) armTick();
        else tick().finally(armTick);
      });
      async function tickMastery() {
        try {
          const data = await (await fetch("/api/card", { cache: "no-store" })).json();
          if (data.level) knownLevel = data.level;
          if (data.name) paintIdentity(data.name + (data.tag ? "#" + data.tag : ""), data.level || knownLevel);
        } catch {}
      }
      document.getElementById("credit").onclick = () => {
        fetch("/api/open?url=" + encodeURIComponent("https://x.com/qdxnnyq"), { method: "POST" }).catch(() => {});
      };
      const youBox = document.getElementById("you");
      if (youBox) {
        youBox.title = "Your profile";
        youBox.onclick = () => setTab("profile");
      }
      async function installUpdate(button) {
        rememberPrefs();
        if (!button || button.dataset.busy === "1") return;
        button.dataset.busy = "1";
        button.disabled = true;
        const previous = button.textContent;
        button.textContent = "Updating…";
        const bar = document.getElementById("update-bar");
        if (bar) bar.dataset.busy = "1";
        try {
          const result = await (await fetch("/api/update", { method: "POST" })).json();
          if (!result.ok) {
            button.dataset.busy = "";
            button.disabled = false;
            button.textContent = result.error || previous;
            if (bar) bar.dataset.busy = "";
          }
        } catch {
          button.dataset.busy = "";
          button.disabled = false;
          button.textContent = "Update failed";
          if (bar) bar.dataset.busy = "";
        }
      }
      function semverNewer(remote, local) {
        const parse = (value) => String(value || "").replace(/^v/i, "").split(".").map((part) => parseInt(part, 10));
        const a = parse(remote);
        const b = parse(local);
        if (a.length < 3 || b.length < 3 || a.some((n) => Number.isNaN(n)) || b.some((n) => Number.isNaN(n))) return false;
        for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
        return false;
      }
      let updateTicket = 0;
      function grabJSON(url, ms) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), ms);
        return fetch(url, { cache: "no-store", signal: ctrl.signal, headers: { Accept: "application/json" } })
          .then((res) => (res.ok ? res.json() : null))
          .catch(() => null)
          .finally(() => clearTimeout(timer));
      }
      function releaseName(rel) {
        const hit = String((rel && rel.name) || "").match(/\d+\.\d+\.\d+/);
        return hit ? hit[0] : "";
      }
      function hasUpdate(data) {
        if (!data) return false;
        const name = String(data.name || "");
        const label = String(data.label || NOTES_VER || "");
        if (name && label && semverNewer(name, label)) return true;
        if (name && NOTES_VER && semverNewer(name, NOTES_VER)) return true;
        const remote = Number(data.version) || 0;
        const local = Number(data.current) || 0;
        return remote > 0 && local > 0 && remote > local;
      }
      function mergeOffer(base, extra) {
        const out = Object.assign({ label: NOTES_VER, update: false }, base || {});
        const nextName = String((extra && extra.name) || "");
        const prevName = String(out.name || "");
        const nextWins = nextName && (!prevName || nextName === prevName || semverNewer(nextName, prevName));
        if (nextWins) {
          out.name = nextName;
          if (extra && extra.notes) out.notes = extra.notes;
        }
        out.version = Math.max(Number(out.version) || 0, Number(extra && extra.version) || 0);
        if (extra && Number(extra.current) > 0) out.current = Number(extra.current);
        if (!out.label) out.label = NOTES_VER;
        out.update = hasUpdate(out);
        return out;
      }
      function paintUpdate(data) {
        const button = document.getElementById("update");
        const bar = document.getElementById("update-bar");
        const chip = document.getElementById("build-chip");
        const line = document.getElementById("build-line");
        const build = (data && data.label) || NOTES_VER;
        const newer = hasUpdate(data);
        if (chip && chip.dataset.busy !== "1") chip.textContent = build;
        if (chip) {
          chip.classList.remove("hot");
          chip.title = newer ? "Update to " + ((data && data.name) || "the newest build") : "";
          chip.onclick = null;
        }
        if (line) {
          line.textContent = newer
            ? "Valvet " + build + ". The pink bar installs " + ((data && data.name) || "the newest build") + "."
            : "Valvet " + build + ". This is the newest build.";
        }
        if (button) button.hidden = true;
        if (!newer) {
          if (bar && bar.dataset.busy !== "1") bar.hidden = true;
          return;
        }
        const label = "Update to " + ((data && data.name) || "the newest build");
        if (bar) {
          bar.hidden = false;
          const text = document.getElementById("update-bar-text");
          if (text) text.textContent = label + (data.notes ? " · " + data.notes : "");
        }
        const barGo = document.getElementById("update-go");
        if (barGo) barGo.onclick = () => installUpdate(barGo);
      }
      async function checkUpdate(manual) {
        const ticket = ++updateTicket;
        const ask = document.getElementById("set-update");
        const note = document.getElementById("set-update-note");
        if (manual && ask) {
          ask.disabled = true;
          ask.textContent = "Checking…";
        }
        if (manual && note) note.textContent = "Checking GitHub…";
        const stamp = Date.now();
        const [file, rel, local] = await Promise.all([
          grabJSON("https://raw.githubusercontent.com/qdxnnyq/valvet/main/version.json?t=" + stamp, 15000),
          grabJSON("https://api.github.com/repos/qdxnnyq/valvet/releases/latest", 15000),
          grabJSON("/api/update?fresh=1&t=" + stamp, 15000),
        ]);
        if (ticket !== updateTicket) return;
        const remoteOk = !!(file && (file.name || file.version)) || !!releaseName(rel);
        if (!remoteOk && (!local || local.error)) {
          if (note) note.textContent = (local && local.error) || "Couldn't check GitHub. Try again.";
          if (manual && ask) {
            ask.disabled = false;
            ask.textContent = "Check for update";
          }
          return;
        }
        let data = local && typeof local === "object" ? local : { label: NOTES_VER, update: false };
        if (file && (file.name || file.version)) data = mergeOffer(data, { name: file.name || "", version: file.version || 0, notes: file.notes || "" });
        const named = releaseName(rel);
        if (named) data = mergeOffer(data, { name: named, version: parseInt(String(rel.tag_name || "").replace(/^v/i, ""), 10) || 0 });
        data.update = hasUpdate(data);
        paintUpdate(data);
        if (note) note.textContent = data.update ? "Update to " + (data.name || "the newest build") + " is ready." : "This is the newest build.";
        if (manual && ask) {
          ask.disabled = false;
          ask.textContent = "Check for update";
        }
      }
      const askUpdate = document.getElementById("set-update");
      if (askUpdate) askUpdate.onclick = () => checkUpdate(true);
      function playHello() {
        if (localStorage.getItem("valvet-sound") === "off") return;
        const audio = new Audio("/sounds/meow");
        audio.volume = 0.1;
        audio.play().catch(() => {});
      }
      playHello();
      checkUpdate(false);
      tick();
      armTick();
      loadAct(true);
      tickMastery();
      setInterval(tickMastery, 20000);
      setInterval(() => checkUpdate(false), 3600000);
      setInterval(loadSocial, 20000);
      setInterval(() => { if (!tabHidden("profile") && !tabHidden("history")) tickRR(); }, 60000);
      if (!tabHidden("profile") && !tabHidden("history")) tickRR();
      setInterval(() => { statusKey = ""; }, 90000);
      setInterval(() => { if (tab === "store" || tab === "pass") paintNightClock(); }, 1000);
      const TOUR = [
        { tab: "live", mark: "you", kicker: "Start", title: "This is Valvet", body: "Valvet reads the Riot Client already open on this PC. It never asks for your password. Your name on the left opens your profile, and the search at the top (Ctrl+K) jumps to any page or saved crosshair." },
        { tab: "live", mark: "search-open", kicker: "Search", title: "Search everything", body: "Ctrl+K or the Search button finds pages, players, maps, matches, tags, settings, and actions. Type a few letters, arrow to the result, and press Enter." },
        { tab: "live", mark: "wait", kicker: "Live", title: "The match", body: "This is a live game. Your side is on the left and the other side is on the right. Each row shows the agent, name, current rank, peak rank, and party. This example stays up until you are in a real match." },
        { tab: "live", mark: "board", kicker: "Live", title: "Party, peak, and stars", body: "The rank bubble is the current rank. The pink bubble is the peak. The letter bubble is the party. Star or tag a player to keep a note about them for next time." },
        { tab: "live", mark: "post", kicker: "After the match", title: "The result", body: "When the match ends, this card shows the score, round history, and who did what. Copy card saves a picture. The review workspace keeps your notes on each round." },
        { tab: "friends", mark: "friend-switch", kicker: "Friends", title: "Friends", body: "Valorant, League, and the Riot Client, from the friends on this PC. Online and offline are the switch. Streamer mode (Ctrl+Shift+S) blurs names anywhere in the app." },
        { tab: "history", mark: "hist-picks", kicker: "History", title: "Matches", body: "This act's games with a smart filter for agent, map, result, and mode. Last act is the previous act when it is saved on this PC. Turn on Live only in Settings to show just the Live page." },
        { tab: "history", mark: "hist-smart", kicker: "History", title: "Smart filters and saved views", body: "The smart filter picks out wins, close games, stomps, carries, overtime, and more. Set the picks you like and press Save view: the whole filter, search text included, comes back from Saved views." },
        { tab: "history", mark: "recent", kicker: "History", title: "A game", body: "Click a game to open it. The two teams are sorted, and the performance card compares you with same-rank benchmarks. Play the round draws the kill lines on the map and can save an mp4." },
        { tab: "session", mark: "session", kicker: "Session", title: "Time played", body: "The chart is the last 30 days. Click a day for the matches from that day. The clock is the length of today's games from local midnight. Restore points and the session guard are here too." },
        { tab: "seen", mark: "seen", kicker: "Seen", title: "Who is around", body: "Green is on the client or in a game, with where they are. Yellow is AFK. The rest is the last time and place. Riot Mobile is ignored." },
        { tab: "store", mark: "store", kicker: "Store", title: "Today's store", body: "Daily offers, the night market, and Kingdom Credits. Wish sits under the price. Owned stays on the card." },
        { tab: "bundle", mark: "bundle", kicker: "Bundle", title: "Featured bundle", body: "The poster is the bundle. Click it to open the items. Click again to close it. The cards match the store." },
        { tab: "esports", mark: "esports", kicker: "Esports", title: "Esports", body: "Live and upcoming events, then what you can buy, then team bundles. VCT reminders are off until you tick the box." },
        { tab: "loadout", mark: "loadout", kicker: "Collection", title: "Your collection", body: "The skins, title, and card equipped in Valorant. It is saved here, so opening the page does not load it again." },
        { tab: "agents", mark: "agents", kicker: "Agents", title: "Agents", body: "Click an agent for the role, abilities, and mastery. The roster is saved and does not reload every time you open the page." },
        { tab: "profile", mark: "profile", kicker: "Profile", title: "Your numbers", body: "Rank and the agent picture show from what is already saved. Win rate with friends needs two games together. Weapons, maps, benchmark card, and rank planner sit under the card." },
        { tab: "pass", mark: "pass", kicker: "Pass", title: "Battle pass", body: "Level, XP, and the time left. Reward tiles stay square. A free pass, if Riot ships one, shows on this page." },
        { tab: "records", mark: "records", kicker: "Records", title: "Records", body: "Agent records from the games saved on this PC. Sort them. This is your own history, not a website." },
        { tab: "maps", mark: "maps", kicker: "Notebook", title: "Maps", body: "Each map shows the minimap and your saved notes. Bigger fits the picture in the window. Esc or Close leaves it." },
        { tab: "deaths", mark: "deaths", kicker: "Spots", title: "Spots", body: "Kills and deaths on the minimap. The circles stay small so the map behind them is still visible." },
        { tab: "clutches", mark: "clutches", kicker: "Clutches", title: "Clutches", body: "1v1, 1v2, and 1v3 are separate. A clutch counts only if you were last alive and the round went your way. Losses stay losses." },
        { tab: "highlights", mark: "highlights", kicker: "Highlights", title: "Highlights", body: "Your best moments from saved games: most kills, best K/D, sharpest aim, aces, clutches, and streaks. Pick a standout round to open it in Match review." },
        { tab: "queues", mark: "queues", kicker: "Queues", title: "Queues", body: "Who you queue with, from the games saved here. Two players can sit side by side." },
        { tab: "coach", mark: "coach", kicker: "Coach", title: "Coach", body: "Weekly goals, a one-line journal saved on this PC, and tips built from your saved games: opening duels, side split, pistol rounds, weak maps, best agents and headshot trends." },
        { tab: "rivals", mark: "rivals", kicker: "Rivals", title: "Rivals", body: "Players you keep meeting in saved games. Each card shows your record with or against them, their usual agent, when you last met, and their recent form." },
        { tab: "team", mark: "team", kicker: "Team", title: "Premier", body: "Your Premier team, when the client has one. The roster is the people on that team." },
        { tab: "news", mark: "news", kicker: "News", title: "News", body: "Official posts and upcoming bundles. Open a card to read it on playvalorant.com. The list is saved until it is old." },
        { tab: "patches", mark: "patches", kicker: "Patches", title: "Patch notes", body: "Official notes. My agents filters them to the agents you play. Notes stay saved on this PC." },
        { tab: "alerts", mark: "watch-block", kicker: "Watch", title: "Watch list", body: "Add a Name#Tag. If they are in your lobby or match, the row is marked. If they finish a game you were not in, Watch blinks with the map and the time." },
        { tab: "crosshairs", mark: "pane-crosshairs", kicker: "Crosshairs", title: "Crosshairs", body: "Paste a code, name it, and keep a set on this PC. Pro codes are a button on this page. Export all saves them to a file. Valvet does not read the crosshair out of Valorant." },
        { tab: "game", mark: "game", kicker: "Game", title: "Your settings", body: "Sensitivity and Valorant's own video settings with Valorant's names: Material, Texture, Detail, and UI quality, resolution, display mode, frame limits, VSync, Reflex, and Multithreaded rendering. Your eDPI is on the left; type a friend's eDPI on the right to compare." },
        { tab: "settings", mark: "sample-swatches", set: "look", kicker: "Look", title: "Colour", body: "Pick a preset, or upload a picture and Valvet takes the colours from it. Corners, motion, text size, high contrast, and glass are on this same card." },
        { tab: "settings", mark: "sound-card", set: "sound", kicker: "Sounds", title: "Sounds", body: "Sounds are a tab in Settings, not a page of their own. Friend in your match, watch list, win, and loss each have their own sound. Win and loss have their own volume." },
        { tab: "settings", mark: "window-card", set: "window", kicker: "Window", title: "Window", body: "Size, start with Windows, Live only, and which pages show. Live only hides every page except Live and Settings and pauses background lookups; turn it off with the button at the top of Live. Pause lookups waits on headshot, damage, and combat score while keeping parties, names, and the live board." },
        { tab: "settings", mark: "share-card", set: "share", kicker: "Share", title: "Share", body: "Your id is hidden until you press Show. Copy it, or paste a friend's id to share queue, map, and score." },
        { tab: "settings", mark: "discord-card", set: "discord", kicker: "Discord", title: "Discord", body: "A webhook for alerts. Discord has to be open. Test Discord sends one message." },
        { tab: "settings", mark: "backup-card", set: "backup", kicker: "Backup", title: "Backup and update", body: "One file for settings, the watch list, wishes, and crosshairs. Check for update is on this card. The pink bar at the top is the same update." },
        { tab: "settings", mark: "feedback-card", set: "backup", kicker: "Contact", title: "Feedback", body: "Write what happened and press Send. The same card opens Twitter." },
      ];
      let tourAt = 0;
      let tourSteps = [];
      let tourChapter = "quick";
      let sampleLive = false;
      function sampleRoster() {
        const youName = String((latestState && latestState.you) || "You").split("#")[0] || "You";
        const row = (name, agent, team, you, enemy, rank, peak, party) => ({ name, agent, team, you, enemy, rank, peak, party, puuid: "sample-" + name.toLowerCase(), rankPeak: false });
        return [
          row(youName, "Jett", "Attackers", true, false, "Diamond 2", "Ascendant 1", "alpha"),
          row("Mina", "Killjoy", "Attackers", false, false, "Diamond 1", "Diamond 3", "alpha"),
          row("Rin", "Omen", "Attackers", false, false, "Platinum 3", "Diamond 1", ""),
          row("Sol", "Sova", "Attackers", false, false, "Diamond 2", "Diamond 2", ""),
          row("Ash", "Sage", "Attackers", false, false, "Platinum 1", "Platinum 3", ""),
          row("Nova", "Reyna", "Defenders", false, true, "Ascendant 2", "Immortal 1", "bravo"),
          row("Kai", "Phoenix", "Defenders", false, true, "Diamond 3", "Ascendant 1", "bravo"),
          row("Eve", "Cypher", "Defenders", false, true, "Diamond 1", "Diamond 2", ""),
          row("Lux", "Raze", "Defenders", false, true, "Platinum 2", "Diamond 1", ""),
          row("Ivy", "Neon", "Defenders", false, true, "Diamond 2", "Ascendant 3", ""),
        ];
      }
      function tourSampleLive(on) {
        const real = latestState && (latestState.phase === "Agent select" || latestState.phase === "In game" || latestState.phase === "Loading lobby");
        const pane = document.getElementById("pane-live");
        const board = document.getElementById("board");
        const wait = document.getElementById("wait");
        const status = document.getElementById("status");
        if (!on || real || !document.body.classList.contains("touring")) {
          const was = sampleLive;
          sampleLive = false;
          if (was && !real) {
            if (pane) pane.classList.remove("match");
            if (wait) wait.hidden = false;
            if (status) status.hidden = true;
            if (board) { board.dataset.sample = ""; board.replaceChildren(); }
            boardKey = "";
            const scoreEl = document.getElementById("score");
            if (scoreEl) scoreEl.dataset.sample = "";
            if (typeof paintMapArt === "function") paintMapArt("");
            if (typeof applyLiveLayout === "function") applyLiveLayout("");
          }
          return;
        }
        sampleLive = true;
        if (pane) pane.classList.add("match");
        if (wait) wait.hidden = true;
        if (status) status.hidden = false;
        const modeEl = document.getElementById("mode");
        const mapEl = document.getElementById("map");
        const phaseEl = document.getElementById("phase");
        if (modeEl) modeEl.textContent = "Competitive";
        if (mapEl) mapEl.textContent = "Ascent";
        if (phaseEl) phaseEl.textContent = "Agent select · example";
        if (typeof paintMapArt === "function") paintMapArt("Ascent");
        if (board && board.dataset.sample !== "1") {
          board.dataset.sample = "1";
          boardKey = "sample";
          board.replaceChildren(roster(sampleRoster(), "Competitive"));
          board.classList.add("select-stage");
        }
        const scoreEl = document.getElementById("score");
        if (scoreEl && scoreEl.dataset.sample !== "1") {
          scoreEl.dataset.sample = "1";
          scoreEl.replaceChildren(tally(0, 0, "Attackers", "Defenders", "Attackers"));
        }
      }
      function tourChapterSteps(chapter) {
        const all = TOUR.filter((step) => step && !tabHidden(step.tab) && document.getElementById(step.mark));
        if (chapter === "quick") return all.slice(0, Math.min(6, all.length));
        if (chapter === "all" || !chapter) return all;
        return all.filter((step) => tourPart(step) === chapter);
      }
      function tourList() {
        return tourChapterSteps(tourChapter);
      }
      function tourPart(step) {
        const name = (step && step.tab) || "";
        if (name === "settings" || name === "crosshairs" || name === "game") return "settings";
        if (["store", "bundle", "esports", "loadout", "agents", "profile", "pass"].indexOf(name) >= 0) return "shop";
        if (["history", "session", "seen", "records", "maps", "deaths", "clutches", "queues", "team", "news", "patches", "alerts"].indexOf(name) >= 0) return "book";
        return "live";
      }
      function jumpTour(part) {
        const steps = tourSteps.length ? tourSteps : tourList();
        const index = steps.findIndex((step) => tourPart(step) === part);
        if (index < 0) return;
        tourAt = index;
        renderTour();
      }
      function renderTour() {
        const steps = tourSteps.length ? tourSteps : tourList();
        if (!steps.length || tourAt >= steps.length) { closeTour(); return; }
        const step = steps[tourAt];
        const kicker = document.getElementById("tour-kicker");
        const title = document.getElementById("tour-title");
        const body = document.getElementById("tour-body");
        const next = document.getElementById("tour-next");
        const dots = document.getElementById("tour-dots");
        if (!kicker || !title || !body || !next || !dots) return;
        const prev = document.getElementById("tour-prev");
        if (prev) { prev.hidden = tourAt === 0; prev.disabled = tourAt === 0; }
        kicker.textContent = (tourAt + 1) + " / " + steps.length + " · " + step.kicker;
        title.textContent = step.title;
        body.textContent = step.body;
        next.textContent = tourAt === steps.length - 1 ? "Done" : "Next";
        dots.replaceChildren();
        steps.forEach((_, index) => {
          const dot = document.createElement("i");
          if (index === tourAt) dot.className = "on";
          dots.append(dot);
        });
        document.querySelectorAll(".tour-mark").forEach((node) => node.classList.remove("tour-mark"));
        quietNav = true;
        try { setTab(step.tab); } catch (err) {}
        try { if (step.set) applySetTab(step.set); } catch (err) {}
        quietNav = false;
        const liveDemo = step.tab === "live" && (step.mark === "wait" || step.mark === "board");
        try { tourSampleLive(liveDemo); } catch (err) {}
        if (step.mark === "post") showSampleCard();
        else if (typeof samplePost !== "undefined" && samplePost) hideSampleCard();
        const post = document.getElementById("post");
        if (post && post.dataset.tourOpen === "1" && step.mark !== "post") {
          post.hidden = true;
          post.dataset.tourOpen = "";
        }
        let markId = step.mark;
        if (markId === "wait") {
          const board = document.getElementById("board");
          if (board && board.childElementCount) markId = "board";
        }
        if (markId === "post" && post && post.hidden) {
          post.hidden = false;
          post.dataset.tourOpen = "1";
        }
        const tabBtn = document.getElementById("tab-" + step.tab);
        if (tabBtn) tabBtn.classList.add("tour-mark");
        let mark = document.getElementById(markId);
        if (markId === "recent") {
          const game = document.querySelector("#recent article.game");
          if (game) mark = game;
        }
        if (mark && mark !== tabBtn) mark.classList.add("tour-mark");
        requestAnimationFrame(() => scrollTour(mark || tabBtn));
      }
      function scrollTour(mark) {
        if (!mark) return;
        let node = mark.parentElement;
        while (node && node !== document.body) {
          const oy = getComputedStyle(node).overflowY;
          if ((oy === "auto" || oy === "scroll") && node.scrollHeight > node.clientHeight + 8) {
            const top = mark.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop - 18;
            node.scrollTo({ top: Math.max(0, top), behavior: motionReduced() ? "auto" : "smooth" });
            return;
          }
          node = node.parentElement;
        }
      }
      function openTour(chapter) {
        tourChapter = typeof chapter === "string" && chapter ? chapter : "quick";
        tourAt = 0;
        tourSteps = tourList();
        document.body.classList.add("touring");
        document.getElementById("tour").hidden = false;
        renderTour();
      }
      function tourDone() {
        const v = localStorage.getItem("valvet-tour");
        return v === "43" || v === "done" || v === "seen";
      }
      function markNotes() {
        localStorage.setItem("valvet-notes", NOTES_VER);
      }
      function showWhatsNew() {
        if (localStorage.getItem("valvet-notes") === NOTES_VER) return;
        const body = document.getElementById("notes-body");
        const card = document.getElementById("whats-new");
        const title = document.getElementById("notes-title");
        if (!body || !card) return;
        const notes = (typeof visibleNotes === "function" ? visibleNotes() : APP_NOTES).slice(0, 1);
        const note = notes[0];
        if (title) title.textContent = (note && note.ver) || NOTES_VER;
        body.replaceChildren();
        for (const item of notes) {
          if (!item) continue;
          body.append(el("p", "sub", item.ver));
          for (const line of item.lines || []) body.append(el("p", "sub", line));
        }
        card.hidden = false;
      }
      function closeTour() {
        const replay = tourDone();
        localStorage.setItem("valvet-tour", "seen");
        markNotes();
        document.body.classList.remove("touring");
        document.getElementById("tour").hidden = true;
        const post = document.getElementById("post");
        if (post && post.dataset.tourOpen === "1") {
          post.hidden = true;
          post.dataset.tourOpen = "";
        }
        hideSampleCard();
        try { tourSampleLive(false); } catch (err) {}
        document.querySelectorAll(".tour-mark").forEach((node) => node.classList.remove("tour-mark"));
        quietNav = true;
        setTab(replay ? "settings" : "live");
        quietNav = false;
      }
      document.getElementById("tour-skip").onclick = closeTour;
      document.querySelectorAll("#tour-jumps button").forEach((button) => {
        button.onclick = () => openTour(button.dataset.part);
      });
      document.getElementById("tour-next").onclick = () => {
        const steps = tourSteps.length ? tourSteps : tourList();
        if (tourAt >= steps.length - 1) closeTour();
        else { tourAt += 1; renderTour(); }
      };
      const tourPrev = document.getElementById("tour-prev");
      if (tourPrev) tourPrev.onclick = () => {
        if (tourAt <= 0) return;
        tourAt -= 1;
        renderTour();
      };
      document.addEventListener("keydown", (event) => {
        const box = document.getElementById("tour");
        if (!box || box.hidden) return;
        const tag = event.target && event.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          if (tourAt > 0) { tourAt -= 1; renderTour(); }
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          document.getElementById("tour-next").click();
        }
      });
      document.getElementById("tour-again").onclick = () => openTour("all");
      function openTwitter() {
        fetch("/api/open?url=" + encodeURIComponent("https://x.com/qdxnnyq")).catch(() => {});
      }
      const thanksX = document.getElementById("thanks-x");
      const thanksGo = document.getElementById("thanks-go");
      if (thanksX) thanksX.onclick = openTwitter;
      if (thanksGo) thanksGo.onclick = () => {
        document.getElementById("thanks").hidden = true;
        if (!tourDone()) openTour();
      };
      const feedbackSend = document.getElementById("set-feedback-send");
      const feedbackNote = document.getElementById("set-feedback-note");
      const feedbackBox = document.getElementById("set-feedback");
      if (feedbackSend) feedbackSend.onclick = async () => {
        const text = feedbackBox ? feedbackBox.value.trim() : "";
        if (feedbackNote) feedbackNote.textContent = "Sending…";
        try {
          const data = await (await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) })).json();
          if (data && data.ok) {
            if (feedbackNote) feedbackNote.textContent = "Sent.";
            if (feedbackBox) feedbackBox.value = "";
          } else if (feedbackNote) feedbackNote.textContent = (data && data.error) || "Couldn't send. Try again.";
        } catch {
          if (feedbackNote) feedbackNote.textContent = "Couldn't send. Try again.";
        }
      };
      const feedbackX = document.getElementById("set-feedback-x");
      if (feedbackX) feedbackX.onclick = openTwitter;
      const notesGo = document.getElementById("notes-go");
      if (notesGo) notesGo.onclick = () => {
        const card = document.getElementById("whats-new");
        if (card) card.hidden = true;
        markNotes();
      };
      const notesCardClick = document.getElementById("whats-new");
      if (notesCardClick) notesCardClick.onclick = () => {
        notesCardClick.hidden = true;
        markNotes();
      };
      const jumpSounds = document.getElementById("jump-sounds");
      if (jumpSounds) jumpSounds.onclick = () => setTab("sounds");
      function applySetTab(name) {
        const allowed = ["look", "sound", "window", "share", "discord", "storage", "keys", "about", "extras"];
        if (localStorage.getItem("valvet-devmode") === "on") allowed.push("developer");
        const pick = allowed.indexOf(name) >= 0 ? name : (localStorage.getItem("valvet-set-tab") || "look");
        const use = allowed.indexOf(pick) >= 0 ? pick : "look";
        localStorage.setItem("valvet-set-tab", use);
        document.querySelectorAll("#set-switch button").forEach((btn) => {
          const selected = btn.dataset.set === use;
          btn.classList.toggle("on", selected);
          btn.setAttribute("aria-selected", selected ? "true" : "false");
        });
        document.querySelectorAll("#pane-settings .set-card").forEach((card) => { card.hidden = (card.dataset.set || "look") !== use; });
        if (typeof recordDevTab === "function") recordDevTab("settings:" + use);
      }
      function recordDevUIEvent(event) {
        if (localStorage.getItem("valvet-devmode") !== "on") return;
        fetch("/api/devtools", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(event),
          cache: "no-store",
        }).then((response) => {
          if (!response.ok) throw new Error("Diagnostic event request failed.");
        }).catch(() => {
          const note = document.getElementById("devlog-status");
          const card = document.getElementById("developer-card");
          if (note && card && !card.hidden) note.textContent = "The local diagnostic service did not respond.";
        });
      }
      function recordDevUITiming(name, duration) {
        const allowed = ["live", "friends", "history", "session", "seen", "store", "bundle", "patches",
          "esports", "loadout", "agents", "profile", "pass", "records", "maps", "deaths", "clutches",
          "queues", "team", "news", "alerts", "crosshairs", "game", "settings"];
        recordDevUIEvent({
          action: "ui_timing",
          name: allowed.includes(name) ? name : "other",
          duration_ms: Math.max(0, Math.min(600000, Math.round(duration || 0))),
        });
      }
      function recordDevUIError(name) {
        const allowed = ["TypeError", "ReferenceError", "RangeError", "SyntaxError", "URIError", "EvalError"];
        recordDevUIEvent({ action: "ui_error", error_class: allowed.includes(name) ? name : "Other" });
      }
      // Short fixed-label text only. The server applies the same filter again.
      function devUILabel(value) {
        return String(value == null ? "" : value).replace(/[^A-Za-z0-9_.:/= -]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 150);
      }
      function recordDevTab(name) {
        if (localStorage.getItem("valvet-devmode") !== "on") return;
        recordDevUIEvent({ action: "ui_event", name: "tab", detail: devUILabel(name) });
      }
      function recordDevClientEvent(name, detail) {
        if (localStorage.getItem("valvet-devmode") !== "on") return;
        recordDevUIEvent({ action: "ui_event", name, detail: devUILabel(detail) });
      }
      const DEV_API_ROUTES = new Set(["art", "log", "media", "pause", "prefs", "rank", "player",
        "replay", "history", "loadout", "search", "agents", "gear", "card", "rr", "news", "patches",
        "patch", "premier", "acts", "esports", "esports/items", "esports/calendar", "buy", "kc", "pass",
        "game", "social", "crosshairs", "notify", "open", "folder", "storage", "feedback", "discord",
        "presence", "update", "launch", "owned", "room", "rate", "picture", "lights", "state",
        "backups", "ocr", "sync", "token", "webhook"]);
      function devApiLabel(url) {
        let path = "";
        try { path = new URL(url, location.href).pathname; } catch (error) { return "api/unknown"; }
        if (!path.startsWith("/api/")) return "api/other";
        const name = path.slice(5);
        return "api/" + (DEV_API_ROUTES.has(name) ? name : "other");
      }
      const devBaseFetch = window.fetch ? window.fetch.bind(window) : null;
      const devFetchFailedAt = new Map();
      function devFetchFailAllowed(key) {
        const now = Date.now();
        if (now - (devFetchFailedAt.get(key) || 0) < 3000) return false;
        devFetchFailedAt.set(key, now);
        return true;
      }
      if (devBaseFetch) {
        window.fetch = function (input, init) {
          const rawUrl = typeof input === "string" ? input : (input && input.url) || "";
          const method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
          let path = "";
          try { path = new URL(rawUrl, location.href).pathname; } catch (error) { path = ""; }
          const pending = devBaseFetch(input, init);
          if (path === "/api/devtools" || path === "/api/devtools/download") return pending;
          return pending.then((response) => {
            if (!response.ok) {
              const detail = method + " " + devApiLabel(rawUrl) + " status=" + response.status;
              if (devFetchFailAllowed(detail)) recordDevClientEvent("api_fail", detail);
            }
            return response;
          }, (error) => {
            const detail = method + " " + devApiLabel(rawUrl) + " error=" + ((error && error.name) || "Error");
            if (devFetchFailAllowed(detail)) recordDevClientEvent("api_fail", detail);
            throw error;
          });
        };
      }
      const devLoadedAt = Date.now();
      function devLifecycle(what) {
        recordDevClientEvent("lifecycle", what + " t=" + Math.round((Date.now() - devLoadedAt) / 1000) + "s");
      }
      function recordDevClientInfo() {
        const ua = devUILabel((navigator && navigator.userAgent) || "").slice(0, 150);
        const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (error) { return ""; } })();
        const detail = "screen=" + screen.width + "x" + screen.height + " view=" + window.innerWidth + "x" + window.innerHeight +
          " dpr=" + (window.devicePixelRatio || 1) + " lang=" + (navigator.language || "") +
          " online=" + navigator.onLine + " tz=" + tz + " ua=" + ua;
        recordDevClientEvent("client", detail);
      }
      document.addEventListener("click", (event) => {
        if (localStorage.getItem("valvet-devmode") !== "on") return;
        const target = event.target && event.target.closest ? event.target.closest("button, [role='tab'], a[href]") : null;
        if (!target) return;
        const tag = (target.tagName || "el").toLowerCase();
        let label = target.id || target.dataset.set || target.dataset.tab || target.dataset.nav || target.dataset.action || "";
        if (!label) {
          const owner = target.closest("[id]");
          label = "@" + ((owner && owner.id) || "page");
        }
        recordDevClientEvent("action", tag + ":" + label);
      }, true);
      document.addEventListener("visibilitychange", () => devLifecycle(document.visibilityState === "hidden" ? "hidden" : "visible"));
      window.addEventListener("pagehide", () => devLifecycle("page_hide"));
      window.addEventListener("pageshow", (event) => devLifecycle(event && event.persisted ? "page_show_cached" : "page_show"));
      window.addEventListener("offline", () => devLifecycle("offline"));
      window.addEventListener("online", () => devLifecycle("online"));
      window.addEventListener("error", (event) => {
        const error = event && event.error;
        recordDevUIError(error && error.name);
      });
      window.addEventListener("unhandledrejection", (event) => {
        const reason = event && event.reason;
        recordDevUIError(reason && reason.name);
      });
      const setSwitch = document.getElementById("set-switch");
      if (setSwitch && !setSwitch.dataset.bound) {
        setSwitch.dataset.bound = "1";
        setSwitch.addEventListener("click", (event) => {
          const btn = event.target.closest("button");
          if (!btn || !btn.dataset.set) return;
          applySetTab(btn.dataset.set);
        });
      }
      applySetTab(localStorage.getItem("valvet-set-tab") || "look");
      const developerTab = document.getElementById("developer-tab");
      const developerCard = document.getElementById("developer-card");
      const developerTrigger = document.getElementById("dev-unlock");
      const devlogStatus = document.getElementById("devlog-status");
      let developerClicks = [];
      async function devtoolRequest(action) {
        const response = await fetch("/api/devtools", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
          cache: "no-store",
        });
        const result = await response.json();
        if (!response.ok || !result.ok) throw new Error((result && result.error) || "Developer tool request failed.");
        return result.status;
      }
      function showDevlogStatus(status) {
        if (!devlogStatus || !status) return;
        if (status.active) {
          const remaining = Math.max(0, Math.ceil((new Date(status.expires_at).getTime() - Date.now()) / 60000));
          devlogStatus.textContent = "Recording · auto-stops in about " + remaining + " min · " + fmtNumber(status.size_bytes || 0) + " bytes.";
        } else if (status.file_name) {
          devlogStatus.textContent = "Stopped" + (status.stop_reason ? " (" + status.stop_reason.replace(/_/g, " ") + ")" : "") + " · " + status.file_name + " · " + fmtNumber(status.size_bytes || 0) + " bytes.";
        } else {
          devlogStatus.textContent = "No diagnostic capture yet.";
        }
      }
      async function refreshDevlogStatus() {
        try {
          const response = await fetch("/api/devtools", { cache: "no-store" });
          if (!response.ok) throw new Error("Status request failed.");
          showDevlogStatus(await response.json());
        } catch {
          if (devlogStatus) devlogStatus.textContent = "Diagnostic status is unavailable.";
        }
      }
      function revealDeveloperSettings() {
        localStorage.setItem("valvet-devmode", "on");
        if (developerTab) developerTab.hidden = false;
        if (developerCard) developerCard.hidden = false;
        devtoolRequest("unlock").catch(() => {
          if (devlogStatus) devlogStatus.textContent = "Developer settings are visible, but the local diagnostic service did not respond.";
        });
        setTab("settings", true);
        applySetTab("developer");
        refreshDevlogStatus();
      }
      if (localStorage.getItem("valvet-devmode") === "on") {
        if (developerTab) developerTab.hidden = false;
        if (developerCard) developerCard.hidden = false;
        devtoolRequest("unlock").then(showDevlogStatus).catch(() => {
          if (devlogStatus) devlogStatus.textContent = "Developer settings are visible, but the local diagnostic service did not respond.";
        });
      }
      if (developerTrigger) {
        const countDeveloperClick = () => {
          if (localStorage.getItem("valvet-devmode") === "on") return;
          const now = Date.now();
          developerClicks = developerClicks.filter((time) => now - time < 5000);
          developerClicks.push(now);
          if (developerClicks.length >= 10) {
            developerClicks = [];
            revealDeveloperSettings();
          }
        };
        developerTrigger.addEventListener("click", countDeveloperClick);
        developerTrigger.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            countDeveloperClick();
          }
        });
      }
      const devlogStart = document.getElementById("devlog-start");
      const devlogStop = document.getElementById("devlog-stop");
      const devlogDownload = document.getElementById("devlog-download");
      if (devlogStart) devlogStart.onclick = async () => {
        if (devlogStatus) devlogStatus.textContent = "Starting local diagnostic capture…";
        try {
          showDevlogStatus(await devtoolRequest("start"));
          recordDevClientInfo();
          devLifecycle("capture_start");
          recordDevTab("settings:" + (localStorage.getItem("valvet-set-tab") || "look"));
        }
        catch (error) { if (devlogStatus) devlogStatus.textContent = error.message || "Could not start the diagnostic capture."; }
      };
      if (devlogStop) devlogStop.onclick = async () => {
        try { showDevlogStatus(await devtoolRequest("stop")); }
        catch (error) { if (devlogStatus) devlogStatus.textContent = error.message || "Could not stop the diagnostic capture."; }
      };
      if (devlogDownload) devlogDownload.onclick = async (event) => {
        event.preventDefault();
        try {
          const response = await fetch("/api/devtools/download", { cache: "no-store" });
          if (!response.ok) throw new Error("No diagnostic capture is available to download.");
          const url = URL.createObjectURL(await response.blob());
          const link = document.createElement("a");
          link.href = url;
          link.download = "valvet-diagnostics.jsonl";
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) {
          if (devlogStatus) devlogStatus.textContent = error.message || "Could not download the diagnostic capture.";
        }
      };
      const developerLock = document.getElementById("devmode-lock");
      if (developerLock) developerLock.onclick = async () => {
        try { await devtoolRequest("lock"); }
        catch (error) {
          if (devlogStatus) devlogStatus.textContent = error.message || "Could not lock developer settings.";
          return;
        }
        if (window.devSimStop) window.devSimStop();
        localStorage.removeItem("valvet-devmode");
        localStorage.setItem("valvet-set-tab", "look");
        if (developerTab) developerTab.hidden = true;
        if (developerCard) developerCard.hidden = true;
        applySetTab("look");
      };
      window.setInterval(() => {
        if (developerCard && !developerCard.hidden) refreshDevlogStatus();
      }, 5000);
      const frame = document.getElementById("app-frame");
      if (frame) {
        const frameMin = document.getElementById("frame-min");
        const frameMax = document.getElementById("frame-max");
        const frameClose = document.getElementById("frame-close");
        if (frameMin && window.valvetWin) frameMin.onclick = () => valvetWin("min");
        if (frameMax && window.valvetWin) frameMax.onclick = () => valvetWin("max");
        if (frameClose && window.valvetWin) frameClose.onclick = () => valvetWin("close");
        frame.addEventListener("pointerdown", (event) => {
          if (event.button !== 0 || event.target.closest("button")) return;
          if (window.valvetDrag) valvetDrag();
        });
        frame.addEventListener("dblclick", (event) => {
          if (event.target.closest("button") || !window.valvetWin) return;
          valvetWin("max");
        });
        const logo = document.querySelector("aside .logo");
        if (logo) {
          logo.addEventListener("pointerdown", (event) => {
            if (event.button !== 0 || !window.valvetDrag) return;
            valvetDrag();
          });
          logo.addEventListener("dblclick", () => { if (window.valvetWin) valvetWin("max"); });
        }
      }
      function paintHidePages() {
        const host = document.getElementById("hide-pages");
        if (!host || host.dataset.bound) return;
        host.dataset.bound = "1";
        for (const name of TABS) {
          if (name === "live" || name === "settings") continue;
          const button = document.getElementById("tab-" + name);
          if (!button) continue;
          const label = el("label");
          const box = document.createElement("input");
          box.type = "checkbox";
          box.checked = !tabHidden(name);
          box.onchange = () => {
            const next = hiddenTabs().filter((id) => id !== name);
            if (!box.checked) next.push(name);
            localStorage.setItem("valvet-hidden-tabs", JSON.stringify(next));
            if (tabHidden(tab)) setTab("live");
            else setTab(tab);
          };
          label.append(box, document.createTextNode(" " + (button.textContent || name)));
          host.append(label);
        }
      }
      paintHidePages();
      applyHiddenNav();
      const logBtn = document.getElementById("set-log");
      const logBox = document.getElementById("app-log");
      const logRefresh = document.getElementById("set-log-refresh");
      const logCopy = document.getElementById("set-log-copy");
      const paintLogButtons = () => {
        const open = !!(logBox && !logBox.hidden);
        if (logBtn) {
          logBtn.textContent = open ? "Hide log" : "Open log";
          logBtn.setAttribute("aria-expanded", open ? "true" : "false");
        }
        if (logRefresh) logRefresh.hidden = !open;
        if (logCopy) logCopy.hidden = !open;
      };
      const readLog = async () => {
        if (!logBox) return;
        logBox.hidden = false;
        logBox.textContent = "Reading…";
        paintLogButtons();
        try {
          const data = await (await fetch("/api/log", { cache: "no-store" })).json();
          logBox.textContent = (data && data.text) || "Nothing logged yet.";
        } catch {
          logBox.textContent = "Couldn't read the log.";
        }
        logBox.scrollTop = logBox.scrollHeight;
      };
      if (logBtn) logBtn.onclick = async () => {
        if (!logBox) return;
        if (!logBox.hidden) { logBox.hidden = true; paintLogButtons(); return; }
        await readLog();
      };
      if (logRefresh) logRefresh.onclick = () => { readLog(); };
      if (logCopy) logCopy.onclick = async () => {
        const text = (logBox && logBox.textContent) || "";
        try {
          await navigator.clipboard.writeText(text);
          logCopy.textContent = "Copied";
        } catch {
          logCopy.textContent = "Couldn't copy";
        }
        setTimeout(() => { logCopy.textContent = "Copy"; }, 1500);
      };
      paintLogButtons();
      const uninstallBtn = document.getElementById("set-uninstall");
      if (uninstallBtn) uninstallBtn.onclick = async () => {
        const note = document.getElementById("set-uninstall-note");
        if (typeof window.valvetUninstall !== "function") {
          if (note) note.textContent = "Uninstall is only available in the Valvet desktop app on Windows.";
          return;
        }
        if (note) note.textContent = "Closing Valvet and opening the uninstaller…";
        try { await window.valvetUninstall(); }
        catch {
          if (note) note.textContent = "Couldn't start the uninstaller. Run Uninstall Valvet from the Start menu instead.";
        }
      };
      const AGENT_LIGHT = { Jett: "#9ad7ff", Phoenix: "#ff6a2a", Sage: "#3dce9a", Reyna: "#c94bff", Raze: "#ffb020", Omen: "#7a5cff", Killjoy: "#ffd23a", Cypher: "#d7c4a1", Sova: "#4aa3ff", Breach: "#ff7a3c", Brimstone: "#ff5a3c", Viper: "#3dce6a", Skye: "#7dffb2", Yoru: "#6a7cff", Astra: "#c9a6ff", "KAY/O": "#d7dde8", Chamber: "#e6c27a", Neon: "#3dfff2", Fade: "#c98bff", Harbor: "#3db7ff", Gekko: "#b6ff4a", Deadlock: "#e7e2dc", Iso: "#9aa4ff", Clove: "#e7a0ff", Vyse: "#c6ff4a", Tejo: "#ff5a3c", Waylay: "#8af0ff" };
      function queryMatches(text, rows) {
        const words = String(text || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
        if (!words.length) return rows || [];
        return (rows || []).filter((match) => {
          let blob = [(match.map || ""), (match.mode || ""), (match.side || "")].concat((match.players || []).map((player) => (player.name || "") + " " + (player.tag || "") + " " + (player.agent || ""))).join(" ").toLowerCase();
          if (typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.searchBlob) blob += " " + VALVET_EXTRA.searchBlob(match);
          return words.every((word) => blob.includes(word));
        });
      }
      async function saveHeatPicture(map, spots, tone, name) {
        const canvas = document.createElement("canvas");
        canvas.width = 1024;
        canvas.height = 1024;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#140910";
        ctx.fillRect(0, 0, 1024, 1024);
        try {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.src = map.displayIcon;
          await img.decode();
          ctx.drawImage(img, 0, 0, 1024, 1024);
        } catch {}
        const heat = heatLayer(spots, tone);
        await heat.decode();
        ctx.drawImage(heat, 0, 0, 1024, 1024);
        let data = heat.src;
        try { data = canvas.toDataURL("image/png"); } catch {}
        const res = await fetch("/api/picture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "heat-" + String(name || "map").toLowerCase() + "-" + tone + ".png", data }) });
        const body = await res.json();
        if (!body.ok) throw new Error(body.error || "save failed");
        return body.path || "";
      }
      function lightEvent(name) {
        const defaults = { kill: "#28dc78", death: "#dc2846", clutch: "#ffc440", queue: "#ff5fa2" };
        const raw = String(localStorage.getItem("valvet-light-" + name) || defaults[name] || "#ff5fa2").trim();
        const hex = raw.replace("#", "");
        if (!/^[0-9a-fA-F]{6}$/.test(hex)) return;
        lightRoom(parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16));
      }
      function lightRoom(r, g, b) {
        const kind = localStorage.getItem("valvet-lights") || "off";
        if (!kind || kind === "off") return;
        fetch("/api/lights", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, open: localStorage.getItem("valvet-openrgb") || "127.0.0.1", wled: localStorage.getItem("valvet-wled") || "", r, g, b }) }).catch(() => {});
      }
      function notePop(data) {
        const start = Number(localStorage.getItem("valvet-queue-start") || 0);
        const wait = start ? Math.max(0, Date.now() - start) : 0;
        const you = ((data && data.players) || []).find((player) => player.you) || ((data && data.party) || []).find((player) => player.you);
        const rows = readJSON("valvet-pops") || [];
        rows.push({ t: Date.now(), hour: new Date().getHours(), wait, mode: (data && (data.mode || data.queue)) || "", rank: (you && you.rank) || "" });
        writeJSON("valvet-pops", rows.slice(-180));
        localStorage.removeItem("valvet-queue-start");
        paintQueueClock();
      }
      function paintQueueClock() {
        const node = document.getElementById("queue-clock");
        if (!node) return;
        const rows = readJSON("valvet-pops") || [];
        if (!rows.length) { node.textContent = "Queue pops will land here after a few games."; return; }
        const byHour = {};
        for (const row of rows) {
          const hour = row.hour;
          byHour[hour] = byHour[hour] || [];
          if (row.wait) byHour[hour].push(row.wait);
        }
        let best = null;
        for (const [hour, waits] of Object.entries(byHour)) {
          if (!waits.length) continue;
          const avg = waits.reduce((sum, value) => sum + value, 0) / waits.length;
          if (!best || avg < best.avg) best = { hour: Number(hour), avg };
        }
        node.textContent = best ? "Fastest pops around " + String(best.hour).padStart(2, "0") + ":00, about " + Math.round(best.avg / 1000) + "s, from " + rows.length + " queues on this PC." : rows.length + " queues saved.";
      }
      function spawnMotes(anchor, up) {
        const box = anchor.getBoundingClientRect();
        const cx = box.left + box.width / 2;
        const cy = box.top + box.height / 2;
        for (let i = 0; i < 16; i++) {
          const mote = document.createElement("i");
          mote.className = "mote";
          const sx = up ? cx + (Math.random() - 0.5) * 180 : cx;
          const sy = up ? cy + 80 + Math.random() * 90 : cy;
          mote.style.left = sx + "px";
          mote.style.top = sy + "px";
          document.body.append(mote);
          const tx = up ? cx : cx + (Math.random() - 0.5) * 160;
          const ty = up ? cy : cy - 40 - Math.random() * 80;
          mote.animate([{ transform: "translate(0,0)", opacity: 1 }, { transform: "translate(" + (tx - sx) + "px," + (ty - sy) + "px)", opacity: 0.1 }], { duration: 700 + Math.random() * 400, easing: "cubic-bezier(.2,.7,.2,1)" }).finished.then(() => mote.remove()).catch(() => mote.remove());
        }
      }
      let lastMoteKey = "";
      function stageLive(data) {
        const phase = (data && data.phase) || "";
        if (phase === "In queue" && !localStorage.getItem("valvet-queue-start")) localStorage.setItem("valvet-queue-start", String(Date.now()));
        if (phase !== "In queue") localStorage.removeItem("valvet-queue-start");
        const you = ((data && data.players) || []).find((player) => player.you);
        const saved = readJSON("valvet-colours") || {};
        document.documentElement.style.setProperty("--accent", saved.accent || "#ff5fa2");
        const ranked = /comp/i.test((data.queue || "") + " " + (data.mode || ""));
        const moteKey = ranked && you ? (you.rank || "") + ":" + (you.rr || "") : "";
        if (moteKey && lastMoteKey && moteKey !== lastMoteKey) {
          const coin = document.querySelector("#board .coin");
          if (coin) spawnMotes(coin, Number(String(moteKey).split(":")[1] || 0) >= Number(String(lastMoteKey).split(":")[1] || 0));
        }
        if (moteKey) lastMoteKey = moteKey;
        paintQueueClock();
      }
      async function openDirector(match) {
        match = Object.assign({}, match || {});
        if (match.id && !(match.edges || []).length) {
          try {
            const data = await (await fetch("/api/replay?id=" + encodeURIComponent(match.id), { cache: "no-store" })).json();
            if (data && data.ok) {
              if ((data.edges || []).length) match.edges = data.edges;
              if ((data.rounds || []).length) match.rounds = data.rounds;
              if ((data.buys || []).length) match.buys = data.buys;
              if ((data.players || []).length) match.players = data.players;
            }
          } catch {}
        }
        const old = document.getElementById("director");
        if (old) old.remove();
        const box = el("div", "map-lightbox");
        box.id = "director";
        const stage = el("div", "director-stage");
        const play = el("div", "director-play");
        const mapWrap = el("div", "director-map");
        const board = el("div", "director-board");
        const canvas = document.createElement("canvas");
        canvas.width = 760;
        canvas.height = 760;
        const pinsLayer = el("div", "director-pins");
        board.append(canvas, pinsLayer);
        mapWrap.append(board);
        const side = el("aside", "director-side");
        const sideKicker = el("div", "eyebrow", "Map");
        const sideTitle = el("h2", null, mapName(match.map) || "Match");
        const sideCopy = el("p", "sub", "");
        const sideRound = el("p", "sub", "");
        const sideBuy = el("p", "director-buy", "");
        const events = el("div", "director-events");
        side.append(sideKicker, sideTitle, sideCopy, sideRound, sideBuy, events);
        play.append(mapWrap, side);
        const bar = el("div", "director-bar");
        const playBtn = el("button", "tiny solid", "Pause");
        const prev = el("button", "tiny", "Prev");
        const next = el("button", "tiny", "Next");
        const roundLabel = el("b", null, "Round");
        const speeds = el("div", "director-speeds");
        const full = el("button", "tiny", "Full screen");
        const saveVid = el("button", "tiny", "Save video");
        const lensAll = el("button", "tiny on", "All");
        const lensKills = el("button", "tiny", "Your kills");
        const lensDeaths = el("button", "tiny", "Your deaths");
        const lensClutch = el("button", "tiny", "Clutch");
        const mark = el("span", "director-mark", "");
        playBtn.type = prev.type = next.type = full.type = saveVid.type = lensAll.type = lensKills.type = lensDeaths.type = lensClutch.type = "button";
        for (const [label, value] of [["Slow", 0.35], ["Normal", 1], ["Fast", 2]]) {
          const button = el("button", "tiny" + (value === 1 ? " on" : ""), label);
          button.type = "button";
          button.dataset.rate = String(value);
          speeds.append(button);
        }
        bar.append(playBtn, prev, roundLabel, next, lensAll, lensKills, lensDeaths, lensClutch, speeds, saveVid, full, mark);
        const close = el("button", "tiny solid map-close", "Close");
        close.type = "button";
        stage.append(play, bar);
        box.append(close, stage);
        document.body.append(box);
        const sheet = document.getElementById("matchbox");
        const reopenSheet = !!(sheet && !sheet.hidden);
        if (reopenSheet) sheet.hidden = true;
        let roster = match.players || [];
        const youPlayer = (() => {
          const marked = roster.filter((player) => player.you && String(player.puuid || "").trim());
          const account = String((document.getElementById("you-name") || {}).textContent || "").trim().toLowerCase();
          if (account && account !== "waiting" && account !== "this pc") {
            const named = roster.find((player) => String(player.name || "").trim().toLowerCase() === account);
            if (named) return named;
          }
          return marked[0] || roster.find((player) => player.you) || null;
        })();
        const youId = String((youPlayer && youPlayer.puuid) || "").toLowerCase();
        const youName = String((youPlayer && youPlayer.name) || "").trim().toLowerCase();
        const you = youName;
        const isYou = (name) => {
          const text = String(name || "").trim().toLowerCase();
          if (!text) return false;
          if (text === "you" || text.startsWith("you ·")) return true;
          return !!youName && youName !== "player" && youName !== "hidden" && text === youName;
        };
        const weak = (name) => {
          const text = String(name || "").trim().toLowerCase();
          return !text || text === "player" || text === "hidden";
        };
        const GUNS = {
          "29a0cfab-485b-f5d5-779a-b59f85e204a8": "Classic",
          "42da8ccc-40d5-affc-beec-15aa47b42eda": "Shorty",
          "44d4e95c-4157-0037-81b2-17841bf2e8e3": "Frenzy",
          "1baa85b4-4c70-1284-64bb-6481dfc3bb4e": "Ghost",
          "410b2e0b-4ceb-1321-1727-20858f7f3477": "Bandit",
          "e336c6b8-418d-9340-d77f-7a9e4cfe0702": "Sheriff",
          "f7e1b454-4ad4-1063-ec0a-159e56b58941": "Stinger",
          "462080d1-4035-2937-7c09-27aa2a5c27a7": "Spectre",
          "910be174-449b-c412-ab22-d0873436b21b": "Bucky",
          "ec845bf4-4f79-ddda-a3da-0db3774b2794": "Judge",
          "ae3de142-4d85-2547-dd26-4e90bed35cf7": "Bulldog",
          "4ade7faa-4cf1-8376-95ef-39884480959b": "Guardian",
          "ee8e8d15-496b-07ac-e5f6-8fae5d4c7b1a": "Phantom",
          "9c82e19d-4575-0200-1a81-3eacf00cf872": "Vandal",
          "8db0a1bf-4a50-832a-4566-faaaa6d250ca": "Warden",
          "c4883e50-4494-202c-3ec3-6b8a9284f00b": "Marshal",
          "5f0aaf7a-4289-3998-d5ff-eb9a5cf7ef5c": "Outlaw",
          "a03b24d3-4319-996d-0f8c-94bbfba1dfc7": "Operator",
          "55d8a0f4-4274-ca67-fe2c-06ab45efdf58": "Ares",
          "63e6c2b6-4a8e-869c-3d4c-e38355226584": "Odin",
          "2f59173c-4bed-b6c3-2191-dea9b58be9c7": "Melee",
        };
        const ABILITY = { grenadeability: "Grenade", ability1: "Ability", ability2: "Signature", ultimate: "Ultimate" };
        const gunName = (raw) => {
          const text = String(raw || "").trim();
          if (!text) return "";
          const known = GUNS[text.toLowerCase()] || ABILITY[text.toLowerCase()];
          if (known) return known;
          if (/^[0-9a-f-]{36}$/i.test(text)) return "";
          return text;
        };
        const near = (spot, x, y, round) => spot && (!spot.round || spot.round === round) && Math.abs(Number(spot.x) - Number(x)) < 50 && Math.abs(Number(spot.y) - Number(y)) < 50;
        const playerFor = (id, name) => roster.find((player) => id && String(player.puuid || "").toLowerCase() === id) || roster.find((player) => name && !weak(name) && String(player.name || "").toLowerCase() === String(name).toLowerCase());
        const isMineEdge = (edge, side) => {
          const id = String((side === "k" ? edge.kid : edge.vid) || "").toLowerCase();
          const raw = String((side === "k" ? edge.killer : edge.victim) || "").trim().toLowerCase();
          const account = String((document.getElementById("you-name") || {}).textContent || "").trim().toLowerCase();
          const named = account && account !== "waiting" && account !== "this pc" ? roster.find((player) => String(player.name || "").trim().toLowerCase() === account) : null;
          const marked = roster.find((player) => player.you && String(player.puuid || "").trim());
          const mine = named || marked || roster.find((player) => player.you) || null;
          const mineId = String((mine && mine.puuid) || youId || "").toLowerCase();
          const mineName = String((mine && mine.name) || youName || "").trim().toLowerCase();
          if (mineId && id) return id === mineId;
          if (raw === "you" || raw.startsWith("you ·")) return true;
          if (mineName && mineName !== "player" && mineName !== "hidden" && raw === mineName) return true;
          return false;
        };
        const personLabel = (edge, side) => {
          const id = String((side === "k" ? edge.kid : edge.vid) || "").toLowerCase();
          const raw = side === "k" ? edge.killer : edge.victim;
          const player = playerFor(id, raw);
          const mine = isMineEdge(edge, side);
          const youPlayer = roster.find((person) => person.you);
          const agent = (player && player.agent && player.agent !== "Locked" && player.agent !== "Picking" ? player.agent : "") || (mine && youPlayer && youPlayer.agent && youPlayer.agent !== "Locked" ? youPlayer.agent : "");
          if (mine) return agent ? "You · " + agent : "You";
          if (!weak(raw)) return raw;
          return agent || "Player";
        };
        const mineSide = (edge, side) => isMineEdge(edge, side);
        const edgesIn = (round) => {
          let local = edges.filter((edge) => edge.round === round);
          if (lens === "kills") local = local.filter((edge) => isMineEdge(edge, "k"));
          if (lens === "deaths") local = local.filter((edge) => isMineEdge(edge, "v"));
          return local;
        };
        const ctx = canvas.getContext("2d");
        const book = await mapBook();
        if (!document.body.contains(box)) return;
        const map = book[mapName(match.map)] || {};
        const places = calloutPins(map);
        const placeScale = (n) => (18 + n / 100 * 724) / 760 * 100;
        const pinNodes = [];
        for (const pin of places) {
          const mark = el("span", "call", pin.label);
          mark.style.left = placeScale(pin.x) + "%";
          mark.style.top = placeScale(pin.y) + "%";
          pinsLayer.append(mark);
          pinNodes.push({ node: mark, x: pin.x, y: pin.y });
        }
        sideCopy.textContent = "Pink is you. Green is the killer. Red is the death.";
        const img = new Image();
        if (map.displayIcon) {
          img.crossOrigin = "anonymous";
          img.src = cachedArt(map.displayIcon);
        }
        let edges = (match.edges || []).slice().sort((a, b) => a.round - b.round || a.t - b.t);
        let lens = "all";
        let rounds = [];
        const roundHit = (n) => {
          if (lens === "clutch") {
            const beat = (match.rounds || []).find((item) => item.n === n);
            return !!(beat && beat.vs > 0);
          }
          const local = edges.filter((edge) => edge.round === n);
          if (lens === "kills") return local.some((edge) => mineSide(edge, "k"));
          if (lens === "deaths") return local.some((edge) => mineSide(edge, "v"));
          return true;
        };
        const syncRounds = () => {
          rounds = [];
          for (const edge of edges) if (!rounds.includes(edge.round) && roundHit(edge.round)) rounds.push(edge.round);
          if (lens === "clutch") {
            for (const beat of match.rounds || []) if (beat.vs > 0 && !rounds.includes(beat.n)) rounds.push(beat.n);
            rounds.sort((a, b) => a - b);
          }
        };
        syncRounds();
        let index = 0;
        let rate = 1;
        let elapsed = 0;
        let stamp = performance.now();
        let playing = true;
        let alive = true;
        let listed = -1;
        let shown = -2;
        let solo = -1;
        let frameId = 0;
        const scheduleDraw = () => {
          if (!alive || frameId) return;
          frameId = requestAnimationFrame((now) => {
            frameId = 0;
            draw(now);
          });
        };
        const motionObserver = new MutationObserver(() => {
          if (playing && document.body.dataset.motion !== "still") scheduleDraw();
        });
        motionObserver.observe(document.body, { attributes: true, attributeFilter: ["data-motion"] });
        const onKey = (event) => {
          if (event.key !== "Escape" || document.fullscreenElement) return;
          stop();
        };
        const stop = () => {
          alive = false;
          if (frameId) cancelAnimationFrame(frameId);
          frameId = 0;
          motionObserver.disconnect();
          document.removeEventListener("keydown", onKey);
          document.removeEventListener("fullscreenchange", syncFull);
          if (document.fullscreenElement === box) document.exitFullscreen().catch(() => {});
          box.remove();
          if (reopenSheet && sheet) sheet.hidden = false;
        };
        const syncFull = () => { full.textContent = document.fullscreenElement === box ? "Window" : "Full screen"; };
        document.addEventListener("keydown", onKey);
        document.addEventListener("fullscreenchange", syncFull);
        close.onclick = stop;
        box.addEventListener("click", (event) => { if (event.target === box) stop(); });
        const span = () => 4200 / rate;
        const localOf = () => edgesIn(rounds.length ? rounds[index] : 0);
        const jump = (delta) => {
          if (!rounds.length) return;
          index = Math.max(0, Math.min(rounds.length - 1, index + delta));
          elapsed = 0;
          listed = -1;
          solo = -1;
          scheduleDraw();
        };
        const showKill = (killAt) => {
          const local = localOf();
          const t = local.length ? 0.86 * (killAt + 1) / local.length : 1;
          elapsed = Math.min(0.98, t) * span();
          playing = false;
          playBtn.textContent = "Play";
          solo = killAt;
          scheduleDraw();
        };
        prev.onclick = () => jump(-1);
        next.onclick = () => jump(1);
        playBtn.onclick = () => {
          playing = !playing;
          if (playing) solo = -1;
          playBtn.textContent = playing ? "Pause" : "Play";
          if (playing && rounds.length && elapsed >= span() && index >= rounds.length - 1) elapsed = 0;
          scheduleDraw();
        };
        speeds.onclick = (event) => {
          const button = event.target.closest("button");
          if (!button) return;
          const nextRate = Number(button.dataset.rate) || 1;
          const t = elapsed / span();
          rate = nextRate;
          elapsed = t * span();
          for (const node of speeds.querySelectorAll("button")) node.classList.toggle("on", node === button);
          scheduleDraw();
        };
        const setLens = (next, button) => {
          lens = next;
          for (const node of [lensAll, lensKills, lensDeaths, lensClutch]) node.classList.toggle("on", node === button);
          syncRounds();
          index = 0;
          elapsed = 0;
          listed = -1;
          solo = -1;
          playing = true;
          playBtn.textContent = "Pause";
          if ((next === "kills" || next === "deaths") && rounds.length) showKill(0);
          scheduleDraw();
        };
        lensAll.onclick = () => setLens("all", lensAll);
        lensKills.onclick = () => setLens("kills", lensKills);
        lensDeaths.onclick = () => setLens("deaths", lensDeaths);
        lensClutch.onclick = () => setLens("clutch", lensClutch);
        saveVid.onclick = async () => {
          if (saveVid.dataset.busy === "1") return;
          const fail = (text) => {
            saveVid.dataset.busy = "";
            saveVid.textContent = text;
            setTimeout(() => { saveVid.textContent = "Save video"; }, 1800);
          };
          if (!canvas.captureStream || typeof MediaRecorder === "undefined") {
            fail("Not on this PC");
            return;
          }
          let mime = "video/webm";
          const mp4s = ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4"];
          if (MediaRecorder.isTypeSupported) {
            for (const next of mp4s) {
              if (MediaRecorder.isTypeSupported(next)) { mime = next; break; }
            }
            if (mime === "video/webm" && MediaRecorder.isTypeSupported("video/webm;codecs=vp8")) mime = "video/webm;codecs=vp8";
          }
          let stream;
          try { stream = canvas.captureStream(30); }
          catch { fail("Not on this PC"); return; }
          let rec;
          try { rec = new MediaRecorder(stream, { mimeType: mime }); }
          catch {
            try { mime = "video/webm"; rec = new MediaRecorder(stream); }
            catch { fail("Not on this PC"); return; }
          }
          const chunks = [];
          const ext = mime.indexOf("mp4") >= 0 ? "mp4" : "webm";
          const when = new Date();
          const pad = (n) => String(n).padStart(2, "0");
          const clip = "valvet-round-" + when.getFullYear() + pad(when.getMonth() + 1) + pad(when.getDate()) + "-" + pad(when.getHours()) + pad(when.getMinutes()) + pad(when.getSeconds()) + "." + ext;
          rec.ondataavailable = (event) => { if (event.data && event.data.size) chunks.push(event.data); };
          rec.onerror = () => fail("Couldn't save");
          rec.onstop = () => {
            const blob = new Blob(chunks, { type: ext === "mp4" ? "video/mp4" : "video/webm" });
            if (blob.size < 800) { fail("Nothing recorded"); return; }
            const reader = new FileReader();
            reader.onload = async () => {
              try {
                const result = await (await fetch("/api/picture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: clip, data: reader.result, video: true }) })).json();
                if (result && result.ok) {
                  saveVid.dataset.busy = "";
                  saveVid.dataset.note = "Saved. Open it from Settings, Storage.";
                  saveVid.textContent = "Saved";
                  setTimeout(() => { saveVid.dataset.note = ""; }, 4000);
                } else fail((result && result.error) || "Couldn't save");
              } catch { fail("Couldn't save"); }
              setTimeout(() => { if (saveVid.textContent === "Saved") saveVid.textContent = "Save video"; }, 2200);
            };
            reader.onerror = () => fail("Couldn't save");
            reader.readAsDataURL(blob);
          };
          saveVid.dataset.busy = "1";
          saveVid.dataset.note = "Recording this round";
          saveVid.textContent = "Saving…";
          setLens("all", lensAll);
          index = 0;
          elapsed = 0;
          playing = true;
          solo = -1;
          playBtn.textContent = "Pause";
          try { rec.start(250); }
          catch { fail("Not on this PC"); return; }
          const started = performance.now();
          const watch = () => {
            if (!alive) { try { rec.stop(); } catch {} return; }
            const done = rounds.length ? index >= rounds.length - 1 && elapsed >= span() : performance.now() - started > 8000;
            if (done) { try { rec.stop(); } catch {} return; }
            setTimeout(watch, 300);
          };
          setTimeout(watch, 600);
        };
        full.onclick = () => {
          if (document.fullscreenElement === box) document.exitFullscreen().catch(() => {});
          else if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
        };
        const placeOf = (x, y) => {
          const spot = plotSpot(map, { x, y });
          if (!spot || !places.length) return "";
          let best = places[0];
          let dist = Infinity;
          for (const pin of places) {
            const d = (pin.x - spot.x) ** 2 + (pin.y - spot.y) ** 2;
            if (d < dist) { dist = d; best = pin; }
          }
          return best.label || "";
        };
        const clockOf = (ms) => {
          const s = Math.max(0, Math.round(Number(ms) / 1000));
          return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
        };
        const paintList = (local) => {
          if (listed === index) return;
          listed = index;
          shown = -2;
          events.replaceChildren();
          if (!local.length) {
            events.append(el("p", "sub", "This round has no kill lines."));
            return;
          }
          local.forEach((edge, at) => {
            const mineKill = mineSide(edge, "k");
            const mineDeath = mineSide(edge, "v");
            const row = el("button", "director-event" + (mineKill ? " you-kill" : mineDeath ? " you-death" : ""));
            row.type = "button";
            const title = document.createElement("div");
            const killer = el("b", mineKill ? "who" : "", personLabel(edge, "k"));
            const victim = el("b", mineDeath ? "who" : "", personLabel(edge, "v"));
            title.append(killer, document.createTextNode(" killed "), victim);
            const bits = [clockOf(edge.t), gunName(edge.gun), placeOf(edge.vx, edge.vy) || placeOf(edge.kx, edge.ky)].filter(Boolean);
            if (edge.first) bits.push("First blood");
            if (edge.trade) bits.push("Trade");
            if (edge.ult) bits.push("Ult");
            row.append(title, el("span", null, bits.join(" · ")));
            row.onclick = () => showKill(at);
            events.append(row);
          });
        };
        const paintMark = (local) => {
          if (saveVid.dataset.note) {
            mark.className = "director-mark";
            mark.textContent = saveVid.dataset.note;
            return;
          }
          const kill = local.some((edge) => mineSide(edge, "k"));
          const death = local.some((edge) => mineSide(edge, "v"));
          mark.className = "director-mark" + (kill && death ? " both" : kill ? " kill" : death ? " death" : "");
          mark.textContent = kill && death ? "Your kill and death" : kill ? "Your kill" : death ? "Your death" : "No kill or death";
        };
        const iconCache = new Map();
        const agentImage = (edge, side) => {
          const player = playerFor(side === "k" ? edge.kid : edge.vid, side === "k" ? edge.killer : edge.victim);
          const url = player && player.agentIcon;
          if (!url) return null;
          const src = cachedArt(url);
          let img = iconCache.get(src);
          if (!img) {
            img = new Image();
            img.src = src;
            iconCache.set(src, img);
          }
          return img.complete && img.naturalWidth ? img : null;
        };
        const draw = (now) => {
          if (!alive || !document.body.contains(box)) return;
          if (playing) elapsed += now - stamp;
          stamp = now;
          const length = span();
          let t = rounds.length ? Math.min(1, elapsed / length) : 1;
          if (playing && t >= 1 && rounds.length && index < rounds.length - 1 && elapsed >= length + 280) {
            index += 1;
            elapsed = 0;
            t = 0;
            listed = -1;
          }
          const round = rounds.length ? rounds[index] : 0;
          const local = edgesIn(round);
          const beat = (match.rounds || []).find((item) => item.n === round);
          paintMark(local);
          paintList(local);
          const buys = (match.buys || []).filter((row) => row.round === round);
          const youBuy = buys.find((row) => (youId && String(row.id || "").toLowerCase() === youId) || String(row.name || "").startsWith("You"));
          const fullN = buys.filter((row) => row.buy === "Full").length;
          const forceN = buys.filter((row) => row.buy === "Force").length;
          const ecoN = buys.filter((row) => row.buy === "Eco").length;
          const ults = buys.filter((row) => row.ult).map((row) => row.name || "Player");
          sideBuy.textContent = buys.length ? ["You " + ((youBuy && youBuy.buy) || "—") + (youBuy && youBuy.gun ? " · " + youBuy.gun : ""), fullN + " full", forceN + " force", ecoN + " eco", ults.length ? "Ult " + ults.slice(0, 3).join(", ") : ""].filter(Boolean).join(" · ") : "";
          roundLabel.textContent = rounds.length ? "Round " + round : "No lines";
          sideRound.textContent = [beat ? (beat.you ? "Won" : "Lost") : "", beat && beat.how, beat && beat.side, "Pink is you. Green kills. Red is the death."].filter(Boolean).join(" · ");
          prev.disabled = index <= 0;
          next.disabled = !rounds.length || index >= rounds.length - 1;
          const count = local.length ? Math.max(1, Math.ceil(local.length * Math.min(1, t / 0.86))) : 0;
          const focus = solo >= 0 ? solo : count - 1;
          if (focus !== shown) {
            shown = focus;
            events.querySelectorAll("button").forEach((node, at) => node.classList.toggle("on", at === focus));
            const on = events.querySelector(".on");
            if (on) on.scrollIntoView({ block: "nearest" });
          }
          ctx.fillStyle = "#10080d";
          ctx.fillRect(0, 0, 760, 760);
          if (img.complete && img.naturalWidth) ctx.drawImage(img, 18, 18, 724, 724);
          const px = (spot) => 18 + spot.x / 100 * 724;
          const py = (spot) => 18 + spot.y / 100 * 724;
          const paintSpike = (x, y, label, color) => {
            if (!x && !y) return;
            const spot = plotSpot(map, { x, y });
            if (!spot) return;
            ctx.fillStyle = color;
            ctx.fillRect(px(spot) - 7, py(spot) - 7, 14, 14);
            ctx.font = "700 12px Segoe UI";
            ctx.fillStyle = color;
            ctx.fillText(label, px(spot) + 12, py(spot) + 4);
          };
          if (beat) {
            paintSpike(beat.px, beat.py, ["Spike", beat.site, beat.planter].filter(Boolean).join(" "), "#e2b657");
            paintSpike(beat.dx, beat.dy, ["Defuse", beat.defuser].filter(Boolean).join(" "), "#7ec8ff");
          }
          const visible = solo >= 0 && solo < local.length ? [local[solo]] : local.slice(0, count);
          const hot = [];
          const pushSpot = (x, y) => {
            const spot = plotSpot(map, { x, y });
            if (spot) hot.push(spot);
          };
          for (const edge of visible) {
            pushSpot(edge.kx, edge.ky);
            pushSpot(edge.vx, edge.vy);
          }
          if (beat) {
            pushSpot(beat.px, beat.py);
            pushSpot(beat.dx, beat.dy);
          }
          for (const pin of pinNodes) {
            const covered = hot.some((spot) => (pin.x - spot.x) ** 2 + (pin.y - spot.y) ** 2 < 420);
            pin.node.classList.toggle("back", covered);
            pin.node.style.opacity = covered ? "0" : "";
          }
          visible.forEach((edge, at) => {
            const killer = plotSpot(map, { x: edge.kx, y: edge.ky });
            const victim = plotSpot(map, { x: edge.vx, y: edge.vy });
            const mineKill = mineSide(edge, "k");
            const mineDeath = mineSide(edge, "v");
            const fade = solo >= 0 || at === visible.length - 1 ? 1 : 0.4;
            const color = mineKill ? "#ff5fa2" : mineDeath ? "#ff4d6a" : "rgba(61,206,134," + (0.85 * fade) + ")";
            if (killer && victim) {
              ctx.save();
              ctx.lineCap = "round";
              ctx.lineJoin = "round";
              ctx.strokeStyle = color;
              ctx.globalAlpha = 0.28 * fade;
              ctx.lineWidth = mineKill || mineDeath ? 12 : 8;
              ctx.beginPath();
              ctx.moveTo(px(killer), py(killer));
              ctx.lineTo(px(victim), py(victim));
              ctx.stroke();
              ctx.globalAlpha = fade;
              ctx.lineWidth = mineKill || mineDeath ? 3.4 : 2.2;
              ctx.stroke();
              ctx.restore();
              const ang = Math.atan2(py(victim) - py(killer), px(victim) - px(killer));
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.moveTo(px(victim), py(victim));
              ctx.lineTo(px(victim) - 14 * Math.cos(ang - 0.45), py(victim) - 14 * Math.sin(ang - 0.45));
              ctx.lineTo(px(victim) - 14 * Math.cos(ang + 0.45), py(victim) - 14 * Math.sin(ang + 0.45));
              ctx.closePath();
              ctx.fill();
            }
            const paintDot = (spot, name, killerDot) => {
              if (!spot) return;
              const mine = personLabel(edge, killerDot ? "k" : "v").startsWith("You");
              const icon = agentImage(edge, killerDot ? "k" : "v");
              ctx.globalAlpha = fade;
              if (icon) {
                ctx.save();
                ctx.beginPath();
                ctx.arc(px(spot), py(spot), mine ? 14 : 11, 0, Math.PI * 2);
                ctx.clip();
                ctx.drawImage(icon, px(spot) - (mine ? 14 : 11), py(spot) - (mine ? 14 : 11), mine ? 28 : 22, mine ? 28 : 22);
                ctx.restore();
              } else {
                ctx.beginPath();
                ctx.arc(px(spot), py(spot), mine ? 10 : 6, 0, Math.PI * 2);
                ctx.fillStyle = mine ? "#ff5fa2" : killerDot ? "#3dce86" : "#ff4d6a";
                ctx.fill();
              }
              ctx.globalAlpha = 1;
              if (mine) {
                ctx.lineWidth = 3;
                ctx.strokeStyle = "#fff7fa";
                ctx.beginPath();
                ctx.arc(px(spot), py(spot), icon ? 14 : 10, 0, Math.PI * 2);
                ctx.stroke();
              }
              const label = personLabel(edge, killerDot ? "k" : "v");
              ctx.font = mine ? "700 15px Segoe UI" : "600 13px Segoe UI";
              ctx.lineWidth = 4;
              ctx.strokeStyle = "#10080d";
              ctx.strokeText(label, px(spot) + 16, py(spot) - 10);
              ctx.fillStyle = mine ? "#ff5fa2" : "#fff7fa";
              ctx.fillText(label, px(spot) + 16, py(spot) - 10);
            };
            paintDot(killer, edge.killer, true);
            paintDot(victim, edge.victim, false);
            if (victim && at === visible.length - 1) {
              const pulse = (now / 700) % 1;
              ctx.beginPath();
              ctx.arc(px(victim), py(victim), 12 + pulse * 8, 0, Math.PI * 2);
              ctx.strokeStyle = "rgba(255,247,250," + ((1 - pulse) * 0.45).toFixed(3) + ")";
              ctx.lineWidth = 1.5;
              ctx.stroke();
            }
          });
          if (playing && document.body.dataset.motion !== "still") scheduleDraw();
        };
        scheduleDraw();
        const lined = (rows) => (rows || []).filter((edge) => (Number(edge.kx) || Number(edge.ky)) && (Number(edge.vx) || Number(edge.vy))).length;
        const weakRows = edges.filter((edge) => weak(edge.killer) || weak(edge.victim));
        if (match.id && edges.length && (weakRows.length * 2 >= edges.length || lined(edges) * 2 < edges.length)) {
          fetch("/api/replay?id=" + encodeURIComponent(match.id), { cache: "no-store" }).then((res) => res.json()).then((data) => {
            if (!alive || !data || !data.ok || !(data.edges || []).length) return;
            edges = data.edges.slice().sort((a, b) => a.round - b.round || a.t - b.t);
            if ((data.players || []).length) roster = data.players;
            syncRounds();
            index = Math.max(0, Math.min(rounds.length - 1, index));
            listed = -1;
            scheduleDraw();
          }).catch(() => {});
        }
      }
      const LIGHTS = {
        pink: [1.0, 0.45, 0.62],
        gold: [1.0, 0.78, 0.28],
        violet: [0.72, 0.48, 1.0],
        ice: [0.55, 0.86, 1.0],
        ember: [1.0, 0.32, 0.12],
      };
      const LIGHT_POWER = { faint: 0.035, soft: 0.07, bright: 0.13 };
      function lightState() {
        const color = LIGHTS[localStorage.getItem("valvet-light") || "off"];
        if (!color) return null;
        return { color, strength: LIGHT_POWER[localStorage.getItem("valvet-light-power") || "soft"] || LIGHT_POWER.soft };
      }
      function startEngine() {
        const canvas = document.getElementById("engine");
        if (canvas) {
          canvas.style.display = "none";
          canvas.dataset.live = "";
        }
        document.body.classList.add("engine-off");
      }
      async function bootWebGPU(canvas, mouse) {
        const adapter = await navigator.gpu.requestAdapter();
        if (!adapter) return false;
        const device = await adapter.requestDevice();
        const context = canvas.getContext("webgpu");
        if (!context) return false;
        const format = navigator.gpu.getPreferredCanvasFormat();
        context.configure({ device, format, alphaMode: "premultiplied" });
        const module = device.createShaderModule({ code: "struct U { res: vec2f, mouse: vec2f, time: f32, strength: f32, pad: vec2f, color: vec3f }; @group(0) @binding(0) var<uniform> u: U; @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { var p = array<vec2f, 4>(vec2f(-1.0,-1.0), vec2f(1.0,-1.0), vec2f(-1.0,1.0), vec2f(1.0,1.0)); return vec4f(p[i], 0.0, 1.0); } @fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f { let uv = pos.xy / u.res; let q = uv - vec2f(u.mouse.x, u.mouse.y); let d = length(q); let light = smoothstep(0.16, 0.0, d) * u.strength; return vec4f(u.color * light, light); }" });
        const pipeline = device.createRenderPipeline({
          layout: "auto",
          vertex: { module, entryPoint: "vs" },
          fragment: { module, entryPoint: "fs", targets: [{ format, blend: { color: { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" }, alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" } } }] },
          primitive: { topology: "triangle-strip" },
        });
        const uni = device.createBuffer({ size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uni } }] });
        const frame = () => {
          const state = lightState();
          if (!state) {
            canvas.style.display = "none";
            document.body.classList.add("engine-off");
            setTimeout(frame, 700);
            return;
          }
          canvas.style.display = "block";
          document.body.classList.remove("engine-off");
          const w = innerWidth;
          const h = innerHeight;
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          const data = new Float32Array(12);
          data[0] = canvas.width; data[1] = canvas.height; data[2] = mouse.x; data[3] = mouse.y; data[4] = performance.now() / 1000; data[5] = state.strength;
          data[8] = state.color[0]; data[9] = state.color[1]; data[10] = state.color[2];
          device.queue.writeBuffer(uni, 0, data);
          const encoder = device.createCommandEncoder();
          const pass = encoder.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: "clear", storeOp: "store" }] });
          pass.setPipeline(pipeline);
          pass.setBindGroup(0, bind);
          pass.draw(4);
          pass.end();
          device.queue.submit([encoder.finish()]);
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
        return true;
      }
      function bootWebGL(canvas, mouse) {
        const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true });
        if (!gl) return;
        const vert = "attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}";
        const frag = "precision mediump float;uniform vec2 r;uniform vec2 m;uniform float s;uniform vec3 c;void main(){vec2 u=gl_FragCoord.xy/r;vec2 q=u-vec2(m.x,1.0-m.y);float d=length(q);float light=smoothstep(0.16,0.0,d)*s;gl_FragColor=vec4(c*light,light);}";
        const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
        const program = gl.createProgram();
        gl.attachShader(program, compile(gl.VERTEX_SHADER, vert));
        gl.attachShader(program, compile(gl.FRAGMENT_SHADER, frag));
        gl.linkProgram(program);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const frame = () => {
          const state = lightState();
          if (!state) {
            canvas.style.display = "none";
            document.body.classList.add("engine-off");
            setTimeout(frame, 700);
            return;
          }
          canvas.style.display = "block";
          document.body.classList.remove("engine-off");
          const w = innerWidth;
          const h = innerHeight;
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.useProgram(program);
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          const loc = gl.getAttribLocation(program, "p");
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
          gl.uniform2f(gl.getUniformLocation(program, "r"), canvas.width, canvas.height);
          gl.uniform2f(gl.getUniformLocation(program, "m"), mouse.x, mouse.y);
          gl.uniform1f(gl.getUniformLocation(program, "s"), state.strength);
          gl.uniform3f(gl.getUniformLocation(program, "c"), state.color[0], state.color[1], state.color[2]);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }
      const queryBox = document.getElementById("match-query");
      if (queryBox) queryBox.oninput = () => { recentKey = ""; drawRecent(history); };
      const rangeBtn = document.getElementById("xh-range");
      function sensScale() {
        const saved = readJSON("valvet-cache-game");
        const row = ((saved && saved.rows) || []).find((item) => item && item.label === "Sensitivity");
        const sens = Number(String((row && row.value) || "").replace(",", "."));
        if (!Number.isFinite(sens) || sens <= 0) return 1;
        return Math.max(0.45, Math.min(2.4, sens / 0.28));
      }
      if (rangeBtn) {
        rangeBtn.title = "Hold. The gap opens from your sensitivity.";
        let rangeTimer = 0;
        let spread = 0;
        const tickRange = () => {
          spread = Math.min(42, spread + 0.55 * sensScale());
          paintCrosshair(document.getElementById("xh-preview"), (document.getElementById("xh-code") || {}).value || "", spread);
          rangeTimer = requestAnimationFrame(tickRange);
        };
        rangeBtn.onpointerdown = (event) => { event.preventDefault(); spread = 0; try { rangeBtn.setPointerCapture(event.pointerId); } catch {} tickRange(); };
        const stopRange = () => { cancelAnimationFrame(rangeTimer); spread = 0; paintCrosshair(document.getElementById("xh-preview"), (document.getElementById("xh-code") || {}).value || "", 0); };
        rangeBtn.onpointerup = stopRange;
        rangeBtn.onpointercancel = stopRange;
      }
      if (!readJSON("valvet-cache-game")) fetch("/api/game", { cache: "no-store" }).then((res) => res.json()).then((data) => { if (data && (data.rows || []).length) { writeJSON("valvet-cache-game", data); stampCache("valvet-cache-game"); } }).catch(() => {});
      const lightPick = document.getElementById("set-light");
      const lightPower = document.getElementById("set-light-power");
      if (lightPick) {
        const saved = localStorage.getItem("valvet-light") || "off";
        lightPick.value = [...lightPick.options].some((opt) => opt.value === saved) ? saved : "off";
        lightPick.onchange = () => { localStorage.setItem("valvet-light", lightPick.value); startEngine(); };
      }
      if (lightPower) {
        const saved = localStorage.getItem("valvet-light-power") || "soft";
        lightPower.value = [...lightPower.options].some((opt) => opt.value === saved) ? saved : "soft";
        lightPower.onchange = () => { localStorage.setItem("valvet-light-power", lightPower.value); startEngine(); };
      }
      const lights = document.getElementById("set-lights");
      const openHost = document.getElementById("set-openrgb");
      const wledHost = document.getElementById("set-wled");
      if (lights) {
        lights.value = localStorage.getItem("valvet-lights") || "off";
        lights.onchange = () => localStorage.setItem("valvet-lights", lights.value);
      }
      if (openHost) { openHost.value = localStorage.getItem("valvet-openrgb") || ""; openHost.onchange = () => localStorage.setItem("valvet-openrgb", openHost.value.trim()); }
      if (wledHost) { wledHost.value = localStorage.getItem("valvet-wled") || ""; wledHost.onchange = () => localStorage.setItem("valvet-wled", wledHost.value.trim()); }
      for (const [id, name, fallback] of [["light-kill", "kill", "#28dc78"], ["light-death", "death", "#dc2846"], ["light-clutch", "clutch", "#ffc440"], ["light-queue", "queue", "#ff5fa2"]]) {
        const input = document.getElementById(id);
        if (!input) continue;
        const saved = localStorage.getItem("valvet-light-" + name) || fallback;
        input.value = /^#[0-9a-fA-F]{6}$/.test(saved) ? saved : fallback;
        input.oninput = () => localStorage.setItem("valvet-light-" + name, input.value);
      }
      const lightTest = document.getElementById("set-light-test");
      if (lightTest) lightTest.onclick = () => lightRoom(255, 95, 162);
      const broadcast = document.getElementById("set-broadcast");
      if (broadcast) broadcast.onclick = () => {
        const url = typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.broadcastURL
          ? VALVET_EXTRA.broadcastURL()
          : "/broadcast?t=" + encodeURIComponent(window.valvetToken || "");
        window.open(url, "valvet-broadcast", "width=1100,height=260");
      };
      startEngine();
      paintQueueClock();
      const thanks = document.getElementById("thanks");
      const notesCard = document.getElementById("whats-new");
      if (!localStorage.getItem("valvet-tour")) {
        if (thanks) thanks.hidden = true;
        if (notesCard) notesCard.hidden = true;
        openTour();
      } else {
        if (thanks) thanks.hidden = true;
        showWhatsNew();
      }
      paintDemoLobby();
      function paintDemoLobby() {
        if (!new URLSearchParams(location.search).has("demo")) return;
        document.body.classList.remove("touring");
        for (const id of ["thanks", "tour", "whats-new"]) {
          const node = document.getElementById(id);
          if (node) node.hidden = true;
        }
        const icon = (n) => "https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/" + n + "/largeicon.png";
        const agent = {
          Jett: "https://media.valorant-api.com/agents/add6443a-41bd-e414-f6ad-e58d267f4e95/displayicon.png",
          Fade: "https://media.valorant-api.com/agents/dade69b4-4f5a-8528-247b-219e5a1facd6/displayicon.png",
          Chamber: "https://media.valorant-api.com/agents/22697a3d-45bf-8dd7-4fec-84a9e28c69d7/displayicon.png",
          Clove: "https://media.valorant-api.com/agents/1dbf2edd-4729-0984-3115-daa5eed44993/displayicon.png",
          Deadlock: "https://media.valorant-api.com/agents/cc8b64c8-4b25-4ff9-6e7f-37b4da43d235/displayicon.png",
          Harbor: "https://media.valorant-api.com/agents/95b78ed7-4637-86d9-7e41-71ba8c293152/displayicon.png",
          Sage: "https://media.valorant-api.com/agents/569fdd95-4d10-43ab-ca70-79becc718b46/displayicon.png",
          Omen: "https://media.valorant-api.com/agents/8e253930-4c05-31dd-1b6c-968525494517/displayicon.png",
          Reyna: "https://media.valorant-api.com/agents/a3bfb853-43b2-7238-a4f1-ad90e9e46bcc/displayicon.png",
          Killjoy: "https://media.valorant-api.com/agents/1e58de9c-4950-5125-93e9-a0aee9f98746/displayicon.png",
        };
        const person = (extra) => Object.assign({ puuid: extra.name, kills: 0, deaths: 0, assists: 0, hs: "", adr: "", score: "", level: "", party: "", partyN: 0, rankPeak: false, peak: "", peakIcon: "", you: false, enemy: false }, extra);
        const players = [
          person({ you: true, team: "Attackers", name: "Mira", tag: "cat", agent: "Jett", agentIcon: agent.Jett, rank: "Diamond 2", rankIcon: icon(19), rr: 64, kills: 14, deaths: 6, assists: 3, hs: "28", adr: "162", score: "241", party: "A", partyN: 2, level: 214 }),
          person({ team: "Attackers", name: "Kelpi", tag: "EUNE", agent: "Fade", agentIcon: agent.Fade, rank: "Diamond 1", rankIcon: icon(18), rr: 40, kills: 11, deaths: 8, assists: 5, hs: "22", adr: "148", score: "210", party: "A", partyN: 2, level: 109 }),
          person({ team: "Attackers", name: "Aki", tag: "終わった", agent: "Chamber", agentIcon: agent.Chamber, rank: "Gold 2", rankIcon: icon(11), rr: 30, kills: 8, deaths: 9, assists: 2, hs: "19", adr: "131", score: "188", level: 88 }),
          person({ team: "Attackers", name: "TallAndHandsome", tag: "meow", agent: "Clove", agentIcon: agent.Clove, rank: "Platinum 2", rankIcon: icon(16), rr: 55, kills: 9, deaths: 7, assists: 6, hs: "24", adr: "154", score: "206", level: 301 }),
          person({ team: "Attackers", name: "pissprincessowo", tag: "owo", agent: "Deadlock", agentIcon: agent.Deadlock, rank: "Unranked", rankPeak: true, peak: "Ascendant 1", peakIcon: icon(21), kills: 6, deaths: 10, assists: 1, hs: "31", adr: "119", score: "164", level: 42 }),
          person({ enemy: true, team: "Defenders", name: "InkSomnia", tag: "420", agent: "Harbor", agentIcon: agent.Harbor, rank: "Immortal 1", rankIcon: icon(24), rr: 12, kills: 16, deaths: 4, assists: 2, hs: "27", adr: "188", score: "274", party: "B", partyN: 3, level: 412 }),
          person({ enemy: true, team: "Defenders", name: "Nova", tag: "EU", agent: "Sage", agentIcon: agent.Sage, rank: "Immortal 1", rankIcon: icon(24), rr: 4, kills: 7, deaths: 9, assists: 8, hs: "18", adr: "140", score: "196", party: "B", partyN: 3, level: 266 }),
          person({ enemy: true, team: "Defenders", name: "Quiet", tag: "line", agent: "Omen", agentIcon: agent.Omen, rank: "Ascendant 2", rankIcon: icon(22), rr: 71, kills: 10, deaths: 8, assists: 4, hs: "21", adr: "151", score: "203", party: "B", partyN: 3, level: 190 }),
          person({ enemy: true, team: "Defenders", name: "Solo", tag: "one", agent: "Reyna", agentIcon: agent.Reyna, rank: "Gold 2", rankIcon: icon(11), rr: 18, kills: 5, deaths: 11, assists: 1, hs: "16", adr: "102", score: "141", level: 77 }),
          person({ enemy: true, team: "Defenders", name: "Lurk", tag: "cat", agent: "Killjoy", agentIcon: agent.Killjoy, rank: "Unranked", rankPeak: true, peak: "Platinum 1", peakIcon: icon(15), kills: 4, deaths: 8, assists: 3, hs: "20", adr: "98", score: "133", level: 15 }),
        ];
        const pane = document.getElementById("pane-live");
        pane.classList.add("match");
        document.getElementById("mode").textContent = "Swiftplay";
        document.getElementById("map").textContent = "Breeze";
        document.getElementById("phase").textContent = "In game · Frankfurt";
        const score = document.getElementById("score");
        score.replaceChildren();
        const line = document.createElement("div");
        line.className = "line";
        line.innerHTML = "<b class='hi'>2</b><span class='lbl'>ATK</span><b>0</b><span class='lbl'>DEF</span>";
        score.append(line);
        document.getElementById("status").hidden = false;
        document.getElementById("map-wash").style.backgroundImage = "url('https://media.valorant-api.com/maps/2fb9a4fd-47b8-4e7d-a969-74b4046ebd53/splash.png')";
        document.getElementById("board").replaceChildren(roster(players));
        document.body.dataset.size = "wide";
      }

      function queueAverage(mode) {
        const rows = (readJSON("valvet-pops") || []).filter((row) => row && row.wait > 0 && (!mode || !row.mode || String(row.mode).toLowerCase() === String(mode).toLowerCase()));
        if (!rows.length) return "";
        const avg = rows.reduce((sum, row) => sum + Number(row.wait || 0), 0) / rows.length;
        const secs = Math.round(avg / 1000);
        if (!secs) return "";
        return "Usually " + (secs >= 60 ? Math.floor(secs / 60) + "m " + (secs % 60) + "s" : secs + "s");
      }
      function mapRates() {
        const book = {};
        for (const match of history || []) {
          const name = (typeof mapName === "function" ? mapName(match.map) : match.map) || match.map;
          if (!name) continue;
          const row = book[name] || { name, games: 0, wins: 0 };
          row.games += 1;
          if (match.won === true) row.wins += 1;
          book[name] = row;
        }
        return Object.values(book).sort((a, b) => b.games - a.games).slice(0, 7);
      }
      function paintVeto(data) {
        const host = document.getElementById("veto");
        if (!host) return;
        const mode = String((data && (data.mode || data.queue)) || "");
        const phase = (data && data.phase) || "";
        const show = phase === "In lobby" && /custom|premier/i.test(mode);
        host.hidden = !show;
        if (!show) return;
        const rows = mapRates();
        const sig = mode + "|" + rows.map((row) => row.name + row.wins + "/" + row.games).join(",");
        if (host.dataset.sig === sig) return;
        host.dataset.sig = sig;
        host.replaceChildren();
        host.append(el("div", "eyebrow", /premier/i.test(mode) ? "Premier maps" : "Custom maps"));
        if (!rows.length) {
          host.append(el("p", "sub", "Map win rates show after a few saved games."));
          return;
        }
        for (const row of rows) {
          const rate = row.games ? Math.round((row.wins / row.games) * 100) : 0;
          host.append(el("div", "veto-row", row.name + " · " + rate + "% · " + row.wins + "-" + (row.games - row.wins)));
        }
      }

function reviewReadArray(key) {
  const rows = readJSON(key);
  return Array.isArray(rows) ? rows : [];
}
function reviewWrite(key, value) {
  try {
    localStorage.setItem("valvet-review-revision", String(Date.now()));
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
function reviewInt(value, min, max) {
  const text = String(value == null ? "" : value).trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}
function reviewDate(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(text + "T12:00:00") : new Date(text);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
function reviewDay(value) {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
function reviewText(value, max) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, max);
}
function reviewOfficialMatches() {
  return (history || []).map((match) => {
    const you = (match.players || []).find((player) => player.you);
    if (!you) return null;
    return {
      date: reviewDate(match.when),
      map: reviewText(typeof mapName === "function" ? mapName(match.map) || match.map : match.map, 48),
      mode: reviewText(match.mode, 32),
      agent: reviewText(you.agent, 32),
      won: match.won === true ? true : match.won === false ? false : null,
      kills: reviewInt(you.kills, 0, 100),
      deaths: reviewInt(you.deaths, 0, 100),
      assists: reviewInt(you.assists, 0, 100),
      hs: reviewInt(you.hs, 0, 100),
      acs: reviewInt(you.acs, 0, 2000),
      source: "saved match",
    };
  }).filter((match) => match && match.date);
}
function reviewManualMatches() {
  return reviewReadArray("valvet-review-screenshots").filter((row) =>
    row && reviewDate(row.date) && reviewText(row.map, 48) && reviewText(row.agent, 32)
  ).map((row) => ({
    date: reviewDate(row.date),
    map: reviewText(row.map, 48),
    mode: "Screenshot entry",
    agent: reviewText(row.agent, 32),
    won: row.won === true ? true : row.won === false ? false : null,
    kills: reviewInt(row.kills, 0, 100),
    deaths: reviewInt(row.deaths, 0, 100),
    assists: reviewInt(row.assists, 0, 100),
    hs: reviewInt(row.hs, 0, 100),
    acs: reviewInt(row.acs, 0, 2000),
    source: "screenshot entry",
  }));
}
function reviewMatchKey(match) {
  if (!match.date || !match.map || !match.agent || match.kills == null || match.deaths == null || match.acs == null) return "";
  return [
    reviewDay(match.date),
    match.map.toLowerCase(),
    match.agent.toLowerCase(),
    match.won == null ? "?" : String(match.won),
    match.kills,
    match.deaths,
    match.acs,
  ].join("|");
}
function reviewMatches() {
  const saved = reviewOfficialMatches();
  const known = new Set(saved.map(reviewMatchKey).filter(Boolean));
  const manual = reviewManualMatches().filter((match) => {
    const key = reviewMatchKey(match);
    return !key || !known.has(key);
  });
  return saved.concat(manual).sort((a, b) => new Date(b.date) - new Date(a.date));
}
function reviewSplit(matches, key) {
  const groups = new Map();
  for (const match of matches) {
    const name = reviewText(match[key], 48);
    if (!name) continue;
    const row = groups.get(name) || { name, games: 0, wins: 0, losses: 0, kills: 0, deaths: 0, hsSum: 0, hsCount: 0, acsSum: 0, acsCount: 0 };
    row.games += 1;
    if (match.won === true) row.wins += 1;
    if (match.won === false) row.losses += 1;
    if (match.kills != null) row.kills += match.kills;
    if (match.deaths != null) row.deaths += match.deaths;
    if (match.hs != null) { row.hsSum += match.hs; row.hsCount += 1; }
    if (match.acs != null) { row.acsSum += match.acs; row.acsCount += 1; }
    groups.set(name, row);
  }
  return [...groups.values()].sort((a, b) => b.games - a.games || a.name.localeCompare(b.name)).map((row) => ({
    ...row,
    kd: row.deaths ? (row.kills / row.deaths).toFixed(2) : row.kills ? row.kills + ".00" : "—",
    hs: row.hsCount ? Math.round(row.hsSum / row.hsCount) + "%" : "—",
    acs: row.acsCount ? Math.round(row.acsSum / row.acsCount) : "—",
    winRate: row.wins + row.losses ? Math.round(row.wins * 100 / (row.wins + row.losses)) + "%" : "—",
  }));
}
function reviewTable(headers, rows) {
  const table = document.createElement("table");
  table.className = "desk-table";
  const head = document.createElement("tr");
  for (const label of headers) head.append(el("th", null, label));
  table.append(head);
  for (const values of rows) {
    const row = document.createElement("tr");
    for (const value of values) row.append(el("td", null, value == null ? "—" : String(value)));
    table.append(row);
  }
  const scroll = el("div", "review-table-scroll");
  scroll.append(table);
  return scroll;
}
function reviewCard(title, kicker, description) {
  const card = el("section", "desk-card review-card");
  card.append(el("div", "eyebrow", kicker), el("h2", null, title));
  if (description) card.append(el("p", "sub", description));
  return card;
}
function reviewButton(label, action, className) {
  const button = el("button", "tiny" + (className ? " " + className : ""), label);
  button.type = "button";
  button.onclick = action;
  return button;
}
function reviewDownload(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function reviewCSVCell(value) {
  let text = String(value == null ? "" : value);
  if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}
function reviewExportMatches(matches) {
  return matches.map((match) => ({
    date: match.date,
    map: match.map,
    mode: match.mode,
    agent: match.agent,
    result: match.won === true ? "Win" : match.won === false ? "Loss" : "Unknown",
    kills: match.kills,
    deaths: match.deaths,
    assists: match.assists,
    headshot_percent: match.hs,
    acs: match.acs,
    source: match.source,
  }));
}
function reviewExportJSON(matches) {
  const records = (latestState && latestState.records) || {};
  const goal = readJSON("valvet-practice-goal") || {};
  const payload = {
    exported_at: new Date().toISOString(),
    matches: reviewExportMatches(matches),
    agent_splits: reviewSplit(matches, "agent"),
    map_splits: reviewSplit(matches, "map"),
    scrim_rounds: reviewReadArray("valvet-scrim-rounds").map(reviewScrimRow).filter(Boolean),
    patch_journal: reviewReadArray("valvet-patch-journal").filter((row) =>
      row && reviewText(row.title, 72) && reviewDate(row.date)
    ).map((row) => ({ title: reviewText(row.title, 72), date: reviewDate(row.date) })),
    practice_goal: goal && reviewText(goal.focus, 72) && reviewInt(goal.target, 1, 30) != null ? {
      focus: reviewText(goal.focus, 72),
      target: reviewInt(goal.target, 1, 30),
      count: reviewInt(goal.count, 0, 1000) || 0,
      week: /^\d{4}-\d{2}-\d{2}$/.test(goal.week || "") ? goal.week : "",
    } : null,
    saved_record_summary: {
      games: records.games || 0,
      wins: records.wins || 0,
      losses: records.losses || 0,
      kills: records.kills || 0,
      deaths: records.deaths || 0,
      kd: records.kd || "—",
      hs: records.hs || "—",
      acs: records.acs || 0,
    },
  };
  return JSON.stringify(payload, null, 2);
}
function reviewMetric(matches) {
  const decided = matches.filter((match) => match.won === true || match.won === false);
  const kills = matches.reduce((sum, match) => sum + (match.kills || 0), 0);
  const deaths = matches.reduce((sum, match) => sum + (match.deaths || 0), 0);
  return {
    games: matches.length,
    record: decided.filter((match) => match.won).length + "-" + decided.filter((match) => !match.won).length,
    kd: deaths ? (kills / deaths).toFixed(2) : kills ? kills + ".00" : "—",
  };
}
function reviewLocalWeek(date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  return start.getFullYear() + "-" + String(start.getMonth() + 1).padStart(2, "0") + "-" + String(start.getDate()).padStart(2, "0");
}
function reviewScrimRow(row) {
  const date = reviewDate(row.date);
  const map = reviewText(row.map, 48);
  const values = {};
  for (const key of ["attackWon", "attackTotal", "defenseWon", "defenseTotal", "pistolWon", "pistolTotal", "postplantWon", "postplantTotal"]) {
    values[key] = reviewInt(row[key], 0, 60);
    if (values[key] == null) return null;
  }
  if (!date || !map || values.attackWon > values.attackTotal || values.defenseWon > values.defenseTotal ||
      values.pistolWon > values.pistolTotal || values.postplantWon > values.postplantTotal ||
      values.attackTotal + values.defenseTotal === 0) return null;
  return { date, map, ...values };
}
function reviewCSVParse(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  let closedQuote = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') { quoted = false; closedQuote = true; }
      else field += char;
    } else if (char === '"') {
      if (field || closedQuote) throw new Error("CSV has a quote inside an unquoted field.");
      quoted = true;
    } else if (char === ",") { row.push(field); field = ""; closedQuote = false; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = "";
      closedQuote = false;
    } else {
      if (closedQuote) throw new Error("CSV has characters after a closing quote.");
      field += char;
    }
  }
  if (quoted) throw new Error("CSV has an unclosed quoted field.");
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}
function reviewScrimFields(row, headers) {
  const values = {};
  const keys = Object.keys(row || {}).reduce((out, key) => {
    out[key.toLowerCase().replace(/[^a-z0-9]/g, "")] = row[key];
    return out;
  }, {});
  const aliases = {
    date: ["date", "playedat"],
    map: ["map", "mapname"],
    attackWon: ["attackwon", "attackwins"],
    attackTotal: ["attacktotal", "attackrounds"],
    defenseWon: ["defensewon", "defensewins"],
    defenseTotal: ["defensetotal", "defenserounds"],
    pistolWon: ["pistolwon", "pistolwins"],
    pistolTotal: ["pistoltotal", "pistolrounds"],
    postplantWon: ["postplantwon", "postplantwins"],
    postplantTotal: ["postplanttotal", "postplantrounds"],
  };
  for (const [field, candidates] of Object.entries(aliases)) {
    const key = candidates.find((candidate) => Object.prototype.hasOwnProperty.call(keys, candidate));
    if (key) values[field] = field === "date" || field === "map" ? keys[key] : reviewInt(keys[key], 0, 60);
  }
  if (headers) {
    const mapped = {};
    for (let i = 0; i < headers.length; i += 1) mapped[headers[i]] = row[i] || "";
    return reviewScrimFields(mapped);
  }
  return values.date && values.map && Object.keys(aliases).every((field) => values[field] != null) ? reviewScrimRow(values) : null;
}
function reviewParseScrims(fileText, fileName) {
  if (fileName.toLowerCase().endsWith(".json")) {
    const parsed = JSON.parse(fileText);
    const rows = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.matches) ? parsed.matches : null;
    if (!rows) throw new Error("JSON must contain a list of match rows.");
    return rows.map((row) => reviewScrimFields(row));
  }
  const rows = reviewCSVParse(fileText);
  if (rows.length < 2) throw new Error("CSV needs a header row and at least one match.");
  const headers = rows[0].map((cell) => cell.toLowerCase().replace(/[^a-z0-9]/g, ""));
  return rows.slice(1).map((cells) => reviewScrimFields(cells, headers));
}
function reviewRenderSplits(host, matches) {
  const card = reviewCard("Your agent and map splits", "Splits", "Combines your saved match history by agent and map. It does not change official history or Session totals.");
  const agents = reviewSplit(matches, "agent");
  const maps = reviewSplit(matches, "map");
  card.append(el("h3", null, "Agents"));
  if (agents.length) card.append(reviewTable(["Agent", "Games", "W-L", "Win rate", "K/D", "HS", "ACS"], agents.map((row) => [
    row.name, row.games, row.wins + "-" + row.losses, row.winRate, row.kd, row.hs, row.acs,
  ])));
  else card.append(el("p", "empty", "Agent splits appear when saved matches include your agent."));
  card.append(el("h3", null, "Maps"));
  if (maps.length) card.append(reviewTable(["Map", "Games", "W-L", "Win rate", "K/D", "HS", "ACS"], maps.map((row) => [
    row.name, row.games, row.wins + "-" + row.losses, row.winRate, row.kd, row.hs, row.acs,
  ])));
  else card.append(el("p", "empty", "Map splits appear when saved matches are available."));
  host.append(card);
}
function paintReviewTools(root) {
  const matches = reviewMatches();
  const host = el("div", "review-tools");
  reviewRenderSplits(host, matches);
  root.append(host);
}

// Studio: Coach, Rivals and a few finishing touches. Everything here only reads
// the saved matches in `history` and writes to its own panes, so the live and
// party code stays untouched.

const STUDIO_ROLES = {
  Jett: "Duelist", Reyna: "Duelist", Raze: "Duelist", Phoenix: "Duelist", Yoru: "Duelist", Neon: "Duelist", Iso: "Duelist", Waylay: "Duelist",
  Sova: "Initiator", Breach: "Initiator", Skye: "Initiator", "KAY/O": "Initiator", Fade: "Initiator", Gekko: "Initiator", Tejo: "Initiator",
  Brimstone: "Controller", Omen: "Controller", Astra: "Controller", Viper: "Controller", Harbor: "Controller", Clove: "Controller",
  Sage: "Sentinel", Cypher: "Sentinel", Killjoy: "Sentinel", Chamber: "Sentinel", Deadlock: "Sentinel", Vyse: "Sentinel",
};
const STUDIO_ROLE_NAMES = ["Duelist", "Initiator", "Controller", "Sentinel"];

function studioRole(agent) {
  return STUDIO_ROLES[String(agent || "").trim()] || "";
}

function studioDayKey(ts) {
  const d = new Date(ts == null ? Date.now() : ts);
  const two = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
}

function studioWeekStart() {
  const d = new Date(dayStart(Date.now()));
  const dow = (d.getDay() + 6) % 7;
  return d.getTime() - dow * 86400000;
}

function studioYou(match) {
  return ((match && match.players) || []).find((player) => player && player.you) || null;
}

// ---------- Coach: numbers for a window of saved games ----------
function studioPeriodStats(since) {
  const out = {
    games: 0, wins: 0, losses: 0, hsSum: 0, hsN: 0, kills: 0, deaths: 0,
    firstK: 0, firstD: 0, atkW: 0, atkL: 0, defW: 0, defL: 0, pistolW: 0, pistolL: 0,
    clutchW: 0, clutchN: 0, aces: 0, roundN: 0,
    maps: {}, agents: {},
  };
  for (const match of history || []) {
    const when = matchStart(match);
    if (!when || when < since) continue;
    const you = studioYou(match);
    if (!you) continue;
    const won = resultOf(match);
    if (won !== true && won !== false) continue;
    out.games += 1;
    if (won) out.wins += 1; else out.losses += 1;
    const hs = hsPercent(you.hs);
    if (Number.isFinite(hs)) { out.hsSum += hs; out.hsN += 1; }
    out.kills += Number(you.kills) || 0;
    out.deaths += Number(you.deaths) || 0;
    const map = (typeof mapName === "function" ? mapName(match.map || "") : "") || match.map || "";
    if (map) {
      const row = out.maps[map] || (out.maps[map] = { games: 0, wins: 0 });
      row.games += 1;
      if (won) row.wins += 1;
    }
    const agent = you.agent && you.agent !== "Picking" && you.agent !== "Locked" ? you.agent : "";
    if (agent) {
      const row = out.agents[agent] || (out.agents[agent] = { games: 0, wins: 0 });
      row.games += 1;
      if (won) row.wins += 1;
    }
    const id = String(you.puuid || "").toLowerCase();
    for (const edge of match.edges || []) {
      if (!edge || !edge.first) continue;
      if (!id) continue;
      if (String(edge.kid || "").toLowerCase() === id) out.firstK += 1;
      if (String(edge.vid || "").toLowerCase() === id) out.firstD += 1;
    }
    const rounds = match.rounds || [];
    const zero = rounds.some((round) => Number(round.n) === 0);
    const p1 = zero ? 0 : 1;
    const p2 = zero ? 12 : 13;
    for (const round of rounds) {
      if (round.you !== true && round.you !== false) continue;
      if (round.side === "Attackers") { if (round.you) out.atkW += 1; else out.atkL += 1; }
      else if (round.side === "Defenders") { if (round.you) out.defW += 1; else out.defL += 1; }
      const n = Number(round.n);
      if (n === p1 || n === p2) { if (round.you) out.pistolW += 1; else out.pistolL += 1; }
      out.roundN += 1;
      if (Number(round.vs) > 0) {
        out.clutchN += 1;
        if (round.you) out.clutchW += 1;
      }
      if (round.ace === true) out.aces += 1;
    }
  }
  return out;
}

function studioPct(a, b) {
  return b ? Math.round((a / b) * 100) : 0;
}

// How many games an agent needs before its win rate says anything. Three
// wins out of three is a nice evening, not a recommendation.
const COACH_AGENT_MIN = 6;
const COACH_MAP_MIN = 3;
const COACH_FOCUS = [["all", "All"], ["duels", "Duels"], ["sides", "Sides"], ["aim", "Aim"], ["maps", "Maps"], ["agents", "Agents"]];

function coachRecord(row) {
  return row.wins + "–" + (row.games - row.wins) + " (" + studioPct(row.wins, row.games) + "%)";
}

function coachAgentName(you) {
  const agent = you && you.agent;
  return agent && agent !== "Picking" && agent !== "Locked" ? agent : "";
}

function studioCoachInsights() {
  const out = [];
  const all = studioPeriodStats(0);
  if (!all.games) return out;
  const overall = studioPct(all.wins, all.games);

  // Opening duels.
  const fb = all.firstK + all.firstD;
  if (fb >= 6) {
    const share = studioPct(all.firstK, fb);
    out.push({
      group: "duels", tag: "Opening duels",
      tone: share >= 50 ? "good" : "watch",
      title: share >= 50 ? "You win the opening duel" : "You lose the opening duel too often",
      text: "You get the first kill in " + share + "% of rounds that have one (" + all.firstK + " first kills, " + all.firstD + " first deaths). " +
        (share < 50 ? "Play the first few seconds with your team or hold an off-angle instead of peeking alone." : "Keep taking those duels early, and trade for your team when they get there first."),
      query: "",
    });
  }

  // Clutch rounds and aces, from the saved round list.
  if (all.clutchN >= 6) {
    const pct = studioPct(all.clutchW, all.clutchN);
    const aceLine = all.aces ? " You also closed out " + all.aces + (all.aces === 1 ? " round with an ace." : " rounds with an ace.") : "";
    out.push({
      group: "duels", tag: "Clutch rounds",
      tone: pct >= 30 ? "good" : "watch",
      title: pct >= 30 ? "You hold your own in clutches" : "Clutches are slipping away",
      text: "You won " + all.clutchW + " of " + all.clutchN + " rounds that left you alone against the enemy (" + pct + "%)." + aceLine + " " +
        (pct < 30 ? "In a 1vX, play for the plant or the defuse timer first and take one fight at a time." : "Keep isolating the fights one at a time."),
      query: "",
    });
  }

  // Side split.
  const atkN = all.atkW + all.atkL;
  const defN = all.defW + all.defL;
  if (atkN >= 10 && defN >= 10) {
    const atk = studioPct(all.atkW, atkN);
    const def = studioPct(all.defW, defN);
    const gap = atk - def;
    if (Math.abs(gap) >= 8) {
      out.push({
        group: "sides", tag: "Attack vs defense",
        tone: "watch",
        title: gap > 0 ? "Attack is your stronger half" : "Defense is your stronger half",
        text: "Attack rounds: " + atk + "% won (" + all.atkW + "–" + all.atkL + "). Defense rounds: " + def + "% won (" + all.defW + "–" + all.defL + "). " +
          (gap > 0 ? "Work on retakes and holding sites on defense." : "Work on entry and mid-round defaults on attack."),
        query: "",
      });
    }
  }

  // Pistol rounds.
  const pisN = all.pistolW + all.pistolL;
  if (pisN >= 4) {
    const pct = studioPct(all.pistolW, pisN);
    out.push({
      group: "sides", tag: "Pistol rounds",
      tone: pct >= 50 ? "good" : "watch",
      title: pct >= 50 ? "Pistol rounds are going your way" : "Pistol rounds are slipping",
      text: "You win " + pct + "% of pistol rounds (" + all.pistolW + "–" + all.pistolL + "). " +
        (pct < 50 ? "Buy armour on pistol rounds and group up for the first fight." : "Keep the same pistol buys."),
      query: "",
    });
  }

  // Maps: records for every map, and a lean only when the gap is clear and
  // both maps have a real sample.
  const mapRows = Object.entries(all.maps).filter(([, row]) => row.games >= 2);
  if (mapRows.length) {
    const byRate = mapRows.slice().sort((a, b) => (b[1].wins / b[1].games) - (a[1].wins / a[1].games));
    const ranked = mapRows.filter(([, row]) => row.games >= COACH_MAP_MIN).sort((a, b) => (a[1].wins / a[1].games) - (b[1].wins / b[1].games));
    let title = "Map records so far";
    let text = mapRows.length === 1
      ? mapRows[0][0] + " is the only map with more than one game (" + coachRecord(mapRows[0][1]) + "). Play a few more maps to compare."
      : "No map has " + COACH_MAP_MIN + " games yet, so these are small samples. They settle as you queue more.";
    let query = "";
    let tone = "info";
    if (ranked.length >= 2) {
      const [worstName, worst] = ranked[0];
      const [bestName, best] = ranked[ranked.length - 1];
      const gap = studioPct(best.wins, best.games) - studioPct(worst.wins, worst.games);
      if (gap >= 15) {
        title = "Your map pool leans " + bestName;
        text = bestName + " is " + coachRecord(best) + " over " + best.games + " games; " + worstName + " is " + coachRecord(worst) + " over " + worst.games + ". " +
          "Open Lineups for " + worstName + " before you queue it, and pick " + bestName + " when you want a comfortable game.";
        query = worstName;
        tone = "watch";
      } else {
        title = "Your maps are close";
        text = bestName + " (" + coachRecord(best) + ") and " + worstName + " (" + coachRecord(worst) + ") are within " + Math.max(0, gap) + " points over " + COACH_MAP_MIN + "+ games each. No map is holding you back right now.";
        tone = "good";
      }
    }
    out.push({
      group: "maps", tag: "Maps", tone, title, text, query,
      lines: byRate.slice(0, 5).map(([name, row]) => ({ label: name, value: coachRecord(row) + " · " + row.games + (row.games === 1 ? " game" : " games") })),
    });
  }

  // Agents: never call a favourite based on a handful of games. Records are
  // always shown; advice needs COACH_AGENT_MIN games behind it and a clear gap
  // against the player's own overall win rate.
  const agentRows = Object.entries(all.agents).sort((a, b) => (b[1].games - a[1].games) || ((b[1].wins / b[1].games) - (a[1].wins / a[1].games)));
  if (agentRows.length) {
    const lines = agentRows.slice(0, 5).map(([name, row]) => ({
      label: name,
      value: coachRecord(row) + " · " + row.games + (row.games === 1 ? " game" : " games") + (row.games < COACH_AGENT_MIN ? " · small sample" : ""),
    }));
    const proven = agentRows.filter(([, row]) => row.games >= COACH_AGENT_MIN).sort((a, b) => (b[1].wins / b[1].games) - (a[1].wins / a[1].games));
    let title = "Your agent pool";
    let text = "Nobody has " + COACH_AGENT_MIN + " games on one agent yet, so the win rates below swing too much to pick a main from. Play who you enjoy and the picture fills in.";
    let query = "";
    let tone = "info";
    if (proven.length >= 2) {
      const [bestName, best] = proven[0];
      const [worstName, worst] = proven[proven.length - 1];
      const bestPct = studioPct(best.wins, best.games);
      const worstPct = studioPct(worst.wins, worst.games);
      if (bestPct - overall >= 12 && bestPct - worstPct >= 15) {
        title = bestName + " is your best results so far";
        text = bestName + " is " + coachRecord(best) + " over " + best.games + " games, against " + overall + "% overall. " + worstName + " is " + coachRecord(worst) + " over " + worst.games + ". " +
          "That is enough games to lean on " + bestName + " when you care about winning. Before you drop " + worstName + ", check those losses in History to see whether it was the agent or the map.";
        query = worstName;
        tone = bestPct >= 55 ? "good" : "info";
      } else if (overall - worstPct >= 20) {
        title = worstName + " is not clicking yet";
        text = worstName + " is " + coachRecord(worst) + " over " + worst.games + " games, well below your " + overall + "% overall. " + bestName + " leads at " + coachRecord(best) + ". " +
          "Before writing " + worstName + " off, open one of those games in History and see whether it was the agent or the map.";
        query = worstName;
        tone = "watch";
      } else {
        title = "Your agents are getting similar results";
        text = proven.map(([name, row]) => name + " " + coachRecord(row) + " over " + row.games).join(" · ") + ". Your overall win rate is " + overall + "% — no agent stands out enough to change what you pick.";
        tone = "good";
      }
    } else if (proven.length === 1) {
      const [name, row] = proven[0];
      title = name + " is your only agent with a real sample";
      text = name + " is " + coachRecord(row) + " over " + row.games + " games (" + overall + "% overall). No other agent has " + COACH_AGENT_MIN + " games yet, so there is nothing to compare it with.";
      tone = "info";
    }
    out.push({ group: "agents", tag: "Agents", tone, title, text, query, lines });
  }

  // Headshot and K/D trend: last 10 decided games vs the 10 before.
  const decided = (history || []).filter((match) => studioYou(match) && (resultOf(match) === true || resultOf(match) === false))
    .sort((a, b) => matchStart(b) - matchStart(a));
  const hsOf = (rows) => {
    let sum = 0, n = 0;
    for (const match of rows) { const hs = hsPercent(studioYou(match).hs); if (Number.isFinite(hs)) { sum += hs; n += 1; } }
    return n >= 3 ? sum / n : null;
  };
  if (decided.length >= 16) {
    const recent = hsOf(decided.slice(0, 10));
    const before = hsOf(decided.slice(10, 20));
    if (recent != null && before != null && Math.abs(recent - before) >= 4) {
      out.push({
        group: "aim", tag: "Headshots",
        tone: recent > before ? "good" : "watch",
        title: recent > before ? "Your aim is trending up" : "Your headshot rate dipped",
        text: "Last 10 games: " + Math.round(recent) + "% headshots. The 10 before: " + Math.round(before) + "%. " +
          (recent < before ? "Try a short aim warm-up before queueing." : "Keep the same warm-up."),
        query: "",
      });
    }
  }
  const kdOf = (rows) => {
    let k = 0, d = 0;
    for (const match of rows) { const you = studioYou(match); k += Number(you.kills) || 0; d += Number(you.deaths) || 0; }
    return k + d ? k / Math.max(1, d) : 0;
  };
  if (decided.length >= 20) {
    const recent = kdOf(decided.slice(0, 10));
    const before = kdOf(decided.slice(10, 20));
    if (Math.abs(recent - before) >= 0.2) {
      out.push({
        group: "aim", tag: "K/D trend",
        tone: recent > before ? "good" : "watch",
        title: recent > before ? "Your K/D is climbing" : "Your K/D has slipped",
        text: "Last 10 games: " + recent.toFixed(2) + " K/D. The 10 before: " + before.toFixed(2) + ". " +
          (recent < before ? "Look at whether you are dying first more often — your opening duels above show it." : "Whatever changed in your routine, keep it."),
        query: "",
      });
    }
  }
  return out.slice(0, 8);
}

function studioFindMatches(query) {
  if (typeof setTab === "function") setTab("history", true);
  const box = document.getElementById("match-query");
  if (box) {
    box.value = query || "";
    box.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

function studioJournalRead() {
  const bag = readJSON("valvet-journal");
  return bag && typeof bag === "object" ? bag : {};
}

function studioJournalWrite(bag) {
  writeJSON("valvet-journal", bag);
}

function paintCoach() {
  const root = document.getElementById("coach");
  if (!root) return;
  const week = studioPeriodStats(studioWeekStart());
  const sig = [history.length, week.games, week.wins, week.kills, week.deaths, week.hsN, Math.round(week.hsSum)]
    .concat(Object.values(studioJournalRead())).join("|");
  if (root.dataset.sig === sig) return;
  root.dataset.sig = sig;
  root.className = "";
  root.replaceChildren();
  const grid = el("div", "coach-grid");
  const side = el("div", "coach-side");

  // Goals
  const goals = el("section", "desk-card coach-goals");
  goals.append(el("div", "eyebrow", "This week"), el("h2", null, "Goals"));
  const kd = week.deaths ? week.kills / week.deaths : week.kills;
  const hs = week.hsN ? week.hsSum / week.hsN : 0;
  const rows = [
    { label: "Win 5 games", value: week.wins, target: 5, text: week.wins + " / 5 wins" },
    { label: "Keep headshots at 25% or more", value: hs, target: 25, text: week.hsN ? Math.round(hs) + "% average" : "No games yet" },
    { label: "K/D of 1.0 or better", value: kd, target: 1, text: week.deaths || week.kills ? kd.toFixed(2) + " K/D" : "No games yet" },
  ];
  for (const row of rows) {
    const done = row.value >= row.target;
    const item = el("div", "coach-goal" + (done ? " done" : ""));
    const head = el("div", "coach-goal-head");
    head.append(el("b", null, row.label), el("span", null, done ? "Done" : row.text));
    const bar = el("div", "coach-bar");
    const fill = document.createElement("span");
    fill.style.width = Math.max(0, Math.min(100, (row.value / row.target) * 100)) + "%";
    bar.append(fill);
    item.append(head, bar);
    goals.append(item);
  }
  side.append(goals);

  // Journal
  const journal = el("section", "desk-card coach-journal");
  journal.append(el("div", "eyebrow", "Journal"), el("h2", null, "Today's note"));
  journal.append(el("p", "sub", "One line about what worked or what tilted you. Saved on this PC, only for today's date."));
  const today = studioDayKey(Date.now());
  const bag = studioJournalRead();
  const area = document.createElement("textarea");
  area.className = "coach-note";
  area.rows = 3;
  area.placeholder = "e.g. stopped peeking long on defense and won 3 straight";
  area.value = bag[today] || "";
  let saveTimer = 0;
  area.oninput = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const next = studioJournalRead();
      if (area.value.trim()) next[today] = area.value.trim(); else delete next[today];
      studioJournalWrite(next);
      root.dataset.sig = "";
    }, 400);
  };
  journal.append(area);
  const past = Object.keys(bag).filter((key) => key !== today && bag[key]).sort().reverse().slice(0, 6);
  if (past.length) {
    const list = el("div", "coach-notes");
    for (const key of past) {
      const row = el("div", "coach-note-row");
      row.append(el("span", null, key), el("p", null, bag[key]));
      list.append(row);
    }
    journal.append(list);
  }
  side.append(journal);

  // Insights
  const insights = el("section", "desk-card coach-insights");
  insights.append(el("div", "eyebrow", "From your games"), el("h2", null, "What to work on"));
  const everything = studioPeriodStats(0);
  if (everything.games) {
    const kdAll = everything.deaths ? everything.kills / everything.deaths : everything.kills;
    const hsAll = everything.hsN ? Math.round(everything.hsSum / everything.hsN) : 0;
    const duelAll = everything.firstK + everything.firstD;
    const summary = el("div", "coach-summary");
    const cell = (value, label) => {
      const bit = el("div", "coach-stat");
      bit.append(el("b", null, value), el("span", null, label));
      return bit;
    };
    summary.append(cell(String(everything.games), "Games"));
    summary.append(cell(everything.wins + "–" + everything.losses, "W–L"));
    summary.append(cell(studioPct(everything.wins, everything.games) + "%", "Win rate"));
    summary.append(cell(kdAll.toFixed(2), "K/D"));
    summary.append(cell(hsAll ? hsAll + "%" : "—", "Avg HS"));
    summary.append(cell(duelAll ? studioPct(everything.firstK, duelAll) + "%" : "—", "Opening duels"));
    insights.append(summary);
  }
  const list = studioCoachInsights();
  if (!list.length) {
    insights.append(el("p", "sub", "Play a few more saved games and this fills in with your opening duels, clutch rounds, side split, pistol rounds, maps and agents."));
  } else {
    // Focus chips filter the tips below; the choice stays on this PC.
    const focusKey = "valvet-coach-focus";
    let focus = "all";
    try { focus = localStorage.getItem(focusKey) || "all"; } catch (error) {}
    if (!COACH_FOCUS.some((pair) => pair[0] === focus)) focus = "all";
    const bar = el("div", "coach-focus");
    bar.setAttribute("role", "tablist");
    bar.setAttribute("aria-label", "Filter what to work on");
    const emptyNote = el("p", "sub coach-focus-empty", "Nothing in this area yet — it fills in as you save more games.");
    const applyFocus = () => {
      let shown = 0;
      for (const card of insights.querySelectorAll(".coach-tip")) {
        const hide = focus !== "all" && card.dataset.group !== focus;
        card.hidden = hide;
        if (!hide) shown += 1;
      }
      for (const chip of bar.querySelectorAll("button")) {
        const on = chip.dataset.focus === focus;
        chip.classList.toggle("on", on);
        chip.setAttribute("aria-selected", on ? "true" : "false");
      }
      emptyNote.hidden = shown > 0;
    };
    for (const [key, label] of COACH_FOCUS) {
      const chip = el("button", "tiny coach-focus-chip", label);
      chip.type = "button";
      chip.dataset.focus = key;
      chip.onclick = () => {
        focus = key;
        try { localStorage.setItem(focusKey, focus); } catch (error) {}
        applyFocus();
      };
      bar.append(chip);
    }
    insights.append(bar);
    for (const item of list) {
      const card = el("article", "coach-tip tone-" + (item.tone || "info"));
      card.dataset.group = item.group || "";
      const head = el("div", "coach-tip-head");
      head.append(el("span", "coach-tip-tag", item.tag || ""));
      card.append(head, el("b", null, item.title), el("p", null, item.text));
      if (item.lines && item.lines.length) {
        const rowsBox = el("div", "coach-tip-rows");
        for (const row of item.lines) {
          const line = el("div", "coach-tip-row");
          line.append(el("span", "coach-tip-row-name", row.label), el("span", "coach-tip-row-val", row.value));
          rowsBox.append(line);
        }
        card.append(rowsBox);
      }
      if (item.query) {
        const go = el("button", "tiny", "Show those games");
        go.type = "button";
        go.onclick = () => studioFindMatches(item.query);
        card.append(go);
      }
      insights.append(card);
    }
    insights.append(emptyNote);
    applyFocus();
  }
  // Headshot trend: a small hoverable line over the last 12 decided games.
  const decided = (history || []).filter((match) => studioYou(match) && (resultOf(match) === true || resultOf(match) === false))
    .sort((a, b) => matchStart(b) - matchStart(a));
  const recent = decided.slice(0, 12).reverse();
  const pts = [];
  recent.forEach((match, index) => {
    const you = studioYou(match);
    const hs = hsPercent(you && you.hs);
    if (!Number.isFinite(hs)) return;
    pts.push({ hs, index, won: resultOf(match) === true, when: matchStart(match), agent: you.agent || "", map: (typeof mapName === "function" && mapName(match.map || "")) || match.map || "" });
  });
  if (pts.length >= 3) {
    const trend = el("div", "coach-trend");
    trend.append(el("div", "eyebrow", "Headshots, last " + pts.length + " games"));
    const W = 300, H = 58, pad = 8;
    const SVG = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("class", "spark");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Headshot percentage over your last " + pts.length + " games");
    const top = Math.max(40, Math.ceil(Math.max(...pts.map((p) => p.hs)) / 10) * 10);
    const x = (p) => pad + (p.index / Math.max(1, recent.length - 1)) * (W - pad * 2);
    const y = (p) => H - pad - (p.hs / top) * (H - pad * 2);
    const area = document.createElementNS(SVG, "polygon");
    area.setAttribute("points", [x(pts[0]).toFixed(1) + "," + (H - pad), ...pts.map((p) => x(p).toFixed(1) + "," + y(p).toFixed(1)), x(pts[pts.length - 1]).toFixed(1) + "," + (H - pad)].join(" "));
    area.setAttribute("class", "spark-area");
    svg.append(area);
    const line = document.createElementNS(SVG, "polyline");
    line.setAttribute("points", pts.map((p) => x(p).toFixed(1) + "," + y(p).toFixed(1)).join(" "));
    line.setAttribute("class", "spark-line");
    svg.append(line);
    for (const p of pts) {
      const dot = document.createElementNS(SVG, "circle");
      dot.setAttribute("cx", x(p).toFixed(1));
      dot.setAttribute("cy", y(p).toFixed(1));
      dot.setAttribute("r", "3.2");
      dot.setAttribute("class", "spark-dot " + (p.won ? "w" : "l"));
      const title = document.createElementNS(SVG, "title");
      title.textContent = [p.map, p.agent, p.hs + "% HS", p.won ? "Win" : "Loss", p.when ? fmtDate(new Date(p.when), { month: "short", day: "numeric" }) : ""].filter(Boolean).join(" · ");
      dot.append(title);
      svg.append(dot);
    }
    trend.append(svg);
    const avg = Math.round(pts.reduce((sum, p) => sum + p.hs, 0) / pts.length);
    trend.append(el("span", "sub", "Average " + avg + "% · dots are green on wins, red on losses. Hover a dot for the game."));
    insights.append(trend);
  }

  // Best games this act, ranked by K/D with at least one kill.
  const best = decided.map((match) => {
    const you = studioYou(match);
    const kills = Number(you.kills) || 0;
    const deaths = Number(you.deaths) || 0;
    return { match, you, kills, deaths, kd: kills / Math.max(1, deaths), won: resultOf(match) === true };
  }).filter((row) => row.kills > 0).sort((a, b) => (b.kd - a.kd) || (b.kills - a.kills)).slice(0, 3);
  if (best.length) {
    const card = el("div", "coach-best");
    card.append(el("div", "eyebrow", "Your best games this act"));
    for (const row of best) {
      const line = el("div", "coach-best-row " + (row.won ? "win" : "loss"));
      line.append(el("b", null, row.kills + " / " + row.deaths));
      const agent = coachAgentName(row.you);
      line.append(el("span", null, [typeof mapName === "function" ? mapName(row.match.map || "") || row.match.map : row.match.map, agent, row.won ? "Win" : "Loss", row.kd.toFixed(2) + " K/D"].filter(Boolean).join(" · ")));
      card.append(line);
    }
    insights.append(card);
  }
  grid.append(side, insights);
  root.append(grid);
}

// ---------- Rivals ----------
function studioRivals() {
  const book = new Map();
  for (const match of history || []) {
    const you = studioYou(match);
    if (!you) continue;
    const won = resultOf(match);
    const when = matchStart(match);
    const seen = new Set();
    for (const player of match.players || []) {
      if (!player || player.you) continue;
      const puuid = String(player.puuid || "").toLowerCase();
      const key = puuid || ((player.name || "") + "#" + (player.tag || "")).toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const row = book.get(key) || {
        key, name: player.name || "Player", tag: player.tag || "", puuid: player.puuid || "",
        meetings: 0, wins: 0, losses: 0, mates: 0, last: 0, agents: {}, form: [],
      };
      const mate = !!(you.team && player.team && you.team === player.team);
      if (mate) { row.mates += 1; book.set(key, row); continue; }
      row.meetings += 1;
      if (won === true) row.wins += 1; else if (won === false) row.losses += 1;
      if (when > row.last) row.last = when;
      const agent = player.agent && player.agent !== "Picking" && player.agent !== "Locked" ? player.agent : "";
      if (agent) row.agents[agent] = (row.agents[agent] || 0) + 1;
      if (player.name) row.name = player.name;
      if (player.tag) row.tag = player.tag;
      book.set(key, row);
    }
  }
  const rows = [...book.values()].filter((row) => row.meetings > 0).map((row) => {
    const agents = Object.entries(row.agents).sort((a, b) => b[1] - a[1]);
    return { ...row, agent: agents.length ? agents[0][0] : "" };
  }).sort((a, b) => (b.meetings - a.meetings) || (b.last - a.last));
  // Form needs newest-first walk, done separately so it stays cheap.
  const form = new Map();
  const ordered = (history || []).slice().sort((a, b) => matchStart(b) - matchStart(a));
  for (const match of ordered) {
    const you = studioYou(match);
    const won = resultOf(match);
    if (!you || (won !== true && won !== false)) continue;
    for (const player of match.players || []) {
      if (!player || player.you) continue;
      if (you.team && player.team && you.team === player.team) continue;
      const key = String(player.puuid || "").toLowerCase() || ((player.name || "") + "#" + (player.tag || "")).toLowerCase();
      const list = form.get(key) || [];
      if (list.length < 5) { list.push(won); form.set(key, list); }
    }
  }
  for (const row of rows) row.form = form.get(row.key) || [];
  return rows;
}

function paintRivals() {
  const root = document.getElementById("rivals");
  if (!root) return;
  const rows = studioRivals();
  const sig = rows.map((row) => [row.key, row.meetings, row.wins, row.losses, row.last, row.agent].join(":")).join("|");
  if (root.dataset.sig === sig) return;
  root.dataset.sig = sig;
  root.className = "";
  root.replaceChildren();
  if (!rows.length) {
    root.append(el("div", "empty", "Rivals show up once you have saved games with other players in them."));
    return;
  }
  const seenAtLeastTwice = rows.filter((row) => row.meetings >= 2);
  const shown = (seenAtLeastTwice.length ? seenAtLeastTwice : rows).slice(0, 24);
  const top = shown[0];
  const lead = el("p", "sub rivals-lead");
  lead.textContent = seenAtLeastTwice.length
    ? "You keep running into " + seenAtLeastTwice.length + " opponent" + (seenAtLeastTwice.length === 1 ? "" : "s") + ". Most frequent: " + top.name + (top.tag ? " #" + top.tag : "") + " (" + top.meetings + " games, " + top.wins + "–" + top.losses + " for you)."
    : "No opponent has shown up in more than one saved game yet. Here is everyone you faced in your latest games. Teammates live in Queues.";
  root.append(lead);
  const grid = el("div", "rivals-grid");
  for (const row of shown) {
    const card = el("article", "rival-card");
    const head = el("div", "rival-head");
    head.append(el("div", "duo-mark", (row.name || "?").slice(0, 1).toUpperCase()));
    const who = el("div", "rival-who");
    who.append(el("b", null, row.name + (row.tag ? " #" + row.tag : "")));
    who.append(el("span", "sub", row.meetings + " game" + (row.meetings === 1 ? "" : "s") + " · " + row.mates + " with you · " + (row.meetings - row.mates) + " against"));
    head.append(who);
    const pct = studioPct(row.wins, row.wins + row.losses);
    const stat = el("div", "duo-stat");
    stat.append(el("b", null, pct + "%"), el("span", null, row.wins + "–" + row.losses));
    head.append(stat);
    card.append(head);
    const bar = el("div", "duo-bar");
    const fill = document.createElement("span");
    fill.style.width = pct + "%";
    bar.append(fill);
    card.append(bar);
    const foot = el("div", "rival-foot");
    const facts = [];
    if (row.last) facts.push("Last met " + fmtDate(new Date(row.last), { month: "short", day: "numeric" }));
    if (row.agent) facts.push("Usually " + row.agent);
    foot.append(el("span", null, facts.join(" · ")));
    const dots = el("span", "rival-form");
    for (const won of row.form) dots.append(el("i", won ? "w" : "l"));
    foot.append(dots);
    card.append(foot);
    grid.append(card);
  }
  root.append(grid);
}

// ---------- Queues: add best map + last played to each duo card ----------
function studioDuoExtras() {
  const out = new Map();
  for (const match of history || []) {
    const you = studioYou(match);
    const won = resultOf(match);
    if (!you || (won !== true && won !== false)) continue;
    const when = matchStart(match);
    const map = (typeof mapName === "function" ? mapName(match.map || "") : "") || match.map || "";
    for (const player of match.players || []) {
      if (!player || player.you || player.enemy) continue;
      if (you.team && player.team && player.team !== you.team) continue;
      const key = String(player.puuid || "").toLowerCase();
      if (!key) continue;
      const row = out.get(key) || { maps: {}, last: 0 };
      if (map) {
        const m = row.maps[map] || (row.maps[map] = { games: 0, wins: 0 });
        m.games += 1;
        if (won) m.wins += 1;
      }
      if (when > row.last) row.last = when;
      out.set(key, row);
    }
  }
  return out;
}

// ---------- Finishing touches: post card controls, map tint, notes badges ----------
function studioInit() {
  const post = document.getElementById("post");
  const postMore = document.getElementById("post-more");
  const postClose = document.getElementById("post-close");
  if (postMore && post) {
    postMore.onclick = () => {
      const open = !post.classList.contains("open");
      post.classList.toggle("open", open);
      postMore.setAttribute("aria-expanded", open ? "true" : "false");
      postMore.textContent = open ? "Hide" : "Details";
    };
  }
  if (postClose && post) {
    postClose.onclick = () => {
      if (typeof postUntil !== "undefined") postUntil = 0;
      if (typeof postCard !== "undefined") postCard = null;
      if (typeof samplePost !== "undefined") samplePost = false;
      if (typeof paintPost === "function") paintPost();
    };
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", studioInit);
else studioInit();

// Polish: small finishing touches layered over the live board, the sidebar and
// saved games. Everything here adds its own elements and reads shared state;
// it never rewrites the board, party or history markup owned by other files.

const POLISH_BELL_SEEN = "valvet-bell-seen";

function polishTry(fn, fallback) {
  try { return fn(); } catch (error) { return fallback; }
}

function polishRealAgent(agent) {
  const name = String(agent || "").trim();
  return name && !/^(picking|locked|hidden|unknown|none)$/i.test(name) ? name : "";
}

// ---------- Agent-lock takeover ----------
// A short, non-blocking banner that confirms your lock, who you are queued
// with, and which agents the other side has shown so far.
let polishLockKey = "";
let polishLockHideAt = 0;

function polishTakeover(state) {
  const pane = document.getElementById("pane-live");
  if (!pane) return;
  let box = document.getElementById("lock-takeover");
  if (!box) {
    box = el("div", "lock-takeover");
    box.id = "lock-takeover";
    box.setAttribute("role", "status");
    box.hidden = true;
    pane.append(box);
  }
  const players = (state && state.players) || [];
  const you = players.find((player) => player && player.you);
  const agent = state && state.phase === "Agent select" && you ? polishRealAgent(you.agent) : "";
  if (!agent) {
    if (Date.now() > polishLockHideAt) box.hidden = true;
    if (!agent) polishLockKey = "";
    return;
  }
  const key = [agent, state.map || "", you.team || ""].join("|");
  if (key !== polishLockKey) {
    polishLockKey = key;
    polishLockHideAt = Date.now() + 5200;
    box.replaceChildren();
    const art = document.createElement("img");
    art.alt = "";
    art.src = agentArt(agent);
    art.onerror = () => art.remove();
    const copy = el("div", "lock-copy");
    copy.append(el("div", "eyebrow", "Locked in · " + (mapName(state.map || "") || state.map || "Agent select")));
    copy.append(el("b", null, agent));
    const role = typeof studioRole === "function" ? studioRole(agent) : "";
    const mates = players.filter((player) => player && !player.you && you && player.team === you.team && polishRealAgent(player.agent));
    const foes = players.filter((player) => player && !player.you && you && player.team && player.team !== you.team && polishRealAgent(player.agent));
    const bits = [];
    if (role) bits.push(role);
    if (mates.length) bits.push("With " + mates.map((player) => player.agent).join(", "));
    if (bits.length) copy.append(el("span", "lock-role", bits.join(" · ")));
    if (foes.length) copy.append(el("span", "lock-foes", "Up against: " + [...new Set(foes.map((player) => player.agent))].join(", ")));
    else copy.append(el("span", "lock-foes", "Enemy agents show up here once they lock."));
    box.append(art, copy);
    box.hidden = false;
  }
  if (Date.now() > polishLockHideAt) box.hidden = true;
}

// ---------- Activity bell ----------
function polishBellSeen() {
  const saved = localStorage.getItem(POLISH_BELL_SEEN);
  if (saved != null && saved !== "") return saved;
  const now = String(Date.now());
  localStorage.setItem(POLISH_BELL_SEEN, now);
  return now;
}

function polishBellItems(since) {
  const seen = Number(since || 0);
  const out = [];
  for (const match of history || []) {
    const when = matchStart(match);
    if (!when || when <= seen) continue;
    const won = resultOf(match);
    const you = (match.players || []).find((player) => player && player.you) || {};
    const map = (typeof mapName === "function" && mapName(match.map || "")) || match.map || "Match";
    out.push({
      when,
      title: "Saved: " + map + " " + score(match.score1) + "–" + score(match.score2),
      sub: [won === true ? "Win" : won === false ? "Loss" : "", polishRealAgent(you.agent), fmtDate(new Date(when), { month: "short", day: "numeric" })].filter(Boolean).join(" · "),
      go: () => { setTab("history", true); },
    });
  }
  for (const point of rrPoints || []) {
    const when = Number(point.when || 0);
    if (!when || when <= seen) continue;
    const earned = Number(point.earned) || 0;
    out.push({
      when,
      title: "Rank points " + (earned > 0 ? "+" : "") + earned + " RR",
      sub: [point.rank, point.rr != null ? point.rr + " RR" : ""].filter(Boolean).join(" · ") || "Rank update",
      go: () => { setTab("session", true); },
    });
  }
  return out.sort((a, b) => b.when - a.when).slice(0, 14);
}

function polishBellPaint() {
  const dot = document.querySelector("#bell .bell-dot");
  if (!dot) return;
  const count = polishBellItems(polishBellSeen()).length;
  dot.textContent = count > 9 ? "9+" : String(count);
  dot.hidden = !count;
  const bell = document.getElementById("bell");
  if (bell) bell.setAttribute("aria-label", count ? "Recent activity, " + count + " new" : "Recent activity");
}

function polishBellClose() {
  const pop = document.getElementById("bell-pop");
  if (pop) pop.hidden = true;
}

function polishBellOpen() {
  const bell = document.getElementById("bell");
  const host = document.querySelector("aside .side-top") || document.getElementById("you");
  if (!bell || !host) return;
  let pop = document.getElementById("bell-pop");
  const items = polishBellItems(polishBellSeen());
  localStorage.setItem(POLISH_BELL_SEEN, String(Date.now()));
  if (!pop) {
    pop = el("div", "bell-pop");
    pop.id = "bell-pop";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "Recent activity");
    document.body.append(pop);
  }
  pop.replaceChildren();
  const head = el("div", "bell-head");
  head.append(el("b", null, "Recent activity"));
  const close = el("button", "tiny", "Close");
  close.type = "button";
  close.onclick = polishBellClose;
  head.append(close);
  pop.append(head);
  if (!items.length) {
    pop.append(el("p", "sub bell-empty", "Nothing new yet. Saved games and rank changes show up here while Valvet is open."));
  } else {
    const list = el("div", "bell-list");
    for (const item of items) {
      const row = el("button", "bell-item");
      row.type = "button";
      row.append(el("b", null, item.title), el("span", "sub", item.sub));
      row.onclick = () => { polishBellClose(); item.go(); };
      list.append(row);
    }
    pop.append(list);
  }
  const rect = (bell || host).getBoundingClientRect();
  pop.style.top = Math.round(rect.bottom + 8) + "px";
  pop.hidden = false;
  polishBellPaint();
}

function polishBellInit() {
  const host = document.querySelector("aside .side-top") || document.getElementById("you");
  if (!host || document.getElementById("bell")) return;
  const bell = el("button", "side-icon bell");
  bell.id = "bell";
  bell.type = "button";
  bell.title = "Recent activity";
  bell.setAttribute("aria-label", "Recent activity");
  bell.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M12 22a2.4 2.4 0 0 0 2.3-1.7h-4.6A2.4 2.4 0 0 0 12 22Zm7-6V10a7 7 0 0 0-5.2-6.8V2.8a1.8 1.8 0 1 0-3.6 0v.4A7 7 0 0 0 5 10v6l-1.6 1.6a1 1 0 0 0 .7 1.7h15.8a1 1 0 0 0 .7-1.7L19 16Z"/></svg>';
  bell.append(el("i", "bell-dot"));
  bell.onclick = (event) => {
    event.stopPropagation();
    const pop = document.getElementById("bell-pop");
    if (pop && !pop.hidden) polishBellClose();
    else polishBellOpen();
  };
  host.append(bell);
  document.addEventListener("click", (event) => {
    const pop = document.getElementById("bell-pop");
    if (pop && !pop.hidden && !pop.contains(event.target) && event.target !== bell) polishBellClose();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") polishBellClose(); });
  polishBellPaint();
}

// ---------- Tilt nudge ----------
// Three losses in a row today: one calm line under the today bar, easy to hide.
function polishTilt() {
  const today = document.getElementById("today");
  if (!today) return;
  const start = dayStart(Date.now());
  const losses = (history || []).filter((match) => {
    const won = resultOf(match);
    return (won === true || won === false) && matchStart(match) >= start;
  }).sort((a, b) => matchStart(b) - matchStart(a));
  const streak = losses.length >= 3 && losses.slice(0, 3).every((match) => resultOf(match) === false);
  let note = document.getElementById("tilt-note");
  if (!streak) {
    if (note) note.remove();
    return;
  }
  const total = losses.filter((match) => resultOf(match) === false).length;
  const key = studioDayKey(Date.now()) + ":" + total;
  if (!note) {
    note = el("div", "tilt-note");
    note.id = "tilt-note";
    note.setAttribute("role", "status");
    const text = el("span", null, "Three losses in a row today. Stand up, stretch, grab some water — queue again when you are ready.");
    const hide = el("button", "tiny", "Hide for now");
    hide.type = "button";
    hide.onclick = () => { localStorage.setItem("valvet-tilt-off", key); note.hidden = true; };
    note.append(text, hide);
    today.append(note);
  }
  note.hidden = localStorage.getItem("valvet-tilt-off") === key;
}

// ---------- Sidebar mini-rail ----------
const POLISH_RAIL_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="3.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9.4 4.5v15" stroke="currentColor" stroke-width="1.7"/><path class="rail-chev" d="M16 9.4 13.4 12 16 14.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function polishRailApply() {
  const on = localStorage.getItem("valvet-rail") === "on";
  document.body.classList.toggle("rail", on);
  const btn = document.getElementById("rail-toggle");
  if (btn) {
    const label = on ? "Expand sidebar" : "Collapse sidebar";
    if (!btn.querySelector("svg")) btn.innerHTML = POLISH_RAIL_ICON;
    btn.title = label;
    btn.setAttribute("aria-label", label);
    btn.setAttribute("aria-expanded", on ? "false" : "true");
  }
}

function polishRailInit() {
  const meta = document.querySelector(".side-foot .side-meta");
  if (!meta || document.getElementById("rail-toggle")) return;
  const MINI = { live: "Lv", friends: "Fr", history: "Hi", session: "Se", seen: "Sn", store: "St", bundle: "Bd", esports: "Es", loadout: "Co", agents: "Ag", profile: "Pr", pass: "Pa", records: "Re", maps: "Ma", lineups: "Li", deaths: "Sp", clutches: "Cl", highlights: "Hl", queues: "Qu", coach: "Ch", rivals: "Ri", team: "Pm", news: "Ne", alerts: "Wa", crosshairs: "Xh", game: "Ga", settings: "Set" };
  const nav = document.querySelector("aside nav.nav");
  if (nav) {
    for (const button of nav.querySelectorAll("button[id^='tab-']")) {
      const label = (button.textContent || "").trim();
      if (!button.title) button.title = label;
      button.dataset.mini = MINI[button.id.replace("tab-", "")] || label.slice(0, 3);
    }
  }
  const settingsTab = document.getElementById("tab-settings");
  if (settingsTab) { if (!settingsTab.title) settingsTab.title = (settingsTab.textContent || "Settings").trim(); settingsTab.dataset.mini = "Set"; }
  const btn = el("button", "rail-toggle");
  btn.id = "rail-toggle";
  btn.type = "button";
  btn.innerHTML = POLISH_RAIL_ICON;
  btn.title = "Collapse sidebar";
  btn.setAttribute("aria-label", "Collapse sidebar");
  btn.onclick = () => {
    localStorage.setItem("valvet-rail", localStorage.getItem("valvet-rail") === "on" ? "off" : "on");
    polishRailApply();
  };
  meta.prepend(btn);
  polishRailApply();
}

// ---------- Motion preview ----------
function polishMotionPreviewInit() {
  const shape = document.getElementById("sample-shape");
  if (!shape || document.getElementById("motion-preview")) return;
  const demo = el("div", "motion-demo");
  demo.id = "motion-demo";
  demo.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 4; i += 1) demo.append(el("i"));
  const btn = el("button", "tiny", "Preview motion");
  btn.id = "motion-preview";
  btn.type = "button";
  btn.onclick = () => {
    demo.classList.remove("run");
    void demo.offsetWidth;
    demo.classList.add("run");
  };
  shape.parentNode.insertBefore(demo, shape.nextSibling);
  demo.after(btn);
}

// ---------- Tick ----------
function polishTick() {
  const state = typeof latestState !== "undefined" && latestState ? latestState : null;
  polishTry(() => polishTakeover(state));
  polishTry(polishTilt);
  if (!polishTick.tick || Date.now() - polishTick.tick > 4000) {
    polishTick.tick = Date.now();
    polishTry(polishBellPaint);
  }
}

function polishInit() {
  polishTry(polishBellInit);
  polishTry(polishRailInit);
  polishTry(polishMotionPreviewInit);
  polishTick();
  setInterval(() => polishTry(polishTick), 1200);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", polishInit);
else polishInit();

// More small upgrades: keyboard tab jumps, an MVP marker on the live board,
// extra history smart views (see extras.js), and a copyable system report.
// Like 10-polish.js this only adds its own elements and reads shared state.

function moreTry(fn, fallback) {
  try { return fn(); } catch (error) { return fallback; }
}

function polishToast(text) {
  let box = document.getElementById("polish-toast");
  if (!box) {
    box = el("div", "polish-toast");
    box.id = "polish-toast";
    box.setAttribute("role", "status");
    document.body.append(box);
  }
  box.textContent = text;
  box.classList.remove("show");
  void box.offsetWidth;
  box.classList.add("show");
  clearTimeout(polishToast.timer);
  polishToast.timer = setTimeout(() => box.classList.remove("show"), 2400);
}

// ---------- Alt+1..9 jumps between the visible sidebar pages ----------
function moreTabJumpsInit() {
  document.addEventListener("keydown", (event) => {
    const digit = typeof keysDigit === "function" ? keysDigit(event) : 0;
    if (!digit) return;
    const node = event.target;
    if (node && (node.tagName === "INPUT" || node.tagName === "TEXTAREA" || node.tagName === "SELECT" || node.isContentEditable)) return;
    const buttons = [...document.querySelectorAll("aside nav button[id^='tab-']")].filter((btn) => !btn.hidden && btn.offsetParent !== null);
    const target = buttons[digit - 1];
    if (!target) return;
    event.preventDefault();
    target.click();
  });
  const list = document.querySelector("#shortcuts .shortcut-list");
  if (list && !list.querySelector("[data-more-keys]")) {
    const row = document.createElement("div");
    row.dataset.moreKeys = "1";
    row.dataset.keyId = "tabs";
    row.innerHTML = "<dt><kbd>Alt</kbd> <kbd>1</kbd>–<kbd>9</kbd></dt><dd>Jump straight to the 1st–9th page in the sidebar</dd>";
    const anchor = list.querySelector("div");
    if (anchor) list.insertBefore(row, anchor.nextSibling); else list.append(row);
  }
}

// ---------- MVP marker on the live board ----------
// The board is redrawn by other files, so this watches it and only adds a
// class to the row of the player with the most kills while a game is running.
function moreMvpMark() {
  const board = document.getElementById("board");
  const state = typeof latestState !== "undefined" && latestState ? latestState : null;
  if (!board) return;
  const rows = [...board.querySelectorAll(".row")];
  if (!rows.length) return;
  const live = !!(state && state.phase === "In game");
  let best = null;
  if (live) {
    for (const player of state.players || []) {
      if (!player || !player.name) continue;
      const kills = Number(String(player.kills || "").replace(/[^0-9.-]/g, ""));
      if (!Number.isFinite(kills) || kills <= 0) continue;
      if (!best || kills > best.kills) best = { player, kills };
    }
  }
  for (const row of rows) {
    const hit = !!(best && String(row.textContent || "").includes(best.player.name) && !row.classList.contains("self"));
    if (hit) {
      if (!row.classList.contains("mvp")) {
        row.classList.add("mvp");
        row.dataset.mvpName = best.player.name;
      }
    } else if (row.classList.contains("mvp") && row.dataset.mvpName === (best && best.player.name || "")) {
      row.classList.remove("mvp");
      row.dataset.mvpName = "";
    } else if (!hit && row.classList.contains("mvp") && !row.dataset.mvpName) {
      row.classList.remove("mvp");
    }
  }
}

function moreMvpInit() {
  const board = document.getElementById("board");
  if (!board || board.dataset.mvpWatch === "1") return;
  board.dataset.mvpWatch = "1";
  const run = () => moreTry(moreMvpMark);
  new MutationObserver(run).observe(board, { childList: true, subtree: true });
  setInterval(run, 1500);
}

// ---------- System report ----------
function moreSystemReport() {
  const state = typeof latestState !== "undefined" && latestState ? latestState : null;
  const saved = typeof history !== "undefined" && Array.isArray(history) ? history : [];
  const times = saved.map((match) => matchStart(match)).filter((when) => when > 0).sort((a, b) => a - b);
  const points = typeof rrPoints !== "undefined" && Array.isArray(rrPoints) ? rrPoints : [];
  let keys = 0;
  moreTry(() => { for (let i = 0; i < localStorage.length; i += 1) { if (String(localStorage.key(i)).startsWith("valvet-")) keys += 1; } });
  let theme = "";
  moreTry(() => { const t = JSON.parse(localStorage.getItem("valvet-colours") || "null"); if (t) theme = [t.bg, t.panel, t.accent, t.you, t.enemy].join(" "); });
  const diag = (document.getElementById("set-live-diagnostics") || {}).textContent || "";
  const lines = [
    "Valvet system report",
    "Version: " + (document.title || "").replace(/^Valvet\s*/, ""),
    "Captured: " + new Date().toISOString(),
    "Window: " + window.innerWidth + "x" + window.innerHeight + " @ " + (window.devicePixelRatio || 1) + "x",
    "Screen: " + ((window.screen && (screen.width + "x" + screen.height)) || "?"),
    "Platform: " + navigator.platform + " · " + navigator.userAgent,
    "Saved matches: " + saved.length + (times.length ? " (first " + new Date(times[0]).toISOString().slice(0, 10) + ", last " + new Date(times[times.length - 1]).toISOString().slice(0, 10) + ")" : ""),
    "Rank points stored: " + points.length,
    "Local Valvet keys: " + keys,
    "Theme: " + (theme || "default"),
    "Motion: " + ((document.body.dataset.motion) || "full") + " · Corners: " + ((document.body.dataset.corners) || "soft") + " · Rail: " + (document.body.classList.contains("rail") ? "on" : "off"),
    "Live: " + (state ? [state.phase || "?", state.map || "", state.ok === false ? "client not reachable" : "client ok"].filter(Boolean).join(" · ") : "no state yet"),
    "Diagnostics: " + (diag.trim() || "not read yet"),
  ];
  return lines.join("\n");
}

function moreCopyReport() {
  const text = moreSystemReport();
  const done = () => polishToast("System report copied");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => polishToast("Couldn't copy the report"));
  } else {
    polishToast("Clipboard is not available");
  }
  return text;
}

function moreReportButtonInit() {
  const diag = document.getElementById("set-live-diagnostics");
  if (!diag || document.getElementById("copy-report")) return;
  const card = diag.closest(".set-card") || diag.parentNode;
  const row = el("div", "set-actions more-report");
  const btn = el("button", "tiny", "Copy system report");
  btn.id = "copy-report";
  btn.type = "button";
  btn.onclick = moreCopyReport;
  row.append(btn);
  card.append(row);
}

function moreKeysHelp() {
  // A tiny hint of the tab-jump keys under the sidebar version chip.
  if (document.querySelector("#shortcuts .shortcut-list [data-more-keys]")) return true;
  return false;
}

function moreTick() {
  if (moreKeysHelp()) return;
  const list = document.querySelector("#shortcuts .shortcut-list");
  if (!list) return;
  list.querySelectorAll("[data-more-keys]").forEach((node) => node.remove());
}


// ---------- Result moments on the last-game card ----------
// Adds a streak line and small badges (ace, clutch, shutout) to the compact card.
// The card itself is painted elsewhere; this only appends its own row.
function morePostFlair() {
  const post = document.getElementById("post");
  if (!post || post.hidden) return;
  let row = post.querySelector(".post-flair");
  const card = typeof postCard !== "undefined" ? postCard : null;
  const sig = card ? [card.won, card.score, (card.rounds || []).length, card.mvp ? 1 : 0, card.svp ? 1 : 0].join("|") : "";
  if (!card || (card.won !== true && card.won !== false)) { if (row) row.remove(); return; }
  const ended = (history || []).filter((match) => resultOf(match) === true || resultOf(match) === false).sort((a, b) => matchStart(b) - matchStart(a));
  let run = 0;
  const first = ended.length ? ended[0].won : null;
  for (const match of ended) { if (match.won === first) run += 1; else break; }
  const badges = [];
  if (card.mvp) badges.push({ key: "mvp", text: "MVP" });
  else if (card.svp) badges.push({ key: "svp", text: "SVP" });
  const rounds = card.rounds || [];
  let aces = 0, clutches = 0;
  const youId = String(card.puuid || "").toLowerCase();
  for (const round of rounds) {
    if (Number(round.vs) > 0 && round.you) clutches += 1;
    if (round.you && (round.ace || round.kills === 5 || Number(round.k) === 5)) aces += 1;
  }
  if (aces) badges.push({ key: "ace", text: aces > 1 ? aces + "× Ace" : "Ace" });
  if (clutches) badges.push({ key: "clutch", text: clutches > 1 ? clutches + "× Clutch" : "Clutch" });
  const loserScore = rounds.length ? Math.min(...rounds.map((r) => Number(r.scoreN == null ? 99 : r.scoreN)).filter((v) => v !== 99)) : 99;
  if (card.won === true && rounds.length === 13) badges.push({ key: "shutout", text: "Clean sweep" });
  if (run >= 2 && card.won === true) badges.push({ key: "streak", text: run + " wins in a row" });
  if (run >= 3 && card.won === false) badges.push({ key: "tilt", text: "Loss streak: " + run });
  if (!badges.length) { if (row) row.remove(); return; }
  if (!row) {
    // Flow the badges inline with the stat pills so the card never grows a
    // second row of its own and pushes the Live pane into scrolling.
    row = el("div", "post-flair");
    const stats = post.querySelector(".post-stats");
    const mid = post.querySelector(".post-mid");
    if (stats) stats.append(row);
    else if (mid) mid.append(row);
    else post.append(row);
  }
  if (row.dataset.sig === sig + badges.map((b) => b.key).join(",")) return;
  row.dataset.sig = sig + badges.map((b) => b.key).join(",");
  row.replaceChildren();
  for (const badge of badges) row.append(el("span", "flair-pill " + badge.key, badge.text));
  void loserScore; void youId;
}

function morePostWatch() {
  const post = document.getElementById("post");
  if (!post || post.dataset.flairWatch === "1") return;
  post.dataset.flairWatch = "1";
  new MutationObserver(() => moreTry(morePostFlair)).observe(post, { attributes: true, attributeFilter: ["hidden", "class"], childList: true });
  moreTry(morePostFlair);
}

function moreInit() {
  moreTry(moreTabJumpsInit);
  moreTry(morePostWatch);
  setInterval(() => moreTry(morePostFlair), 1500);
  moreTry(moreMvpInit);
  moreTry(moreReportButtonInit);
  setInterval(() => moreTry(moreTick), 2000);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", moreInit);
else moreInit();

// Gap pass: enemy read (#3), squad chemistry (#9), saved smart views (#10),
// trend graphs with draw-in (#13/#27), Highlights page (#19), esports schedule
// (#21), skeleton polish (#28). Same pattern as the other late modules: only
// its own elements, shared state read through the globals every module sees.

function gapsTry(fn, fallback) {
  try { return fn(); } catch (error) { return fallback; }
}

function gapsNum(value, fallback) {
  const n = parseFloat(String(value == null ? "" : value).replace("%", ""));
  return Number.isFinite(n) ? n : (fallback || 0);
}

function gapsYou(match) {
  if (typeof youOf === "function") return gapsTry(() => youOf(match), null);
  return ((match && match.players) || []).find((player) => player && player.you) || null;
}

function gapsWon(match) {
  const out = gapsTry(() => resultOf(match), null);
  return out === true || out === false ? out : null;
}

function gapsIsComp(match) {
  const modeName = String((match && (match.mode || match.queue)) || "").toLowerCase();
  return !modeName || /competitive/.test(modeName);
}

// ---------- #3 Enemy read ----------
// Richer scouting line for an enemy during ranked agent select: how many times
// you've met, your record, their usual agent and role, K/D, aim, last result.
function gapsEnemyRead(player) {
  const id = String((player && player.puuid) || "").toLowerCase();
  if (!id) return "";
  const games = [];
  for (const match of history || []) {
    if (!gapsIsComp(match)) continue;
    if (!gapsWonFresh(match)) { /* still counts as a meeting */ }
    const them = (match.players || []).find((row) => String((row && row.puuid) || "").toLowerCase() === id);
    if (!them) continue;
    const you = gapsYou(match);
    if (you && them.team && you.team && them.team === you.team) continue;
    games.push({ match, them });
    if (games.length >= 12) break;
  }
  if (!games.length) return "";
  const agents = {};
  let wins = 0, losses = 0, kdSum = 0, kdN = 0, hsSum = 0, hsN = 0, clash = 0;
  for (const g of games) {
    if (g.them.agent && g.them.agent !== "Picking") agents[g.them.agent] = (agents[g.them.agent] || 0) + 1;
    const res = gapsWon(g.match);
    if (res === true) wins += 1;
    else if (res === false) losses += 1;
    const k = gapsNum(g.them.kills, NaN), d = gapsNum(g.them.deaths, NaN);
    if (Number.isFinite(k) && Number.isFinite(d)) { kdSum += k / Math.max(1, d); kdN += 1; }
    const hs = gapsNum(g.them.hs, NaN);
    if (Number.isFinite(hs)) { hsSum += hs; hsN += 1; }
    if (String(g.them.agent || "") === String((player && player.agent) || "")) clash += 1;
  }
  const main = Object.entries(agents).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const role = main && typeof studioRole === "function" ? gapsTry(() => studioRole(main[0]), "") : "";
  const bits = [];
  bits.push(games.length === 1 ? "Met once" : "Met " + games.length + " times");
  if (wins + losses) bits.push("you " + wins + "–" + losses + " vs them");
  if (main) bits.push("plays " + main[0] + (main[1] > 1 ? " ×" + main[1] : "") + (role ? " (" + role + ")" : ""));
  if (kdN) bits.push("their K/D " + (kdSum / kdN).toFixed(2));
  if (hsN && hsSum / hsN >= 1) bits.push("HS " + Math.round(hsSum / hsN) + "%");
  const lastRes = gapsWon(games[0].match);
  const ts = matchStart(games[0].match);
  if (lastRes != null && ts) {
    const when = gapsWhen(ts);
    bits.push((lastRes ? "you won" : "you lost") + " " + when);
  }
  void clash;
  return bits.join(" · ");
}

// Kept separate so the enemy read never depends on the result helper's edge cases.
function gapsWonFresh(match) { return gapsWon(match) !== null; }

function gapsWhen(ts) {
  if (!ts) return "";
  try {
    const days = Math.floor((Date.now() - ts) / 86400000);
    if (days <= 0) return "today";
    if (days === 1) return "yesterday";
    if (days < 14) return days + " days ago";
    return fmtDate(new Date(ts), { month: "short", day: "numeric" });
  } catch (error) { return ""; }
}

// ---------- #9 Squad chemistry ----------
function gapsSquadChemistry() {
  const rows = typeof duoRows === "function" ? gapsTry(duoRows, []) : [];
  const friendIds = new Set(rows.map((row) => String((row && row.puuid) || "").toLowerCase()).filter(Boolean));
  if (!friendIds.size) return null;
  let stack = 0, stackWins = 0, since = 0;
  const people = new Map();
  const pairs = {};
  const trios = {};
  for (const match of history || []) {
    const you = gapsYou(match);
    const res = gapsWon(match);
    if (!you || res === null) continue;
    const mates = (match.players || []).filter((player) => {
      if (!player || player.you || player.enemy) return false;
      if (!friendIds.has(String(player.puuid || "").toLowerCase())) return false;
      if (you.team && player.team && player.team !== you.team) return false;
      return true;
    });
    if (!mates.length) continue;
    stack += 1;
    if (res) stackWins += 1;
    const ts = matchStart(match);
    if (ts && (!since || ts < since)) since = ts;
    const keys = [];
    for (const mate of mates) {
      const key = String(mate.puuid || "").toLowerCase();
      if (!key || keys.includes(key)) continue;
      keys.push(key);
      const row = people.get(key) || { name: mate.name || "Friend", tag: mate.tag || "", games: 0, wins: 0 };
      row.games += 1;
      if (res) row.wins += 1;
      people.set(key, row);
    }
    keys.sort();
    for (let a = 0; a < keys.length; a++) {
      for (let b = a + 1; b < keys.length; b++) {
        const key = keys[a] + "+" + keys[b];
        const row = pairs[key] || (pairs[key] = { ids: [keys[a], keys[b]], games: 0, wins: 0 });
        row.games += 1;
        if (res) row.wins += 1;
      }
      for (let b = a + 1; b < keys.length; b++) {
        for (let c = b + 1; c < keys.length; c++) {
          const key = keys[a] + "+" + keys[b] + "+" + keys[c];
          const row = trios[key] || (trios[key] = { ids: [keys[a], keys[b], keys[c]], games: 0, wins: 0 });
          row.games += 1;
          if (res) row.wins += 1;
        }
      }
    }
  }
  if (!stack) return null;
  const winPct = Math.round((stackWins / stack) * 100);
  const score = Math.max(1, Math.min(100, Math.round(100 * (0.55 * (stackWins / stack) + 0.25 * Math.min(1, stack / 10) + 0.2 * Math.min(1, people.size / 4)))));
  const nameOf = (id) => { const row = people.get(id); return row ? row.name + (row.tag ? " #" + row.tag : "") : "Friend"; };
  const best = (book) => Object.values(book).filter((row) => row.games >= 1).sort((a, b) => (b.wins / b.games) - (a.wins / a.games) || b.games - a.games)[0] || null;
  const bestPair = best(pairs);
  const bestTrio = best(trios);
  const card = el("article", "chem-card");
  const head = el("div", "chem-head");
  const titleBox = el("div");
  titleBox.append(el("div", "eyebrow", "Squad chemistry"));
  const scoreLine = el("div", "chem-score-line");
  scoreLine.append(el("b", "chem-score", String(score)), el("span", "sub", "/ 100 with friends"));
  titleBox.append(scoreLine);
  const meter = el("div", "chem-meter");
  const fill = document.createElement("span");
  fill.style.width = score + "%";
  meter.append(fill);
  titleBox.append(meter);
  head.append(titleBox);
  const grade = score >= 75 ? "Locked in" : score >= 55 ? "Solid duo" : "Still gelling";
  head.append(el("span", "chem-grade", grade));
  card.append(head);
  const cells = el("div", "chem-cells");
  const cell = (value, label) => {
    const node = el("div", "chem-cell");
    node.append(el("b", null, value), el("span", null, label));
    return node;
  };
  cells.append(
    cell(stack + (stack === 1 ? " game" : " games") + " · " + winPct + "%", "Together"),
    cell(score, "Chemistry"),
    cell(bestPair ? nameOf(bestPair.ids[0]) + " + you · " + Math.round((bestPair.wins / bestPair.games) * 100) + "%" : "—", "Best pair"),
    cell(bestTrio ? nameOf(bestTrio.ids[0]) + " + " + nameOf(bestTrio.ids[1]) + " · " + Math.round((bestTrio.wins / bestTrio.games) * 100) + "%" : "Not yet", "Best trio"),
    cell(String(people.size), "Friends queued with"),
    cell(since ? gapsWhen(since).replace(" ago", "") : "—", "Queued since")
  );
  card.append(cells);
  return card;
}

// ---------- #10 Saved smart views ----------
const GAPS_VIEWS_KEY = "valvet-hist-views";

function gapsViewsRead() {
  try {
    const list = JSON.parse(localStorage.getItem(GAPS_VIEWS_KEY) || "[]");
    return Array.isArray(list) ? list.filter((view) => view && view.name).slice(0, 12) : [];
  } catch (error) { return []; }
}

function gapsViewsWrite(list) {
  try { localStorage.setItem(GAPS_VIEWS_KEY, JSON.stringify(list.slice(0, 12))); } catch (error) {}
}

function gapsViewState() {
  const smartSel = document.getElementById("hist-smart");
  const query = (document.getElementById("match-query") || {}).value || "";
  return {
    smart: smartSel ? smartSel.value : (localStorage.getItem("valvet-hist-smart") || ""),
    map: typeof histMap !== "undefined" ? histMap : "",
    agent: typeof histAgent !== "undefined" ? histAgent : "",
    party: typeof histParty !== "undefined" ? histParty : "",
    with: typeof histWith !== "undefined" ? histWith : "",
    queue: typeof modeQueue !== "undefined" ? modeQueue : "",
    q: query.trim(),
  };
}

function gapsViewName(view) {
  const parts = [];
  const smartSel = document.getElementById("hist-smart");
  if (view.smart && smartSel) {
    const opt = [...smartSel.options].find((o) => o.value === view.smart);
    parts.push(opt ? String(opt.dataset.label || opt.textContent).replace(/^Smart filter:\s*/, "") : view.smart);
  }
  if (view.map) parts.push(view.map);
  if (view.agent) parts.push(view.agent);
  if (view.party) parts.push(view.party === "stack" ? "Stacked" : "Solo");
  if (view.queue) {
    const selects = document.querySelectorAll("#hist-picks select");
    const first = selects[0];
    const opt = first && [...first.options].find((o) => o.value === view.queue);
    parts.push(opt ? opt.textContent : view.queue);
  }
  if (view.with) parts.push("with " + view.with);
  if (view.q) parts.push('"' + view.q + '"');
  return parts.length ? parts.slice(0, 3).join(" · ") : "All games";
}

function gapsViewsRender() {
  const host = document.getElementById("hist-views");
  if (!host) return;
  const select = host.querySelector("select");
  const del = host.querySelector(".view-del");
  if (!select) return;
  const list = gapsViewsRead();
  const picked = select.value;
  select.replaceChildren();
  const head = document.createElement("option");
  head.value = "";
  head.textContent = list.length ? "Saved views (" + list.length + ")" : "Saved views";
  select.append(head);
  for (const view of list) {
    const opt = document.createElement("option");
    opt.value = view.name;
    opt.textContent = view.name;
    select.append(opt);
  }
  select.value = list.some((view) => view.name === picked) ? picked : "";
  select.classList.toggle("on", !!select.value);
  if (del) del.hidden = !select.value;
}

function gapsApplyView(view) {
  const smartSel = document.getElementById("hist-smart");
  try { localStorage.setItem("valvet-hist-smart", view.smart || ""); } catch (error) {}
  if (smartSel) {
    smartSel.value = view.smart || "";
    smartSel.dispatchEvent(new Event("change"));
  }
  try {
    if (typeof histMap !== "undefined") { histMap = view.map || ""; localStorage.setItem("valvet-hist-map", histMap); }
    if (typeof histAgent !== "undefined") { histAgent = view.agent || ""; localStorage.setItem("valvet-hist-agent", histAgent); }
    if (typeof histParty !== "undefined") { histParty = view.party || ""; localStorage.setItem("valvet-hist-party", histParty); }
    if (typeof histWith !== "undefined") histWith = view.with || "";
    if (typeof histFilterSig !== "undefined") histFilterSig = "";
    if (typeof recentKey !== "undefined") recentKey = "";
  } catch (error) {}
  const query = document.getElementById("match-query");
  if (query) query.value = view.q || "";
  const queue = view.queue || "";
  let current = "";
  try { current = typeof modeQueue !== "undefined" ? modeQueue : ""; } catch (error) {}
  const finish = () => {
    gapsTry(() => { if (typeof recentKey !== "undefined") recentKey = ""; if (typeof histFilterSig !== "undefined") histFilterSig = ""; });
    gapsTry(() => drawRecent(queue ? (typeof modeMatches !== "undefined" && modeMatches) || [] : history));
    gapsTry(() => gapsViewsRender());
  };
  if (queue !== current && typeof pickMode === "function") {
    let label = queue;
    const first = document.querySelector("#hist-picks select");
    const opt = first && [...first.options].find((o) => o.value === queue);
    if (opt) label = opt.textContent;
    Promise.resolve(gapsTry(() => pickMode(label, queue), null)).then(finish, finish);
  } else {
    finish();
  }
}

function gapsViewsInit() {
  const smartSel = document.getElementById("hist-smart");
  if (!smartSel || document.getElementById("hist-views")) return;
  const host = el("div", "hist-views");
  host.id = "hist-views";
  const select = document.createElement("select");
  select.className = "hist-pick view-pick";
  select.setAttribute("aria-label", "Saved views");
  select.onchange = () => {
    const view = gapsViewsRead().find((row) => row.name === select.value);
    gapsViewsRender();
    if (view) { gapsApplyView(view); if (typeof polishToast === "function") polishToast("View: " + view.name); }
  };
  const save = el("button", "tiny view-save", "Save view");
  save.type = "button";
  save.id = "hist-view-save";
  save.onclick = () => {
    const state = gapsViewState();
    const name = gapsViewName(state);
    const list = gapsViewsRead().filter((view) => view.name !== name);
    list.unshift({ name, ...state });
    gapsViewsWrite(list);
    gapsViewsRender();
    if (typeof polishToast === "function") polishToast("Saved view: " + name);
  };
  const del = el("button", "tiny view-del", "Remove");
  del.type = "button";
  del.id = "hist-view-del";
  del.hidden = true;
  del.onclick = () => {
    const name = select.value;
    if (!name) return;
    gapsViewsWrite(gapsViewsRead().filter((view) => view.name !== name));
    select.value = "";
    gapsViewsRender();
    if (typeof polishToast === "function") polishToast("Removed view: " + name);
  };
  host.append(select, save, del);
  smartSel.parentNode.insertBefore(host, smartSel.nextSibling);
  gapsViewsRender();
}

// Used by the command palette: saves the current filter as a view.
function gapsSaveCurrentView() {
  gapsViewsInit();
  const button = document.getElementById("hist-view-save");
  if (button) button.click();
}

// ---------- #13 / #27 Trend graphs with a draw-in line ----------
function gapsSparkSvg(values, tone) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 320 84");
  svg.setAttribute("class", "trend-graph");
  svg.setAttribute("role", "img");
  const nums = values.map((value) => Number(value) || 0);
  if (nums.length < 2) return svg;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = Math.max(0.01, max - min);
  const coords = nums.map((value, index) => [10 + (index / (nums.length - 1)) * 300, 68 - ((value - min) / span) * 52]);
  const line = coords.map((pair, index) => (index ? "L" : "M") + pair[0].toFixed(1) + " " + pair[1].toFixed(1)).join(" ");
  const fill = document.createElementNS(NS, "path");
  fill.setAttribute("class", "trend-fill");
  fill.setAttribute("d", line + " L" + coords[coords.length - 1][0].toFixed(1) + " 76 L" + coords[0][0].toFixed(1) + " 76 Z");
  const stroke = document.createElementNS(NS, "path");
  stroke.setAttribute("class", "trend-line" + (tone ? " " + tone : ""));
  stroke.setAttribute("d", line);
  const base = document.createElementNS(NS, "line");
  base.setAttribute("x1", "10"); base.setAttribute("x2", "310"); base.setAttribute("y1", "76"); base.setAttribute("y2", "76");
  base.setAttribute("class", "trend-base");
  svg.append(fill, stroke, base);
  coords.forEach((pair, index) => {
    const dot = document.createElementNS(NS, "circle");
    dot.setAttribute("class", "trend-dot" + (index === coords.length - 1 ? " last" : ""));
    dot.setAttribute("cx", pair[0].toFixed(1));
    dot.setAttribute("cy", pair[1].toFixed(1));
    dot.setAttribute("r", index === coords.length - 1 ? "3.4" : "2.2");
    const title = document.createElementNS(NS, "title");
    title.textContent = "#" + (index + 1) + " · " + (Math.round(nums[index] * 100) / 100);
    dot.append(title);
    svg.append(dot);
  });
  return svg;
}

function gapsTrendCard(title, values, opts) {
  const card = el("article", "trend-card");
  card.append(el("h3", null, title));
  const latest = values.length ? values[values.length - 1] : 0;
  const fmt = (value) => (opts && opts.pct ? Math.round(value * 100) + "%" : opts && opts.whole ? Math.round(value) + "%" : (Math.round(value * 100) / 100).toFixed(2));
  const shown = fmt(latest);
  card.append(el("div", "trend-now", shown));
  card.append(gapsSparkSvg(values, opts && opts.tone));
  const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  const avgShown = fmt(avg);
  card.append(el("p", "sub", (opts && opts.note ? opts.note + " · " : "") + "avg " + avgShown + " over " + values.length + " games"));
  return card;
}

function gapsCoachExtras() {
  const root = document.getElementById("coach");
  if (!root || root.querySelector(".trend-grid")) return;
  const games = (history || [])
    .filter((match) => match && gapsYou(match) && gapsWon(match) !== null)
    .sort((a, b) => matchStart(a) - matchStart(b))
    .slice(-10);
  if (games.length < 2) return;
  const kd = [], hs = [], kills = [], wr = [];
  let wins = 0;
  for (const match of games) {
    const you = gapsYou(match);
    const k = gapsNum(you.kills, 0), d = gapsNum(you.deaths, 0);
    kd.push(k / Math.max(1, d));
    kills.push(k);
    if (you.hs != null && String(you.hs) !== "") hs.push(gapsNum(you.hs, 0));
    if (gapsWon(match)) wins += 1;
    wr.push(wins / (kd.length));
  }
  const grid = el("div", "trend-grid");
  const head = el("div", "trend-head");
  head.append(el("div", "eyebrow", "Trends"), el("p", "sub", "Your last " + games.length + " saved games, oldest to newest. Hover a dot for the game value."));
  grid.append(head);
  const cards = el("div", "trend-cards");
  cards.append(
    gapsTrendCard("K/D per game", kd, { note: "last " + games.length }),
    gapsTrendCard("Kills per game", kills, { note: "last " + games.length })
  );
  if (hs.length >= 2) cards.append(gapsTrendCard("Headshot %", hs, { whole: true, note: "last " + hs.length + " with aim data" }));
  cards.append(gapsTrendCard("Win rate so far", wr, { pct: true, note: "running total" }));
  grid.append(cards);
  root.append(grid);
}

// ---------- #19 Highlights ----------
function gapsRoundTags(round) {
  const tags = [];
  if (!round) return tags;
  const kills = gapsNum(round.kills, NaN);
  if (round.ace === true || kills === 5 || round.fivek === true) tags.push({ key: "ace", label: "Ace" });
  if (Number(round.vs) > 0 && round.you) tags.push({ key: "clutch", label: Number(round.vs) === 1 ? "1v1 clutch" : "1v" + Number(round.vs) + " clutch" });
  else if (kills >= 3) tags.push({ key: "multi", label: kills + "k round" });
  if (round.first === true || round.firstkill === true || round.fk === true) tags.push({ key: "first", label: "First blood" });
  return tags;
}

function gapsHighlightsModel() {
  const list = (history || []).filter((match) => match && (match.players || []).length);
  const model = { list, topKills: null, topKd: null, topHs: null, topClutch: null, topStreak: 0, lossStreak: 0, aces: 0, best: [], rounds: [] };
  if (!list.length) return model;
  const ordered = list.slice().sort((a, b) => matchStart(b) - matchStart(a));
  let run = 0, runRes = null, best = 0, worst = 0, lossRun = 0;
  for (const match of ordered) {
    const res = gapsWon(match);
    if (res === null) continue;
    if (res === runRes) run += 1; else { runRes = res; run = 1; }
    if (res) { best = Math.max(best, run); lossRun = 0; } else { lossRun = run; }
    worst = Math.max(worst, res ? 0 : lossRun);
    const you = gapsYou(match);
    if (!you) continue;
    const k = gapsNum(you.kills, 0), d = gapsNum(you.deaths, 0);
    const kd = k / Math.max(1, d);
    const hs = gapsNum(you.hs, NaN);
    if (!model.topKills || k > model.topKills.value) model.topKills = { value: k, match, you };
    if (k >= 8 && (!model.topKd || kd > model.topKd.value)) model.topKd = { value: kd, match, you, k, d };
    if (Number.isFinite(hs) && hs > 0 && (!model.topHs || hs > model.topHs.value)) model.topHs = { value: hs, match, you };
    let clutches = 0;
    for (const round of match.rounds || []) {
      const tags = gapsRoundTags(round);
      if (tags.some((tag) => tag.key === "ace")) model.aces += 1;
      if (round.vs > 0 && round.you) clutches += 1;
      for (const tag of tags) {
        if (tag.key === "ace" || tag.key === "clutch") model.rounds.push({ match, round, tag, kd });
      }
    }
    if (clutches && (!model.topClutch || clutches > model.topClutch.value)) model.topClutch = { value: clutches, match };
    const score = k + kd * 8 + (Number.isFinite(hs) ? hs / 8 : 0) + (gapsWon(match) ? 6 : 0);
    model.best.push({ match, you, k, d, kd, hs, score });
  }
  model.topStreak = best;
  model.lossStreak = worst;
  model.best.sort((a, b) => b.score - a.score);
  model.best = model.best.slice(0, 5);
  model.rounds.sort((a, b) => {
    const rank = (tag) => (tag.key === "ace" ? 0 : tag.key === "clutch" ? 1 : 2);
    return rank(a.tag) - rank(b.tag) || (Number(b.round.vs) || 0) - (Number(a.round.vs) || 0) || (b.kd || 0) - (a.kd || 0);
  });
  model.rounds = model.rounds.slice(0, 8);
  return model;
}

function gapsOpenRound(match, round) {
  gapsTry(() => { if (VALVET_EXTRA && VALVET_EXTRA.openReview) VALVET_EXTRA.openReview(match); });
  setTimeout(() => {
    gapsTry(() => {
      const chips = [...document.querySelectorAll("#review-ws .rv-chip")];
      const chip = chips.find((node) => node.textContent.trim() === String(round.n));
      if (chip) chip.click();
    });
  }, 60);
}

function gapsPaintHighlights() {
  const root = document.getElementById("highlights");
  if (!root) return;
  const model = gapsHighlightsModel();
  const sig = model.list.length + "|" + model.list.map((match) => (match.id || "") + (gapsWon(match) ? "w" : "l")).join(",");
  if (root.dataset.sig === sig && root.children.length) return;
  root.dataset.sig = sig;
  root.replaceChildren();
  root.className = model.list.length ? "" : "empty";
  if (!model.list.length) {
    root.append(el("div", "empty", "Play a few games and your best moments show up here. Aces, clutches, streaks, and your best K/D games all collect on this page."));
    return;
  }
  const mapOf = (match) => {
    const raw = (match && match.map) || "";
    return gapsTry(() => (typeof mapName === "function" ? mapName(raw) : ""), "") || raw || (match && match.mode) || "Game";
  };
  const scoreOf = (match) => (match && match.score1 != null && match.score2 != null ? match.score1 + "–" + match.score2 : "");
  const stats = el("div", "hl-stats");
  const stat = (value, label, sub, match) => {
    const tile = el("button", "hl-stat");
    tile.type = "button";
    tile.append(el("b", null, value), el("span", "hl-label", label), el("small", null, sub));
    tile.onclick = () => gapsTry(() => openMatchSheet(match));
    return tile;
  };
  if (model.topKills) stats.append(stat(String(model.topKills.value), "Most kills in a game", mapOf(model.topKills.match) + " · " + scoreOf(model.topKills.match), model.topKills.match));
  if (model.topKd) stats.append(stat(model.topKd.value.toFixed(2), "Best K/D (8+ kills)", model.topKd.k + "/" + model.topKd.d + " on " + mapOf(model.topKd.match), model.topKd.match));
  if (model.topHs) {
    const aim = model.topHs;
    const aimK = gapsNum(aim.you.kills, 0);
    const aimD = gapsNum(aim.you.deaths, 0);
    const aimLine = [mapOf(aim.match), scoreOf(aim.match), aimK + "/" + aimD + " K/D"].filter(Boolean).join(" · ");
    stats.append(stat(Math.round(aim.value) + "%", "Sharpest aim", aimLine, aim.match));
  }
  stats.append(stat(String(model.topClutch ? model.topClutch.value : 0), "Clutches in one game", model.topClutch ? mapOf(model.topClutch.match) : "Last one alive rounds", model.topClutch ? model.topClutch.match : model.list[0]));
  stats.append(stat(String(model.aces), model.aces === 1 ? "Ace round" : "Ace rounds", "Saved round history", model.list[0]));
  stats.append(stat("W" + model.topStreak, "Longest win streak", model.lossStreak ? "loss streak " + model.lossStreak : "no loss streak", model.list[0]));
  root.append(stats);

  const gamesHead = el("h2", null, "Best games");
  root.append(gamesHead);
  const games = el("div", "hl-games");
  model.best.forEach((row, index) => {
    const item = el("button", "hl-game");
    item.type = "button";
    const won = gapsWon(row.match);
    item.classList.toggle("w", won === true);
    item.classList.toggle("l", won === false);
    item.append(el("span", "hl-rank", String(index + 1)));
    const main = el("span", "hl-main");
    main.append(el("b", null, mapOf(row.match) + (scoreOf(row.match) ? " · " + scoreOf(row.match) : "")));
    const when = matchStart(row.match);
    main.append(el("small", null, [row.you.agent && row.you.agent !== "Picking" ? row.you.agent : "", when ? gapsWhen(when) : ""].filter(Boolean).join(" · ")));
    item.append(main);
    const nums = el("span", "hl-nums");
    nums.append(el("b", null, row.k + "/" + row.d), el("span", null, row.kd.toFixed(2) + " K/D" + (Number.isFinite(row.hs) ? " · " + Math.round(row.hs) + "% HS" : "")));
    item.append(nums);
    item.onclick = () => gapsTry(() => openMatchSheet(row.match));
    games.append(item);
  });
  root.append(games);

  root.append(el("h2", null, "Standout rounds"));
  if (!model.rounds.length) {
    root.append(el("div", "empty", "Aces and clutches from your saved round history show up here."));
  } else {
    const rounds = el("div", "hl-rounds");
    for (const row of model.rounds) {
      const chip = el("button", "hl-round " + row.tag.key);
      chip.type = "button";
      chip.append(el("b", null, row.tag.label), el("span", null, mapOf(row.match) + " · Round " + (row.round.n != null ? row.round.n : "?")));
      chip.onclick = () => gapsOpenRound(row.match, row.round);
      rounds.append(chip);
    }
    root.append(rounds);
  }
}

// ---------- #21 Esports schedule extras ----------
function gapsEventRange(text) {
  const raw = String(text || "");
  if (!raw) return null;
  const months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const now = Date.now();
  const found = [];
  const re = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/gi;
  let m;
  while ((m = re.exec(raw)) && found.length < 2) {
    const month = months[m[1].slice(0, 3).toLowerCase()];
    const day = Number(m[2]);
    if (month == null || !day) continue;
    found.push([month, day]);
  }
  const out = [];
  const year = new Date().getFullYear();
  for (const [month, day] of found) {
    let ts = new Date(year, month, day, 23, 59).getTime();
    if (ts < now - 180 * 86400000) ts = new Date(year + 1, month, day, 23, 59).getTime();
    out.push(ts);
  }
  if (!out.length) {
    const iso = raw.match(/\d{4}-\d{2}-\d{2}/g);
    if (iso) iso.slice(0, 2).forEach((part) => out.push(new Date(part + "T23:59:00").getTime()));
  }
  if (!out.length) return null;
  return [out[0], out[1] || out[0] + 3 * 86400000];
}

function gapsLeft(ms) {
  if (ms <= 0) return "soon";
  const hours = ms / 3600000;
  if (hours < 1) return Math.max(1, Math.round(ms / 60000)) + " min";
  if (hours < 24) return Math.round(hours) + "h";
  const days = Math.round(hours / 24);
  return days + (days === 1 ? " day" : " days");
}

function gapsEventWhen(event) {
  const status = String((event && event.status) || "").toLowerCase();
  const liveNow = /ongo|live|progress|running/.test(status) || status === "active";
  const range = gapsEventRange(event && event.dates);
  const now = Date.now();
  if (liveNow) return range && range[1] > now ? { state: "live", text: "Live · ends in " + gapsLeft(range[1] - now) } : { state: "live", text: "Live now" };
  if (range) {
    if (range[0] <= now && range[1] > now) return { state: "live", text: "Running now · ends in " + gapsLeft(range[1] - now) };
    if (range[0] > now) return { state: "upcoming", text: "Starts in " + gapsLeft(range[0] - now) };
    if (range[1] <= now) return { state: "ended", text: "Finished" };
  }
  if (/upcom|soon|not started/.test(status)) return { state: "upcoming", text: "Upcoming" };
  return { state: "upcoming", text: "" };
}

function gapsEsportsExtras(root, data) {
  if (!root || !root.querySelector) return;
  const cards = [...root.querySelectorAll(".event-card")];
  const events = (data && data.events) || [];
  const rows = [];
  cards.forEach((card) => {
    const box = card.querySelector("div");
    const name = ((card.querySelector("b") || {}).textContent || "").trim();
    const event = events.find((row) => row && String(row.name || "").trim() === name) || { name };
    const when = gapsEventWhen(event);
    card.dataset.when = when.state;
    if (when.text) {
      let chip = box.querySelector(".event-when");
      if (!chip) { chip = el("span", "event-when"); box.append(chip); }
      chip.textContent = when.text;
      chip.className = "event-when " + when.state;
    }
    rows.push({ name, state: when.state, event });
  });
  if (rows.length && !root.querySelector(".sport-hero")) {
    const live = rows.filter((row) => row.state === "live").length;
    const upcoming = rows.filter((row) => row.state === "upcoming").length;
    const next = rows.find((row) => row.state === "upcoming");
    const hero = el("div", "sport-hero");
    const box = (value, label, sub) => {
      const cell = el("div", "sport-hero-cell");
      cell.append(el("b", null, value), el("span", null, label));
      if (sub) cell.append(el("small", null, sub));
      return cell;
    };
    hero.append(
      box(String(live), live === 1 ? "event live now" : "events live now", live ? "Watch on the cards below" : "Nothing live at the moment"),
      box(String(upcoming), upcoming === 1 ? "event coming up" : "events coming up", next ? next.name + (next.event && next.event.dates ? " · " + next.event.dates : "") : "Check back later")
    );
    const firstHead = root.querySelector("h2");
    if (firstHead) root.insertBefore(hero, firstHead); else root.append(hero);
  }
}

// ---------- Init ----------
function gapsInit() {
  gapsTry(gapsViewsInit);
  const searchBtn = document.getElementById("search-open");
  if (searchBtn) {
    searchBtn.onclick = () => {
      if (typeof VALVET_EXTRA !== "undefined" && VALVET_EXTRA.openPalette) VALVET_EXTRA.openPalette();
    };
  }
  // The history bar can arrive after this module runs.
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    if (document.getElementById("hist-views") || tries > 20) clearInterval(timer);
    else gapsTry(gapsViewsInit);
  }, 150);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", gapsInit);
else gapsInit();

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

// ---------- Keyboard shortcuts: one list, rebindable ----------
// Every action shortcut is stored as text such as "Ctrl+K" or "?" under the
// valvet-keys pref. Other modules call keysMatch(id, event) so a changed key
// takes effect everywhere, and the Settings > Shortcuts tab edits that map.
// A cleared shortcut is stored as "", which turns the action's key off.
var KEYS_FIXED = [
  { keys: ["↑", "↓", "←", "→"], label: "Move between sidebar tabs", hint: "When a sidebar tab has focus" },
  { keys: ["Home", "End"], label: "First or last sidebar tab", hint: "When a sidebar tab has focus" },
  { keys: ["Enter", "Space"], label: "Open the selected tab, match, or control", hint: "Built-in button and list behaviour" },
  { keys: ["Esc"], label: "Close open panels or leave a search box", hint: "Also stops listening for a new shortcut" },
];

function keysDefs() {
  return [
    { id: "palette", label: "Command palette", hint: "Jump to a page, player, map, match, or setting", fixed: "Ctrl+K" },
    { id: "search", label: "Focus search", hint: "Put the cursor in the player search box", fixed: "/" },
    { id: "tabs", label: "Jump to a sidebar page", hint: "Press the digit of the page's position, 1 to 9", fixed: "Alt+1-9" },
    { id: "streamer", label: "Toggle streamer mode", hint: "Hide Riot IDs and notes on screen", fixed: "Ctrl+Shift+S" },
    { id: "help", label: "Shortcut help", hint: "Open or close the shortcut list", fixed: "?" },
  ];
}

function keysDefaults() {
  const out = {};
  for (const def of keysDefs()) out[def.id] = def.fixed;
  return out;
}

function keysMap() {
  const out = keysDefaults();
  try {
    const raw = JSON.parse(localStorage.getItem("valvet-keys") || "{}");
    if (raw && typeof raw === "object") {
      for (const id of Object.keys(out)) {
        if (typeof raw[id] === "string") out[id] = raw[id];
      }
    }
  } catch (error) {}
  return out;
}

function keysSave(map) {
  try { localStorage.setItem("valvet-keys", JSON.stringify(map)); } catch (error) {}
}

function keysParse(text) {
  const mods = { ctrl: false, shift: false, alt: false };
  const raw = String(text == null ? "" : text);
  if (!raw) return { mods, key: "" };
  const parts = raw.split("+");
  const key = parts.pop() || "";
  for (const part of parts) {
    if (part === "Ctrl" || part === "Control" || part === "Cmd") mods.ctrl = true;
    else if (part === "Shift") mods.shift = true;
    else if (part === "Alt") mods.alt = true;
  }
  return { mods, key };
}

function keysModText(mods) {
  const out = [];
  if (mods.ctrl) out.push("Ctrl");
  if (mods.shift) out.push("Shift");
  if (mods.alt) out.push("Alt");
  return out;
}

function keysTokens(text) {
  const p = keysParse(text);
  if (!p.key) return [];
  return keysModText(p.mods).concat([p.key === "1-9" ? "1–9" : p.key]);
}

function keysEventKey(event) {
  let key = event.key || "";
  if (key === " " || key === "Spacebar") return "Space";
  if (key === "Esc") return "Escape";
  if (key === "Add") return "+";
  if (key.length === 1) return /[a-z]/i.test(key) ? key.toUpperCase() : key;
  return key;
}

function keysIsTypedKey(key) {
  return /^[A-Z0-9]$/.test(key) || key.length > 1;
}

// keysMatchEvent checks one stored binding against a keydown event.
function keysMatchEvent(binding, event) {
  const p = keysParse(binding);
  if (!p.key) return false;
  const ctrl = !!(event.ctrlKey || event.metaKey);
  if (ctrl !== p.mods.ctrl || !!event.altKey !== p.mods.alt) return false;
  if (p.key === "1-9") {
    if (!!event.shiftKey !== p.mods.shift) return false;
    return /^(Digit|Numpad)[1-9]$/.test(event.code || "") || /^[1-9]$/.test(event.key || "");
  }
  const key = keysEventKey(event);
  if (key.toUpperCase() !== p.key.toUpperCase()) return false;
  // Letters, digits and named keys need Shift to match exactly. Symbols such
  // as ? and / already require Shift to type on most layouts, so either works.
  if (keysIsTypedKey(p.key)) {
    if (!!event.shiftKey !== p.mods.shift) return false;
  } else if (p.mods.shift && !event.shiftKey) {
    return false;
  }
  return true;
}

function keysMatch(id, event) {
  return keysMatchEvent(keysMap()[id], event);
}

// keysDigit returns 1-9 when the event is the "jump to page" shortcut.
function keysDigit(event) {
  const map = keysMap();
  if (!keysMatchEvent(map.tabs, event)) return 0;
  const p = keysParse(map.tabs);
  void p;
  const code = String(event.code || "").match(/^(?:Digit|Numpad)([1-9])$/);
  const key = String(event.key || "").match(/^[1-9]$/);
  return Number((code && code[1]) || (key && key[1]) || 0);
}

function keysCombo(event) {
  const key = keysEventKey(event);
  if (!key || key === "Escape" || key === "+") return "";
  if (["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "Dead", "Unidentified", "Process", "NumLock", "ScrollLock"].includes(key)) return "";
  // Modifier keys only make a shortcut together with a normal key.
  if (/^(Shift|Control|Alt|Meta)/.test(key) && key.length > 1) return "";
  const mods = { ctrl: !!(event.ctrlKey || event.metaKey), alt: !!event.altKey, shift: !!event.shiftKey && keysIsTypedKey(key) };
  const shown = keysModText(mods).concat([key]);
  return shown.join("+");
}

function keysPrint(binding) {
  const p = keysParse(binding);
  if (!p.key) return "Off";
  return keysModText(p.mods).concat([p.key === "1-9" ? "1–9" : p.key]).join(" + ");
}

var keysCapture = null;

function keysPaint() {
  const list = document.getElementById("keys-list");
  if (!list) return;
  const map = keysMap();
  const defs = keysDefs();
  list.replaceChildren();
  for (const def of defs) {
    const row = document.createElement("div");
    row.className = "key-row" + (keysCapture === def.id ? " recording" : "");
    row.dataset.keyId = def.id;
    const text = document.createElement("div");
    text.className = "key-text";
    const name = document.createElement("b");
    name.textContent = def.label;
    const hint = document.createElement("small");
    hint.textContent = keysCapture === def.id ? "Press the keys you want now. Esc cancels, Backspace turns it off." : def.hint;
    text.append(name, hint);
    const combo = document.createElement("span");
    combo.className = "key-combo";
    for (const token of keysTokens(map[def.id])) {
      const kbd = document.createElement("kbd");
      kbd.textContent = token;
      combo.append(kbd);
    }
    if (!keysTokens(map[def.id]).length) {
      const off = document.createElement("em");
      off.textContent = "Off";
      combo.append(off);
    }
    const change = document.createElement("button");
    change.type = "button";
    change.className = "tiny key-change";
    change.textContent = keysCapture === def.id ? "Listening…" : "Change";
    change.setAttribute("aria-label", "Change the shortcut for " + def.label);
    change.onclick = (event) => {
      event.stopPropagation();
      keysCapture = keysCapture === def.id ? null : def.id;
      keysSay(keysCapture ? "Press the keys for " + def.label + ". Esc cancels." : "");
      keysPaint();
    };
    row.onclick = () => {
      keysCapture = def.id;
      keysSay("Press the keys for " + def.label + ". Esc cancels.");
      keysPaint();
    };
    row.append(text, combo, change);
    list.append(row);
  }
  const fixedHead = document.createElement("div");
  fixedHead.className = "key-group";
  fixedHead.textContent = "Built-in keys";
  list.append(fixedHead);
  for (const item of KEYS_FIXED) {
    const row = document.createElement("div");
    row.className = "key-row fixed";
    const text = document.createElement("div");
    text.className = "key-text";
    const name = document.createElement("b");
    name.textContent = item.label;
    const hint = document.createElement("small");
    hint.textContent = item.hint;
    text.append(name, hint);
    const combo = document.createElement("span");
    combo.className = "key-combo";
    for (const token of item.keys) {
      const kbd = document.createElement("kbd");
      kbd.textContent = token;
      combo.append(kbd);
    }
    row.append(text, combo);
    list.append(row);
  }
  keysPaintHelp(map);
}

function keysSay(text) {
  const note = document.getElementById("keys-note");
  if (note) note.textContent = text || "";
}

// The help overlay opened with ? shows the current keys, not the defaults.
function keysPaintHelp(map) {
  const current = map || keysMap();
  for (const def of keysDefs()) {
    const row = document.querySelector('#shortcuts .shortcut-list [data-key-id="' + def.id + '"] dt');
    if (!row) continue;
    row.replaceChildren();
    for (const token of keysTokens(current[def.id])) {
      const kbd = document.createElement("kbd");
      kbd.textContent = token;
      row.append(kbd);
    }
    if (!keysTokens(current[def.id]).length) {
      const off = document.createElement("span");
      off.className = "key-off";
      off.textContent = "Off";
      row.append(off);
    }
  }
}

function keysOnCapture(event) {
  if (!keysCapture) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    keysCapture = null;
    keysSay("Cancelled.");
    keysPaint();
    return;
  }
  if (event.key === "Backspace" || event.key === "Delete") {
    event.preventDefault();
    event.stopImmediatePropagation();
    const map = keysMap();
    map[keysCapture] = "";
    keysSave(map);
    keysSay("Shortcut turned off.");
    keysCapture = null;
    keysPaint();
    return;
  }
  if (event.key === "Tab") return;
  const combo = keysCombo(event);
  if (!combo) {
    // Modifier on its own: let the browser keep waiting for the main key.
    if (event.key && event.key.length > 1 && /^(Shift|Control|Alt|Meta)/.test(event.key)) event.preventDefault();
    return;
  }
  event.preventDefault();
  event.stopImmediatePropagation();
  const id = keysCapture;
  const map = keysMap();
  const clash = keysDefs().find((def) => def.id !== id && map[def.id] && keysSameBinding(map[def.id], combo));
  if (clash) {
    keysCapture = null;
    keysSay("Already used by " + clash.label + ". Pick another key, or change that one first.");
    keysPaint();
    return;
  }
  map[id] = combo;
  keysSave(map);
  const def = keysDefs().find((d) => d.id === id);
  keysSay((def ? def.label : "Shortcut") + " is now " + keysPrint(combo) + ".");
  keysCapture = null;
  keysPaint();
}

function keysSameBinding(a, b) {
  const pa = keysParse(a), pb = keysParse(b);
  return pa.key.toUpperCase() === pb.key.toUpperCase() && pa.mods.ctrl === pb.mods.ctrl && pa.mods.shift === pb.mods.shift && pa.mods.alt === pb.mods.alt;
}

function keysInit() {
  keysPaint();
  // Capture listener runs before the normal shortcut handlers so a key that
  // is being recorded never also fires its old action.
  document.addEventListener("keydown", keysOnCapture, true);
  const reset = document.getElementById("keys-reset");
  if (reset) reset.onclick = () => {
    try { localStorage.removeItem("valvet-keys"); } catch (error) {}
    keysCapture = null;
    keysSay("Shortcuts are back to their defaults.");
    keysPaint();
  };
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", keysInit);
  else keysInit();
}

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
