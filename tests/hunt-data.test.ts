import { expect, test } from 'bun:test';
import { groupDrops, lootTable, matchItems } from '@/lib/hunt-data';
import { choicesUrl, recordsUrl, results, toChoices, toDrops, toPeriods } from '@/lib/mhct';

const hunt = { location: 'Laboratory', stage: null, cheese: 'Gouda', total_hunts: 200 };
const [drop] = toDrops([{ ...hunt, total_catches: 100, total_drops: 50, min_amt: 2, max_amt: 2, drop_pct: 25 }]);

test('rates keep hunt, catch and quantity denominators separate', () => {
  const row = lootTable([drop]).rows[0];
  expect(row.slice(3, 4)).toEqual([25]);
  expect(row[4]).toBeCloseTo(8.49);
  expect(row.slice(5)).toEqual([2, 0.5, 0.25, 100, 200]);
  const attraction = results('mouse', [{ ...hunt, rate: 1959 }]);
  expect(attraction.rows[0][3]).toBe(19.59);
  expect(attraction.rows[0][4]).toBeCloseTo(5.5);
  expect(results('mouse', []).rows).toEqual([]);
});

test('a catch can drop several items without increasing the chance of a drop', () => {
  const drops = toDrops([{ ...hunt, total_catches: 100, total_drops: 250, min_amt: 5, max_amt: 5, drop_pct: 50 }]);
  const row = lootTable(drops).rows[0];
  expect(row[3]).toBe(50);
  expect(row.slice(5)).toEqual([5, 2.5, 1.25, 100, 200]);
});

test('reverse and forward map results use different fields', () => {
  const counts = { rate: 2500, seen_maps: 25, total_maps: 100 };
  // A map's clues share one sample, so its size is said once in the note.
  const clues = results('map', [{ ...counts, mouse: 'Bark' }]);
  expect(clues.rows[0]).toEqual(['Bark', 25, 25]);
  expect(clues.note).toBe('Based on 100 maps.');
  expect(results('mousemaps', [{ ...counts, map: 'Garden' }]).rows[0]).toEqual(['Garden', 25, 25, 100]);
});

test('bulk opens affect average value but never imply a single-open drop chance', () => {
  const item = {
    item: 'Brie',
    total: 100,
    total_items: 200,
    single_opens: 0,
    times_with_any: 0,
    min_item_quantity: null,
    max_item_quantity: null,
  };
  const forward = results('convertible', [{ ...item, item_gold_value: 20, item_sb_value: 0.1 }]);
  // One convertible's rows share the same opens, so the counts move to the note.
  expect(forward.rows[0]).toEqual(['Brie', 2, null, null, 40, 0.2]);
  expect(forward.columns).not.toContain('Total opens');
  expect(forward.note).toContain('Based on 100 opens, 0 of them one at a time.');
  expect(forward.summary).toBe('Average value per open: 40 gold (0.2 SUPER|brie+)');
  const reverse = results('itemconvertibles', [
    { ...item, single_opens: 10, times_with_any: 3, min_item_quantity: 1, max_item_quantity: 5 },
  ]);
  expect(reverse.rows[0]).toEqual(['Brie', 2, 30, '1–5', 100, 10]);
});

test('scavenger coverage counts each item once in each stage across cheeses', () => {
  const options = [
    { value: '246', name: 'Scrap Metal' },
    { value: '2', name: '2017 Charm' },
  ];
  expect(matchItems('• scrap METAL\nScrap Metal (1/2)\n2017 Charm\nMystery', options)).toEqual({
    items: options,
    unknown: ['Mystery'],
  });
  const groups = groupDrops([
    { name: 'Scrap Metal', drops: [{ ...drop, stage: 'Low Tide' }, drop, { ...drop, cheese: 'Brie' }] },
    { name: '2017 Charm', drops: [drop] },
  ]);
  expect(groups.map((g) => g.items.size)).toEqual([2, 1]);
  expect(groups[0].items.get('Scrap Metal')).toHaveLength(2);
});

test('MHCT time filters use sentence case', () => {
  expect(
    toPeriods([
      { id: 'all_time', name: 'All Time', kind: 'all_time' },
      { id: '3_days', name: 'Last 3 Days', kind: 'rolling' },
      { id: 'gwh_26', name: 'Great Winter Hunt 2026', kind: 'event' },
    ]),
  ).toEqual([
    { value: 'all_time', name: 'All time' },
    { value: '3_days', name: 'Last 3 days' },
    { value: 'gwh_26', name: 'Great Winter Hunt 2026' },
  ]);
  expect(() => toPeriods([])).toThrow();
});

test('lookups read api.mouse.rip by MHCT ID, with a time period only when it narrows the records', () => {
  expect(choicesUrl('mousemaps')).toBe('https://api.mouse.rip/mhct/ids/mousemaps');
  expect(recordsUrl('loot', '246')).toBe('https://api.mouse.rip/mhct/records/loot/246');
  expect(recordsUrl('loot', '246', 'all_time')).toBe('https://api.mouse.rip/mhct/records/loot/246');
  expect(recordsUrl('mouse', '384', '3_months')).toBe('https://api.mouse.rip/mhct/records/mouse/384-3_months');
  expect(
    toChoices([
      { mhct_id: 384, name: 'Glazy', kind: 'mouse', id: 192, type: 'glazed' },
      { mhct_id: 146, name: 'Nice List', kind: 'map', id: null, type: null },
    ]),
  ).toEqual([
    { value: '384', name: 'Glazy', type: 'glazed', kind: 'mouse', aliases: ['Glazy Mouse'] },
    { value: '146', name: 'Nice List' },
  ]);
  expect(() => toChoices({ error: 'down' })).toThrow();
});

test('convertible rows with no opens are left out rather than dividing by zero', () => {
  const reward = {
    item: 'Gold',
    total: 10,
    total_items: 50,
    single_opens: 10,
    times_with_any: 5,
    min_item_quantity: 1,
    max_item_quantity: 9,
    item_gold_value: null,
    item_sb_value: null,
  };
  const data = results('convertible', [reward, { ...reward, item: 'Nothing', total: 0 }]);
  expect(data.rows.map((row) => row[0])).toEqual(['Gold']);
  expect(data.rows[0][1]).toBe(5);
});

test('each MHCT tool name leads to a local destination in site search', async () => {
  const { getStaticSearchRecords, searchRecords } = await import('@/lib/search');
  const records = getStaticSearchRecords();
  const destinations = {
    'Map Helper': '/map-planner',
    'Scavenger Helper': '/scavenger-map-planner',
    'Attraction Rate': '/mouse-attraction',
    Looter: '/loot-drops',
    Mapper: '/map-clues',
    'Reverse Mapper': '/maps-by-clue',
    Converter: '/convertible-contents',
    'Reverse Converter': '/convertibles-by-item',
  };
  for (const [name, path] of Object.entries(destinations)) {
    expect(
      searchRecords(records, name)
        .slice(0, 5)
        .map((record) => record.href),
    ).toContain(path);
  }
});

test('scavenger quantities leave years in item names and accept copied map lists', () => {
  const options = [
    { name: '2017 Charm', value: '2262' },
    { name: "King's Coin", value: '5' },
    { name: 'Scrap Metal', value: '246' },
    { name: 'Charm', value: '6' },
  ];
  expect(matchItems('2017 Charm (1/2)\n2017 Charm x3\n1. King’s Coin × 2\n2) 4 × Scrap   Metal', options)).toEqual({
    items: options.slice(0, 3),
    unknown: [],
  });
});

test('malformed MHCT rows fail the lookup instead of displaying an empty name or a false count', () => {
  expect(() => toChoices([{ name: 'Missing ID' }])).toThrow();
  expect(() => toChoices([{ mhct_id: 123 }])).toThrow();
  expect(() => toDrops([{}])).toThrow();
  expect(() => toDrops([{ ...drop, drop_pct: null }])).toThrow();
  expect(() => results('mouse', [{ ...hunt, rate: 'unknown' }])).toThrow();
  expect(() => results('map', [{ mouse: 'Toy', rate: 100, total_maps: 5 }])).toThrow();
  expect(toDrops([{ ...drop, drop_pct: '12.5', stage: null }])[0].drop_pct).toBe(12.5);
});

test('alternate loot names match one item and keep its game type', () => {
  const choices = toChoices([
    { mhct_id: 175, name: 'Bolt of Cloth', type: 'bolt_of_cloth_craft_item' },
    { mhct_id: 175, name: 'Bolts of Cloth', type: null },
    { mhct_id: 175, name: 'Bolts of Cloth', type: null },
  ]);
  expect(choices).toEqual([
    {
      name: 'Bolt of Cloth',
      value: '175',
      type: 'bolt_of_cloth_craft_item',
      kind: 'item',
      aliases: ['Bolts of Cloth'],
    },
  ]);
  expect(matchItems('2 Bolts of Cloth\nBolt of Cloth (1/2)', choices)).toEqual({
    items: choices,
    unknown: [],
  });
});

test('scavenger checks grouped quantities and progress without stripping commas from names', () => {
  const options = [
    { name: 'Scrap Metal', value: '1' },
    { name: '2017 Charm', value: '2' },
    { name: 'One, Two', value: '3' },
  ];
  expect(matchItems('1,200 × Scrap Metal\r2017 Charm (1,002/1,500)\rOne, Two x1,000', options)).toEqual({
    items: options,
    unknown: [],
  });
  expect(matchItems('1,2 × Scrap Metal', options).items).toEqual([]);
});

test('an alias never overrides an exact name or guesses between two items', () => {
  const cloth = { name: 'Cloth', value: '1' };
  const options = [
    cloth,
    { name: 'Silk', value: '2', aliases: ['Cloth', 'Fabric'] },
    { name: 'Cotton', value: '3', aliases: ['Fabric'] },
  ];
  expect(matchItems('Cloth\n2 Fabric', options)).toEqual({ items: [cloth], unknown: ['2 Fabric'] });
});

test('impossible sample counts and rates go to retry', () => {
  expect(() => toDrops([{ ...drop, total_catches: -1 }])).toThrow();
  expect(() => toDrops([{ ...drop, total_catches: 3.5 }])).toThrow();
  expect(() => toDrops([{ ...drop, drop_pct: 101 }])).toThrow();
  expect(() => results('mouse', [{ ...hunt, rate: 10001 }])).toThrow();
  expect(() => results('map', [{ mouse: 'Toy', rate: 100, seen_maps: 6, total_maps: 5 }])).toThrow();
});

test('single-open chances are independent of missing quantity ranges and currency prices', () => {
  const reward = {
    item: 'Gouda',
    total: 10,
    total_items: 20,
    single_opens: 10,
    times_with_any: 5,
    item_gold_value: 30,
  };
  const result = results('convertible', [reward]);
  expect(result.rows[0]).toEqual(['Gouda', 2, 50, null, 60, null]);
  expect(result.summary).toBe('Average value per open: 60 gold');
  expect(results('convertible', [{ ...reward, item_gold_value: null, item_sb_value: 0.2 }]).summary).toBe(
    'Average value per open: 0.4 SUPER|brie+',
  );
  expect(() => results('convertible', [{ ...reward, times_with_any: 11 }])).toThrow();
});

test('quantity prefixes preserve a parenthesized year even when the unnumbered item exists', () => {
  const options = [
    { name: 'Defeat the Frost King', value: '1' },
    { name: 'Defeat the Frost King (2025)', value: '2' },
    { name: 'Rescue the SUPER|brie+ Factory! (2025)', value: '3' },
  ];
  expect(matchItems('1,200 × Defeat the Frost King (2025)\n2 Rescue the SUPER|brie+ Factory! (2025)', options)).toEqual(
    {
      items: options.slice(1),
      unknown: [],
    },
  );
});

test('an X starting the item name survives a pasted count', () => {
  const options = [
    { name: 'XL Winter Supply Kit', value: '1' },
    { name: 'L Winter Supply Kit', value: '2' },
  ];
  expect(matchItems('3 XL Winter Supply Kit (1/5)\n3xXL Winter Supply Kit', options)).toEqual({
    items: [options[0]],
    unknown: [],
  });
});

test('scavenger aliases preserve punctuation and never decide between ambiguous items', () => {
  const cheese = { mhct_id: 114, name: 'SUPER|brie+', type: 'super_brie_cheese', kind: 'item' };
  const items = toChoices([cheese]);
  expect(matchItems('SB+\nSB\nSUPER|brie+', items)).toEqual({ items, unknown: [] });
  const conflict = toChoices([
    cheese,
    { mhct_id: 500, name: 'Other', type: 'other', kind: 'item' },
    { mhct_id: 500, name: 'SB' },
  ]);
  expect(matchItems('SB\nSB+', conflict)).toEqual({ items: [conflict[0]], unknown: ['SB'] });
});
