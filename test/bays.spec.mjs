import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { headM, sillM } from '../heads.js';
import { FLAT_OPENINGS } from '../layout.js';

// DRAWINGS_SPEC: W4 projecting box, W5 bay. Lintel is headM / opening.head.
const openings = (tag) => FLAT_OPENINGS.filter((opening) => opening.tag === tag);

describe('bay windows', () => {
  test('W4 sill is 0.30 m and lintel is 2.70 m', () => {
    assert.equal(sillM.W4, 0.3);
    assert.equal(headM.W4, 2.7);
    const boxes = openings('W4');
    assert.ok(boxes.length > 0);
    for (const opening of boxes) {
      assert.equal(opening.sill, 0.3);
      assert.equal(opening.head, 2.7);
    }
  });

  test('W5 sill is 0.60 m and lintel is 2.40 m', () => {
    assert.equal(sillM.W5, 0.6);
    assert.equal(headM.W5, 2.4);
    const bays = openings('W5');
    assert.equal(bays.length, 1);
    assert.equal(bays[0].sill, 0.6);
    assert.equal(bays[0].head, 2.4);
  });
});
