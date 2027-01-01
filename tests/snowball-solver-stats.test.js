import { describe, expect, test } from 'bun:test';

import {
  headToHead,
  publicColumns,
  replayAllDays,
  lastWholeDay,
  liveMeans,
  mainSolvers,
  meanInterval,
  niceTicks,
  perDay,
  replayMeans,
} from '@/app/snowball-solver/data/solver-stats.js';

// A finished board with n throws. `c` is false for gaps, as unpack() leaves it.
const board = (d, a, n, { u = 0, c = true, gap = false } = {}) => ({ d, a, u, c: c && !gap, gap, t: 'x'.repeat(n) });

describe('solver stats', () => {
  test('gives a mean with a 95% interval', () => {
    const m = meanInterval([30, 32]);
    expect(m.n).toBe(2);
    expect(m.mean).toBe(31);
    expect(m.half).toBeCloseTo(1.96 * Math.sqrt(2 / 2), 10);
    expect(m.lo).toBeCloseTo(31 - m.half, 10);
    expect(meanInterval([5]).half).toBe(0);
    expect(meanInterval([]).mean).toBeNaN();
  });

  test('ranks replay solvers on the games every one of them played', () => {
    const replay = {
      solvers: ['a', 'b', 'c'],
      games: [
        [0, 30, 32, 31],
        [0, 32, 30, 31],
        [1, 40, 20, null],
      ],
    };
    const { games, rows } = replayMeans(replay);
    expect(games).toBe(2);
    expect(rows.map((r) => r.name)).toEqual(['a', 'b', 'c']);
    expect(rows.map((r) => r.mean)).toEqual([31, 31, 31]);
    expect([...rows[0].counts]).toEqual([
      [30, 1],
      [32, 1],
    ]);
    expect(replayMeans({ solvers: ['a'], games: [] }).rows).toEqual([]);
  });

  test('compares two replay solvers on the games both played', () => {
    const games = [
      [0, 30, 28, null],
      [0, 31, 31, 5],
      [0, 29, 33, 5],
      [0, 30, null, 5],
    ];
    const res = headToHead(games, 0, 1);
    expect(res.n).toBe(3);
    expect(res.saved).toEqual([2, 0, -4]);
    expect([res.aWins, res.ties, res.bWins]).toEqual([1, 1, 1]);
    expect(res.savedMean.mean).toBeCloseTo(-2 / 3, 10);
  });

  test('leaves out today, gaps and unfinished boards from live averages', () => {
    expect(lastWholeDay(['2026-12-15', '2026-12-16'], '2026-12-17')).toBe(1);
    expect(lastWholeDay(['2026-12-15', '2026-12-16'], '2026-12-16')).toBe(0);
    expect(lastWholeDay(['2026-12-15'], undefined)).toBe(0);
    const boards = [
      board(0, 0, 30),
      board(0, 0, 32, { u: 1 }),
      board(0, 0, 99, { gap: true }),
      board(0, 0, 99, { c: false }),
      board(1, 0, 99),
      board(0, 1, 28),
    ];
    const rows = liveMeans(boards, 0, 1);
    expect(rows.map((r) => r.a)).toEqual([1, 0]);
    expect(rows[1].all.n).toBe(2);
    expect(rows[1].all.mean).toBe(31);
    expect(rows[1].regular.mean).toBe(30);
    expect(rows[1].deluxe.mean).toBe(32);
    expect(rows[0].deluxe).toBeNull();
    expect(liveMeans(boards, 0, 2).map((r) => r.a)).toEqual([0]);
  });

  test('groups rare and unknown solvers into other, day by day', () => {
    const boards = [
      ...Array.from({ length: 60 }, (_, i) => board(i % 2, 0, 30 + (i % 3))),
      ...Array.from({ length: 30 }, () => board(1, 1, 32)),
      board(0, 2, 40),
      board(1, -1, 40),
      board(2, 0, 30),
    ];
    const main = mainSolvers(boards, 0.05, 7);
    expect(main).toEqual([0, 1]);
    const data = perDay(boards, main, 1, 20);
    expect(data.days).toEqual([0, 1]);
    expect(data.keys).toEqual([0, 1, 'other']);
    expect(data.counts.get(0).get(0)).toBe(30);
    expect(data.counts.get('other').get(0)).toBe(1);
    expect(data.counts.get('other').get(1)).toBe(1);
    expect(data.means.get(1).get(1).mean).toBe(32);
    expect(data.means.get(1).get(0)).toBeNull();
    expect(data.means.get('other').get(0)).toBeNull();
  });

  test('picks clean ticks for zoomed and zero-based axes', () => {
    expect(niceTicks(0, 4108, 4)).toEqual({ lo: 0, hi: 5000, step: 1000, ticks: [0, 1000, 2000, 3000, 4000, 5000] });
    const zoomed = niceTicks(30.9, 31.5, 7);
    expect(zoomed.lo).toBe(30.9);
    expect(zoomed.ticks.at(-1)).toBe(31.5);
    expect(niceTicks(31, 31).ticks.length).toBeGreaterThan(1);
  });
});

test('replay summaries skip shadow strategies and count each solver from the day it was added', () => {
  const replay = {
    solvers: ['prior-1', 'late', 'follow-up-1'],
    // [day, prior-1, late, follow-up-1]
    games: [
      [0, 32, null, null],
      [0, 30, null, null],
      [1, 31, 30, 29],
      [1, 33, 31, 30],
    ],
  };
  expect(publicColumns(replay)).toEqual([0, 1]);
  const days = replayAllDays(replay);
  expect(days.map((r) => [r.name, r.n, r.mean, r.first, r.last])).toEqual([
    ['late', 2, 30.5, 1, 1],
    ['prior-1', 4, 31.5, 0, 1],
  ]);
  expect(days[1].counts.get(31)).toBe(1);
  expect([...days[1].counts.values()].reduce((s, v) => s + v, 0)).toBe(4);
  expect(replayMeans(replay).games).toBe(2);
});
