/**
 * A hunter's trap on its own, without a place: what the rank-up calculator and the map planner take to work out
 * catch rates at every location. It uses the catch rate estimator's own parameter names, so the estimator's saved
 * setup and links carry over.
 */

import type { Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP, setupFromParams, setupToParams } from '@/lib/catch-rate/options';

/** Everything about a setup except where it hunts and the location's own state. */
export type HunterTrap = Omit<Setup, 'location' | 'stage' | 'cheese' | 'empowered' | 'extras'>;

/** The estimator's parameters that describe the trap rather than the place. */
export const TRAP_PARAMS = [
  'weapon',
  'base',
  'charm',
  'type',
  'power',
  'luck',
  'attraction',
  'bonuses',
  'gs',
  'codex',
  'bonus_power',
  'bonus_luck',
] as const;

export const EMPTY_TRAP: HunterTrap = trapOf(EMPTY_SETUP);

/** The trap parts of a setup. */
export function trapOf(setup: Setup): HunterTrap {
  return {
    ...(setup.manual && { manual: setup.manual }),
    ...(setup.bonuses?.length && { bonuses: setup.bonuses }),
    weapon: setup.weapon,
    base: setup.base,
    charm: setup.charm,
    goldenShield: setup.goldenShield,
    riftstalker: setup.riftstalker,
    bonusPower: setup.bonusPower,
    bonusLuck: setup.bonusLuck,
  };
}

/** A trap read from the estimator's parameters; anything missing falls back to the empty trap. */
export function trapFromQuery(query: string): HunterTrap {
  const params = new URLSearchParams(query);
  const own = new URLSearchParams();
  for (const key of TRAP_PARAMS) {
    const value = params.get(key);
    if (value !== null) own.set(key, value);
  }
  return trapOf(setupFromParams(own));
}

/** The trap as the estimator's parameters, leaving out defaults so it stays short. */
export function trapToQuery(trap: HunterTrap): string {
  return setupToParams(setupAt(trap, { location: '', stage: '-', cheese: '' })).toString();
}

/** Whether there's enough to work out a catch rate: a weapon and a base, or a power type, power, and luck. */
export function isCompleteTrap(trap: HunterTrap): boolean {
  if (trap.manual) {
    const { powerType, power, luck } = trap.manual;
    return Boolean(powerType) && power !== undefined && luck !== undefined;
  }
  return Boolean(trap.weapon && trap.base);
}

/** The trap set up at one place. A place that needs its own charm replaces the hunter's. */
export function setupAt(
  trap: HunterTrap,
  place: { location: string; stage: string; cheese: string; charm?: string },
): Setup {
  return {
    ...trap,
    location: place.location,
    stage: place.stage,
    cheese: place.cheese,
    charm: place.charm || trap.charm,
    empowered: false,
    extras: {},
  };
}
