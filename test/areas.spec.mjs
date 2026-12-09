import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TOTAL, floorArea } from '../areas.js';

const FINISHES = ['tile', 'wood', 'bath', 'balcony', 'stone'];

function positiveNumber(value, label) {
  assert.equal(typeof value, 'number', label);
  assert.equal(Number.isFinite(value), true, label);
  assert.equal(value > 0, true, label);
}

test('floorArea and TOTAL are positive numbers', () => {
  positiveNumber(TOTAL, 'TOTAL');
  for (const floor of FINISHES) positiveNumber(floorArea(floor), floor);
});
