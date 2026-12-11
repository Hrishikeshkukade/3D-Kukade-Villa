// Quick look at the rain from the forecourt (Phase K). Usage: node test/e2e/rain-shot.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';
const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/phaseJKL'));
fs.mkdirSync(out, { recursive: true });
const { page, close } = await openApp({ width: 1280, height: 720 });
await page.evaluate(() => { const k = window.__kukade; k.setTimeOfDay(16); k.setWeather('rain'); Object.assign(k.player, { x: 3.0, z: -3.5, yaw: Math.PI * 0.85, pitch: 0.1, vx: 0, vz: 0 }); k.player.feet = k.player.targetFeet = k.groundHeight(3.0, -3.5, 0.5) ?? 0; k.updateWalk(1 / 60); });
await page.waitForTimeout(3000);
const url = await page.evaluate(() => window.__kukade.snap());
fs.writeFileSync(path.join(out, 'k_rain_outside.jpg'), Buffer.from(url.split(',')[1], 'base64'));
console.log('rain visible', await page.evaluate(() => window.__kukade.rain.visible));
await close();
