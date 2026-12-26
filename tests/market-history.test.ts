import { expect, test } from 'bun:test';
import { DAY_MS, formatPriceDate, isCurrentPrice, marketHistory, nearestTrade } from '@/lib/market-history';

const now = Date.parse('2026-03-03T12:00Z');

test('daily prices are unique, chronological and limited to real trading days', () => {
  const points = marketHistory(
    [
      { date: '2026-03-03', price: 10 },
      { date: '2026-02-29', price: 20 },
      { date: '2026-03-02', price: -10 },
      { date: '2026-03-04', price: 999 },
      null,
      { date: '2026-02-28', price: 5, volume: 0, sb_price: 0.3 },
      { date: '2026-03-03', price: 12, volume: -55, sb_price: 'unknown' },
    ],
    now,
  );
  expect(points.map(({ date, price, sb_price, volume }) => [date, price, sb_price, volume])).toEqual([
    ['2026-02-28', 5, 0.3, 0],
    ['2026-03-03', 12, null, null],
  ]);
  expect(isCurrentPrice('2026-02-29', now)).toBe(false);
  expect(isCurrentPrice('2026-03-04', now)).toBe(false);
  expect(isCurrentPrice('2026-02-28', now)).toBe(true);
  expect(formatPriceDate('2024-02-29')).toBe('Feb 29, 2024');
});

test('hover selects the closest date across an irregular trading gap', () => {
  const points = marketHistory(
    ['2026-02-01', '2026-02-02', '2026-03-03'].map((date) => ({ date, price: 10 })),
    now,
  );
  expect(nearestTrade(points, now - 50 * DAY_MS)).toBe(0);
  expect(nearestTrade(points, now - 24 * DAY_MS)).toBe(1);
  expect(nearestTrade(points, now - 10 * DAY_MS)).toBe(2);
  expect(nearestTrade(points, now)).toBe(2);
});
