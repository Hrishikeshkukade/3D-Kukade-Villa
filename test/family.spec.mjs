// Design mode step 8: family sharing and voting (the parts that need no network).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../design-state.js';
import { sharedRecord, readShared, tally, leader, shareWarning, errorText } from '../design-family.js';

const mom = { uid: 'm', name: 'Mom', email: 'mom@example.com' };

test('a shared design reads back exactly, with its looks listed', () => {
  let d = S.setFinish(S.newDesign(), 1, 'living', 'floor', 'wood-teak');
  d = S.addLook(d, 'Marble').design;
  const rec = sharedRecord(d, mom, 'first try');
  assert.deepEqual(rec.looks.map((l) => l.name), ['My design', 'Marble']);
  assert.equal(rec.by, 'Mom'); assert.equal(rec.uid, 'm'); assert.equal(rec.note, 'first try');
  const back = readShared(rec);
  assert.deepEqual(back.design, JSON.parse(JSON.stringify(d)));
  assert.ok(readShared({ design: '{"format":"other"}' }).errors);
  assert.ok(readShared(null).errors);
});

test('votes add up per look, with names, comments and your own vote', () => {
  const looks = [{ id: 'look1', name: 'Warm' }, { id: 'look2', name: 'Marble' }];
  const votes = [
    { uid: 'm', name: 'Mom', picks: { look1: 1, look2: 0 }, comments: { look1: 'Lovely' } },
    { uid: 'd', name: 'Dad', picks: { look2: 1 } },
    { uid: 'b', name: 'Brother', picks: { look2: 1 }, comments: { look2: '  ' } },
  ];
  const t = tally(looks, votes, 'm');
  assert.equal(t[0].name, 'Marble'); assert.equal(t[0].up, 2); assert.deepEqual(t[0].names, ['Dad', 'Brother']); assert.equal(t[0].mine, false);
  assert.equal(t[1].up, 1); assert.equal(t[1].mine, true); assert.deepEqual(t[1].comments, [{ name: 'Mom', text: 'Lovely', mine: true }]);
  assert.equal(t[0].comments.length, 0, 'blank comments are not shown');
  assert.equal(leader(t).name, 'Marble');
  assert.equal(leader(tally(looks, [{ uid: 'a', picks: { look1: 1 } }, { uid: 'b', picks: { look2: 1 } }])), null, 'a tie has no leader');
  assert.equal(leader(tally(looks, [])), null);
});

test('warns before replacing a newer design someone else shared', () => {
  const shared = { by: 'Dad', uid: 'd', at: 2000 };
  assert.match(shareWarning(shared, 1000, 'm'), /Dad shared a newer design/);
  assert.match(shareWarning(shared, 0, 'm'), /Dad/);
  assert.equal(shareWarning(shared, 2000, 'm'), null, 'already opened');
  assert.equal(shareWarning({ ...shared, uid: 'm' }, 0, 'm'), null, 'your own');
  assert.equal(shareWarning(null, 0, 'm'), null);
});

test('Firebase errors are explained in plain words', () => {
  assert.match(errorText({ code: 'permission-denied' }), /not on the family list/);
  assert.match(errorText({ code: 'auth/unauthorized-domain' }), /Authorized domains/);
  assert.match(errorText({ code: 'auth/popup-blocked' }), /pop-ups/);
  assert.match(errorText({ code: 'unavailable' }), /internet/);
});
