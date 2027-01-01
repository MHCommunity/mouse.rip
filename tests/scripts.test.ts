import { describe, expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import catalog from '@/data/generated/catch-rate.json';
import attractionJson from '@/data/generated/mice-attraction.json';
import trapArt from '@/data/generated/item-trap-art.json';
import { getAllGameItems, getMouseAttraction } from '@/lib/game-data';
import { itemImageUrl } from '@/lib/image-urls';
import { trapArtChecker } from '@/lib/trap-art';
import miceSearch from '@/data/generated/mice-search.json';
import { bestAttractionRow } from '@/lib/attraction';
import type { PlannerData } from '@/lib/map-plan';
import type { AttractionRow, MouseDrop } from '@/types';
import itemSearch from '@/data/generated/game-items-search.json';
import { slimItem } from '../scripts/catalog';
import { fileImageType, imageType } from '../scripts/image-signature.js';
import {
  bestSpot,
  buildMapPlanner,
  buildMouseDrops,
  fetchPerEntity,
  isLocationLoot,
  requireArray,
  requireCatchRateData,
  requireRecipeIngredients,
  requireTrapEffects,
  selectPreferredItemsByName,
  trapArtExceptions,
  trapArtSlugs,
  validateItemReferences,
  validateMinimumCoverage,
  withoutGlobalLoot,
} from '../scripts/update-data.js';

const attraction = attractionJson as unknown as Record<string, AttractionRow[]>;

test('the item catalog projects to the cached search index without extra fields', () => {
  expect(JSON.stringify(getAllGameItems().map(slimItem))).toBe(JSON.stringify(itemSearch));
});

test('the equipment artwork exceptions match the current item data', () => {
  expect(trapArtExceptions(getAllGameItems())).toEqual(trapArt);
  // The rule and its exceptions give every item the folder the full list would.
  const isTrapArt = trapArtChecker(trapArt);
  const trap = new Set(trapArtSlugs(getAllGameItems()));
  for (const { type } of getAllGameItems()) {
    const slug = type.replaceAll('_', '-');
    expect([slug, isTrapArt(slug)]).toEqual([slug, trap.has(slug)]);
  }
});

test('the offline generator covers every item icon the site requests', () => {
  const manifest = execFileSync(process.execPath, ['scripts/update-images.js', '--local-icons', '--dry-run'], {
    encoding: 'utf8',
  });
  const generated = new Set(manifest.trim().split(/\s+/));
  const requested = new Set(getAllGameItems().map(({ type }) => new URL(itemImageUrl(type)).pathname.slice(1)));
  expect(generated).toEqual(requested);
});

describe('update-data guards', () => {
  test('only a complete API catalog in the current format can replace the snapshot', () => {
    expect(requireCatchRateData(catalog, {})).toBe(catalog);
    for (const formatVersion of [undefined, 2]) {
      expect(() => requireCatchRateData({ ...catalog, formatVersion }, catalog)).toThrow(
        'Unsupported catch rate catalog format',
      );
    }
    expect(() => requireCatchRateData({ ...catalog, groups: null }, catalog)).toThrow('groups');
    expect(() => requireCatchRateData({ ...catalog, populations: catalog.populations.slice(0, 10) }, catalog)).toThrow(
      'refusing to replace',
    );
  });

  test('a catalog with broken population references or incomplete rows cannot replace the snapshot', () => {
    const row = catalog.populations[0];
    for (const invalid of [
      row.with(0, catalog.locations.length),
      row.with(1, catalog.stages.length),
      row.with(2, catalog.cheeses.length),
      row.with(3, catalog.populationCharms.length),
      row.with(6, catalog.mice.length),
      row.with(7, 10_001),
      row.slice(0, -1),
    ]) {
      const populations = catalog.populations.with(0, invalid);
      expect(() => requireCatchRateData({ ...catalog, populations }, catalog)).toThrow('populations[0]');
    }
    const weapons = catalog.weapons.with(0, catalog.weapons[0].slice(0, -1));
    expect(() => requireCatchRateData({ ...catalog, weapons }, catalog)).toThrow('weapons[0]');
  });

  test('recipes can have unknown formulas but must include the ingredient data', () => {
    const known = { type: 'bait', ingredients: [{ type: 'salt', quantity: 1 }], ingredient_source: 'game' };
    const unknown = { type: 'trap', ingredients: null, ingredient_source: null };
    expect(() => requireRecipeIngredients([known, unknown])).not.toThrow();
    expect(() => requireRecipeIngredients([{ type: 'bait' }])).toThrow('Missing ingredient data for bait');
    expect(() => requireRecipeIngredients([unknown])).toThrow('No recipes have known ingredients');
  });

  test('requireArray', () => {
    expect(requireArray([1], 'x')).toEqual([1]);
    expect(() => requireArray(null, 'mice')).toThrow('mice returned null; expected an array');
    expect(() => requireArray({}, 'mice')).toThrow('expected an array');
  });

  test('validateMinimumCoverage refuses a snapshot that shrank by more than a tenth', () => {
    expect(() => validateMinimumCoverage('mice', 95, 100)).not.toThrow();
    expect(() => validateMinimumCoverage('mice', 80, 100)).toThrow('refusing to replace the snapshot');
    expect(() => validateMinimumCoverage('mice', 0, 0)).toThrow();
  });

  test('validateItemReferences names the missing ids', () => {
    const known = new Set([1, 2, 3]);
    expect(() => validateItemReferences('drops', [1, '2', 3], known)).not.toThrow();
    expect(() => validateItemReferences('drops', [1, 9, 9], known)).toThrow('references 1 item IDs');
    expect(() => validateItemReferences('drops', ['x'], known)).toThrow('invalid item ID');
  });

  test('selectPreferredItemsByName keeps the convertible when two items share a name', () => {
    const picked = selectPreferredItemsByName([
      { id: 1, name: 'Box', classification: 'collectible' },
      { id: 2, name: 'Box', classification: 'convertible' },
      { id: 3, name: 'Box', classification: 'stat' },
      { id: 4, name: 'Key', classification: 'stat' },
    ]);
    expect(picked.get('Box').id).toBe(2);
    expect(picked.get('Key').id).toBe(4);
  });
});

describe('requireTrapEffects', () => {
  const effect = {
    name: 'Any Drillbot',
    effect: 'Drops scrap metal',
    items: [{ id: 42, type: 'chrome_drillbot_weapon', name: 'Chrome DrillBot' }],
  };
  const location = (overrides: object) => [{ region: 'Gnawnia', location: 'Meadow', effects: [effect], ...overrides }];

  test('accepts the checked-in snapshot', () => {
    const snapshot = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../src/data/generated/trap-effects.json'), 'utf8'),
    );
    expect(requireTrapEffects(snapshot, 'trap-effects')).toBe(snapshot);
  });

  test('rejects an effect without an items array', () => {
    expect(() => requireTrapEffects(location({ effects: [{ ...effect, items: undefined }] }), 'trap-effects')).toThrow(
      'trap-effects: Meadow effect 0 has no valid items',
    );
  });

  test('rejects a location without effects, and an item without a type', () => {
    expect(() => requireTrapEffects(location({ effects: null }), 'trap-effects')).toThrow(
      'Meadow has no valid effects',
    );
    expect(() =>
      requireTrapEffects(location({ effects: [{ ...effect, items: [{ id: 1, name: 'x' }] }] }), 'trap-effects'),
    ).toThrow('has no valid item');
  });
});

describe('fetchPerEntity', () => {
  const respond = (status: number, body: unknown) =>
    Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
  const quiet = { sleep: () => Promise.resolve() };

  test('collects rows per id, treats 404 as none, and decodes escaped names', async () => {
    const fetchImpl = (url: string) =>
      url.endsWith('/1') ? respond(200, [{ name: '&lt3 Gift Basket' }]) : respond(404, { error: 'none' });
    const originalLog = console.log;
    console.log = () => {};
    try {
      const results = await fetchPerEntity('test', [1, 2], (id: number) => `things/${id}`, {
        ...quiet,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      });
      expect(results).toEqual({ 1: [{ name: '<3 Gift Basket' }] });
    } finally {
      console.log = originalLog;
    }
  });

  test('retries a failure, then refuses to return a partial dataset', async () => {
    let calls = 0;
    const fetchImpl = () => {
      calls++;
      return respond(500, {});
    };
    await expect(
      fetchPerEntity('test', [7], (id: number) => `x/${id}`, {
        ...quiet,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).rejects.toThrow('refusing to write a partial dataset');
    expect(calls).toBe(3);
  });
});

describe('loot', () => {
  test("event loot is only location loot in its own event's locations", () => {
    expect(isLocationLoot(823, 'meadow')).toBe(false); // Party Charm
    expect(isLocationLoot(3521, 'cinnamon hill')).toBe(true); // Festive Spirit at home
    expect(isLocationLoot(3521, 'meadow')).toBe(false);
    expect(isLocationLoot(1, 'meadow')).toBe(true);
  });

  test('withoutGlobalLoot drops what turns up in 40% or more of locations', () => {
    const loot = Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`loc${i}`, [{ id: 99 }, ...(i < 3 ? [{ id: 5 }] : []), { id: 100 + i }]]),
    );
    const cleaned = withoutGlobalLoot(loot);
    expect(cleaned.loc0.map((row: { id: number }) => row.id)).toEqual([5, 100]);
    expect(cleaned.loc9.map((row: { id: number }) => row.id)).toEqual([109]);
  });
});

describe('best spot', () => {
  test('the search index and the mouse page pick the same place for every mouse', () => {
    const differ: string[] = [];
    for (const [id, rows] of Object.entries(attraction)) {
      const page = bestAttractionRow(getMouseAttraction(Number(id)));
      const index = bestSpot(rows);
      if (
        page && index
          ? page.rate !== index.rate ||
            page.location !== index.location ||
            page.cheese !== index.cheese ||
            page.inferredFromCharm !== index.inferredFromCharm ||
            page.stage !== (index.stage ?? null) ||
            page.charm !== (index.charm ?? null) ||
            page.source !== index.source ||
            page.total_hunts !== index.hunts
          : Boolean(page) !== Boolean(index)
      ) {
        differ.push(id);
      }
    }
    expect(differ).toEqual([]);
  });

  test('the search index on disk is in step with the attraction data', () => {
    const stale = (miceSearch as { id: number; name: string; best?: { location: string; rate: number } }[]).filter(
      (mouse) => {
        const expected = bestSpot(attraction[mouse.id] ?? []);
        return JSON.stringify(expected) !== JSON.stringify(mouse.best);
      },
    );
    expect(stale.map((mouse) => mouse.name)).toEqual([]);
  });
});

/** The script is JavaScript, so its return type is too loose to index; it writes map-planner.json's shape. */
const buildMapPlannerTyped = (attraction: Record<number, AttractionRow[]>) =>
  buildMapPlanner(attraction) as unknown as PlannerData;

describe('buildMapPlanner', () => {
  const row = (extra: Partial<AttractionRow>) =>
    ({
      location: 'Meadow',
      stage: null,
      cheese: 'Cheddar',
      charm: null,
      rate: 1000,
      total_hunts: 500,
      ...extra,
    }) as AttractionRow;

  test('keeps the largest sample per setup, a charm fallback and rare observations', () => {
    const planner = buildMapPlannerTyped({
      1: [
        row({ rate: 1000 }),
        row({ rate: 2000, total_hunts: 50 }),
        row({ rate: 9000, charm: 'Lucky Charm' }),
        row({ cheese: 'Brie', rate: 99 }),
        row({ location: 'Harbour', stage: 'Pirates', rate: 1500 }),
      ],
    });
    const rows = planner.mice[1].map(
      ([location, stage, cheese, rate, hunts]) =>
        `${planner.locations[location]}|${planner.stages[stage]}|${planner.cheeses[cheese]}|${rate}|${hunts}`,
    );
    expect(rows).toEqual([
      'Meadow||Cheddar|9000|500',
      'Harbour|Pirates|Cheddar|1500|500',
      'Meadow||Cheddar|1000|500',
      'Meadow||Brie|99|500',
    ]);
    expect(planner.charms[planner.mice[1][0][5]!]).toBe('Lucky Charm');
  });

  test('a mouse that needs a charm everywhere keeps its charm rows', () => {
    const planner = buildMapPlannerTyped({ 2: [row({ charm: 'Lucky Charm' })] });
    expect(planner.charms[planner.mice[2][0][5] ?? -1]).toBe('Lucky Charm');
  });

  test('a mouse with nothing usable is left out', () => {
    expect(buildMapPlannerTyped({ 3: [row({ rate: 0 })] }).mice).toEqual({});
  });
});

describe('image signatures', () => {
  test.each([
    ['png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]],
    ['jpeg', [0xff, 0xd8, 0xff, 0xe0, 0, 0]],
    ['gif', [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]],
    ['webp', [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]],
  ])('%p', (type, bytes) => {
    expect(imageType(Buffer.from(bytes))).toBe(type);
  });

  test('an HTML error page, an empty body or a cut-off header is not an image', () => {
    expect(imageType(Buffer.from('<!doctype html><title>404</title>'))).toBeNull();
    expect(imageType(Buffer.alloc(0))).toBeNull();
    expect(imageType(Buffer.from([0x89, 0x50]))).toBeNull();
    expect(imageType(null)).toBeNull();
  });

  test("the site's own images are real images", () => {
    const dir = path.join(import.meta.dir, '../public/images');
    const files = fs
      .readdirSync(dir, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(png|jpe?g|gif|webp)$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => !fileImageType(path.join(dir, f)))).toEqual([]);
  });
});

describe('mouse drops', () => {
  const row = (location: string, itemId: number, catches: number, dropLikelihood: number) => ({
    location,
    item_id: itemId,
    item_name: `Item ${itemId}`,
    catches,
    drop_likelihood: dropLikelihood,
    drops_per_catch: dropLikelihood / 100,
    min: 1,
    max: 2,
  });
  const items = new Map([[1, { id: 1, name: 'Rune', type: 'rune_crafting_item' }]]);

  test('pools each item across locations, most likely first, and leaves out mice without drops', () => {
    const drops = buildMouseDrops(
      {
        10: [row('Acolyte Realm', 1, 300, 20), row('Forbidden Grove', 1, 100, 60), row('Acolyte Realm', 2, 300, 50)],
        11: [],
      },
      items,
    );
    expect(Object.keys(drops)).toEqual(['10']);
    expect(
      drops['10'].map((drop: MouseDrop) => [drop.name, drop.slug, drop.locations, drop.catches, drop.drop_likelihood]),
    ).toEqual([
      ['Item 2', null, ['Acolyte Realm'], 300, 50],
      ['Rune', 'rune-crafting-item', ['Acolyte Realm', 'Forbidden Grove'], 400, 30],
    ]);
  });
});
