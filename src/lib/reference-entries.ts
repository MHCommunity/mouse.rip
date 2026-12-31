import 'server-only';
import { historicalSources } from './item-records';
import { locations as locationPages } from './item-sources';
import { getAllGameItems, getAllMice, getCatchRateData, getMiceForRegionName, mouseSlug } from './game-data';
import { getTitles } from './site-data';
import { itemAliases } from './item-abbreviations';
import { itemPath } from './crafting';
import { itemImageUrl, mouseImageUrl } from './image-urls';
import { isWeakTo, type PowerType } from './power-types';
import { cleanDescription, formatNumber } from '@/utils';
import { recipeLinks, sellers, sources } from '@/app/reference/directory-data';
import type { Entry } from '@/app/reference/directory';

/** The weapons and bases on Trap progression, by rank, and a power type's traps on its page. */
export function trapEntries(power?: string): (Entry & { rank: number })[] {
  const byTitle = new Map(getTitles().map((title) => [title.id, title]));
  return getAllGameItems()
    .flatMap((item) => {
      const stats = item.has_stats;
      if (!stats || !['weapon', 'base'].includes(item.classification) || (power && stats.power_type !== power))
        return [];
      const title = byTitle.get(stats.min_title ?? '');
      const [first, ...others] = [...sellers(item.type), ...recipeLinks(item.type)];
      const powerBonus =
        stats.power_bonus && stats.power_bonus_formatted ? '+' + stats.power_bonus_formatted : undefined;
      const text = stats.min_points ? 'Requires ' + formatNumber(stats.min_points) + ' points' : undefined;
      const detail =
        first?.name ??
        (item.is_limited_edition
          ? 'Limited edition'
          : item.obtain_hint
            ? cleanDescription(item.obtain_hint)
            : historicalSources[item.type]);
      const links = [...others, ...sources(item.id)];
      return [
        {
          name: item.name,
          href: itemPath(item.type),
          image: itemImageUrl(item.type),
          type: stats.power_type || 'base',
          group: title?.name ?? 'Rank unlisted',
          limited: !!item.is_limited_edition,
          stats: { power: stats.power ?? 0, luck: stats.luck ?? 0, powerBonus },
          search: [stats.power_formatted, 'power', stats.luck ?? 0, 'luck', powerBonus].join(' '),
          text,
          detail,
          detailHref: first?.href,
          estimator: '/catch-rate-estimator?' + item.classification + '=' + item.type,
          aliases: itemAliases(item.type, item.name),
          more: links.length ? `${first ? 'Other sources' : 'Sources'} (${links.length})` : undefined,
          links: links.length ? links : undefined,
          rank: title?.order ?? 100,
        },
      ];
    })
    .sort((a, b) => a.rank - b.rank || a.stats.power - b.stats.power);
}

/** Mice whose best power type is this one, most effective first. */
export function powerTypeMice(type: PowerType) {
  return getAllMice()
    .filter((mouse) => isWeakTo(mouse.effectivenesses, type))
    .map((m) => {
      const min = m.minlucks?.[type];
      return {
        name: m.name,
        href: '/mice/' + mouseSlug(m.type),
        image: mouseImageUrl(m.type),
        text: formatNumber(m.effectivenesses?.[type] ?? 0) + '% effectiveness' + (min ? ', ' + min + ' minluck' : ''),
        group: m.group,
        pct: m.effectivenesses?.[type] ?? 0,
      };
    })
    .sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name));
}

/** Locations with the most mice that share this top power type. A tie counts for each matching type. */
export function powerTypePlaces(type: PowerType) {
  const matching = new Set(
    getAllMice()
      .filter((mouse) => isWeakTo(mouse.effectivenesses, type))
      .map((mouse) => mouse.id),
  );
  return getCatchRateData()
    .locations.map((location) => {
      const count = getMiceForRegionName(location.name).filter((m) => matching.has(m.id)).length;
      // Year-round locations only: an event area is open a few weeks a year.
      const page = locationPages.get(location.name);
      return { ...location, count, href: page && '/locations/' + page };
    })
    .filter((place) => place.count && place.href)
    .sort((a, b) => b.count - a.count);
}

/** How many mice have each power type as their best, for the power types index. */
export function powerTypeMouseCount(type: PowerType) {
  return getAllMice().filter((m) => isWeakTo(m.effectivenesses, type)).length;
}
