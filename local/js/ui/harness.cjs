// Shared helpers for the Playwright UI regression probes.
// Everything is resolved relative to this file or from environment variables:
//   PLAYWRIGHT_PATH  path to a playwright package directory (optional)
//   CHROMIUM_PATH    path to a chromium executable (optional)
//   VALVET_BASE      app URL to probe (default http://127.0.0.1:47823/)
'use strict';

const path = require('path');
const fs = require('fs');

const BASE = process.env.VALVET_BASE || 'http://127.0.0.1:47823/';
const FALLBACK_PLAYWRIGHT = '/opt/freecode-tools/node_modules/playwright';
const FALLBACK_CHROMIUM = '/usr/lib/chromium/chromium-headless-shell';

function playwright() {
  const candidates = [];
  if (process.env.PLAYWRIGHT_PATH) candidates.push(path.resolve(process.env.PLAYWRIGHT_PATH));
  candidates.push('playwright');
  candidates.push(FALLBACK_PLAYWRIGHT);
  const errors = [];
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch (e) {
      errors.push(candidate + ': ' + e.message);
    }
  }
  throw new Error('cannot load playwright (set PLAYWRIGHT_PATH):\n  ' + errors.join('\n  '));
}

// The app's boot update check asks raw.githubusercontent.com and api.github.com.
// Probes must not depend on GitHub being reachable or unthrottled (a 403 from
// rate limiting shows up as a console error and fails the "no page errors" checks),
// so every context answers those two hosts with the current release.
const GITHUB_LATEST = JSON.stringify({ tag_name: 'v299', name: '1.10.75', assets: [] });
const GITHUB_VERSION = JSON.stringify({ version: 299, name: '1.10.75', label: '1.10.75', notes: '' });

async function mockGitHub(context) {
  const headers = { 'access-control-allow-origin': '*' };
  if (typeof context.route === 'function') {
    await context.route('https://api.github.com/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', headers, body: GITHUB_LATEST }));
    await context.route('https://raw.githubusercontent.com/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', headers, body: GITHUB_VERSION }));
  }
  return context;
}

async function launch() {
  const { chromium } = playwright();
  const exe = process.env.CHROMIUM_PATH;
  let browser;
  if (exe) browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
  else {
    try {
      browser = await chromium.launch();
    } catch (first) {
      if (!fs.existsSync(FALLBACK_CHROMIUM)) throw first;
      browser = await chromium.launch({ executablePath: FALLBACK_CHROMIUM, args: ['--no-sandbox'] });
    }
  }
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...args) => mockGitHub(await newContext(...args));
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (...args) => {
    const page = await newPage(...args);
    await mockGitHub(page.context());
    return page;
  };
  return browser;
}

const results = [];
function check(name, ok, extra) {
  results.push((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined && extra !== '' ? ' — ' + extra : ''));
  return !!ok;
}

function summary() {
  const failed = results.filter((r) => r.startsWith('FAIL'));
  for (const line of failed) console.log(line);
  console.log(failed.length ? `FAILED ${failed.length} (${results.length})` : `ALL PASS (${results.length})`);
  process.exit(failed.length ? 1 : 0);
}

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

module.exports = { playwright, launch, BASE, check, summary, clean };
