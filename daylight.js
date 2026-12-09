// Sun arc for 6:00–22:00, shared by setTime() in app.js and the Blender pipeline (blender/common.py). Pure math, no Three.js.
// Scene frame, metres: y is up, +x is south, +z is west (east / front road is −z).
// From 6:00 to 19:00 the sun rises to 62° at 12:30 and sets. After 19:00 it stays
// on the horizon, so a vertical edge casts no finite shadow.

const PEAK = 62 * Math.PI / 180;

// Azimuth runs east → south → west. The front (main road) faces EAST = −z, so the morning sun
// lights the terracotta jali and the evening sun lights the rear. The earlier arc kept the sun on
// the west side of the sky all day, which left the front facade in shade from dawn to dusk.
// SOUTH_BIAS < 1 flattens the arc toward the east-west line (Ahilyanagar is ~19° N, so the noon
// sun is near the zenith for much of the year and only slightly south).
export const SOUTH_BIAS = 0.5;
export function sunPosition(hour) {
  const day = (hour - 6) / 13;
  // sin(π) is a rounding error above zero, which would invent a huge finite shadow at sunset.
  const elevation = day > 0 && day < 1 ? Math.sin(Math.PI * day) * PEAK : 0;
  const azimuth = Math.PI * Math.min(Math.max(day, 0), 1); // 0 = due east, π/2 = due south, π = due west
  let hx = SOUTH_BIAS * Math.sin(azimuth), hz = -Math.cos(azimuth);
  const hl = Math.hypot(hx, hz) || 1;
  hx /= hl; hz /= hl;
  const cosEl = Math.cos(elevation);
  return {
    elevation,
    azimuth,
    direction: { x: cosEl * hx, y: Math.sin(elevation), z: cosEl * hz },
  };
}

// Ground shadow of a vertical mast, in metres. Infinite when the sun is on the horizon.
export function shadowLength(hour, buildingHeight) {
  if (!(buildingHeight >= 0)) return NaN;
  const { elevation } = sunPosition(hour);
  if (elevation <= 0) return buildingHeight === 0 ? 0 : Infinity;
  return buildingHeight / Math.tan(elevation);
}
