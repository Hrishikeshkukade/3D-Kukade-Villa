import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const extrasPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'extras.js');
const source = readFileSync(extrasPath, 'utf8');

const modules = [
  'terrace.js',
  'lamps.js',
  'plaque.js',
  'mailboxes.js',
  'kerb.js',
  'gate.js',
  'footpath.js',
  'wall.js',
  'shrubs.js',
  'tank.js',
  'ladder.js',
  'lift-car.js',
  'buttons.js',
  'gatelight.js',
];

test('extras.js names each optional module', () => {
  for (const name of modules) {
    assert.ok(source.includes(name), `extras.js should name ${name}`);
  }
});
