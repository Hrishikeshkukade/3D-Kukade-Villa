import assert from 'node:assert/strict';
import test from 'node:test';
import { nightWindowGlow } from '../glow.js';

test('nightWindowGlow', () => {
  assert.equal(nightWindowGlow(18), 0);
  assert.equal(nightWindowGlow(20), 1);
  assert.equal(nightWindowGlow(22), 1);
});
