import 'server-only';

import environments from '@/data/generated/environments.json';
import recipes from '@/data/generated/recipes.json';
import shops from '@/data/generated/shops.json';
import { getAllGameItems, getCatchRateData } from './game-data';
import { GUIDE_BODIES } from './guide-mentions';
import { isEventLocation, isOpenNow } from './event-locations';
import { rankUnlocks } from './location-access';
import { getLocations, getTitles } from './site-data';
import { buildUpgradeCatalog, type UpgradeCatalog } from './upgrade-catalog';

let catalog: UpgradeCatalog | undefined;

/** The planner's shops, recipes, ranks, and guide order, from this build's game data. */
export function getUpgradeCatalog(): UpgradeCatalog {
  if (catalog) return catalog;
  const rates = getCatchRateData();
  const locationIds = new Map(
    getLocations()
      .flatMap((region) => region.locations)
      .map((location) => [location.name, location.id]),
  );
  const environmentIds = new Map(environments.map((environment) => [environment.name, environment.id]));
  const rated = new Set(rates.locations.map((location) => location.id));
  const ranks = rankUnlocks().map(({ rank, locations }) => ({
    id: rank.id,
    name: rank.name,
    order: getTitles().find((title) => title.id === rank.id)?.order ?? 0,
    // The planner compares catch rates, so a location without hunt records is left out.
    locations: locations.flatMap(({ name }) => {
      const id = environmentIds.get(name);
      return id && rated.has(id) ? [{ id, name }] : [];
    }),
  }));
  catalog = buildUpgradeCatalog({
    items: getAllGameItems(),
    shops,
    recipes,
    titles: getTitles(),
    locationRanks: new Map(environments.flatMap(({ id, title }) => (title ? [[id, title] as const] : []))),
    gear: new Set([...rates.weapons, ...rates.bases].map(([type]) => type)),
    ranks,
    articles: Object.fromEntries(
      environments.flatMap(({ id, name, article }) => (article && article !== name ? [[id, article]] : [])),
    ),
    guide: GUIDE_BODIES['trap-progression'] ?? '',
    shopPlace: (name) => {
      const id = locationIds.get(name);
      const article = environments.find((environment) => environment.name === name)?.article;
      return { ...(id && { href: '/locations/' + id }), ...(article && article !== name && { article }) };
    },
    shopClosed: (name) => isEventLocation(name) && !isOpenNow(name),
  });
  return catalog;
}
