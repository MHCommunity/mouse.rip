/**
 * Where a trap earns the most wisdom: every hunt the catch rate data has at the locations a hunter can travel to,
 * ranked by the wisdom one hunt earns on average.
 */

import { measuredFirst } from './attraction';
import type { Catalog, Population } from '@/lib/catch-rate/data';
import { attractionRate, mouseCatch, trapStats } from '@/lib/catch-rate/engine';
import { stagesFor } from '@/lib/catch-rate/options';
import { pickerStage, resolveStage } from '@/lib/catch-rate/stages';
import { setupAt, type HunterTrap } from '@/lib/hunter-trap';

/** A location the ranking can suggest, by the catch rate data's id. */
export interface WisdomPlace {
  id: string;
  name: string;
  /** The site's location page. */
  href?: string;
  /** The title needed to travel there. Undefined only for unrestricted places. */
  rank?: string;
}

export interface WisdomSpot {
  place: WisdomPlace;
  /** '-' when the location has no stages. */
  stage: string;
  cheese: string;
  cheeseName: string;
  /** The charm the hunt data is for, or '' for none in particular. */
  charm: string;
  charmName: string;
  /** Average wisdom one hunt earns from catches. */
  wisdom: number;
  /** Share of hunts that catch a mouse, 0–1. */
  catches: number;
  /** Hunts behind the attraction rates; 0 when the source doesn't say. */
  sample: number;
  /**
   * The hunt attracts only one mouse, at a location with other stages: a boss fight or a stage a hunter has to make
   * progress to reach, which can top the list without being somewhere to stay. Left out unless asked for.
   */
  singleMouse: boolean;
}

/** Hunts with fewer recorded hunts than this are left out. */
export const MIN_SAMPLE = 250;

/**
 * Average wisdom per hunt: the sum over the mice of attraction × catch rate × wisdom. Attraction is the share of
 * hunts that attract the mouse (0–1) and the catch rate the share of those it's caught (0–1).
 */
export function expectedWisdom(mice: { attraction: number; catchRate: number; wisdom: number }[]): number {
  return mice.reduce((sum, mouse) => sum + mouse.attraction * mouse.catchRate * mouse.wisdom, 0);
}

/** Hunts to earn `needed` wisdom at `perHunt` a hunt, or undefined when the hunt earns none. */
export function huntsFor(needed: number, perHunt: number): number | undefined {
  if (!(perHunt > 0)) return undefined;
  return Math.ceil(needed / perHunt);
}

/** The places open at a title: ranked ones at or below it, including open event areas. `titles` are ids in order. */
export function openPlaces(places: WisdomPlace[], titles: string[], current: string): WisdomPlace[] {
  const at = titles.indexOf(current);
  return places.filter((place) => {
    if (place.rank === undefined) return true;
    const needs = titles.indexOf(place.rank);
    return needs !== -1 && needs <= at;
  });
}

/** A population's average wisdom, catches per hunt, and whether it counts for this trap at all. */
function scorePopulation(catalog: Catalog, trap: HunterTrap, population: Population) {
  const setup = setupAt(trap, {
    location: population.location,
    stage: population.stage,
    cheese: population.cheese,
    charm: population.charm === '-' ? '' : population.charm,
  });
  const stats = trapStats(setup, catalog);
  if (!stats) return undefined;
  const attracts = attractionRate(population.cheese, stats.attraction);
  let catches = 0;
  const mice = population.mice.map(({ type, rate }) => {
    // Population rates are percents of the hunts that attract a mouse.
    const attraction = (rate / 100) * attracts;
    const { catchRate } = mouseCatch(setup, catalog, stats, type);
    catches += attraction * catchRate;
    return { attraction, catchRate, wisdom: catalog.mice.get(type)?.wisdom ?? 0 };
  });
  return { wisdom: expectedWisdom(mice), catches };
}

/**
 * The best hunt at each place for this trap, best first. A place's hunts with a charm only count when the trap has
 * that charm, and replace the hunt without one. Iceberg stages count for the base the trap has. Stages with only one
 * mouse, such as bosses, count only with `bosses`.
 */
export function wisdomSpots(
  catalog: Catalog,
  trap: HunterTrap,
  places: WisdomPlace[],
  { bosses = false }: { bosses?: boolean } = {},
): WisdomSpot[] {
  const byId = new Map(places.map((place) => [place.id, place]));
  // One population per hunt: the trap's charm when it has its own data, otherwise no particular charm.
  const hunts = new Map<string, Population>();
  const resolved = new Map<string, string>();
  for (const population of catalog.populations) {
    if (!byId.has(population.location)) continue;
    if (population.charm !== '-' && population.charm !== trap.charm) continue;
    // A handful of hunts can put a rare boss at the top by chance.
    if (population.sample > 0 && population.sample < MIN_SAMPLE) continue;
    if (!trap.manual) {
      const picked = pickerStage(population.stage);
      const key = population.location + '|' + picked;
      let stage = resolved.get(key);
      if (stage === undefined) {
        stage = resolveStage(catalog, population.location, picked, trap.base);
        resolved.set(key, stage);
      }
      if (stage !== population.stage) continue;
    }
    const key = [population.location, population.stage, population.cheese].join('|');
    const current = hunts.get(key);
    if (!current || population.charm !== '-') hunts.set(key, population);
  }

  const best = new Map<string, WisdomSpot>();
  const staged = new Map<string, boolean>();
  for (const population of hunts.values()) {
    let hasStages = staged.get(population.location);
    if (hasStages === undefined) {
      hasStages = stagesFor(catalog, population.location).length > 1;
      staged.set(population.location, hasStages);
    }
    const singleMouse = population.mice.length === 1 && hasStages;
    if (singleMouse && !bosses) continue;
    const score = scorePopulation(catalog, trap, population);
    if (!score || score.wisdom <= 0) continue;
    const top = best.get(population.location);
    if (top && (measuredFirst(top, population) || score.wisdom - top.wisdom) <= 0) continue;
    best.set(population.location, {
      place: byId.get(population.location)!,
      stage: population.stage,
      cheese: population.cheese,
      cheeseName: catalog.cheeseName.get(population.cheese) ?? population.cheese,
      charm: population.charm === '-' ? '' : population.charm,
      charmName: population.charm === '-' ? '' : (catalog.charms.get(population.charm)?.name ?? population.charm),
      wisdom: score.wisdom,
      catches: score.catches,
      sample: population.sample,
      singleMouse,
    });
  }
  return [...best.values()].sort(
    (a, b) => measuredFirst(a, b) || b.wisdom - a.wisdom || a.place.name.localeCompare(b.place.name),
  );
}
