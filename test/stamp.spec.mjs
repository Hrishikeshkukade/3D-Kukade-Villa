import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { root, stamped, modules } from '../tools/stamp.mjs';

test('index.html carries the current version of every module (run "npm run stamp")', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.equal(html, stamped(html), 'index.html is out of date: run npm run stamp');
  for (const f of modules()) assert.ok(html.includes(`"./${f}": "./${f}?v=`), f);
  assert.match(html, /<script type="module" src="app\.js\?v=[0-9a-f]{10}"><\/script>/);
});
