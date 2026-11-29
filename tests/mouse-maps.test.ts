import { describe, expect, test } from 'bun:test';

import { currentMapRows, isRetiredMap } from '@/lib/mouse-maps';
import type { MouseMapRow } from '@/types';

const row = (map: string, total_maps: number): MouseMapRow => ({ map, rate: 5000, seen_maps: total_maps, total_maps });
const names = (rows: MouseMapRow[]) => currentMapRows(rows, 2026).map((r) => r.map);

describe('retired maps', () => {
  test('MHCT markers and past years are retired', () => {
    expect(isRetiredMap('Elite Map (-09.2022)', 2026)).toBe(true);
    expect(isRetiredMap('Lantern Lighter Event Map (-2022)', 2026)).toBe(true);
    expect(isRetiredMap('Rift Stalkers Map (Old)', 2026)).toBe(true);
    expect(isRetiredMap('Tribal and Shelder Hunt Map (old)', 2026)).toBe(true);
    expect(isRetiredMap('2014 Halloween Map', 2026)).toBe(true);
    expect(isRetiredMap('Nice 2022 List', 2026)).toBe(true);
  });

  test('replaced event maps with no year in the name are retired', () => {
    expect(isRetiredMap('10th Birthday Map', 2026)).toBe(true);
    expect(isRetiredMap('Haunted Halloween Map', 2026)).toBe(true);
    expect(isRetiredMap('Birthday Event Map', 2026)).toBe(false);
    expect(isRetiredMap('Halloween Trick Map', 2026)).toBe(false);
  });

  test('current maps, last year included, are not', () => {
    expect(isRetiredMap('Nice 2025 List', 2026)).toBe(false);
    expect(isRetiredMap('Toxic Spill Map (Hero)', 2026)).toBe(false);
    expect(isRetiredMap('M1000 Team Research Expedition Map', 2026)).toBe(false);
  });
});

describe('current map rows', () => {
  test('retired maps go when the mouse is on current ones', () => {
    expect(
      names([row('Halloween Trick Map', 137_277), row('2014 Halloween Map', 120), row('Elite Map (-09.2022)', 3_057)]),
    ).toEqual(['Halloween Trick Map']);
  });

  test('a mouse only on old maps keeps the latest of each', () => {
    expect(
      names([
        row('Naughty 2021 List', 28_823),
        row('Naughty 2022 List', 22_477),
        row('Nice 2019 List', 5_082),
        row('Nice 2022 List', 6_787),
      ]),
    ).toEqual(['Naughty 2022 List', 'Nice 2022 List']);
  });

  test('an older year goes when a newer one is there', () => {
    expect(names([row('Nice 2025 List', 900), row('Nice 2026 List', 300)])).toEqual(['Nice 2026 List']);
  });

  test('a map with few records stays, after the rest', () => {
    // Spore and Bog Beast were each on all 66 recorded Hero Toxic Spill maps; neither should lose it.
    expect(names([row('Toxic Spill Map (Hero)', 66), row('Odd Map', 10), row('Hard Map', 25_824)])).toEqual([
      'Toxic Spill Map (Hero)',
      'Hard Map',
      'Odd Map',
    ]);
  });

  test('a mouse with no maps has none', () => {
    expect(currentMapRows([], 2026)).toEqual([]);
  });
});
