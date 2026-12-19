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

export type EntityDataFile = 'map-planner.json' | (typeof ITEM_PAGE_DATA)[number] | (typeof MOUSE_PAGE_DATA)[number];
