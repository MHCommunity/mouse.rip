import type { View } from './hunt-data';

export const huntTools = {
  mouse: {
    slug: 'mouse-attraction',
    title: 'Mouse attraction',
    description: 'Compare cheeses and hunting spots for a mouse.',
    metaTitle: 'MouseHunt Mouse Attraction Rates',
    metaDescription:
      'Look up any MouseHunt mouse to see which cheese, charm, and location attract it most often, from hunts recorded on MHCT.',
    alias: 'attraction rate',
  },
  loot: {
    slug: 'loot-drops',
    title: 'Loot drops',
    description: 'Compare drop rates and average loot per hunt by location.',
    metaTitle: 'MouseHunt Loot Drop Rates',
    metaDescription:
      'Look up any MouseHunt item to see which locations and cheeses drop it, its drop rate, and the average amount per catch, from MHCT data.',
    alias: 'looter drop rates',
  },
  scavenger: {
    slug: 'scavenger-map-planner',
    title: 'Scavenger map planner',
    description: 'Find hunting spots that drop several items on your map.',
    metaTitle: 'MouseHunt Scavenger Map Planner',
    metaDescription:
      'Enter the items on your MouseHunt scavenger map to find the hunting spots that drop the most of them, using drop rates from MHCT.',
    alias: 'scavenger helper scavhelper',
  },
  map: {
    slug: 'map-clues',
    title: 'Map clues',
    description: 'See how often each clue appears on a map.',
    metaTitle: 'MouseHunt Treasure Map Clues',
    metaDescription:
      'Pick a MouseHunt treasure map or scavenger map to see every mouse or item it can ask for and how often each one appears, from MHCT data.',
    alias: 'mapper',
  },
  mousemaps: {
    slug: 'maps-by-clue',
    title: 'Maps by clue',
    description: 'Find maps that include a mouse or item.',
    metaTitle: 'MouseHunt Maps by Mouse or Item',
    metaDescription:
      'Pick a MouseHunt mouse or item to see which treasure maps and scavenger maps can ask for it and how often it shows up, from MHCT data.',
    alias: 'reverse mapper',
  },
  convertible: {
    slug: 'convertible-contents',
    title: 'Convertible contents',
    description: 'See what a chest or other convertible holds and what it’s worth.',
    metaTitle: 'MouseHunt Convertible Contents',
    metaDescription:
      'See what a MouseHunt chest, bag, or other convertible can hold, the chance of each reward, and its average gold value, from MHCT data.',
    alias: 'converter',
  },
  itemconvertibles: {
    slug: 'convertibles-by-item',
    title: 'Convertibles by item',
    description: 'Find chests and other convertibles that contain an item.',
    metaTitle: 'MouseHunt Convertibles by Item',
    metaDescription:
      'Pick a MouseHunt item to find every chest, bag, and other convertible that can contain it, with the chance and quantity, from MHCT data.',
    alias: 'reverse converter',
  },
  history: {
    slug: 'relic-hunter-history',
    title: 'Relic Hunter history',
    description: 'Look up past sightings by date or location.',
    metaTitle: 'MouseHunt Relic Hunter History',
    metaDescription:
      'Look up where the MouseHunt Relic Hunter has been seen, by date or by location, from sightings reported to MHCT.',
    alias: 'relic hunter tracker',
  },
  event: {
    slug: 'event-countdown',
    title: 'Event countdown',
    description: 'Count the horn calls left before the next event change.',
    metaTitle: 'MouseHunt Event Countdown',
    metaDescription:
      'Count down to the next MouseHunt event change, with the time left and the number of 15-minute horn calls before it starts or ends.',
    alias: 'events countdown',
  },
  stats: {
    slug: 'mhct-stats',
    title: 'MHCT statistics',
    description: 'Check submission totals, top contributors, and untracked mice.',
    metaTitle: 'MouseHunt MHCT Statistics',
    metaDescription:
      'See how many records hunters have sent to MHCT (MouseHunt Community Tools), who has sent the most, and which mice MHCT does not track.',
    alias: 'stats tracker',
  },
} as const satisfies Record<
  View,
  { slug: string; title: string; description: string; metaTitle: string; metaDescription: string; alias: string }
>;

export const huntToolList = Object.values(huntTools);
