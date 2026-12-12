// Headless browser harness for end-to-end checks (not part of `npm test`).
// Serves the repo, answers the jsDelivr import map from node_modules, and opens the app.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NM = path.join(root, 'node_modules');
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };

// familyLife: let family members walk up to you on their own (Phase J). Off by default so older
// checks are not interrupted by someone starting a conversation.
export async function openApp({ width = 1280, height = 720, startWalk = true, mobile = false, scale = 1, familyLife = false, query = '', beforeGoto = null, noWait = false } = {}) {
  const srv = http.createServer((req, res) => {
    const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!p.startsWith(root)) { res.writeHead(403); return res.end(); }
    fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d); });
  }).listen(0);
  const port = srv.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // mobile: a phone (touch screen, coarse pointer, mobile viewport) instead of a desktop browser.
  const page = await browser.newPage(mobile ? { viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: scale } : { viewport: { width, height } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource: net::ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text()); });
  // A failed request is an error unless it is a web font (blocked on purpose below) or a downloaded blob.
  page.on('requestfailed', (r) => { if (!/fonts\.(googleapis|gstatic)\.com|^blob:/.test(r.url())) errors.push('request failed: ' + r.url()); });
  await page.route('https://cdn.jsdelivr.net/**', (route) => {
    const u = new URL(route.request().url()).pathname.replace(/^\/npm\//, '');
    const m = u.match(/^(@?[^@/]+(?:\/[^@/]+)?)@[^/]+\/(.*)$/);
    const f = m && path.join(NM, m[1], m[2]);
    if (!f || !fs.existsSync(f)) return route.fulfill({ status: 404 });
    route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) });
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  if (beforeGoto) await beforeGoto(page);
  await page.goto(`http://localhost:${port}/index.html${query}`);
  if (noWait) return { page, errors, close: async () => { await browser.close(); srv.close(); }, port };
  await page.waitForFunction(() => window.__kukade && !document.getElementById('btnStart').disabled, null, { timeout: 600000, polling: 1000 });
  await page.evaluate(() => window.__kukade.extrasReady);
  if (!familyLife) await page.evaluate(() => window.__kukade.family.setApproach?.(false));
  if (startWalk) await (mobile ? page.tap('#btnStart', { timeout: 180000 }) : page.click('#btnStart', { timeout: 180000 }));
  await page.waitForTimeout(500);
  const close = async () => { await browser.close(); srv.close(); };
  return { page, errors, close, port };
}

// Place the walker at (x, z) on floor feet height and look along yaw/pitch, then render a still.
export async function shot(page, file, { x, z, feet, yaw, pitch = 0 }) {
  await page.evaluate(({ x, z, feet, yaw, pitch }) => {
    const k = window.__kukade; const p = k.player;
    Object.assign(p, { x, z, feet, targetFeet: feet, yaw, pitch, vx: 0, vz: 0 });
  }, { x, z, feet, yaw, pitch });
  await page.waitForTimeout(700);
  const url = await page.evaluate(() => window.__kukade.snap());
  fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
}
