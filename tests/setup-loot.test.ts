import { describe, expect, test } from 'bun:test';

import { poolSetupLoot } from '@/lib/setup-loot';
import type { SetupLoot } from '@/types';
import { buildSetupLoot } from '../scripts/update-data.js';

const setup = (charm: string | null, catches: number, perCatch: number, chance: number): SetupLoot => ({
  stage: 'Training Grounds',
  mhct_stage: 'Outside',
  cheese: 'brie_string_cheese',
  charm,
  catches,
  loot: { combat_energy_stat_item: { per_catch: perCatch, chance } },
});

describe('poolSetupLoot', () => {
  const everyCharm = setup(null, 1000, 4, 0.8);
  // 200 of those catches had an Enerchi Charm: every one dropped, 9 a catch.
  const enerchiCharm = setup('rift_furoma_energy_trinket', 200, 9, 1);
  const noCharm = setup('-', 500, 3, 0.75);

  test('pools the every-charm rows, weighted by catches', () => {
    const other = { ...everyCharm, cheese: 'maki_string_cheese', catches: 3000, loot: {} };
    const pooled = poolSetupLoot([everyCharm, other], () => true);
    expect(pooled.catches).toBe(4000);
    expect(pooled.loot.combat_energy_stat_item.per_catch).toBeCloseTo(1, 9);
  });

  test('takes out the catches with the charms it leaves out', () => {
    const pooled = poolSetupLoot(
      [everyCharm, enerchiCharm, noCharm],
      () => true,
      new Set(['rift_furoma_energy_trinket']),
    );
    expect(pooled.catches).toBe(800);
    expect(pooled.loot.combat_energy_stat_item.per_catch).toBeCloseTo((4000 - 1800) / 800, 9);
    expect(pooled.loot.combat_energy_stat_item.chance).toBeCloseTo((800 - 200) / 800, 9);
  });

  test("ignores single-charm rows it isn't told to leave out, and setups it doesn't match", () => {
    const pooled = poolSetupLoot([everyCharm, noCharm], (row) => row.cheese === 'brie_string_cheese');
    expect(pooled.catches).toBe(1000);
    expect(poolSetupLoot([everyCharm], () => false)).toEqual({ catches: 0, loot: {} });
  });
});

describe('buildSetupLoot', () => {
  const items = [
    { id: 2092, type: 'combat_energy_stat_item' },
    { id: 2459, type: 'cursed_gold_stat_item' },
  ];
  const apiSetup = {
    stage: 'Training Grounds',
    mhct_stage: 'Outside',
    cheese: 'brie_string_cheese',
    cheese_name: 'Brie String Cheese',
    charm: null,
    charm_name: null,
    catches: 24761,
    loot: [
      {
        item_id: 2092,
        item_name: 'Enerchi',
        drop_likelihood: 79.38,
        drops_per_catch: 3.449,
        avg_qty: 4.34,
        min: 3,
        max: 50,
      },
      {
        item_id: 2459,
        item_name: 'Cursed Gold',
        drop_likelihood: 0.13,
        drops_per_catch: 3.4348,
        avg_qty: 2657,
        min: 800,
        max: 12000,
      },
    ],
  };

  test('keeps only the items each calculator uses, by type, with the drop chance as a share', async () => {
    const result = await buildSetupLoot(items, async () => ({
      data_through: '2026-11-29',
      setups: [apiSetup],
      mice: [],
    }));
    expect((result as Record<string, unknown>).rift_furoma).toEqual({
      data_through: '2026-11-29',
      setups: [
        {
          stage: 'Training Grounds',
          mhct_stage: 'Outside',
          cheese: 'brie_string_cheese',
          charm: null,
          catches: 24761,
          loot: { combat_energy_stat_item: { per_catch: 3.449, chance: 0.7938 } },
        },
      ],
    });
  });

  test('fails when a location has no setups, so the last snapshot is kept', async () => {
    await expect(buildSetupLoot(items, async () => ({ setups: [] }))).rejects.toThrow('has no setups');
    await expect(buildSetupLoot(items, async () => ({}))).rejects.toThrow();
  });
});
