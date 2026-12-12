// Design mode step 8: the printable report.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../design-state.js';
import { buildReport, roomPlanSVG } from '../design-report.js';
import { allRoomSurfaces } from '../design-rooms.js';

const ROOMS = allRoomSurfaces();
const R = Object.fromEntries(ROOMS.map((r) => [r.id, r]));

test('room plan: north up, the room outline at scale, doors and windows, furniture', () => {
  const svg = roomPlanSVG(R.bed1, [{ type: 'bedking', x: 8.6, z: 12.5, w: 1950, d: 2100, h: 1000, rot: 0 }]);
  assert.match(svg, /^<svg/); assert.match(svg, />N</);
  assert.match(svg, />4\.35 m</); assert.match(svg, />4\.05 m</);
  assert.match(svg, /King/i);
  assert.ok((svg.match(/<line/g) || []).length >= R.bed1.walls.reduce((s, w) => s + w.openings.length, 0));
});

test('report: rooms with something chosen, finishes with codes, ceiling, lights, furniture, list and total', () => {
  let d = S.newDesign();
  d = S.setFinish(d, 1, 'bed1', ['-x', '+x', '-z', '+z'], 'ap-l104');
  d = S.setFinish(d, 1, 'bed1', 'floor', 'wood-teak');
  d = S.setCeiling(d, 1, 'bed1', { type: 'cove', h: 2750, band: 600 });
  d = S.setLights(d, 1, 'bed1', [{ kind: 'cove', metres: 16.8, cct: 'warm' }, { kind: 'down', count: 4, cct: 'neutral' }]);
  d = S.addItem(d, 1, { type: 'bedking', x: 8.6, z: 12.5, w: 1950, d: 2100, h: 1000, rot: 0, color: 'Walnut' }).design;
  d = S.setPrice(d, 'fin:ap-l104', 500);
  d = S.setSite(d, 'bed1', { width: 4.04, depth: 4.36 });
  const html = buildReport(d, ROOMS, { date: new Date('2026-12-12') });
  assert.match(html, /1st floor/); assert.doesNotMatch(html, /2nd floor/);
  assert.match(html, /Master Bedroom/); assert.doesNotMatch(html, /Bedroom 3/);
  assert.match(html, /L104/); assert.match(html, /Teak/);
  assert.match(html, /cove light at 2\.75 m, band 600 mm/i);
  assert.match(html, /Neutral white 4000 K/);
  assert.match(html, /1950 × 2100 × 1000/);
  assert.match(html, /Measured on site: 4\.040 × 4\.360 m/);
  assert.match(html, /Shopping list/); assert.match(html, /Total of priced lines/);
  assert.match(html, /12 December 2026/);
  assert.doesNotMatch(html, /<script/i);
});

test('names you type are escaped in the report', () => {
  let d = S.addLook(S.newDesign(), '<img src=x onerror=alert(1)>').design;
  d = S.setFinish(d, 1, 'living', 'floor', 'tile-ivory-plain-600x600');
  const html = buildReport(d, ROOMS);
  assert.doesNotMatch(html, /<img src=x/); assert.match(html, /&lt;img/);
});
