// Tiny frontend build: joins the source modules listed in manifest.json into
// one script, js/app.js, which Go embeds and serves at /app.js. All modules
// share one scope so the existing globals keep working.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export function bundle() {
  const manifest = JSON.parse(fs.readFileSync(path.join(here, "manifest.json"), "utf8"));
  const parts = manifest.map((name) => fs.readFileSync(path.join(here, name), "utf8").replace(/\s+$/, "") + "\n");
  return parts.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.join(here, "app.js");
  const code = bundle();
  fs.writeFileSync(out, code);
  console.log(`built js/app.js (${code.length} bytes)`);
}
