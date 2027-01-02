function bounds(rates: number[]) {
  if (!rates.length) return { bottom: 0, top: 100, ticks: [0, 25, 50, 75, 100] };
  const min = Math.min(...rates),
    max = Math.max(...rates);
  const span = max - min;
  const step = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 25].find(
    (n) => n * 4 >= Math.max(span, max === min ? 4 : 0.04),
  )!;
  const bottom = Math.max(0, Math.floor(min / step - 0.25) * step);
  const top = Math.min(100, Math.ceil(max / step + 0.25) * step);
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, i) =>
    Number((bottom + i * step).toFixed(3)),
  );
  return { bottom, top, ticks };
}

// Focus only when a large gap separates a small tail from the rest of the observations.
export function rateAxis(values: number[], full = false) {
  const all = bounds(values);
  if (values.length < 20) return { ...all, outside: 0 };
  const sorted = values.toSorted((a, b) => a - b);
  const last = sorted.length - 1;
  const gap = Math.max(5, (sorted[last] - sorted[0]) * 0.4);
  let low = 0,
    high = last;
  for (let i = 1; i <= Math.floor(sorted.length * 0.05); i++) {
    if (sorted[i] - sorted[i - 1] >= gap) low = i;
    if (sorted[last - i + 1] - sorted[last - i] >= gap) high = last - i;
  }
  if (low === 0 && high === last) return { ...all, outside: 0 };
  const focus = bounds(sorted.slice(low, high + 1));
  const outside = values.filter((v) => v < focus.bottom || v > focus.top).length;
  return { ...(full ? all : focus), outside };
}
