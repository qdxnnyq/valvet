#!/usr/bin/env node
// Runs every Playwright UI regression probe in this directory, one child
// process at a time, and prints each probe's name with the last line it wrote.
//
//   node js/ui/run-all.cjs                 # everything
//   node js/ui/run-all.cjs ideas v267      # subset, matched by name prefix
//
// Exits non-zero when any probe fails (non-zero exit, crash or timeout).
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const SUFFIX = '.probe.cjs';
const TIMEOUT_MS = 240000;
const args = process.argv.slice(2);

const all = fs.readdirSync(__dirname)
  .filter((f) => f.endsWith(SUFFIX))
  .map((f) => f.slice(0, -SUFFIX.length))
  .sort();

let names = all;
let unknown = [];
if (args.length) {
  names = all.filter((n) => args.some((a) => n.startsWith(a)));
  unknown = args.filter((a) => !all.some((n) => n.startsWith(a)));
}

if (unknown.length) {
  console.error('unknown probe(s): ' + unknown.join(', '));
  console.error('available: ' + all.join(', '));
  process.exit(2);
}
if (!names.length) {
  console.error('no probes to run');
  process.exit(2);
}

const width = Math.max(...names.map((n) => n.length));
let failed = 0;

for (const name of names) {
  const file = path.join(__dirname, name + SUFFIX);
  const started = Date.now();
  const res = spawnSync(process.execPath, [file], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    timeout: TIMEOUT_MS,
    maxBuffer: 32 * 1024 * 1024,
    env: process.env,
  });
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  const out = (res.stdout || '').trim();
  const err = (res.stderr || '').trim();
  const timedOut = res.error && res.error.code === 'ETIMEDOUT';
  const ok = !timedOut && !res.error && res.status === 0;
  const outLines = out ? out.split(/\r?\n/) : [];
  const errLines = err ? err.split(/\r?\n/) : [];
  const last = outLines.length ? outLines[outLines.length - 1].trim()
    : errLines.length ? errLines[errLines.length - 1].trim()
      : (timedOut ? `TIMEOUT after ${TIMEOUT_MS / 1000}s` : `exited with ${res.status === null ? res.signal : res.status}`);

  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(width)}  ${last}  (${secs}s)`);
  if (!ok) {
    failed += 1;
    if (out) console.log(out.split(/\r?\n/).map((l) => '    | ' + l).join('\n'));
    if (err) console.log(err.split(/\r?\n/).map((l) => '    ! ' + l).join('\n'));
  }
}

console.log('');
console.log(`${names.length - failed}/${names.length} probes passed`);
process.exit(failed ? 1 : 0);
