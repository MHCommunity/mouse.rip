import listings from '@/data/pack-listings.json';
import type { GameItem } from '@/types';
import type { Recipe } from './crafting';

type AreaSource = { place: string; hint: string; href: string; method: string; tool?: string };

// Area mechanics from the Queso Canyon and Fort Rox guides. Drop records alone don't explain these routes.
export const areaSources: Record<string, AreaSource> = {
  bland_queso_cheese: {
    place: 'Queso River',
    hint: 'Pump at Queso River',
    href: '/locations/queso-river',
    method:
      'Hunt with a Law trap and Gouda or Brie. Each catch pumps Bland Queso. You need Count or Countess and the Queso Dowsing Rod.',
    tool: '/queso-pump-calculator',
  },
  nachore_stat_item: {
    place: 'Cantera Quarry',
    hint: 'Hunt at Cantera Quarry',
    href: '/locations/cantera-quarry',
    method:
      'Hunt with a Shadow trap and queso. Hotter queso attracts mice that carry more Nachore. You can also find it at the Queso Geyser.',
    tool: '/queso-pump-calculator',
  },
  meteorite_piece_craft_item: {
    place: 'Fort Rox',
    hint: 'Hunt by day at Fort Rox',
    href: '/locations/fort-rox',
    method: 'Hunt miners by day with a Law trap and Gouda. You need 50 Meteorite Pieces for the first wall.',
  },
};

// Fill only recipes without an ingredient list. Prefer the generated record as soon as it has one.
export const recipeNotes: Record<string, Pick<Recipe, 'ingredients' | 'ingredient_source'>> = {
  new_years_event_horizon_recipe: {
    // The game lists these on Intergalactic Positioning Chips, including the trap *parts*.
    ingredient_source: 'game',
    ingredients: [
      { name: 'Intergalactic Positioning Chips', type: 'new_years_event_horizon_crafting_item', quantity: 1 },
      { name: 'Scholar Scroll', type: 'ancient_scholar_scroll_crafting_item', quantity: 117 },
      { name: 'Scrap Metal', type: 'scrap_metal_craft_item', quantity: 17 },
      { name: 'Event Horizon Trap Parts', type: 'event_horizon_trap_parts_crafting_item', quantity: 1 },
      { name: 'Arcane Crystal', type: 'arcane_crystal_crafting_item', quantity: 1 },
    ],
  },
  hween_2011_upgraded_weapon_recipe: {
    ingredient_source: 'https://guidetomousehunteasy.wordpress.com/events/halloween-2010-2011/',
    ingredients: [
      { name: 'Soul Catcher Parts', type: 'soul_catcher_parts_crafting_item', quantity: 1 },
      { name: 'Onyx Stone', type: 'onyx_stone_craft_item', quantity: 2 },
      { name: 'Metamorphic Rock', type: 'monolithic_slab_crafting_item', quantity: 2 },
      { name: 'Living Shard', type: 'living_shard_crafting_item', quantity: 12 },
      { name: 'Tiny Platinum Bar', type: 'platinum_bar_crafting_item', quantity: 12 },
    ],
  },
};

type Item = Pick<GameItem, 'id' | 'name' | 'type' | 'classification'>;
export type PackReward = Pick<Item, 'name' | 'id'> & { quantity?: number };
// Reviewed listings from game item descriptions. Only guaranteed items go in the
// reverse index. Shield time and random choices are separate from individual rewards.
export const packListings: Record<string, { items: Record<string, number>; months?: number; note?: string }> = listings;

// Fixed quantities stated in pack names or in the game's descriptions. Don't
// turn them into single-open observations or include them in market averages.
const bundles: Record<string, [string, number][]> = {
  two_fort_rox_tower_mana_convertible: [['Tower Mana', 2]],
  '2018_charm_pack_convertible': [['2018 Charm', 10]],
  three_meteorite_pieces_convertible: [['Meteorite Piece', 3]],
  two_meteorite_pieces_convertible: [['Meteorite Piece', 2]],
  pile_of_chrome_bits_convertible: [['Chrome Bit', 100]],
  draconic_depths_multi_cheese_pack_convertible: [
    ['Fiery Fontina Cheese', 100],
    ['Icy Isabirra Cheese', 100],
    ['Poisonous Provolone Cheese', 100],
  ],
};
const aliases: Record<string, string> = {
  'SUPER|brie+ Cheese': 'SUPER|brie+',
  'Bland Queso Cheese': 'Bland Queso',
  'Poisonous Provolone': 'Poisonous Provolone Cheese',
};
function listedAmounts(item: Item): [string, number][] | undefined {
  const prefix = /^(\d+)[- ]Pack of (.+)$/.exec(item.name);
  if (prefix) return [[aliases[prefix[2]] ?? prefix[2], Number(prefix[1])]];
  const suffix = /^(.+) (\d+)-Pack$/.exec(item.name);
  if (suffix) return [[suffix[1], Number(suffix[2])]];
  return bundles[item.type];
}
export function packIndex(items: Item[], foundIn: Record<string, { id?: number; name: string }[]>) {
  const byName = new Map(items.map((t) => [t.name, t]));
  const byId = new Map(items.map((t) => [t.id, t]));
  const byType = new Map(items.map((t) => [t.type, t]));
  const fixed = new Map<number, PackReward[]>();
  const sources = new Map<number, Item[]>();
  const recorded = new Map<number, PackReward[]>();
  for (const pack of items) {
    if (pack.classification !== 'convertible') continue;
    const listing = packListings[pack.type];
    const amounts = listing
      ? Object.entries(listing.items).map(([type, quantity]) => [byType.get(type), quantity] as const)
      : listedAmounts(pack)?.map(([name, quantity]) => [byName.get(name), quantity] as const);
    if (!amounts?.length || amounts.some(([item]) => !item)) continue;
    fixed.set(
      pack.id,
      amounts.map(([item, quantity]) => {
        const { id, name } = item!;
        if (!foundIn[id]?.some((row) => row.id === pack.id || row.name === pack.name))
          sources.set(id, [...(sources.get(id) ?? []), pack]);
        return { id, name, quantity };
      }),
    );
  }
  // Batch openings still tell us which items were seen, even when rates are unavailable.
  for (const [key, containers] of Object.entries(foundIn)) {
    const item = byId.get(Number(key));
    if (!item) continue;
    for (const { id } of containers) {
      if (!id || fixed.has(id)) continue;
      const rows = recorded.get(id) ?? [];
      rows.push({ id: item.id, name: item.name });
      recorded.set(id, rows);
    }
  }
  return { fixed, sources, recorded };
}

// Historical sources missing from the current shop snapshot. Don't imply the shop
// is open or the same price still applies. Prefer an in-game hint when one exists.
export const historicalSources: Record<string, string> = {
  champions_chest_convertible: 'The King awarded this chest to champions of the original MouseHunting Tournaments.',
  gnawnia_map_piece: 'The King gives new hunters this map when they start hunting in Gnawnia.',
  whisker_woods_map_piece:
    'Start the Initiate adventure “Discover the Harbour’s Secrets” at the Harbour to earn this map.',
  high_charge_egg_convertible: 'This version of the High Charge Egg came from the 2013 Spring Egg Hunt.',
  medium_charge_egg_convertible: 'This version of the Medium Charge Egg came from the 2013 Spring Egg Hunt.',
  low_charge_egg_convertible: 'This version of the Low Charge Egg came from the 2013 Spring Egg Hunt.',
  // https://mousehuntfaq.wordpress.com/trap-analysis-bases/
  candy_cane_base: 'Ronza offered this base during the 2009 Great Winter Hunt.',
  festive_winter_hunt_base: 'This base has been sold during the Great Winter Hunt.',
  // https://dbgames.info/mousehunt/shops/Training_Grounds_Trapsmith
  jade_base:
    'During Lunar New Year 2024, the Training Grounds Trapsmith sold this base for 80,000 gold after the event adventure.',
  // https://guide.mouse.rip/guide/lord-lady
  broken_steam_laser_mk_ii_weapon:
    'Catch Icewing with the Steam Laser Mk. II armed. The catch breaks the trap. Smash it to get the parts for the Mk. III.',
  fan_base: 'MouseHunt offered this base for free through its Fan Base promotion.',
  // https://www.reddit.com/r/mousehunt/comments/uautj7/
  chocolate_bar_base: 'The Chocolate Shoppe has sold this base during the Spring Egg Hunt.',
  // https://dbgames.info/mousehunt/guide/mousehunt-halloween-2021-event-guide
  cauldron_tier_3_cheese:
    'During Halloween in Gloomy Greenwood, hunt with Bonefort Cheese for Ghost Peppers. Brew 15 Ghost Peppers in a cauldron to make a batch.',
  cauldron_tier_4_cheese:
    'During Halloween in Gloomy Greenwood, hunt with Polter-Geitost for AvocAAAAHdos. Brew 15 in a cauldron to make a batch.',
  // https://www.reddit.com/r/mousehunt/comments/1yhodms/great_winter_hunt_2026/
  seasonal_gift_of_the_day_base:
    'This base has been sold during the Great Winter Hunt. Look for the seasonal version if you missed the original Gift of the Day Base.',
  // https://mousehuntfaq.wordpress.com/trap-analysis-physical-traps/
  jacked_rabbot_weapon:
    'This trap first appeared in the 2023 Spring Egg Hunt. Check the event shops when the hunt returns.',
  // https://www.mousehuntgame.com/newspost.php?news_post_id=1000
  birthday_chocolate_pistachio_cake_base:
    'This base was a reward during MouseHunt’s 18th birthday celebration at the SUPER|brie+ Factory.',
};

// Old chests lack a current MHCT scroll-case relationship. The game names the
// edition on the chest and confirms completion of a map (or list) in the description.
// See https://www.mousehuntgame.com/newspost.php?news_post_id=216 and 705.
export function pastMapSource(item: Pick<GameItem, 'name' | 'description'>): string | undefined {
  const companion = /^Fantastical Folkloric Treasure Chest Vol\. ([123])$/.exec(item.name);
  if (companion && item.description?.includes('solved the riddles of the Folklore Companion Vol. ' + companion[1])) {
    return 'Solve the riddles in Folklore Companion Vol. ' + companion[1] + ' to earn this chest.';
  }
  if (!/^You and your friends have completed [^.]+?(?:treasure map|treasure list)\b/i.test(item.description ?? ''))
    return;
  const match = /^(?:(\d{4}) )?(Rare )?(.+) Treasure Chest(?: \(Season (\d+)\))?$/.exec(item.name);
  if (!match) return;
  const [, year, rare, kind, season] = match;
  const edition = season ? ' in Season ' + season : year ? ' in ' + year : '';
  const task = /treasure list/i.test(item.description ?? '') ? 'list' : 'treasure map';
  return (
    'Hunters earned this ' +
    (rare ? 'rare ' : '') +
    'chest by completing the ' +
    kind +
    ' ' +
    task +
    edition +
    '.' +
    (rare && (season || kind === 'Naughty' || kind === 'Nice') ? ' They used Rare Map Dust before finishing it.' : '')
  );
}

// A few convertibles grant an effect or start an activity instead of opening into items.
// Durations and bonuses are from the descriptions of these specific game items.
export const openingEffects: Record<string, string> = {
  spring_egg_carton_convertible:
    'Open the carton to start an Egg Hunt, then invite friends. Everyone keeps the eggs they find.',
  tome_of_wisdom_black_convertible: 'Reading this tome grants bonus points and progress toward your next title.',
  cursed_skull_convertible:
    'Crushing this skull gives you a week of Spooky Aura. You gain 30% power and a chance to find Wealth Charms and Cursed Gold.',
  jet_stream_crate_convertible:
    'Gain 24 hours of Jet Stream in the Floating Islands. You get 1 extra exploration step, 4 extra Storm Cells from Sky Wardens, and 8 extra from Sky Paragons.',
  kilohertz_processor_convertible: 'Get one hour of Millenniaura, which adds 30% power and 10 luck.',
  dragon_skull_convertible:
    'Crushing this skull gives you five days of Dragon’s Might. You gain 25% power against all mice and an extra 300% against the dragons listed below.',
  chrome_skull_convertible:
    'Crushing this skull gives you five days of Chrome Aura, with 5 extra luck and a chance to find Chrome Charms.',
};
