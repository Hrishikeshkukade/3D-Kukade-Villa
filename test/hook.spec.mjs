import assert from 'node:assert/strict';
import test from 'node:test';
import { HOOK } from '../hook.js';

test('HOOK names attachExtras from extras.js', () => {
  assert.equal(typeof HOOK, 'string');
  assert.ok(HOOK.includes('attachExtras'), 'HOOK should include attachExtras');
  assert.ok(HOOK.includes('extras.js'), 'HOOK should include extras.js');
});
