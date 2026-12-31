import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import lootFile from '@/data/generated/beanstalk-loot.json';
import shops from '@/data/generated/shops.json';
import {
  ANCIENT_RELIC,
  CONDENSED_CREATIVITY,
  FABLED_FERTILIZER,
  GOLDEN_GOOSE,
  GOLDEN_GOOSE_EGG,
  GOLDEN_HARP_STRING,
  LAVISH_LAPIS_BEAN,
  MAGIC_BEAN,
  MAGIC_ESSENCE,
  ROYAL_RUBY_BEAN,
  itemNameFor,
} from '@/lib/beanstalk-items';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import type { SetupLoot } from '@/types';
import {
  FLOOR_RULES,
  bossHunts,
  beanstalkZone,
  castleRun,
  cheeseCost,
  harpStrings,
  huntsPerRoom,
  lootMultiplier,
  naturalRooms,
  netLoot,
  noise,
  noisePerHunt,
  planRun,
  roomFor,
  runsFor,
  tallVineRoutes,
  type Extras,
  type Recipes,
  type Settings,
} from '@/app/bountiful-beanstalk-calculator/calc';
import { beanstalkData, beanstalkLoot, beanstalkRecipes, eggPrices } from '@/app/bountiful-beanstalk-calculator/data';
import { areaOdds } from '@/app/bountiful-beanstalk-calculator/odds';
import { EMPTY_SAVED, parseEntries } from '@/app/bountiful-beanstalk-calculator/calculator';
import { bountifulBeanstalkCalculate, bountifulBeanstalkMarkdown } from '@/lib/beanstalk-markdown';

const NO_EXTRAS: Extras = { mice: {}, boss: {} };
const plain = (changes: Partial<Settings> = {}): Settings => ({
  quality: 'standard',
  cheese: 'gouda_cheese',
  condensedCreativity: false,
  feather: 'none',
  ...changes,
});

const RECIPES: Recipes = {
  beanster_cheese: {
    plain: { gold: 6000, items: { [MAGIC_BEAN]: 2 }, pieces: 1 },
    essence: { gold: 0, items: { [MAGIC_BEAN]: 2, [MAGIC_ESSENCE]: 1 }, pieces: 2 },
  },
  lavish_beanster_cheese: {
    plain: { gold: 8000, items: { [LAVISH_LAPIS_BEAN]: 16, beanster_cheese: 4 }, pieces: 1 },
  },
  royal_beanster_cheese: {
    plain: { gold: 32000, items: { [ROYAL_RUBY_BEAN]: 128, lavish_beanster_cheese: 8 }, pieces: 1 },
  },
};

describe('loot multiplier and noise', () => {
  test('multiplies room quality, cheese, embellishment, and Condensed Creativity', () => {
    expect(lootMultiplier(plain())).toBe(1);
    expect(lootMultiplier(plain({ quality: 'super', cheese: 'beanster_cheese' }))).toBe(4);
    expect(lootMultiplier(plain({ quality: 'extreme', cheese: 'lavish_beanster_cheese' }))).toBe(16);
    expect(lootMultiplier(plain({ quality: 'ultimate', cheese: 'royal_beanster_cheese' }))).toBe(128);
    // MHCT's biggest Royal drop is 1,024: 128 × 2 (chase) × 4 (feather with the Golden Quill).
    expect(lootMultiplier(plain({ quality: 'ultimate', cheese: 'royal_beanster_cheese', feather: 'quill' })) * 2).toBe(
      1024,
    );
    expect(lootMultiplier(plain({ quality: 'ultimate', condensedCreativity: true, feather: 'feather' }))).toBe(32);
  });

  test('a catch makes the loot multiplier in noise and a miss only the part that always applies', () => {
    expect(noise(plain({ quality: 'super', cheese: 'royal_beanster_cheese', feather: 'feather' }))).toEqual({
      catch: 64,
      miss: 4,
    });
    // Leaping Lavish makes the same noise either way, unless Condensed Creativity doubles the catch.
    expect(noise(plain({ cheese: 'leaping_lavish_beanster_cheese' }))).toEqual({ catch: 4, miss: 4 });
    expect(noise(plain({ cheese: 'leaping_lavish_beanster_cheese', condensedCreativity: true }))).toEqual({
      catch: 8,
      miss: 4,
    });
    expect(noisePerHunt({ catch: 0.75, attracted: 1 }, plain({ cheese: 'beanster_cheese' }))).toBeCloseTo(1.75);
    expect(noisePerHunt({ catch: 1.5, attracted: 1 }, plain())).toBe(1);
  });

  test('Leaping Lavish crosses a room in 4 hunts', () => {
    expect(huntsPerRoom('leaping_lavish_beanster_cheese')).toBe(4);
    expect(huntsPerRoom('lavish_beanster_cheese')).toBe(20);
  });
});

describe('rooms and harp strings', () => {
  test('the giant wakes after the first room that ends with a full meter', () => {
    expect(naturalRooms(20, 200)).toBe(10);
    expect(naturalRooms(21, 200)).toBe(10);
    expect(naturalRooms(19.9, 200)).toBe(11);
    expect(naturalRooms(5000, 300)).toBe(1);
    expect(naturalRooms(0, 300)).toBe(Infinity);
  });

  test('staying longer lowers the meter, and leaving sooner raises it', () => {
    expect(harpStrings(9, 20, 200)).toEqual({ down: 0, up: 20 });
    expect(harpStrings(10, 20, 200)).toEqual({ down: 0, up: 0 });
    expect(harpStrings(2, 150, 200)).toEqual({ down: 0, up: 0 });
    // Three rooms of 150: the first two make 300, of which 101 have to come off to stay under 200.
    expect(harpStrings(3, 150, 200)).toEqual({ down: 101, up: 0 });
    expect(harpStrings(1, 50, 400)).toEqual({ down: 0, up: 350 });
  });

  test('a boss takes one hunt over the share of hunts that catch it', () => {
    expect(bossHunts({ attraction: 1, catchRate: 0.5 })).toBe(2);
    expect(bossHunts({ attraction: 0.9, catchRate: 1 })).toBeCloseTo(1.111, 3);
    expect(bossHunts({ attraction: 1, catchRate: 0 })).toBe(Infinity);
  });
});

describe('a castle run', () => {
  const run = castleRun({
    ...plain({ cheese: 'beanster_cheese' }),
    floor: 'dungeon',
    room: 'lapis',
    rooms: 0,
    odds: { catch: 1, attracted: 1 },
    boss: { attraction: 1, catchRate: 1 },
    extras: { mice: { beanster_cheese: { [ANCIENT_RELIC]: 0.01 } }, boss: { [CONDENSED_CREATIVITY]: 1 } },
    mystery: {},
  });

  test('counts rooms, the chase, and the giant', () => {
    // Every catch makes 2 noise: 40 a room, so 5 rooms fill the Dungeon's 200.
    expect(run.noisePerHunt).toBe(2);
    expect(run.rooms).toBe(5);
    expect(run.hunts).toEqual({ rooms: 100, chase: 19, boss: 1, total: 120 });
    expect(run.catches).toBe(120);
    expect(run.cheese).toBe(120);
  });

  test('doubles the chase and the giant and adds the fixed and random loot', () => {
    // 100 room catches × 2, then 19 chase catches and the giant × 4.
    expect(run.loot[LAVISH_LAPIS_BEAN]).toBe(200 + 19 * 4 + 4);
    expect(run.loot[MAGIC_BEAN]).toBe(20);
    expect(run.loot[FABLED_FERTILIZER]).toBe(5);
    expect(run.loot[CONDENSED_CREATIVITY]).toBe(1);
    expect(run.loot[ANCIENT_RELIC]).toBeCloseTo(1.19);
    expect(run.vineCost).toBe(1);
  });

  test('spreads a Mystery room over its items', () => {
    const mystery = castleRun({
      ...plain(),
      floor: 'ballroom',
      room: 'mystery',
      rooms: 1,
      odds: { catch: 1, attracted: 1 },
      boss: { attraction: 1, catchRate: 1 },
      extras: NO_EXTRAS,
      mystery: { [GOLDEN_HARP_STRING]: 0.3, [ROYAL_RUBY_BEAN]: 0.1 },
    });
    // 20 room catches + 19 × 2 chase + 2 for the giant = 60 items, three quarters of them harps.
    expect(mystery.loot[GOLDEN_HARP_STRING]).toBeCloseTo(45);
    expect(mystery.loot[ROYAL_RUBY_BEAN]).toBeCloseTo(15);
    // Waking the Ballroom giant after one room of 20 noise takes 380 strings played loudly.
    expect(mystery.harp).toEqual({ down: 0, up: 380 });
  });

  test('Leaping Lavish rooms are 4 hunts, and the chase is not', () => {
    const leap = castleRun({
      ...plain({ cheese: 'leaping_lavish_beanster_cheese', quality: 'ultimate' }),
      floor: 'great_hall',
      room: 'egg',
      rooms: 0,
      odds: { catch: 0.5, attracted: 1 },
      boss: { attraction: 1, catchRate: 0.25 },
      extras: NO_EXTRAS,
      mystery: {},
    });
    // 32 noise a hunt, 128 a room: 3 rooms fill 300.
    expect(leap.rooms).toBe(3);
    expect(leap.hunts).toEqual({ rooms: 12, chase: 19, boss: 4, total: 35 });
    expect(leap.loot[GOLDEN_GOOSE_EGG]).toBeCloseTo(1000 + 32 * (6 + 2 * 9.5 + 2));
  });

  test('an uncatchable giant never ends the run', () => {
    const stuck = castleRun({
      ...plain(),
      floor: 'dungeon',
      room: 'magic',
      rooms: 0,
      odds: { catch: 0.5, attracted: 1 },
      boss: { attraction: 1, catchRate: 0 },
      extras: NO_EXTRAS,
      mystery: {},
    });
    expect(stuck.hunts.total).toBe(Infinity);
  });
});

describe('a Beanstalk zone', () => {
  test('19 hunts then Vinneus, with the zone multiplier on every catch', () => {
    const zone = beanstalkZone({
      quality: 'ultimate',
      cheese: 'gouda_cheese',
      condensedCreativity: true,
      odds: { catch: 0.5, attracted: 0.9 },
      boss: { attraction: 0.9, catchRate: 0.5 },
      extras: { mice: { gouda_cheese: { [CONDENSED_CREATIVITY]: 0.1 } }, boss: {} },
    });
    expect(zone.hunts.rooms).toBe(19);
    expect(zone.hunts.boss).toBeCloseTo(1 / 0.45);
    expect(zone.loot[MAGIC_BEAN]).toBeCloseTo(16 * (9.5 + 1) + 20);
    expect(zone.loot[FABLED_FERTILIZER]).toBe(1);
    expect(zone.loot[CONDENSED_CREATIVITY]).toBeCloseTo(0.95);
    expect(zone.cheese).toBeCloseTo(19 * 0.9 + 2);
    expect(zone.vineCost).toBe(0);
  });
});

describe('cheese costs and goals', () => {
  test('crafts each Beanster cheese down to beans and gold', () => {
    expect(cheeseCost('beanster_cheese', 10, RECIPES, false)).toEqual({ gold: 60_000, [MAGIC_BEAN]: 20 });
    expect(cheeseCost('beanster_cheese', 10, RECIPES, true)).toEqual({ [MAGIC_BEAN]: 10, [MAGIC_ESSENCE]: 5 });
    expect(cheeseCost('royal_beanster_cheese', 1, RECIPES, false)).toEqual({
      gold: 32_000 + 8 * 8000 + 32 * 6000,
      [ROYAL_RUBY_BEAN]: 128,
      [LAVISH_LAPIS_BEAN]: 128,
      [MAGIC_BEAN]: 64,
    });
    expect(cheeseCost('super_brie_cheese', 10, RECIPES, false)).toEqual({});
  });

  test('net loot takes off the cheese and the vine', () => {
    const run = castleRun({
      ...plain({ cheese: 'beanster_cheese' }),
      floor: 'ballroom',
      room: 'ruby',
      rooms: 0,
      odds: { catch: 1, attracted: 1 },
      boss: { attraction: 1, catchRate: 1 },
      extras: NO_EXTRAS,
      mystery: {},
    });
    const net = netLoot(run, cheeseCost('beanster_cheese', run.cheese, RECIPES, false));
    expect(net[FABLED_FERTILIZER]).toBe(8);
    expect(net[MAGIC_BEAN]).toBe(40 - 2 * run.cheese);
    expect(net.gold).toBeUndefined();
  });

  test('whole runs to a goal', () => {
    expect(runsFor(100, 0, 8, 50)).toEqual({ runs: 13, hunts: 650, done: false });
    expect(runsFor(100, 96, 4, 10)).toEqual({ runs: 1, hunts: 10, done: false });
    expect(runsFor(100, 120, 4, 10)).toEqual({ runs: 0, hunts: 0, done: true });
    expect(runsFor(100, 0, -88, 41)).toEqual({ runs: undefined, hunts: undefined, done: false, stalled: true });
  });

  test('Tall Vine routes count each trip after its own vine', () => {
    const plan = (area: 'beanstalk' | 'dungeon') =>
      planRun({
        ...plain(),
        area,
        room: 'magic',
        rooms: 0,
        essence: false,
        odds: { catch: 1, attracted: 1 },
        boss: { attraction: 1, catchRate: 1 },
        loot: { extras: { beanstalk: NO_EXTRAS, dungeon: NO_EXTRAS } as never, mystery: {} },
        recipes: RECIPES,
      });
    const [beanstalk, dungeon] = tallVineRoutes(40, [
      { area: 'beanstalk', plan: plan('beanstalk') },
      { area: 'dungeon', plan: plan('dungeon') },
    ]);
    expect(beanstalk.perRun).toBe(1);
    expect(beanstalk.progress).toEqual({ runs: 60, hunts: 1200, done: false });
    expect(dungeon.perRun).toBe(4);
    expect(dungeon.progress.runs).toBe(15);
  });

  test('a floor without the room asked for uses its first room', () => {
    expect(roomFor('great_hall', 'harp')).toBe('egg');
    expect(roomFor('ballroom', 'harp')).toBe('harp');
    expect(roomFor('dungeon', 'egg')).toBe('magic');
  });
});

describe('MHCT and shop data', () => {
  const loot = beanstalkLoot(lootFile as { data_through: string; setups: SetupLoot[] });

  test('splits Mystery rooms across the five room items', () => {
    for (const floor of ['dungeon', 'ballroom'] as const) {
      const shares = loot.mystery[floor]!;
      const total = Object.values(shares).reduce((sum, share) => sum + share, 0);
      expect(total).toBeGreaterThan(0.95);
      expect(total).toBeLessThan(1.05);
    }
    expect(loot.mystery.great_hall).toBeUndefined();
  });

  test('has the giants’ random loot', () => {
    const king = loot.extras.great_hall.boss;
    expect(king[FABLED_FERTILIZER]).toBeGreaterThan(5);
    expect(king[FABLED_FERTILIZER]).toBeLessThan(30);
    expect(king[GOLDEN_GOOSE]).toBeGreaterThan(0);
    // The King's Ancient Relic is in the fixed loot, so it isn't counted twice.
    expect(king[ANCIENT_RELIC]).toBeUndefined();
    expect(loot.extras.dungeon.boss[FABLED_FERTILIZER]).toBeUndefined();
    expect(loot.extras.beanstalk.boss[CONDENSED_CREATIVITY]).toBeGreaterThan(0.5);
    expect(FLOOR_RULES.great_hall.giantLoot[ANCIENT_RELIC]).toBe(1);
  });

  test('reads the Cheese Shoppe recipes', () => {
    const recipes = beanstalkRecipes(shops);
    expect(recipes.beanster_cheese.plain).toEqual({ gold: 6000, items: { [MAGIC_BEAN]: 2 }, pieces: 1 });
    expect(recipes.royal_beanster_cheese.essence?.pieces).toBe(2);
    expect(recipes.leaping_lavish_beanster_cheese.plain?.items).toEqual({
      lavish_beanster_cheese: 2,
      [GOLDEN_HARP_STRING]: 64,
    });
    expect(recipes.gouda_cheese.plain?.gold).toBeGreaterThan(0);
    expect(eggPrices(shops).find((price) => price.type === GOLDEN_GOOSE)?.costs).toEqual([
      { type: GOLDEN_GOOSE_EGG, quantity: 60_000 },
    ]);
  });

  test('names items for a count', () => {
    expect(itemNameFor(GOLDEN_GOOSE, 3)).toBe('Golden Geese');
    expect(itemNameFor(GOLDEN_GOOSE_EGG, 2)).toBe('Golden Goose Eggs');
    expect(itemNameFor(FABLED_FERTILIZER, 100)).toBe('Fabled Fertilizer');
    expect(itemNameFor(GOLDEN_GOOSE, 1)).toBe('Golden Goose');
  });
});

describe('catch rates', () => {
  const catalog = buildCatalog(beanstalkData(raw as unknown as RawCatchRateData));
  const gear = { ...EMPTY_SETUP, weapon: 'charming_princebot_weapon', base: 'empyrean_jewel_base' };

  test('every area has odds for its mice and its boss with a Physical trap', () => {
    for (const area of ['beanstalk', 'dungeon', 'ballroom', 'great_hall'] as const) {
      const odds = areaOdds(catalog, { ...gear, cheese: 'gouda_cheese' }, area);
      expect(odds).toBeDefined();
      expect(odds!.odds.catch).toBeGreaterThan(0);
      expect(odds!.odds.catch).toBeLessThanOrEqual(1);
      expect(odds!.boss.catchRate).toBeGreaterThan(0);
    }
  });

  test('only Physical weapons are offered', () => {
    expect([...catalog.weapons.values()].every((weapon) => weapon.powerType === 'physical')).toBe(true);
  });

  test('Leaping Lavish uses Lavish Beanster’s mice where MHCT has no sample of its own', () => {
    const leaping = areaOdds(catalog, { ...gear, cheese: 'leaping_lavish_beanster_cheese' }, 'dungeon');
    const lavish = areaOdds(catalog, { ...gear, cheese: 'lavish_beanster_cheese' }, 'dungeon');
    expect(leaping).toBeDefined();
    expect(leaping!.odds.catch).toBeCloseTo(lavish!.odds.catch);
  });

  test('a cheese with no attraction data has no odds', () => {
    expect(areaOdds(catalog, { ...gear, cheese: 'royal_beanster_cheese' }, 'beanstalk')).toBeUndefined();
    expect(areaOdds(catalog, { ...EMPTY_SETUP, cheese: 'gouda_cheese' }, 'dungeon')).toBeUndefined();
  });
});

describe('saved entries', () => {
  const stored = <T>(value: T): T => JSON.parse(JSON.stringify(value));

  test('the defaults load back', () => {
    expect(parseEntries(stored(EMPTY_SAVED))).toEqual(EMPTY_SAVED);
  });

  test('numbers are held to their ranges and bad values are dropped', () => {
    const parsed = parseEntries(stored({ ...EMPTY_SAVED, rooms: 99, wanted: 1e12 }));
    expect(parsed?.rooms).toBe(10);
    expect(parsed?.wanted).toBe(10_000_000);
    expect(parseEntries(stored({ ...EMPTY_SAVED, area: 'attic' }))).toBeUndefined();
    expect(parseEntries(stored({ ...EMPTY_SAVED, goal: 'gold' }))).toBeUndefined();
    expect(parseEntries(stored({ ...EMPTY_SAVED, rooms: 1.5 }))).toBeUndefined();
  });
});

describe('Markdown and calculate', () => {
  test('the Markdown has the rules, floors, and shop tables', () => {
    const body = bountifulBeanstalkMarkdown();
    expect(body).toContain('## Floors');
    expect(body).toContain('| Great Hall Floor | Tall | 100 | 300 |');
    expect(body).toContain('Golden Goose: 60,000 Golden Goose Eggs');
    expect(body).not.toContain('·');
    expect(body).not.toContain('—');
  });

  test('the calculate example answers with hunts and net loot', () => {
    const lines = bountifulBeanstalkCalculate(
      new URLSearchParams(
        'area=great_hall&room=egg&quality=ultimate&cheese=royal_beanster_cheese&catch=45&boss=30&cc=1&feather=quill',
      ),
    );
    expect(lines[0]).toMatch(/^\d+ hunts a run$/);
    expect(lines).toContain('1 room before the giant wakes');
    expect(lines.some((line) => line.endsWith('Golden Goose Eggs net a run'))).toBe(true);
    const zone = bountifulBeanstalkCalculate(new URLSearchParams('area=beanstalk&quality=ultimate&catch=90&boss=60'));
    expect(zone).toContain('100 zones to a Tall Vine from none');
    expect(() => bountifulBeanstalkCalculate(new URLSearchParams('area=attic&catch=50'))).toThrow();
    expect(() => bountifulBeanstalkCalculate(new URLSearchParams('area=dungeon&catch=0'))).toThrow();
  });
});
