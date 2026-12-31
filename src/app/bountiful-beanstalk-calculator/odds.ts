import type { Catalog } from '@/lib/catch-rate/data';
import { LAVISH_BEANSTER, LEAPING_LAVISH_BEANSTER } from '@/lib/beanstalk-items';
import { attractionRate, estimate, mouseCatch, trapStats, type Setup } from '@/lib/catch-rate/engine';

import { LOCATION_ID, bossFor, stageFor, type Area, type BossOdds, type Odds } from './calc';

export interface AreaOdds {
  odds: Odds;
  boss: BossOdds;
  /** The area's catch rate on the mice it attracts, 0–1. */
  catchRate: number;
}

/**
 * Catches a hunt in an area with one cheese, and the boss's odds once it shows up, from the catch rate estimator.
 * Undefined until there's a trap, or when nothing has been recorded with this cheese there.
 */
export function areaOdds(catalog: Catalog, setup: Omit<Setup, 'location' | 'stage'>, area: Area): AreaOdds | undefined {
  const full: Setup = { ...setup, location: LOCATION_ID, stage: stageFor(area) };
  // Leaping Lavish attracts the same mice as Lavish Beanster (MHWiki), and MHCT has no sample of it on the Dungeon
  // Floor without a charm, so its attraction falls back to Lavish's.
  const result =
    estimate(full, catalog) ??
    (full.cheese === LEAPING_LAVISH_BEANSTER ? estimate({ ...full, cheese: LAVISH_BEANSTER }, catalog) : undefined);
  const trap = trapStats(full, catalog);
  if (!result || !trap) return undefined;
  const boss = mouseCatch(full, catalog, trap, bossFor(area));
  return {
    odds: { catch: result.overall.catches / 100, attracted: result.overall.attraction / 100 },
    boss: { attraction: attractionRate(full.cheese, trap.attraction), catchRate: boss.catchRate },
    catchRate: result.overall.catchRate,
  };
}
