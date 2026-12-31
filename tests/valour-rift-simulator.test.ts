import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { catchRate } from '@/lib/catch-rate/engine';
import { FLOOR_MICE, floorPool, riftMinluck, valourRiftData } from '@/lib/valour-rift-mice';
import {
  BANDS,
  NORMAL_FLOOR_TYPES,
  eclipseLoot,
  eclipseStep,
  floorAt,
  floorCache,
  floorStart,
  floorType,
  stepsOnFloor,
  syncHunts,
} from '@/lib/valour-rift-tower';
import {
  catchRates,
  simulate,
  simulateRun,
  oddsFor,
  seededRandom,
  type RunOptions,
} from '@/app/valour-rift-simulator/calc';
import { EMPTY, eclipseList, parseEntries, runFrom } from '@/app/valour-rift-simulator/entries';
import { estimatorLink } from '@/app/valour-rift-floors/mice';
import { floorsData } from '@/app/valour-rift-floors/data';

const catchRateData = raw as unknown as RawCatchRateData;
const data = valourRiftData(catchRateData);

const OPTIONS: RunOptions = {
  speed: 10,
  siphon: 5,
  umbra: true,
  superSiphon: true,
  stringStepping: true,
  fire: 'all',
  ultimate: 'all',
  power: 0,
  luck: 0,
  eclipsePower: 0,
  eclipseLuck: 0,
  startStep: 0,
  hunts: syncHunts(7),
  retreatFloor: 0,
};

describe('tower layout', () => {
  test('Eclipse steps match the Valour Rift HUD Enhancer’s table', () => {
    // WardenSlayer's MH Valour Rift HUD Enhancer lists the step of every Eclipse up to the 25th.
    const hud = [140, 351, 632, 983, 1404, 1895, 2456, 3087, 3788, 4559, 5400, 6311, 7292, 8343, 9464, 10655];
    expect(hud.map((_, lap) => eclipseStep(lap))).toEqual(hud);
    expect(eclipseStep(24)).toBe(24524);
  });

  test('floor starts match MHWiki’s minimum steps for each highest floor', () => {
    const wiki: Record<number, number> = { 1: 0, 2: 20, 8: 140, 9: 141, 10: 171, 16: 351, 17: 352, 25: 633, 41: 1405 };
    for (const [floor, step] of Object.entries(wiki)) expect(floorStart(Number(floor))).toBe(step);
    expect(floorStart(160)).toBe(16119);
  });

  test('every step maps back to its floor', () => {
    for (let floor = 1; floor <= 200; floor++) {
      const start = floorStart(floor);
      expect(floorAt(start)).toBe(floor);
      expect(floorAt(start + stepsOnFloor(floor) - 1)).toBe(floor);
    }
    expect([0, 19, 20, 139, 140, 141, 170, 171].map(floorAt)).toEqual([1, 1, 2, 7, 8, 9, 9, 10]);
  });

  test('floor types repeat every eight floors', () => {
    expect([1, 6, 8, 9, 30, 32].map(floorType)).toEqual([
      'Puppetry',
      'Noble',
      'Eclipse',
      'Puppetry',
      'Noble',
      'Eclipse',
    ]);
  });

  test('Eclipse loot adds up to MHWiki’s cumulative Fragments and Cores', () => {
    const cumulative = [1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 122, 147, 175, 206, 240, 277, 317, 360, 406, 455];
    let total = 0;
    cumulative.forEach((expected, i) => {
      total += eclipseLoot(i + 1);
      expect(total).toBe(expected);
    });
  });

  test('the guide’s core plans count Champion’s Fire on every Eclipse', () => {
    // valour-rift-upgrades-and-simulators.md: TE5 is 30 cores, TE9 is 90.
    const withFire = (eclipses: number) =>
      Array.from({ length: eclipses }, (_, i) => eclipseLoot(i + 1) + 1).reduce((a, b) => a + b, 0);
    expect([3, 4, 5, 6, 7, 8, 9].map(withFire)).toEqual([12, 20, 30, 42, 56, 72, 90]);
  });

  test('floor cache from MHWiki', () => {
    expect(floorCache(1)).toEqual({ sigils: 0, secrets: 0 });
    expect(floorCache(25)).toEqual({ sigils: 272, secrets: 37 });
    expect(floorCache(73)).toEqual({ sigils: 500, secrets: 253 });
    expect(floorCache(200)).toEqual({ sigils: 500, secrets: 300 });
  });
});

describe('tower mice', () => {
  test('each band’s rates add up to all hunts', () => {
    for (const pools of [data.pools.plain, data.pools.umbra]) {
      expect(pools).toHaveLength(BANDS.length);
      for (const pool of pools) expect(pool.reduce((sum, { rate }) => sum + rate, 0)).toBeCloseTo(1, 3);
    }
  });

  test('every floor type but Noble matches its own recorded population', () => {
    const location = catchRateData.locations.findIndex((l) => l.id === 'rift_valour');
    const recorded = (stage: string) => {
      const row = catchRateData.populations.find((p) => p[0] === location && catchRateData.stages[p[1]] === stage)!;
      const rates: Record<string, number> = {};
      for (let i = 6; i < row.length; i += 2) rates[String(catchRateData.mice[row[i]][0])] = row[i + 1] / 10000;
      return rates;
    };
    for (const umbra of [false, true])
      BANDS.forEach((band, i) => {
        for (const type of NORMAL_FLOOR_TYPES) {
          if (type === 'Noble') continue;
          const built = Object.fromEntries(floorPool(data, i, type, umbra).map((m) => [m.type, m.rate]));
          expect(built).toEqual(recorded((umbra ? 'Umbra ' : '') + band + ' - ' + type));
        }
      });
  });

  test('the Noble floors’ champion takes the champion’s rate', () => {
    const rate = (floor: 'Noble' | 'Puppetry', type: string) =>
      floorPool(data, 3, floor, true).find((m) => m.type === type)!.rate;
    expect(rate('Noble', FLOOR_MICE.Noble.champion)).toBe(rate('Puppetry', FLOOR_MICE.Puppetry.champion));
    expect(rate('Noble', FLOOR_MICE.Noble.normal)).toBe(rate('Puppetry', FLOOR_MICE.Puppetry.normal));
  });

  test('Rift minlucks', () => {
    const minluck = (type: string) => riftMinluck(data.mice[type]);
    expect(minluck('rift_gaunt_puppet')).toBe(39);
    expect(minluck('rift_gaunt_puppet_champ')).toBe(136);
    expect(minluck('rift_gaunt_monster')).toBe(458);
    expect(minluck('rift_gaunt_eclipse')).toBe(1337);
    expect(minluck('rift_gaunt_final_eclipse')).toBe(1857);
    expect(floorsData(catchRateData).mice.rift_gaunt_rare).toEqual({ name: 'Terrified Adventurer Mouse', minluck: 6 });
  });

  test('estimator links use the catch rate data’s stage names', () => {
    expect(estimatorLink(30, true)).toBe(
      '/catch-rate-estimator?location=rift_valour&stage=Umbra+Floors+25-31%2B+-+Noble&cheese=gauntlet_string_cheese',
    );
    expect(estimatorLink(8, false)).toContain('stage=Eclipse&');
    const stages = new Set(catchRateData.stages);
    for (let floor = 1; floor <= 40; floor++)
      for (const umbra of [false, true])
        expect(stages.has(new URLSearchParams(estimatorLink(floor, umbra).split('?')[1]).get('stage')!)).toBe(true);
  });
});

describe('run simulation', () => {
  test('the same seed gives the same runs', () => {
    const options = {
      ...OPTIONS,
      ultimate: 'none' as const,
      power: 20000,
      luck: 60,
      eclipsePower: 20000,
      eclipseLuck: 60,
    };
    expect(simulate(options, data, 300, undefined, 7)).toEqual(simulate(options, data, 300, undefined, 7));
  });

  test('an Ultimate Charm prestige push matches the guide’s chart', () => {
    // valour-rift-prestige-push.md: a full Ultimate Charm push with no event boost reaches TE17 about 75% of the
    // time, with TE16 about 20%.
    const summary = simulate(OPTIONS, data, 4000);
    const exactly = (eclipse: number) => summary.eclipses.find((row) => row.value === eclipse)?.exactly ?? 0;
    expect(exactly(17)).toBeGreaterThan(0.7);
    expect(exactly(17)).toBeLessThan(0.8);
    expect(exactly(16)).toBeGreaterThan(0.15);
    expect(exactly(16)).toBeLessThan(0.25);
    // Every hunt burns a charm and a Champion's Fire.
    expect(summary.ultimate).toBe(summary.hunts);
    expect(summary.fire).toBe(summary.hunts);
  });

  test('the retreat checkpoints in the guide', () => {
    // valour-rift-prestige-push.md: with Ultimate Charms, about 9.9% of runs reach TE2 within 20 hunts and 8.6%
    // reach TE3 within 38. The tower's attraction rates differ a little from the sheet's, so allow a few points.
    const reach = (hunts: number, floor: number) => {
      const summary = simulate({ ...OPTIONS, siphon: 0, hunts }, data, 6000);
      return summary.floors.filter((row) => row.value >= floor).reduce((sum, row) => sum + row.exactly, 0);
    };
    expect(reach(20, 16)).toBeGreaterThan(0.06);
    expect(reach(20, 16)).toBeLessThan(0.13);
    expect(reach(38, 24)).toBeGreaterThan(0.05);
    expect(reach(38, 24)).toBeLessThan(0.12);
  });

  test('a trap that catches nothing stays on floor 1, with or without Ultimate Umbra', () => {
    for (const umbra of [false, true]) {
      const options = { ...OPTIONS, umbra, ultimate: 'none' as const, hunts: 40 };
      const run = simulateRun(options, oddsFor(options, data), seededRandom(1));
      expect(run).toMatchObject({ floor: 1, eclipse: 0, hunts: 40, loot: 0 });
    }
  });

  test('catching the Eclipse moves Speed steps on and adds the Siphon hunts', () => {
    const options = { ...OPTIONS, startStep: 140, hunts: 1, fire: 'eclipse' as const, ultimate: 'eclipse' as const };
    const run = simulateRun({ ...options, superSiphon: false, siphon: 0 }, oddsFor(options, data), seededRandom(1));
    // Step 140 + Speed 10 + 1 for Champion's Fire is step 151, on floor 9. The Eclipse drops 1, plus 1 for the fire.
    expect(run).toMatchObject({ floor: 9, eclipse: 1, hunts: 1, loot: 2, fire: 1, ultimate: 1 });
  });

  test('a catch stops at the Eclipse', () => {
    const options = { ...OPTIONS, startStep: 135, hunts: 1 };
    expect(simulateRun(options, oddsFor(options, data), seededRandom(3)).floor).toBe(8);
  });

  test('the retreat floor ends the run there', () => {
    const summary = simulate({ ...OPTIONS, retreatFloor: 17 }, data, 200);
    expect(summary.floors).toEqual([{ value: 17, exactly: 1, atLeast: 1 }]);
  });

  test('buying Speed and Sync mid-run helps', () => {
    const base = { ...OPTIONS, speed: 6, siphon: 4, stringStepping: false, hunts: syncHunts(4) };
    const plain = simulate(base, data, 1000);
    expect(simulate({ ...base, speedUps: [1, 2] }, data, 1000).floor).toBeGreaterThan(plain.floor);
    expect(simulate({ ...base, syncUps: [1] }, data, 1000).floor).toBeGreaterThan(plain.floor);
  });

  test('catch rates weigh each floor’s mice', () => {
    const options = {
      ...OPTIONS,
      ultimate: 'none' as const,
      power: 11100,
      luck: 39,
      eclipsePower: 11100,
      eclipseLuck: 39,
    };
    const rates = catchRates(options, data);
    expect(rates.bands[0][0]).toBeGreaterThan(rates.bands[3][6]);
    expect(rates.eclipse).toBe(catchRate(1000, 11100, 39, 13_500_000));
  });
});

describe('form entries', () => {
  test('a run needs power and luck unless every hunt uses an Ultimate Charm', () => {
    expect(runFrom(EMPTY).problems).toEqual(['stats']);
    const { options } = runFrom({ ...EMPTY, ultimate: 'all' });
    expect(options).toMatchObject({ hunts: 40, startStep: 0, retreatFloor: 0 });
  });

  test('blank Eclipse stats use the trap’s', () => {
    const { options } = runFrom({ ...EMPTY, power: '12000', luck: '40', eclipseLuck: '45' });
    expect(options).toMatchObject({ eclipsePower: 12000, eclipseLuck: 45 });
  });

  test('Sync purchases stop at level 7', () => {
    const { options } = runFrom({ ...EMPTY, ultimate: 'all', sync: 6, syncUps: '1, 2, 3' });
    expect(options?.syncUps).toEqual([1]);
  });

  test('Eclipse lists', () => {
    expect(eclipseList('')).toEqual([]);
    expect(eclipseList('2, 4 4')).toEqual([2, 4, 4]);
    expect(eclipseList('0')).toBeUndefined();
    expect(runFrom({ ...EMPTY, ultimate: 'all', speedUps: '99' }).problems).toEqual(['speedUps']);
  });

  test('saved entries keep what makes sense', () => {
    expect(parseEntries({ ...EMPTY, speed: 11, fire: 'sometimes', power: '1e9', umbra: 'yes' })).toEqual(EMPTY);
    expect(parseEntries({ ...EMPTY, speed: 8, fire: 'all', power: '20000' })).toEqual({
      ...EMPTY,
      speed: 8,
      fire: 'all',
      power: '20000',
    });
  });
});

describe('Markdown', () => {
  test('the simulator document gives the rules and an example run', async () => {
    const { valourRiftSimulatorMarkdown } = await import('@/lib/valour-rift-markdown');
    const markdown = valourRiftSimulatorMarkdown();
    expect(markdown).toContain('## How a run works');
    expect(markdown).toContain('| 2 | 16 | 351 | 30 steps | 3 |');
    expect(markdown).toMatch(/Ends past Eclipse 17: 7\d\.\d%/);
  });

  test('the floors document lists each band’s mice with minlucks', async () => {
    const { valourRiftFloorsMarkdown } = await import('@/lib/valour-rift-markdown');
    const markdown = valourRiftFloorsMarkdown();
    expect(markdown).toContain('## Floors 25–31+');
    expect(markdown).toContain('| Noble | Fallen Champion Footman Mouse | 28.7% | 25.0% | 136 |');
    expect(markdown).toContain('| Every floor | Bulwark of Ascent Mouse | None | 17.7% | 458 |');
  });
});
