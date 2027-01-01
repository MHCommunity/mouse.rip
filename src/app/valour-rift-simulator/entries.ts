import { restoreFields } from '@/lib/saved-entries';
import { MAX_SIPHON, MAX_SPEED, MAX_SYNC, eclipseStep, syncHunts } from '@/lib/valour-rift-tower';

import type { FireMode, RunOptions, UltimateMode } from './calc';

/** What the form holds. Typed numbers stay as text, so a blank field is not a zero. */
export interface Entries {
  speed: number;
  sync: number;
  siphon: number;
  umbra: boolean;
  superSiphon: boolean;
  stringStepping: boolean;
  sigilHunter: boolean;
  secretResearch: boolean;
  fire: FireMode;
  ultimate: UltimateMode;
  power: string;
  luck: string;
  eclipsePower: string;
  eclipseLuck: string;
  step: string;
  hunts: string;
  retreat: string;
  /** Leave out the hunts each Eclipse adds, for the odds of reaching a floor within the hunts left. */
  noSiphon: boolean;
  speedUps: string;
  syncUps: string;
}

export const EMPTY: Entries = {
  speed: 1,
  sync: 1,
  siphon: 1,
  umbra: false,
  superSiphon: false,
  stringStepping: false,
  sigilHunter: false,
  secretResearch: false,
  fire: 'off',
  ultimate: 'none',
  power: '',
  luck: '',
  eclipsePower: '',
  eclipseLuck: '',
  step: '',
  hunts: '',
  retreat: '',
  noSiphon: false,
  speedUps: '',
  syncUps: '',
};

export const FIRE_MODES: Record<FireMode, string> = {
  off: 'Off',
  eclipse: 'On Eclipse floors',
  all: 'Every hunt',
};

export const ULTIMATE_MODES: Record<UltimateMode, string> = {
  none: 'None',
  eclipse: 'On Eclipse floors',
  all: 'Every hunt',
};

/** The largest power, luck, step, or hunt count the form takes: well past anything the game shows. */
export const LIMITS = { power: 10_000_000, luck: 10_000, step: eclipseStep(40), hunts: 100_000, floor: 320 };

const level = (value: unknown, max: number, fallback: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max ? value : fallback;
const digits = (value: unknown) => (typeof value === 'string' && /^\d{0,8}$/.test(value) ? value : '');
const list = (value: unknown) => (typeof value === 'string' && /^[\d, ]{0,60}$/.test(value) ? value : '');

/** Entries saved on an earlier visit or carried by a link. A field that doesn't make sense takes its default. */
export function parseEntries(saved: unknown): Entries | undefined {
  const from = restoreFields(saved, EMPTY);
  if (!from) return undefined;
  return {
    speed: level(from.speed, MAX_SPEED, EMPTY.speed),
    sync: level(from.sync, MAX_SYNC, EMPTY.sync),
    siphon: level(from.siphon, MAX_SIPHON, EMPTY.siphon),
    umbra: from.umbra === true,
    superSiphon: from.superSiphon === true,
    stringStepping: from.stringStepping === true,
    sigilHunter: from.sigilHunter === true,
    secretResearch: from.secretResearch === true,
    fire: typeof from.fire === 'string' && Object.hasOwn(FIRE_MODES, from.fire) ? from.fire : EMPTY.fire,
    ultimate:
      typeof from.ultimate === 'string' && Object.hasOwn(ULTIMATE_MODES, from.ultimate)
        ? from.ultimate
        : EMPTY.ultimate,
    power: digits(from.power),
    luck: digits(from.luck),
    eclipsePower: digits(from.eclipsePower),
    eclipseLuck: digits(from.eclipseLuck),
    step: digits(from.step),
    hunts: digits(from.hunts),
    retreat: digits(from.retreat),
    noSiphon: from.noSiphon === true,
    speedUps: list(from.speedUps),
    syncUps: list(from.syncUps),
  };
}

/** Eclipse numbers typed as "2, 4": whole numbers from 1 to 40, or undefined when the text isn't a list of them. */
export function eclipseList(text: string): number[] | undefined {
  const parts = text.split(/[,\s]+/).filter(Boolean);
  const numbers = parts.map(Number);
  return numbers.every((value) => Number.isInteger(value) && value >= 1 && value <= 40) ? numbers : undefined;
}

export type Problem = 'stats' | 'power' | 'luck' | 'step' | 'hunts' | 'retreat' | 'speedUps' | 'syncUps';

/** The run the entries describe, or which entries stop it from being simulated. */
export function runFrom(entries: Entries): { options?: RunOptions; problems: Problem[] } {
  const problems: Problem[] = [];
  const number = (text: string, max: number, problem: Problem) => {
    if (text === '') return undefined;
    const value = Number(text);
    if (!Number.isSafeInteger(value) || value > max) problems.push(problem);
    return value;
  };
  const power = number(entries.power, LIMITS.power, 'power');
  const luck = number(entries.luck, LIMITS.luck, 'luck');
  const eclipsePower = number(entries.eclipsePower, LIMITS.power, 'power');
  const eclipseLuck = number(entries.eclipseLuck, LIMITS.luck, 'luck');
  const step = number(entries.step, LIMITS.step, 'step');
  const hunts = number(entries.hunts, LIMITS.hunts, 'hunts');
  const retreat = number(entries.retreat, LIMITS.floor, 'retreat');
  const speedUps = eclipseList(entries.speedUps);
  const syncUps = eclipseList(entries.syncUps);
  if (!speedUps) problems.push('speedUps');
  if (!syncUps) problems.push('syncUps');
  if (hunts === 0) problems.push('hunts');
  // An Ultimate Charm on every hunt catches everything, so power and luck don't matter.
  const needStats = entries.ultimate !== 'all';
  if (needStats && (power === undefined || luck === undefined)) problems.push('stats');
  if (problems.length > 0) return { problems };
  return {
    problems,
    options: {
      speed: entries.speed,
      siphon: entries.noSiphon ? 0 : entries.siphon,
      umbra: entries.umbra,
      superSiphon: entries.superSiphon,
      stringStepping: entries.stringStepping,
      fire: entries.fire,
      ultimate: entries.ultimate,
      power: power ?? 0,
      luck: luck ?? 0,
      eclipsePower: eclipsePower ?? power ?? 0,
      eclipseLuck: eclipseLuck ?? luck ?? 0,
      startStep: step ?? 0,
      hunts: hunts ?? syncHunts(entries.sync),
      retreatFloor: retreat ?? 0,
      speedUps,
      // Sync stops at level 7, so later purchases on the list can't happen.
      syncUps: syncUps!.slice(0, MAX_SYNC - entries.sync),
    },
  };
}
