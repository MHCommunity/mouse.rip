/**
 * The filter boxes on the locations, reference, hunting records, and rankings pages match names the way the items
 * and mice lists do: without punctuation, so a hunter who leaves out an apostrophe or a period still finds the name.
 * A link that names a region or group the site doesn't have shows everything.
 */
import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { Place } from '@/app/hunt-data/place';
import { knownRegion, locationResult } from '@/app/locations/location-directory';
import { filterRanked, knownGroup } from '@/app/mice/rankings/filter';
import items from '@/data/generated/game-items-search.json';
import mice from '@/data/generated/mice-search.json';
import titles from '@/data/generated/titles.json';
import regions from '@/data/locations.json';
import { materials, type Recipe } from '@/lib/crafting';
import { compactSearchParts, compactSearchText, hasSearchWords, searchWords } from '@/lib/normalize-search-text';
import { rankMice, type RankedMouse } from '@/lib/rankings';
import { gameItemRecordsFor, getStaticSearchRecords, searchRecords, toMouseRecord } from '@/lib/search';
import { WISDOM_BY_TITLE } from '@/lib/titles';

/** The names a filter leaves, given the names it started with. */
const found = (names: string[], query: string) =>
  names.filter((name) => hasSearchWords(compactSearchText(name), searchWords(query)));

describe('search words', () => {
  test.each([
    ['balacks cove', ['balacks', 'cove']],
    ["Balack's Cove", ['balacks', 'cove']],
    ['S.U.P.E.R. scum', ['super', 'scum']],
    ['  kings   arms ', ['kings', 'arms']],
    ['Café', ['cafe']],
    ['SUPER|brie+', ['superbrie']],
    ["' + .", []],
    ['', []],
  ])('%p is %p', (query, words) => {
    expect(searchWords(query)).toEqual(words);
  });

  test('a search with no words matches everything', () => {
    expect(hasSearchWords('anything', searchWords('...'))).toBe(true);
  });

  test('words match in any order, and every word has to be there', () => {
    expect(found(['Smoldering Stone Sentinel Trap'], 'sentinel smoldering')).toHaveLength(1);
    expect(found(['Smoldering Stone Sentinel Trap'], 'sentinel glazy')).toEqual([]);
  });

  test('parts are kept apart, so a word cannot match across two of them', () => {
    expect(compactSearchParts(["King's Arms", null, 'Gouda', 12.5, undefined, ''])).toBe('kingsarms gouda 125');
    expect(hasSearchWords(compactSearchParts(['Windmill', 'Marble']), searchWords('millmarble'))).toBe(false);
    expect(hasSearchWords(compactSearchParts(["King's Arms", '', 'Gouda']), searchWords('kings arms gouda'))).toBe(
      true,
    );
  });
});

describe('locations', () => {
  const names = regions.flatMap((region) => region.locations.map((location) => location.name));

  test.each([
    ['balacks cove', "Balack's Cove"],
    ['kings arms', "King's Arms"],
    ['kings gauntlet', "King's Gauntlet"],
    ['zugzwangs tower', "Zugzwang's Tower"],
    ['ss huntington', 'S.S. Huntington IV'],
    ["zugzwang's", "Zugzwang's Tower"],
  ])('%p finds %s', (query, name) => {
    expect(found(names, query)).toEqual([name]);
  });

  const area = { id: 'kings-arms', name: "King's Arms", mice: ['Glazy Mouse', 'Brown Mouse'], drops: ['Scrap Metal'] };

  test('a location matches by its name, its region, a mouse, or a drop', () => {
    expect(locationResult(area, 'Gnawnia', searchWords(''))).toEqual({ href: '/locations/kings-arms' });
    expect(locationResult(area, 'Gnawnia', searchWords('kings arms'))).toEqual({ href: '/locations/kings-arms' });
    expect(locationResult(area, 'Gnawnia', searchWords('gnawnia'))).toEqual({ href: '/locations/kings-arms' });
    expect(locationResult(area, 'Gnawnia', searchWords('glazy'))).toEqual({
      href: '/locations/kings-arms#local-mice',
      description: 'Glazy Mouse',
    });
    expect(locationResult(area, 'Gnawnia', searchWords('mouse'))).toEqual({
      href: '/locations/kings-arms#local-mice',
      description: 'Glazy Mouse and 1 more',
    });
    expect(locationResult(area, 'Gnawnia', searchWords('scrapmetal'))).toEqual({
      href: '/locations/kings-arms#local-loot',
      description: 'Scrap Metal',
    });
    expect(locationResult(area, 'Gnawnia', searchWords('acolyte'))).toBeUndefined();
  });

  test('a region the site does not have shows every region', () => {
    expect(knownRegion(regions, regions[0].id)).toBe(regions[0].id);
    expect(knownRegion(regions, 'bogus')).toBe('');
    expect(knownRegion(regions, '')).toBe('');
    expect(knownRegion(regions, null)).toBe('');
  });
});

describe('reference directories and hunting records', () => {
  const gear = (items as { name: string; classification: string }[])
    .filter((item) => item.classification === 'weapon' || item.classification === 'base')
    .map((item) => item.name);

  test('a trap is found without its apostrophe or periods', () => {
    expect(found(gear, 'zugzwangs').length).toBeGreaterThan(0);
    expect(found(gear, 'zugzwangs')).toEqual(found(gear, "zugzwang's"));
    expect(found(gear, 'super scum')).toEqual(['S.U.P.E.R. Scum Scrubber']);
  });

  test('initials are one word, not a search for each letter', () => {
    const matches = found(gear, 'S.U.P.E.R.');
    expect(matches).toContain('S.U.P.E.R. Scum Scrubber');
    expect(matches.filter((name) => !compactSearchText(name).includes('super'))).toEqual([]);
  });

  test('a row of hunting records matches across its cells', () => {
    const row = ["Balack's Cove", 'High Tide', 'Vanilla Stilton', 12.5, null];
    expect(hasSearchWords(compactSearchParts(row), searchWords('balacks'))).toBe(true);
    expect(hasSearchWords(compactSearchParts(row), searchWords('balacks cove stilton'))).toBe(true);
    expect(hasSearchWords(compactSearchParts(row), searchWords('low tide'))).toBe(false);
  });
});

describe('hunting record locations', () => {
  test.each([
    ['Twisted Garden', 'living-garden'],
    ['Cursed City', 'lost-city'],
    ['Sand Crypts', 'sand-dunes'],
    ['Living Garden', 'living-garden'],
  ])('%s links to its location page', (name, id) => {
    const html = renderToStaticMarkup(<Place linked name={name} stage="" />);
    expect(html).toContain(`href="/locations/${id}"`);
    expect(html).toContain(`/images/locations/${id}.png`);
    expect(html).toContain(name);
  });

  test('an event area with no page stays plain text', () => {
    expect(renderToStaticMarkup(<Place linked name="Event Area" stage="" />)).not.toContain('href=');
  });
});

describe('rankings', () => {
  // The search index has each mouse's wisdom, which is enough to rank by here.
  const ranked = rankMice(
    (mice as { type: string; name: string; group: string; subgroup?: string; wisdom?: number }[]).map(
      (mouse): RankedMouse => ({
        slug: mouse.type.replaceAll('_', '-'),
        name: mouse.name,
        group: mouse.group,
        subgroup: mouse.subgroup ?? '',
        points: 0,
        gold: 0,
        wisdom: mouse.wisdom ?? 0,
        power: 0,
      }),
    ),
    'wisdom',
  );
  const names = (group: string, query: string) => filterRanked(ranked, group, query).map(({ mouse }) => mouse.name);
  const glazy = ranked.find(({ mouse }) => mouse.name === 'Glazy Mouse')!.mouse;

  test('a name is found without its apostrophe', () => {
    expect(names('', 'fulmina')).toEqual(["Ful'Mina the Mountain Queen"]);
    expect(names('', "ful'mina")).toEqual(["Ful'Mina the Mountain Queen"]);
    expect(names('', 'GLAZY')).toEqual(['Glazy Mouse']);
  });

  test('no search and no group keeps every mouse, in rank order', () => {
    expect(filterRanked(ranked, '', '')).toEqual(ranked);
    expect(filterRanked(ranked, '', " ' ")).toEqual(ranked);
  });

  test('a group and a search apply together', () => {
    expect(names(glazy.group, 'glazy')).toEqual(['Glazy Mouse']);
    expect(names(glazy.group, 'fulmina')).toEqual([]);
    expect(filterRanked(ranked, glazy.group, '').every(({ mouse }) => mouse.group === glazy.group)).toBe(true);
  });

  test('a group the game does not have shows every group', () => {
    const all = ranked.map(({ mouse }) => mouse);
    expect(knownGroup(all, glazy.group)).toBe(glazy.group);
    expect(knownGroup(all, 'Bogus Mice')).toBe('');
    expect(knownGroup(all, '')).toBe('');
    expect(knownGroup(all, null)).toBe('');
  });
});

describe('site search', () => {
  const records = [
    ...getStaticSearchRecords(),
    ...gameItemRecordsFor(items as Parameters<typeof gameItemRecordsFor>[0]),
    ...(mice as Parameters<typeof toMouseRecord>[0][]).map(toMouseRecord),
  ];
  const first = (query: string) => searchRecords(records, query)[0];

  test('initials typed without their periods find the name', () => {
    expect(first('ss huntington')).toMatchObject({ title: 'S.S. Huntington IV', href: '/locations/ss-huntington-iv' });
    expect(first('super scum')?.title).toBe('S.U.P.E.R. Scum Scrubber');
  });

  test('a rank leads to its own entry on the Titles page', () => {
    const ranks = getStaticSearchRecords().filter((record) => record.kind === 'title');
    expect(ranks).toHaveLength(titles.length);
    for (const rank of ranks) expect(rank.href).toBe('/titles#' + rank.id.replace(/^title-/, ''));
    expect(first('knight')?.href).toBe('/titles#knight');
  });

  test('"cheese" offers the page that lists every bait', () => {
    expect(first('cheese')?.href).toBe('/items/type/bait');
    expect(first('brie cheese')?.title).toBe('Brie Cheese');
  });
});

describe('crafting', () => {
  test('planning a recipe works in a browser without Object.groupBy', () => {
    const part = (type: string, quantity = 1) => ({ type, name: type, quantity });
    const base: Recipe = {
      ...part('base', 2),
      result: part('base'),
      ingredients: [part('wood', 3)],
      ingredient_source: 'game',
    };
    const kit: Recipe = {
      ...part('kit'),
      result: part('kit'),
      ingredients: [part('base', 3), part('wood', 2)],
      ingredient_source: 'game',
    };
    const groupBy = Object.groupBy;
    // Safari before 17.4.
    (Object as { groupBy?: unknown }).groupBy = undefined;
    try {
      expect(materials(kit, 1, [kit, base], true).parts).toEqual([part('wood', 8)]);
    } finally {
      Object.groupBy = groupBy;
    }
  });
});

describe('titles', () => {
  test('the wisdom thresholds are the ones in the game data', () => {
    const fromGame = Object.fromEntries(
      (titles as { id: string; wisdom_required: number }[]).map((title) => [title.id, title.wisdom_required]),
    );
    expect(WISDOM_BY_TITLE).toEqual(fromGame);
  });
});
