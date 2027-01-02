import { describe, expect, spyOn, test } from 'bun:test';

import gameItems from '@/data/generated/game-items.json';
import mapIds from '@/data/generated/map-ids.json';
import mapRelations from '@/data/generated/map-relations.json';
import miceAttraction from '@/data/generated/mice-attraction.json';
import mice from '@/data/generated/mice.json';
import mouseMaps from '@/data/generated/mouse-maps.json';
import locations from '@/data/locations.json';
import {
  EVENT_NAMES,
  LIBRARY_ENVELOPES,
  MAP_GROUP_MAPS,
  libraryAssignments,
  libraryTasksForMouse,
  locationIdForName,
  m400Locations,
  mapGroupLabel,
  mapGroups,
  mapGroupsForLocation,
  mapGroupsForMouse,
  masteryForMouse,
  mouseNotes,
  pastMaps,
  pastMapsForChest,
  pastMapSummary,
  plannerMapGroups,
  powerTypeMastery,
} from '@/lib/upstream-data';
import { matchMapGroups } from '@/lib/upstream-map-match';
import {
  buildLibraryAssignments,
  buildM400Locations,
  buildMapGroups,
  buildMousePortraits,
  buildPowerTypeMastery,
  extraDataFiles,
  mouseNameIndex,
  parseLibraryTask,
} from '../scripts/update-extra-data.js';

const sample = [
  { id: 1, type: 'bookborn', name: 'Bookborn Mouse' },
  { id: 2, type: 'effervescent', name: 'Effervescent Mouse' },
  { id: 3, type: 'student_of_the_cheese_fang', name: 'Student of the Cheese Fang Mouse' },
  { id: 4, type: 'mystic_pawn', name: 'Mystic Pawn' },
  { id: 5, type: 'bark', name: 'Bark Mouse' },
  { id: 6, type: 'sorcerer', name: 'Sorcerer Mouse' },
  { id: 7, type: 'glazed', name: 'Glazy Mouse', abbreviated_name: 'Glazy' },
];
const index = mouseNameIndex(sample);
const idOf = (type: string) => mice.find((mouse) => mouse.type === type)!.id;
const mouseIds = new Set(mice.map((mouse) => mouse.id));

describe('update-extra-data builders', () => {
  test('map groups keep each category in order, with mouse ids and subcategory notes', () => {
    const groups = buildMapGroups(
      {
        skyport: {
          categories: [
            { name: 'Dock', subtitle: 'SPS/SRR', mice: ['bookborn', { mouse: 'bark', subcategory: 'abc' }, 'nobody'] },
            { name: 'Empty', mice: ['nobody'] },
          ],
          subcategories: [{ id: 'abc', name: 'Aurora Bocconcini (ABC)' }],
        },
        broken: { mice: [] },
      },
      sample,
    );
    expect(groups).toEqual({
      skyport: [{ name: 'Dock', subtitle: 'SPS/SRR', mice: [{ id: 1 }, { id: 5, note: 'Aurora Bocconcini (ABC)' }] }],
    });
    expect(() => buildMapGroups([], sample)).toThrow();
  });

  test('task lines resolve the mouse they name, with the count, place, and trap', () => {
    expect(parseLibraryTask('2 Effervescent Mice using a Tactical trap', index)).toEqual({
      text: '2 Effervescent Mice using a Tactical trap',
      mouse: 2,
      count: 2,
      power: 'tactical',
    });
    expect(parseLibraryTask('1 Bookborn Mouse', index)).toMatchObject({ mouse: 1, count: 1 });
    expect(parseLibraryTask('Glazy Mice', index)).toEqual({ text: 'Glazy Mice', mouse: 7 });
    expect(parseLibraryTask('6 Students of the Cheese Fang Mice', index)).toMatchObject({ mouse: 3, count: 6 });
    expect(parseLibraryTask('8 Mystic Pawns using Wooden Base with Target', index)).toMatchObject({
      mouse: 4,
      using: 'Wooden Base with Target',
    });
    expect(parseLibraryTask('Collect intel from Bark Mice in the Living Garden', index)).toEqual({
      text: 'Collect intel from Bark Mice in the Living Garden',
      mouse: 5,
      location: 'Living Garden',
    });
  });

  test('task lines with no mouse stay as text', () => {
    for (const text of [
      '10 mice in the Seasonal Garden using a Tactical trap',
      '1 Mouse in the Seasonal Garden using Zugzwang’s First Move',
      'Craft 1 Zurreal’s Folly',
      'Collect 3 Warp Nails from Realm Rippers (in the Forbidden Grove)',
    ]) {
      expect(parseLibraryTask(text, index)).toEqual({ text });
    }
  });

  test('assignments drop repeated lines and the game’s stray comma', () => {
    const built = buildLibraryAssignments(
      {
        envelope: {
          name: 'Library Research',
          assignments: [
            {
              name: 'Library Power Type Assignment',
              tasks: [
                { title: 'Three of the following:, with one of each', text: ['1 Bookborn Mouse', '1 Bookborn Mouse'] },
                { title: null, text: null },
              ],
            },
          ],
        },
      },
      sample,
    );
    expect(built.envelope.assignments[0].tasks).toEqual([
      { title: 'Three of the following, with one of each', items: [{ text: '1 Bookborn Mouse', mouse: 1, count: 1 }] },
    ]);
  });

  test('M400 lists skip the area’s other names, misspellings, and repeats', () => {
    expect(
      buildM400Locations(
        { forbidden_grove: ['Acolyte Realm', 'Sorceror', 'Forbidden Grove', 'Barks', 'Bark'], meadow: ['Meadow'] },
        sample,
      ),
    ).toEqual({ forbidden_grove: { name: 'Acolyte Realm', mice: [6, 5] }, meadow: { name: 'Meadow', mice: [] } });
  });

  test('event portraits keep the regular image and reject broken pairs', () => {
    const row = (event: string) => ({
      id: 7,
      type: 'glazed',
      event,
      images: { large: `https://www.mousehuntgame.com/images/mice/large/${event}_v2.jpg` },
    });
    const standard = row('standard');
    const winter = row('gwh');
    expect(buildMousePortraits([standard, winter], sample)).toEqual({ 7: { standard: 'standard_v2', gwh: 'gwh_v2' } });
    expect(() => buildMousePortraits([winter], sample)).toThrow();
    expect(() => buildMousePortraits([standard, winter, winter], sample)).toThrow();
    expect(() => buildMousePortraits([standard, { ...winter, id: 4 }], sample)).toThrow();
    expect(() => buildMousePortraits([standard, { ...winter, images: { large: '../wrong.jpg' } }], sample)).toThrow();
  });

  test('mastery lists become mouse ids', () => {
    expect(buildPowerTypeMastery({ hydro: ['bark', 'nobody', 'bark'], broken: null }, sample)).toEqual({ hydro: [5] });
  });

  test('a failing feed is left out so the previous file stays', async () => {
    using warn = spyOn(console, 'warn').mockImplementation(() => {});
    const files = await extraDataFiles(sample, async (endpoint: string) => {
      if (endpoint === 'map/groups') throw new Error('down');
      if (endpoint === 'mice-powertype-mastery') return { hydro: ['bark'] };
      return {};
    });
    expect(files).toEqual({ 'powertype-mastery': { hydro: [5] } });
    expect(warn).toHaveBeenCalledTimes(4);
    for (const feed of ['map-groups', 'library-assignments', 'm400-locations', 'mice-image-variants']) {
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(`::warning::${feed} not updated`));
    }
  });
});

describe('map groups', () => {
  test('every upstream group list names a map MHCT knows, and a location the site has', () => {
    const siteIds = new Set(locations.flatMap((region) => region.locations.map((location) => location.id)));
    for (const key of Object.keys(mapGroups)) expect(MAP_GROUP_MAPS[key]).toBeDefined();
    for (const { map, location } of Object.values(MAP_GROUP_MAPS)) {
      expect(mapIds).toHaveProperty([map]);
      if (location) expect(siteIds.has(location)).toBe(true);
    }
    for (const categories of Object.values(mapGroups)) {
      for (const category of categories) for (const mouse of category.mice) expect(mouseIds.has(mouse.id)).toBe(true);
    }
  });

  test('a mouse page names its category on each map', () => {
    const groups = mapGroupsForMouse(idOf('sly_skulking_scrapper'));
    expect(groups.find((group) => group.map === 'Cerulean Skyport Map')).toMatchObject({
      category: 'Dock',
      subtitle: 'SPS/SRR',
    });
    expect(mapGroupLabel({ name: 'Dock', subtitle: 'SPS/SRR' })).toBe('Dock (SPS/SRR)');
    expect(mapGroupLabel({ name: 'Standard', subtitle: 'Standard' })).toBe('Standard');
  });

  test('Glazy Mouse sits in the winter lists’ Ice Fortress groups', () => {
    const maps = mapGroupsForMouse(idOf('glazed')).map((group) => group.map);
    expect(maps).toEqual(expect.arrayContaining(['Naughty List', 'Nice List']));
  });

  test('a location page gets the map hunted there', () => {
    expect(mapGroupsForLocation('fort-rox').map((entry) => entry.map)).toEqual(['Fort Rox Map']);
    expect(mapGroupsForLocation('meadow')).toEqual([]);
  });

  test('the planner matches the smallest map holding the mice, and lists shared group sets together', () => {
    const groups = plannerMapGroups();
    const skyport = mapGroups.cerulean_skyport.flatMap((category) => category.mice.map((mouse) => mouse.id));
    const match = matchMapGroups([...skyport.slice(0, 4), idOf('glazed')], groups);
    expect(match?.maps).toEqual(['Cerulean Skyport Map']);
    expect(match?.other).toEqual([idOf('glazed')]);

    const winter = mapGroups.naughty_f_list[1].mice.slice(0, 3).map((mouse) => mouse.id);
    expect(matchMapGroups(winter, groups)?.maps).toEqual(
      expect.arrayContaining(['Naughty List', 'Nice List', "New Year's Party Map"]),
    );
  });

  test('the planner leaves mixed lists alone', () => {
    const groups = plannerMapGroups();
    expect(matchMapGroups([idOf('glazed'), idOf('abominable_snow')], groups)).toBeUndefined();
  });
});

describe('Library assignments', () => {
  test('the Crystal Library envelopes are there, and their mice count toward them', () => {
    for (const type of LIBRARY_ENVELOPES) expect(libraryAssignments[type]).toBeDefined();
    expect(libraryTasksForMouse(idOf('bookborn'))).toContainEqual({
      type: 'library_research_assignment_convertible',
      name: 'Library Research',
      assignments: ['Library Mice Assignment', 'Library Power Type Assignment'],
    });
    expect(libraryTasksForMouse(idOf('glazed'))).toEqual([]);
  });

  test('every resolved mouse exists', () => {
    for (const envelope of Object.values(libraryAssignments)) {
      for (const assignment of envelope.assignments) {
        for (const task of assignment.tasks) {
          for (const item of task.items) if (item.mouse !== undefined) expect(mouseIds.has(item.mouse)).toBe(true);
        }
      }
    }
  });
});

describe('M400 locations', () => {
  test('every place resolves to a location page', () => {
    const entries = m400Locations();
    expect(entries.length).toBeGreaterThan(40);
    for (const entry of entries) expect(entry.location).toBeDefined();
    expect(entries.find((entry) => entry.environment === 'zugzwang_library')?.mice).toContain(idOf('effervecent'));
    expect(locationIdForName('Cursed City')).toBe('lost-city');
    expect(locationIdForName('SS Huntington IV')).toBe('ss-huntington-iv');
  });
});

describe('power type mastery', () => {
  test('a mouse counts toward its power type', () => {
    expect(masteryForMouse(idOf('mermaid'))).toEqual(['hydro']);
    for (const ids of Object.values(powerTypeMastery)) for (const id of ids) expect(mouseIds.has(id)).toBe(true);
  });
});

describe('mouse notes', () => {
  test('cover exactly the mice with no location, each with an MHWiki source', () => {
    const attraction = miceAttraction as Record<string, unknown[]>;
    const unplaced = mice
      .filter((mouse) => !attraction[mouse.id]?.length && !mouse.environments?.length)
      .map((mouse) => mouse.type)
      .sort();
    expect(Object.keys(mouseNotes).sort()).toEqual(unplaced);
    for (const note of Object.values(mouseNotes)) {
      expect(note.source).toStartWith('https://mhwiki.hitgrab.com/wiki/index.php/');
      expect(note.where).not.toContain('·');
      if (note.event) expect(EVENT_NAMES[note.event]).toBeDefined();
    }
  });
});

describe('past maps', () => {
  const recordedMaps = new Set(
    Object.values(mouseMaps as Record<string, { map: string }[]>).flatMap((rows) => rows.map((row) => row.map)),
  );
  const relatedMaps = new Set(mapRelations.map((relation) => relation.map.name));

  test('cover every MHCT map with no scroll case relation', () => {
    const missing = [...recordedMaps].filter((map) => !relatedMaps.has(map)).sort();
    expect(pastMaps.map((entry) => entry.map).sort()).toEqual(missing);
  });

  test('every chest is a game item with that name, and every replacement a known map', () => {
    const items = new Map(gameItems.map((item) => [item.type, item.name]));
    for (const entry of pastMaps) {
      for (const chest of entry.chests) expect(items.get(chest.type)).toBe(chest.name);
      for (const name of entry.replacedBy ?? []) expect(recordedMaps.has(name) || name in mapIds).toBe(true);
      if (entry.event) expect(EVENT_NAMES[entry.event]).toBeDefined();
    }
  });

  test('chest pages find the maps that award them', () => {
    expect(pastMapsForChest('naughty_2020_list_chest_convertible').map((entry) => entry.map)).toEqual([
      'Naughty 2020 List',
    ]);
    expect(pastMapsForChest('rare_nice_2018_list_chest_convertible').map((entry) => entry.map)).toEqual([
      'Nice 2019 List',
      'Nice 2020 List',
    ]);
  });

  test('summaries say the event, years, and end date once', () => {
    const find = (map: string) => pastMaps.find((entry) => entry.map === map)!;
    expect(pastMapSummary(find('Eerie Halloween Map'))).toBe('Halloween 2016 to 2017');
    expect(pastMapSummary(find('Easy Toxic Spill Map'))).toBe('until November 2021');
    expect(pastMapSummary(find('Elite Map (-09.2022)'))).toBe('');
    expect(pastMapSummary(find('Naughty 2021 List'))).toBe('Great Winter Hunt 2021');
  });
});

describe('Markdown sections', () => {
  test('match the page sections', async () => {
    const md = await import('@/lib/upstream-markdown');
    const glazy = mice.find((mouse) => mouse.type === 'glazed')!;
    const text = md.mouseUpstreamMarkdown(glazy, []);
    expect(text).toContain('## Map groups');
    expect(text).toContain('on the [Naughty List](/map-clues?id=');
    expect(md.mouseNoteMarkdown('leprechaun')).toContain('[MHWiki](https://mhwiki.hitgrab.com/');
    expect(md.mouseNoteMarkdown('glazed')).toBe('');
    expect(md.locationUpstreamMarkdown('crystal-library')).toContain('[Bookborn Mouse](/mice/bookborn)');
    expect(md.chestPastMapsMarkdown('naughty_2020_list_chest_convertible')).toContain('Great Winter Hunt 2020');
    expect(md.powerTypeMasteryMarkdown('hydro')).toContain('[Mermouse](/mice/mermaid)');
    expect(
      md.mouseUpstreamMarkdown(
        mice.find((mouse) => mouse.type === 'm400')!,
        [],
      ),
    ).toContain('## Where an M400 assignment can send you');
  });
});
