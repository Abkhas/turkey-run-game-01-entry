// title-shot.mjs — re-capture ONLY 04-title.jpg + regenerate checks.json
// (the full capture.mjs timed out at 420 s after 03-board; the title shot
// and the checks block never ran). Reuses capture.mjs's serve + check logic.
import http from 'node:http';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun-spot-the-difference-20261121/dev/node_modules/playwright-core');

const ROOT = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(ROOT, 'screenshots');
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
      } catch { res.writeHead(404); res.end('not found'); }
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

async function main() {
  const { srv, port } = await serve();
  const errors = [];
  let browser;
  try {
    browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.goto(`http://127.0.0.1:${port}/game/index.html?shot=title`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: join(SHOTS, '04-title.jpg'), type: 'jpeg', quality: 82 });
    console.log('04-title.jpg', (await stat(join(SHOTS, '04-title.jpg'))).size, 'bytes');

    // checks (same logic as capture.mjs)
    const record = JSON.parse(await readFile(join(ROOT, 'record.json'), 'utf8'));
    const checks = [];
    const check = (name, ok, detail = '') => { checks.push({ name, ok, detail }); console.log((ok ? 'PASS' : 'FAIL'), name, detail); };
    check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    for (const f of ['01-cover.jpg', '02-run.jpg', '03-board.jpg', '04-title.jpg']) {
      try {
        const st = await stat(join(SHOTS, f));
        check('screenshot ' + f + ' exists + <=256KiB', st.size > 10000 && st.size <= 262144, st.size + ' B');
      } catch { check('screenshot ' + f + ' exists', false); }
    }
    check('record has score>0', record.score > 0, 'score ' + record.score);
    check('record has distance>0', record.distance > 0, 'dist ' + record.distance + ' m');
    check('record cover matches', !!record.cover, record.cover ? JSON.stringify(record.cover) : 'no cover');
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
