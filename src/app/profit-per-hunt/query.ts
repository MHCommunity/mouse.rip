import type { Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP, setupFromParams, setupToParams } from '@/lib/catch-rate/options';

/**
 * The ranking's address: the trap as the catch rate estimator writes it (weapon, base, charm, or type, power, luck
 * and attraction), plus the ranking's own filters.
 */
export interface ProfitQuery {
  trap: Setup;
  /** '' for any title. */
  title: string;
  /** A region's name, or '' for all. */
  region: string;
  /** A location id, or '' for all. */
  location: string;
  /** Include spots whose attraction data needs a particular charm. */
  charms: boolean;
  /** Include event areas that aren't open now. */
  closed: boolean;
  /** Include stages with only one mouse, such as bosses. */
  bosses: boolean;
  /** Include cheese with no gold price, which would otherwise count as free. */
  farmed: boolean;
  /** Leave out spots with fewer hunts behind them. */
  minSample: number;
}

export const SAMPLE_CHOICES = [0, 100, 1000, 10000] as const;

/** Where the trap's own location and stage params would go: the ranking moves the trap to every spot itself. */
const PLACE = ['location', 'stage', 'cheese', 'empowered', 'target', 'keep'];

export const EMPTY_PROFIT_QUERY: ProfitQuery = {
  trap: EMPTY_SETUP,
  title: '',
  region: '',
  location: '',
  charms: false,
  closed: false,
  bosses: false,
  farmed: false,
  minSample: 100,
};

export function readProfitQuery(params: URLSearchParams): ProfitQuery {
  const trapParams = new URLSearchParams(params);
  for (const key of [...PLACE, 'title', 'region', 'where', 'charms', 'closed', 'bosses', 'farmed', 'min'])
    trapParams.delete(key);
  const min = Number(params.get('min'));
  return {
    trap: { ...setupFromParams(trapParams), location: '', stage: '-', cheese: '', empowered: false },
    title: params.get('title') ?? '',
    region: params.get('region') ?? '',
    location: params.get('where') ?? '',
    charms: params.get('charms') === '1',
    closed: params.get('closed') === '1',
    bosses: params.get('bosses') === '1',
    farmed: params.get('farmed') === '1',
    minSample: (SAMPLE_CHOICES as readonly number[]).includes(min) && params.has('min') ? min : 100,
  };
}

export function writeProfitQuery(query: ProfitQuery): URLSearchParams {
  const params = setupToParams({ ...query.trap, location: '', stage: '-', cheese: '', empowered: false });
  if (query.title) params.set('title', query.title);
  if (query.region) params.set('region', query.region);
  if (query.location) params.set('where', query.location);
  if (query.charms) params.set('charms', '1');
  if (query.closed) params.set('closed', '1');
  if (query.bosses) params.set('bosses', '1');
  if (query.farmed) params.set('farmed', '1');
  if (query.minSample !== 100) params.set('min', String(query.minSample));
  return params;
}
