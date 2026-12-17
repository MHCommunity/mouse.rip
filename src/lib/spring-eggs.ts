import records from '@/data/spring-egg-hunt.json';

// MHCT nightly archive, 2026-12-15. Match the loot ID and name, and check membership in drops_seh_*.
// Keep locations with 5+ successful hunts in the most recent qualifying year. Only attribute an egg to
// a mouse if every observed catch across all years agrees. These records never enter the rate tables.
export type EggRecord = {
  type: string;
  name?: string;
  areas: string[];
  year?: number;
  mouse?: { type: string; name: string };
  instruction?: string;
};

// The Spring Egg Hunt helper in MouseHunt Improved documents conditions a hunt log can't establish.
// Use the game's item keys, especially for the retired eggs that share a name with a newer one.
const conditions: Record<string, string> = {
  century: 'Collect 100 silver crowns, then open King’s Crowns on your Hunter Profile.',
  explorers: 'Open Travel with at least 15 map pieces.',
  freshly_painted: 'Open Game Settings.',
  larry: 'Read Larry’s tip at camp.',
  market_mogul: 'Visit the Marketplace.',
  newspost: 'Read a post in the Gnawnia News.',
  teamwork: 'Join a tournament or board a train.',
  workshop: 'Visit the Workshop in the Floating Islands.',
  century_of_luck: 'Equip a setup with at least 100 luck.',
  lucky: 'Catch any mouse.',
  over_9000: 'Equip a setup with at least 9,001 power.',
  treasure_clue: 'Collect a treasure map clue from a mouse.',
  bottled_wind: 'Activate Bottled Wind before hunting in the Floating Islands.',
  chummy: 'Hunt with Chum active.',
  enerchi: 'Hunt with an Enerchi Charm armed.',
  glowing_oil: 'Hunt with Lantern Oil lit in the Labyrinth.',
  queso_wild_tonic: 'Hunt with Wild Tonic active.',
  deep_sea: 'Dive past 50,000 metres in the Sunken City.',
  rain: 'Fill the Rain meter at Moussu Picchu.',
  stealthy: 'Equip a setup with at least 100 stealth.',
  storm: 'Catch a mouse with Lightning Aura active or with both Rain and Wind at 100% in Moussu Picchu.',
  wind: 'Fill the Wind meter at Moussu Picchu.',
  wordy: 'Finish an encyclopedia in the Table of Contents and claim your writing rewards.',
  sky_conqueror: 'Clear 40 steps on a Low or High Altitude island in the Floating Islands.',
  sky_explorer: 'Clear 40 steps on any island or vault in the Floating Islands.',
  sky_gem: 'Hunt on a Floating Island with at least two Sky Glass tiles.',
  sky_ore: 'Hunt on a Floating Island with at least two Sky Ore tiles.',
};
for (const tile of ['Ancient Jade', 'Empyrean Seal', 'Loot Cache', 'Sky Pirate Den']) {
  const key = tile.replace(' Den', '').toLowerCase().replaceAll(' ', '_');
  conditions[key] = 'In the Floating Islands, look for the ' + tile + ' tile and hunt on that island.';
}
for (const tile of ['Cloudstone Bangle', 'Enchanted Wing', 'Sky Sprocket', 'Skysoft Silk']) {
  conditions[tile.toLowerCase().replaceAll(' ', '_')] =
    'In the Floating Islands, catch a Paragon on an island with the ' + tile + ' tile.';
}
for (const floor of ['Puppet', 'Thief', 'Melee', 'Bard', 'Magic', 'Noble', 'Dusty']) {
  conditions[floor.toLowerCase().replace('dusty', 'dust') + '_floor'] =
    'Catch a mouse on a ' + floor + ' floor in the Valour Rift.';
}
for (const [key, boost] of Object.entries({ secret: 'Secret Research', sigil: 'Sigil Hunter', siphon: 'Siphon' })) {
  conditions['tower_' + key] = 'Catch a Champion in the Valour Rift with ' + boost + ' active.';
}
for (const district of ['Fealty', 'Scholar', 'Tech', 'Treasury']) {
  conditions['zokor_' + district.toLowerCase()] = 'Catch a mouse in a ' + district + ' district in Zokor.';
}

const eggs: EggRecord[] = [
  ...records,
  ...Object.entries(conditions).map(([key, instruction]) => ({
    type: key + '_egg_convertible',
    instruction,
    areas: [],
  })),
  { type: 'm400_egg_convertible', name: 'M400 Egg', mouse: { name: 'M400', type: 'm400' }, areas: [] },
  {
    type: 'relic_hunter_egg_convertible',
    name: 'Relic Hunter Egg',
    mouse: { name: 'Relic Hunter Mouse', type: 'relic_hunter' },
    areas: [],
  },
  // The item description distinguishes this from the standard Eggsweeper board.
  { type: 'magical_eggsweeper_convertible', instruction: 'Play the deluxe version of Eggsweeper.', areas: [] },
];
export const springEggs = new Map(eggs.map((egg) => [egg.type, egg]));
export const eggsByMouse = new Map(eggs.flatMap((egg) => (egg.mouse ? [[egg.mouse.type, egg] as const] : [])));
