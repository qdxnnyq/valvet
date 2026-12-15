// Tiny i18n stub. Strings and formatters live in one shared scope so the
// concatenated bundle can call tr()/fmtDate()/fmtNumber() from any file.
// Only en-GB and en-US exist for now; add a locale by extending STRINGS.
const I18N = (() => {
  const SUPPORTED = ["en-GB", "en-US"];
  const DEFAULT_LOCALE = "en-US";
  const NAV = {
    "en-US": {
      "nav.live": "Live", "nav.friends": "Friends", "nav.history": "History", "nav.session": "Session",
      "nav.seen": "Seen", "nav.store": "Store", "nav.bundle": "Bundle", "nav.esports": "Esports",
      "nav.loadout": "Collection", "nav.agents": "Agents", "nav.profile": "Profile", "nav.pass": "Pass",
      "nav.records": "Records", "nav.maps": "Maps", "nav.deaths": "Spots", "nav.clutches": "Clutches",
      "nav.queues": "Queues", "nav.team": "Premier", "nav.news": "News", "nav.patches": "Patches",
      "nav.alerts": "Watch", "nav.crosshairs": "Crosshairs", "nav.game": "Game", "nav.settings": "Settings",
      "group.play": "Play", "group.locker": "Locker", "group.book": "Book", "group.more": "More",
    },
    "en-GB": {
      "nav.live": "Live", "nav.friends": "Friends", "nav.history": "History", "nav.session": "Session",
      "nav.seen": "Seen", "nav.store": "Store", "nav.bundle": "Bundle", "nav.esports": "Esports",
      "nav.loadout": "Collection", "nav.agents": "Agents", "nav.profile": "Profile", "nav.pass": "Pass",
      "nav.records": "Records", "nav.maps": "Maps", "nav.deaths": "Spots", "nav.clutches": "Clutches",
      "nav.queues": "Queues", "nav.team": "Premier", "nav.news": "News", "nav.patches": "Patch notes",
      "nav.alerts": "Watch", "nav.crosshairs": "Crosshairs", "nav.game": "Game", "nav.settings": "Settings",
      "group.play": "Play", "group.locker": "Locker", "group.book": "Book", "group.more": "More",
    },
  };
  const STRINGS = {
    "en-US": Object.assign({}, NAV["en-US"], {
      "status.tab": "{name} tab", "status.update": "Update {version} is available",
    }),
    "en-GB": Object.assign({}, NAV["en-GB"], {
      "status.tab": "{name} tab", "status.update": "Update {version} is available",
    }),
  };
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
      if (normalize(lang) === "en-GB") return "en-GB";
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

  function apply(root) {
    const scope = root || (typeof document !== "undefined" ? document : null);
    if (!scope || !scope.querySelectorAll) return;
    for (const node of scope.querySelectorAll("[data-i18n]")) {
      const key = node.getAttribute("data-i18n");
      if (key) node.textContent = t(key);
    }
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

  return { t, apply, setLocale, locale: () => state.locale, fmtDate, fmtTime, fmtDateTime, fmtStamp, fmtNumber, fmtPercent, supported: SUPPORTED.slice() };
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
