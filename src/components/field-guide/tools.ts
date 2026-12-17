import { itemImageUrl, locationImageUrl, mouseImageUrl, titleImageUrl } from '@/lib/image-urls';

// Original game items, also used on the tool directory and in search.
export const guideBook = '/images/field-guide/tome-of-wisdom-convertible.png';
export const toolArt = {
  'catch-rates': '/images/field-guide/wooden-base-with-target.png',
  'best-setup': '/images/field-guide/clockwork-base.png',
  minlucks: '/images/stats/luck.png',
  'mouse-attraction': itemImageUrl('gouda-cheese', 'large'),
  'loot-drops': itemImageUrl('mystery-satchel-of-gold-convertible', 'large'),
  'scavenger-map-planner': itemImageUrl('gilded-scavenger-hunt-convertible', 'large'),
  'map-clues': itemImageUrl('treasure-map-scroll-case-convertible', 'large'),
  'maps-by-clue': itemImageUrl('compass-craft-item', 'large'),
  'convertible-contents': itemImageUrl('arduous-treasure-chest-convertible', 'large'),
  'convertibles-by-item': itemImageUrl('giant-golden-key-stat-item', 'large'),
  'relic-hunter-history': itemImageUrl('ancient-relic-collectible', 'large'),
  'location-timers': locationImageUrl('seasonal-garden'),
  'event-countdown': itemImageUrl('rift-hourglass-stat-item', 'large'),
  'mhct-stats': guideBook,
  'map-planner': '/images/field-guide/treasure-map-message-item.png',
  'rank-up-calculator': titleImageUrl('knight'),
  'trap-special-effects': '/images/power-types/arcane.png',
  'relic-hunter': mouseImageUrl('relic_hunter'),
  'valour-rift-floors': locationImageUrl('valour-rift'),
  'essence-calculator': '/images/essence/icuri.png',
  'queso-pump-calculator': itemImageUrl('queso_pump_egg_convertible', 'large'),
  'moussu-picchu-calculator': itemImageUrl('dragonvine_cheese', 'large'),
  'floating-islands-calculator': itemImageUrl('floating_islands_cloud_gem_stat_item', 'large'),
  'bristle-woods-sand-calculator': itemImageUrl('rift_hourglass_sand_stat_item', 'large'),
  'fort-rox-calculator': itemImageUrl('howlite_stat_item', 'large'),
  'furoma-rift-calculator': itemImageUrl('rift_battery_piece_crafting_item', 'large'),
  titles: titleImageUrl('fabled'),
};

export const fieldTools = [
  {
    href: '/catch-rate-estimator',
    art: toolArt['catch-rates'],
    name: 'Catch rate estimator',
    detail: 'Odds by mouse and setup',
  },
  { href: '/best-setup', art: toolArt['best-setup'], name: 'Best setup', detail: 'Compare your traps' },
  { href: '/minlucks', art: toolArt.minlucks, name: 'Minlucks', detail: 'Luck needed per mouse' },
  { href: '/map-planner', art: toolArt['map-planner'], name: 'Map planner', detail: 'Group clues by location' },
  {
    href: '/rank-up-calculator',
    art: toolArt['rank-up-calculator'],
    name: 'Rank-up calculator',
    detail: 'Wisdom to your next title',
  },
  {
    href: '/trap-special-effects',
    art: toolArt['trap-special-effects'],
    name: 'Trap effects',
    detail: 'Find location bonuses',
  },
];
