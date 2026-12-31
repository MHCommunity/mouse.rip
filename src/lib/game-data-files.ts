export const WORKER_GAME_DATA_PATH = 'cdn-cgi/_game_data';

// The first file in each list is enough to look up a slug before loading the
// datasets used by the rest of the page.
export const ITEM_PAGE_DATA = [
  'game-items.json',
  'map-relations.json',
  'item-found-in.json',
  'convertible-contents.json',
  'item-drops.json',
  'catch-rate.json',
] as const;

export const MOUSE_PAGE_DATA = [
  'mice.json',
  'mice-groups.json',
  'mice-attraction.json',
  'mouse-maps.json',
  'mouse-drops.json',
  'catch-rate.json',
] as const;

/**
 * Small lists of every item and mouse slug, written next to the game data by the Cloudflare build. An on-demand page
 * checks its slug against one before parsing the multi-megabyte catalog, so a mistyped address is a cheap 404.
 */
export const SLUG_INDEX = { items: 'item-slugs.json', mice: 'mouse-slugs.json' } as const;

/** The page slug for a game type, such as `aqua-base` for `aqua_base`. Items and mice share the rule. */
export function typeSlug(type: string): string {
  return type.replaceAll('_', '-');
}

/** Other files the Worker's calculations read: the item farming planner ranks locations by their loot tables. */
export const CALCULATION_DATA = ['map-planner.json', 'location-loot.json'] as const;

export type EntityDataFile =
  | (typeof CALCULATION_DATA)[number]
  | (typeof ITEM_PAGE_DATA)[number]
  | (typeof MOUSE_PAGE_DATA)[number];
