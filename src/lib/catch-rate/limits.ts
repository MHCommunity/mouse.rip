/**
 * The ranges the setup fields allow, in one place: the fields, the links, the saved calculator entries, and the
 * public calculator all hold a number to the same range. Nothing else is imported here, so a page that only needs
 * a range doesn't load the rest of the estimator with it.
 */

/** The "Enter stats" totals. */
export const STAT_LIMITS = { power: 99_999_999, luck: 9999, attraction: 100 };

/** The "Other bonuses" fields: a power bonus in percent, and luck. */
export const BONUS_LIMITS = { power: { min: -100, max: 10_000 }, luck: { min: -100, max: 1000 } };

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
