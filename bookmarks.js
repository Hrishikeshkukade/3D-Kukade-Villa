// Camera bookmarks in metres. Plan X/Z and floor heights come from layout.js.
// position is the camera; target is where it looks. Y adds a standing eye height.

import { LEVELS, levelY, ROOMS, GROUND, TERRACE, FACADE, SITE, FLAT_SLAB } from './layout.js';

const EYE = 1.6;
const mid = (span) => (span[0] + span[1]) / 2;
const r3 = (n) => Math.round(n * 1000) / 1000;
const at = (x, y, z) => [r3(x), r3(y), r3(z)];

const living = ROOMS.find((r) => r.id === 'living');
const lobbyDoor = GROUND.openings.find((o) => o.t === 'double');
const frontRail = TERRACE.barRailings.find((r) => r.axis === 'x');
const slabZ = [Math.min(...FLAT_SLAB.map((s) => s[2])), Math.max(...FLAT_SLAB.map((s) => s[3]))];
const northX = Math.min(...SITE.plot.map(([x]) => x));

const roadX = mid(FACADE.topBand.x);
const roadZ = FACADE.topBand.z[0] - (slabZ[1] - slabZ[0]);
const livingY = levelY(LEVELS.flatFloors[0]) + EYE;
const terraceY = LEVELS.terrace + EYE;

export const BOOKMARKS = [
  {
    id: 'road',
    title: 'East road',
    position: at(roadX, SITE.eastRoad.level + EYE, roadZ),
    target: at(mid(FACADE.sign.x), mid(FACADE.sign.y), FACADE.sign.z),
  },
  {
    id: 'gate',
    title: 'Gate',
    position: at(northX, SITE.northRoad.level + EYE, mid(GROUND.walkway.z)),
    target: at(mid([lobbyDoor.r[0], lobbyDoor.r[1]]), levelY(0) + EYE, mid([lobbyDoor.r[2], lobbyDoor.r[3]])),
  },
  {
    id: 'living',
    title: 'Living room',
    position: at(mid(living.x), livingY, mid(living.z)),
    target: at(mid(living.x), livingY, living.z[0]),
  },
  {
    id: 'terrace',
    title: 'Terrace',
    position: at(mid([frontRail.from, frontRail.to]), terraceY, (frontRail.c + TERRACE.headroom.z[0]) / 2),
    target: at(mid(TERRACE.headroom.door), terraceY, TERRACE.headroom.z[0]),
  },
];
