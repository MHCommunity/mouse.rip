import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { buildUpgradeCatalog, progressionPaths, type UpgradeCatalogInput } from '@/lib/upgrade-catalog';
import { getUpgradeCatalog } from '@/lib/upgrade-catalog-data';
import {
  cheapestCost,
  gainOf,
  isCost,
  latestLocation,
  nextLocation,
  nextOnPath,
  pickForType,
  plan,
  plannerSettingsFromParams,
  plannerSettingsToParams,
  rankUpgrades,
  setupAt,
  valueOf,
  type Upgrade,
} from '@/lib/upgrade-planner';

const catalog = buildCatalog(raw as unknown as RawCatchRateData);
const upgrades = getUpgradeCatalog();
const rankOf = (id: string) => upgrades.ranks.find((rank) => rank.id === id)!.order;
const option = (type: string) => upgrades.options.find((entry) => entry.type === type)!;
const none = { weapons: [], bases: [], charms: [] };

const LEGENDARY = rankOf('legendary');
const starter = {
  weapons: ['500_pound_spiked_crusher_weapon', 'mouse_trebuchet_weapon', 'hot_tub_weapon', 'venus_mouse_trap_weapon'],
  bases: ['stone_base', 'wooden_base_with_target'],
  charms: [],
};

/** A tiny game: one shop at Novice and one at Master, an upgrade, and a recipe that rebuilds a trap from its parts. */
function smallInput(): UpgradeCatalogInput {
  const shopItem = (type: string, name: string, gold: number, costs: [string, string, number][] = []) => ({
    type,
    name,
    category: 'weapon',
    gold_cost: gold,
    item_costs: costs.map(([type, name, quantity]) => ({ type, name, quantity })),
    requirements: [],
  });
  return {
    items: [
      { type: 'small_weapon', name: 'Small Trap', classification: 'weapon', parts: { small_parts: 1 } },
      { type: 'big_weapon', name: 'Big Trap', classification: 'weapon', required_title: 'master' },
      { type: 'small_parts', name: 'Small Trap Parts', classification: 'crafting_item' },
      { type: 'screw', name: 'Screw', classification: 'crafting_item' },
      { type: 'gem', name: 'Gem', classification: 'crafting_item' },
    ],
    shops: [
      {
        id: 'meadow',
        name: 'Meadow',
        items: [shopItem('small_weapon', 'Small Trap', 1000), shopItem('screw', 'Screw', 50)],
      },
      {
        id: 'town',
        name: 'Town',
        items: [
          shopItem('big_weapon', 'Big Trap', 9000, [
            ['screw', 'Screw', 4],
            ['gem', 'Gem', 1],
            ['small_parts', 'Small Trap Parts', 1],
          ]),
        ],
      },
      { id: 'mill', name: 'Mill', items: [shopItem('small_weapon', 'Small Trap', 1000)] },
    ],
    recipes: [
      {
        type: 'rebuild_small',
        name: 'Rebuild Small Trap',
        result: { type: 'small_weapon' },
        ingredients: [{ type: 'small_parts', name: 'Small Trap Parts', quantity: 1 }],
      },
    ],
    titles: [
      { id: 'novice', name: 'Novice', order: 1 },
      { id: 'recruit', name: 'Recruit', order: 2 },
      { id: 'master', name: 'Master', order: 6 },
    ],
    locationRanks: new Map([
      ['meadow', 'novice'],
      ['town', 'recruit'],
      ['mill', 'recruit'],
    ]),
    gear: new Set(['small_weapon', 'big_weapon']),
    ranks: [],
    articles: {},
    guide: '',
    shopPlace: (name) => ({ href: '/locations/' + name.toLowerCase() }),
    shopClosed: () => false,
  };
}

describe('the upgrade catalog', () => {
  test('one price at several shops is one way to buy, with each shop and the rank it needs', () => {
    const small = buildUpgradeCatalog(smallInput()).options.find((entry) => entry.type === 'small_weapon')!;
    expect(small.sources).toHaveLength(1);
    expect(small.sources[0].places.map(({ name, rank }) => [name, rank])).toEqual([
      ['Meadow', 1],
      ['Mill', 2],
    ]);
    expect(small.sources[0].rank).toBe(1);
  });

  test('a rebuild recipe is not a way to get a trap', () => {
    const small = buildUpgradeCatalog(smallInput()).options.find((entry) => entry.type === 'small_weapon')!;
    expect(small.sources.every((source) => source.kind === 'shop')).toBe(true);
  });

  test('parts from smashing a trap mean owning that trap; parts a shop sells for gold carry their price', () => {
    const big = buildUpgradeCatalog(smallInput()).options.find((entry) => entry.type === 'big_weapon')!;
    const [source] = big.sources;
    expect(source.needs).toEqual([['small_weapon']]);
    expect(source.parts).toEqual([
      { type: 'screw', name: 'Screw', quantity: 4, gold: 50 },
      { type: 'gem', name: 'Gem', quantity: 1 },
    ]);
    // The item's own rank, Master, is higher than the Town's.
    expect(source.rank).toBe(6);
  });

  test('the real game data has the common upgrades and their prerequisites', () => {
    expect(option('mutated_venus_mouse_trap_weapon').sources[0].needs).toEqual([['venus_mouse_trap_weapon']]);
    // Either Obelisk trap smashes into the Obelisk Parts the A.C.R.O.N.Y.M. takes.
    expect(option('acronym_weapon').sources[0].needs).toEqual([
      ['obelisk_of_incineration_weapon', 'obelisk_of_slumber_weapon'],
    ]);
    // The Chrome Sphynx Wrath is crafted from a kit and a smashed Sphynx Wrath.
    expect(option('chrome_sphynx_weapon').sources[0]).toMatchObject({ kind: 'craft', needs: [['sphynx_weapon']] });
  });

  test('the guide’s tables become paths, with a second option’s steps and repeated steps left optional', () => {
    const typeBySlug = new Map([
      ['a-weapon', 'a_weapon'],
      ['b-weapon', 'b_weapon'],
      ['c-weapon', 'c_weapon'],
      ['d-weapon', 'd_weapon'],
    ]);
    const guide = [
      '## Traps',
      '### Tactical',
      '#### Option 1: Lower cost',
      '| Unlock | Trap |',
      '| --- | --- |',
      '| Master | [A](/items/a-weapon) |',
      '| Master | [B](/items/b-weapon) *Optional* |',
      'Prose that links [D](/items/d-weapon) is not a step.',
      '#### Option 2: Higher catch rate',
      '| Master | [A](/items/a-weapon) |',
      '| Lord | [C](/items/c-weapon) |',
      '#### After either path',
      '| Baron | [D](/items/d-weapon) (instead of something) |',
    ].join('\n');
    expect(progressionPaths(guide, typeBySlug)).toEqual([
      {
        id: 'tactical',
        title: 'Tactical',
        rows: [
          { types: ['a_weapon'], optional: false },
          { types: ['b_weapon'], optional: true },
          { types: ['c_weapon'], optional: true },
          { types: ['d_weapon'], optional: true },
        ],
      },
    ]);
    const ids = upgrades.paths.map((path) => path.id);
    for (const id of ['physical', 'tactical', 'shadow', 'hydro', 'arcane', 'forgotten', 'draconic', 'rift', 'law'])
      expect(ids).toContain(id);
    expect(ids).toContain('standard-bases');
  });
});

describe('what a hunter can buy', () => {
  test('the cheapest way open to their rank, using gear they own', () => {
    const cost = cheapestCost(option('mutated_venus_mouse_trap_weapon'), LEGENDARY, starter);
    expect(isCost(cost) && cost.found.map((part) => part.name)).toEqual(['Radioactive Sludge']);
    // Only the shops their rank reaches are listed.
    if (isCost(cost)) for (const place of cost.places) expect(place.rank).toBeLessThanOrEqual(LEGENDARY);
  });

  test('says what stands in the way: a rank, gear to own first, or owning it already', () => {
    expect(cheapestCost(option('mutated_venus_mouse_trap_weapon'), LEGENDARY, none)).toEqual({
      reason: 'needs',
      needs: [['venus_mouse_trap_weapon']],
    });
    expect(cheapestCost(option('sphynx_weapon'), LEGENDARY, starter)).toMatchObject({ reason: 'rank' });
    expect(cheapestCost(option('venus_mouse_trap_weapon'), LEGENDARY, starter)).toEqual({ reason: 'owned' });
  });
});

describe('ranking upgrades', () => {
  const where = setupAt(catalog, 'ss_huntington_ii', true);
  const result = plan(catalog, upgrades, {
    rank: LEGENDARY,
    gold: 600_000,
    owned: starter,
    setup: where,
    next: setupAt(catalog, nextLocation(upgrades, LEGENDARY)!.id, true),
  });

  test('the hunter’s best pair is the starting point, and every item is measured against it', () => {
    expect(result.here.best).toMatchObject({ weapon: 'venus_mouse_trap_weapon', base: 'stone_base' });
    for (const upgrade of result.upgrades) {
      if (upgrade.here) expect(upgrade.here.after).toBeGreaterThanOrEqual(upgrade.here.before);
    }
  });

  test('items bought with gold come by catch rate for the gold; the rest by gain, apart', () => {
    const { gold, items } = rankUpgrades(result.upgrades, 'value');
    expect(gold.length).toBeGreaterThan(3);
    for (let i = 1; i < gold.length; i++) expect(valueOf(gold[i - 1])).toBeGreaterThanOrEqual(valueOf(gold[i]));
    for (const upgrade of items) expect(upgrade.cost.gold).toBe(0);
    for (let i = 1; i < items.length; i++)
      expect(gainOf(items[i - 1].here)).toBeGreaterThanOrEqual(gainOf(items[i].here));
    const byGain = rankUpgrades(result.upgrades, 'gain').gold;
    for (let i = 1; i < byGain.length; i++)
      expect(gainOf(byGain[i - 1].here)).toBeGreaterThanOrEqual(gainOf(byGain[i].here));
  });

  test('gold beyond the hunter’s is marked, and nothing they own or can’t buy is listed', () => {
    for (const upgrade of result.upgrades) {
      expect(upgrade.affordable).toBe(upgrade.cost.gold <= 600_000);
      expect(starter.weapons).not.toContain(upgrade.option.type);
      expect(upgrade.option.rank).toBeLessThanOrEqual(LEGENDARY);
    }
    expect(result.blocked.get('sphynx_weapon')).toMatchObject({ reason: 'rank' });
  });

  test('a power type’s pick is the guide’s next step, or the best value of that type', () => {
    const physical = upgrades.paths.find((path) => path.id === 'physical');
    const pick = pickForType(result, 'weapon', 'physical', physical, starter);
    // The guide starts Physical at the Mouse Hot Tub, which the hunter owns, then the Swiss Army Mouse Trap.
    expect(pick.path?.type).toBe('swiss_army_mouse_trap_weapon');
    expect(pick.path?.upgrade?.affordable).toBe(true);
    expect(pick.best?.item.powerType).toBe('physical');
    const draconic = pickForType(
      result,
      'weapon',
      'draconic',
      upgrades.paths.find((path) => path.id === 'draconic'),
      starter,
    );
    expect(draconic.best).toBeUndefined();
    expect(draconic.path?.blocked).toMatchObject({ reason: 'rank' });
  });

  test('with no gear owned, nothing has a catch rate, and the picks fall back to power for the gold', () => {
    const empty = plan(catalog, upgrades, { rank: LEGENDARY, owned: none, setup: where });
    expect(empty.here.best).toBeUndefined();
    expect(rankUpgrades(empty.upgrades, 'value').gold).toEqual([]);
    const pick = pickForType(empty, 'weapon', 'hydro', undefined, none);
    expect(pick.best?.power).toBeGreaterThan(0);
  });
});

describe('the guide’s next step', () => {
  const path = {
    id: 'test',
    title: 'Test',
    rows: [
      { types: ['a'], optional: false },
      { types: ['b'], optional: true },
      { types: ['free'], optional: false },
      { types: ['c', 'd'], optional: false },
      { types: ['e'], optional: false },
    ],
  };
  const offered = (type: string) => type !== 'free';
  const owning = (weapons: string[]) => ({ weapons, bases: [], charms: [] });

  test('comes after the furthest step owned, skipping optional steps and items no shop sells', () => {
    expect(nextOnPath(path, owning([]), offered)).toEqual({ type: 'a', row: 0 });
    expect(nextOnPath(path, owning(['a']), offered)).toEqual({ type: 'c', row: 3 });
    // Owning a later step means the earlier ones were skipped on purpose.
    expect(nextOnPath(path, owning(['d']), offered)).toEqual({ type: 'e', row: 4 });
    expect(nextOnPath(path, owning(['e']), offered)).toBeUndefined();
  });
});

describe('ranks and locations', () => {
  test('the next location is the first one a higher rank opens', () => {
    expect(nextLocation(upgrades, rankOf('novice'))).toEqual({ id: 'town_of_gnawnia', rank: 'Recruit' });
    expect(latestLocation(upgrades, rankOf('novice'))).toBe('meadow');
    expect(nextLocation(upgrades, Math.max(...upgrades.ranks.map((rank) => rank.order)))).toBeUndefined();
  });
});

test('the planner’s link round-trips its settings and ignores what it can’t read', () => {
  const settings = plannerSettingsFromParams(
    new URLSearchParams('rank=legendary&gold=1200000&location=meadow&cheese=brie_cheese&gs=0&sort=gain&all=1'),
  );
  expect(settings).toMatchObject({ rank: 'legendary', gold: 1_200_000, sort: 'gain', overBudget: true });
  expect(settings.setup).toMatchObject({ location: 'meadow', cheese: 'brie_cheese', goldenShield: false });
  expect(plannerSettingsFromParams(plannerSettingsToParams(settings))).toEqual(settings);
  expect(plannerSettingsFromParams(new URLSearchParams('gold=-5')).gold).toBeUndefined();
  expect(plannerSettingsFromParams(new URLSearchParams('gold=lots')).gold).toBeUndefined();
});

test('an upgrade with no gold cost has no value for the gold', () => {
  const free = { cost: { gold: 0 }, here: { before: 0.5, after: 0.6 } } as Upgrade;
  expect(valueOf(free)).toBe(0);
  const paid = { cost: { gold: 500_000 }, here: { before: 0.5, after: 0.6 } } as Upgrade;
  expect(valueOf(paid)).toBeCloseTo(20);
});
