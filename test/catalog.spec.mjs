import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDERS } from '../catalog.js';

test('BUILDERS lists the plinth steps and the gate bench', () => {
  const names = Object.values(BUILDERS).map((builder) => builder.exportName);
  assert.ok(Array.isArray(names));
  assert.ok(names.length > 0, 'BUILDERS should not be empty');
  assert.ok(names.includes('buildPlinthSteps'));
  assert.ok(names.includes('buildGateBench'));
});
