// Screenshot driver: serves game/ and captures the four dossier poses
// with headless Chromium (puppeteer-core, Playwright Chromium binary).
//
//   NODE_PATH=$(npm root -g) node shots.mjs [port]
//   -> writes screenshots/1-cover.jpg, 2-blast.jpg, 3-wave.jpg, 4-gameover.jpg
//
// Each shot loads index.html?pose=<name>, waits a fixed settle time so
// the pose renders through the normal game loop, then screenshots the
// 1280x720 viewport as JPEG quality 88 (each must stay under 256 KiB).

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');

const here = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.argv[2] ?? 8123);
const shotsDir = join(here, 'screenshots');

const POSES = [
  { name: 'cover', file: '1-cover.jpg', settleMs: 900 },
  { name: 'blast', file: '2-blast.jpg', settleMs: 800 },
  { name: 'wave', file: '3-wave.jpg', settleMs: 900 },
  { name: 'gameover', file: '4-gameover.jpg', settleMs: 700 },
];

const CHROME = process.env.CHROME_PATH
  ?? join(process.env.HOME ?? '', '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');

async function waitForServer(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function main() {
  mkdirSync(shotsDir, { recursive: true });
  if (!existsSync(CHROME)) {
    console.error(`shots.mjs: Chromium not found at ${CHROME} (set CHROME_PATH)`);
    process.exit(1);
  }
  const server = spawn(process.execPath, ['serve.ts'], {
    cwd: here,
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
  });
  const base = `http://localhost:${port}/`;
  try {
    if (!(await waitForServer(base))) {
      console.error('shots.mjs: serve.ts did not come up');
      process.exit(1);
    }
    const browser = await puppeteer.launch({
      executablePath: CHROME,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu', '--window-size=1280,720'],
    });
    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 720 });
      const errors = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`console: ${m.text()}`);
      });
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      for (const pose of POSES) {
        await page.goto(`${base}index.html?pose=${pose.name}`, { waitUntil: 'load' });
        await new Promise((r) => setTimeout(r, pose.settleMs));
        const out = join(shotsDir, pose.file);
        await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
        const bytes = statSync(out).size;
        console.log(`shots.mjs: ${pose.file} (${bytes} bytes)${bytes > 262144 ? ' OVER 256 KiB!' : ''}`);
      }
      if (errors.length > 0) {
        console.error('shots.mjs: page errors during capture:');
        for (const e of errors) console.error(`  ${e}`);
        process.exitCode = 1;
      } else {
        console.log('shots.mjs: no console/page errors during capture');
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
}

main().catch((err) => {
  console.error(`shots.mjs: ${err.message}`);
  process.exit(1);
});
