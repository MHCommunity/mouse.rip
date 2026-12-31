import { wikiUrl } from '@/components/external-refs';
import { cleanDescription, formatCount, formatNumber } from '@/utils';
import { adventures } from '../adventures';
import { formatAttractionRate } from '../attraction';
import { compareCheeseOrder } from '../cheese-order';
import {
  getAllGameItems,
  getCatchRateData,
  getItemsForEnvironment,
  getLocationLoot,
  getMiceForRegionName,
} from '../game-data';
import { listings } from '../item-sources';
import { essentialsGuideResource, locationRank, rankHref, travelItems } from '../location-access';
import { cheeseSlug, firstSentence, getLocationMiceByCheese, localResourcesFor } from '../location-details';
import { POWER_TYPES, isWeakTo, powerTypeLabel, powerTypeSetLabel } from '../power-types';
import { libraryResearch } from '../research-assignments';
import { guideMentions } from '../guide-mentions';
import { getLocation, getLocations, getTrapEffects } from '../site-data';
import { EVENT_AREAS, type EventArea } from '../event-locations';
import { articleFor, eventForArea, eventPath } from '../event-records';
import { eventAreaMice } from '../events';
import { cheeseSourcesMarkdown } from '../hunt-helpers-markdown';
import { locationStageMiceMarkdown } from '../location-stages-markdown';
import { locationUpstreamMarkdown } from '../upstream-markdown';
import type { Page } from './documents';
import { origin } from './http';
import {
  guideMentionsSection,
  itemLink,
  join,
  link,
  list,
  mouseLink,
  references,
  sample,
  section,
  table,
} from './markdown';

type Region = ReturnType<typeof getLocations>[number];

/** "×3" or "×1–5", as the loot table on a location page shows a quantity. */
function quantity(min: number, max: number) {
  if (!min && !max) return '';
  return min === max ? ' ×' + formatNumber(min) : ' ×' + formatNumber(min) + '–' + formatNumber(max);
}

function cheeseLink(cheese: string) {
  const slug = cheeseSlug(cheese);
  return link(cheese, slug && '/items/' + slug);
}

function shop(environment: string) {
  const stock = listings.filter((item) => item.location === environment);
  if (!stock.length) return '';
  const row = (item: (typeof stock)[number]) => itemLink(item) + ': ' + item.price + item.requirement;
  const groups: [string, typeof stock][] = [
    ['Weapons and bases', stock.filter((item) => ['weapon', 'base'].includes(item.category))],
    [
      'Bait and charms',
      stock
        .filter((item) => ['bait', 'trinket'].includes(item.category))
        .sort((a, b) => compareCheeseOrder(a.name, b.name)),
    ],
    ['Other items', stock.filter((item) => !['weapon', 'base', 'bait', 'trinket'].includes(item.category))],
  ];
  return join(
    '## Shop',
    'Stock and prices can change during events.',
    ...groups.filter(([, items]) => items.length).map(([name, items]) => '### ' + name + '\n\n' + list(items.map(row))),
  );
}

/** The mice found at a location, by stage where the HTML page groups them so and by cheese elsewhere. */
function foundHere(name: string, groups: ReturnType<typeof getLocationMiceByCheese>['groups'], total: number) {
  if (total === 0) return '';
  return (
    locationStageMiceMarkdown(name, total) ??
    join(
      '## ' + formatCount(total, 'mouse', 'mice') + ' found here',
      'Grouped by the cheese that attracts each mouse best here without a charm. [Full minluck table](/minlucks)',
      ...groups.map(
        (group) =>
          '### ' +
          (group.cheese === null ? 'No attraction data' : cheeseLink(group.cheese)) +
          ' (' +
          formatCount(group.mice.length, 'mouse', 'mice') +
          ')\n\n' +
          list(
            group.mice.map(({ mouse, best, minluck }) =>
              [
                mouseLink(mouse),
                best && formatAttractionRate(best.rate) + ' attraction',
                best?.stage,
                best?.total_hunts && formatCount(best.total_hunts, 'hunt'),
                minluck
                  ? 'minluck ' + formatNumber(minluck.value) + ' (' + powerTypeSetLabel(minluck.types) + ')'
                  : 'minluck unknown',
              ]
                .filter(Boolean)
                .join(', '),
            ),
          ),
      ),
    )
  );
}

/** Which event an event area opens for, whether it's open, and the event's other areas, as its HTML page says. */
function eventAreaNote(area: EventArea) {
  const event = eventForArea(area.environmentId);
  const others = EVENT_AREAS.filter((other) => other.id !== area.id && event?.areas.includes(other.environmentId));
  return join(
    (event ? 'Event area, part of ' + articleFor(event) + link(event.name, eventPath(event)) : 'Event area') +
      '. ' +
      (area.open ? 'Open now.' : 'Closed at the last game data update.'),
    others.length > 0 &&
      'Other areas: ' + others.map((other) => link(other.name, '/locations/' + other.id)).join(', ') + '.',
  );
}

function locationPage(region: Region | undefined, id: string, name: string, area?: EventArea): Page {
  const location = area ? { environmentId: area.environmentId, description: area.description } : getLocation(id);
  const environment = location?.environmentId ?? id;
  const { groups, total } = area ? eventAreaMice(area) : getLocationMiceByCheese(name);
  const mice = groups.flatMap((group) => group.mice.map((row) => row.mouse));
  const catchRateLocation = getCatchRateData().locations.find((entry) => entry.name === name)?.id;
  const { localTool, localResources: writtenHere } = localResourcesFor(id, Boolean(catchRateLocation));
  const guideSection = essentialsGuideResource(id);
  const localResources = guideSection ? [guideSection, ...writtenHere] : writtenHere;
  const rank = area ? { id: area.title, name: area.titleName } : locationRank(id);
  const travel = travelItems(environment, getAllGameItems());
  const localAdventures = adventures(getAllGameItems()).filter(
    (entry) => !entry.archived && entry.places.some((area) => area.slug === id),
  );
  const items = getItemsForEnvironment(environment).filter(
    (item) => !localAdventures.some((entry) => entry.item.type === item.type),
  );
  const loot = getLocationLoot(name);
  const effects = getTrapEffects().find((entry) => entry.location === name)?.effects ?? [];
  const powerTypes = POWER_TYPES.map((type) => ({
    type,
    count: mice.filter((mouse) => isWeakTo(mouse.effectivenesses, type)).length,
  }))
    .filter((row) => row.count)
    .sort((a, b) => b.count - a.count);
  const others = region?.locations.filter((other) => other.id !== id) ?? [];
  // A guide already under "Local guides and tools" isn't listed again, as on the HTML page.
  const mentions = guideMentions('locations', id).filter(
    ({ guide }) => !localResources.some((resource) => resource.url === guide.href),
  );
  return {
    path: '/locations/' + id,
    title: name,
    body: join(
      region && region.name !== name && link(region.name, '/regions/' + region.id),
      cleanDescription(location?.description ?? ''),
      area && eventAreaNote(area),
      region &&
        others.length &&
        'Also in ' +
          link(region.name, '/regions/' + region.id) +
          ': ' +
          others.map((other) => link(other.name, '/locations/' + other.id)).join(', ') +
          '.',
      (rank || travel.length > 0) &&
        section('Getting here', [
          ...(rank ? ['Rank: ' + link(rank.name + ' or higher', origin + rankHref(rank.id))] : []),
          ...(travel.length
            ? [(travel.length === 1 ? 'Travel item: ' : 'Travel items: ') + travel.map(itemLink).join(', ')]
            : []),
        ]),
      powerTypes.length &&
        '## Most effective power types\n\n' +
          list(
            powerTypes.map(
              ({ type, count }) =>
                link(powerTypeLabel(type), '/reference/power-types/' + type) +
                ': ' +
                formatCount(count, 'mouse', 'mice'),
            ),
          ) +
          '\n\nEach mouse counts toward all its best power types unless every type is equally effective. Bait and stage affect which mice you attract.',
      catchRateLocation &&
        section('Plan your hunt', [
          link('Catch rates here', origin + '/catch-rate-estimator?location=' + catchRateLocation) +
            ': check your trap’s catch rate for each mouse in ' +
            name +
            '.',
          link('Best setup here', origin + '/best-setup?location=' + catchRateLocation) +
            ': compare weapons and bases by expected catches in ' +
            name +
            '.',
          ...(localTool ? [link(localTool.name, localTool.url) + ': ' + localTool.description] : []),
        ]),
      foundHere(name, groups, total),
      cheeseSourcesMarkdown(
        groups.map((group) => group.cheese),
        environment,
      ),
      locationUpstreamMarkdown(id),
      loot.length > 0 &&
        join(
          '## Loot found here',
          'Excludes event and site-wide drops. Each item shows the mouse here most likely to drop it.',
          table(
            ['Item', 'Best mouse', 'Drop rate', 'Sample'],
            loot.map((r) => [
              link(r.name, '/items/' + r.slug),
              link(r.mouse_name, '/mice/' + r.mouse_slug),
              r.rate + '%' + quantity(r.min, r.max),
              formatCount(r.catches, 'catch', 'catches'),
            ]),
          ),
        ),
      id === 'crystal-library' &&
        join(
          '## Research assignments',
          'Start with Catalog Library Mice. Complete assignments to earn [Library Points](/items/library-point-collectible) and unlock more envelopes.',
          list(
            libraryResearch.map(
              (entry) =>
                itemLink(entry) +
                ': ' +
                (entry.points ? 'unlocks at ' + formatNumber(entry.points) + ' points' : 'available from the start') +
                (entry.type.startsWith('library_m400_') ? ' for Counts and Countesses or higher' : '') +
                '. Earn ' +
                formatNumber(entry.reward!) +
                ' points.',
            ),
          ),
        ),
      section(
        'Adventures',
        localAdventures.map((entry) => itemLink(entry.item) + ' (' + entry.rank.name + ' rank)'),
      ),
      section(
        'Local guides and tools',
        localResources.map(
          (r) =>
            link(r.name, r.url) +
            (r.source && !r.url.startsWith('/') ? ' (' + r.source + ')' : '') +
            (r.description ? ': ' + r.description : ''),
        ),
      ),
      shop(environment),
      section('Items for this location', items.map(itemLink)),
      effects.length > 0 &&
        join(
          '## Trap effects',
          '[Compare effects across locations](/trap-special-effects)',
          table(
            ['Trap', 'Effect'],
            effects.map((effect) => [
              effect.name + (effect.items.length ? ' (' + effect.items.map(itemLink).join(', ') + ')' : ''),
              cleanDescription(effect.effect),
            ]),
          ),
        ),
      guideMentionsSection(mentions),
      references([['MHWiki', wikiUrl(name)]]),
      sample,
    ),
  };
}

export function locationPages(): Page[] {
  const regions = getLocations();
  const pages: Page[] = [
    {
      path: '/locations',
      title: 'Hunting locations',
      body: regions
        .map(
          (region) =>
            '## ' +
            link(region.name, '/regions/' + region.id) +
            '\n\n' +
            list(
              region.locations.map((l) => {
                const mice = getMiceForRegionName(l.name).length;
                return link(l.name, '/locations/' + l.id) + (mice ? ': ' + formatCount(mice, 'mouse', 'mice') : '');
              }),
            ),
        )
        .join('\n\n'),
    },
  ];
  for (const region of regions) {
    // A mouse found in more than one of the region's locations counts once in the total.
    const regionMice = new Set<number>();
    const rows = region.locations.map((entry) => {
      const location = getLocation(entry.id);
      const mice = getMiceForRegionName(entry.name);
      for (const mouse of mice) regionMice.add(mouse.id);
      const description = location?.description ? firstSentence(cleanDescription(location.description)) : '';
      const rank = locationRank(entry.id)?.name;
      const details = [
        rank && rank + ' rank',
        mice.length > 0 && formatCount(mice.length, 'mouse', 'mice'),
        description,
      ]
        .filter(Boolean)
        .join('. ');
      return link(entry.name, '/locations/' + entry.id) + (details ? ': ' + details : '');
    });
    pages.push({
      path: '/regions/' + region.id,
      title: region.name,
      body: join(
        regionMice.size > 0 &&
          formatCount(regionMice.size, 'mouse', 'mice') +
            ' in ' +
            formatCount(region.locations.length, 'location') +
            '.',
        list(rows),
      ),
    });
    for (const { id, name } of region.locations) pages.push(locationPage(region, id, name));
  }
  for (const area of EVENT_AREAS) pages.push(locationPage(undefined, area.id, area.name, area));
  return pages;
}
