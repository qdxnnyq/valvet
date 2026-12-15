// Load-order smoke test: concatenates the app scripts the same way html.go
// does and evaluates them in a minimal fake DOM to catch top-level
// ReferenceErrors and TypeErrors. It does not try to exercise every widget.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const files = [
  "00-core.js", "01-live.js", "02-history.js", "03-mid.js", "session-logic.js",
  "04-maps.js", "05-rest.js", "06-rest.js", "07-extra.js", "08-review.js",
];

function fakeElement() {
  const store = {};
  const style = new Proxy(store, {
    get: (target, prop) => (prop in target ? target[prop] : ""),
    set: (target, prop, value) => { target[prop] = value; return true; },
  });
  const el = {
    style, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    children: [], childNodes: [], attributes: {},
    options: [], selectedOptions: [], files: [], multiple: false, selectedIndex: 0,
    firstChild: null, lastChild: null, nextSibling: null, previousSibling: null, firstElementChild: null,
    scrollWidth: 100, clientWidth: 100, clientHeight: 20, naturalWidth: 64, naturalHeight: 64, complete: true,
    contentEditable: "false", tabIndex: 0, src: "", href: "", id: "", title: "", type: "", name: "",
    play() { return Promise.resolve(); }, pause() {}, load() {}, setSelectionRange() {}, select() {},
    scrollTo() {}, insertAdjacentHTML() {}, replaceWith() {}, after() {}, before() {}, cloneNode() { return fakeElement(); },
    getElementsByTagName() { return []; }, getElementsByClassName() { return []; },
    setPointerCapture() {}, releasePointerCapture() {}, showModal() {}, close() {},
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    append() {}, appendChild() {}, prepend() {}, remove() {}, replaceChildren() {},
    insertBefore() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    getBoundingClientRect() { return { top: 0, left: 0, width: 100, height: 20 }; },
    getContext() { return { clearRect() {}, fillRect() {}, beginPath() {}, arc() {}, fill() {}, drawImage() {}, fillText() {}, measureText() { return { width: 10 }; }, createRadialGradient() { return { addColorStop() {} }; }, createLinearGradient() { return { addColorStop() {} }; }, save() {}, restore() {}, translate() {}, scale() {}, setTransform() {}, closePath() {}, moveTo() {}, lineTo() {}, stroke() {}, putImageData() {} }; },
    toBlob(cb) { cb && cb(null); }, toDataURL() { return "data:image/png;base64,"; },
    scrollIntoView() {}, focus() {}, blur() {}, click() {}, closest() { return null; },
    matches() { return false; }, contains() { return false; }, animate() { return { cancel() {} }; },
    hidden: false, value: "", textContent: "", innerHTML: "", innerText: "", checked: false, disabled: false,
    offsetWidth: 100, offsetHeight: 20, scrollHeight: 20, scrollTop: 0, childElementCount: 0, parentNode: null, parentElement: null,
  };
  return el;
}

test("concatenated app scripts evaluate without top-level errors", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const ids = [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  const elements = new Map();
  for (const id of new Set(ids)) elements.set(id, Object.assign(fakeElement(), { id }));
  const storage = new Map();
  const localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
    clear: () => storage.clear(),
    key: (i) => [...storage.keys()][i] ?? null,
    get length() { return storage.size; },
  };
  class Storage {}
  Storage.prototype.getItem = function (k) { return localStorage.getItem(k); };
  Storage.prototype.setItem = function (k, v) { return localStorage.setItem(k, v); };
  Storage.prototype.removeItem = function (k) { return localStorage.removeItem(k); };
  Storage.prototype.clear = function () { return localStorage.clear(); };
  Storage.prototype.key = function (i) { return localStorage.key(i); };
  Object.defineProperty(Storage.prototype, "length", { get() { return localStorage.length; } });
  const document = {
    readyState: "complete", hidden: false, visibilityState: "visible", title: "",
    body: fakeElement(), head: fakeElement(), documentElement: Object.assign(fakeElement(), { scrollTop: 0 }),
    getElementById: (id) => elements.get(id) || null,
    querySelector: (sel) => {
      const m = /#([\w-]+)/.exec(sel || "");
      return (m && elements.get(m[1])) || null;
    },
    querySelectorAll: () => [],
    createElement: (tag) => Object.assign(fakeElement(), { tagName: String(tag).toUpperCase() }),
    createElementNS: (ns, tag) => Object.assign(fakeElement(), { tagName: String(tag).toUpperCase() }),
    createTextNode: (t) => ({ textContent: String(t) }),
    createDocumentFragment: () => fakeElement(),
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    execCommand() { return true; },
  };
  const win = {
    document, Storage, localStorage, sessionStorage: localStorage,
    location: { href: "http://127.0.0.1:47823/", origin: "http://127.0.0.1:47823", pathname: "/", hash: "", search: "", host: "127.0.0.1:47823" },
    navigator: { userAgent: "node", language: "en-US", languages: ["en-US"], platform: "Win32", clipboard: { writeText: async () => {} } },
    history: { replaceState() {}, pushState() {} },
    fetch: () => new Promise(() => {}),
    Headers: class { constructor() { this.map = new Map(); } set(k, v) { this.map.set(k, v); } get(k) { return this.map.get(k); } },
    AbortController, AbortSignal, Blob, URL: Object.assign(URL, { createObjectURL: () => "blob:fake", revokeObjectURL() {} }),
    URLSearchParams, TextEncoder, TextDecoder, structuredClone, queueMicrotask, crypto: globalThis.crypto,
    atob: (s) => Buffer.from(String(s), "base64").toString("latin1"), btoa: (s) => Buffer.from(String(s), "latin1").toString("base64"),
    FileReader: class { readAsDataURL() {} },
    Image: class { constructor() { this.style = {}; } decode() { return Promise.resolve(); } },
    Audio: class { play() { return Promise.resolve(); } pause() {} remove() {} },
    AudioContext: undefined, webkitAudioContext: undefined, ResizeObserver: class { observe() {} disconnect() {} },
    IntersectionObserver: class { observe() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {} }),
    requestAnimationFrame: () => 0, cancelAnimationFrame() {}, requestIdleCallback: (cb) => { return 0; },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    open() { return null; }, confirm: () => false, alert() {}, prompt: () => null,
    innerWidth: 1280, innerHeight: 780, devicePixelRatio: 1, scrollTo() {}, scrollX: 0, scrollY: 0,
    performance: { now: () => 0 }, console,
    DOMParser: class { parseFromString() { return document; } },
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
    CustomEvent: class { constructor(type, opts) { this.type = type; this.detail = opts && opts.detail; } },
    Event: class { constructor(type) { this.type = type; } },
    HTMLCanvasElement: class {},
    caches: undefined,
  };
  win.window = win;
  win.self = win;
  win.globalThis = win;
  win.top = win;
  win.parent = win;

  const context = vm.createContext(win);
  for (const file of files) {
    let code = fs.readFileSync(path.join(__dirname, file), "utf8");
    code = code.replaceAll("__VALVET__", "1.10.8").replaceAll("__MAPS__", "{}").replaceAll("__VALVET_TOKEN__", "0".repeat(64));
    try {
      vm.runInContext(code, context, { filename: file });
    } catch (error) {
      assert.fail(`${file}: ${error && error.stack ? error.stack.split("\n").slice(0, 3).join(" | ") : error}`);
    }
  }
});
