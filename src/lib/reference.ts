import { guideBook, toolArt } from '@/components/field-guide/tools';
import { itemImageUrl } from './image-urls';
import { POWER_TYPES, powerTypeLabel } from './power-types';
import { TOOL_PATHS } from './tool-paths';

export const references = [
  {
    slug: 'power-types',
    name: 'Power types',
    description: 'Find the mice, hunting spots, and traps that suit each power type.',
    image: '/images/power-types/draconic.png',
  },
  {
    slug: 'trap-progression',
    name: 'Trap progression',
    description: 'Compare weapons and bases by rank, power, luck, and cost.',
    // Not Best Setup's clockwork base, which /tools already shows on that card.
    image: itemImageUrl('mouse_deathbot_weapon', 'large'),
  },
  {
    slug: 'cheese',
    name: 'Cheese guide',
    description: 'Find out where to get each cheese and which mice it attracts.',
    image: toolArt['mouse-attraction'],
  },
  {
    slug: 'mechanics',
    name: 'Hunting mechanics',
    description: 'See how power, luck, attraction, and freshness affect a hunt.',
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
    description: 'Find a recipe by item or ingredient and work out how much to gather.',
    image: itemImageUrl('magic_essence_craft_item', 'large'),
  },
  {
    slug: 'hunters-hammer',
    name: 'Hunter’s Hammer',
    description: 'See what one smash yields. Smashing consumes the original item.',
    image: itemImageUrl('powercore_hammer_crafting_item', 'large'),
  },
  {
    slug: 'glossary',
    name: 'MouseHunt glossary',
    description: 'Look up hunting terms, abbreviations, and equipment nicknames.',
    image: guideBook,
  },
  {
    slug: 'spring-egg-hunt',
    name: 'Spring Egg Hunt',
    description: 'Search by egg, mouse, or location. Open an egg to see what’s inside.',
    image: itemImageUrl('burglar_egg_convertible', 'large'),
  },
  {
    slug: 'events',
    name: 'Past events',
    description: 'Look up past MouseHunt event dates, mice, and rewards.',
    image: itemImageUrl('snow_golem_trap_weapon', 'large'),
  },
  {
    slug: 'data',
    name: 'Data and methods',
    description: 'See where the hunt data comes from and how the calculators use it.',
    image: toolArt['map-clues'],
  },
].map((entry) => ({ ...entry, href: `/reference/${entry.slug}` }));
// These references also work as calculators and searchable equipment lookups, so they're listed with the tools.
export const interactiveReferences = references.filter((entry) => TOOL_PATHS.includes(entry.href));
/** The references listed on /guides. */
export const guideReferences = references.filter((entry) => !TOOL_PATHS.includes(entry.href));
export const powerPages = POWER_TYPES.map((type) => ({
  slug: type,
  name: powerTypeLabel(type) + ' power',
  href: `/reference/power-types/${type}`,
  image: '/images/power-types/' + type + '.png',
  description: `Compare ${powerTypeLabel(type)} traps in MouseHunt and find the mice and hunting spots where this power type works best.`,
}));
