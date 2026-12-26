import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import {
  bestInSlot,
  bestInSlotInTurns,
  bestSetups,
  powerTypeCount,
  score,
  sharedRanks,
  shownScore,
  tiedForBest,
  type RankedSetup,
} from '@/lib/catch-rate/best-setup';
import { parseCamp } from '@/lib/catch-rate/camp';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate, trapStats, type Setup } from '@/lib/catch-rate/engine';
import { parseGearList } from '@/lib/catch-rate/gear-list';
import {
  BONUS_LIMITS,
  EMPTY_SETUP,
  EXTRA_LIMITS,
  applyChanges,
  manualTotals,
  setupFromParams,
  setupToParams,
} from '@/lib/catch-rate/options';
import { bonusesWithinRange } from '@/components/field-guide/calculator';
import { percent, shownPercent } from '@/lib/catch-rate/percent';
import { GOLEM_GUARDIAN, ISLE_IDOL } from '@/lib/catch-rate/special';

const catalog = buildCatalog(raw as unknown as RawCatchRateData);
const everything = { weapons: [...catalog.weapons.keys()], bases: [...catalog.bases.keys()], charms: [] };
const where = (changes: Partial<Setup>): Setup => ({ ...EMPTY_SETUP, ...changes });
const catches = { kind: 'catches' } as const;

describe('Best setup ties and the figures it prints', () => {
  const ranked = (changes: Partial<RankedSetup>): RankedSetup => ({
    weapon: '',
    base: '',
    charm: '',
    trap: { power: 0, luck: 0, attraction: 0, freshness: 0, powerType: 'physical', powerBonus: 0 },
    attraction: 100,
    catches: 100,
    catchRate: 1,
    points: 0,
    gold: 0,
    weakest: 1,
    ...changes,
  });

  test('a percentage as a number rounds the way it is printed', () => {
    for (const value of [0, 12.34, 64.25, 99.94, 99.95, 99.96, 99.999, 100, 100.01]) {
      for (const digits of [1, 2]) {
        expect(percent(value, digits)).toBe(percent(shownPercent(value, digits), digits));
      }
    }
    expect(shownPercent(99.96)).toBe(99.9);
    expect(shownPercent(99.996, 2)).toBe(99.99);
    expect(shownPercent(100.04)).toBe(100);
  });

  test('a setup just short of every catch is not level with one that catches everything', () => {
    const all = ranked({});
    const nearly = ranked({ catches: 99.96, catchRate: 0.9996 });
    expect(shownScore(all, catches)).toBe(100);
    expect(shownScore(nearly, catches)).toBe(99.9);
    expect(tiedForBest([all, nearly], catches)).toBe(1);
    expect(sharedRanks([all, all, nearly], catches)).toEqual([1, 1, 3]);
  });

  test('rounding in a table of mice does not separate two setups that both catch everything', () => {
    // The table without a charm stops a hundredth short of 100, and a charm's own table goes a hundredth over.
    const short = ranked({ attraction: 99.99, catches: 99.99 });
    const over = ranked({ attraction: 100.01, catches: 100.01, charm: 'some_trinket' });
    expect(shownScore(short, catches)).toBe(100);
    expect(shownScore(over, catches)).toBe(100);
    expect(tiedForBest([short, over], catches)).toBe(2);
    // A cheese that attracts on 90% of hunts is a real 90, not rounding.
    expect(shownScore(ranked({ attraction: 90, catches: 89.96, catchRate: 0.9996 }), catches)).toBe(90);
  });

  test('in the Seasonal Garden the setups that tie all print the same figure', () => {
    // Before, a 99.96 was ranked as 100.0 and printed as "99.9%": every row tied while the figures differed.
    const garden = applyChanges(catalog, where({ location: 'seasonal_garden', stage: 'Spring' }), {});
    const results = bestSetups(garden, catalog, everything, catches, 100);
    const tied = tiedForBest(results, catches);
    const printed = results.map((result) => percent(shownScore(result, catches)));
    expect(new Set(printed.slice(0, tied)).size).toBe(1);
    expect(tied).toBeLessThan(results.length);
    expect(score(results[tied], catches)).toBeLessThan(100);
    expect(printed[tied]).not.toBe(printed[0]);
    const ranks = sharedRanks(results, catches);
    results.forEach((_, i) => {
      if (i > 0) expect(ranks[i] === ranks[i - 1]).toBe(printed[i] === printed[i - 1]);
    });
  });
});

describe('a pasted gear list', () => {
  const none = { weapons: [], bases: [], charms: [] };
  const names = (text: string) => parseGearList(text, catalog, none).added.map((item) => item.name);

  test('numbered lists preserve every catalog name and game type, including names starting with numbers', () => {
    const gear = [...catalog.weapons.values(), ...catalog.bases.values(), ...catalog.charms.values()];
    for (const key of ['name', 'type'] as const) {
      const list = gear.map((item, index) => `${index + 1}${index % 2 ? ')' : '.'} ${item[key]}`).join('\n');
      const result = parseGearList(list, catalog, none);
      expect(result.unknown).toEqual([]);
      expect(result.ambiguous).toEqual([]);
      expect(result.added.map((item) => item.type)).toEqual(gear.map((item) => item.type));
    }
  });

  test('a heading on the line of its first item does not cost that item', () => {
    expect(names('Weapons: Chrome MonstroBot, S.L.A.C.')).toEqual(['Chrome MonstroBot', 'S.L.A.C.']);
    expect(names('Bases: Clockwork Base\nCharms: Power Charm, Luck Charm\nTrap: Chrome MonstroBot')).toEqual([
      'Clockwork Base',
      'Power Charm',
      'Luck Charm',
      'Chrome MonstroBot',
    ]);
  });

  test('a comma between two items is kept when digits sit on both sides of it', () => {
    for (const text of [
      'Ultimate Charm x5,500 Pound Spiked Crusher',
      'Steam AugerBot 3000,500 Pound Spiked Crusher',
      'S.A.M. F.E.D. DN-5,500 Pound Spiked Crusher',
    ]) {
      const result = parseGearList(text, catalog, none);
      expect(result.unknown).toEqual([]);
      expect(result.added).toHaveLength(2);
      expect(result.added[1].name).toBe('500 Pound Spiked Crusher');
    }
  });

  test('a thousands comma inside a count does not split the entry', () => {
    const result = parseGearList(
      'Power Charm x1,500, Clockwork Base (1,000)\n2,000 x Luck Charm;Ultimate Charm 1,250x',
      catalog,
      none,
    );
    expect(result.unknown).toEqual([]);
    expect(result.added.map((item) => item.name)).toEqual([
      'Power Charm',
      'Clockwork Base',
      'Luck Charm',
      'Ultimate Charm',
    ]);
  });
});

describe('a camp export', () => {
  const camp = (setup: Record<string, unknown>) =>
    parseCamp(
      JSON.stringify({
        format: 'mouse.rip/camp/1',
        setup: {
          location: 'fort_rox',
          stage: 'Midnight',
          weapon: 'dark_magic_mirror_weapon',
          base: 'clockwork_base',
          cheese: 'crescent_cheese',
          charm: '',
          goldenShield: true,
          ...setup,
        },
      }),
      catalog,
    );

  test('says nothing was adjusted when the setup was taken as the game gave it', () => {
    // The game names an Iceberg stage with its base; the estimator's stage picker leaves the base out.
    const iceberg = camp({
      location: 'iceberg',
      stage: 'Treacherous Tunnels (Magnet)',
      base: 'magnet_base',
      cheese: 'super_brie_cheese',
    });
    expect(iceberg?.setup.stage).toBe('Treacherous Tunnels');
    expect(iceberg?.adjusted).toBe(false);
    // A location without stages, and no charm armed.
    expect(camp({ location: 'meadow', stage: null, cheese: 'cheddar_cheese', charm: null })?.adjusted).toBe(false);
    expect(camp({ location: 'meadow', stage: undefined, cheese: 'cheddar_cheese' })?.adjusted).toBe(false);
    expect(camp({ charm: 'power_trinket' })?.adjusted).toBe(false);
  });

  test('says so when the data could not take a stage, cheese, or charm', () => {
    expect(camp({ stage: 'No Such Stage' })?.adjusted).toBe(true);
    expect(camp({ cheese: 'no_such_cheese' })?.adjusted).toBe(true);
    const charm = camp({ charm: 'next_week_trinket' });
    expect(charm?.setup.charm).toBe('');
    expect(charm?.adjusted).toBe(true);
  });
});

describe('location and item details in a link', () => {
  const extras = (query: string) => setupFromParams(new URLSearchParams(query)).extras;

  test('each number is held to the range its own field allows', () => {
    expect(
      extras(
        'battery=99&ballista=7&cannon=7&amp=10000&salt=999&umbra=5000&golem_charge=900&acolytes=5000&zokor_width=500&meteor=250',
      ),
    ).toEqual({
      battery: EXTRA_LIMITS.battery,
      ballista: EXTRA_LIMITS.ballista,
      cannon: EXTRA_LIMITS.cannon,
      amplifier: EXTRA_LIMITS.amp,
      salt: EXTRA_LIMITS.salt,
      umbraFloor: EXTRA_LIMITS.umbra,
      golemCharge: EXTRA_LIMITS.golem_charge,
      acolyteCatches: EXTRA_LIMITS.acolytes,
      zokorWidth: EXTRA_LIMITS.zokor_width,
      meteorWidth: EXTRA_LIMITS.meteor,
    });
    expect(extras('amp=-5&salt=-1')).toEqual({ amplifier: 0, salt: 0 });
    // Values in range go through as they are, so a link made by the form reads back the same.
    expect(extras('amp=150&salt=12&battery=4')).toEqual({ amplifier: 150, salt: 12, battery: 4 });
  });

  test('upgrade levels and counts take whole numbers while percentages can have decimals', () => {
    expect(
      extras('battery=1.5&ballista=2.5&cannon=0.1&acolytes=2.1&salt=1.2&umbra=88.5&amp=95.5&golem_charge=70.25'),
    ).toEqual({
      amplifier: 95.5,
      golemCharge: 70.25,
    });
  });

  test('an amplifier past its limit no longer multiplies the trap', () => {
    const tower = (amp: string) =>
      trapStats(
        setupFromParams(
          new URLSearchParams(`location=zugzwang_tower&weapon=dark_magic_mirror_weapon&base=clockwork_base&amp=${amp}`),
        ),
        catalog,
      )?.power;
    expect(tower('10000')).toBe(tower(String(EXTRA_LIMITS.amp)));
  });

  test('a skin is only one the trap has', () => {
    expect(extras('golem_type=hydro&isle_idol=hydroplane')).toEqual({ golemType: 'hydro', isleIdolSkin: 'hydroplane' });
    for (const name of ['constructor', '__proto__', 'toString', 'draconic', '']) {
      expect(extras(`golem_type=${name}&isle_idol=${name}`)).toEqual({});
    }
  });

  test('a skin name that every object has still gives a real trap', () => {
    const golem = (golemType: string) =>
      trapStats(
        where({ location: 'meadow', weapon: GOLEM_GUARDIAN, base: 'clockwork_base', extras: { golemType } }),
        catalog,
      );
    expect(golem('constructor')).toEqual(golem('arcane'));
    expect(Number.isFinite(golem('__proto__')?.power)).toBe(true);
    const idol = (isleIdolSkin: string) =>
      trapStats(
        where({ location: 'meadow', weapon: ISLE_IDOL, base: 'clockwork_base', extras: { isleIdolSkin } }),
        catalog,
      );
    expect(idol('constructor')).toEqual(idol(''));
  });
});

describe('trap totals copied into "Enter stats"', () => {
  test('are whole numbers, so they survive a link and the fields can edit them', () => {
    // A Golem Guardian at half charge has an attraction bonus of 12.5 before the base adds its own.
    const gear = applyChanges(
      catalog,
      where({ location: 'meadow', weapon: GOLEM_GUARDIAN, base: 'clockwork_base', extras: { golemCharge: 50 } }),
      {},
    );
    const trap = trapStats(gear, catalog)!;
    expect(Number.isInteger(trap.attraction)).toBe(false);

    const manual = manualTotals(trap);
    expect(manual).toEqual({
      powerType: trap.powerType,
      power: trap.power,
      luck: trap.luck,
      attraction: Math.round(trap.attraction),
    });
    const entered = where({ location: gear.location, stage: gear.stage, cheese: gear.cheese, manual });
    const back = setupFromParams(setupToParams(entered));
    expect(back.manual).toEqual(manual);
    expect(estimate(back, catalog)?.overall).toEqual(estimate(entered, catalog)!.overall);
  });
});

describe('the best gear menu', () => {
  const rate = { kind: 'catchRate' } as const;

  test('knows how many power types the full search will list before running it', () => {
    // The menu holds this much room while every weapon is tried with every base.
    const setups = [
      where({ location: 'meadow', cheese: 'cheddar_cheese' }),
      where({ location: 'fort_rox', stage: 'Midnight', cheese: 'crescent_cheese' }),
      where({ location: 'fort_rox', stage: 'Midnight', cheese: 'crescent_cheese', base: 'clockwork_base' }),
      // Mice that only one power type can catch.
      applyChanges(catalog, where({ location: 'zugzwang_tower' }), {}),
      applyChanges(catalog, where({ location: 'rift_valour' }), {}),
      // A charm that catches whatever the trap's type is.
      where({ location: 'meadow', cheese: 'cheddar_cheese', charm: 'ultimate_trinket' }),
      // A charm that turns every trap into one type, except the two that keep their own.
      where({ location: 'meadow', cheese: 'cheddar_cheese', charm: 'forgotten_trinket' }),
      where({ location: 'iceberg', stage: 'Treacherous Tunnels', cheese: 'super_brie_cheese', base: 'magnet_base' }),
      // Nothing to hunt: no rows.
      where({ location: 'meadow', cheese: 'no_such_cheese' }),
    ];
    for (const setup of setups) {
      expect(powerTypeCount(setup, catalog, rate)).toBe(bestInSlot(setup, catalog, rate).length);
    }
    expect(powerTypeCount(setups[0], catalog, rate)).toBeGreaterThan(1);
    expect(powerTypeCount(setups.at(-1)!, catalog, rate)).toBe(0);
  });

  test('the search in turns gives the same answer, and stops when told to', async () => {
    const setup = where({ location: 'fort_rox', stage: 'Midnight', cheese: 'crescent_cheese' });
    const running = new AbortController();
    const inTurns = await bestInSlotInTurns(setup, catalog, rate, running.signal);
    const key = (result: RankedSetup) => [result.weapon, result.base, result.charm, result.trap.powerType].join('|');
    expect(inTurns.map(key)).toEqual(bestInSlot(setup, catalog, rate).map(key));

    const stopped = new AbortController();
    const search = bestInSlotInTurns(setup, catalog, rate, stopped.signal);
    stopped.abort();
    await expect(search).rejects.toBeDefined();
  });
});

describe('the ranges the bonus fields allow', () => {
  test('are the ones a link is held to', () => {
    const bonus = (query: string) => {
      const { bonusPower, bonusLuck } = setupFromParams(new URLSearchParams(query));
      return { bonusPower, bonusLuck };
    };
    expect(bonus('bonus_power=999999&bonus_luck=999999')).toEqual({
      bonusPower: BONUS_LIMITS.power.max,
      bonusLuck: BONUS_LIMITS.luck.max,
    });
    expect(bonus('bonus_power=-999999&bonus_luck=-999999')).toEqual({
      bonusPower: BONUS_LIMITS.power.min,
      bonusLuck: BONUS_LIMITS.luck.min,
    });
    // The saved calculator entries are held to the same ranges.
    expect(bonusesWithinRange({ bonusPower: 999999, bonusLuck: -999999, umbraFloor: 999999 })).toEqual({
      bonusPower: BONUS_LIMITS.power.max,
      bonusLuck: BONUS_LIMITS.luck.min,
      umbraFloor: EXTRA_LIMITS.umbra,
    });
  });
});
