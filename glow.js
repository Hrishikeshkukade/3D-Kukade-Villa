// Evening window glow for the same hour number setTime() uses. Pure math.
// setTime turns lamps on at 17:36 and calls it night at 19:06. This is the
// normalized glass: dark at 18:00, fully lit at 20:00 and after.

export function nightWindowGlow(hour) {
  if (!Number.isFinite(hour)) return NaN;
  if (hour <= 18) return 0;
  if (hour >= 20) return 1;
  return (hour - 18) / 2;
}
