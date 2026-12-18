import type { View } from './hunt-data';

export const huntTools = {
  mouse: {
    slug: 'mouse-attraction',
    title: 'Mouse attraction',
    description: 'Compare cheeses and hunting spots for a mouse.',
    alias: 'attraction rate',
  },
  loot: {
    slug: 'loot-drops',
    title: 'Loot drops',
    description: 'Compare drop rates and average loot per hunt by location.',
    alias: 'looter drop rates',
  },
  scavenger: {
    slug: 'scavenger-map-planner',
    title: 'Scavenger map planner',
    description: 'Find hunting spots that drop several items on your map.',
    alias: 'scavenger helper scavhelper',
  },
  map: {
    slug: 'map-clues',
    title: 'Map clues',
    description: 'See how often each clue appears on a map.',
    alias: 'mapper',
  },
  mousemaps: {
    slug: 'maps-by-clue',
    title: 'Maps by clue',
    description: 'Find maps that include a mouse or item.',
    alias: 'reverse mapper',
  },
  convertible: {
    slug: 'convertible-contents',
    title: 'Convertible contents',
    description: 'See what a chest or other convertible holds and what it’s worth.',
    alias: 'converter',
  },
  itemconvertibles: {
    slug: 'convertibles-by-item',
    title: 'Convertibles by item',
    description: 'Find chests and other convertibles that contain an item.',
    alias: 'reverse converter',
  },
  history: {
    slug: 'relic-hunter-history',
    title: 'Relic Hunter history',
    description: 'Look up past sightings by date or location.',
    alias: 'relic hunter tracker',
  },
  event: {
    slug: 'event-countdown',
    title: 'Event countdown',
    description: 'Count the horn calls left before the next event change.',
    alias: 'events countdown',
  },
  stats: {
    slug: 'mhct-stats',
    title: 'MHCT statistics',
    description: 'Check submission totals, top contributors and untracked mice.',
    alias: 'stats tracker',
  },
} as const satisfies Record<View, { slug: string; title: string; description: string; alias: string }>;

export const huntToolList = Object.values(huntTools);
