import { describe, expect, test } from 'bun:test';
import environmentEvents from '@/data/generated/environments-events.json';
import shops from '@/data/generated/shops.json';
import { EVENT_AREAS, eventAreaPath, eventAreaSlug, getEventArea } from '@/lib/event-locations';
import {
  EVENTS,
  currentYear,
  eventStatus,
  eventForArea,
  eventPath,
  eventsForItem,
  eventsForMouse,
  getEvent,
  getEventBySlug,
  isEventRunning,
  monthsLabel,
  directoryEvents,
} from '@/lib/event-records';
import {
  eventAreaMice,
  eventAreas,
  eventGuides,
  eventItems,
  eventLocations,
  eventMaps,
  eventMice,
  eventMiceByPlace,
  eventShops,
  sectionsMentioning,
} from '@/lib/events';
import { eventPages } from '@/lib/events-markdown';
import { getAllGameItems, getAllMice } from '@/lib/game-data';

const event = (id: string) => getEvent(id)!;
const mouse = (type: string) => getAllMice().find((entry) => entry.type === type)!;
const item = (type: string) => getAllGameItems().find((entry) => entry.type === type)!;
const none = new Set<string>();

describe('events.json', () => {
  test('every mapping names something in the game data', () => {
    const subgroups = new Set(getAllMice().map((entry) => (entry as { subgroup_id?: string }).subgroup_id));
    const tags = new Set(getAllGameItems().flatMap((entry) => entry.tags ?? []));
    const areaEvents = new Set(environmentEvents.map((area) => area.event));
    const areas = new Set(environmentEvents.map((area) => area.id));
    const shopIds = new Set(shops.map((shop) => shop.id));
    for (const record of EVENTS) {
      if (record.mouseSubgroup) expect(subgroups).toContain(record.mouseSubgroup);
      if (record.itemTag) expect(tags).toContain(record.itemTag);
      if (record.environmentEvent) expect(areaEvents).toContain(record.environmentEvent);
      for (const area of record.areas) {
        expect(areas).toContain(area);
        expect(environmentEvents.find((entry) => entry.id === area)?.event).toBe(record.environmentEvent!);
      }
      for (const shop of record.shops) expect(shopIds).toContain(shop);
      expect(eventLocations(record)).toHaveLength(record.locations?.length ?? 0);
      for (const { href } of record.links ?? []) {
        if (href.startsWith('/events/')) expect(getEventBySlug(href.slice('/events/'.length))).toBeDefined();
      }
      for (const month of record.months) expect(month >= 1 && month <= 12).toBe(true);
    }
  });

  test('every event area belongs to exactly one event', () => {
    for (const area of environmentEvents)
      expect(EVENTS.filter((record) => record.areas.includes(area.id))).toHaveLength(1);
  });

  test('years are newest first, with dates in order', () => {
    for (const record of EVENTS) {
      expect(record.years.map((year) => year.year)).toEqual(
        record.years.map((year) => year.year).toSorted((a, b) => b - a),
      );
      for (const year of record.years) {
        if (year.start && year.end) expect(year.start <= year.end).toBe(true);
        if (year.end && year.closes) expect(year.end <= year.closes).toBe(true);
      }
    }
  });
});

describe('running now', () => {
  const gwh = event('great_winter_hunt');

  test('an event runs while one of its areas is open', () => {
    const past = new Date('2020-06-01T12:00:00Z');
    expect(isEventRunning(gwh, past, new Set(['winter_hunt_fortress']))).toBe(true);
    expect(isEventRunning(gwh, past, none)).toBe(false);
  });

  test('or while today falls inside a dated year, until the event ends, before the areas close', () => {
    expect(currentYear(gwh, new Date('2026-12-30T12:00:00Z'))?.year).toBe(2026);
    expect(eventStatus(gwh, new Date('2027-01-05T23:00:00Z'))).toBe('Ends 5 January 2027. Areas close 12 January 2027');
    expect(eventStatus(gwh, new Date('2027-01-06T00:00:00Z'))).toBe('Event ended. Areas open until 12 January 2027');
    expect(isEventRunning(gwh, new Date('2027-01-12T23:00:00Z'), new Set(['winter_hunt_fortress']))).toBe(false);
    expect(isEventRunning(gwh, new Date('2027-01-13T01:00:00Z'), none)).toBe(false);
    expect(isEventRunning(event('lunar_new_year'), new Date('2026-01-15T12:00:00Z'), none)).toBe(true);
  });

  test("New Year's starts late in the Great Winter Hunt", () => {
    const newYear = event('new_year');
    expect(isEventRunning(newYear, new Date('2026-12-20T12:00:00Z'), none)).toBe(false);
    const during = new Date('2026-12-30T12:00:00Z');
    expect(isEventRunning(newYear, during, none)).toBe(true);
    expect(eventStatus(newYear, during)).toBe('Ends 5 January 2027');
    expect(currentYear(newYear, new Date('2027-01-06T00:00:00Z'))).toBeUndefined();
  });

  test('the index puts running events first, then the soonest', () => {
    const now = new Date('2026-12-30T12:00:00Z');
    const sorted = directoryEvents(now, none);
    expect(sorted.slice(0, 2).map((entry) => entry.id)).toEqual(['great_winter_hunt', 'new_year']);
    expect(sorted[2].id).toBe('lunar_new_year');
    expect(sorted.some((entry) => entry.retired)).toBe(false);
    // Events with no usual month come after every dated one.
    const varies = sorted.findIndex((entry) => !entry.months.length);
    expect(sorted.slice(varies).every((entry) => !entry.months.length)).toBe(true);
  });

  test('months read as a list', () => {
    expect(monthsLabel([12, 1])).toBe('December and January');
    expect(monthsLabel([3])).toBe('March');
    expect(monthsLabel([])).toBeUndefined();
  });
});

describe('membership', () => {
  test('mice belong by subgroup', () => {
    expect(eventsForMouse(mouse('glazed')).map((entry) => entry.id)).toEqual(['great_winter_hunt']);
    expect(eventsForMouse(mouse('new_years')).map((entry) => entry.id)).toEqual(['new_year']);
    expect(eventsForMouse(mouse('leprechaun')).map((entry) => entry.id)).toEqual(['kings_giveaway']);
    expect(eventsForMouse(mouse('abominable_snow'))).toEqual([]);
  });

  test('items belong by tag or by an event area', () => {
    expect(eventsForItem(item('confetti_collectible')).map((entry) => entry.id)).toEqual(['new_year', 'birthday']);
    // Gloomy Greenwood potions carry the area's tag, not the event's.
    const potion = getAllGameItems().find((entry) => entry.tags?.includes('halloween_event_location'))!;
    expect(eventsForItem(potion).map((entry) => entry.id)).toEqual(['halloween']);
    // A map piece lists event areas among many and isn't an event item.
    expect(eventsForItem(item('gnawnia_map_piece'))).toEqual([]);
    expect(eventsForItem(item('brie_cheese'))).toEqual([]);
  });

  test('paths', () => {
    expect(eventPath(event('great_winter_hunt'))).toBe('/events/great-winter-hunt');
    expect(getEventBySlug('kings-giveaway')?.name).toBe("King's Giveaway");
    expect(getEventBySlug('kings_giveaway')).toBeUndefined();
  });
});

describe('event areas', () => {
  test('each has a page id made from its name', () => {
    expect(EVENT_AREAS.map((area) => area.id)).toEqual([
      'cinnamon-hill',
      'golem-workshop',
      'ice-fortress',
      'winter-sky-raid',
      'super-brie-factory',
      'gloomy-greenwood',
      'ronzas-traveling-shoppe',
    ]);
    expect(eventAreaSlug("King's Arms")).toBe('kings-arms');
    expect(getEventArea('ice-fortress')?.environmentId).toBe('winter_hunt_fortress');
    expect(eventAreaPath('Ice Fortress')).toBe('/locations/ice-fortress');
    // The game's mouse list calls it Ronza's Shoppe.
    expect(eventAreaPath("Ronza's Shoppe")).toBe('/locations/ronzas-traveling-shoppe');
    expect(eventAreaPath('Meadow')).toBeUndefined();
    expect(eventForArea('halloween_event_location')?.id).toBe('halloween');
  });

  test("an area's page lists the game's mice there", () => {
    const fortress = eventAreaMice(getEventArea('ice-fortress')!);
    expect(fortress.total).toBeGreaterThan(20);
    const rows = fortress.groups.flatMap((group) => group.mice);
    expect(rows.map((row) => row.mouse.type)).toContain('glazed');
    expect(rows.length).toBe(fortress.total);
    expect(eventAreaMice(getEventArea('ronzas-traveling-shoppe')!).total).toBeGreaterThan(0);
  });
});

describe('joins', () => {
  const gwh = event('great_winter_hunt');

  test('mice and areas', () => {
    expect(eventMice(gwh).length).toBe(62);
    expect(eventMice(gwh).map((entry) => entry.type)).toContain('glazed');
    expect(eventAreas(gwh).map((area) => area.name)).toEqual([
      'Cinnamon Hill',
      'Golem Workshop',
      'Ice Fortress',
      'Winter Sky Raid',
    ]);
    expect(eventMice(event('treasure_map_mega_party'))).toEqual([]);
  });

  test('mice by place: own areas first, each with only the event mice there', () => {
    const { places, unlisted } = eventMiceByPlace(gwh);
    expect(places.slice(0, 4).map((place) => [place.name, place.own, place.href])).toEqual([
      ['Cinnamon Hill', true, '/locations/cinnamon-hill'],
      ['Golem Workshop', true, '/locations/golem-workshop'],
      ['Ice Fortress', true, '/locations/ice-fortress'],
      ['Winter Sky Raid', true, '/locations/winter-sky-raid'],
    ]);
    const skyRaid = places[3].groups.flatMap((group) => group.mice.map((row) => row.mouse));
    expect(skyRaid.every((entry) => eventsForMouse(entry).includes(gwh))).toBe(true);
    const counted = new Set([
      ...places.flatMap((place) => place.groups.flatMap((g) => g.mice.map((r) => r.mouse.id))),
      ...unlisted.map((m) => m.id),
    ]);
    expect(counted.size).toBe(eventMice(gwh).length);
    // New Year's has no areas of its own; its mice show in the winter areas.
    const newYear = eventMiceByPlace(event('new_year')).places;
    expect(newYear.length).toBeGreaterThan(0);
    expect(newYear.every((place) => !place.own)).toBe(true);
  });

  test('items by type', () => {
    const groups = eventItems(gwh);
    expect(groups.reduce((sum, group) => sum + group.items.length, 0)).toBe(
      getAllGameItems().filter((entry) => entry.tags?.includes('great_winter_hunt')).length,
    );
    expect(groups[0].classification).toBe('weapon');
    const halloween = eventItems(event('halloween')).flatMap((group) => group.items);
    expect(halloween.some((entry) => entry.tags?.includes('halloween_event_location'))).toBe(true);
  });

  test('shops link to the shop on their area page', () => {
    expect(eventShops(gwh).map((shop) => shop.href)).toEqual([
      '/locations/cinnamon-hill#shop',
      '/locations/golem-workshop#shop',
      '/locations/ice-fortress#shop',
      '/locations/winter-sky-raid#shop',
    ]);
    expect(eventShops(event('ronza'))[0].items).toBeGreaterThan(0);
  });

  test('maps named for the event', () => {
    const maps = eventMaps(gwh);
    expect(maps.length).toBeGreaterThan(0);
    expect(maps.every((map) => /Naughty|Nice /.test(map.name))).toBe(true);
    expect(eventMaps(event('treasure_map_mega_party'))).toEqual([]);
  });

  test('guides that name the event, with their sections', () => {
    const body =
      '# Title\n\nRonza visits.\n\n## Traps\n\nBuy it from Ronza.\n\n### Bases\n\nNothing.\n\n## Later\n\nRonza again.';
    expect(sectionsMentioning(body, ['Ronza'])).toEqual({
      found: true,
      sections: [
        { id: 'traps', title: 'Traps' },
        { id: 'later', title: 'Later' },
      ],
    });
    expect(sectionsMentioning(body, ['Halloween'])).toEqual({ found: false, sections: [] });
    const ronza = eventGuides(event('ronza')).map((mention) => mention.guide.slug);
    expect(ronza).toContain('trap-progression');
  });
});

describe('Markdown versions', () => {
  test('the index and each event page', () => {
    const pages = eventPages();
    expect(pages.map((page) => page.path)).toEqual(['/events', ...EVENTS.map((record) => eventPath(record))]);
    for (const record of EVENTS.filter((entry) => entry.retired)) {
      expect(pages[0].body).not.toContain(eventPath(record));
    }
    const gwh = pages.find((page) => page.path === '/events/great-winter-hunt')!.body;
    expect(gwh).toContain('## Areas');
    expect(gwh).toContain('[Ice Fortress](/locations/ice-fortress)');
    expect(gwh).toContain('[Glazy Mouse](/mice/glazed)');
    expect(gwh).toContain('## Past years');
    expect(gwh).not.toContain('·');
    expect(pages[0].body).toContain('[Great Winter Hunt](/events/great-winter-hunt)');
  });
});
