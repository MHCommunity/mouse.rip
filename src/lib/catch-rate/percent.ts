/**
 * A percentage as a number, to the digits it is printed with. A value short of 100 never becomes 100: 99.97 is
 * 99.9. Ranking and tie checks use this, so two rows are level exactly when they print the same figure.
 */
export function shownPercent(value: number, digits = 1): number {
  // Sums of rates that should reach 100 can stop a hair short in floating point.
  if (value >= 100 - 1e-9) return 100;
  const scale = 10 ** digits;
  return (value >= 100 - 0.5 / scale ? Math.floor(value * scale) : Math.round(value * scale)) / scale;
}

/** A rate short of 100 never reads as "100%": 99.97 is "99.9%", the way the per-mouse badges round. */
export function percent(value: number, digits = 1) {
  const shown = shownPercent(value, digits);
  return (shown === 100 ? '100' : shown.toFixed(digits)) + '%';
}
