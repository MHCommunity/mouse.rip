/**
 * The places and regions the mouse filters offer, worked out at build time so the browser gets a short list instead
 * of the location data. Locations follow the site's region order; event areas, which are in no region, go last.
 */

import environments from '@/data/generated/environments.json';
import eventEnvironments from '@/data/generated/environments-events.json';
import regions from '@/data/locations.json';
import type { MousePlace, MouseRegion } from '@/lib/mice-filters';
import { eventAreaSlug } from '@/lib/event-locations';

export function mousePlaces(): MousePlace[] {
  // The game's ids and the site's location slugs differ for some areas (desert_oasis is Living Garden), so areas
  // are matched to their pages by name.
  const pages = new Map(
    regions.flatMap((region) =>
      region.locations.map((location, order) => [location.name, { location, region, order }] as const),
    ),
  );
  const regionOrder = new Map(regions.map((region, index) => [region.id, index]));

  const located = environments
    .map((environment) => ({ environment, page: pages.get(environment.name) }))
    .filter((entry) => entry.page !== undefined)
    .sort(
      (a, b) =>
        (regionOrder.get(a.page!.region.id) ?? 0) - (regionOrder.get(b.page!.region.id) ?? 0) ||
        a.page!.order - b.page!.order,
    )
    .map(({ environment, page }) => ({
      id: environment.id,
      slug: page!.location.id,
      name: page!.location.name,
      region: page!.region.id,
    }));

  const seen = new Set(located.map((place) => place.id));
  const events = eventEnvironments
    .filter((environment) => !seen.has(environment.id) && !pages.has(environment.name))
    // Named like their location pages, which use the location template.
    .map((environment) => ({
      id: environment.id,
      slug: eventAreaSlug(environment.name),
      name: environment.name,
      region: '',
    }));

  return [...located, ...events];
}

export function mouseRegions(): MouseRegion[] {
  return regions.map((region) => ({ slug: region.id, name: region.name }));
}
