import assert from 'node:assert/strict';
import test from 'node:test';
import { sunTint } from '../seasons.js';

const hex = /^#[0-9a-fA-F]{6}$/;

test('sunTint', () => {
  for (const season of ['summer', 'monsoon', 'winter']) {
    assert.match(sunTint[season], hex, season);
  }
});
