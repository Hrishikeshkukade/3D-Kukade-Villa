// Cache-busting for GitHub Pages (which lets browsers keep files for 10 minutes).
// Writes every page module into index.html's import map as "./x.js": "./x.js?v=<hash of x.js>",
// and stamps app.js and style.css the same way. A fresh index.html then always loads matching
// files, never a mix of old and new ones (that mix left the page stuck on "Loading…").
// Run after changing any .js or .css file:  npm run stamp   (npm test checks it was run).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const hash = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 10);
export const modules = () => fs.readdirSync(root).filter((f) => f.endsWith('.js')).sort();

const CDN = {
  three: 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
  'three/addons/': 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/',
  'three/examples/jsm/': 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/',
  'three-mesh-bvh': 'https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.7.8/build/index.module.js',
  'three-gpu-pathtracer': 'https://cdn.jsdelivr.net/npm/three-gpu-pathtracer@0.0.23/build/index.module.js',
};
export function stamped(html) {
  const entries = [...Object.entries(CDN), ...modules().map((f) => [`./${f}`, `./${f}?v=${hash(f)}`])];
  const map = `<script type="importmap">\n    { "imports": {\n${entries.map(([k, v]) => `      "${k}": "${v}"`).join(',\n')}\n    } }\n  </script>`;
  html = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, map);
  html = html.replace(/<script type="module" src="app\.js[^"]*"><\/script>/, `<script type="module" src="app.js?v=${hash('app.js')}"></script>`);
  html = html.replace(/<link rel="stylesheet" href="style\.css[^"]*" \/>/, `<link rel="stylesheet" href="style.css?v=${hash('style.css')}" />`);
  return html;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const p = path.join(root, 'index.html');
  const before = fs.readFileSync(p, 'utf8'), after = stamped(before);
  fs.writeFileSync(p, after);
  console.log(before === after ? 'index.html already up to date' : `index.html stamped (${modules().length} modules)`);
}
