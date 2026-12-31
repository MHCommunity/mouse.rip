import { describe, expect, test } from 'bun:test';

import { getGameItemBySlug } from '@/lib/game-data';
import { getLocationForEnvironment } from '@/lib/site-data';
import {
  GOLEM_DATA,
  GOLEM_LOCATIONS,
  HAILSTONE,
  SHARD,
  affordableLevel,
  batchHaul,
  auraHours,
  forgeCost,
  golemHaul,
  golemItems,
  golemsFor,
  golemsFromParts,
  levelBonus,
  levelStats,
  locationsWithItem,
  partsShort,
  rewardTrack,
  shieldBreak,
  snowCost,
  upgradeCost,
} from '@/lib/golem-planner';

const location = (name: string) => GOLEM_LOCATIONS.find((row) => row.name === name)!;

describe('golem reward data', () => {
  test('matches the MHWiki tables it was built from', () => {
    expect(GOLEM_DATA.levels).toHaveLength(30);
    expect(GOLEM_DATA.rewardTrack.map((row) => row.golems)).toEqual([1, 3, 6, 10, 15, 25, 35, 50, 70, 100]);
    expect(GOLEM_LOCATIONS).toHaveLength(70);
    expect(location('Meadow').area.map((reward) => [reward.name, reward.quantity])).toEqual([
      ['Brie Cheese', 20],
      ['Gold', 1250],
      ['Swiss Cheese', 40],
    ]);
  });

  test('every reward is a real item and every location has a page', () => {
    const rewards = [
      ...GOLEM_DATA.levels.flatMap((row) => row.bonus),
      ...GOLEM_DATA.rewardTrack.flatMap((row) => row.rewards),
      ...GOLEM_LOCATIONS.flatMap((row) => [...row.area, ...row.hat, ...row.scarf]),
    ];
    expect(rewards.filter((reward) => !getGameItemBySlug(reward.type.replaceAll('_', '-')))).toEqual([]);
    expect(GOLEM_LOCATIONS.filter((row) => getLocationForEnvironment(row.id)?.id !== row.slug)).toEqual([]);
    expect(location('Prickly Plains').slug).toBe('prickly-plains');
    expect(getGameItemBySlug(HAILSTONE.type.replaceAll('_', '-'))?.name).toBe(HAILSTONE.name);
    expect(getGameItemBySlug(SHARD.type.replaceAll('_', '-'))?.name).toBe(SHARD.name);
  });

  test('a slot with one entry is the only kind the preview calls guaranteed', () => {
    for (const row of GOLEM_LOCATIONS) {
      for (const slot of [row.area, row.hat, row.scarf]) {
        for (const reward of slot) {
          if (reward.rarity === 'Guaranteed') expect(slot).toHaveLength(1);
        }
      }
    }
  });
});

describe('golem levels', () => {
  test('reads the table, then follows the formula past level 30', () => {
    expect(levelStats(1)).toMatchObject({ cost: 0, hailstone: 1, shards: 1 });
    expect(levelStats(10)).toMatchObject({ cost: 100, hailstone: 5, shards: 10 });
    expect(levelStats(30)).toMatchObject({ cost: 2700, hailstone: 5, shards: 30 });
    expect(levelStats(31)).toEqual({ level: 31, cost: 2883, hailstone: 5, shards: 31, bonus: [] });
    // Out-of-range levels are held to 1 and the maximum.
    expect(levelStats(0).level).toBe(1);
    expect(levelStats(1000).level).toBe(100);
  });

  test('a golem brings back every bonus unlocked at or below its level', () => {
    expect(levelBonus(1)).toEqual([]);
    expect(levelBonus(5).map((reward) => reward.name)).toEqual(['Snowball Charm', 'Throwable Snowball']);
    expect(levelBonus(40).map((reward) => [reward.name, reward.quantity])).toEqual([
      ['Snowball Charm', 5],
      ['Throwable Snowball', 4],
      ['SUPER|brie+', 3],
      ['Festive Ultimate Lucky Power Charm', 2],
      ['Floating Reindeer Crate', 1],
    ]);
  });

  test('adds up the upgrade cost between levels', () => {
    expect(upgradeCost(1, 1)).toBe(0);
    expect(upgradeCost(1, 2)).toBe(1);
    expect(upgradeCost(1, 10)).toBe(1 + 3 + 5 + 10 + 15 + 25 + 40 + 65 + 100);
    expect(upgradeCost(10, 12)).toBe(150 + 210);
    expect(upgradeCost(30, 31)).toBe(2883);
    expect(upgradeCost(12, 10)).toBe(0);
  });

  test('finds the highest level a stock of shards reaches', () => {
    expect(affordableLevel(1, 0)).toEqual({ level: 1, spent: 0 });
    expect(affordableLevel(1, 8)).toEqual({ level: 3, spent: 4 });
    expect(affordableLevel(1, 264)).toEqual({ level: 10, spent: 264 });
    expect(affordableLevel(10, 149)).toEqual({ level: 10, spent: 0 });
  });
});

describe('building golems', () => {
  test('counts golems from parts and the parts still missing', () => {
    expect(golemsFromParts({ heads: 3, torsos: 5, limbs: 13 })).toBe(3);
    expect(golemsFromParts({ heads: 0, torsos: 5, limbs: 40 })).toBe(0);
    expect(partsShort(5, { heads: 3, torsos: 5, limbs: 13 })).toEqual({ heads: 2, torsos: 0, limbs: 7 });
  });

  test('forge hunts are the slowest forge, and every running forge burns cinnamon', () => {
    // One golem: 12 hunts for the head and torso, 24 for four limbs.
    expect(forgeCost({ heads: 1, torsos: 1, limbs: 4 })).toEqual({ hunts: 24, cinnamon: 48 });
    expect(forgeCost({ heads: 1, torsos: 1, limbs: 4 }, true)).toEqual({ hunts: 12, cinnamon: 24 });
    expect(forgeCost({ heads: 0, torsos: 0, limbs: 1 }, true)).toEqual({ hunts: 3, cinnamon: 3 });
  });

  test('prices parts in Animated Snow', () => {
    expect(snowCost({ heads: 1, torsos: 1, limbs: 4 })).toBe(80);
  });
});

describe('golem haul', () => {
  test('a single-entry slot is guaranteed; a choice of entries only counts toward the most', () => {
    const haul = golemHaul(location('Meadow'), 10, { hat: true, scarf: true });
    const line = (name: string) => haul.find((row) => row.name === name)!;
    expect(line('Hailstone')).toMatchObject({ guaranteed: 5, upTo: 5 });
    expect(line('Reinforced Ice Shard')).toMatchObject({ guaranteed: 10, upTo: 10 });
    // 3 from the level 6 bonus, 3 hat slots of 10, and a scarf slot of 15.
    expect(line('SUPER|brie+')).toMatchObject({ guaranteed: 3 + 30 + 15, upTo: 48 });
    // Ten Area Loot slots pick from Brie, Gold, and Swiss.
    expect(line('Brie Cheese')).toMatchObject({ guaranteed: 0, upTo: 200 });
    expect(line('Brie Cheese').parts).toEqual([
      { slot: 'area', quantity: 20, slots: 10, choices: 3, rarity: 'Uncommon' },
    ]);
  });

  test('the hat and scarf slots only count when worn', () => {
    const haul = golemHaul(location('Meadow'), 1);
    expect(haul.find((row) => row.name === 'SUPER|brie+')).toBeUndefined();
    expect(haul.map((row) => row.name)).toEqual([
      'Hailstone',
      'Reinforced Ice Shard',
      'Brie Cheese',
      'Gold',
      'Swiss Cheese',
    ]);
  });

  test('counts golems for a goal', () => {
    expect(golemsFor(100, 15)).toBe(7);
    expect(golemsFor(0, 15)).toBe(0);
    expect(golemsFor(10, 0)).toBeUndefined();
  });

  test('finds where an item comes from', () => {
    const timesplit = locationsWithItem('temporal_rune_stat_item');
    expect(timesplit.map((row) => row.location.name)).toContain('Bristle Woods Rift');
    const scarf = timesplit
      .find((row) => row.location.name === 'Bristle Woods Rift')!
      .slots.find((slot) => slot.slot === 'scarf');
    expect(scarf).toMatchObject({ quantity: 1, slots: 1, choices: 1 });
    expect(golemItems().length).toBeGreaterThan(300);
    expect(golemItems()[0].name <= golemItems()[1].name).toBe(true);
  });
});

describe('reward track, shield, and aura', () => {
  test('marks milestones claimed, reached by this batch, or still ahead', () => {
    const track = rewardTrack(10, 5);
    expect(track.slice(3, 6).map((row) => [row.golems, row.status, row.golemsToGo])).toEqual([
      [10, 'claimed', 0],
      [15, 'reached', 5],
      [25, 'ahead', 15],
    ]);
  });

  test('works out the hunts and Hailstone to break the shield', () => {
    expect(shieldBreak(3)).toEqual({ hunts: 12, hailstone: 36 });
    expect(shieldBreak(3, true)).toEqual({ hunts: 9, hailstone: 27 });
    expect(shieldBreak(1, true)).toEqual({ hunts: 18, hailstone: 18 });
    expect(shieldBreak(2, true)).toEqual({ hunts: 12, hailstone: 24 });
  });

  test('adds up Winter Aura hours, more for golems in hats', () => {
    expect(auraHours(4, 1)).toBe(10 + 3 * 5);
    expect(auraHours(2, 5)).toBe(20);
  });
});

describe('a batch of golems', () => {
  test('counts hat and scarf slots only on the golems that wear them', () => {
    const haul = batchHaul(location('Meadow'), 6, 4, 1, 9);
    const line = (name: string) => haul.find((row) => row.name === name)!;
    expect(line('Hailstone')).toMatchObject({ guaranteed: 12, upTo: 12 });
    // Four golems at level 6 bring 3 each; one hat adds 30; the scarves are held to the four golems.
    expect(line('SUPER|brie+')).toMatchObject({ guaranteed: 4 * 3 + 30 + 4 * 15, golems: [4, 1, 4] });
    expect(line('Gold')).toMatchObject({ guaranteed: 0, upTo: 1250 * 6 * 4 });
  });

  test('a batch of none brings back nothing', () => {
    expect(batchHaul(location('Meadow'), 3, 0, 2, 2).every((row) => row.upTo === 0)).toBe(true);
  });
});

describe('Markdown version', () => {
  test('lists every level, milestone, and location, with escaped cells', async () => {
    const { golemPlannerMarkdown } = await import('@/lib/golem-planner-markdown');
    const markdown = golemPlannerMarkdown();
    expect(markdown).toContain('## Rewards by location');
    expect(markdown).toContain('[Bristle Woods Rift](/locations/bristle-woods-rift)');
    expect(markdown).toContain('SUPER\\|brie+');
    expect(markdown).toContain('| 100 | 1 Golem Gift Box, 50 Festive Jingle Bell |');
    expect(markdown).not.toContain('·');
  });
});
