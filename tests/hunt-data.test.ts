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
    { value: '384', name: 'Glazy', type: 'glazed', kind: 'mouse' },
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
