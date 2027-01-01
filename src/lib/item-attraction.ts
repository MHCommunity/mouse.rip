import { attractionQuality, charmAffectsAttraction } from './attraction';
import type { Catalog, Population } from './catch-rate/data';
import { isOpenNow } from './event-locations';
import { estimatorLinkFor } from './hunt-setup/options';

/** Where a cheese or charm brings a mouse in, in the units the attraction tables use. */
export interface AttractionSpot {
  location: string;
  /** The location's name, as the attraction tables and LocationCell know it. */
  locationName: string;
  /** Null for a location with no stages. */
  stage: string | null;
  cheese: string;
  cheeseName: string;
  /** The charm the sample was taken with, when it changes attraction; null otherwise. */
  charm: string | null;
  charmName: string | null;
  /** The charm the sample was taken with, named or not, so the estimator can reproduce it. */
  sampleCharmName: string | null;
  /** Attraction rate in hundredths of a percent, like MHCT's (`formatAttractionRate`). */
  rate: number;
  /** For a charm: the same setup's rate without it (0 when the mouse never came without it), when it was sampled. */
  withoutCharm?: number;
  /** Hunts behind the rate; 0 when the source doesn't say. */
  sample: number;
}

/** One mouse a cheese or charm attracts: its best spot first, then every other spot, best rate first. */
export interface AttractedMouse {
  type: string;
  name: string;
  spots: AttractionSpot[];
}

/** Hundredths of a percent, from the catalog's percent. */
const hundredths = (percent: number) => Math.round(percent * 100);

const quality = (spot: AttractionSpot) =>
  attractionQuality({ total_hunts: spot.sample, inferredFromCharm: Boolean(spot.sampleCharmName && !spot.charm) });

const setupKey = (population: Population) => `${population.location}|${population.stage}|${population.cheese}`;

function spotFor(catalog: Catalog, population: Population, rate: number, charm: string | null): AttractionSpot {
  return {
    location: population.location,
    locationName: catalog.locationName.get(population.location) ?? population.location,
    stage: population.stage === '-' ? null : population.stage,
    cheese: population.cheese,
    cheeseName: catalog.cheeseName.get(population.cheese) ?? population.cheese,
    charm,
    charmName: charm ? (catalog.charms.get(charm)?.name ?? charm) : null,
    sampleCharmName: population.charm === '-' ? null : (catalog.charms.get(population.charm)?.name ?? null),
    rate,
    sample: population.sample,
  };
}

/**
 * One mouse per row, best spot first: a trusted sample beats a small one, then the higher rate, then the larger
 * sample. Mice sort by their best spot the same way, so the list reads best rate first.
 */
function byMouse(catalog: Catalog, entries: { mouse: string; spot: AttractionSpot }[]): AttractedMouse[] {
  const order = (a: AttractionSpot, b: AttractionSpot) =>
    Number(isOpenNow(b.locationName)) - Number(isOpenNow(a.locationName)) ||
    quality(b) - quality(a) ||
    b.rate - a.rate ||
    b.sample - a.sample;
  const spots = new Map<string, AttractionSpot[]>();
  for (const { mouse, spot } of entries) {
    const list = spots.get(mouse);
    if (list) list.push(spot);
    else spots.set(mouse, [spot]);
  }
  return [...spots]
    .map(([type, list]) => ({
      type,
      name: catalog.mice.get(type)?.name ?? type,
      spots: list.sort(order),
    }))
    .sort((a, b) => order(a.spots[0], b.spots[0]) || a.name.localeCompare(b.name));
}

/** Whether arming this charm type changes which mice show up. */
function attractionCharm(catalog: Catalog, charm: string): boolean {
  return charm !== '-' && charmAffectsAttraction(catalog.charms.get(charm)?.name ?? null);
}

/**
 * The mice a cheese attracts, from the catch rate estimator's samples.
 *
 * Each location and stage takes one sample: the one taken without a charm, else the largest taken with a charm that
 * doesn't change attraction (the same mice, measured by hunters who had it armed), else the largest with a charm
 * that does, which the row then names.
 */
export function miceAttractedByCheese(catalog: Catalog, cheese: string): AttractedMouse[] {
  const rank = (population: Population) =>
    population.charm === '-' ? 2 : attractionCharm(catalog, population.charm) ? 0 : 1;
  const chosen = new Map<string, Population>();
  for (const population of catalog.populations) {
    if (population.cheese !== cheese || !population.mice.length) continue;
    const key = setupKey(population);
    const current = chosen.get(key);
    if (
      !current ||
      rank(population) > rank(current) ||
      (rank(population) === rank(current) && population.sample > current.sample)
    )
      chosen.set(key, population);
  }
  const entries = [...chosen.values()].flatMap((population) => {
    const charm = attractionCharm(catalog, population.charm) ? population.charm : null;
    return population.mice.map(({ type, rate }) => ({
      mouse: type,
      spot: spotFor(catalog, population, hundredths(rate), charm),
    }));
  });
  return byMouse(catalog, entries);
}

/** How much more often a charm has to attract a mouse than the same setup without it, as on the mouse page. */
const CHARM_GAIN = 1.2;

/**
 * The mice a charm attracts more often than the same location, stage, and cheese without it, for the charms that
 * change attraction (Cherry, Gnarled, the Warpath charms, and so on). The rest change nothing: their samples are the
 * no-charm rates, measured by hunters who had them armed.
 *
 * Keeps a mouse where the charm's rate beats the rate without it by the same margin the mouse page asks for, and
 * where the setup was only ever sampled with the charm.
 */
export function miceAttractedByCharm(catalog: Catalog, charm: string): AttractedMouse[] {
  if (!attractionCharm(catalog, charm)) return [];
  const plain = new Map<string, Population>();
  for (const population of catalog.populations) {
    if (population.charm !== '-') continue;
    const key = setupKey(population);
    const current = plain.get(key);
    if (!current || population.sample > current.sample) plain.set(key, population);
  }
  const entries: { mouse: string; spot: AttractionSpot }[] = [];
  for (const population of catalog.populations) {
    if (population.charm !== charm) continue;
    const base = plain.get(setupKey(population));
    for (const { type, rate } of population.mice) {
      const withCharm = hundredths(rate);
      const without = base ? hundredths(base.mice.find((entry) => entry.type === type)?.rate ?? 0) : undefined;
      if (without !== undefined && withCharm <= without * CHARM_GAIN) continue;
      entries.push({ mouse: type, spot: { ...spotFor(catalog, population, withCharm, charm), withoutCharm: without } });
    }
  }
  return byMouse(catalog, entries);
}

/** The catch rate estimator, set up for this mouse at this spot, when it has the sample to show it. */
export function spotEstimatorLink(catalog: Catalog, mouse: string, spot: AttractionSpot) {
  return estimatorLinkFor(catalog, mouse, {
    location: spot.locationName,
    stage: spot.stage,
    cheese: spot.cheeseName,
    charm: spot.sampleCharmName,
  });
}
