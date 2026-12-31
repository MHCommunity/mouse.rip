import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import {
  CARAVAN_GUARD,
  COMMANDER,
  GROUP_CHARMS,
  GROUP_POWER,
  SUPER_COMMANDER_CHARM,
  WARDEN,
  WARMONGER,
  WAVES,
  WAVE_GROUPS,
  charmFor,
  groupsIn,
  huntOrder,
  narrow,
  oddsFromEstimate,
  runWave,
  runWaveFour,
  streakBonus,
  streakRemoved,
  streakValue,
  waveSize,
  type Group,
  type HuntOdds,
  type WaveNumber,
} from '@/app/fiery-warpath-calculator/calc';
import { EMPTY_SAVED, parseEntries } from '@/app/fiery-warpath-calculator/calculator';
import { LOCATION, fieryWarpathData } from '@/app/fiery-warpath-calculator/data';

const data = fieryWarpathData(raw as unknown as RawCatchRateData);
const catalog = buildCatalog(data);

/** A hunt where only `group`'s mouse is attracted, plus any extra mice. */
const only = (wave: WaveNumber, group: Group, catchRate: number, extra: HuntOdds['mice'] = []): HuntOdds => {
  const share = 1 - extra.reduce((sum, mouse) => sum + mouse.attraction, 0);
  return {
    charm: '-',
    mice: [{ type: WAVE_GROUPS[wave][group]!.mouse, attraction: share, catchRate }, ...extra],
  };
};

describe('waves', () => {
  test('wave sizes match MHWiki', () => {
    expect(WAVES.map(waveSize)).toEqual([105, 185, 260]);
    expect(groupsIn(1)).toEqual(['warriors', 'scouts', 'archers']);
    expect(groupsIn(3)).toContain('artillery');
  });

  test('groups are hunted in the order given, then the rest in the wave’s order', () => {
    expect(huntOrder(2, ['mages', 'cavalry', 'mages', 'artillery'])).toEqual([
      'mages',
      'cavalry',
      'warriors',
      'scouts',
      'archers',
    ]);
  });

  test('each group has its Warpath charms and power type', () => {
    expect(charmFor('archers', 'super')).toBe('super_flame_march_archer_trinket');
    expect(charmFor('cavalry', 'warpath')).toBe('flame_march_cavalry_trinket');
    expect(charmFor('artillery', 'super')).toBe('');
    expect(charmFor('warriors', 'none')).toBe('');
    expect(GROUP_CHARMS.artillery).toBeUndefined();
    expect(GROUP_POWER.mages).toBe('hydro');
  });
});

describe('streaks', () => {
  test('3, 6, and 9 in a row make 2, 4, and 6 more retreat', () => {
    expect([1, 2, 3, 4, 6, 9, 10].map(streakBonus)).toEqual([0, 0, 2, 0, 4, 6, 0]);
    expect([1, 3, 6, 9, 12].map(streakRemoved)).toEqual([1, 5, 12, 21, 24]);
  });

  test('a streak’s settled value per hunt follows the streak chances', () => {
    expect(streakValue(0)).toBe(0);
    const p = 0.5;
    expect(streakValue(p)).toBeCloseTo(p * (1 + (1 - p) * (2 * p ** 2 + 4 * p ** 5 + 6 * p ** 8)), 12);
    expect(streakValue(0.9)).toBeGreaterThan(streakValue(0.5) * 1.8);
  });
});

describe('runWave', () => {
  test('a sure catch clears each group with a full streak: 9 catches for 21 mice, then one a hunt', () => {
    const result = runWave({ wave: 1, oddsFor: (group) => only(1, group, 1) });
    // 35 mice: 21 in the first 9 hunts, then 14 more.
    expect(result.groups.map((row) => row.hunts)).toEqual([23, 23, 23]);
    expect(result.hunts).toBe(69);
    expect(result.streakRetreats).toBeCloseTo(3 * 12, 9);
    expect(result.cheese).toBeCloseTo(69, 9);
    expect(result.stalled).toBeUndefined();
  });

  test('misses break streaks, so a half catch rate takes more than twice the hunts of a sure one', () => {
    const half = runWave({ wave: 1, oddsFor: (group) => only(1, group, 0.5) });
    expect(half.hunts).toBeGreaterThan(2 * 69);
    // Without any retreats it would take 105 / 0.5 hunts.
    expect(half.hunts).toBeLessThan(210);
  });

  test('a Warpath charm is used up each time it attracts its group', () => {
    const odds = (group: Group): HuntOdds => ({ ...only(1, group, 0.5), charm: charmFor(group, 'super') });
    const result = runWave({ wave: 1, oddsFor: odds });
    expect(result.charms.super_flame_march_warrior_trinket).toBeCloseTo(result.groups[0].hunts, 6);
  });

  test('the Crimson Commander takes the streak length from each group', () => {
    const commander = { type: COMMANDER, attraction: 0.05, catchRate: 1 };
    const plain = runWave({ wave: 1, oddsFor: (group) => only(1, group, 0.8, [commander]) });
    expect(plain.commanderRetreats).toBeGreaterThan(0);
    const withCharm = runWave({
      wave: 1,
      oddsFor: (group) => only(1, group, 0.8, [commander]),
      commander: {
        streak: 6,
        oddsFor: (group) => ({
          ...only(1, group, 0.8, [{ ...commander, attraction: 0.8 }]),
          charm: SUPER_COMMANDER_CHARM,
        }),
      },
    });
    expect(withCharm.commanderRetreats).toBeGreaterThan(plain.commanderRetreats);
    expect(withCharm.hunts).toBeLessThan(plain.hunts);
    expect(withCharm.charms[SUPER_COMMANDER_CHARM]).toBeGreaterThan(0);
  });

  test('a missed Caravan Guard adds a mouse to each group, unless reinforcements are off', () => {
    const guard = { type: CARAVAN_GUARD, attraction: 0.1, catchRate: 0 };
    const odds = (group: Group) => only(1, group, 0.9, [guard]);
    const reinforced = runWave({ wave: 1, oddsFor: odds });
    const stopped = runWave({ wave: 1, oddsFor: odds, reinforcements: false });
    expect(reinforced.reinforcements).toBeGreaterThan(0);
    expect(stopped.reinforcements).toBe(0);
    expect(reinforced.hunts).toBeGreaterThan(stopped.hunts);
  });

  test('a group nothing can catch stalls the wave', () => {
    const result = runWave({ wave: 1, oddsFor: (group) => only(1, group, 0) });
    expect(result.stalled).toBe('warriors');
    expect(runWave({ wave: 1, oddsFor: () => undefined }).stalled).toBe('warriors');
  });
});

describe('narrow', () => {
  test('an empty group’s share is spread over the mice left', () => {
    const odds: HuntOdds = {
      charm: '-',
      mice: [
        { type: 'a', attraction: 0.6, catchRate: 1 },
        { type: 'b', attraction: 0.3, catchRate: 1 },
      ],
    };
    const left = narrow(odds, (type) => type === 'b');
    expect(left).toHaveLength(1);
    expect(left[0].attraction).toBeCloseTo(0.9, 12);
    expect(narrow(odds, () => false)).toEqual([]);
  });
});

describe('runWaveFour', () => {
  test('12 Wardens, then the Warmonger on its own', () => {
    const guarded: HuntOdds = {
      charm: '-',
      mice: [
        { type: WARDEN, attraction: 0.8, catchRate: 0.5 },
        { type: WARMONGER, attraction: 0.2, catchRate: 0 },
      ],
    };
    const open: HuntOdds = {
      charm: '-',
      mice: [
        { type: WARDEN, attraction: 0.8, catchRate: 0.5 },
        { type: WARMONGER, attraction: 0.2, catchRate: 0.25 },
      ],
    };
    const result = runWaveFour(guarded, open);
    expect(result.wardenHunts).toBeCloseTo(30, 9);
    expect(result.warmongerHunts).toBeCloseTo(4, 9);
    expect(result.hunts).toBeCloseTo(34, 9);
    expect(result.cheese).toBeCloseTo(34, 9);
    expect(runWaveFour({ ...guarded, mice: [] }, open).stalled).toBe('warden');
  });
});

describe('with the site’s attraction data', () => {
  const weapons: Record<string, string> = {
    physical: 'rhinobot_weapon',
    tactical: 'zugzwang_ultimate_move_weapon',
    hydro: 'oasis_water_node_weapon',
    arcane: 'grand_arcanum_weapon',
  };
  const odds = (stage: string, group: Group, charm: string, guards = false) => {
    const result = estimate(
      {
        ...EMPTY_SETUP,
        location: LOCATION,
        stage,
        cheese: 'super_brie_cheese',
        weapon: weapons[GROUP_POWER[group]],
        base: 'clockwork_base',
        charm,
        extras: { warpathGuards: guards },
      },
      catalog,
    );
    return result && oddsFromEstimate(result);
  };

  test('the slice keeps the four power types and every wave', () => {
    expect(new Set([...catalog.weapons.values()].map((weapon) => weapon.powerType))).toEqual(
      new Set(['physical', 'tactical', 'hydro', 'arcane']),
    );
    for (const stage of ['Wave 1', 'Wave 2', 'Wave 3', 'Wave 4']) {
      expect(catalog.populations.some((population) => population.stage === stage)).toBe(true);
    }
  });

  test('Super Warpath charms have SUPER|brie+ data for every group with a charm', () => {
    for (const wave of WAVES) {
      for (const group of groupsIn(wave)) {
        const charm = charmFor(group, 'super');
        if (!charm) continue;
        expect(odds('Wave ' + wave, group, charm)?.charm).toBe(charm);
      }
    }
  });

  test('Super Warpath charms take fewer hunts than none', () => {
    for (const wave of WAVES) {
      const none = runWave({ wave, oddsFor: (group) => odds('Wave ' + wave, group, '') });
      const charmed = runWave({
        wave,
        oddsFor: (group) => odds('Wave ' + wave, group, charmFor(group, 'super')),
      });
      expect(charmed.stalled).toBeUndefined();
      expect(charmed.hunts).toBeLessThan(none.hunts);
      expect(charmed.hunts).toBeGreaterThan(waveSize(wave) / 3);
    }
  });

  test('the Warmonger can’t be caught while Wardens stand', () => {
    const guarded = odds('Wave 4', 'warriors', '', true)!;
    expect(guarded.mice.find((mouse) => mouse.type === WARMONGER)?.catchRate).toBe(0);
    const result = runWaveFour(guarded, odds('Wave 4', 'warriors', '')!);
    expect(result.stalled).toBeUndefined();
    expect(result.wardenHunts).toBeGreaterThan(12);
  });
});

describe('saved entries', () => {
  const stored = <T>(value: T): T => JSON.parse(JSON.stringify(value));

  test('the empty form loads again and a bad charm tier does not', () => {
    expect(parseEntries(stored(EMPTY_SAVED))).toEqual(EMPTY_SAVED);
    expect(parseEntries({ ...stored(EMPTY_SAVED), charms: { ...EMPTY_SAVED.charms, artillery: 'super' } })).toBe(
      undefined,
    );
    expect(parseEntries({ ...stored(EMPTY_SAVED), commander: 12 })).toBeUndefined();
    expect(parseEntries({ ...stored(EMPTY_SAVED), start: 3 })?.start).toBe(3);
  });
});
