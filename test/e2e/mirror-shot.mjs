// Lift mirror picture (Phase K): stand in the car on the 1st floor facing the mirror.
// Usage: node test/e2e/mirror-shot.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';
const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/phaseJKL'));
fs.mkdirSync(out, { recursive: true });
const { page, close } = await openApp({ width: 1280, height: 720 });
await page.evaluate(() => { const k = window.__kukade; k.elevator.park(1); Object.assign(k.player, { x: 10.25, z: 7.9, feet: 4.05, targetFeet: 4.05, yaw: Math.PI, pitch: 0, vx: 0, vz: 0 }); k.updateWalk(1 / 60); });
await page.waitForTimeout(4000);
const url = await page.evaluate(() => window.__kukade.snap());
fs.writeFileSync(path.join(out, 'k_lift_mirror.jpg'), Buffer.from(url.split(',')[1], 'base64'));
console.log('mirror visible', await page.evaluate(() => window.__kukade.liftMirror.visible));
await close();
