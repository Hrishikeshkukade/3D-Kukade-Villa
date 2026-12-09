import test from 'node:test';
import assert from 'node:assert/strict';
import { comfortable } from '../stairs.js';

test('comfortable(0.157, 0.3) is true', () => {
  assert.equal(comfortable(0.157, 0.3), true);
});
