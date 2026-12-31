import type { View } from './hunt-data';

export const huntTools = {
  mouse: {
    slug: 'mouse-attraction',
    title: 'Mouse attraction',
    description: 'Compare cheeses and hunting spots for a mouse.',
    metaTitle: 'MouseHunt mouse attraction rates',
    metaDescription:
      'Compare attraction rates for a MouseHunt mouse by cheese, location, and stage. Each MHCT sample covers at least 100 hunts.',
    alias: 'attraction rate',
  },
  loot: {
    slug: 'loot-drops',
    title: 'Loot drops',
    description: 'Compare drop rates by location and estimate loot per hunt with your trap.',
    metaTitle: 'MouseHunt loot drop rates',
    metaDescription:
      'Compare MouseHunt item drops by location, stage, and cheese. MHCT records show the drop chance per catch and average loot per catch and per hunt.',
    alias: 'looter drop rates item farming farm yield',
  },
  scavenger: {
    slug: 'scavenger-map-planner',
    title: 'Scavenger map planner',
    description: 'Find hunting spots that drop several items on your map.',
    metaTitle: 'MouseHunt scavenger map planner',
    metaDescription:
      'Find the hunting spots with the most distinct items from your MouseHunt scavenger map. Compare MHCT drop rates by cheese.',
    alias: 'scavenger helper scavhelper',
  },
  map: {
    slug: 'map-clues',
    title: 'Map clues',
    description: 'See how often each clue appears on a map.',
    metaTitle: 'MouseHunt treasure map clues',
    metaDescription:
      'Find the mice or items hunters recorded on a MouseHunt treasure or scavenger map and see how often each clue appeared in MHCT samples.',
    alias: 'mapper',
  },
  mousemaps: {
    slug: 'maps-by-clue',
    title: 'Maps by clue',
    description: 'Find maps that include a mouse or item.',
    metaTitle: 'MouseHunt maps by mouse or item',
    metaDescription:
      'Choose a mouse or item to see which MouseHunt treasure or scavenger maps included it and how often it appeared in MHCT samples.',
    alias: 'reverse mapper',
  },
  convertible: {
    slug: 'convertible-contents',
    title: 'Convertible contents',
    description: 'See what a chest or other convertible holds and what it’s worth.',
    metaTitle: 'MouseHunt convertible contents',
    metaDescription:
      'Check MHCT records for rewards from a MouseHunt chest, bag, or other convertible. Compare reward odds and average gold value per opening.',
    alias: 'converter',
  },
  itemconvertibles: {
    slug: 'convertibles-by-item',
    title: 'Convertibles by item',
    description: 'Find chests and other convertibles that contain an item.',
    metaTitle: 'MouseHunt convertibles by item',
    metaDescription:
      'Find the chests, bags, and other convertibles that yielded a MouseHunt item in MHCT records. Compare the odds and quantities for each source.',
    alias: 'reverse converter',
  },
} as const satisfies Record<
  View,
  { slug: string; title: string; description: string; metaTitle: string; metaDescription: string; alias: string }
>;

export const huntToolList = Object.values(huntTools);
