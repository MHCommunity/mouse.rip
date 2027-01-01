export { BONUS_LIMITS } from '../catch-rate/limits';

/** The "Enter stats" totals. */
export const STAT_LIMITS = { power: 99_999_999, luck: 9999, attraction: 100 };

/** Upper bounds for the location and item details, by URL parameter. Each starts at 0. */
export const EXTRA_LIMITS = {
  battery: 10,
  ballista: 3,
  cannon: 3,
  meteor: 100,
  amp: 175,
  salt: 50,
  zokor_width: 100,
  umbra: 200,
  golem_charge: 100,
  acolytes: 99,
};
