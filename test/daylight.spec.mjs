import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { shadowLength, sunPosition } from '../daylight.js';

const PEAK = 62 * Math.PI / 180;
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} !== ${expected}`);

const expectDir = (azimuth, elevation) => {
  let hx = 0.5 * Math.sin(azimuth), hz = -Math.cos(azimuth);
  const l = Math.hypot(hx, hz); hx /= l; hz /= l;
  return { x: Math.cos(elevation) * hx, y: Math.sin(elevation), z: Math.cos(elevation) * hz };
};

describe('daylight', () => {
  test('6:00 sun rises in the east (front road side, −z)', () => {
    const sun = sunPosition(6);
    assert.equal(sun.elevation, 0);
    close(sun.azimuth, 0);
    close(sun.direction.x, 0);
    close(sun.direction.y, 0);
    close(sun.direction.z, -1);
    assert.equal(shadowLength(6, 0), 0);
    assert.equal(shadowLength(6, 1), Infinity);
  });

  test('12:30 sun is at the 62° peak, due south (+x)', () => {
    const sun = sunPosition(12.5);
    close(sun.elevation, PEAK);
    close(sun.azimuth, Math.PI / 2);
    const e = expectDir(Math.PI / 2, PEAK);
    close(sun.direction.x, e.x); close(sun.direction.y, e.y); close(sun.direction.z, e.z);
    close(sun.direction.x, Math.cos(PEAK));
    close(Math.abs(sun.direction.z), 0);
    close(shadowLength(12.5, 1), 1 / Math.tan(PEAK));
    close(shadowLength(12.5, 0.75), 0.75 / Math.tan(PEAK));
  });

  test('morning sun lights the east front, evening sun the west rear', () => {
    assert.ok(sunPosition(8).direction.z < 0, 'morning sun is on the −z (east) side');
    assert.ok(sunPosition(17).direction.z > 0, 'evening sun is on the +z (west) side');
  });

  test('20:00 sun stays on the horizon in the west', () => {
    const sun = sunPosition(20);
    assert.equal(sun.elevation, 0);
    close(sun.azimuth, Math.PI);
    close(sun.direction.x, 0);
    close(sun.direction.y, 0);
    close(sun.direction.z, 1);
    assert.equal(shadowLength(20, 0), 0);
    assert.equal(shadowLength(20, 17.25), Infinity);
  });
});
