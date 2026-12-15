// Tiny frontend build: joins the source modules listed in manifest.json into
// one script, js/app.js, which Go embeds and serves at /app.js. All modules
// share one scope so the existing globals keep working.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export function bundle() {
  const manifest = JSON.parse(fs.readFileSync(path.join(here, "manifest.json"), "utf8"));
  // Normalise CRLF so a Windows checkout produces the same bundle as CI's
  // committed js/app.js (otherwise the release checksum push sees a dirty tree).
  const read = (name) => fs.readFileSync(path.join(here, name), "utf8").replace(/\r\n?/g, "\n");
  const parts = manifest.map((name) => read(name).replace(/\s+$/, "") + "\n");
  return parts.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.join(here, "app.js");
  const code = bundle();
  if (process.argv.includes("--check")) {
    const current = fs.existsSync(out) ? fs.readFileSync(out, "utf8").replace(/\r\n?/g, "\n") : "";
    if (current !== code) {
      console.error("js/app.js is stale: run `node js/build.mjs` and commit the bundle.");
      process.exit(1);
    }
    console.log("js/app.js is up to date");
  } else {
    fs.writeFileSync(out, code);
    console.log(`built js/app.js (${code.length} bytes)`);
  }
}
