import { references, powerPages } from '@/lib/reference';
import type { MetadataRoute } from 'next';

import { getResourcesByCategory, getLocations, getOnSiteGuides } from '@/lib/site-data';
import { getAllGameItems, getAllMice, getAllMiceGroups, itemSlug, mouseSlug } from '@/lib/game-data';
import { orderClassifications } from '@/lib/item-classifications';
import { itemPageIndexable } from '@/lib/item-index';
import { TOOL_PATHS } from '@/lib/tool-paths';
import { itemImageUrl, locationImageUrl, mouseGroupImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { userscriptTagPages } from '@/lib/userscript-tags';
import { EVENTS, eventPath } from '@/lib/event-records';
import { EVENT_AREAS, eventAreaImageUrl } from '@/lib/event-locations';

const BASE_URL = 'https://mouse.rip';

/** Image sitemap entries need absolute URLs; item art kept in this repo is linked by path. */
function absolute(url: string): string {
  return url.startsWith('/') ? `${BASE_URL}${url}` : url;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    '',
    '/guides',
    '/tools',
    '/spreadsheets',
    '/extensions',
    '/mousehunt-improved',
    '/userscripts',
    '/mice',
    '/mice/rankings',
    '/items',
    '/locations',
    '/events',
    '/about',
    '/agents',
    ...TOOL_PATHS,
    ...[...references, ...powerPages].map((item) => item.href).filter((href) => !TOOL_PATHS.includes(href)),
  ].map((path) => ({
    url: `${BASE_URL}${path}`,
    changeFrequency: 'weekly' as const,
    priority: path === '' ? 1 : 0.8,
  }));

  const guideRoutes = getOnSiteGuides().map((guide) => ({
    url: `${BASE_URL}${guide.url}`,
    // Only a full date: the sitemap format needs one, and a month ("2017-10") is when an old guide was written
    // elsewhere, not when this page last changed.
    ...(guide.updated && /^\d{4}-\d{2}-\d{2}$/.test(guide.updated) ? { lastModified: guide.updated } : {}),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  const locationRoutes = getLocations().flatMap((region) =>
    region.locations.map((location) => ({
      url: `${BASE_URL}/locations/${location.id}`,
      images: [locationImageUrl(location.id)],
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  );

  const eventRoutes = EVENTS.map((event) => ({
    url: `${BASE_URL}${eventPath(event)}`,
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }));

  // Event areas use the location template but aren't in the regions list.
  const eventAreaRoutes = EVENT_AREAS.map((area) => ({
    url: `${BASE_URL}/locations/${area.id}`,
    images: [absolute(eventAreaImageUrl(area.environmentId))],
    changeFrequency: 'monthly' as const,
    priority: 0.5,
  }));

  const regionRoutes = getLocations().map((region) => ({
    url: `${BASE_URL}/regions/${region.id}`,
    changeFrequency: 'monthly' as const,
    priority: 0.5,
  }));

  const userscripts = getResourcesByCategory('userscript');
  const userscriptRoutes = userscripts.map((item) => ({
    url: `${BASE_URL}/userscripts/${item.id}`,
    changeFrequency: 'monthly' as const,
    priority: 0.5,
  }));

  const userscriptTagRoutes = userscriptTagPages(userscripts).map(({ tag }) => ({
    url: `${BASE_URL}/userscripts/tags/${encodeURIComponent(tag)}`,
    changeFrequency: 'monthly' as const,
    priority: 0.5,
  }));

  const mouseRoutes = getAllMice().map((mouse) => ({
    url: `${BASE_URL}/mice/${mouseSlug(mouse.type)}`,
    // So the mouse's picture can turn up in image search, linked back here.
    ...(mouse.images ? { images: [mouseImageUrl(mouseSlug(mouse.type), 'large')] } : {}),
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }));

  const groupRoutes = getAllMiceGroups().map((group) => ({
    url: `${BASE_URL}/groups/${group.id}`,
    ...(group.banner ? { images: [mouseGroupImageUrl(group.id, 'jpg')] } : {}),
    changeFrequency: 'weekly' as const,
    priority: 0.5,
  }));

  const items = getAllGameItems();

  // Pages kept out of the index (see itemPageIndexable) are left out here too.
  const itemRoutes = items.filter(itemPageIndexable).map((item) => ({
    url: `${BASE_URL}/items/${itemSlug(item.type)}`,
    ...(item.images ? { images: [absolute(itemImageUrl(item.type, 'large'))] } : {}),
    changeFrequency: 'weekly' as const,
    priority: 0.5,
  }));

  // The per-type hub pages, which are how crawlers reach the item pages at all.
  const itemTypeRoutes = orderClassifications(items.map((item) => item.classification || 'other')).map((type) => ({
    url: `${BASE_URL}/items/type/${type}`,
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  return [
    ...staticRoutes,
    ...guideRoutes,
    ...locationRoutes,
    ...eventRoutes,
    ...eventAreaRoutes,
    ...regionRoutes,
    ...userscriptRoutes,
    ...userscriptTagRoutes,
    ...mouseRoutes,
    ...groupRoutes,
    ...itemTypeRoutes,
    ...itemRoutes,
  ];
}
