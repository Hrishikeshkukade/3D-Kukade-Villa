#!/usr/bin/env node
// Export the live Kukade Residency scene to a GLB for Blender.
//
//   npm install            (once: three, playwright)
//   node pipeline/export-glb.mjs [--theme minimal|scandi|luxury|japandi] [--time 10] [--out export/kukade.glb]
//
// Serves the repo on a local port, answers the CDN import map from node_modules (so it works
// offline), loads the app in headless Chromium, waits for furniture + extras, then runs
// export-model.js in the page. Also writes <out>.manifest.json (mesh / material / triangle counts)
// that blender/01_import_scene.py checks against.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const out = path.resolve(arg('out', path.join(root, 'export/kukade.glb')));
const theme = arg('theme', 'minimal');
const time = parseFloat(arg('time', '10'));
const NM = path.join(root, 'node_modules');
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };

const srv = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const port = srv.address().port;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.error('[page error]', e.message));
await page.route('https://cdn.jsdelivr.net/**', (route) => {
  const u = new URL(route.request().url()).pathname.replace(/^\/npm\//, '');
  const m = u.match(/^(@?[^@/]+(?:\/[^@/]+)?)@[^/]+\/(.*)$/);
  const f = m && path.join(NM, m[1], m[2]);
  if (!f || !fs.existsSync(f)) return route.fulfill({ status: 404 });
  route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) });
});
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
await page.goto(`http://localhost:${port}/index.html`);
await page.waitForFunction(() => window.__kukade && !document.getElementById('btnStart').disabled, null, { timeout: 1800000, polling: 5000 });
if (theme !== 'minimal') {
  await page.evaluate((t) => document.querySelector(`#themeSeg button[data-theme="${t}"]`).click(), theme);
  await page.waitForTimeout(8000);
}
await page.evaluate((t) => window.__kukade.setTime(t), time);

console.log('exporting…');
const b64 = await page.evaluate(async () => {
  const { exportHouseGLTF } = await import('./export-model.js');
  const k = window.__kukade;
  const blob = await exportHouseGLTF(k.scene);
  let tris = 0, meshes = 0; const mats = new Set();
  k.scene.traverse((o) => { if (o.isMesh) { meshes++; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m.name)); const g = o.geometry; tris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.count || 1); } });
  window.__manifest = { meshes, materials: mats.size, triangles: Math.round(tris) };
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = ''; const CH = 0x8000;
  for (let i = 0; i < buf.length; i += CH) s += String.fromCharCode.apply(null, buf.subarray(i, i + CH));
  return btoa(s);
});
const manifest = await page.evaluate(() => window.__manifest);
// Light fixtures (three.js frame, metres). The GLB carries geometry only; Blender builds real lights from these.
const lamps = await page.evaluate(() => {
  const k = window.__kukade;
  return [...k.house.lamps, ...k.FURN().lamps].map((l) => ({ x: +l.x.toFixed(3), y: +l.y.toFixed(3), z: +l.z.toFixed(3), type: l.type || 'ceiling', level: l.level ?? 0, color: l.color || '#ffd9a8' }));
});
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out.replace(/\.glb$/, '.lamps.json'), JSON.stringify(lamps));
// Collision-checked walking routes through flat 1, reused as the interior camera paths in Blender.
// buildPath() is the same router the in-app guided tour uses (doorways, no wall crossings).
const paths = await page.evaluate(() => {
  const k = window.__kukade;
  const stops = k.STOPS.map((s, i) => ({ i, id: s.id || null, name: s.name || null, pos: s.pos || null, look: s.look || null }));
  const route = (a, b) => k.buildPath(a, b, 1).map((p) => [+p[0].toFixed(3), +p[1].toFixed(3)]);
  const legs = {};
  for (let i = 1; i < 16; i++) legs[`${i}-${i + 1}`] = route([k.STOPS[i].pos[0], k.STOPS[i].pos[2]], [k.STOPS[i + 1].pos[0], k.STOPS[i + 1].pos[2]]);
  legs['lobby-1'] = route([8.6, 7.3], [k.STOPS[1].pos[0], k.STOPS[1].pos[2]]);
  legs['lobby-14'] = route([8.6, 7.3], [k.STOPS[14].pos[0], k.STOPS[14].pos[2]]);
  legs['2-6'] = route([k.STOPS[2].pos[0], k.STOPS[2].pos[2]], [k.STOPS[6].pos[0], k.STOPS[6].pos[2]]);
  legs['4-6'] = route([k.STOPS[4].pos[0], k.STOPS[4].pos[2]], [k.STOPS[6].pos[0], k.STOPS[6].pos[2]]);
  legs['6-14'] = route([k.STOPS[6].pos[0], k.STOPS[6].pos[2]], [k.STOPS[14].pos[0], k.STOPS[14].pos[2]]);
  return { floorY: k.levelY(1), eye: 1.6, stops, legs };
});
fs.writeFileSync(out.replace(/\.glb$/, '.paths.json'), JSON.stringify(paths, null, 1));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.from(b64, 'base64'));
fs.writeFileSync(out + '.manifest.json', JSON.stringify({ theme, time, ...manifest, bytes: fs.statSync(out).size }, null, 2));
console.log('lamps:', lamps.length); console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB', JSON.stringify(manifest));
await browser.close(); srv.close();
