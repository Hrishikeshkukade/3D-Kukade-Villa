import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { shadowLength, sunPosition } from '../daylight.js';

const PEAK = 62 * Math.PI / 180;
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} !== ${expected}`);

describe('daylight', () => {
  test('6:00 sun is on the horizon', () => {
    const sun = sunPosition(6);
    const azimuth = Math.PI * 0.15;
    assert.equal(sun.elevation, 0);
    close(sun.azimuth, azimuth);
    close(sun.direction.x, Math.cos(azimuth));
    close(sun.direction.y, 0);
    close(sun.direction.z, Math.sin(azimuth));
    assert.equal(shadowLength(6, 0), 0);
    assert.equal(shadowLength(6, 1), Infinity);
  });

  test('12:30 sun is at the 62° peak', () => {
    const sun = sunPosition(12.5);
    const azimuth = Math.PI * 0.575;
    close(sun.elevation, PEAK);
    close(sun.azimuth, azimuth);
    close(sun.direction.x, Math.cos(PEAK) * Math.cos(azimuth));
    close(sun.direction.y, Math.sin(PEAK));
    close(sun.direction.z, Math.cos(PEAK) * Math.sin(azimuth));
    close(shadowLength(12.5, 1), 1 / Math.tan(PEAK));
    close(shadowLength(12.5, 0.75), 0.75 / Math.tan(PEAK));
  });

  test('20:00 sun stays on the horizon', () => {
    const day = (20 - 6) / 13;
    const azimuth = Math.PI * 0.15 + day * Math.PI * 0.85;
    const sun = sunPosition(20);
    assert.equal(sun.elevation, 0);
    close(sun.azimuth, azimuth);
    close(sun.direction.x, Math.cos(azimuth));
    close(sun.direction.y, 0);
    close(sun.direction.z, Math.sin(azimuth));
    assert.equal(shadowLength(20, 0), 0);
    assert.equal(shadowLength(20, 17.25), Infinity);
  });
});
