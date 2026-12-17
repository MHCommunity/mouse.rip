import { guideBook, toolArt } from '@/components/field-guide/tools';
import { itemImageUrl } from './image-urls';
import { POWER_TYPES, powerTypeLabel } from './power-types';

export const references = [
  {
    slug: 'power-types',
    name: 'Power types',
    description: 'Find the mice, hunting spots and traps that suit each power type.',
    image: '/images/power-types/draconic.png',
  },
  {
    slug: 'trap-progression',
    name: 'Trap progression',
    description: 'Compare weapons and bases by rank, power, luck and cost.',
    image: toolArt['best-setup'],
  },
  {
    slug: 'cheese',
    name: 'Cheese guide',
    description: 'Check where to get a cheese and which mice it attracts.',
    image: toolArt['mouse-attraction'],
  },
  {
    slug: 'mechanics',
    name: 'Hunting mechanics',
    description: 'See how power, luck, attraction and freshness affect a hunt.',
    image: toolArt.minlucks,
  },
  {
    slug: 'currencies',
    name: 'Currencies and trade-ins',
    description: 'Find where a currency drops and what you can buy with it.',
    image: toolArt['relic-hunter-history'],
  },
  {
    slug: 'crafting',
    name: 'Crafting recipes',
    description: 'Enter a quantity to see how many batches and ingredients you need.',
    image: itemImageUrl('magic_essence_craft_item', 'large'),
  },
  {
    slug: 'hunters-hammer',
    name: 'Hunter’s Hammer',
    description: 'Search by item or part to see what you get from a single smash. Smashing consumes the original item.',
    image: itemImageUrl('powercore_hammer_crafting_item', 'large'),
  },
  {
    slug: 'glossary',
    name: 'MouseHunt glossary',
    description: 'Look up hunting terms, abbreviations and equipment nicknames.',
    image: guideBook,
  },
  {
    slug: 'spring-egg-hunt',
    name: 'Spring Egg Hunt',
    description: 'Search by egg, mouse or location. Open an egg to see what’s inside.',
    image: itemImageUrl('burglar_egg_convertible', 'large'),
  },
  {
    slug: 'events',
    name: 'Event archive',
    description: 'Look up past MouseHunt event dates, mice and rewards.',
    image: itemImageUrl('snow_golem_trap_weapon', 'large'),
  },
  {
    slug: 'data',
    name: 'Data and methods',
    description: 'See where the hunt data comes from and how the calculators use it.',
    image: toolArt['map-clues'],
  },
].map((entry) => ({ ...entry, href: `/reference/${entry.slug}` }));
// These references also work as calculators and searchable equipment lookups.
export const interactiveReferences = references.filter((entry) =>
  ['crafting', 'currencies', 'cheese', 'trap-progression'].includes(entry.slug),
);
export const powerPages = POWER_TYPES.map((type) => ({
  slug: type,
  name: powerTypeLabel(type) + ' power',
  href: `/reference/power-types/${type}`,
  image: '/images/power-types/' + type + '.png',
  description: `Compare ${powerTypeLabel(type)} traps in MouseHunt and find the mice and hunting spots where this power type works best.`,
}));
