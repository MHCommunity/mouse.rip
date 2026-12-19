interface FloorGroup {
  name: string;
  floors: number[];
}

export const FLOOR_ORDER: FloorGroup[] = [
  { name: 'Puppetry', floors: [1, 9, 17] },
  { name: 'Thievery', floors: [2, 10, 18] },
  { name: 'Melee', floors: [3, 11, 19] },
  { name: 'Bard', floors: [4, 12, 20] },
  { name: 'Magic', floors: [5, 13, 21] },
  { name: 'Noble', floors: [6, 14, 22] },
  { name: 'Dusty', floors: [7, 15, 23] },
  { name: 'Eclipse', floors: [8, 16, 24] },
];

// Leave room for the last floor shown, three full cycles from the one entered.
/** Nobody climbs past a seven-digit floor, and a longer number breaks the headline across two lines. */
export const MAX_DIGITS = 7;
export const LAST_START = Number.MAX_SAFE_INTEGER - (3 * FLOOR_ORDER.length - 1);

/** Rotate the cycle so the entered floor's type comes first. */
export function reorderFloors(floorNum: number): FloorGroup[] {
  if (!floorNum || isNaN(floorNum) || floorNum < 1) {
    return FLOOR_ORDER;
  }
  const index = (floorNum - 1) % FLOOR_ORDER.length;
  return [...FLOOR_ORDER.slice(index), ...FLOOR_ORDER.slice(0, index)];
}
