// Bountiful Beanstalk planner: what one Beanstalk zone or one Castle in the Clouds run costs and brings in, and how
// many it takes to reach a goal or a Tall Vine.
//
// The rules are MHWiki's "Bountiful Beanstalk" page (December 2026):
//
// - A Beanstalk zone is 20 hunts. The 20th meets Vinneus Stalkhome, who stays until caught. Each catch drops Magic
//   Beans equal to the zone's multiplier (Standard 1, Super 2, Extreme 4, Ultimate 8), doubled by Condensed
//   Creativity. Vinneus also drops 20 Magic Beans and 1 Fabled Fertilizer.
// - A castle room is 20 hunts, or 4 with Leaping Lavish Beanster (5 steps a hunt, landing on the next room's first
//   step). Each catch drops one of the room's item times the loot multiplier: room quality (1, 2, 4, 8) × cheese
//   (Gouda and other standard cheese 1, Beanster 2, Lavish and Leaping Lavish 4, Royal 16) × Golden Goose Feather (2,
//   or 4 with the Golden Quill) × Condensed Creativity (2) × the Giant Chase (2).
// - The noise a catch makes is the loot multiplier the HUD shows. A miss makes the part that applies whether or not
//   a mouse is caught: room quality × feather, and Leaping Lavish's 4.
// - At the end of a room with a full noise meter, the giant wakes. The chase is 20 hunts, and the 20th meets the giant,
//   who stays until caught. Golden Harp Strings move the meter by 1 noise each.
//
// MHCT's drop records bear out one item per catch times the multiplier: Gouda in a Standard room drops 1, Royal
// Beanster at least 16, and the most a Royal catch has dropped is 1,024 (128 × 2 × 4). They leave out the extra
// loot Condensed Creativity adds, which the game puts in a separate journal entry, so the random giant loot below is
// MHCT's and the rest follows the rules above.
//
// Everything is an average: noise, rooms, and loot come from the expected catches a hunt, so a run with bad luck
// takes another room and one with good luck takes one fewer.

import {
  ANCIENT_RELIC,
  BEANSTER,
  CONDENSED_CREATIVITY,
  FABLED_FERTILIZER,
  GIANTS_GOLDEN_KEY,
  GOLDEN_GOOSE,
  GOLDEN_GOOSE_EGG,
  GOLDEN_GOOSE_FEATHER,
  GOLDEN_HARP_STRING,
  LAVISH_BEANSTER,
  LAVISH_LAPIS_BEAN,
  LEAPING_LAVISH_BEANSTER,
  MAGIC_BEAN,
  MAGIC_ESSENCE,
  ROYAL_BEANSTER,
  ROYAL_RUBY_BEAN,
} from '@/lib/beanstalk-items';

export const LOCATION_ID = 'bountiful_beanstalk';

export type Area = 'beanstalk' | 'dungeon' | 'ballroom' | 'great_hall';
export type Floor = Exclude<Area, 'beanstalk'>;
export const AREAS: readonly Area[] = ['beanstalk', 'dungeon', 'ballroom', 'great_hall'];
export const FLOORS: readonly Floor[] = ['dungeon', 'ballroom', 'great_hall'];

export type Quality = 'standard' | 'super' | 'extreme' | 'ultimate';
export const QUALITIES: readonly Quality[] = ['standard', 'super', 'extreme', 'ultimate'];
export const QUALITY_MULTIPLIER: Record<Quality, number> = { standard: 1, super: 2, extreme: 4, ultimate: 8 };

export type RoomType = 'magic' | 'lapis' | 'ruby' | 'harp' | 'egg' | 'mystery';
/** The item each room type drops. A Mystery room drops any of the five. */
export const ROOM_ITEM: Record<Exclude<RoomType, 'mystery'>, string> = {
  magic: MAGIC_BEAN,
  lapis: LAVISH_LAPIS_BEAN,
  ruby: ROYAL_RUBY_BEAN,
  harp: GOLDEN_HARP_STRING,
  egg: GOLDEN_GOOSE_EGG,
};
export const ROOM_ITEMS = Object.values(ROOM_ITEM);

export type Feather = 'none' | 'feather' | 'quill';
export const FEATHER_MULTIPLIER: Record<Feather, number> = { none: 1, feather: 2, quill: 4 };

/** Hunts in a Beanstalk zone, a castle room, and a Giant Chase, counting the boss's first hunt. */
export const ZONE_HUNTS = 20;
export const ROOM_STEPS = 20;
export const CHASE_HUNTS = 20;
/** Leaping Lavish Beanster moves this many steps a hunt, except in a Giant Chase. */
export const LEAP_STEPS = 5;

export interface FloorRules {
  /** The stage in the catch rate data and MHCT. */
  stage: string;
  vine: 'Short' | 'Medium' | 'Tall';
  vineCost: number;
  maxNoise: number;
  giant: string;
  rooms: RoomType[];
  /** What the giant always drops, from MHWiki's loot tables (MHCT has the same amounts). */
  giantLoot: Record<string, number>;
}

export const FLOOR_RULES: Record<Floor, FloorRules> = {
  dungeon: {
    stage: 'Dungeon',
    vine: 'Short',
    vineCost: 1,
    maxNoise: 200,
    giant: 'dungeon_master',
    rooms: ['magic', 'lapis', 'mystery'],
    giantLoot: { [MAGIC_BEAN]: 20, [FABLED_FERTILIZER]: 5 },
  },
  ballroom: {
    stage: 'Ballroom',
    vine: 'Medium',
    vineCost: 12,
    maxNoise: 400,
    giant: 'malevolent_maestro',
    rooms: ['ruby', 'harp', 'mystery'],
    giantLoot: { [MAGIC_BEAN]: 40, [FABLED_FERTILIZER]: 20 },
  },
  great_hall: {
    stage: 'Great Hall',
    vine: 'Tall',
    vineCost: 100,
    maxNoise: 300,
    giant: 'mythical_giant_king',
    rooms: ['egg'],
    // The King's Fabled Fertilizer (none to 30, in fives) is random, so it comes from MHCT with the other extras.
    giantLoot: {
      [GOLDEN_GOOSE_EGG]: 1000,
      [MAGIC_BEAN]: 100,
      [LAVISH_LAPIS_BEAN]: 100,
      [ROYAL_RUBY_BEAN]: 100,
      [GOLDEN_HARP_STRING]: 100,
      [ANCIENT_RELIC]: 1,
    },
  },
};

export const BEANSTALK_STAGE = 'Beanstalk';
export const BEANSTALK_BOSS_STAGE = 'Beanstalk Boss';
export const VINNEUS = 'vinneus_stalkhome';
export const VINNEUS_LOOT: Record<string, number> = { [MAGIC_BEAN]: 20, [FABLED_FERTILIZER]: 1 };
export const TALL_VINE_COST = FLOOR_RULES.great_hall.vineCost;

/** The castle cheeses' loot multipliers. Any other cheese counts as standard cheese (1). */
export const CHEESE_MULTIPLIER: Record<string, number> = {
  [BEANSTER]: 2,
  [LAVISH_BEANSTER]: 4,
  [LEAPING_LAVISH_BEANSTER]: 4,
  [ROYAL_BEANSTER]: 16,
};

export const cheeseMultiplier = (cheese: string) => CHEESE_MULTIPLIER[cheese] ?? 1;
export const leaps = (cheese: string) => cheese === LEAPING_LAVISH_BEANSTER;

/** What one hunt does, as shares of all hunts. */
export interface Odds {
  /** Catches a hunt. */
  catch: number;
  /** Mice attracted a hunt: the pieces of cheese a hunt uses. */
  attracted: number;
}

/** The boss's own odds: how often a hunt attracts it, and how often an attracted boss is caught. */
export interface BossOdds {
  attraction: number;
  catchRate: number;
}

export type Loot = Record<string, number>;

/** Loot per catch MHCT has recorded on top of the room loot: Ancient Relics, Condensed Creativity, and the like. */
export interface Extras {
  /** Each regular catch, by cheese. */
  mice: Record<string, Loot>;
  /** Each boss catch. Pooled over every cheese, since the boss's random loot doesn't depend on it. */
  boss: Loot;
}

/** Share of a Mystery room's drops that are each item, from MHCT. */
export type MysteryShares = Loot;

export interface Settings {
  quality: Quality;
  cheese: string;
  condensedCreativity: boolean;
  feather: Feather;
}

/** The loot multiplier on a catch, before the Giant Chase. */
export function lootMultiplier({ quality, cheese, condensedCreativity, feather }: Settings): number {
  return (
    QUALITY_MULTIPLIER[quality] * cheeseMultiplier(cheese) * FEATHER_MULTIPLIER[feather] * (condensedCreativity ? 2 : 1)
  );
}

/** Noise a catch and a miss make in a room. */
export function noise(settings: Settings): { catch: number; miss: number } {
  const always = QUALITY_MULTIPLIER[settings.quality] * FEATHER_MULTIPLIER[settings.feather];
  return { catch: lootMultiplier(settings), miss: always * (leaps(settings.cheese) ? 4 : 1) };
}

export function noisePerHunt(odds: Odds, settings: Settings): number {
  const made = noise(settings);
  const caught = Math.min(1, Math.max(0, odds.catch));
  return caught * made.catch + (1 - caught) * made.miss;
}

export const huntsPerRoom = (cheese: string) => (leaps(cheese) ? ROOM_STEPS / LEAP_STEPS : ROOM_STEPS);

/** Rooms it takes for the meter to fill on its own: the first room that ends at or past the floor's maximum. */
export function naturalRooms(noiseInRoom: number, maxNoise: number): number {
  if (!(noiseInRoom > 0)) return Infinity;
  return Math.max(1, Math.ceil(maxNoise / noiseInRoom - 1e-9));
}

/**
 * Golden Harp Strings it takes to wake the giant at the end of room `rooms`: playing softly to keep the meter below
 * the maximum before then, or loudly to fill it sooner.
 */
export function harpStrings(rooms: number, noiseInRoom: number, maxNoise: number): { down: number; up: number } {
  const before = (rooms - 1) * noiseInRoom;
  const down = Math.max(0, before - (maxNoise - 1));
  const atEnd = before - down + noiseInRoom;
  return { down, up: Math.max(0, maxNoise - atEnd) };
}

/** Expected hunts until the boss is caught, counting the hunt it first appears. Infinite if it can't be caught. */
export function bossHunts(boss: BossOdds): number {
  const perHunt = boss.attraction * boss.catchRate;
  return perHunt > 0 ? 1 / perHunt : Infinity;
}

const add = (loot: Loot, item: string, amount: number) => {
  if (amount !== 0) loot[item] = (loot[item] ?? 0) + amount;
};

const addAll = (loot: Loot, from: Loot, times: number) => {
  for (const [item, amount] of Object.entries(from)) add(loot, item, amount * times);
};

/** Room loot for `units` items' worth of drops: one item, or a Mystery room's spread. */
function roomLoot(loot: Loot, room: RoomType, units: number, mystery: MysteryShares) {
  if (room === 'mystery') {
    const total = Object.values(mystery).reduce((sum, share) => sum + share, 0);
    if (total > 0) for (const [item, share] of Object.entries(mystery)) add(loot, item, (units * share) / total);
    return;
  }
  add(loot, ROOM_ITEM[room], units);
}

export interface Run {
  /** Rooms before the giant wakes. 0 on the Beanstalk. */
  rooms: number;
  /** Rooms the meter takes to fill without Golden Harp Strings. */
  naturalRooms: number;
  /** Golden Harp Strings played to wake the giant after `rooms` rooms. */
  harp: { down: number; up: number };
  noisePerHunt: number;
  /** Hunts in rooms (castle) or before Vinneus (Beanstalk), in the chase before the giant, and with the boss. */
  hunts: { rooms: number; chase: number; boss: number; total: number };
  catches: number;
  /** Pieces of cheese, as an average. */
  cheese: number;
  /** Everything the run drops. */
  loot: Loot;
  /** Fabled Fertilizer the vine costs. */
  vineCost: number;
}

export interface CastleInput extends Settings {
  floor: Floor;
  room: RoomType;
  /** Rooms before waking the giant; 0 or less to let the meter fill on its own. */
  rooms: number;
  odds: Odds;
  boss: BossOdds;
  extras: Extras;
  mystery: MysteryShares;
}

/** One trip up a vine: rooms until the giant wakes, the chase, and the giant. */
export function castleRun(input: CastleInput): Run {
  const rules = FLOOR_RULES[input.floor];
  const perHunt = noisePerHunt(input.odds, input);
  const roomHunts = huntsPerRoom(input.cheese);
  const inRoom = perHunt * roomHunts;
  const natural = naturalRooms(inRoom, rules.maxNoise);
  const rooms = input.rooms > 0 ? Math.round(input.rooms) : natural;
  const harp = Number.isFinite(rooms) ? harpStrings(rooms, inRoom, rules.maxNoise) : { down: 0, up: 0 };

  const giant = bossHunts(input.boss);
  const hunts = { rooms: rooms * roomHunts, chase: CHASE_HUNTS - 1, boss: giant, total: 0 };
  hunts.total = hunts.rooms + hunts.chase + hunts.boss;

  const catches = { rooms: hunts.rooms * input.odds.catch, chase: hunts.chase * input.odds.catch };
  const multiplier = lootMultiplier(input);
  const loot: Loot = {};
  // Chase catches and the giant drop the room's loot at twice the multiplier.
  roomLoot(loot, input.room, multiplier * (catches.rooms + 2 * catches.chase + 2), input.mystery);
  addAll(loot, input.extras.mice[input.cheese] ?? {}, catches.rooms + catches.chase);
  addAll(loot, rules.giantLoot, 1);
  addAll(loot, input.extras.boss, 1);

  return {
    rooms,
    naturalRooms: natural,
    harp,
    noisePerHunt: perHunt,
    hunts,
    catches: catches.rooms + catches.chase + 1,
    // Each hunt that attracts a mouse uses a piece; the giant's hunts use one each time it's attracted.
    cheese:
      (hunts.rooms + hunts.chase) * input.odds.attracted + (input.boss.catchRate > 0 ? 1 / input.boss.catchRate : 0),
    loot,
    vineCost: rules.vineCost,
  };
}

export interface ZoneInput {
  quality: Quality;
  cheese: string;
  condensedCreativity: boolean;
  odds: Odds;
  boss: BossOdds;
  extras: Extras;
}

/** One Beanstalk zone: 19 hunts, then Vinneus Stalkhome. */
export function beanstalkZone(input: ZoneInput): Run {
  const before = ZONE_HUNTS - 1;
  const vinneus = bossHunts(input.boss);
  const multiplier = QUALITY_MULTIPLIER[input.quality] * (input.condensedCreativity ? 2 : 1);
  const catches = before * input.odds.catch;
  const loot: Loot = {};
  // Vinneus drops the zone's beans like any other catch, on top of his own 20.
  add(loot, MAGIC_BEAN, multiplier * (catches + 1));
  addAll(loot, input.extras.mice[input.cheese] ?? {}, catches);
  addAll(loot, VINNEUS_LOOT, 1);
  addAll(loot, input.extras.boss, 1);
  return {
    rooms: 0,
    naturalRooms: 0,
    harp: { down: 0, up: 0 },
    noisePerHunt: 0,
    hunts: { rooms: before, chase: 0, boss: vinneus, total: before + vinneus },
    catches: catches + 1,
    cheese: before * input.odds.attracted + (input.boss.catchRate > 0 ? 1 / input.boss.catchRate : 0),
    loot,
    vineCost: 0,
  };
}

/** A shop recipe: the gold and items one purchase costs, and the pieces it gives. */
export interface Recipe {
  gold: number;
  items: Record<string, number>;
  pieces: number;
}

/** Each cheese's recipes: the plain one, and the Magic Essence one when there is one. */
export type Recipes = Record<string, { plain?: Recipe; essence?: Recipe }>;

/**
 * What `pieces` of `cheese` cost in gold and the area's own resources, crafting every Beanster cheese it takes from
 * beans. A cheese the shop doesn't sell costs nothing here, since it's bought or crafted elsewhere.
 */
export function cheeseCost(cheese: string, pieces: number, recipes: Recipes, essence: boolean): Loot {
  const cost: Loot = {};
  const walk = (type: string, count: number, depth: number) => {
    const options = recipes[type];
    const recipe = (essence && options?.essence) || options?.plain;
    if (!recipe || depth > 5) return;
    const crafts = count / recipe.pieces;
    add(cost, 'gold', recipe.gold * crafts);
    for (const [item, quantity] of Object.entries(recipe.items)) {
      if (recipes[item]) walk(item, quantity * crafts, depth + 1);
      else add(cost, item, quantity * crafts);
    }
  };
  walk(cheese, pieces, 0);
  return cost;
}

/** What a run leaves you with: loot, less the cheese it burns and the vine. */
export function netLoot(run: Run, cost: Loot): Loot {
  const net: Loot = { ...run.loot };
  for (const [item, amount] of Object.entries(cost)) if (item !== 'gold') add(net, item, -amount);
  add(net, FABLED_FERTILIZER, -run.vineCost);
  return net;
}

export type Progress =
  | { runs: 0; hunts: 0; done: true }
  | { runs: number; hunts: number; done: false }
  | { runs: undefined; hunts: undefined; done: false; stalled: true };

/** Whole runs to collect `wanted` of an item, given what you have and what a run nets. */
export function runsFor(wanted: number, have: number, perRun: number, huntsPerRun: number): Progress {
  const short = Math.max(0, wanted - Math.max(0, have));
  if (short <= 0) return { runs: 0, hunts: 0, done: true };
  if (!(perRun > 0) || !Number.isFinite(huntsPerRun)) {
    return { runs: undefined, hunts: undefined, done: false, stalled: true };
  }
  const runs = Math.ceil(short / perRun - 1e-9);
  return { runs, hunts: runs * huntsPerRun, done: false };
}

/** The items a goal can be. */
export const GOAL_ITEMS = [
  MAGIC_BEAN,
  LAVISH_LAPIS_BEAN,
  ROYAL_RUBY_BEAN,
  GOLDEN_HARP_STRING,
  GOLDEN_GOOSE_EGG,
  FABLED_FERTILIZER,
] as const;

/** Rows for the loot table, in a fixed order. */
export const LOOT_ORDER = [
  MAGIC_BEAN,
  LAVISH_LAPIS_BEAN,
  ROYAL_RUBY_BEAN,
  GOLDEN_HARP_STRING,
  GOLDEN_GOOSE_EGG,
  FABLED_FERTILIZER,
  CONDENSED_CREATIVITY,
  GOLDEN_GOOSE_FEATHER,
  GIANTS_GOLDEN_KEY,
  GOLDEN_GOOSE,
  ANCIENT_RELIC,
  MAGIC_ESSENCE,
] as const;

export const AREA_NAME: Record<Area, string> = {
  beanstalk: 'Beanstalk',
  dungeon: 'Dungeon Floor',
  ballroom: 'Ballroom Floor',
  great_hall: 'Great Hall Floor',
};

export const QUALITY_NAME: Record<Quality, string> = {
  standard: 'Standard',
  super: 'Super',
  extreme: 'Extreme',
  ultimate: 'Ultimate',
};

export const ROOM_NAME: Record<RoomType, string> = {
  magic: 'Magic Bean',
  lapis: 'Lavish Lapis Bean',
  ruby: 'Royal Ruby Bean',
  harp: 'Golden Harp String',
  egg: 'Golden Goose Egg',
  mystery: 'Mystery',
};

/** The stage in the catch rate data for an area's mice. */
export const stageFor = (area: Area) => (area === 'beanstalk' ? BEANSTALK_STAGE : FLOOR_RULES[area].stage);
/** The area's boss. */
export const bossFor = (area: Area) => (area === 'beanstalk' ? VINNEUS : FLOOR_RULES[area].giant);
/** The room type a floor uses for `room`: the one asked for when the floor has it, otherwise its first. */
export const roomFor = (area: Area, room: RoomType): RoomType =>
  area === 'beanstalk' ? room : FLOOR_RULES[area].rooms.includes(room) ? room : FLOOR_RULES[area].rooms[0];

export interface AreaLoot {
  extras: Record<Area, Extras>;
  mystery: Partial<Record<Area, MysteryShares>>;
}

export interface PlanInput extends Settings {
  area: Area;
  room: RoomType;
  /** Rooms before waking the giant; 0 to let the meter fill on its own. */
  rooms: number;
  /** Craft Beanster cheeses with Magic Essence. */
  essence: boolean;
  odds: Odds;
  boss: BossOdds;
  loot: AreaLoot;
  recipes: Recipes;
}

export interface Plan {
  run: Run;
  /** What the run's cheese costs to craft, with gold under `gold`. */
  cost: Loot;
  /** Loot less the cheese and vine. */
  net: Loot;
}

/** One zone or castle run, what its cheese costs, and what it leaves you with. */
export function planRun(input: PlanInput): Plan {
  const run =
    input.area === 'beanstalk'
      ? beanstalkZone({ ...input, extras: input.loot.extras.beanstalk })
      : castleRun({
          ...input,
          floor: input.area,
          room: roomFor(input.area, input.room),
          extras: input.loot.extras[input.area],
          mystery: input.loot.mystery[input.area] ?? {},
        });
  const cost = cheeseCost(input.cheese, run.cheese, input.recipes, input.essence);
  return { run, cost, net: netLoot(run, cost) };
}

export interface VineRoute {
  area: Area;
  /** Fabled Fertilizer a run nets, after its own vine. */
  perRun: number;
  huntsPerRun: number;
  progress: Progress;
}

/** Runs of each route to collect a Tall Vine's Fabled Fertilizer. */
export function tallVineRoutes(have: number, plans: { area: Area; plan: Plan }[]): VineRoute[] {
  return plans.map(({ area, plan }) => {
    const perRun = plan.net[FABLED_FERTILIZER] ?? 0;
    return {
      area,
      perRun,
      huntsPerRun: plan.run.hunts.total,
      progress: runsFor(TALL_VINE_COST, have, perRun, plan.run.hunts.total),
    };
  });
}
