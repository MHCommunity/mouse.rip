import type { MetadataRoute } from 'next';

import { getResourcesByCategory, getLocations, getOnSiteGuides } from '@/lib/site-data';
import { getAllGameItems, getAllMice, getAllMiceGroups, getDataUpdatedAt, itemSlug, mouseSlug } from '@/lib/game-data';
import { orderClassifications } from '@/lib/item-classifications';
import { itemImageUrl, locationImageUrl, mouseGroupImageUrl, mouseImageUrl } from '@/lib/image-urls';

const BASE_URL = 'https://mouse.rip';

/** Image sitemap entries need absolute URLs; item art kept in this repo is linked by path. */
function absolute(url: string): string {
  return url.startsWith('/') ? `${BASE_URL}${url}` : url;
}

export default function sitemap(): MetadataRoute.Sitemap {
  // When the game data was last actually refreshed — not the build time, which
  // would claim every page changed on every deploy and get lastmod ignored.
  const lastModified = getDataUpdatedAt();

  const staticRoutes = [
    '',
    '/guides',
    '/tools',
    '/spreadsheets',
    '/extensions',
    '/userscripts',
    '/mice',
    '/mice/rankings',
    '/items',
    '/about',
    '/minlucks',
    '/valour-rift-floors',
    '/essence-calculator',
    '/queso-pump-calculator',
    '/moussu-picchu-calculator',
    '/floating-islands-calculator',
    '/bristle-woods-sand-calculator',
    '/fort-rox-calculator',
    '/furoma-rift-calculator',
    '/catch-rate-estimator',
    '/best-setup',
    '/map-planner',
    '/rank-up-calculator',
    '/titles',
    '/trap-special-effects',
    '/relic-hunter',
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

  const regionRoutes = getLocations().map((region) => ({
    url: `${BASE_URL}/regions/${region.id}`,
    changeFrequency: 'monthly' as const,
    priority: 0.5,
  }));

  const userscriptRoutes = getResourcesByCategory('userscript').map((item) => ({
    url: `${BASE_URL}/userscripts/${item.id}`,
    changeFrequency: 'monthly' as const,
    priority: 0.5,
  }));

  const mouseRoutes = getAllMice().map((mouse) => ({
    url: `${BASE_URL}/mice/${mouseSlug(mouse.type)}`,
    // So the mouse's picture can turn up in image search, linked back here.
    ...(mouse.images ? { images: [mouseImageUrl(mouseSlug(mouse.type), 'large')] } : {}),
    lastModified,
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }));

  const groupRoutes = getAllMiceGroups().map((group) => ({
    url: `${BASE_URL}/groups/${group.id}`,
    ...(group.banner ? { images: [mouseGroupImageUrl(group.id)] } : {}),
    lastModified,
    changeFrequency: 'weekly' as const,
    priority: 0.5,
  }));

  const items = getAllGameItems();

  const itemRoutes = items.map((item) => ({
    url: `${BASE_URL}/items/${itemSlug(item.type)}`,
    ...(item.images ? { images: [absolute(itemImageUrl(item.type, 'large'))] } : {}),
    lastModified,
    changeFrequency: 'weekly' as const,
    priority: 0.5,
  }));

  // The per-type hub pages, which are how crawlers reach the item pages at all.
  const itemTypeRoutes = orderClassifications(items.map((item) => item.classification || 'other')).map((type) => ({
    url: `${BASE_URL}/items/type/${type}`,
    lastModified,
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  return [
    ...staticRoutes,
    ...guideRoutes,
    ...locationRoutes,
    ...regionRoutes,
    ...userscriptRoutes,
    ...mouseRoutes,
    ...groupRoutes,
    ...itemTypeRoutes,
    ...itemRoutes,
  ];
}
