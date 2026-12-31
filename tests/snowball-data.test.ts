import { expect, test } from 'bun:test';

import { feedUrl } from '@/app/snowball-solver/data/feeds';
import { hitRates, nthThrow, unpack } from '@/app/snowball-solver/data/stats.js';

test('Snowball uses the summary hour and archive day in UTC, with only three public feeds', () => {
  const date = new Date('2026-12-31T23:45:00-06:00');
  const base = 'https://api.mouse.rip/snowball-solver/data';
  expect(feedUrl('summary.json', date)).toBe(base + '/summary.json?v=5&hour=2027-01-01T05');
  expect(feedUrl('boards.json', date)).toBe(base + '.json?v=5&day=2027-01-01');
  expect(feedUrl('sample.json')).toBe(base + '/sample.json');
  for (const name of ['../data.json', 'solvers.js', 'https://mouse.rip', 'constructor'])
    expect(feedUrl(name)).toBeNull();
});

test('a replay needs a complete throw history even for a cleared board', () => {
  const row = [0, 0, 1, 0, '01', 'hc', '00' + '.'.repeat(64), 0];
  const [finished, gap] = unpack({ boards: [row, row], gaps: [1], laterFinishes: { 0: '2026-12-11' } });
  expect(finished).toMatchObject({ c: true, gap: false, finished: '2026-12-11' });
  expect(gap).toMatchObject({ c: false, gap: true });
});

test('a Stats bar opens the matching heatmap, with no rate below 30 throws', () => {
  const tiles = (count: number) => [count, ...Array(65).fill(0)];
  const order: [number[][][], number[][][]] = [[[tiles(10), tiles(8)]], [[tiles(20), tiles(7)]]];
  const [counts, hits] = nthThrow(order, 'all', 1);
  expect(hitRates(counts, hits)[0]).toBe(0.5);
  expect(nthThrow(order, 'deluxe', 1)[0][0]).toBe(20);
  expect(hitRates([29], [27])[0]).toBeNaN();
});
