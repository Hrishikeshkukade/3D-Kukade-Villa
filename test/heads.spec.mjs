import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { headM, sillM } from '../heads.js';

// DRAWINGS_SPEC door and window schedule: sill and lintel, metres.
// heads.js stores the lintel as headM.
describe('sillM and headM', () => {
  test('W', () => {
    assert.equal(sillM.W, 0.6);
    assert.equal(headM.W, 2.4);
  });

  test('W5', () => {
    assert.equal(sillM.W5, 0.6);
    assert.equal(headM.W5, 2.4);
  });
});
