import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import setupLoot from '@/data/generated/setup-loot.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import {
  BOSS,
  CATCH_GAIN,
  CHEESE_PER_POTION,
  FORECASTER_CATCH_GAIN,
  DRAGONVINE_PER_CRAFT_WITH_ESSENCE,
  EMPTY_BAG,
  LEVELS,
  VINES_PER_CRAFT,
  climbStorm,
  equalise,
  farmScales,
  farmVines,
  catchGainFor,
  highShareAtTop,
  huntsAtTop,
  idleLossPerHunt,
  intensityPerHunt,
  levelAt,
  oddsFor,
  plan,
  potionHunts,
  potionsFor,
  toStep,
  vinesFor,
  type Level,
  type LootRates,
  type Step,
} from '@/app/moussu-picchu-calculator/calc';
import { LOCATION, moussuPicchuData, moussuPicchuLoot } from '@/app/moussu-picchu-calculator/data';
import type { SetupLoot } from '@/types';

// The expected numbers are the cached values in chro's sheet ("Method 1" tab), fed the catch rates and intensity
// changes its script pasted in.

// The sheet's loot per catch (MHCT, looked up by hand). Scales and potions are averaged over its wind and rain columns.
const SHEET_LOOT: LootRates = {
  vines: {
    arcane: { low: 0.229, medium: 1.33, high: 2.49, max: 3.48 },
    shadow: { low: 0.229, medium: 1.31, high: 2.5, max: 3.48 },
  },
  scales: { low: 0.25, medium: 0.4655, high: 1.665, max: 4.255 },
  potions: { windy: 0.4335, rainy: 0.4485 },
};
const VINES_PER_CATCH = SHEET_LOOT.vines;

const steps = (low: Step, medium: Step, high: Step, max: Step): Record<Level, Step> => ({ low, medium, high, max });

// Windy Cheese with the sheet's Grand Arcanum setup: Method 1!C74:E77 and C84.
const WIND = steps(
  { catchRate: 0.9996, gain: 0.06 },
  { catchRate: 0.8077, gain: 0.0446 },
  { catchRate: 0.6436, gain: 0.0315 },
  { catchRate: 0.5064, gain: 0.0205 },
);

// Rainy Cheese: Method 1!C92:E95 and C102.
const RAIN = steps(
  { catchRate: 0.9997, gain: 0.06 },
  { catchRate: 0.8005, gain: 0.044 },
  { catchRate: 0.6431, gain: 0.0357 },
  { catchRate: 0.5143, gain: 0.0309 },
);

// Dragonvine Cheese: Method 1!C31:E35 and C49. The sheet counts catches only here, lit or not.
const STORM = steps(
  { catchRate: 0.9685231746, gain: 0.05811, litGain: 0.05811 },
  { catchRate: 0.7073495476, gain: 0.042438000000000003, litGain: 0.042438000000000003 },
  { catchRate: 0.6141228176, gain: 0.036846, litGain: 0.036846 },
  { catchRate: 0.528375539335412, gain: 0, litGain: 0 },
);

describe('intensity per hunt', () => {
  test('matches the sheet for phases without a boss', () => {
    const odds = (catchRate: number) => ({ catch: catchRate, bossMiss: 0, miss: 1 - catchRate, noAttraction: 0 });
    // Method 1!E17, E18 and E93: +6.00%, +4.46%, +4.40% with the Forecaster Base.
    expect(intensityPerHunt(odds(0.9996), FORECASTER_CATCH_GAIN)).toBeCloseTo(0.06, 4);
    expect(intensityPerHunt(odds(0.8077), FORECASTER_CATCH_GAIN)).toBeCloseTo(0.0446, 4);
    expect(intensityPerHunt(odds(0.8005), FORECASTER_CATCH_GAIN)).toBeCloseTo(0.044, 4);
  });

  test('halves the catch gain without the Forecaster Base', () => {
    const odds = { catch: 1, bossMiss: 0, miss: 0, noAttraction: 0 };
    expect(intensityPerHunt(odds, FORECASTER_CATCH_GAIN)).toBeCloseTo(0.06, 10);
    expect(intensityPerHunt(odds, CATCH_GAIN)).toBeCloseTo(0.03, 10);
  });

  test('takes 10% for a boss miss and 3% for nothing attracted, and nothing while the Fire Bowl is lit', () => {
    const odds = { catch: 0.5, bossMiss: 0.3, miss: 0.1, noAttraction: 0.1 };
    expect(intensityPerHunt(odds, FORECASTER_CATCH_GAIN)).toBeCloseTo(0.03 - 0.03 - 0.002 - 0.003, 10);
    expect(intensityPerHunt(odds, FORECASTER_CATCH_GAIN, true)).toBeCloseTo(0.03, 10);
  });

  test("takes 15% for a Ful'Mina miss, and 10% for the Wind Warrior or Rainmancer", () => {
    const odds = { catch: 0.5, bossMiss: 0.3, miss: 0.1, noAttraction: 0.1 };
    expect(intensityPerHunt(odds, FORECASTER_CATCH_GAIN, false, BOSS.storm)).toBeCloseTo(
      0.03 - 0.045 - 0.002 - 0.003,
      10,
    );
    expect(intensityPerHunt(odds, FORECASTER_CATCH_GAIN, false, BOSS.wind)).toBeCloseTo(
      0.03 - 0.03 - 0.002 - 0.003,
      10,
    );
    expect(toStep(odds, FORECASTER_CATCH_GAIN, BOSS.storm).gain).toBeCloseTo(-0.02, 10);
    expect(toStep(odds, FORECASTER_CATCH_GAIN, BOSS.storm).litGain).toBeCloseTo(0.03, 10);
  });

  test('bases', () => {
    expect(catchGainFor('')).toBe(0.03);
    expect(catchGainFor('forecaster_base')).toBe(0.06);
    // Planned in Forecasting Mode.
    expect(catchGainFor('chrome_stormcaster_base')).toBe(0.06);
    expect(catchGainFor('ultimate_chrome_base')).toBe(0.06);
    // The Storm Condenser Base stops intensity from rising, so a catch adds nothing and every phase stalls.
    expect(catchGainFor('picchu_freeze_base')).toBe(0);
    const odds = { catch: 0.9, bossMiss: 0, miss: 0.1, noAttraction: 0 };
    expect(toStep(odds, catchGainFor('picchu_freeze_base')).gain).toBeLessThan(0);
  });

  test("the element you aren't feeding loses 3% a catch, 2% a miss, and 3% when nothing is attracted", () => {
    const odds = { catch: 0.5, bossMiss: 0.2, miss: 0.1, noAttraction: 0.2 };
    expect(idleLossPerHunt(odds)).toBeCloseTo(0.015 + 0.006 + 0.006, 10);
    expect(toStep(odds, CATCH_GAIN).idleLoss).toBeCloseTo(0.027, 10);
  });

  test('levels', () => {
    expect(levelAt(0)).toBe('low');
    expect(levelAt(0.35)).toBe('medium');
    expect(levelAt(0.8)).toBe('high');
    expect(levelAt(1)).toBe('max');
  });
});

describe('vine farming', () => {
  test('climbs from 0% to 100% in the hunts the sheet shows', () => {
    // Method 1!C78 (Arcanevine) and C96 (Shadowvine).
    expect(farmVines(1000, WIND, VINES_PER_CATCH.arcane).climbHunts).toBeCloseTo(22.27222578, 6);
    expect(farmVines(1000, RAIN, VINES_PER_CATCH.shadow).climbHunts).toBeCloseTo(21.66284696, 6);
  });

  test('stays at max when max holds by itself', () => {
    // Method 1!C87.
    expect(highShareAtTop(WIND.high, WIND.max)).toBe(0);
    expect(huntsAtTop(123.9175245, WIND.high, WIND.max, VINES_PER_CATCH.arcane)).toBeCloseTo(70.31691163, 6);
    // Method 1!C105, with the sheet's 3.79 Shadowvines per catch at Rain max.
    const perCatch = { ...VINES_PER_CATCH.shadow, max: 3.79 };
    expect(huntsAtTop(125.7430013, RAIN.high, RAIN.max, perCatch)).toBeCloseTo(64.51015536, 6);
  });

  test('bounces between high and max when max falls', () => {
    const high = { catchRate: 0.6, gain: 0.02 };
    const max = { catchRate: 0.5, gain: -0.03 };
    expect(highShareAtTop(high, max)).toBeCloseTo(0.6, 10);
    const perCatch = { low: 0, medium: 0, high: 2, max: 4 };
    // 0.4 × 0.5 × 4 + 0.6 × 0.6 × 2 = 1.52 vines a hunt.
    expect(huntsAtTop(152, high, max, perCatch)).toBeCloseTo(100, 8);
  });

  test('falls out of max on a miss even when catches there would add more', () => {
    // Intensity stops at 100%, so the 6% a catch adds at max is lost and the misses still count.
    const odds = { catch: 0.7, bossMiss: 0, miss: 0.2, noAttraction: 0.1 };
    const max = toStep(odds, FORECASTER_CATCH_GAIN);
    expect(max.gain).toBeGreaterThan(0);
    expect(max.fall).toBeCloseTo(0.2 * 0.02 + 0.1 * 0.03, 10);
    const high = { catchRate: 0.7, gain: 0.035 };
    expect(highShareAtTop(high, max)).toBeCloseTo(0.007 / 0.042, 10);
    // A lit Fire Bowl stops the fall, so Dragonvine hunts all stay at max.
    const perCatch = { low: 0, medium: 0, high: 1, max: 2 };
    expect(farmScales(140, { low: high, medium: high, high, max }, true, perCatch).hunts).toBeCloseTo(100, 8);
  });

  test('with the odds known, counts the hunts each miss at max takes to undo', () => {
    // High always catches, so any drop from max is back at 100% in one hunt. Max misses one hunt in five.
    // Out of every 1.2 hunts, 0.2 are spent below max.
    const high = toStep({ catch: 1, bossMiss: 0, miss: 0, noAttraction: 0 }, CATCH_GAIN);
    const max = toStep({ catch: 0.8, bossMiss: 0, miss: 0.2, noAttraction: 0 }, CATCH_GAIN);
    expect(highShareAtTop(high, max)).toBeCloseTo(0.2 / 1.2, 9);
    // A boss miss costs 10%, which takes four catches at 3% to undo.
    const boss = toStep({ catch: 0.8, bossMiss: 0.2, miss: 0, noAttraction: 0 }, CATCH_GAIN);
    expect(highShareAtTop(high, boss)).toBeCloseTo(0.8 / 1.8, 9);
  });

  test('stops early once there are enough vines, unless the element has to reach 100%', () => {
    const early = farmVines(1, WIND, VINES_PER_CATCH.arcane);
    expect(early.reachedMax).toBe(false);
    expect(early.hunts).toBeCloseTo(1 / (0.9996 * 0.229), 6);
    const toMax = farmVines(1, WIND, VINES_PER_CATCH.arcane, true);
    expect(toMax.reachedMax).toBe(true);
    expect(toMax.hunts).toBeCloseTo(22.27222578, 6);
  });
});

describe('equalising', () => {
  test('stops gaining once a phase is full', () => {
    // The sheet gets 15.36 hunts and 53.93% (Method 1!C21, C22) because its low row counts every hunt to the
    // meeting point but caps the gain at 35%. Done phase by phase: 5.83 hunts to 35% while the other side falls to
    // 82.5%, then 0.475 / (0.0446 + 0.03) more.
    const result = equalise(WIND);
    const medium = (0.825 - 0.35) / (0.0446 + 0.03);
    expect(result.hunts).toBeCloseTo(0.35 / 0.06 + medium, 8);
    expect(result.intensity).toBeCloseTo(0.35 + 0.0446 * medium, 8);
  });

  test('meets in low when the climb is slow', () => {
    const slow = steps(
      { catchRate: 0.1, gain: 0.006 },
      { catchRate: 0.1, gain: 0.006 },
      { catchRate: 0.1, gain: 0.006 },
      { catchRate: 0.1, gain: 0.006 },
    );
    const result = equalise(slow);
    expect(result.hunts).toBeCloseTo(1 / 0.036, 8);
    expect(result.intensity).toBeCloseTo(0.006 / 0.036, 8);
  });

  test("uses each phase's own idle loss when it has one", () => {
    const sure = { catchRate: 1, gain: 0.06, idleLoss: 0.02 };
    const result = equalise(steps(sure, sure, sure, sure), 0.5);
    // 5 hunts to 80% while the other side falls to 90%, then 0.1 / 0.08 more.
    expect(result.hunts).toBeCloseTo(5 + 0.1 / 0.08, 8);
    expect(result.intensity).toBeCloseTo(0.8 + 0.06 * (0.1 / 0.08), 8);
  });

  test('starts from where the vine runs left the rising side', () => {
    const sure = { catchRate: 1, gain: 0.06 };
    const result = equalise(steps(sure, sure, sure, sure), 0.5);
    // 5 hunts to 80% while the other side falls to 85%, then 0.05 / 0.09 more.
    expect(result.hunts).toBeCloseTo(5 + 0.05 / 0.09, 8);
    expect(result.intensity).toBeCloseTo(0.8 + 0.06 * (0.05 / 0.09), 8);
    expect(equalise(steps(sure, sure, sure, sure), 1)).toEqual({ hunts: 0, intensity: 1 });
  });
});

describe('loot from MHCT', () => {
  const loot = moussuPicchuLoot((setupLoot as Record<string, { setups: SetupLoot[] }>)[LOCATION].setups);
  const near = (value: number, sheet: number) => {
    expect(value).toBeGreaterThan(sheet * 0.75);
    expect(value).toBeLessThan(sheet * 1.25);
  };

  test("vines, scales and potions per catch are close to the sheet's", () => {
    for (const level of LEVELS) {
      near(loot.vines.arcane[level], SHEET_LOOT.vines.arcane[level]);
      near(loot.vines.shadow[level], SHEET_LOOT.vines.shadow[level]);
      near(loot.scales[level], SHEET_LOOT.scales[level]);
    }
    near(loot.potions.windy, SHEET_LOOT.potions.windy);
    near(loot.potions.rainy, SHEET_LOOT.potions.rainy);
  });

  test('the bonus applies once per drop, not once per scale or on every catch', () => {
    const storm = moussuPicchuLoot([
      {
        mhct_stage: 'Rain max + Wind max',
        stage: 'Storm max',
        cheese: 'dragonvine_cheese',
        charm: null,
        catches: 10,
        loot: { dragon_scale_crafting_item: { per_catch: 2, chance: 0.5 } },
      },
    ]);
    expect(storm.scales.max).toBe(2);
    expect(storm.withBonus.max).toBe(2.5);
    expect(storm.withBonus.low).toBe(0);
  });
  test('a vine pools every stage with its element at that level, whatever the other element is doing', () => {
    const setup = (mhct_stage: string, catches: number, vines: number): SetupLoot => ({
      stage: mhct_stage,
      mhct_stage,
      cheese: 'wind_cheese',
      charm: null,
      catches,
      loot: { arcanevine_crafting_item: { per_catch: vines, chance: 1 } },
    });
    const pooled = moussuPicchuLoot([setup('Rain none + Wind high', 300, 2), setup('Rain max + Wind high', 100, 3)]);
    expect(pooled.vines.arcane.high).toBeCloseTo(2.25, 9);
    expect(pooled.vines.arcane.max).toBe(0);
  });
});

describe('Dragonvine', () => {
  test('climbs to Storm max with the scales and fuel the sheet shows', () => {
    // Method 1!C37, C38 and C39, from the sheet's 53.93% with the Fire Bowl lit at 80%.
    const result = climbStorm(0.5393208222, STORM, 0.8, SHEET_LOOT.scales);
    expect(result.hunts).toBeCloseTo(11.57058628, 6);
    expect(result.scales).toBeCloseTo(7.572783847, 6);
    expect(result.fuel).toBeCloseTo(5.427997612, 6);
  });

  test('farms the rest of 300 scales at Storm max', () => {
    // Method 1!C46 and C51: 300 − 7.57 farmed − 3 in the bag.
    const result = farmScales(300 - 7.572783847 - 3, STORM, true, SHEET_LOOT.scales);
    expect(result.hunts).toBeCloseTo(128.7351368, 6);
    expect(result.fuel).toBeCloseTo(128.7351368, 6);
  });

  test('splits a phase where the Fire Bowl is lit', () => {
    const storm = steps(
      { catchRate: 1, gain: 0.05, litGain: 0.05 },
      { catchRate: 1, gain: 0.02, litGain: 0.04 },
      { catchRate: 1, gain: 0.02, litGain: 0.04 },
      { catchRate: 1, gain: 0, litGain: 0 },
    );
    const result = climbStorm(0.5, storm, 0.6, SHEET_LOOT.scales);
    // 0.1 / 0.02 unlit, then 0.2 / 0.04 and 0.2 / 0.04 lit.
    expect(result.hunts).toBeCloseTo(5 + 5 + 5, 8);
    expect(result.fuel).toBeCloseTo(10, 8);
  });

  test('reports a climb it can never finish', () => {
    const stuck = { ...STORM, high: { catchRate: 0.2, gain: -0.01 } };
    expect(climbStorm(0.5, stuck, null, SHEET_LOOT.scales).hunts).toBe(Infinity);
  });
});

describe('crafting', () => {
  test('vines for Dragonvine, in whole crafts', () => {
    // Method 1!C61 prorates 154.48 vines; 128.7 Dragonvine takes 26 crafts of five.
    expect(vinesFor(128.7351368, true)).toBe(26 * 6);
    expect(vinesFor(3, false)).toBe(6);
    // One Dragonvine short still takes a whole craft.
    expect(vinesFor(1, true)).toBe(6);
    expect(vinesFor(5, true)).toBe(6);
    expect(vinesFor(5 + 1e-12, true)).toBe(6);
    expect(vinesFor(5.01, true)).toBe(12);
    expect(vinesFor(0, true)).toBe(0);
    expect(vinesFor(-3, true)).toBe(0);
  });

  test('potions for cheese, in whole potions', () => {
    // Method 1!C121 and C125 prorate 35.47 and 41.59.
    expect(potionsFor(70.94511001, false)).toBe(36);
    expect(potionsFor(83.17300232, false)).toBe(42);
    expect(potionsFor(9, true)).toBe(3);
    expect(potionsFor(10, true)).toBe(4);
    expect(potionsFor(0, true)).toBe(0);
  });

  test('Glowing Gruyere hunts for potions', () => {
    // Method 1!C138: 21.47 Windy Potions to farm, and more than enough Rainy.
    expect(potionHunts(21.472555, -22.41349884, 0.8969593143433674, SHEET_LOOT.potions)).toBeCloseTo(55.2232393, 6);
    expect(potionHunts(0, 0, 0, SHEET_LOOT.potions)).toBe(0);
  });
});

describe('plan', () => {
  const input = {
    wind: WIND,
    rain: RAIN,
    storm: STORM,
    gruyereCatchRate: 0.8969593143433674,
    targetScales: 300,
    fuelAt: 0.8,
    magicEssence: true,
    superBrie: false,
    bag: {
      ...EMPTY_BAG,
      gruyere: 168,
      rainyCheese: 3,
      windyCheese: 37,
      dragonvine: 4,
      windyPotion: 14,
      rainyPotion: 64,
      arcanevine: 71,
      scales: 3,
    },
    loot: SHEET_LOOT,
  };

  test('scale bonuses flow through the climb, farming, fuel and shopping list', () => {
    const loot = moussuPicchuLoot((setupLoot as Record<string, { setups: SetupLoot[] }>)[LOCATION].setups);
    const original = plan({ ...input, loot });
    const boosted = plan({ ...input, loot: { ...loot, scales: loot.withBonus } });
    expect(boosted.totalHunts).toBeLessThan(original.totalHunts);
    expect(boosted.fuel).toBeLessThan(original.fuel);
    expect(boosted.needs.dragonvine.short).toBeLessThan(original.needs.dragonvine.short);
  });
  test('adds up the route', () => {
    const result = plan(input);
    // Rain high climbs 3.57% a hunt against wind's 3.15%, so Rainy Cheese does the equalising.
    expect(result.stronger).toBe('shadow');
    expect(result.totalHunts).toBeCloseTo(
      result.potionHunts +
        result.arcanevineHunts +
        result.shadowvineHunts +
        result.equaliseHunts +
        result.stormClimbHunts +
        result.scaleHunts,
      8,
    );
    // Dragonvine covers the climb as well as Storm max, less what's in the bag.
    expect(result.needs.dragonvine.needed).toBeCloseTo(result.stormClimbHunts + result.scaleHunts, 8);
    expect(result.needs.dragonvine.short).toBeCloseTo(result.needs.dragonvine.needed - 4, 8);
    expect(result.needs.arcanevine.needed).toBeCloseTo(vinesFor(result.needs.dragonvine.short, true), 8);
    expect(result.needs.windyCheese.needed).toBeCloseTo(result.arcanevineHunts, 8);
    expect(result.needs.rainyCheese.needed).toBeCloseTo(result.shadowvineHunts + result.equaliseHunts, 8);
  });

  test('still climbs to 100% when the bag already holds every vine', () => {
    const result = plan({ ...input, bag: { ...input.bag, arcanevine: 10_000, shadowvine: 10_000 } });
    expect(result.shadowvineHunts).toBe(0);
    // Windy Cheese until wind is at 100%, ready to equalise.
    expect(result.arcanevineHunts).toBeCloseTo(22.27222578, 6);
  });

  test('carries the wind left over from the Arcanevine run into equalising', () => {
    // Every hunt catches and the Forecaster Base gives 6% a catch. Wind reaches 100% farming Arcanevine, then falls
    // 3% a hunt for the 16.7 hunts rain takes to reach 100%, so it starts equalising at 50%, not 0%.
    const sure = { catchRate: 1, gain: 0.06, litGain: 0.06 };
    const perfect = steps(sure, sure, sure, sure);
    const result = plan({ ...input, wind: perfect, rain: perfect, bag: { ...input.bag, shadowvine: 10_000 } });
    expect(result.stalls).toEqual([]);
    expect(result.stronger).toBe('arcane');
    expect(result.shadowvineHunts).toBeCloseTo(1 / 0.06, 8);
    expect(result.equaliseHunts).toBeCloseTo(5 + 0.05 / 0.09, 6);
    expect(result.equalisedAt).toBeCloseTo(0.8 + 0.06 * (0.05 / 0.09), 6);
    // The Dragonvine climb starts from there too.
    expect(result.stormClimbHunts).toBeCloseTo(climbStorm(result.equalisedAt, STORM, 0.8, SHEET_LOOT.scales).hunts, 8);
  });

  test('picks the side that climbs faster', () => {
    expect(plan({ ...input, wind: RAIN, rain: WIND }).stronger).toBe('arcane');
  });

  test('the shopping list comes in whole recipes', () => {
    for (const superBrie of [false, true]) {
      for (const dragonvine of [0, 1, 4, 37]) {
        const result = plan({ ...input, superBrie, bag: { ...input.bag, dragonvine, arcanevine: 0 } });
        const { needs } = result;
        const crafts = needs.arcanevine.needed / VINES_PER_CRAFT;
        expect(Number.isInteger(crafts)).toBe(true);
        expect(needs.shadowvine.needed).toBe(needs.arcanevine.needed);
        // Enough crafts for the Dragonvine still to make, and not one more.
        expect(crafts * DRAGONVINE_PER_CRAFT_WITH_ESSENCE).toBeGreaterThanOrEqual(needs.dragonvine.short);
        expect((crafts - 1) * DRAGONVINE_PER_CRAFT_WITH_ESSENCE).toBeLessThan(needs.dragonvine.short);
        const perPotion = superBrie ? 3 : CHEESE_PER_POTION;
        for (const [potion, cheese] of [
          [needs.windyPotion, needs.windyCheese],
          [needs.rainyPotion, needs.rainyCheese],
        ] as const) {
          expect(Number.isInteger(potion.needed)).toBe(true);
          expect(potion.needed * perPotion).toBeGreaterThanOrEqual(cheese.short);
          expect(Math.max(0, potion.needed - 1) * perPotion).toBeLessThanOrEqual(cheese.short);
        }
      }
    }
  });

  test('one Dragonvine short means one craft of six vines each', () => {
    const dragonvine = plan(input).needs.dragonvine.needed;
    const result = plan({ ...input, bag: { ...input.bag, arcanevine: 0, dragonvine: Math.ceil(dragonvine) - 1 } });
    expect(result.needs.dragonvine.short).toBeGreaterThan(0);
    expect(result.needs.dragonvine.short).toBeLessThanOrEqual(1);
    expect(result.needs.arcanevine.needed).toBe(6);
    expect(result.needs.shadowvine.needed).toBe(6);
  });
});

describe('a goal already met', () => {
  const input = {
    wind: WIND,
    rain: RAIN,
    storm: STORM,
    gruyereCatchRate: 0.9,
    targetScales: 300,
    fuelAt: 0.8,
    magicEssence: true,
    superBrie: true,
    bag: EMPTY_BAG,
    loot: SHEET_LOOT,
  };

  test.each([
    ['a target of zero', 0, 0],
    ['a target exactly met', 300, 300],
    ['a target exceeded', 300, 450],
  ])('%s needs no hunts, fuel, or shopping', (_, targetScales, scales) => {
    const result = plan({ ...input, targetScales, bag: { ...EMPTY_BAG, scales } });
    expect(result.complete).toBe(true);
    expect(result.stalls).toEqual([]);
    expect(result.totalHunts).toBe(0);
    expect(result.fuel).toBe(0);
    for (const need of Object.values(result.needs)) {
      expect(need.needed).toBe(0);
      expect(need.short).toBe(0);
    }
  });

  test('one scale short still plans the route', () => {
    const result = plan({ ...input, bag: { ...EMPTY_BAG, scales: 299 } });
    expect(result.complete).toBe(false);
    expect(result.totalHunts).toBeGreaterThan(0);
  });

  test('even with a setup that would stall', () => {
    const stuck = { ...RAIN, high: { catchRate: 0.3, gain: -0.02 } };
    const result = plan({ ...input, wind: stuck, rain: stuck, bag: { ...EMPTY_BAG, scales: 300 } });
    expect(result.complete).toBe(true);
    expect(result.stalls).toEqual([]);
  });
});

describe('stalls', () => {
  const input = {
    wind: WIND,
    rain: RAIN,
    storm: STORM,
    gruyereCatchRate: 0.9,
    targetScales: 300,
    fuelAt: 0.8,
    magicEssence: true,
    superBrie: true,
    bag: EMPTY_BAG,
    loot: SHEET_LOOT,
  };
  const losing = (element: Record<Level, Step>) => ({ ...element, high: { catchRate: 0.3, gain: -0.02 } });

  test("a side that can't reach 100% equalises instead", () => {
    // Rain loses intensity at high, so wind goes to 100% and rain climbs to meet it.
    const result = plan({ ...input, rain: losing(RAIN) });
    expect(result.stalls).toEqual([]);
    expect(result.stronger).toBe('shadow');
    expect(Number.isFinite(result.totalHunts)).toBe(true);
    expect(result.equalisedAt).toBeLessThanOrEqual(0.8);
  });

  test('names the phase when neither side can reach 100%', () => {
    const result = plan({
      ...input,
      wind: losing(WIND),
      rain: { ...losing(RAIN), high: { catchRate: 0.3, gain: -0.03 } },
    });
    // Wind falls less at high, so it equalises and rain is the side that has to reach 100%.
    expect(result.stronger).toBe('arcane');
    expect(result.stalls).toEqual([{ element: 'rain', level: 'high' }]);
    expect(result.totalHunts).toBe(Infinity);
  });

  test('names a Storm phase that loses intensity before the Fire Bowl is lit', () => {
    const result = plan({ ...input, storm: losing(STORM), fuelAt: null });
    expect(result.stalls).toEqual([{ element: 'storm', level: 'high' }]);
    expect(result.totalHunts).toBe(Infinity);
    // Lit from 35%, the Fire Bowl stops the loss.
    expect(
      plan({ ...input, storm: { ...STORM, high: { ...losing(STORM).high, litGain: 0.01 } }, fuelAt: 0.35 }).stalls,
    ).toEqual([]);
  });

  test('farmVines says where it stalls', () => {
    const result = farmVines(10, losing(RAIN), VINES_PER_CATCH.shadow, true);
    expect(result.reachedMax).toBe(false);
    expect(result.stalledAt).toBe('high');
  });
});

describe('odds from the catch rate data', () => {
  const catalog = buildCatalog(raw as unknown as RawCatchRateData);
  const setup = {
    ...EMPTY_SETUP,
    location: 'moussu_picchu',
    weapon: 'grand_arcanum_weapon',
    base: 'forecaster_base',
  };

  test('shares of a Windy hunt add up to 1, with the boss counted apart', () => {
    for (const level of ['low', 'medium', 'high', 'max'] as const) {
      const stage = `Wind ${level}`;
      const odds = oddsFor(catalog, { ...setup, stage, cheese: 'wind_cheese' }, BOSS.wind);
      expect(odds).toBeDefined();
      if (!odds) continue;
      expect(odds.catch + odds.bossMiss + odds.miss + odds.noAttraction).toBeCloseTo(1, 8);
      if (level === 'low' || level === 'medium') expect(odds.bossMiss).toBe(0);
      if (level === 'max') expect(odds.miss).toBeCloseTo(0, 8);
      expect(toStep(odds, FORECASTER_CATCH_GAIN).litGain).toBeCloseTo(odds.catch * 0.06, 10);
    }
  });

  test('Grand Arcanum, Ambrosial Portal, Dragon Devastator Multi-cannon and Forecaster Base', () => {
    const side = (weapon: string, element: string, cheese: string, boss: string) =>
      Object.fromEntries(
        LEVELS.map((level) => {
          const odds = oddsFor(catalog, { ...setup, weapon, cheese, stage: `${element} ${level}` }, boss);
          if (!odds) throw new Error(`no odds for ${element} ${level}`);
          return [level, toStep(odds, FORECASTER_CATCH_GAIN)];
        }),
      ) as Record<Level, Step>;
    const wind = side('grand_arcanum_weapon', 'Wind', 'wind_cheese', BOSS.wind);
    const rain = side('ambrosial_portal_weapon', 'Rain', 'rain_cheese', BOSS.rain);
    const storm = side('dragon_devastator_multicannon_weapon', 'Storm', 'dragonvine_cheese', BOSS.storm);
    expect(rain.high.gain).toBeLessThan(0);
    const result = plan({
      wind,
      rain,
      storm,
      gruyereCatchRate: 0.9,
      targetScales: 300,
      fuelAt: 0.8,
      magicEssence: true,
      superBrie: true,
      bag: EMPTY_BAG,
      loot: SHEET_LOOT,
    });
    // Rain can't get past high, so wind goes to 100% and rain does the equalising.
    expect(result.stalls).toEqual([]);
    expect(result.stronger).toBe('shadow');
    expect(Number.isFinite(result.totalHunts)).toBe(true);
  });

  test("the page's slice of the data gives the same odds", () => {
    const sliced = buildCatalog(moussuPicchuData(raw as unknown as RawCatchRateData));
    expect(sliced.populations.length).toBeGreaterThan(0);
    expect(sliced.populations.every((population) => population.location === 'moussu_picchu')).toBe(true);
    for (const [weapon, element, cheese] of [
      ['grand_arcanum_weapon', 'Wind', 'wind_cheese'],
      ['ambrosial_portal_weapon', 'Rain', 'rain_cheese'],
      ['dragon_devastator_multicannon_weapon', 'Storm', 'dragonvine_cheese'],
      ['grand_arcanum_weapon', '-', 'glowing_gruyere_cheese'],
    ]) {
      for (const level of element === '-' ? [''] : LEVELS) {
        const stage = element === '-' ? '-' : `${element} ${level}`;
        const full = oddsFor(catalog, { ...setup, weapon, cheese, stage });
        expect(full).toBeDefined();
        expect(oddsFor(sliced, { ...setup, weapon, cheese, stage })).toEqual(full);
      }
    }
  });

  test('no trap, no odds', () => {
    expect(oddsFor(catalog, { ...setup, weapon: '', stage: 'Wind low', cheese: 'wind_cheese' })).toBeUndefined();
  });
});
