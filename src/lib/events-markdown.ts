import { wikiUrl } from '@/components/external-refs';
import { formatCount, formatNumber } from '@/utils';
import type { Page } from './agents/documents';
import { guideMentionsSection, itemLink, join, link, list, mouseLink, section, table } from './agents/markdown';
import { attractionEvidence, formatAttractionRate } from './attraction';
import { powerTypeSetLabel } from './power-types';
import {
  EVENTS,
  articleFor,
  eventPath,
  eventStatus,
  getEvent,
  isEventRunning,
  sortEvents,
  yearDates,
  type GameEvent,
} from './event-records';
import {
  eventAdventures,
  eventAreas,
  eventGuides,
  eventItems,
  eventLocations,
  eventMaps,
  eventMice,
  eventMiceByPlace,
  eventPastItems,
  eventShops,
} from './events';
import { pastSourceLabel } from './past-sources';

function summary(event: GameEvent): string {
  const mice = eventMice(event).length;
  const items = eventItems(event).reduce((sum, group) => sum + group.items.length, 0);
  const counts = [mice > 0 && formatCount(mice, 'mouse', 'mice'), items > 0 && formatCount(items, 'item')].filter(
    Boolean,
  );
  return (
    link(event.name, eventPath(event)) + ': ' + eventStatus(event) + (counts.length ? '. ' + counts.join(' and ') : '')
  );
}

/** The /events page's Markdown body: running events, then the rest by month, then retired ones. */
export function eventsIndexMarkdown(): string {
  const sorted = sortEvents(EVENTS);
  const running = sorted.filter((event) => isEventRunning(event));
  return join(
    section('Running now', running.map(summary)),
    section('Seasonal events', sorted.filter((event) => !running.includes(event) && !event.retired).map(summary)),
    section('Retired', sorted.filter((event) => event.retired).map(summary)),
    'Dates are from the [MHWiki Events list](' +
      wikiUrl('Events') +
      '). Whether an event area is open comes from the game data, which updates weekly.',
  );
}

/** An event page's Markdown body, with the same sections as the HTML page. */
export function eventMarkdown(event: GameEvent): string {
  const { places, unlisted } = eventMiceByPlace(event);
  const parents = (event.partOf ?? []).flatMap((other) => getEvent(other) ?? []);
  const maps = eventMaps(event);
  const pastItems = eventPastItems(event);
  return join(
    event.description,
    eventStatus(event) +
      '.' +
      (parents.length
        ? ' Runs during ' +
          parents.map((parent) => articleFor(parent) + link(parent.name, eventPath(parent))).join(' and ') +
          '.'
        : ''),
    section(
      'Related pages',
      (event.links ?? []).map((entry) => link(entry.name, entry.href)),
    ),
    section(
      'Areas',
      eventAreas(event).map(
        (area) =>
          link(area.name, '/locations/' + area.id) +
          ': ' +
          area.titleName +
          ' rank, ' +
          (area.open ? 'open now' : 'closed at the last update'),
      ),
    ),
    section(
      'Where it runs',
      eventLocations(event).map((location) => link(location.name, '/locations/' + location.id)),
    ),
    places.length > 0 &&
      join(
        '## Mice',
        ...places.map((place) =>
          join(
            '### ' + link(place.name, place.href),
            ...place.groups.map(
              (group) =>
                '#### ' +
                (group.cheese ?? 'No attraction data') +
                '\n\n' +
                list(
                  group.mice.map(({ mouse, best, minluck }) =>
                    [
                      mouseLink(mouse),
                      best && formatAttractionRate(best.rate) + ' of attractions',
                      best?.charm,
                      best && attractionEvidence(best),
                      best?.stage,
                      minluck
                        ? 'minluck ' + formatNumber(minluck.value) + ' (' + powerTypeSetLabel(minluck.types) + ')'
                        : 'minluck unknown',
                    ]
                      .filter(Boolean)
                      .join(', '),
                  ),
                ),
            ),
          ),
        ),
      ),
    unlisted.length > 0 &&
      (places.length ? '### Not listed at any location' : '## Mice') + '\n\n' + list(unlisted.map(mouseLink)),
    eventItems(event).length > 0 &&
      join(
        '## Items',
        ...eventItems(event).map((group) => '### ' + group.label + '\n\n' + list(group.items.map(itemLink))),
      ),
    pastItems.length > 0 &&
      join(
        '## Limited edition items by year',
        ...pastItems.map(
          (entry) =>
            '### ' +
            (entry.year ?? 'Year not recorded') +
            '\n\n' +
            list(
              entry.sources.map(
                (record) =>
                  record.items.map(itemLink).join(', ') +
                  ': ' +
                  record.hint +
                  (record.source ? ' ' + link(pastSourceLabel(record.source), record.source) : ''),
              ),
            ),
        ),
      ),
    section(
      'Shops',
      eventShops(event).map(
        (shop) => link(shop.name, shop.href) + ': ' + formatCount(shop.items, 'item') + ' for sale',
      ),
    ),
    section(
      'Adventures',
      eventAdventures(event).map((entry) => itemLink(entry.item) + ' (' + entry.rank.name + ')'),
    ),
    maps.length > 0 &&
      section(
        'Treasure maps',
        maps.map(
          (map) =>
            map.name + ': ' + formatCount(map.mice, 'event mouse', 'event mice') + (map.retired ? ', retired' : ''),
        ),
      ) + '\n\nFrom MHCT’s map records. A mouse counts when MHCT has seen it on the map.',
    event.years.length > 0 &&
      '## Past years\n\n' +
        table(
          ['Year', 'Name', 'Dates'],
          event.years.map((year) => [
            year.year,
            year.wiki ? link(year.name, wikiUrl(year.wiki)) : year.name,
            yearDates(year) ?? 'Unknown',
          ]),
        ) +
        '\n\nFrom the [MHWiki Events list](' +
        wikiUrl('Events') +
        ').',
    guideMentionsSection(eventGuides(event)),
    '## More references\n\n' + list([link('MHWiki', wikiUrl(event.wiki))]),
  );
}

/** The Markdown versions of /events and each /events/[id] page, for the agent documents. */
export function eventPages(): Page[] {
  return [
    { path: '/events', title: 'MouseHunt events', body: eventsIndexMarkdown() },
    ...EVENTS.map((event) => ({ path: eventPath(event), title: event.name, body: eventMarkdown(event) })),
  ];
}
