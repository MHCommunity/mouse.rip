import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import {
  bestInSlot,
  bestSetups,
  charmTrialCount,
  compareCharms,
  shownScore,
  tiedForBest,
} from '@/lib/catch-rate/best-setup';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate, type Setup } from '@/lib/catch-rate/engine';
import { parseGearList } from '@/lib/hunt-setup/gear-list';
import { EMPTY_SETUP, pickerStage, resolveStage } from '@/lib/hunt-setup/options';

const catalog = buildCatalog(raw as unknown as RawCatchRateData);
const everything = { weapons: [...catalog.weapons.keys()], bases: [...catalog.bases.keys()], charms: [] };
const where = (changes: Partial<Setup>): Setup => ({ ...EMPTY_SETUP, ...changes });
const meadow = where({ location: 'meadow', cheese: 'cheddar_cheese' });

describe('bestSetups', () => {
  test('DeathBot cannot win for Acolyte, but a charm may rescue a zero-score pair', () => {
    const hunt = where({ location: 'acolyte_realm', cheese: 'runic_cheese' });
    const pair = { weapons: ['mouse_deathbot_weapon'], bases: ['stone_base'], charms: [] };
    const goal = { kind: 'mouse', mouse: 'acolyte' } as const;
    for (const limit of [10, 'perType'] as const) {
      expect(bestSetups(hunt, catalog, pair, goal, limit)).toEqual([]);
      const ranked = bestSetups(hunt, catalog, { ...pair, charms: ['ultimate_trinket'] }, goal, limit);
      expect(ranked[0]?.target?.catches).toBeCloseTo(8.3);
      expect(ranked[0]?.target?.attraction).toBeCloseTo(8.3);
      expect(ranked[0]?.charm).toBe('ultimate_trinket');
    }
  });
  test('owned equipment wins a displayed tie without an extra charm', () => {
    const preferred = { weapons: new Set(['mouse_deathbot_weapon']), bases: new Set(['stone_base']) };
    const rows = bestSetups(
      { ...meadow, charm: 'ultimate_trinket' },
      catalog,
      { ...everything, preferred },
      { kind: 'catchRate' },
      1,
    );
    expect(rows[0]?.weapon).toBe('mouse_deathbot_weapon');
    expect(rows[0]?.base).toBe('stone_base');
  });

  test('ranks every weapon and base pair, best first, and stops at the limit', () => {
    const goal = { kind: 'catches' } as const;
    const results = bestSetups(meadow, catalog, everything, goal, 25);
    expect(results).toHaveLength(25);
    // Ranked on the score as it's shown, to a tenth of a catch.
    for (let i = 1; i < results.length; i++) {
      expect(shownScore(results[i - 1], goal)).toBeGreaterThanOrEqual(shownScore(results[i], goal));
    }
  });

  test('aiming for points or gold ranks on what a hunt earns, matching the estimator', () => {
    for (const kind of ['points', 'gold'] as const) {
      const goal = { kind };
      const results = bestSetups(meadow, catalog, everything, goal, 10);
      for (let i = 1; i < results.length; i++) {
        expect(shownScore(results[i - 1], goal)).toBeGreaterThanOrEqual(shownScore(results[i], goal));
      }
      const [best] = results;
      const check = estimate({ ...meadow, weapon: best.weapon, base: best.base, charm: best.charm }, catalog);
      expect(best[kind]).toBeGreaterThan(0);
      expect(best[kind]).toBeCloseTo(check!.perHunt[kind], 6);
    }
  });

  test('setups level on the shown score go by what they have to spare, not by rounding in the data', () => {
    const goal = { kind: 'catches' } as const;
    const results = bestSetups(meadow, catalog, everything, goal);
    const tied = tiedForBest(results, goal);
    expect(tied).toBeGreaterThan(1);
    for (let i = 1; i < tied; i++) {
      const [above, below] = [results[i - 1], results[i]];
      expect(above.weakest).toBeGreaterThanOrEqual(below.weakest);
      if (above.weakest === below.weakest) expect(above.trap.luck).toBeGreaterThanOrEqual(below.trap.luck);
    }
    expect(tiedForBest([], goal)).toBe(0);
  });

  test('a charm is only listed where it beats the same trap without it, once per trap', () => {
    // Plenty of traps catch everything here on their own. Charms with their own attraction data used to edge
    // ahead of them on a 0.01 rounding difference and fill the list.
    const pond = where({ location: 'prologue_pond', cheese: 'clamembert_cheese' });
    const goal = { kind: 'catches' } as const;
    const candidates = { ...everything, charms: [...catalog.charms.keys()] };
    const results = bestSetups(pond, catalog, candidates, goal);
    expect(results[0].charm).toBe('');
    const plain = new Map(results.filter((r) => !r.charm).map((r) => [`${r.weapon}|${r.base}`, r]));
    const withCharm = results.filter((r) => r.charm);
    for (const result of withCharm) {
      const same = plain.get(`${result.weapon}|${result.base}`);
      if (same) expect(shownScore(result, goal)).toBeGreaterThan(shownScore(same, goal));
    }
    const traps = withCharm.map((r) => `${r.weapon}|${r.base}`);
    expect(new Set(traps).size).toBe(traps.length);
  });

  test('only uses the items it is given', () => {
    const owned = { weapons: ['acronym_weapon', 'floating_law_upgraded_weapon'], bases: ['rift_base'], charms: [] };
    const results = bestSetups(meadow, catalog, owned, { kind: 'catches' });
    expect(results).toHaveLength(2);
    expect(results.every((result) => owned.weapons.includes(result.weapon) && result.base === 'rift_base')).toBe(true);
  });

  test('agrees with the estimator for the setup it picks', () => {
    const [best] = bestSetups(meadow, catalog, everything, { kind: 'catches' });
    const check = estimate({ ...meadow, weapon: best.weapon, base: best.base }, catalog);
    expect(check?.overall.catches).toBeCloseTo(best.catches, 10);
  });

  test('aiming for one mouse picks a power type that can catch it', () => {
    const dracano = where({ location: 'dracano', cheese: 'inferno_havarti_cheese' });
    const [best] = bestSetups(dracano, catalog, everything, { kind: 'mouse', mouse: 'dragon' }, 5);
    expect(best.trap.powerType).toBe('draconic');
    expect(best.target?.catchRate).toBeGreaterThan(0);
  });

  test('trying charms finds a sure catch when the Ultimate Charm is on offer', () => {
    // Dragons are immune to Arcane, so without a sure catch this setup misses most of what it attracts.
    const dracano = where({ location: 'dracano', cheese: 'inferno_havarti_cheese' });
    const owned = { weapons: ['acronym_weapon'], bases: ['rift_base'], charms: ['ultimate_trinket', 'luck_trinket'] };
    const [best] = bestSetups(dracano, catalog, owned, { kind: 'catches' });
    expect(best.charm).toBe('ultimate_trinket');
    expect(best.catchRate).toBe(1);
  });

  test("on Iceberg each base is scored against its own stage's mice", () => {
    const iceberg = where({ location: 'iceberg', stage: 'Bombing Run', cheese: 'gouda_cheese' });
    const owned = { weapons: ['acronym_weapon'], bases: ['magnet_base', 'rift_base'], charms: [] };
    for (const kind of ['catchRate', 'catches', 'gold', 'points'] as const) {
      expect(bestSetups(iceberg, catalog, owned, { kind })).toEqual([]);
      expect(bestInSlot(iceberg, catalog, { kind }, owned)).toEqual([]);
    }
    owned.weapons = ['oasis_water_node_weapon'];
    const results = bestSetups(iceberg, catalog, owned, { kind: 'catches' });
    expect(results).toHaveLength(2);
    const magnet = results.find((result) => result.base === 'magnet_base');
    const check = estimate(
      { ...iceberg, stage: 'Bombing Run (Magnet)', weapon: 'oasis_water_node_weapon', base: 'magnet_base' },
      catalog,
    );
    expect(magnet?.catches).toBeCloseTo(check?.overall.catches ?? -1, 10);
  });

  test('Iceberg Boiler uses the same stage as Ultimate Iceberg, including after changing bases', () => {
    const stage = pickerStage('Bombing Run (Magnet)');
    expect(resolveStage(catalog, 'iceberg', stage, 'iceberg_boiler_base')).toBe('Bombing Run (Ultimate Iceberg)');
    expect(resolveStage(catalog, 'iceberg', stage, 'rift_base')).toBe('Bombing Run');
  });

  test('no population, no results', () => {
    expect(bestSetups(where({ location: 'meadow', cheese: 'nope' }), catalog, everything, { kind: 'catches' })).toEqual(
      [],
    );
  });

  test('a full search is quick enough to run on every change', () => {
    const start = performance.now();
    bestSetups(where({ location: 'fort_rox', stage: 'Midnight', cheese: 'crescent_cheese' }), catalog, everything, {
      kind: 'catches',
    });
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

test('a small charm shortlist covers more than 50 pairs, with a bound for a full catalogue', () => {
  const pairList = {
    weapons: everything.weapons.slice(0, 10),
    bases: everything.bases.slice(0, 10),
    charms: ['ultimate_trinket'],
  };
  expect(charmTrialCount(pairList)).toBe(100);
  expect(charmTrialCount(everything)).toBe(0);
  const large = { ...everything, charms: [...catalog.charms.keys()] };
  expect(charmTrialCount(large)).toBeLessThan(large.weapons.length * large.bases.length);
  const fort = where({ location: 'fort_rox', stage: 'Midnight', cheese: 'crescent_cheese' });
  const ranked = bestSetups(fort, catalog, pairList, { kind: 'catches' }, 200);
  expect(ranked.filter((r) => r.charm === 'ultimate_trinket').length).toBeGreaterThan(50);
});
test('one pair can compare all charms and the uncharmed baseline against the estimator', () => {
  const setup = where({
    location: 'fort_rox',
    stage: 'Midnight',
    cheese: 'crescent_cheese',
    weapon: 'dark_magic_mirror_weapon',
    base: 'clockwork_base',
    charm: 'power_trinket',
  });
  const rows = compareCharms(setup, catalog, ['luck_trinket', 'luck_trinket', 'power_trinket', 'bad'], {
    kind: 'gold',
  });
  expect(rows.map((r) => r.charm).sort()).toEqual(['', 'luck_trinket', 'power_trinket']);
  for (const row of rows)
    expect(row.gold).toBeCloseTo(estimate({ ...setup, charm: row.charm }, catalog)!.perHunt.gold, 6);
});

describe('pasted gear', () => {
  const existing = { weapons: ['acronym_weapon'], bases: [], charms: [] };
  test('merges exact names and types, ignores duplicate counts and reports unknowns', () => {
    const result = parseGearList(
      'Weapons:\n• Dark Magic Mirrors Trap, acronym_weapon\nBase: Clockwork Base\tclockwork_base\n1,500 × Power Charm; Power Charm (12)\nDark Magic',
      catalog,
      existing,
    );
    expect(result.items).toEqual({
      weapons: ['acronym_weapon', 'dark_magic_mirror_weapon'],
      bases: ['clockwork_base'],
      charms: ['power_trinket'],
    });
    expect(result.unknown).toEqual(['Dark Magic']);
    expect(result.added.map((item) => item.name)).toEqual(['Dark Magic Mirrors Trap', 'Clockwork Base', 'Power Charm']);
    expect(existing.weapons).toEqual(['acronym_weapon']);
  });
  test('recognizes unique shortcuts and skips ambiguous ones', () => {
    const result = parseGearList('DMM, SSDB, UAC', catalog, existing);
    expect(result.added.map((item) => item.name)).toEqual(['Dark Magic Mirrors Trap', 'Signature Series Denture Base']);
    expect(result.unknown).toEqual([]);
    expect(result.ambiguous).toEqual(['UAC']);
  });
  test('keeps numbers in item names and matches typographic punctuation', () => {
    const result = parseGearList('2010 Blastoff Trap, 2026 New Year’s Base, 2014 Charm', catalog, existing);
    expect(result.added.map((item) => item.name)).toEqual(['2010 Blastoff Trap', "2026 New Year's Base", '2014 Charm']);
    expect(parseGearList('2010 Blastoff Trap', catalog, result.items).added).toEqual([]);
  });
});

describe('best in slot', () => {
  const fort = where({ location: 'fort_rox', stage: 'Midnight', cheese: 'crescent_cheese' });
  test('the estimator breaks catch rate ties by trap strength even when Tacky Glue attracts more mice', () => {
    const town = where({ location: 'town_of_gnawnia', cheese: 'gouda_cheese', base: 'rainbow_diamond_refractor_base' });
    const fixedBase = { ...everything, bases: [town.base] };
    const [perHunt] = bestInSlot(town, catalog, { kind: 'catches' }, fixedBase);
    const [byRate] = bestInSlot(town, catalog, { kind: 'catchRate' }, fixedBase);
    expect(perHunt.weapon).toBe('tacky_glue_trap_weapon');
    expect(byRate.weapon).toBe('chrome_legendary_kingbot_weapon');
    expect(byRate.catchRate).toBe(1);
    expect(byRate.catchRate).toBe(perHunt.catchRate);
    expect(byRate.catches).toBeLessThan(perHunt.catches);
  });

  test('keeps the charm and finds each viable type, even beyond the top 100 pairs', () => {
    const setup = { ...fort, charm: 'ultimate_ancient_trinket', bonuses: ['chrome', 'magic'] };
    const goal = { kind: 'catches' } as const;
    const results = bestInSlot(setup, catalog, goal);
    expect(results.map((result) => result.trap.powerType).sort()).toEqual(['arcane', 'shadow']);
    expect(results.every((result) => result.charm === setup.charm)).toBe(true);
    expect(results[0]).toEqual(bestSetups(setup, catalog, everything, goal, 1)[0]);
    for (const result of results) {
      const check = estimate({ ...setup, weapon: result.weapon, base: result.base }, catalog)!;
      expect(result.catchRate).toBeCloseTo(check.overall.catchRate, 6);
    }
  });
  test('a power-changing charm competes under its effective type', () => {
    const results = bestInSlot(
      fort,
      catalog,
      { kind: 'catches' },
      {
        weapons: ['chrome_floating_arcane_upgraded_weapon'],
        bases: ['clockwork_base'],
        charms: ['shadow_trinket'],
      },
    );
    expect(results.map((row) => [row.trap.powerType, row.charm])).toEqual([
      ['shadow', 'shadow_trinket'],
      ['arcane', ''],
    ]);
  });
  test('can keep one slot fixed and returns no winner for an ineffective weapon', () => {
    const goal = { kind: 'catches' } as const;
    expect(bestInSlot(fort, catalog, goal, { ...everything, weapons: ['floating_law_upgraded_weapon'] })).toEqual([]);
    const matches = bestInSlot(fort, catalog, goal, { ...everything, bases: ['clockwork_base'] });
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.every((r) => r.base === 'clockwork_base')).toBe(true);
  });
});
