import snapshot from '@/data/generated/snapshot.json';
import records from '@/data/events.json';
import environmentEvents from '@/data/generated/environments-events.json';

/** One year of an event, from MHWiki's Events list. Dates are the game's, as ISO days. */
export interface EventYear {
  year: number;
  name: string;
  /** The MHWiki page for that year, when the list links one. */
  wiki?: string;
  start?: string;
  /** When the event ends. Some years then keep their areas and shops open for a week, until `closes`. */
  end?: string;
  closes?: string;
}

export interface GameEvent {
  /** The game's style of key; the page is at `/events/` + `eventSlug(id)`. */
  id: string;
  name: string;
  /** "the", for a name that takes one in a sentence ("part of the Great Winter Hunt"). */
  article?: string;
  /** The months it usually runs, 1 to 12, in order. Empty when it has run in different months each year. */
  months: number[];
  /** The `subgroup_id` its mice have in the game's mouse groups. */
  mouseSubgroup: string | null;
  /** The tag the game gives its items. */
  itemTag: string | null;
  /** Its key in `environments-events.json`, when it has event areas. */
  environmentEvent: string | null;
  /** Its event areas, by environment id. */
  areas: string[];
  /** Shops in `shops.json` that open with it, by id (an event area's shop shares its id). */
  shops: string[];
  /** Year-round locations it runs in, by site route id. */
  locations?: string[];
  /** Treasure map names in MHCT's records that belong to it, matched as part of the name. */
  maps?: string[];
  /** Words that mark a passage of an on-site guide as about this event. */
  guideTerms: string[];
  /** For New Year's: the events it runs inside. */
  partOf?: string[];
  retired?: boolean;
  dataFile?: string;
  /** Other pages on this site about it. */
  links?: { name: string; href: string }[];
  description: string;
  /** Its MHWiki page title. */
  wiki: string;
  /** Newest first. */
  years: EventYear[];
}

export const EVENTS: GameEvent[] = records;

/** The words before an event's name in a sentence: "the " for the Great Winter Hunt, nothing for Halloween. */
export function articleFor(event: Pick<GameEvent, 'article'>): string {
  return event.article ? event.article + ' ' : '';
}

export function eventSlug(id: string): string {
  return id.replaceAll('_', '-');
}

export function eventPath(event: Pick<GameEvent, 'id'>): string {
  return '/events/' + eventSlug(event.id);
}

export function getEventBySlug(slug: string): GameEvent | undefined {
  return EVENTS.find((event) => eventSlug(event.id) === slug);
}

export function getEvent(id: string): GameEvent | undefined {
  return EVENTS.find((event) => event.id === id);
}

/** Event areas open at the last data update, which comes from the game weekly. */
const OPEN_AREAS: ReadonlySet<string> = new Set(
  environmentEvents.filter((area) => area.status === 'active').map((area) => area.id),
);

/** The game's day for a moment, as an ISO date. MHWiki dates are UTC days. */
const isoDay = (now: Date) => now.toISOString().slice(0, 10);

/** The listed year whose dates include today, if any. */
export function currentYear(event: GameEvent, now = new Date()): EventYear | undefined {
  const today = isoDay(now);
  return event.years.find((year) => {
    const last = year.closes ?? year.end;
    return year.start !== undefined && last !== undefined && year.start <= today && today <= last;
  });
}

/**
 * Whether an event is on: one of its areas was open at the last data update, or today falls inside a year MHWiki
 * dates. Pages are built ahead of time, so this is as of the build.
 */
export function isEventRunning(event: GameEvent, now = new Date(), openAreas = OPEN_AREAS): boolean {
  const year = currentYear(event, now);
  if (year) return !year.end || isoDay(now) <= year.end;
  // An area marked active during the last edition can remain in the weekly snapshot after the deadline.
  const expired = event.years.some(
    (row) =>
      row.start &&
      row.end &&
      row.start <= snapshot.date &&
      snapshot.date <= (row.closes ?? row.end) &&
      row.end < isoDay(now),
  );
  return !expired && event.areas.some((area) => openAreas.has(area));
}

/** The events on now, in list order. */
export function runningEvents(now = new Date(), openAreas = OPEN_AREAS): GameEvent[] {
  return EVENTS.filter((event) => isEventRunning(event, now, openAreas));
}

/**
 * Events for the index: those on now first, then by how soon their usual months come round, then ones with no usual
 * month, then retired ones.
 */
export function sortEvents(events: GameEvent[], now = new Date(), openAreas = OPEN_AREAS): GameEvent[] {
  const month = now.getUTCMonth() + 1;
  const wait = (event: GameEvent) => {
    if (event.retired) return 200;
    if (!event.months.length) return 100;
    return Math.min(...event.months.map((m) => (m - month + 12) % 12));
  };
  return [...events].sort(
    (a, b) =>
      Number(isEventRunning(b, now, openAreas)) - Number(isEventRunning(a, now, openAreas)) || wait(a) - wait(b),
  );
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });

/** "December and January", or undefined when it has no usual months. */
export function monthsLabel(months: number[]): string | undefined {
  return months.length ? listFormat.format(months.map((m) => MONTHS[m - 1])) : undefined;
}

/** "8 December 2026", from an ISO day. */
export function formatEventDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** The events a mouse belongs to, by its subgroup. */
export function eventsForMouse(mouse: { type: string; subgroup_id?: string }): GameEvent[] {
  return mouse.subgroup_id ? EVENTS.filter((event) => event.mouseSubgroup === mouse.subgroup_id) : [];
}

/** The events an item belongs to, by its tags, or by an event area it's for. */
export function eventsForItem(item: { tags?: string[]; environment?: string[]; classification?: string }): GameEvent[] {
  const tags = item.tags ?? [];
  // Map pieces name every area they open, event areas among them, and belong to none.
  const environments = item.classification === 'map_piece' ? [] : (item.environment ?? []);
  return EVENTS.filter(
    (event) =>
      (event.itemTag !== null && tags.includes(event.itemTag)) ||
      event.areas.some((area) => tags.includes(area) || environments.includes(area)),
  );
}

/** The event an area opens for, by environment id. */
export function eventForArea(environmentId: string): GameEvent | undefined {
  return EVENTS.find((event) => event.areas.includes(environmentId));
}

/**
 * "8 December 2026 to 5 January 2027 (areas open until 12 January 2027)". Undefined for an undated year. Some years
 * keep their areas and shops open for a week after the event ends.
 */
export function yearDates(year: EventYear): string | undefined {
  if (!year.start) return undefined;
  if (!year.end) return `From ${formatEventDate(year.start)}`;
  const range = `${formatEventDate(year.start)} to ${formatEventDate(year.end)}`;
  return year.closes ? `${range} (areas open until ${formatEventDate(year.closes)})` : range;
}

export function eventStatus(event: GameEvent, now = new Date()): string {
  const year = currentYear(event, now);
  if (year?.end) {
    if (year.closes && isoDay(now) > year.end) return 'Event ended. Areas open until ' + formatEventDate(year.closes);
    return 'Ends ' + formatEventDate(year.end) + (year.closes ? '. Areas close ' + formatEventDate(year.closes) : '');
  }
  if (isEventRunning(event, now)) return 'Running now';
  const months = monthsLabel(event.months);
  const latest = event.years.find((year) => year.start && year.end);
  const last = latest?.start && latest.end && `${formatEventDate(latest.start)} to ${formatEventDate(latest.end)}`;
  return [
    event.retired ? 'Retired' : months ? `Usually in ${months}` : 'Runs in a different month each year',
    last && `last held ${last}`,
  ]
    .filter(Boolean)
    .join(', ');
}
