import { expect, test } from 'bun:test';
import { groupDrops, lootTable, matchItems } from '@/lib/hunt-data';
import { deadline, drops, periods, results, tracker } from '@/lib/mhct';
import { GET } from '@/app/hunt-data/records/route';

const hunt = { location: 'Laboratory', stage: null, cheese: 'Gouda', total_hunts: 200 };
const [drop] = drops.parse([
  { ...hunt, total_catches: 100, total_drops: 50, min_amt: 2, max_amt: 2, drop_pct: '25.00' },
]);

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

test('public pages yield text, numeric shares, and a UTC deadline', () => {
  expect(
    periods(
      '<select id="timefilter"><option value="all_time">All Time</option><option value="3_days">Last 3 Days</option></select>',
    ),
  ).toEqual([
    { value: 'all_time', name: 'All time' },
    { value: '3_days', name: 'Last 3 days' },
  ]);
  expect(
    deadline('<h1 id="eventname">Snow &amp; Ice</h1><input id="countdownDate" value="Dec 16, 2026 16:00:00">'),
  ).toEqual({ name: 'Snow & Ice', timestamp: Date.UTC(2026, 11, 16, 16) });
  const table = (...cells: string[]) =>
    '<table><tr>' + cells.map((c) => '<td>' + c + '</td>').join('') + '</tr></table>';
  const history = tracker(
    table('<b>Grove</b>', '3', '2.4&#37;', '2026-12-11') + table('2026-12-11', 'Grove'),
    'history',
  );
  expect(history[0].title).toBe('Daily sightings');
  expect(history[1].rows[0]).toEqual(['Grove', 3, 2.4, '2026-12-11']);
  const stats = (hunter: string) =>
    tracker(table('Contributors', '300 - thanks') + table(hunter, '20') + table('1', 'Mobster'), 'stats');
  expect(stats('Hunter')[0].rows[0]).toEqual(['Contributors', 300]);
  expect(stats('Hunter').map((set) => set.title)).toContain('Top contributors');
  expect(stats('(private)').map((set) => set.title)).toEqual(['Submission totals', 'Untracked mice']);
  expect(() => tracker('<html></html>', 'stats')).toThrow();
});

test('records only accept supported lookup names and numeric item ids', async () => {
  for (const query of ['kind=constructor', 'kind=unknown', 'kind=loot&id=0', 'kind=mouse&id=x']) {
    const response = await GET(new Request('http://localhost/hunt-data/records?' + query));
    expect(response.status).toBe(400);
  }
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
    'Relic Hunter Tracker': '/relic-hunter-history',
    'Events Countdown': '/event-countdown',
    'MHCT Stats': '/mhct-stats',
  };
  for (const [name, path] of Object.entries(destinations)) {
    expect(
      searchRecords(records, name)
        .slice(0, 5)
        .map((record) => record.href),
    ).toContain(path);
  }
});
