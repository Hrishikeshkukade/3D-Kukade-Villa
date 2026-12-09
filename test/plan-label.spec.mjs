import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ROOMS } from '../layout.js';

const cssPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'style.css');
const css = readFileSync(cssPath, 'utf8');

function declarations(selector) {
  const merged = {};
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = match[1].split(',').map((part) => part.trim());
    if (!selectors.includes(selector)) continue;
    for (const part of match[2].split(';').map((item) => item.trim()).filter(Boolean)) {
      const colon = part.indexOf(':');
      merged[part.slice(0, colon).trim()] = part.slice(colon + 1).trim();
    }
  }
  assert.ok(Object.keys(merged).length > 0, `style.css should declare ${selector}`);
  return merged;
}

test('plan label CSS shows the full room name and does not clip it', () => {
  const name = ROOMS.find((room) => room.name.startsWith('Attached Toilet'))?.name;
  assert.equal(name, 'Attached Toilet (Bedroom 2)');
  assert.ok(name.length > 'Attached Toilet (Bedro'.length);

  const label = declarations('.rlabel');
  assert.equal(label.width, 'max-content');
  assert.equal(label['max-width'], 'none');
  assert.equal(label.overflow, 'visible');
  assert.equal(label['white-space'], 'nowrap');
  assert.equal(label['text-overflow'], undefined);

  const overlay = declarations('#labels');
  assert.match(overlay.overflow, /^visible\b/);
});
