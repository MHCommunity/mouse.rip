import { itemImageUrl, locationImageUrl, mouseImageUrl, titleImageUrl } from '@/lib/image-urls';

// Game artwork for location pages and reference cards.
export const guideBook = '/images/field-guide/tome-of-wisdom-convertible.png';
export const toolArt = {
  'catch-rates': '/images/field-guide/wooden-base-with-target.png',
  'best-setup': '/images/field-guide/clockwork-base.png',
  'upgrade-planner': itemImageUrl('ice_maiden_weapon', 'large'),
  'cheese-cost-calculator': itemImageUrl('ancient_cheese', 'large'),
  'profit-per-hunt': itemImageUrl('gold_stat_item', 'large'),
  'crown-planner': mouseImageUrl('crown_collector_mouse'),
  minlucks: '/images/stats/luck.png',
  'mouse-attraction': itemImageUrl('gouda-cheese', 'large'),
  'loot-drops': itemImageUrl('mystery-satchel-of-gold-convertible', 'large'),
  'scavenger-map-planner': itemImageUrl('gilded-scavenger-hunt-convertible', 'large'),
  'map-clues': itemImageUrl('treasure-map-scroll-case-convertible', 'large'),
  'maps-by-clue': itemImageUrl('compass-craft-item', 'large'),
  'convertible-contents': itemImageUrl('arduous-treasure-chest-convertible', 'large'),
  'convertibles-by-item': itemImageUrl('giant-golden-key-stat-item', 'large'),
  'location-timers': locationImageUrl('seasonal-garden'),
  'map-planner': '/images/field-guide/treasure-map-message-item.png',
  'item-farming-planner': itemImageUrl('ancient_relic_collectible', 'large'),
  'rank-up-calculator': titleImageUrl('knight'),
  'trap-special-effects': '/images/power-types/arcane.png',
  'relic-hunter': mouseImageUrl('relic_hunter'),
  'golem-planner': itemImageUrl('golem_part_head_stat_item', 'large'),
  'valour-rift-floors': locationImageUrl('valour-rift'),
  'valour-rift-simulator': itemImageUrl('rift_gauntlet_fuel_stat_item', 'large'),
  'essence-calculator': '/images/essence/icuri.png',
  'queso-pump-calculator': itemImageUrl('queso_pump_egg_convertible', 'large'),
  'moussu-picchu-calculator': itemImageUrl('dragonvine_cheese', 'large'),
  'floating-islands-calculator': itemImageUrl('floating_islands_cloud_gem_stat_item', 'large'),
  'bristle-woods-sand-calculator': itemImageUrl('rift_hourglass_sand_stat_item', 'large'),
  'fort-rox-calculator': itemImageUrl('howlite_stat_item', 'large'),
  'furoma-rift-calculator': itemImageUrl('rift_battery_piece_crafting_item', 'large'),
  'fiery-warpath-calculator': itemImageUrl('super_flame_march_warrior_trinket', 'large'),
  'sunken-city-calculator': itemImageUrl('oxygen_stat_item', 'large'),
  'bountiful-beanstalk-calculator': itemImageUrl('golden_goose_egg_stat_item', 'large'),
  titles: titleImageUrl('fabled'),
};

export const fieldTools = [
  {
    href: '/catch-rate-estimator',
    name: 'Catch rate estimator',
    detail: 'Odds by mouse and setup',
  },
  { href: '/best-setup', name: 'Best setup', detail: 'Compare your traps' },
  { href: '/minlucks', name: 'Minlucks', detail: 'Luck needed per mouse' },
  { href: '/map-planner', name: 'Map planner', detail: 'Where to hunt the mice on a map' },
  {
    href: '/rank-up-calculator',
    name: 'Rank-up calculator',
    detail: 'Wisdom to your next title',
  },
  {
    href: '/trap-special-effects',
    name: 'Trap effects',
    detail: 'Find location bonuses',
  },
] as const;
