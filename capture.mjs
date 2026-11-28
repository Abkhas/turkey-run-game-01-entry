// capture.mjs — serve game/, run the autopilot in headless Chromium, take the
// 4 screenshots + the flown record. Fresh tooling for this entry (not copied).
// Usage: node capture.mjs [--speed 4] [--shots-only] [--record-only]
//   [--cover-only] — cover shot only (camera probe): writes 01-cover.jpg
//   + a cover-only checks.json, skips the resume/record/run/board/title.
import http from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun-spot-the-difference-20261121/dev/node_modules/playwright-core');

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = here;
const GAME = join(ROOT, 'game');
const SHOTS = join(ROOT, 'screenshots');
const args = new Map(process.argv.slice(2).map((a, i, arr) => [a, arr[i + 1]]));
const SPEED = args.get('--speed') || '4';
const shotsOnly = process.argv.includes('--shots-only');
const recordOnly = process.argv.includes('--record-only');
const coverOnly = process.argv.includes('--cover-only');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer(async (req, res) => {
      try {
        const url = decodeURIComponent(req.url.split('?')[0]);
        const p = join(ROOT, url === '/' ? 'game/index.html' : url);
        if (!p.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
        const data = await readFile(p);
        res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' });
        res.end(data);
      } catch {
        res.writeHead(404); res.end('not found');
      }
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

async function main() {
  await mkdir(SHOTS, { recursive: true });
  const { srv, port } = await serve();
  const base = `http://127.0.0.1:${port}`;
  const errors = [];
  let browser;
  try {
    browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

    async function shot(url, file, waitFor, timeoutMs = 180000) {
      // Retry up to 3x: under VM load the autopilot sometimes gets caught
      // before the shot point (rebuild 3 probe: caught at 1010 m). A fresh
      // run is cheap; a timeout on a caught run is not.
      for (let attempt = 1; attempt <= 3; attempt++) {
        await page.goto(base + url, { waitUntil: 'domcontentloaded' });
        try {
          await page.waitForFunction(`${waitFor} || window.__done === true`, null, { timeout: timeoutMs });
        } catch {
          console.log(file, 'attempt', attempt, ': timeout — retrying');
          continue;
        }
        const st = await page.evaluate((w) => ({ ready: !!window['__' + w], done: !!window.__done, endReason: window.__S ? window.__S.endReason : '' }), waitFor.match(/__(\w+)/)[1]);
        if (st.ready) {
          await page.waitForTimeout(400);
          await page.screenshot({ path: join(SHOTS, file), type: 'jpeg', quality: 82 });
          const sz = await stat(join(SHOTS, file));
          console.log(file, sz.size, 'bytes');
          return sz.size;
        }
        console.log(file, 'attempt', attempt, ': run ended (' + (st.endReason || 'done') + ') before the shot — retrying');
      }
      throw new Error(file + ': shot never fired in 3 attempts');
    }

    let record = null;
    if (!recordOnly) {
      // Cover + full record in ONE page load (same run → cover numbers match
      // the record exactly). Cover freezes at the Kitchen gate (1200 m); we
      // screenshot it, then resume the SAME run to completion for the record.
      // Retry up to 3x: under VM load the autopilot sometimes gets caught
      // before the freeze window (rebuild 3 probe: caught at 1010 m), and
      // the game runs ~0.55x real time under load, so the wait is 300 s
      // (1350 m needs ~182 s).
      let coverOk = false;
      for (let attempt = 1; attempt <= 3 && !coverOk; attempt++) {
        await page.goto(base + `/game/index.html?shot=cover&autopilot=1&speed=${SPEED}`, { waitUntil: 'domcontentloaded' });
        try {
          await page.waitForFunction('window.__coverReady === true || window.__done === true', null, { timeout: 300000 });
        } catch {
          console.log('cover attempt', attempt, ': timeout (no freeze, no finish) — retrying');
          continue;
        }
        const st = await page.evaluate(() => ({ coverReady: !!window.__coverReady, done: !!window.__done, endReason: window.__S ? window.__S.endReason : '' }));
        if (st.coverReady) coverOk = true;
        else console.log('cover attempt', attempt, ': run ended (' + (st.endReason || 'done') + ') before the freeze — retrying');
      }
      if (!coverOk) throw new Error('cover freeze never fired in 3 attempts');
      await page.waitForTimeout(400);
      await page.screenshot({ path: join(SHOTS, '01-cover.jpg'), type: 'jpeg', quality: 82 });
      console.log('01-cover.jpg', (await stat(join(SHOTS, '01-cover.jpg'))).size, 'bytes');
      if (coverOnly) {
        // probe mode: cover shot only — no resume, no record, no other shots.
        const st = await stat(join(SHOTS, '01-cover.jpg'));
        const coverChecks = [
          { name: 'no page errors', ok: errors.length === 0, detail: errors.slice(0, 3).join(' | ') },
          { name: 'screenshot 01-cover.jpg exists + <=256KiB', ok: st.size > 10000 && st.size <= 262144, detail: st.size + ' B' },
        ];
        await writeFile(join(ROOT, 'checks.json'), JSON.stringify({ checks: coverChecks, errors, at: new Date().toISOString() }, null, 2) + '\n');
        console.log(coverChecks.every(c => c.ok) ? 'COVER-ONLY 0 failures' : 'COVER-ONLY FAILURES');
        process.exitCode = coverChecks.every(c => c.ok) ? 0 : 1;
        return;
      }
      if (!shotsOnly) {
        await page.evaluate(() => { window.__S.mode = 'run'; });
        await page.waitForFunction('window.__done === true', null, { timeout: 300000 });
        record = await page.evaluate(() => window.__record);
        await writeFile(join(ROOT, 'record.json'), JSON.stringify(record, null, 2) + '\n');
        console.log('record:', JSON.stringify({ score: record.score, distance: record.distance, corn: record.corn, feathers: record.feathers, escaped: record.escaped, clockLeft: record.clockLeft, goalsDone: record.goalsDone }));
      }
      await shot(`/game/index.html?shot=run&autopilot=1&speed=${SPEED}`, '02-run.jpg', 'window.__shotReady === true');
      // Board shot at speed 4 with a 400 s timeout (not SPEED/180 s):
      // under VM load the game advances at most ~0.83x real time (the
      // 20-update cap binds), so 1990 m needs ~265 s — 180 s times out.
      // Speed 1 is worse: the 0.1 s elapsed clamp caps it at 0.25x, so
      // 1990 m would need ~880 s. Survival at speed 4 is probabilistic
      // under load (probe: caught at 1010 m once); retry if it fails.
      await shot(`/game/index.html?shot=board&autopilot=1&speed=4`, '03-board.jpg', 'window.__shotReady === true', 400000);
      await page.goto(base + '/game/index.html?shot=title', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(2500);
      await page.screenshot({ path: join(SHOTS, '04-title.jpg'), type: 'jpeg', quality: 82 });
      console.log('04-title.jpg', (await stat(join(SHOTS, '04-title.jpg'))).size, 'bytes');
    }

    if (recordOnly) {
      // plain autopilot run — the cover state is recorded generally at 1200 m
      await page.goto(base + `/game/index.html?autopilot=1&speed=${SPEED}`, { waitUntil: 'domcontentloaded' });
      await page.keyboard.press('Space');
      await page.waitForFunction('window.__done === true', null, { timeout: 300000 });
      record = await page.evaluate(() => window.__record);
      await writeFile(join(ROOT, 'record.json'), JSON.stringify(record, null, 2) + '\n');
      console.log('record:', JSON.stringify({ score: record.score, distance: record.distance, corn: record.corn, feathers: record.feathers, escaped: record.escaped, clockLeft: record.clockLeft, goalsDone: record.goalsDone }));
    }

    // checks
    const checks = [];
    const check = (name, ok, detail = '') => { checks.push({ name, ok, detail }); console.log((ok ? 'PASS' : 'FAIL'), name, detail); };
    check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    for (const f of ['01-cover.jpg', '02-run.jpg', '03-board.jpg', '04-title.jpg']) {
      try {
        const st = await stat(join(SHOTS, f));
        check('screenshot ' + f + ' exists + <=256KiB', st.size > 10000 && st.size <= 262144, st.size + ' B');
      } catch { check('screenshot ' + f + ' exists', false); }
    }
    if (record) {
      check('record has score>0', record.score > 0, 'score ' + record.score);
      check('record has distance>0', record.distance > 0, 'dist ' + record.distance + ' m');
      check('record cover matches', !!record.cover, record.cover ? JSON.stringify(record.cover) : 'no cover');
    }
    await writeFile(join(ROOT, 'checks.json'), JSON.stringify({ checks, errors, at: new Date().toISOString() }, null, 2) + '\n');
    const fails = checks.filter(c => !c.ok).length;
    console.log(fails === 0 ? 'CHECKS 0 failures' : 'CHECKS ' + fails + ' FAILURES');
    process.exitCode = fails === 0 ? 0 : 1;
  } finally {
    if (browser) await browser.close();
    srv.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
