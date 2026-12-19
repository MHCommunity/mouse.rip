import { wholeNumber } from '@/lib/parse-whole-number';

import { PUMP_CHARMS, PUMP_LEVELS, type PumpCharm } from './calc';

/** What the form holds. Numbers that are typed stay as text, so a blank field is not a zero. */
export interface Entries {
  river: string;
  plains: string;
  quarry: string;
  overrides: string[];
  nachore: string;
  pumpLevel: number;
  useMagicEssence: boolean;
  useOesb: boolean;
  useQpc: boolean;
  pumpCharm: PumpCharm;
}

export const DEFAULT_RATES = { river: '', plains: '', quarry: '', overrides: Array<string>(9).fill('') };
export const EMPTY: Entries = {
  ...DEFAULT_RATES,
  nachore: '',
  pumpLevel: 1,
  useMagicEssence: false,
  useOesb: false,
  useQpc: false,
  pumpCharm: 'pump',
};

/** A catch rate as typed: blank, or a percentage from 0 to 100. */
export function validRate(value: unknown): value is string {
  return typeof value === 'string' && (value === '' || (/^(?:\d+\.?\d*|\.\d+)$/.test(value) && Number(value) <= 100));
}

/**
 * Entries saved on an earlier visit or carried by a link. A field that doesn't make sense takes its default, and the
 * rest of the form is kept. The keys stay in EMPTY's order, which the form's "nothing entered" check compares as JSON.
 */
export function parseEntries(saved: unknown): Entries | undefined {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return undefined;
  const from = saved as Record<string, unknown>;
  const rate = (value: unknown) => (validRate(value) ? value : '');
  const overrides = Array.isArray(from.overrides) ? from.overrides : [];
  const { pumpLevel, pumpCharm } = from;
  return {
    river: rate(from.river),
    plains: rate(from.plains),
    quarry: rate(from.quarry),
    overrides: EMPTY.overrides.map((_, index) => rate(overrides[index])),
    // An older version of the form kept "1,000" as typed.
    nachore: (typeof from.nachore === 'string' && wholeNumber(from.nachore)) || '',
    pumpLevel:
      typeof pumpLevel === 'number' && Number.isInteger(pumpLevel) && pumpLevel >= 1 && pumpLevel <= PUMP_LEVELS.length
        ? pumpLevel
        : EMPTY.pumpLevel,
    useMagicEssence: from.useMagicEssence === true,
    useOesb: from.useOesb === true,
    useQpc: from.useQpc === true,
    pumpCharm:
      typeof pumpCharm === 'string' && Object.hasOwn(PUMP_CHARMS, pumpCharm)
        ? (pumpCharm as PumpCharm)
        : EMPTY.pumpCharm,
  };
}
