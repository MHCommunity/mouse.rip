import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { csvRows, parseGearLink, parseInventoryExport, readGearText } from '@/lib/gear-import';

const catalog = buildCatalog(raw as unknown as RawCatchRateData);
const none = { weapons: [], bases: [], charms: [] };

/** One row the way MouseHunt Improved writes it: the item's fields, every cell quoted. */
const row = (type: string, name: string, classification: string, quantity: number) => ({
  item_id: 1,
  type,
  name,
  classification,
  quantity,
  thumbnail: 'https://www.mousehuntgame.com/images/items/x.jpg',
  limited_edition: false,
  is_tradable: false,
  is_givable: false,
});

const exported = {
  type: 'inventory',
  generated: '2026-12-30T12:00:00.000Z',
  data: [
    {
      category: 'Weapons',
      items: [
        row('mouse_deathbot_weapon', 'Mouse DeathBot', 'weapon', 1),
        row('500_pound_spiked_crusher_weapon', '500 Pound Spiked Crusher', 'weapon', 1),
        // Sold or given away: the export still lists it, with none left.
        row('ambush_weapon', 'Ambush Trap', 'weapon', 0),
      ],
    },
    { category: 'Bases', items: [row('stone_base', 'Stone Base', 'base', 1)] },
    { category: 'Charms', items: [row('power_trinket', 'Power Charm', 'trinket', 1500)] },
    { category: 'Cheeses', items: [row('brie_cheese', 'Brie Cheese', 'bait', 30)] },
  ],
};

/** The CSV export: a byte order mark, a header row, and each item with its category in front. */
function csv(groups: typeof exported.data) {
  const cell = (value: unknown) => `"${String(value).replaceAll('"', '""')}"`;
  const header = [
    'Category',
    'Item ID',
    'Item Type',
    'Item Name',
    'Classification',
    'Quantity',
    'Thumbnail',
    'Limited Edition',
    'Tradable',
    'Givable',
  ];
  const rows = groups.flatMap(({ category, items }) =>
    items.map((item) => [category, ...Object.values(item)].map(cell).join(',')),
  );
  return '\uFEFF' + [header.map(cell).join(','), ...rows].join('\n');
}

describe('an Inventory export from MouseHunt Improved', () => {
  test('reads the weapons, bases, and charms in the JSON file, leaving out what the hunter no longer has', () => {
    const result = parseInventoryExport(JSON.stringify(exported));
    expect(result?.items).toEqual({
      weapons: ['mouse_deathbot_weapon', '500_pound_spiked_crusher_weapon'],
      bases: ['stone_base'],
      charms: ['power_trinket'],
    });
  });

  test('reads the CSV file the same way', () => {
    expect(parseInventoryExport(csv(exported.data))?.items).toEqual(
      parseInventoryExport(JSON.stringify(exported))!.items,
    );
  });

  test('a name with a comma or a quote in it stays in its cell', () => {
    expect(csvRows('"a, b","say ""hi""",c\r\n"line\nbreak",2')).toEqual([
      ['a, b', 'say "hi"', 'c'],
      ['line\nbreak', '2'],
    ]);
  });

  test('another export or a gear list is not an inventory', () => {
    expect(parseInventoryExport(JSON.stringify({ type: 'mice', data: [] }))).toBeNull();
    expect(parseInventoryExport('Mouse DeathBot, Stone Base')).toBeNull();
    expect(parseInventoryExport('not json {')).toBeNull();
  });

  test('replaces or adds to the hunter’s list, and names gear newer than the game data', () => {
    const withNew = {
      ...exported,
      data: [
        ...exported.data,
        { category: 'Weapons', items: [row('brand_new_weapon', 'Brand New Trap', 'weapon', 1)] },
      ],
    };
    const result = readGearText(JSON.stringify(withNew), catalog, {
      weapons: ['mouse_deathbot_weapon', 'ambush_weapon'],
      bases: [],
      charms: [],
    });
    expect(result.source).toBe('inventory');
    expect(result.removed).toBe(1);
    expect(result.unknown).toEqual(['Brand New Trap']);
    expect(result.added.map((item) => item.name)).toEqual(['500 Pound Spiked Crusher', 'Stone Base', 'Power Charm']);
    // Adding keeps the Ambush Trap the hunter ticked; replacing takes the export as it is.
    expect(result.items.weapons).toEqual(['mouse_deathbot_weapon', 'ambush_weapon', '500_pound_spiked_crusher_weapon']);
    expect(result.complete?.weapons).toEqual(['mouse_deathbot_weapon', '500_pound_spiked_crusher_weapon']);
  });
});

describe('a pasted Best Setup link', () => {
  test('reads the gear MouseHunt Improved puts in the fragment', () => {
    const link =
      'https://mouse.rip/best-setup?location=meadow&cheese=cheddar_cheese#own_weapons=mouse_deathbot_weapon,ambush_weapon&own_bases=stone_base&own_charms=';
    expect(parseGearLink(link)).toEqual({
      weapons: ['mouse_deathbot_weapon', 'ambush_weapon'],
      bases: ['stone_base'],
      charms: [],
    });
    const result = readGearText(link, catalog, none, ['Clockwork Base']);
    expect(result.removed).toBe(0);
    expect(result.source).toBe('link');
    expect(result.complete?.bases).toEqual(['stone_base']);
  });

  test('a link without gear, or text that only starts like one, is read as a list', () => {
    expect(parseGearLink('https://mouse.rip/best-setup?location=meadow')).toBeNull();
    expect(readGearText('https://mouse.rip Stone Base', catalog, none).source).toBe('list');
  });
});

test('a list of names still goes through the gear list reader', () => {
  const result = readGearText('Mouse DeathBot\nStone Base', catalog, none);
  expect(result.source).toBe('list');
  expect(result.complete).toBeUndefined();
  expect(result.added.map((item) => item.name)).toEqual(['Mouse DeathBot', 'Stone Base']);
});
