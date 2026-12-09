// Sun arc for 6:00–22:00, matching setTime() in app.js. Pure math, no Three.js.
// Scene frame, metres: y is up, +x is south, +z is west (east / front road is −z).
// From 6:00 to 19:00 the sun rises to 62° at 12:30 and sets. After 19:00 it stays
// on the horizon, so a vertical edge casts no finite shadow.

const PEAK = 62 * Math.PI / 180;

export function sunPosition(hour) {
  const day = (hour - 6) / 13;
  // sin(π) is a rounding error above zero, which would invent a huge finite shadow at sunset.
  const elevation = day > 0 && day < 1 ? Math.sin(Math.PI * day) * PEAK : 0;
  const azimuth = Math.PI * 0.15 + day * Math.PI * 0.85;
  const cosEl = Math.cos(elevation);
  return {
    elevation,
    azimuth,
    direction: {
      x: cosEl * Math.cos(azimuth),
      y: Math.sin(elevation),
      z: cosEl * Math.sin(azimuth),
    },
  };
}

// Ground shadow of a vertical mast, in metres. Infinite when the sun is on the horizon.
export function shadowLength(hour, buildingHeight) {
  if (!(buildingHeight >= 0)) return NaN;
  const { elevation } = sunPosition(hour);
  if (elevation <= 0) return buildingHeight === 0 ? 0 : Infinity;
  return buildingHeight / Math.tan(elevation);
}
