import { expect, test } from 'bun:test';
import { rateAxis } from '@/app/mhct-archive/rate-axis';

test('a distant zero stays available without flattening both setups', () => {
  const rates = [0, ...Array.from({ length: 117 }, (_, i) => 81 + (i % 18))];
  const focused = rateAxis(rates);
  expect(focused.bottom).toBeGreaterThan(70);
  expect(focused.top).toBe(100);
  expect(focused.outside).toBe(1);
  expect(rateAxis(rates, true).bottom).toBe(0);
  expect(rates[0]).toBe(0);
});
test('keep short series, continuous variation and sustained changes intact', () => {
  for (const rates of [
    [0, 95],
    Array.from({ length: 101 }, (_, i) => i),
    [...Array(8).fill(0), ...Array(92).fill(93)],
  ]) {
    expect(rateAxis(rates)).toMatchObject({ bottom: 0, outside: 0 });
  }
  expect(rateAxis([100, ...Array(40).fill(1)])).toMatchObject({ outside: 1, bottom: 0 });
});
