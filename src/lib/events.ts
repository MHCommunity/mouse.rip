import 'server-only';

import miceRegions from '@/data/generated/mice-regions.json';
import shops from '@/data/generated/shops.json';
import { adventures, type Adventure } from './adventures';
import { bestAttractionRow } from './attraction';
import { compareCheeseOrder } from './cheese-order';
import { EVENT_AREAS, eventAreaPath, type EventArea } from './event-locations';
import { type GameEvent, eventsForItem, eventsForMouse } from './event-records';
import {
  getAllGameItems,
  getAllMice,
  getGameItemBySlug,
  getMouseAttraction,
  getMouseMaps,
  itemSlug,
  mouseSlug,
} from './game-data';
import { GUIDE_BODIES, type GuideMention } from './guide-mentions';
import { headingSlug } from './heading-id';
import { CLASSIFICATION_ORDER, classificationLabel } from './item-classifications';
import { isRetiredMap } from './mouse-maps';
import { PAST_SOURCE_EVENTS, pastSourcesForEvent, type PastSourceEvent } from './past-sources';
import { minlucksByValue } from './power-types';
import { getLocations, getOnSiteGuides } from './site-data';
import type { CheeseGroup, LocationMouse } from './location-details';
import type { GameItem, MiceRegion, Mouse } from '@/types';

/** The mice in an event's mouse subgroup, in the game's order. */
export function eventMice(event: GameEvent): Mouse[] {
  if (!event.mouseSubgroup) return [];
  return getAllMice().filter((mouse) => eventsForMouse(mouse).includes(event));
}

/** An event's own areas, in the event's order. */
export function eventAreas(event: GameEvent): EventArea[] {
  return event.areas.flatMap((id) => EVENT_AREAS.find((area) => area.environmentId === id) ?? []);
}

/** The year-round locations an event runs in. */
export function eventLocations(event: GameEvent): { id: string; name: string }[] {
  const pages = getLocations().flatMap((region) => region.locations);
  return (event.locations ?? []).flatMap((id) => pages.find((page) => page.id === id) ?? []);
}

/**
 * Mice grouped by the cheese that attracts each best at a location, as location pages show them: common cheeses
 * first, then bigger groups, then mice with no attraction data there.
 */
export function miceByCheese(mice: Mouse[], attractionName: string): CheeseGroup[] {
  const rows = mice.map<LocationMouse>((mouse) => ({
    mouse,
    slug: mouseSlug(mouse.type),
    best: bestAttractionRow(
      getMouseAttraction(mouse.id).filter((row) => row.location === attractionName && row.charm === null),
    ),
    minluck: minlucksByValue(mouse.minlucks)[0],
  }));
  const byCheese = new Map<string | null, LocationMouse[]>();
  for (const row of rows) {
    const key = row.best?.cheese ?? null;
    byCheese.set(key, [...(byCheese.get(key) ?? []), row]);
  }
  return [...byCheese.entries()]
    .map(([cheese, entries]) => ({
      cheese,
      mice: entries.sort(
        (a, b) => (b.best?.rate ?? 0) - (a.best?.rate ?? 0) || a.mouse.name.localeCompare(b.mouse.name),
      ),
    }))
    .sort((a, b) => {
      if (a.cheese === null) return 1;
      if (b.cheese === null) return -1;
      return (
        compareCheeseOrder(a.cheese, b.cheese) ||
        b.mice.length - a.mice.length ||
        (b.mice[0].best?.rate ?? 0) - (a.mice[0].best?.rate ?? 0)
      );
    });
}

const regions = miceRegions as MiceRegion[];
const miceIn = (regionName: string) => new Set(regions.find((region) => region.name === regionName)?.mouse_ids);

/** An event area's mice by cheese, for its location page. The game lists Ronza's mice under a shorter name. */
export function eventAreaMice(area: EventArea): { groups: CheeseGroup[]; total: number } {
  const ids = miceIn(area.miceRegion);
  const mice = getAllMice().filter((mouse) => ids.has(mouse.id));
  return { groups: miceByCheese(mice, area.name), total: mice.length };
}

export interface EventPlace {
  name: string;
  href?: string;
  /** One of the event's own areas, as opposed to somewhere else its mice turn up. */
  own: boolean;
  groups: CheeseGroup[];
  total: number;
}

/**
 * Where an event's mice live, by the game's list for each location: the event's own areas in its order, then other
 * places by how many of its mice are there. `unlisted` are mice the game lists nowhere, like most Spring Egg Hunt mice.
 */
export function eventMiceByPlace(event: GameEvent): { places: EventPlace[]; unlisted: Mouse[] } {
  const mice = eventMice(event);
  const own = eventAreas(event);
  const pages = new Map(getLocations().flatMap((region) => region.locations.map((page) => [page.name, page.id])));
  const listed = new Set<number>();
  const places: EventPlace[] = [];
  for (const region of regions) {
    const ids = new Set(region.mouse_ids);
    const here = mice.filter((mouse) => ids.has(mouse.id));
    if (!here.length) continue;
    for (const mouse of here) listed.add(mouse.id);
    const area = EVENT_AREAS.find((entry) => entry.miceRegion === region.name);
    const page = pages.get(region.name);
    places.push({
      name: area?.name ?? region.name,
      href: area ? eventAreaPath(area.name) : page && '/locations/' + page,
      own: Boolean(area && own.includes(area)),
      groups: miceByCheese(here, area?.name ?? region.name),
      total: here.length,
    });
  }
  const order = (place: EventPlace) => own.findIndex((area) => area.name === place.name);
  places.sort((a, b) => Number(b.own) - Number(a.own) || order(a) - order(b) || b.total - a.total);
  return { places, unlisted: mice.filter((mouse) => !listed.has(mouse.id)) };
}

/** An event's items, by type in the site's usual order, each type sorted by name. */
export function eventItems(event: GameEvent): { classification: string; label: string; items: GameItem[] }[] {
  const items = getAllGameItems().filter((item) => eventsForItem(item).includes(event));
  const types = [...new Set(items.map((item) => item.classification))].sort((a, b) => {
    const rank = (type: string) => (CLASSIFICATION_ORDER.includes(type) ? CLASSIFICATION_ORDER.indexOf(type) : 99);
    return rank(a) - rank(b) || a.localeCompare(b);
  });
  return types.map((classification) => ({
    classification,
    label: classificationLabel(classification),
    items: items.filter((item) => item.classification === classification).sort((a, b) => a.name.localeCompare(b.name)),
  }));
}

/** One year of an event's limited edition items from the past sources, with how hunters got them. */
export interface EventPastYear {
  /** Missing when the record doesn't say which year. */
  year?: number;
  sources: { items: GameItem[]; hint: string; source?: string }[];
}

/** The items past sources tie to an event, by year, newest first. Records with no year come last. */
export function eventPastItems(event: GameEvent): EventPastYear[] {
  if (!(PAST_SOURCE_EVENTS as readonly string[]).includes(event.id)) return [];
  const years: EventPastYear[] = [];
  for (const record of pastSourcesForEvent(event.id as PastSourceEvent)) {
    const items = record.items.flatMap((type) => getGameItemBySlug(itemSlug(type)) ?? []);
    if (!items.length) continue;
    let entry = years.at(-1);
    if (!entry || entry.year !== record.year) years.push((entry = { year: record.year, sources: [] }));
    entry.sources.push({ items, hint: record.hint, source: 'source' in record ? record.source : undefined });
  }
  return years.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
}

/** The shops that open with an event, with how much each sells, linked to the shop on its area's page. */
export function eventShops(event: GameEvent): { id: string; name: string; href?: string; items: number }[] {
  return event.shops.flatMap((id) => {
    const shop = shops.find((entry) => entry.id === id);
    if (!shop) return [];
    const page = eventAreaPath(shop.name);
    return [{ id, name: shop.name, href: page && page + '#shop', items: shop.items.length }];
  });
}

/**
 * The treasure maps an event's mice are on, by MHCT's records: each map named for the event, with how many of the
 * event's mice it can list. Current maps first.
 */
export function eventMaps(event: GameEvent): { name: string; mice: number; retired: boolean }[] {
  const patterns = event.maps ?? [];
  if (!patterns.length) return [];
  const counts = new Map<string, number>();
  for (const mouse of eventMice(event)) {
    for (const row of getMouseMaps(mouse.id)) {
      if (patterns.some((pattern) => row.map.includes(pattern))) counts.set(row.map, (counts.get(row.map) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([name, mice]) => ({ name, mice, retired: isRetiredMap(name) }))
    .sort((a, b) => Number(a.retired) - Number(b.retired) || b.mice - a.mice || a.name.localeCompare(b.name));
}

/** The adventures set in an event's areas. */
export function eventAdventures(event: GameEvent): Adventure[] {
  return adventures(getAllGameItems()).filter((entry) => entry.places.some((place) => event.areas.includes(place.id)));
}

const headingText = (line: string) =>
  line
    .replace(/^#+\s+/, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .trim();

/** The sections of a guide's Markdown that name any of the terms, by their heading ids. Text above the first heading counts as no section. */
export function sectionsMentioning(
  body: string,
  terms: string[],
): { found: boolean; sections: { id: string; title: string }[] } {
  const sections: { id: string; title: string }[] = [];
  let section: { id: string; title: string } | undefined;
  let fenced = false;
  let found = false;
  for (const line of body.split('\n')) {
    if (line.startsWith('```')) fenced = !fenced;
    if (fenced) continue;
    if (/^#{2,3}\s/.test(line)) {
      const title = headingText(line);
      const id = headingSlug(title);
      section = id ? { id, title } : undefined;
    }
    if (!terms.some((term) => line.includes(term))) continue;
    found = true;
    if (section && !sections.some((entry) => entry.id === section!.id)) sections.push(section);
  }
  return { found, sections };
}

/** The on-site guides that mention an event by name, with the sections that do, in the order /guides lists them. */
export function eventGuides(event: GameEvent): GuideMention[] {
  return getOnSiteGuides().flatMap(({ name, url }) => {
    const slug = url.slice('/guides/'.length);
    const body = GUIDE_BODIES[slug];
    if (body === undefined) return [];
    const { found, sections } = sectionsMentioning(body, event.guideTerms);
    return found ? [{ guide: { slug, name, href: url }, sections }] : [];
  });
}
