/**
 * The item and mouse data that reaches the browser.
 *
 * The files are fetched on demand from src/app/data, and everything that needs
 * them — site search, the /items and /mice browsers — goes through
 * here. That's deliberate: these are the same lists, so loading each one once
 * means a visitor downloads it at most once per page load,
 * instead of every page inlining its own copy into the HTML it ships.
 */

import { supportsCatalogFormat, type RawCatchRateData } from '@/lib/catch-rate/data';
import type { PlannerData } from '@/lib/map-plan';
import type { SlimMouse } from '@/types';

export interface IndexedItem {
  id: number;
  name: string;
  /** Underscored game type; the item-page slug is this with dashes. */
  type: string;
  classification: string;
  tradable?: boolean;
  tags?: string[];
}

/** The search index's mouse, plus what the /mice browser filters on. */
export type IndexedMouse = SlimMouse & {
  /** Wisdom per catch, for the rank-up calculator and the /mice browser's sort. */
  wisdom?: number;
  points?: number;
  gold?: number;
  /** The mouse's power stat. */
  power?: number;
  /** The game's ids for the areas it lives in; see mousePlaces(). */
  env?: string[];
  /** Non-zero power-type effectivenesses; feed to bestPowerTypes(). */
  eff?: Record<string, number>;
  /** The best place to hunt it (no charm if possible, trusted sample), for search's quick answer. */
  best?: {
    location: string;
    stage?: string;
    cheese: string;
    charm?: string;
    rate: number;
    hunts?: number | null;
    source?: 'mhct' | 'mh-tools';
    inferredFromCharm?: boolean;
  };
};

/**
 * Loads one of the files src/app/data serves, once. A failed load isn't kept, so the next caller can try again.
 */
function loader<T>(file: string, valid: (data: T) => boolean): () => Promise<T> {
  let promise: Promise<T> | null = null;
  return () => {
    promise ??= fetch(`/data/${file}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Couldn't load ${file}: ${response.status}`);
        // A proxy can return an error document with HTTP 200. Don't cache it for the rest of the visit.
        const data: T = await response.json();
        if (!valid(data)) throw new Error(`Unexpected data for ${file}`);
        return data;
      })
      .catch((error: unknown) => {
        promise = null;
        throw error;
      });
    return promise;
  };
}

export const loadItemIndex = loader<IndexedItem[]>('game-items-search.json', Array.isArray);

// Bump only when older cached data would break a reader. Weekly refreshes keep the same URLs.
export const loadMouseIndex = loader<IndexedMouse[]>('mice-search.json?v=2', Array.isArray);

/** The map planner's attraction table; only the planner asks for it. */
export const loadPlannerData = loader<PlannerData>(
  'map-planner.json?v=2',
  (data) =>
    Boolean(data?.mice) &&
    [data.locations, data.stages, data.cheeses, data.cheeseTypes, data.charms].every(Array.isArray),
);

/** The catch rate estimator's populations and stats; only the estimator and Best Setup ask for it. */
export const loadCatchRateData = loader<RawCatchRateData>(
  'catch-rate.json',
  (data) =>
    Boolean(data?.groups) &&
    supportsCatalogFormat(data.formatVersion) &&
    [
      data.locations,
      data.stages,
      data.cheeses,
      data.populationCharms,
      data.populations,
      data.mice,
      data.weapons,
      data.bases,
      data.charms,
    ].every(Array.isArray),
);

const referenceEntries = new Map<string, () => Promise<unknown>>();

/** The whole of a reference directory whose page only carries the first entries (see src/app/reference/directory.tsx). */
export function loadReferenceEntries<T>(file: string): Promise<T[]> {
  let load = referenceEntries.get(file);
  if (!load) {
    load = loader<T[]>(file, Array.isArray);
    referenceEntries.set(file, load);
  }
  return load() as Promise<T[]>;
}
