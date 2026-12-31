/**
 * Gold per hunt for every place, stage, cheese and charm the catch rate data covers, for one trap:
 *
 *   gold from catches + Marketplace value of the loot − cheese used
 *
 * Catches come from the catch rate engine (attraction × catch rate for each mouse). Loot is each mouse's average
 * drops per catch from MHCT, counting only items in that location's own loot table, so event and site-wide drops
 * stay out. A hunt uses one piece of cheese for each mouse it attracts, caught or not, the same as the Furoma Rift
 * calculator counts it.
 */

import regions from '@/data/locations.json';

import type { Catalog } from './catch-rate/data';
import { estimate, type Setup } from './catch-rate/engine';
import { cheeseChoices, cheeseType, resolveStage, specialCharmsFor, stagesFor } from './catch-rate/options';
import { LOCATION_ALIASES } from './event-locations';

const REGION_OF = new Map(regions.flatMap((region) => region.locations.map((place) => [place.name, region.name])));

/** The region a catch rate location is in, as the locations directory groups them; event areas are 'Events'. */
export function locationRegion(name: string): string {
  return REGION_OF.get(LOCATION_ALIASES[name] ?? name) ?? 'Events';
}

/** The regions in the directory's order, then 'Events'. */
export const REGIONS = [...regions.map((region) => region.name), 'Events'];

/** Each location's mice and what they drop there: [item id, average quantity a catch]. */
export type ProfitLoot = Record<string, Record<string, [number, number][]>>;

/** The loot table as the browser loads it, with the names of the items in it. */
export interface ProfitLootFile {
  loot: ProfitLoot;
  items: Record<number, { name: string; type: string }>;
}

export interface ProfitSpot {
  location: string;
  /** As the stage picker shows it; '-' for none. */
  stage: string;
  cheese: string;
  empowered: boolean;
  /** '-' for no particular charm. */
  charm: string;
}

export interface ProfitResult {
  spot: ProfitSpot;
  /** The setup the numbers were worked out with, for a link to the estimator. */
  setup: Setup;
  /** Mice caught a hunt, 0 to 1. */
  catches: number;
  /** Pieces of cheese a hunt uses. */
  cheese: number;
  gold: number;
  loot: number;
  cheeseCost: number;
  profit: number;
  /** The loot items worth the most a hunt, best first. */
  topLoot: { id: number; gold: number }[];
  /**
   * The spot attracts only one mouse, at a location with other stages: a boss fight or a stage a hunter passes
   * through, which can top the list without being somewhere to stay.
   */
  singleMouse: boolean;
  /** Hunts behind the attraction rates; 0 when the source doesn't publish one. */
  sample: number;
  source: 'mhct' | 'mh-tools';
}

/** Every spot with attraction data, one per location, stage, cheese, and (optionally) charm with its own data. */
export function profitSpots(catalog: Catalog, { charms = false } = {}): ProfitSpot[] {
  const spots: ProfitSpot[] = [];
  for (const { id: location } of catalog.locations) {
    for (const stage of stagesFor(catalog, location)) {
      for (const choice of cheeseChoices(catalog, location, stage)) {
        spots.push({ location, stage, cheese: choice.cheese, empowered: choice.empowered, charm: '-' });
        if (!charms) continue;
        for (const charm of specialCharmsFor(catalog, location, stage, choice.cheese)) {
          if (catalog.charms.has(charm)) {
            spots.push({ location, stage, cheese: choice.cheese, empowered: choice.empowered, charm });
          }
        }
      }
    }
  }
  return spots;
}

/** The trap's setup moved to a spot: its own charm when the spot names one, and the stage the base picks. */
export function setupAt(trap: Setup, spot: ProfitSpot, catalog: Catalog): Setup {
  const charm = spot.charm === '-' ? trap.charm : spot.charm;
  return {
    ...trap,
    location: spot.location,
    stage: resolveStage(catalog, spot.location, spot.stage, trap.base),
    cheese: spot.cheese,
    empowered: spot.empowered,
    charm: trap.manual ? (spot.charm === '-' ? '' : spot.charm) : charm,
  };
}

/** The numbers for one spot, or undefined when the trap can't hunt there or there's no data. */
export function spotProfit(
  catalog: Catalog,
  trap: Setup,
  spot: ProfitSpot,
  {
    loot,
    prices,
    cheeseGold,
  }: {
    loot: ProfitLoot;
    prices?: ReadonlyMap<number, number> | null;
    /** Gold for one piece of a cheese, by its type (Empowered cheeses by their toxic_ type). */
    cheeseGold: (type: string) => number;
  },
): ProfitResult | undefined {
  const setup = setupAt(trap, spot, catalog);
  const result = estimate(setup, catalog);
  if (!result) return undefined;
  // A charm the hunter picked can bring its own population; a spot for no charm only stands for the plain one.
  if (spot.charm === '-' && result.population.charm !== '-' && result.population.charm !== setup.charm) return;
  if (spot.charm !== '-' && result.population.charm !== spot.charm) return;

  const drops = loot[spot.location] ?? {};
  const byItem = new Map<number, number>();
  for (const mouse of result.mice) {
    const perHunt = mouse.catches / 100;
    if (perHunt <= 0) continue;
    for (const [id, perCatch] of drops[mouse.type] ?? []) {
      const price = prices?.get(id);
      if (price) byItem.set(id, (byItem.get(id) ?? 0) + perHunt * perCatch * price);
    }
  }
  const lootGold = [...byItem.values()].reduce((sum, value) => sum + value, 0);
  const cheese = result.overall.attraction / 100;
  const cheeseCost = cheese * cheeseGold(cheeseType(setup));
  const gold = result.perHunt.gold;
  return {
    spot,
    setup,
    catches: result.overall.catches / 100,
    cheese,
    gold,
    loot: lootGold,
    cheeseCost,
    profit: gold + lootGold - cheeseCost,
    topLoot: [...byItem]
      .map(([id, value]) => ({ id, gold: value }))
      .sort((a, b) => b.gold - a.gold)
      .slice(0, 3),
    singleMouse: result.population.mice.length === 1 && stagesFor(catalog, spot.location).length > 1,
    sample: result.population.sample,
    source: result.population.source,
  };
}

/** Every spot's numbers, most profitable first. */
export function rankSpots(
  catalog: Catalog,
  trap: Setup,
  spots: ProfitSpot[],
  context: Parameters<typeof spotProfit>[3],
): ProfitResult[] {
  const results: ProfitResult[] = [];
  // The trap's own charm can have its own data, which its spot in the list then repeats.
  const seen = new Set<string>();
  for (const spot of spots) {
    const result = spotProfit(catalog, trap, spot, context);
    if (!result) continue;
    const key = [
      result.setup.location,
      result.setup.stage,
      result.setup.cheese,
      result.setup.empowered,
      result.spot.charm === '-' ? result.setup.charm : result.spot.charm,
    ].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(result);
  }
  return results.sort((a, b) => b.profit - a.profit);
}
