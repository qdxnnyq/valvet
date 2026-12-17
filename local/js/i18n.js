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
