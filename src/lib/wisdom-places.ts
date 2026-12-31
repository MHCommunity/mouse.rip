import { getCatchRateData } from '@/lib/game-data';
import { LOCATION_ALIASES, isEventLocation, isOpenNow } from '@/lib/event-locations';
import { rankUnlocks } from '@/lib/location-access';
import type { WisdomPlace } from '@/lib/wisdom-spots';

/**
 * The catch rate data's locations with the title each needs: the rank its location page has, shared by areas MHCT
 * logs apart (the Twisted Garden with the Living Garden). Event areas running now need no title.
 */
export function wisdomPlaces(): WisdomPlace[] {
  const pages = new Map(
    rankUnlocks().flatMap(({ rank, locations }) =>
      locations.map((location) => [location.name, { href: `/locations/${location.id}`, rank: rank.id }] as const),
    ),
  );
  return getCatchRateData().locations.flatMap(({ id, name }) => {
    const page = pages.get(LOCATION_ALIASES[name] ?? name);
    if (page) return [{ id, name, ...page }];
    return isEventLocation(name) && isOpenNow(name) ? [{ id, name }] : [];
  });
}
