import type { EconomyData } from '@/lib/economy-cheese-cost';

/** What the calculator's address holds: ?cheese=runic_cheese&quantity=100&title=baron_baroness&free=… */
export interface CostQuery {
  cheese: string;
  /** As typed, so a half-typed number isn't rewritten under the cursor. */
  quantity: string;
  /** '' for any title. */
  title: string;
  /** Item types counted as free, in the order they were marked. */
  free: string[];
}

/** A link with no cheese opens on one most hunters make for themselves. */
export const DEFAULT_CHEESE = 'ancient_cheese';
export const MAX_QUANTITY = 1_000_000;

/** A link's values, leaving out names the data doesn't know. */
export function readCostQuery(params: URLSearchParams, data: EconomyData): CostQuery {
  const cheese = params.get('cheese') ?? '';
  const title = params.get('title') ?? '';
  const quantity = params.get('quantity') ?? '1';
  return {
    cheese: data.items[cheese] ? cheese : DEFAULT_CHEESE,
    quantity: /^\d{1,7}$/.test(quantity) ? quantity : '1',
    title: data.titles.some((entry) => entry.id === title) ? title : '',
    free: [...new Set((params.get('free') ?? '').split(',').filter((type) => data.items[type]))],
  };
}

/** The address for a query, leaving out defaults so links stay short. */
export function writeCostQuery(query: CostQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.cheese && query.cheese !== DEFAULT_CHEESE) params.set('cheese', query.cheese);
  if (query.quantity && query.quantity !== '1') params.set('quantity', query.quantity);
  if (query.title) params.set('title', query.title);
  if (query.free.length) params.set('free', query.free.join(','));
  return params;
}
