/**
 * The item and mouse data that reaches the browser.
 *
 * The files are fetched on demand from src/app/data, and everything that needs
 * them — site search, the /items and /mice browsers — goes through
 * here. That's deliberate: these are the same lists, so loading each one once
 * means a visitor downloads it at most once per page load,
 * instead of every page inlining its own copy into the HTML it ships.
 */

import type { RawCatchRateData } from '@/lib/catch-rate/data';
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
  /** Wisdom per catch, for the rank-up calculator. */
  wisdom?: number;
  /** Non-zero power-type effectivenesses; feed to bestPowerTypes(). */
  eff?: Record<string, number>;
  /** The best place to hunt it (no charm if possible, trusted sample), for search's quick answer. */
  best?: { location: string; stage?: string; cheese: string; charm?: string; rate: number; hunts?: number | null };
};

/**
 * Loads one of the files src/app/data serves, once. A failed load isn't kept, so the next caller can try again.
 */
function loader<T>(file: string): () => Promise<T> {
  let promise: Promise<T> | null = null;
  return () => {
    promise ??= fetch(`/data/${file}`)
      .then((response) => {
        if (!response.ok) throw new Error(`Couldn't load ${file}: ${response.status}`);
        return response.json() as Promise<T>;
      })
      .catch((error: unknown) => {
        promise = null;
        throw error;
      });
    return promise;
  };
}

export const loadItemIndex = loader<IndexedItem[]>('game-items-search.json');

export const loadMouseIndex = loader<IndexedMouse[]>('mice-search.json');

/** The map planner's attraction table; only the planner asks for it. */
export const loadPlannerData = loader<PlannerData>('map-planner.json');

/** The catch rate estimator's populations and stats; only the estimator and Best Setup ask for it. */
export const loadCatchRateData = loader<RawCatchRateData>('catch-rate.json');

/** item id → item-page slug, for cross-linking rows that only carry an id. */
export function itemSlugsById(items: IndexedItem[]): Record<number, string> {
  const slugs: Record<number, string> = {};
  for (const item of items) slugs[item.id] = item.type.replaceAll('_', '-');
  return slugs;
}

const referenceEntries = new Map<string, () => Promise<unknown>>();

/** The whole of a reference directory whose page only carries the first entries (see src/app/reference/directory.tsx). */
export function loadReferenceEntries<T>(file: string): Promise<T[]> {
  let load = referenceEntries.get(file);
  if (!load) {
    load = loader<T[]>(file);
    referenceEntries.set(file, load);
  }
  return load() as Promise<T[]>;
}
