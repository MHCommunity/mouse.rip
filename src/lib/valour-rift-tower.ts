/**
 * Valour Rift tower layout and run rules, from MHWiki's Valour Rift page (Upgrades, Augmentations, Floors, Floor
 * Cache Rewards, and Fragment and Core of the Eclipse sections).
 *
 * Steps count from 0 at the bottom of floor 1. Each lap is eight floors: seven normal floors of 20 steps on the
 * first lap, 10 more on each lap after, then an Eclipse floor that is a single step. So the first Eclipse is step
 * 140, floor 9 starts at step 141, and the second Eclipse is step 351.
 */

/** The eight floor types in the order they repeat. */
export const FLOOR_TYPES = ['Puppetry', 'Thievery', 'Melee', 'Bard', 'Magic', 'Noble', 'Dusty', 'Eclipse'] as const;
export type FloorType = (typeof FLOOR_TYPES)[number];
export type NormalFloorType = Exclude<FloorType, 'Eclipse'>;
export const NORMAL_FLOOR_TYPES = FLOOR_TYPES.slice(0, 7) as NormalFloorType[];

/** Steps on each normal floor of a lap (0 for floors 1–7). */
export function floorLength(lap: number): number {
  return 20 + 10 * lap;
}

/** The step a lap starts on: each lap before it adds seven floors and its one-step Eclipse. */
export function lapStart(lap: number): number {
  return 141 * lap + 35 * lap * (lap - 1);
}

/** The step of the Eclipse floor that ends a lap. */
export function eclipseStep(lap: number): number {
  return lapStart(lap) + 7 * floorLength(lap);
}

/** The lap a floor belongs to (0 for floors 1–8). */
export function lapOf(floor: number): number {
  return Math.floor((floor - 1) / 8);
}

/** The first step of a floor. */
export function floorStart(floor: number): number {
  const lap = lapOf(floor);
  return lapStart(lap) + ((floor - 1) % 8) * floorLength(lap);
}

/** Steps a floor takes to climb: one for an Eclipse. */
export function stepsOnFloor(floor: number): number {
  return floor % 8 === 0 ? 1 : floorLength(lapOf(floor));
}

/** The floor a step is on. */
export function floorAt(step: number): number {
  // Solve lapStart(lap) <= step for the largest lap, then correct for rounding.
  let lap = Math.max(0, Math.floor((-106 + Math.sqrt(106 * 106 + 140 * step)) / 70));
  while (lap > 0 && lapStart(lap) > step) lap--;
  while (lapStart(lap + 1) <= step) lap++;
  const offset = step - lapStart(lap);
  return 8 * lap + Math.min(7, Math.floor(offset / floorLength(lap))) + 1;
}

export function floorType(floor: number): FloorType {
  return FLOOR_TYPES[(floor - 1) % 8];
}

export function isEclipseFloor(floor: number): boolean {
  return floor % 8 === 0;
}

/** The next Eclipse floor at or above a floor. */
export function nextEclipseFloor(floor: number): number {
  return Math.ceil(floor / 8) * 8;
}

/**
 * Mouse populations change at floors 9, 17, and 25; everything from 25 up shares one. The labels match the catch
 * rate data's stage names.
 */
export const BANDS = ['Floors 1-7', 'Floors 9-15', 'Floors 17-23', 'Floors 25-31+'] as const;
export type Band = (typeof BANDS)[number];

export function bandIndex(floor: number): number {
  return Math.min(BANDS.length - 1, lapOf(floor));
}

/** Upgrade levels and what each gives. Speed is steps per catch, Sync is starting hunts, Siphon is hunts per Eclipse. */
export const MAX_SPEED = 10;
export const MAX_SYNC = 7;
export const MAX_SIPHON = 5;
export const syncHunts = (level: number) => 30 + 10 * level;
export const siphonHunts = (level: number) => 5 * level;

/**
 * Fragments (Shade of the Eclipse) or Cores (The Total Eclipse) the nth Eclipse of a run drops, before Champion's
 * Fire adds one: 2 more each Eclipse through floor 80, then 3 more each from floor 88.
 */
export function eclipseLoot(eclipse: number): number {
  return eclipse <= 10 ? 2 * eclipse - 1 : 19 + 3 * (eclipse - 10);
}

/** Tower Sigils and Tower Secrets in the floor cache for the highest floor reached, floors 1–80 (index 0 is floor 1). */
const CACHE_SIGILS = [
  0, 7, 16, 24, 32, 40, 48, 50, 59, 69, 80, 88, 98, 107, 118, 120, 135, 150, 165, 182, 199, 217, 235, 254, 272, 290,
  308, 325, 342, 357, 372, 386, 399, 410, 421, 430, 439, 446, 453, 459, 464, 469, 473, 477, 480, 482, 485, 487, 489,
  490, 492, 493, 494, 495, 495, 496, 497, 497, 497, 498, 498, 498, 499, 500,
];
const CACHE_SECRETS = [
  0, 0, 0, 0, 0, 0, 0, 0, 8, 10, 11, 13, 14, 16, 17, 17, 20, 22, 24, 26, 28, 31, 33, 33, 37, 40, 43, 45, 48, 51, 54, 54,
  60, 63, 66, 70, 73, 77, 80, 80, 88, 92, 96, 101, 105, 109, 113, 113, 123, 128, 133, 138, 143, 148, 153, 153, 161, 167,
  173, 178, 184, 190, 196, 196, 205, 212, 218, 224, 231, 237, 244, 244, 253, 260, 267, 274, 282, 289, 296, 300,
];

/** The floor cache's sigils and secrets for the highest floor reached; both stop growing by floor 80. */
export function floorCache(floor: number): { sigils: number; secrets: number } {
  const at = (table: number[]) => table[Math.min(table.length, Math.max(1, floor)) - 1];
  return { sigils: at(CACHE_SIGILS), secrets: at(CACHE_SECRETS) };
}
