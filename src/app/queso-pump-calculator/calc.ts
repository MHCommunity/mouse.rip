// Queso Canyon resource / pump calculator.
//
// Ported from fysh's "Queso Canyon Resource Calculator" (v1.3, 2018). The
// crafting model: higher-tier Queso cheeses are crafted in batches from the
// next-lower tier plus Queso/Spice Leaves, and the base resource (Bland Queso)
// is obtained by pumping the volcano. Given a target amount of Nachore, this
// works out how many hunts and how much Bland Queso each cheese strategy costs.

export const CHEESE_NAMES = ['Bland Queso', 'Mild Queso', 'Medium Queso', 'Hot Queso', "Flamin' Queso"] as const;

// Bland Queso pumped per catch, by pump level (1–10).
export const PUMP_LEVELS = [1, 2, 5, 7, 12, 30, 40, 60, 150, 200] as const;

// Nachore needed for the next pump level, by current pump level (1–10).
export const NEXT_PUMP_NACHORE = [10, 25, 100, 150, 300, 1000, 2000, 3000, 5000, null] as const;

// Nachore earned per catch, by cheese tier (0 = Bland … 4 = Flamin').
const NACHORE_PER_CATCH = [0.695, 2.26, 7.618, 34.938, 109.935] as const;

// Leaves farmed per catch when hunting the tier below to make a given tier.
// Index = target tier (1 = Mild's Spice Leaves … 4 = Flamin's Queso Leaves).
const LEAF_RATE = [0, 2.902, 1.979, 1.409, 0.872] as const;

/** Percent of hunts that end in a catch. Leaf rates use the cheese armed, not the cheese crafted. */
export interface HuntRates {
  river: number;
  plains: number[];
  quarry: number[];
}

export interface PumpOptions {
  rates?: HuntRates;
  /** Target amount of Nachore. */
  nachore: number;
  /** Pump level, 1–10. */
  pumpLevel: number;
  /** Whether Magic Essence is used (doubles cheese yield per batch). */
  useMagicEssence: boolean;
  /** Whether the Overgrown Ember Stone Base is equipped (+50% pump). */
  useOesb: boolean;
  /** Whether a pump charm is armed while pumping. */
  useQpc: boolean;
  /** Which one. Left out, it's the original Queso Pump Charm. */
  pumpCharm?: PumpCharm;
}

/**
 * What each pump charm does at the Queso River. `total` is the Bland Queso a catch pumps against a catch with no
 * charm: 2×, 4× and 8×. `extra` is the part the charm adds on top of the hunt's own pump, which other bonuses such
 * as the Overgrown Ember Stone Base's don't raise.
 */
export const PUMP_CHARMS = {
  pump: { name: 'Queso Pump Charm', total: 2, extra: 1 },
  super: { name: 'Super Queso Pump Charm', total: 4, extra: 3 },
  extreme: { name: 'Extreme Queso Pump Charm', total: 8, extra: 7 },
} as const;
export type PumpCharm = keyof typeof PUMP_CHARMS;

export interface StrategyResult {
  /** Cheese tier index (0–4). */
  tier: number;
  /** Cheese name. */
  name: string;
  /** Total hunts required (hunting + leaf farming + pumping). */
  hunts: number;
  mining: number;
  farming: number;
  pumping: number;
  /** Total Bland Queso consumed. */
  blandQueso: number;
  /** Magic Essence consumed (only meaningful when useMagicEssence is true). */
  magicEssence: number;
  /** Queso Pump Charms consumed (only meaningful when useQpc is true). */
  pumpCharms: number;
  /** Hunts saved versus the opposite Magic Essence setting. */
  essenceSavedHunts: number;
  /** Percentage of hunts saved versus the opposite Magic Essence setting. */
  essenceSavedPercent: number;
}

function pumpRate({ pumpLevel, useOesb, useQpc, pumpCharm = 'pump' }: PumpOptions): number {
  const charm = useQpc ? PUMP_CHARMS[pumpCharm].extra : 0;
  const oesb = useOesb ? 0.5 : 0;
  return PUMP_LEVELS[pumpLevel - 1] * (1 + charm + oesb);
}

function attempts(catches: number, percent = 100) {
  return percent > 0 && percent <= 100 ? Math.ceil((100 * catches) / percent - 1e-9) : Infinity;
}

// Budget a piece per attempt, including missed mice. Extra attempts can require
// more batches, so work down from the chosen quarry cheese before sizing the pump.
function huntsForTier(tier: number, yieldPerBatch: number, options: PumpOptions) {
  const { rates } = options;
  const mining = attempts(Math.ceil(options.nachore / NACHORE_PER_CATCH[tier]), rates?.quarry[tier]);
  let pieces = mining;
  let farming = 0;
  let blandQueso = 0;
  let magicEssence = 0;
  for (let t = tier; t >= 1; t -= 1) {
    const batches = Math.ceil(pieces / yieldPerBatch);
    blandQueso += batches * 10 ** t;
    magicEssence += batches * 3;
    pieces = attempts(Math.ceil((batches * 10) / LEAF_RATE[t]), rates?.plains[t - 1]);
    farming += pieces;
  }
  blandQueso += pieces;
  const pumping = attempts(Math.ceil(blandQueso / pumpRate(options)), rates?.river);
  return {
    hunts: mining + farming + pumping,
    mining,
    farming,
    pumping,
    blandQueso,
    magicEssence,
    pumpCharms: pumping,
  };
}

export function calculateStrategies(options: PumpOptions): StrategyResult[] {
  if (!Number.isFinite(options.nachore) || options.nachore <= 0) {
    return [];
  }

  const essence = options.useMagicEssence ? 6 : 3;
  const altEssence = options.useMagicEssence ? 3 : 6;

  return CHEESE_NAMES.flatMap((name, tier) => {
    const main = huntsForTier(tier, essence, options);
    if (!Number.isSafeInteger(main.hunts)) return [];
    const alt = huntsForTier(tier, altEssence, options);

    const savedHunts = Number.isSafeInteger(alt.hunts) ? Math.abs(main.hunts - alt.hunts) : 0;
    const denom = Math.max(main.hunts, alt.hunts);
    const savedPercent = denom > 0 ? (savedHunts * 100) / denom : 0;

    return {
      tier,
      name,
      ...main,
      essenceSavedHunts: savedHunts,
      essenceSavedPercent: savedPercent,
    };
  });
}

export function bestStrategy(strategies: StrategyResult[]): StrategyResult | null {
  if (!strategies.length) {
    return null;
  }
  return strategies.reduce((best, s) => (s.hunts < best.hunts ? s : best));
}

export function effectivePumpRate(options: PumpOptions): number {
  return pumpRate(options);
}
