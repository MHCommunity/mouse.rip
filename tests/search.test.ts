import { beforeAll, describe, expect, mock, test } from 'bun:test';

import catchRate from '@/data/generated/catch-rate.json';
import itemsSearch from '@/data/generated/game-items-search.json';
import locationAbbreviations from '@/data/location-abbreviations.json';
import miceSearch from '@/data/generated/mice-search.json';
import * as clientIndex from '@/lib/client-index';
import {
  getStaticSearchRecords,
  loadGameItemRecords,
  loadMouseRecords,
  normalizeSearchText,
  searchRecords,
  type SearchRecord,
} from '@/lib/search';

// On the site these are fetched from src/app/data; there's no server here, so read the same files directly.
mock.module('@/lib/client-index', () => ({
  ...clientIndex,
  loadItemIndex: () => Promise.resolve(itemsSearch),
  loadMouseIndex: () => Promise.resolve(miceSearch),
}));

let records: SearchRecord[] = [];

beforeAll(async () => {
  records = [...getStaticSearchRecords(), ...(await loadMouseRecords()), ...(await loadGameItemRecords())];
});

const top = (query: string, count = 1) => searchRecords(records, query).slice(0, count);
const titles = (query: string, count = 5) => top(query, count).map((record) => record.title);

describe('normalizeSearchText', () => {
  test.each([
    ['SUPER|brie+', 'super brie'],
    ['Ful’Mina’s Gift', 'ful mina s gift'],
    ['  Café   Crème  ', 'cafe creme'],
    ['Rank-up calculator', 'rank up calculator'],
    ['', ''],
  ])('%p → %p', (input, expected) => {
    expect(normalizeSearchText(input)).toBe(expected);
  });
});

describe('the record set', () => {
  test('has every kind of thing in it', () => {
    const kinds = new Set(records.map((record) => record.kind));
    for (const kind of ['page', 'mouse', 'group', 'location', 'item', 'guide', 'tool', 'title']) {
      expect(kinds.has(kind as SearchRecord['kind'])).toBe(true);
    }
  });

  test('generic descriptions stay searchable without repeating labels under results', () => {
    const [extensions] = top('browser add-ons');
    expect(extensions.href).toBe('/extensions');
    expect(extensions.subtitle).toBeUndefined();
    for (const record of records) {
      if (['guide', 'group', 'title'].includes(record.kind)) expect(record.subtitle).toBeUndefined();
    }
  });

  test('same-name destinations retain distinct labels', () => {
    const eggs = top('spring egg hunt', 10).filter((record) => record.title === 'Spring Egg Hunt');
    expect(eggs.map((record) => record.subtitle).sort()).toEqual(['Egg lookup', 'Event']);
    expect(top('egg lookup')[0].href).toBe('/reference/spring-egg-hunt');
  });

  test('ids are unique', () => {
    const seen = new Set<string>();
    const duplicates = records.filter((record) => seen.size === seen.add(record.id).size).map((record) => record.id);
    expect(duplicates).toEqual([]);
  });

  test('on-site links are paths and off-site ones are marked external', () => {
    const wrong = records.filter((record) => record.external !== /^https?:/.test(record.href) && record.external);
    expect(wrong.map((record) => record.href)).toEqual([]);
    expect(records.filter((record) => !record.external && !record.href.startsWith('/')).map((r) => r.href)).toEqual([]);
  });
});

describe('searchRecords', () => {
  test('nothing to search for finds nothing', () => {
    expect(searchRecords(records, '')).toEqual([]);
    expect(searchRecords(records, '   ')).toEqual([]);
    expect(searchRecords(records, '!!!')).toEqual([]);
  });

  test('respects the limit, keeping room for each kind of result', () => {
    const results = searchRecords(records, 'egg', 12);
    expect(results).toHaveLength(12);
    expect(new Set(results.map((record) => record.group)).size).toBeGreaterThan(1);
  });

  test.each(['Gold', 'Floating Islands', 'Valour Rift'])('a short list keeps the best match for %s', (query) => {
    for (const limit of [1, 3]) {
      expect(searchRecords(records, query, limit)[0]?.title).toBe(query);
    }
  });

  test.each([
    'Mouse Scale',
    'Indigenous Mice',
    'Baron/Baroness Title',
    'Location timers',
    'Minluck and catch rate tool',
  ])('a kind word in the exact name %s does not demote it', (query) => {
    expect(titles(query, 1)).toEqual([query]);
  });

  test('dictionary words are just words', () => {
    expect(() => searchRecords(records, 'constructor')).not.toThrow();
    expect(() => searchRecords(records, '__proto__ toString')).not.toThrow();
  });

  test.each([
    // A mouse by its short name, or with "mouse" on the end.
    ['glazy', 'Glazy Mouse'],
    ['glazy mouse', 'Glazy Mouse'],
    ['Abominable Snow', 'Abominable Snow Mouse'],
    ['draconic warden', 'Draconic Warden Mouse'],
    ['lycan', 'Lycan Mouse'],
    ['lycan minluck', 'Lycan Mouse'],
    ['where to catch acolyte mouse', 'Acolyte Mouse'],
    ['where can I catch a Lycan?', 'Lycan Mouse'],
    ['how do I catch zombie', 'Zombie Mouse'],
    ['where to hunt White Mouse', 'White Mouse'],
    ['how much does gouda cost', 'Gouda Cheese'],
    ['where to catch glazy', 'Glazy Mouse'],
    ['where to catch The Menace Mouse', 'The Menace Mouse'],
    ['The Menace minluck', 'The Menace Mouse'],
    ['where can I find Glazy Mouse?', 'Glazy Mouse'],
    ['how to get to floating islands', 'Floating Islands'],
    ['where to get scrap metal', 'Scrap Metal'],
    ['how do I get a Mouse Scale?', 'Mouse Scale'],
    ['where to find catch rate estimator', 'Catch rate estimator'],
    ['catch rate calculator', 'Catch rate estimator'],
    ['lost', 'Lost City'],
    // Apostrophes are optional.
    ["ful'mina", 'Ful’Mina the Mountain Queen'],
    ['fulmina', 'Ful’Mina the Mountain Queen'],
    // Complete names still work without spaces, including on phones.
    ['clockworkbase', 'Clockwork Base'],
    ['floatingislands', 'Floating Islands'],
    ['AbominableSnow Mouse', 'Abominable Snow Mouse'],
    ['abominablesnow', 'Abominable Snow Mouse'],
    ['fortrox', 'Fort Rox'],
    // An explicit plus distinguishes otherwise identical names.
    ['timers+', 'Timers+'],
    ['dlu+ gift box', 'DLU+ Gift Box'],
    ['dlu gift box', 'DLU Gift Box'],
    // A location beats a mouse whose name starts the same way.
    ['valour', 'Valour'],
    ['valour rift', 'Valour Rift'],
    ['floating', 'Floating Islands'],
    ['toxic', 'Toxic Spill'],
    ['gnawnia', 'Gnawnia'],
    ['fort rox', 'Fort Rox'],
    ['fort rocks', 'Fort Rox'],
    // Community shorthand.
    ['sb', 'SUPER|brie+'],
    ['frox', 'Fort Rox'],
    ['tse', 'Trap effects'],
    ['ml', 'Minlucks'],
    ['rh', 'Relic Hunter'],
    // Typos, on longer words.
    ['labyrnth', 'Labyrinth'],
    ['chedar', 'Cheddar Cheese'],
    ['abominabel', 'Abominable Snow Mouse'],
    // A four-letter word gets a near miss only when it matches nothing as typed.
    ['relc hunter', 'Relic Hunter Mouse'],
    ['glzy', 'Glazy Mouse'],
    // Two letters swapped count as one typo.
    ['brei', 'Brie Cheese'],
    // The site's own pages.
    ['minluck', 'Minlucks'],
    ['map planner', 'Map planner'],
    ['catch rate estimator', 'Catch rate estimator'],
    ['best setup', 'Best setup'],
    // The Blazing Ember Spear Trap's abbreviation is a word in this page's title.
    ['best', 'Best setup'],
    ['rank up', 'Rank-up calculator'],
    ['rankings', 'Mouse rankings'],
    ['spreadsheets', 'Spreadsheets'],
    ['relic hunter', 'Relic Hunter'],
    // Saying you're new finds the beginner's guide, not the Beginner's Luck item.
    ['beginner guide', 'MouseHunt Essentials Guide'],
    ['new player', 'MouseHunt Essentials Guide'],
    ['im a new player', 'MouseHunt Essentials Guide'],
    ["i'm new", 'MouseHunt Essentials Guide'],
    ['getting started', 'MouseHunt Essentials Guide'],
    ['coming back', 'Returning Players'],
    // Asking for a kind of thing steers towards it.
    ['vr guide', 'Valour Rift guide'],
    ['fabled', 'Fabled'],
  ])('%p finds %p first', (query, expected) => {
    // Titles are compared with plain apostrophes, as the data has both kinds.
    expect(titles(query, 1)[0]?.replace(/[‘’]/g, "'")).toBe(expected.replace(/[‘’]/g, "'"));
  });

  test('"cre" finds the catch rate estimator near the top', () => {
    expect(titles('cre', 2)).toContain('Catch rate estimator');
  });

  test.each([
    ['ssdb', 'Signature Series Denture Base'],
    ['cswbt', 'Chrome Storm Wrought Ballista Trap'],
    ['ct2', 'Chrome Slumbering Boulder Trap'],
    ['csos', 'Chrome School of Sharks Trap'],
  ])('the abbreviation %p finds %p first, labelled with it', (query, expected) => {
    const [first] = searchRecords(records, query, 1);
    expect(first?.title).toBe(expected);
    expect(first?.badge).toBeDefined();
  });

  test('a short word only matches at the start of a word', () => {
    // "sb" is SUPER|brie+, not every name with "sb" inside it.
    expect(searchRecords(records, 'sb').some((record) => /crossbow/i.test(record.title))).toBe(false);
  });

  test('a four-letter word that matches as typed does not also pull in near misses', () => {
    // "tide" is one letter from "time" and "ride", and "zomb" from "tomb".
    expect(
      searchRecords(records, 'tide').filter((record) => !/tide/i.test(`${record.title} ${record.keywords}`)),
    ).toEqual([]);
    expect(searchRecords(records, 'zomb').some((record) => /\btomb/i.test(record.title))).toBe(false);
  });

  test('every word has to match', () => {
    expect(searchRecords(records, 'glazy zzzzqqq')).toEqual([]);
  });

  test('asking for a guide puts guides first', () => {
    expect(top('valour guide', 3).every((record) => record.kind === 'guide')).toBe(true);
  });

  test('a mouse result carries the answer search shows inline', () => {
    const [glazy] = top('glazy');
    expect(glazy.kind).toBe('mouse');
    expect(glazy.href).toBe('/mice/glazed');
    expect(glazy.mouse?.minlucks.length).toBeGreaterThan(0);
    expect(glazy.badge).toMatch(/^Minluck \d+ \(/);
  });

  test('every mouse can be found by its own name', () => {
    const mice = records.filter((record) => record.kind === 'mouse');
    const missed = mice.filter((mouse) => !searchRecords(records, mouse.title, 40).includes(mouse));
    expect(missed.map((mouse) => mouse.title)).toEqual([]);
  }, 60_000);

  test('every location can be found by its own name, first', () => {
    const locations = records.filter((record) => record.id.startsWith('location-'));
    const missed = locations.filter((location) => searchRecords(records, location.title)[0] !== location);
    expect(missed.map((location) => `${location.title} → ${searchRecords(records, location.title)[0]?.title}`)).toEqual(
      [],
    );
  }, 60_000);

  test('a plural that stems differently still finds the name it is in', () => {
    // "curiosities" stems to "curiosity", which isn't in "curiosities".
    expect(titles('cluttergrin curiosities', 1)).toEqual(['Cluttergrin the Commodore of Curiosities']);
  });
});

describe('more shorthand', () => {
  test.each([
    ['bb', 'Bountiful Beanstalk'],
    ['lny', 'Lunar New Year'],
    ['sos', 'School of Sorcery'],
    ['mp', 'Moussu Picchu'],
    ['price', 'Markethunt'],
  ])('%p finds %p', (query, expected) => {
    expect(titles(query, 6).join(' | ')).toContain(expected);
  });

  test('"mopi guide" finds the guide first, not only the calculator', () => {
    expect(titles('mopi guide', 1)).toEqual(['Moussu Picchu guide']);
    expect(titles('mopi', 6)).toContain('Moussu Picchu guide');
  });
});

describe('weights', () => {
  const record = (id: string, title: string, extra: Partial<SearchRecord> = {}): SearchRecord => ({
    id,
    group: 'Pages',
    kind: 'page',
    title,
    href: `/${id}`,
    keywords: title.toLowerCase(),
    ...extra,
  });

  test('"timers" leads with the site\'s own timers, then the locations that have one, then the userscript', () => {
    for (const query of ['timers', 'timer']) {
      const found = titles(query, 6);
      expect(found[0]).toBe('Location timers');
      expect(found.slice(1, 5).sort()).toEqual(["Balack's Cove", 'Forbidden Grove', 'Seasonal Garden', 'Toxic Spill']);
      expect(found[5]).toBe('Timers+');
    }
  });

  test('a location with a timer still comes first for its own name', () => {
    expect(titles('seasonal garden', 1)).toEqual(['Seasonal Garden']);
    expect(titles('forbidden grove', 1)).toEqual(['Forbidden Grove']);
  });

  test('a weighted word finds a record that never mentions it, and sets how high', () => {
    const list = [
      record('named', 'Tides'),
      record('weighted', 'Something else', { weighting: { terms: { tide: 2000 } } }),
      record('unrelated', 'Nothing to see'),
    ];
    expect(searchRecords(list, 'tides').map((r) => r.id)).toEqual(['weighted', 'named']);
    // Below an exact name match, it still shows, further down.
    list[1].weighting = { terms: { tide: 50 } };
    expect(searchRecords(list, 'tides').map((r) => r.id)).toEqual(['named', 'weighted']);
  });

  test("a standing weight moves a record among the results but doesn't add it to them", () => {
    const list = [
      record('first', 'Cheese guide'),
      record('second', 'Cheese guide two', { weighting: { always: 5000 } }),
      record('third', 'Charm guide', { weighting: { always: 5000 } }),
    ];
    expect(searchRecords(list, 'cheese').map((r) => r.id)).toEqual(['second', 'first']);
    list[1].weighting = { always: -5000 };
    expect(searchRecords(list, 'cheese').map((r) => r.id)).toEqual(['first', 'second']);
  });
});

describe('home page examples', () => {
  test.each([
    ['Glazy', 'Glazy Mouse'],
    ['CRE', 'Catch rate estimator'],
    ['minluck', 'Minlucks'],
  ])('%p comes up as %p first', (query, expected) => {
    expect(titles(query, 1)).toEqual([expected]);
  });
});

describe('location abbreviations', () => {
  test('every abbreviated name is a location or region', () => {
    const names = new Set(records.filter((record) => record.kind === 'location').map((record) => record.title));
    expect(Object.keys(locationAbbreviations).filter((name) => !names.has(name))).toEqual([]);
  });

  test.each([
    ['GES', 'Gnawnian Express Station'],
    ['FW', 'Fiery Warpath'],
    ['SG', 'Seasonal Garden'],
    ['ZT', "Zugzwang's Tower"],
    ['WWR', 'Whisker Woods Rift'],
    ['BWR', 'Bristle Woods Rift'],
    ['bwrift', 'Bristle Woods Rift'],
    ['LG', 'Living Garden'],
    ['TG', 'Living Garden'],
    ['LC', 'Lost City'],
    ['SD', 'Sand Dunes'],
    ['KG', "King's Gauntlet"],
    ['BC', "Balack's Cove"],
    ['FI', 'Floating Islands'],
    ['DD', 'Draconic Depths'],
    ['ToC', 'Table of Contents'],
    ['VR', 'Valour Rift'],
    ['MP', 'Moussu Picchu'],
    ['frox', 'Fort Rox'],
  ])('%p finds %p first', (query, expected) => {
    expect(titles(query, 1)).toEqual([expected]);
  });

  test.each([
    ['FR', ['Furoma Rift', 'Fort Rox']],
    ['SC', ['Sunken City', 'Sand Dunes']],
  ])('%p stands for more than one, and finds them all first', (query, expected) => {
    expect(titles(query, expected.length)).toEqual(expected);
  });

  test('an abbreviation also finds the guides and tools for the location', () => {
    expect(titles('bwr', 6)).toEqual(
      expect.arrayContaining(['Bristle Woods Rift', 'Bristle Woods Rift guide', 'Bristle Woods Rift sand calculator']),
    );
  });

  test('the abbreviation shows beside the name, unless it only shortens it', () => {
    const byTitle = (title: string) => records.find((record) => record.kind === 'location' && record.title === title);
    expect(byTitle('Seasonal Garden')?.badge).toBe('SG');
    expect(byTitle('Moussu Picchu')?.badge).toBe('MP');
    expect(byTitle('Labyrinth')?.badge).toBeUndefined();
  });

  test('a name typed without its spaces finds the names it starts', () => {
    expect(titles('bristlewoods', 2)).toEqual(['Bristle Woods', 'Bristle Woods Rift']);
  });

  test('every location key is one the estimator and Best setup know', () => {
    const known = new Set(catchRate.locations.map((location) => location.id));
    const keys = records.flatMap((record) => (record.environment ? [record.environment] : []));
    expect(keys.length).toBeGreaterThan(60);
    expect(keys.filter((key) => !known.has(key))).toEqual([]);
  });
});

describe('questions', () => {
  test('a question that finds nothing as asked finds what it asks about, then the tool for it', () => {
    const [first, second] = searchRecords(records, 'best trap for sunken city');
    expect(first?.title).toBe('Sunken City');
    expect(second?.title).toBe('Best setup at Sunken City');
    expect(second?.href).toBe('/best-setup?location=sunken_city');
    expect(titles('bwr best setup', 2)).toEqual(['Bristle Woods Rift', 'Best setup at Bristle Woods Rift']);
  });

  test('maps and clues for a mouse offer Maps by clue', () => {
    expect(titles('map clues glazy', 2)).toEqual(['Glazy Mouse', 'Maps by clue']);
  });

  test.each([
    ['cheese for zokor', 'Zokor'],
    ['best cheese for seasonal garden', 'Seasonal Garden'],
    ['best trap for glazy', 'Glazy Mouse'],
  ])('%p finds %p first, with no Best setup link', (query, expected) => {
    const found = searchRecords(records, query);
    expect(found[0]?.title).toBe(expected);
    expect(found.some((record) => record.href.startsWith('/best-setup?'))).toBe(false);
  });

  test('a short list keeps the thing asked about', () => {
    expect(titles('best trap for sunken city', 1)).toEqual(['Sunken City']);
    expect(searchRecords(records, 'best trap for sunken city', 1)).toHaveLength(1);
  });

  test.each([
    ['best setup', 'Best setup'],
    ['best trap', 'Best setup'],
    ['cheese', 'Cheese'],
    ['map clues', 'Map clues'],
  ])('words that are a name as typed still find it: %p', (query, expected) => {
    expect(titles(query, 1)).toEqual([expected]);
  });

  test('a question with a word nothing has still finds nothing', () => {
    expect(searchRecords(records, 'zzzzqqq for the best trap')).toEqual([]);
  });
});

test('hunting questions lead with the named mouse or a choice of directories', () => {
  for (const question of ['how to catch Acolyte', 'where to hunt Acolyte', 'where can I hunt for an Acolyte Mouse?']) {
    expect(top(question)[0]?.href).toBe('/mice/acolyte');
  }
  expect(top('where to hunt', 2).map((row) => row.href)).toEqual(['/mice', '/locations']);
  expect(top('map route')[0]?.href).toBe('/map-planner');
  expect(top('trap upgrade')[0]?.href).toBe('/guides/trap-progression');
  for (const question of ['gold farming', 'farm gold', 'where to farm gold', 'gold per hunt', 'gph']) {
    const match = top(question)[0];
    expect(match.href).toBe('/best-setup?aim=gold');
    expect(match.subtitle).toContain('before bait and charm costs');
  }
});
