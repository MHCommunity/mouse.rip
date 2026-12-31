import { bestPowerTypes, powerTypeLabel } from '../power-types';
import { blockedEncounter } from '../encounter';
import type { Catalog } from '../catch-rate/data';
import type { Setup } from '../catch-rate/engine';
import { hasTrap, setupFromParams, setupToParams } from './options';

/** Only these two traps are shared. Inventory, saved setup names and other URL parameters stay private. */
export function estimateParams(setup: Setup, target?: string | null, pin?: Setup) {
  const query = setupToParams(setup);
  if (target) query.set('target', target);
  if (pin) query.set('pin', setupToParams(pin).toString());
  return query;
}

export function readPin(params: URLSearchParams) {
  const value = params.get('pin');
  if (!value) return;
  const pin = setupFromParams(new URLSearchParams(value));
  if (hasTrap(pin) && pin.location && pin.cheese) return pin;
}

export function sameHunt(setup: Setup, pin: Setup) {
  return (
    setup.location === pin.location &&
    setup.stage === pin.stage &&
    setup.cheese === pin.cheese &&
    setup.empowered === pin.empowered
  );
}

export function missingTarget(catalog: Catalog, target: string) {
  const name = catalog.mice.get(target)?.name;
  return name
    ? `${name} isn’t in this hunt’s sample. Change the location, stage, cheese or charm.`
    : 'This mouse isn’t in the game data. Choose another target.';
}

/** A known blocker beats generic advice about the mouse's strongest power type. */
export function catchAdvice(catalog: Catalog, target: string, setup: Setup, powerType?: string) {
  const blocked = blockedEncounter(target, setup);
  if (blocked) return blocked;
  const mouse = catalog.mice.get(target);
  const [best, other] = bestPowerTypes(mouse?.effectiveness);
  if (best && best !== powerType && !other) return `Try a ${powerTypeLabel(best)} weapon.`;
  return 'Try another weapon or charm.';
}

export function catchesPer100(catches: number) {
  return catches > 0 && catches < 0.005 ? '<0.01' : catches.toFixed(2);
}
