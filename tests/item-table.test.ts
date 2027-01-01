import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import ItemTypePage from '@/app/items/type/[type]/page';
import { categoryDetail } from '@/lib/item-category';
import { getAllGameItems } from '@/lib/game-data';

import {
  NO_GEAR_FILTERS,
  baitViewFromQuery,
  baitViewToQuery,
  cheapestListing,
  filterBait,
  filterGear,
  freshness,
  gearViewFromQuery,
  gearViewToQuery,
  isFiltered,
  nextSort,
  parseCount,
  sortBait,
  sortGear,
  type BaitRow,
  type GearRow,
} from '@/lib/item-table';
import { itemTypeTableMarkdown } from '@/lib/item-table-markdown';
import { baitRows, gearRows, rankTitles } from '@/lib/item-table-rows';

const gear = (row: Partial<GearRow> & Pick<GearRow, 'name'>): GearRow => ({
  slug: row.name.toLowerCase().replaceAll(' ', '-'),
  powerType: '',
  power: 0,
  bonus: 0,
  attraction: 0,
  luck: 0,
  freshness: 0,
  rank: 0,
  limited: false,
  sources: ['other'],
  price: null,
  priceText: '',
  shop: null,
  recipe: null,
  ...row,
});

const weapons = [
  gear({
    name: 'Mouse Trebuchet',
    powerType: 'physical',
    power: 800,
    luck: 2,
    rank: 2,
    sources: ['shop'],
    price: 11000,
  }),
  gear({
    name: 'Arcane Capturing Rod',
    powerType: 'arcane',
    power: 1000,
    luck: 4,
    rank: 4,
    sources: ['shop'],
    price: 3000,
  }),
  gear({ name: 'Chrome Grand Arcanum', powerType: 'arcane', power: 9000, luck: 34, rank: 12, sources: ['recipe'] }),
  gear({
    name: '2010 Blastoff Trap',
    powerType: 'tactical',
    power: 2600,
    luck: 25,
    rank: 3,
    limited: true,
    freshness: -2,
  }),
];
const ranks = { novice: 1, apprentice: 2, initiate: 3, journeyman: 4, grandmaster: 12 };

describe('gear filters', () => {
  test('no filters keeps every row', () => {
    expect(filterGear(weapons, NO_GEAR_FILTERS, ranks)).toHaveLength(4);
    expect(isFiltered(NO_GEAR_FILTERS)).toBe(false);
  });

  test('power type, power range, and luck narrow the rows', () => {
    const names = (filters: Partial<typeof NO_GEAR_FILTERS>) =>
      filterGear(weapons, { ...NO_GEAR_FILTERS, ...filters }, ranks).map((row) => row.name);
    expect(names({ powerType: 'arcane' })).toEqual(['Arcane Capturing Rod', 'Chrome Grand Arcanum']);
    expect(names({ minPower: 1000, maxPower: 3000 })).toEqual(['Arcane Capturing Rod', '2010 Blastoff Trap']);
    expect(names({ minLuck: 25 })).toEqual(['Chrome Grand Arcanum', '2010 Blastoff Trap']);
    expect(names({ query: 'arcan rod' })).toEqual(['Arcane Capturing Rod']);
  });

  test('a rank keeps only gear usable at it, and edition splits limited edition from the rest', () => {
    const names = (filters: Partial<typeof NO_GEAR_FILTERS>) =>
      filterGear(weapons, { ...NO_GEAR_FILTERS, ...filters }, ranks).map((row) => row.name);
    expect(names({ rank: 'initiate' })).toEqual(['Mouse Trebuchet', '2010 Blastoff Trap']);
    expect(names({ edition: 'limited' })).toEqual(['2010 Blastoff Trap']);
    expect(names({ edition: 'regular' })).toHaveLength(3);
    // A title the table doesn't know filters nothing out.
    expect(names({ rank: 'emperor' })).toHaveLength(4);
  });
});

describe('gear sorting', () => {
  const order = (key: Parameters<typeof sortGear>[1]['key'], dir: 'asc' | 'desc') =>
    sortGear(weapons, { key, dir }).map((row) => row.name);

  test('numbers sort by value and names alphabetically', () => {
    expect(order('power', 'desc')[0]).toBe('Chrome Grand Arcanum');
    expect(order('power', 'asc')[0]).toBe('Mouse Trebuchet');
    expect(order('name', 'asc')).toEqual([
      '2010 Blastoff Trap',
      'Arcane Capturing Rod',
      'Chrome Grand Arcanum',
      'Mouse Trebuchet',
    ]);
    expect(order('freshness', 'asc')[0]).toBe('2010 Blastoff Trap');
  });

  test('a missing price sorts last in both directions, and ties fall back to the name', () => {
    expect(order('price', 'asc')).toEqual([
      'Arcane Capturing Rod',
      'Mouse Trebuchet',
      '2010 Blastoff Trap',
      'Chrome Grand Arcanum',
    ]);
    expect(order('price', 'desc').slice(0, 2)).toEqual(['Mouse Trebuchet', 'Arcane Capturing Rod']);
    expect(order('price', 'desc').slice(2)).toEqual(['2010 Blastoff Trap', 'Chrome Grand Arcanum']);
  });

  test('sources sort shop first, then recipe, then other', () => {
    expect(order('source', 'asc')).toEqual([
      'Arcane Capturing Rod',
      'Mouse Trebuchet',
      'Chrome Grand Arcanum',
      '2010 Blastoff Trap',
    ]);
  });

  test('a header click turns the same column around and starts a stat column from the top', () => {
    expect(nextSort({ key: 'power', dir: 'desc' }, 'power')).toEqual({ key: 'power', dir: 'asc' });
    expect(nextSort({ key: 'name', dir: 'asc' }, 'luck')).toEqual({ key: 'luck', dir: 'desc' });
    expect(nextSort({ key: 'luck', dir: 'desc' }, 'price')).toEqual({ key: 'price', dir: 'asc' });
  });
});

describe('gear views in the address', () => {
  const titles = Object.keys(ranks);

  test('the plain table has a plain address', () => {
    const view = gearViewFromQuery('', 'weapon', titles);
    expect(view.sort).toEqual({ key: 'power', dir: 'desc' });
    expect(gearViewToQuery(view, 'weapon').toString()).toBe('');
    expect(gearViewFromQuery('', 'trinket', titles).sort).toEqual({ key: 'name', dir: 'asc' });
  });

  test('old links sorted by source or price open the cost view', () => {
    for (const sort of ['source', 'price']) {
      expect(gearViewFromQuery('sort=' + sort, 'weapon', titles).costs).toBe(true);
    }
  });

  test('a view survives the round trip', () => {
    const search =
      'q=rod&powertype=arcane&minpower=1000&maxpower=5000&minluck=10&rank=journeyman&edition=limited&sort=luck&order=asc';
    const view = gearViewFromQuery(search, 'weapon', titles);
    expect(view.filters).toEqual({
      query: 'rod',
      powerType: 'arcane',
      minPower: 1000,
      maxPower: 5000,
      minLuck: 10,
      rank: 'journeyman',
      edition: 'limited',
    });
    expect(view.sort).toEqual({ key: 'luck', dir: 'asc' });
    expect(gearViewToQuery(view, 'weapon').toString()).toBe(search);
  });

  test("a column's usual direction is left out, and other parameters are kept", () => {
    const view = { filters: NO_GEAR_FILTERS, sort: { key: 'luck' as const, dir: 'desc' as const } };
    expect(gearViewToQuery(view, 'weapon', 'mouse=glazy').toString()).toBe('mouse=glazy&sort=luck');
    expect(gearViewFromQuery('sort=power', 'weapon', titles).sort).toEqual({ key: 'power', dir: 'desc' });
  });

  test('values that name nothing on the page are dropped', () => {
    const base = gearViewFromQuery('powertype=arcane&rank=journeyman&sort=powerType&minpower=lots', 'base', titles);
    expect(base.filters.powerType).toBe('');
    expect(base.filters.rank).toBe('journeyman');
    expect(base.filters.minPower).toBeNull();
    expect(base.sort).toEqual({ key: 'power', dir: 'desc' });
    const charm = gearViewFromQuery('rank=journeyman&sort=rank&edition=maybe', 'trinket', titles);
    expect(charm.filters.rank).toBe('');
    expect(charm.filters.edition).toBe('all');
    expect(charm.sort.key).toBe('name');
  });

  test('counts accept the thousands separators the game shows', () => {
    expect(parseCount('2,600')).toBe(2600);
    expect(parseCount(' 15 ')).toBe(15);
    expect(parseCount('-5')).toBeNull();
    expect(parseCount('1.5')).toBeNull();
    expect(parseCount('')).toBeNull();
  });
});

describe('bait', () => {
  const bait = (row: Partial<BaitRow> & Pick<BaitRow, 'name' | 'order'>): BaitRow => ({
    slug: row.name.toLowerCase().replaceAll(' ', '-'),
    price: null,
    priceText: '',
    shop: null,
    recipes: [],
    potion: false,
    tradable: false,
    locations: [],
    ...row,
  });
  const shop = { name: 'Meadow', others: 0 };
  const rows = [
    bait({ name: 'Cheddar Cheese', order: 0, price: 10, shop, locations: [{ name: 'Meadow', href: '/a' }] }),
    bait({ name: 'Gouda Cheese', order: 1, price: 600, shop, tradable: true }),
    bait({ name: 'Glazy Cheese', order: 2, potion: true }),
    bait({
      name: 'Runic Cheese',
      order: 3,
      recipes: [{ type: 'runic', name: 'Runic Cheese' }],
      locations: [
        { name: 'Acolyte Realm', href: '/b' },
        { name: 'Catacombs', href: '/c' },
      ],
    }),
  ];
  const names = (list: BaitRow[]) => list.map((row) => row.name);

  test('filters by name and by how to get it', () => {
    expect(names(filterBait(rows, 'realm acolyte', 'all'))).toEqual(['Runic Cheese']);
    expect(names(filterBait(rows, 'realm', 'shop'))).toEqual([]);
    expect(names(filterBait(rows, 'gou', 'all'))).toEqual(['Gouda Cheese']);
    expect(names(filterBait(rows, '', 'shop'))).toEqual(['Cheddar Cheese', 'Gouda Cheese']);
    expect(names(filterBait(rows, '', 'recipe'))).toEqual(['Runic Cheese']);
    expect(names(filterBait(rows, '', 'potion'))).toEqual(['Glazy Cheese']);
    expect(names(filterBait(rows, '', 'craft'))).toEqual(['Glazy Cheese', 'Runic Cheese']);
    expect(names(filterBait(rows, '', 'tradable'))).toEqual(['Gouda Cheese']);
  });

  test('sorts in cheese order by default, by price with no price last, and by how many places use it', () => {
    expect(names(sortBait(rows, { key: 'name', dir: 'asc' }))).toEqual(names(rows));
    expect(names(sortBait(rows, { key: 'price', dir: 'desc' }))).toEqual([
      'Gouda Cheese',
      'Cheddar Cheese',
      'Glazy Cheese',
      'Runic Cheese',
    ]);
    expect(names(sortBait(rows, { key: 'locations', dir: 'desc' }))[0]).toBe('Runic Cheese');
    expect(names(sortBait(rows, { key: 'recipe', dir: 'asc' })).slice(0, 2)).toEqual(['Runic Cheese', 'Glazy Cheese']);
  });

  test('a view survives the round trip, and the default is left out', () => {
    expect(baitViewToQuery(baitViewFromQuery('')).toString()).toBe('');
    const view = baitViewFromQuery('q=brie&show=shop&sort=price&order=desc');
    expect(view).toEqual({ query: 'brie', show: 'shop', sort: { key: 'price', dir: 'desc' } });
    expect(baitViewToQuery(view).toString()).toBe('q=brie&show=shop&sort=price&order=desc');
    expect(baitViewFromQuery('show=everything&sort=smell').show).toBe('all');
    expect(baitViewFromQuery('sort=locations').sort).toEqual({ key: 'locations', dir: 'desc' });
  });
});

describe('helpers', () => {
  test('cheese effects map to the estimator numbers', () => {
    expect(freshness('Very Stale')).toBe(-2);
    expect(freshness('Uber Fresh')).toBe(6);
    expect(freshness('No Effect')).toBe(0);
    expect(freshness(undefined)).toBe(0);
  });

  test('the cheapest listing prefers one paid in gold alone', () => {
    const listing = (shop: string, gold: number, items = 0) => ({
      shop,
      gold_cost: gold,
      item_costs: Array.from({ length: items }),
    });
    expect(cheapestListing([listing('A', 100, 1), listing('B', 900), listing('C', 500)])?.shop).toBe('C');
    expect(cheapestListing([])).toBeUndefined();
  });
});

describe('rows from the game data', () => {
  test('weapons carry the stats the item pages show', () => {
    const rows = gearRows('weapon');
    const blastoff = rows.find((row) => row.slug === '2010-blastoff-trap-weapon');
    expect(blastoff).toMatchObject({
      powerType: 'tactical',
      power: 2600,
      bonus: 15,
      luck: 25,
      freshness: -2,
      limited: true,
    });
    const journeyman = rankTitles().find((title) => title.id === 'journeyman');
    expect(blastoff?.rank).toBe(journeyman?.order);
    expect(rows.every((row) => row.powerType)).toBe(true);
  });

  test('a shop weapon shows its price, and a link to the listing on the location page', () => {
    const crusher = gearRows('weapon').find((row) => row.slug === '500-pound-spiked-crusher-weapon');
    expect(crusher?.sources[0]).toBe('shop');
    expect(crusher?.price).toBe(3000);
    expect(crusher?.priceText).toBe('3,000 gold');
    expect(crusher?.shop?.href).toBe('/locations/meadow#shop-500_pound_spiked_crusher_weapon');
  });

  test('bases and charms have no power type, and charms no rank', () => {
    expect(gearRows('base').every((row) => row.powerType === '')).toBe(true);
    expect(gearRows('trinket').every((row) => row.rank === 0)).toBe(true);
  });

  test('bait rows list shop prices, recipes, and where hunters use them', () => {
    const rows = baitRows();
    const cheddar = rows.find((row) => row.slug === 'cheddar-cheese');
    expect(cheddar?.order).toBe(0);
    expect(cheddar?.price).toBe(10);
    expect(cheddar?.locations.length).toBeGreaterThan(0);
    expect(cheddar?.locations[0].href).toStartWith('/catch-rate-estimator?');
    expect(rows.some((row) => row.recipes.length > 0)).toBe(true);
    expect(rows.find((row) => row.slug === 'super-brie-cheese')?.tradable).toBe(true);
  });
});

describe('type pages', () => {
  const render = async (type: string) =>
    renderToStaticMarkup(await ItemTypePage({ params: Promise.resolve({ type }) }));

  test('the weapon table is in the prerendered page, sorted by power', async () => {
    const html = await render('weapon');
    const count = getAllGameItems().filter((item) => item.classification === 'weapon').length;
    expect(html.match(/<th scope="row"/g)).toHaveLength(count);
    expect(html).toMatch(/aria-sort="descending"[^>]*><button[^>]*>Power</);
    expect(html).toContain('>Rank<');
    expect(html).toContain('Cost &amp; source');
    expect(html).not.toContain('>Shop price<');
  });

  test('charms leave out power type and rank, and bait gets its own table', async () => {
    const charms = await render('trinket');
    expect(charms).not.toContain('>Power type<');
    expect(charms).not.toContain('Usable at rank');
    const bait = await render('bait');
    expect(bait).toContain('>Used in<');
    expect(bait).toContain('/reference/crafting?item=');
  });

  test('only recorded rewards contribute a count', () => {
    const detail = (type: string) => categoryDetail(getAllGameItems().find((item) => item.type === type)!);
    expect(detail('birthday_gift_convertible').hint).toBeUndefined();
    expect(detail('catacombs_treasure_chest_convertible').hint).toBe('10 listed rewards');
    expect(detail('keepers_candle_map_piece').hint).toContain('Acolyte Realm');
  });

  test('other types keep their lists', async () => {
    const html = await render('potion');
    expect(html).not.toContain('<table');
    expect(html).toContain('/items/runic-cheese-potion');
    expect(html).toContain('Makes Runic Cheese');
    expect(await render('crafting_item')).toContain('Used in 11 recipes');
  });
});

describe('Markdown', () => {
  test('weapons, bases, charms, and bait get their tables, and other types are left to the catalog', () => {
    const weapons = itemTypeTableMarkdown('weapon')!;
    expect(weapons).toContain(
      '| Name | Power type | Power | Power bonus | Luck | Attraction bonus | Cheese effect | Rank |',
    );
    expect(weapons).toContain('[2010 Blastoff Trap](/items/2010-blastoff-trap-weapon) | Tactical | 2,600 | 15% | 25 |');
    const charms = itemTypeTableMarkdown('trinket')!;
    expect(charms).toContain(
      '| Name | Power | Power bonus | Luck | Attraction bonus | Cheese effect | Where to get it |',
    );
    expect(itemTypeTableMarkdown('bait')).toContain('[Cheddar Cheese](/items/cheddar-cheese) | 10 gold');
    expect(itemTypeTableMarkdown('potion')).toBeUndefined();
  });
});
