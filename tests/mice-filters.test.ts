/**
 * The /mice browser and minlucks filters: where a mouse lives, its group and event, and the stats they sort by.
 */
import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import miceSearch from '@/data/generated/mice-search.json';
import regionData from '@/data/locations.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import type { IndexedMouse } from '@/lib/client-index';
import { getAllMice, mouseSlug } from '@/lib/game-data';
import {
  EVENT_GROUP,
  EVENT_NONE,
  EVENT_ONLY,
  NO_FILTERS,
  eventsOf,
  filtersFromParams,
  groupsOf,
  hasPlaceOrGroupFilter,
  isMouseSort,
  knownFilters,
  mouseEvent,
  mouseFilter,
  mouseStat,
  sortMice,
  subgroupsOf,
  writeFilterParams,
  type FilterableMouse,
  type MouseFilters,
} from '@/lib/mice-filters';
import { highestPowerMarkdown, mouseFilterLinksMarkdown } from '@/lib/mice-filters-markdown';
import { mousePlaces, mouseRegions } from '@/lib/mice-filters-places';
import { powerRank } from '@/lib/mouse-extras';
import { rankMice, type RankedMouse } from '@/lib/rankings';
import { MouseSchema } from '@/types';
import { setMinlucks, slimMouse } from '../scripts/catalog';

const mice = miceSearch as IndexedMouse[];
const places = mousePlaces();
const regions = mouseRegions();
const groups = groupsOf(mice).map((name) => ({ name, subgroups: subgroupsOf(mice, name) }));
const events = eventsOf(mice);

/** The names of the mice the filters leave, in name order. */
const names = (filters: Partial<MouseFilters>, list: FilterableMouse[] = mice) => {
  const matches = mouseFilter({ ...NO_FILTERS, ...filters }, places);
  return list
    .filter(matches)
    .map((mouse) => mouse.name)
    .sort((a, b) => a.localeCompare(b));
};

describe('the mouse index', () => {
  test('has every mouse with its power, points, gold, and areas', () => {
    const glazy = mice.find((mouse) => mouse.name === 'Glazy Mouse');
    expect(glazy).toMatchObject({ points: 50000, gold: 10000, wisdom: 3600 });
    expect(glazy?.power).toBeGreaterThan(0);
    expect(glazy?.env).toContain('winter_hunt_grove');
  });

  test("matches the game data's power, which the catch rate estimator also uses", () => {
    const catalog = buildCatalog(raw as unknown as RawCatchRateData);
    const differ = mice.filter((mouse) => catalog.mice.get(mouse.type)?.power !== mouse.power).map((m) => m.name);
    expect(differ).toEqual([]);
  });

  test('a mouse missing from the minimum luck sheet has no known values on refresh or offline rebuild', () => {
    const { minlucks: _missing, ...glazy } = getAllMice().find((mouse) => mouse.type === 'glazed')!;
    expect(slimMouse(glazy).minlucks).toEqual({});
    setMinlucks([glazy]);
    expect(MouseSchema.parse(glazy).minlucks).toEqual({});
  });

  test('is what the update script writes from mice.json', () => {
    const fromScript = getAllMice().map((mouse) => JSON.stringify(slimMouse(mouse)));
    const stored = mice.map(({ best: _best, ...mouse }) => JSON.stringify(mouse));
    expect(stored).toEqual(fromScript);
  });
});

describe('places', () => {
  test('cover every area a mouse lives in, with one slug each', () => {
    const ids = new Set(places.map((place) => place.id));
    expect([...new Set(mice.flatMap((mouse) => mouse.env ?? []))].filter((id) => !ids.has(id))).toEqual([]);
    expect(new Set(places.map((place) => place.slug)).size).toBe(places.length);
  });

  test('use the location page slug and region where there is a page', () => {
    const pages = new Map(regionData.flatMap((region) => region.locations.map((l) => [l.id, region.id] as const)));
    for (const place of places.filter((p) => p.region)) expect(pages.get(place.slug)).toBe(place.region);
    expect(places.find((place) => place.id === 'desert_oasis')).toMatchObject({ slug: 'living-garden' });
  });

  test('put event areas last, in no region', () => {
    const cinnamon = places.find((place) => place.name === 'Cinnamon Hill');
    expect(cinnamon).toMatchObject({ slug: 'cinnamon-hill', region: '' });
    const firstEvent = places.findIndex((place) => !place.region);
    expect(places.slice(firstEvent).every((place) => !place.region)).toBe(true);
    expect(places[0].name).toBe('Meadow');
  });
});

describe('links', () => {
  test('read back what they wrote', () => {
    const filters = {
      location: 'meadow',
      region: 'gnawnia',
      group: EVENT_GROUP,
      subgroup: 'Great Winter Hunt',
      event: '',
    };
    const params = new URLSearchParams('q=glazy');
    writeFilterParams(params, filters);
    expect(params.toString()).toBe(
      'q=glazy&location=meadow&region=gnawnia&group=Event+Mice&subgroup=Great+Winter+Hunt',
    );
    expect(filtersFromParams(params, places, regions)).toEqual(filters);
  });

  test('clear what is no longer set, and never write a subgroup without its group', () => {
    const params = new URLSearchParams('location=meadow&subgroup=Halloween&event=only');
    writeFilterParams(params, { ...NO_FILTERS, subgroup: 'Halloween' });
    expect(params.toString()).toBe('');
  });

  test('drop a location or region the site does not have', () => {
    const params = new URLSearchParams('location=atlantis&region=nowhere&subgroup=Halloween');
    expect(filtersFromParams(params, places, regions)).toEqual({
      location: '',
      region: '',
      group: '',
      subgroup: '',
      event: '',
    });
  });

  test('drop a group, subgroup, or event the site does not have', () => {
    const filters = { ...NO_FILTERS, group: 'Bogus Mice', subgroup: 'Halloween', event: 'Bogus' };
    expect(knownFilters(filters, groups, events)).toMatchObject({ group: '', subgroup: '', event: '' });
    const halloween = { ...NO_FILTERS, group: EVENT_GROUP, subgroup: 'Halloween', event: EVENT_ONLY };
    expect(knownFilters(halloween, groups, events)).toEqual(halloween);
    expect(knownFilters({ ...halloween, subgroup: 'Bogus' }, groups, events).subgroup).toBe('');
    // A page with no event filter drops one from a link.
    expect(knownFilters(halloween, groups).event).toBe('');
  });

  test('know their sorts', () => {
    expect(['name', 'points', 'gold', 'wisdom', 'power'].every(isMouseSort)).toBe(true);
    expect(isMouseSort('cheese')).toBe(false);
    expect(isMouseSort(null)).toBe(false);
  });

  test('count a place or group filter, but not a power type alone', () => {
    expect(hasPlaceOrGroupFilter(NO_FILTERS)).toBe(false);
    expect(hasPlaceOrGroupFilter({ ...NO_FILTERS, event: EVENT_NONE })).toBe(true);
  });
});

describe('filters', () => {
  test('a location finds the mice that live there', () => {
    const cinnamon = names({ location: 'cinnamon-hill' });
    expect(cinnamon).toContain('Glazy Mouse');
    expect(names({ location: 'living-garden' }).length).toBeGreaterThan(0);
    expect(names({ location: 'meadow' })).toContain('White Mouse');
  });

  test('a region finds the mice in any of its locations', () => {
    const gnawnia = names({ region: 'gnawnia' });
    expect(gnawnia).toEqual(expect.arrayContaining(names({ location: 'meadow' })));
    expect(gnawnia).toEqual(expect.arrayContaining(names({ location: 'mountain' })));
    expect(gnawnia).not.toContain('Glazy Mouse');
  });

  test('a mouse with no areas listed matches no location or region', () => {
    const tiger = mice.find((mouse) => mouse.name === 'Costumed Tiger Mouse');
    expect(tiger?.env).toBeUndefined();
    expect(names({ region: 'gnawnia' }, [tiger!])).toEqual([]);
    expect(names({}, [tiger!])).toEqual(['Costumed Tiger Mouse']);
  });

  test('a group and subgroup narrow to them', () => {
    const winter = names({ group: EVENT_GROUP, subgroup: 'Great Winter Hunt' });
    expect(winter).toContain('Glazy Mouse');
    expect(names({ group: EVENT_GROUP }).length).toBeGreaterThan(winter.length);
    // A subgroup on its own, as a hand-edited link might have, means nothing.
    expect(names({ subgroup: 'Great Winter Hunt' })).toHaveLength(mice.length);
  });

  test('the event filter keeps event mice, drops them, or keeps one event', () => {
    const only = names({ event: EVENT_ONLY });
    const none = names({ event: EVENT_NONE });
    expect(only).toContain('Glazy Mouse');
    expect(none).not.toContain('Glazy Mouse');
    expect(none).toContain('White Mouse');
    expect(only.length + none.length).toBe(mice.length);
    expect(names({ event: 'Great Winter Hunt' })).toEqual(names({ group: EVENT_GROUP, subgroup: 'Great Winter Hunt' }));
    expect(events).toEqual(expect.arrayContaining(['Great Winter Hunt', 'Halloween', 'Birthday']));
    expect(mouseEvent({ group: 'Indigenous Mice', subgroup: '' })).toBeUndefined();
  });

  test('filters combine with a power type', () => {
    const arcane = names({ region: 'gnawnia', weakTo: 'arcane' });
    expect(arcane.length).toBeGreaterThan(0);
    expect(arcane.every((name) => names({ region: 'gnawnia' }).includes(name))).toBe(true);
    // Every power type works equally well on Glazy Mouse, so it isn't weak to any one of them.
    expect(names({ location: 'cinnamon-hill', weakTo: 'arcane' })).not.toContain('Glazy Mouse');
  });
});

describe('sorting', () => {
  const sample: FilterableMouse[] = [
    { name: 'White Mouse', group: 'Indigenous Mice', points: 125, power: 50 },
    { name: 'Glazy Mouse', group: EVENT_GROUP, points: 50000, power: 1500 },
    { name: 'Brown Mouse', group: 'Indigenous Mice', points: 125 },
    { name: 'Acolyte Mouse', group: 'The Forgotten Mice', points: 20000, power: 18000 },
  ];

  test('stats go highest first, ties by name', () => {
    expect(sortMice(sample, 'points').map((m) => m.name)).toEqual([
      'Glazy Mouse',
      'Acolyte Mouse',
      'Brown Mouse',
      'White Mouse',
    ]);
  });

  test('a mouse with no figure goes last', () => {
    expect(sortMice(sample, 'power').map((m) => m.name)).toEqual([
      'Acolyte Mouse',
      'Glazy Mouse',
      'White Mouse',
      'Brown Mouse',
    ]);
    expect(mouseStat(sample[2], 'power')).toBeUndefined();
  });

  test('name order, and the list given is left alone', () => {
    expect(sortMice(sample, 'name').map((m) => m.name)).toEqual([
      'Acolyte Mouse',
      'Brown Mouse',
      'Glazy Mouse',
      'White Mouse',
    ]);
    expect(sample[0].name).toBe('White Mouse');
  });
});

describe('power rankings', () => {
  test('agree with the power rank on every mouse page', () => {
    const catalog = buildCatalog(raw as unknown as RawCatchRateData);
    const rows: RankedMouse[] = getAllMice().map((m) => ({
      slug: mouseSlug(m.type),
      name: m.name,
      group: m.group,
      subgroup: m.subgroup ?? '',
      points: m.points,
      gold: m.gold,
      wisdom: m.wisdom,
      power: m.effectivenesses?.power ?? 0,
    }));
    const rankBySlug = new Map(rankMice(rows, 'power').map(({ mouse, rank }) => [mouse.slug, rank]));
    const disagreements = getAllMice()
      .map((m) => ({
        name: m.name,
        page: powerRank(catalog.mice.values(), m.type)?.rank,
        list: rankBySlug.get(mouseSlug(m.type)),
      }))
      .filter(({ page, list }) => page !== list);
    expect(disagreements.slice(0, 10)).toEqual([]);
  });
});

describe('Markdown', () => {
  test('lists the highest-power mice, strongest first', () => {
    const markdown = highestPowerMarkdown(3);
    const rows = markdown.split('\n').filter((line) => line.startsWith('- '));
    expect(markdown.startsWith('## Highest power')).toBe(true);
    expect(rows).toHaveLength(3);
    const strongest = getAllMice().toSorted(
      (a, b) => (b.effectivenesses?.power ?? 0) - (a.effectivenesses?.power ?? 0),
    )[0];
    expect(rows[0]).toContain(strongest.name);
  });

  test('names the address filters each page takes', () => {
    expect(mouseFilterLinksMarkdown('/mice')).toContain('`sort`');
    expect(mouseFilterLinksMarkdown('/minlucks')).not.toContain('`sort`');
  });
});
