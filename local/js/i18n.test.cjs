const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function load() {
  const storage = new Map();
  const context = {
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
    navigator: { language: "en-US", languages: ["en-US"] },
    console,
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "i18n.js"), "utf8"), context);
  context.I18N = vm.runInContext("I18N", context);
  return context;
}

test("i18n formats dates and numbers per locale", () => {
  const ctx = load();
  const date = new Date("2026-03-04T15:30:00Z");
  ctx.I18N.setLocale("en-GB");
  assert.equal(ctx.I18N.locale(), "en-GB");
  assert.equal(ctx.fmtDate(date), "4 Mar 2026");
  assert.equal(ctx.fmtNumber(1234567.89, { maximumFractionDigits: 2 }), "1,234,567.89");
  assert.equal(ctx.tr("nav.patches"), "Patch notes");
  ctx.I18N.setLocale("en-US");
  assert.equal(ctx.fmtDate(date), "Mar 4, 2026");
  assert.equal(ctx.tr("nav.patches"), "Patches");
  assert.equal(ctx.tr("status.tab", { name: "Live" }), "Live tab");
  assert.match(ctx.fmtTime(date), /3:30|15:30/);
  assert.ok(ctx.fmtStamp(date).length > 0);
  assert.equal(ctx.fmtNumber("nope"), "");
});

test("i18n falls back to en-US for unknown locales", () => {
  const ctx = load();
  assert.equal(ctx.I18N.setLocale("fr-FR"), "en-US");
  assert.equal(ctx.tr("missing.key"), "missing.key");
});

test("built app.js bundles the manifest in order", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "manifest.json"), "utf8"));
  const app = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
  assert.equal(manifest[0], "i18n.js");
  assert.ok(app.indexOf("const I18N") < app.indexOf("function tr("));
  for (const name of manifest) {
    const first = fs.readFileSync(path.join(__dirname, name), "utf8").split("\n")[0].trim();
    if (first) assert.ok(app.includes(first), `app.js should include ${name}`);
  }
});
