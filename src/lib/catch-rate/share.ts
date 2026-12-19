import type { Catalog } from './data';
import { estimate } from './engine';
import {
  STAT_LIMITS,
  applyChanges,
  cheeseType,
  hasTrap,
  resolveStage,
  setupFromParams,
  setupToParams,
} from './options';

/** A rate short of 100 never reads as "100%": 99.97 is "99.9%", the way the per-mouse badges round. */
export function percent(value: number, digits = 1) {
  // Sums of rates that should reach 100 can stop a hair short in floating point.
  if (value >= 100 - 1e-9) return '100%';
  const scale = 10 ** digits;
  const top = (Math.floor(value * scale) / scale).toFixed(digits);
  return (value >= 100 - 0.5 / scale ? top : value.toFixed(digits)) + '%';
}

/** Only catalog names and calculated numbers can become card content. Never take a rate from the URL. */
export function sharedEstimate(catalog: Catalog, params: URLSearchParams) {
  const setup = applyChanges(catalog, setupFromParams(params), {});
  const location = catalog.locationName.get(setup.location);
  if (!location || !hasTrap(setup)) return;
  const result = estimate({ ...setup, stage: resolveStage(catalog, setup.location, setup.stage, setup.base) }, catalog);
  if (!result) return;
  const { trap, overall } = result;
  if (
    ![trap.power, trap.luck, overall.catchRate, overall.attraction].every(Number.isFinite) ||
    trap.power > STAT_LIMITS.power ||
    trap.luck > STAT_LIMITS.luck
  )
    return;
  const cheese = cheeseType(setup);
  const items = [
    catalog.weapons.get(setup.weapon),
    catalog.bases.get(setup.base),
    catalog.charms.get(setup.charm),
    { type: cheese, name: catalog.cheeseName.get(cheese) },
  ].flatMap((item) => (item?.name ? [{ name: item.name, type: item.type }] : []));
  const card = {
    location,
    stage: setup.stage === '-' ? '' : setup.stage,
    rate: percent(overall.catchRate * 100),
    items,
  };
  return { card, overall, query: setupToParams(setup).toString() };
}

export type EstimateCard = NonNullable<ReturnType<typeof sharedEstimate>>['card'];
