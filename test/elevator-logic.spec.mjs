import test from 'node:test';
import assert from 'node:assert/strict';
import { LiftLogic, STATES as S } from '../elevator-logic.js';

const H = [0.75, 4.05, 7.35, 10.65, 13.95];
const run = (l, secs, opts = {}, dt = 1 / 30) => { const seen = []; for (let t = 0; t < secs; t += dt) { l.update(dt, opts); if (seen[seen.length - 1] !== l.state) seen.push(l.state); } return seen; };
const until = (l, pred, max = 120, opts = {}) => { const dt = 1 / 30; for (let t = 0; t < max; t += dt) { if (pred(l)) return t; l.update(dt, typeof opts === 'function' ? opts(l) : opts); } throw new Error('timeout in ' + l.state); };

test('call at the current floor opens the doors, then they close again', () => {
  const l = new LiftLogic(H);
  assert.equal(l.request(0).ok, true);
  const seen = run(l, 15);
  assert.deepEqual(seen, [S.DOORS_OPENING, S.DOORS_OPEN, S.DOORS_CLOSING, S.IDLE]);
  assert.equal(l.door, 0);
});

test('full sequence: open, close, move, arrive, open', () => {
  const l = new LiftLogic(H);
  l.request(0); until(l, (x) => x.state === S.DOORS_OPEN);
  l.request(3);
  const seen = run(l, 40);
  assert.deepEqual(seen.slice(0, 6), [S.DOORS_OPEN, S.DOORS_CLOSING, S.MOVING, S.ARRIVED, S.DOORS_OPENING, S.DOORS_OPEN]);
  assert.equal(l.floor, 3);
  assert.equal(l.y, H[3]);
});

test('every floor is reached exactly, both ways, many times', () => {
  const l = new LiftLogic(H);
  const order = [4, 0, 2, 1, 3, 0, 4, 3, 2, 1, 0];
  for (let rep = 0; rep < 3; rep++) for (const f of order) {
    if (f === l.floor) continue;
    assert.equal(l.request(f).ok, true);
    until(l, (x) => x.state === S.DOORS_OPEN && x.floor === f);
    assert.equal(l.y, H[f]);
    assert.equal(l.displayFloor, f);
  }
});

test('doors stay shut while moving', () => {
  const l = new LiftLogic(H);
  l.request(4);
  until(l, (x) => x.state === S.MOVING);
  while (l.state === S.MOVING) { l.update(1 / 30); assert.equal(l.door, 0); }
});

test('speed never exceeds the rated speed and the car does not overshoot', () => {
  const l = new LiftLogic(H);
  l.request(4); until(l, (x) => x.state === S.MOVING);
  let maxV = 0, maxY = 0;
  while (l.state === S.MOVING) { l.update(1 / 30); maxV = Math.max(maxV, Math.abs(l.v)); maxY = Math.max(maxY, l.y); }
  assert.ok(maxV <= l.o.speed + 1e-9);
  assert.ok(maxY <= H[4] + 1e-9);
});

test('invalid floors are refused', () => {
  const l = new LiftLogic(H);
  for (const f of [-1, 5, 1.5, NaN, '2', null]) assert.equal(l.request(f).ok, false);
  assert.equal(l.queue.size, 0);
});

test('someone in the doorway keeps the doors open and reopens closing doors', () => {
  const l = new LiftLogic(H);
  l.request(0); until(l, (x) => x.state === S.DOORS_OPEN);
  run(l, 20, { obstructed: true });
  assert.equal(l.state, S.WAITING);
  until(l, (x) => x.state === S.DOORS_CLOSING);
  l.update(0.3, { obstructed: true });
  assert.equal(l.state, S.DOORS_OPENING);
});

test('calls behind the car wait until it has reached its destination', () => {
  const l = new LiftLogic(H);
  l.request(4); until(l, (x) => x.state === S.MOVING && x.y > H[2] + 0.5);
  l.request(2); l.request(1);
  const stops = [];
  l.on((t, d) => { if (t === 'arrive') stops.push(d); });
  until(l, (x) => x.queue.size === 0 && x.state === S.IDLE, 200);
  assert.deepEqual(stops, [4, 2, 1]);
});

test('a fault takes the lift out of service, then it levels and opens', () => {
  const l = new LiftLogic(H);
  l.request(3); until(l, (x) => x.state === S.MOVING && x.y > 5);
  l.fault('test');
  assert.equal(l.state, S.ERROR);
  assert.equal(l.request(1).ok, false);
  until(l, (x) => x.state === S.DOORS_OPEN);
  assert.ok(H.includes(l.y));
});

test('door-close button shortens the wait', () => {
  const l = new LiftLogic(H);
  l.request(0); until(l, (x) => x.state === S.DOORS_OPEN);
  assert.equal(l.closeDoors(), true);
  l.update(1 / 30);
  assert.equal(l.state, S.DOORS_CLOSING);
});

test('a call ahead in the direction of travel is served on the way', () => {
  const l = new LiftLogic(H);
  l.request(4); until(l, (x) => x.state === S.MOVING && x.y > 1.0);
  l.request(3);
  const stops = []; l.on((t, d) => { if (t === 'arrive') stops.push(d); });
  until(l, (x) => x.queue.size === 0 && x.state === S.IDLE, 200);
  assert.deepEqual(stops, [3, 4]);
});

test('a call the car can no longer brake for is not taken on the way', () => {
  const l = new LiftLogic(H);
  l.request(2); until(l, (x) => x.state === S.MOVING && x.y > H[1] - 0.2);
  l.request(1);
  const stops = []; l.on((t, d) => { if (t === 'arrive') stops.push(d); });
  until(l, (x) => x.queue.size === 0 && x.state === S.IDLE, 200);
  assert.deepEqual(stops, [2, 1]);
});

test('park puts the car at a floor with doors open, then it closes and idles', () => {
  const l = new LiftLogic(H);
  l.request(3);
  assert.equal(l.park(2), true);
  assert.equal(l.floor, 2); assert.equal(l.y, H[2]); assert.equal(l.state, S.DOORS_OPEN); assert.equal(l.queue.size, 0);
  until(l, (x) => x.state === S.IDLE && x.door === 0);
  assert.equal(l.park(9), false);
});
