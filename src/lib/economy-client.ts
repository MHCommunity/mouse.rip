/**
 * The economy data files src/app/data/economy serves, each loaded once a visit. A failed load isn't kept, so the
 * next caller can try again.
 */

import type { EconomyData } from './economy-cheese-cost';
import type { ProfitLootFile } from './economy-profit';

function loader<T>(file: string, valid: (data: T) => boolean): () => Promise<T> {
  let promise: Promise<T> | null = null;
  return () => {
    promise ??= fetch(`/data/economy/${file}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Couldn't load ${file}: ${response.status}`);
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

export const loadEconomyData = loader<EconomyData>(
  'costs.json',
  (data) => Boolean(data?.items && data.routes) && Array.isArray(data.titles),
);

export const loadProfitLoot = loader<ProfitLootFile>('loot.json', (data) => Boolean(data?.loot && data.items));
