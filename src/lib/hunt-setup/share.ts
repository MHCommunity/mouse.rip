import type { Catalog } from '../catch-rate/data';
import { estimate } from '../catch-rate/engine';
import { STAT_LIMITS, applyChanges, cheeseType, hasTrap, resolveStage, setupFromParams } from './options';
import { estimateParams, readPin, sameHunt } from './objective';
import { percent } from '../catch-rate/percent';

export { percent };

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
  const target = params.get('target');
  const mouse = result.mice.find((row) => row.type === target);
  const pin = readPin(params);
  const card = {
    location,
    stage: setup.stage === '-' ? '' : setup.stage,
    rate: mouse ? percent(mouse.catches, 2) : percent(overall.catchRate * 100),
    ...(mouse && { target: mouse.name }),
    items,
  };
  return {
    card,
    mouse,
    overall,
    query: estimateParams(
      setup,
      target && catalog.mice.has(target) ? target : null,
      pin && sameHunt(pin, setup) ? pin : undefined,
    ).toString(),
  };
}

export type EstimateCard = NonNullable<ReturnType<typeof sharedEstimate>>['card'];
