// What each calculator saves in the browser, or carries in a `?plan=` link, has to load again. These go through the
// parsers the way the browser does: as JSON.

import { describe, expect, test } from 'bun:test';

import * as bristleWoods from '@/app/bristle-woods-sand-calculator/calculator';
import * as floatingIslands from '@/app/floating-islands-calculator/calculator';
import * as fortRox from '@/app/fort-rox-calculator/calculator';
import * as furomaRift from '@/app/furoma-rift-calculator/calculator';
import * as moussuPicchu from '@/app/moussu-picchu-calculator/calculator';
import * as quesoPump from '@/app/queso-pump-calculator/entries';
import { bonusesWithinRange, gearPrompt, withinRange } from '@/components/field-guide/calculator';

/** A value as it comes back from storage or a link. */
const stored = <T>(value: T): T => JSON.parse(JSON.stringify(value));

describe('saved numbers', () => {
  test('a number is held to its field’s range and a cleared one stays cleared', () => {
    expect(withinRange(-50, 0, 100)).toBe(0);
    expect(withinRange(150, 0, 100)).toBe(100);
    expect(withinRange(42.5, 0, 100)).toBe(42.5);
    expect(withinRange(undefined, 0, 100)).toBeUndefined();
  });

  test('trap bonuses keep the ranges their fields allow', () => {
    expect(bonusesWithinRange({ bonusPower: 99_999, bonusLuck: -500, umbraFloor: 900, base: 'x' })).toEqual({
      bonusPower: 10_000,
      bonusLuck: -100,
      umbraFloor: 200,
      base: 'x',
    });
    expect(bonusesWithinRange({ bonusPower: -5, bonusLuck: undefined, umbraFloor: 100 })).toEqual({
      bonusPower: -5,
      bonusLuck: undefined,
      umbraFloor: 100,
    });
  });

  test('the gear prompt lists what is missing with a serial comma', () => {
    expect(gearPrompt({ 'a Rift weapon': '', 'a base': 'clockwork_base' })).toBe('Choose a Rift weapon.');
    expect(gearPrompt({ 'an Arcane weapon': '', 'a Shadow weapon': '', 'a base': '' })).toBe(
      'Choose an Arcane weapon, a Shadow weapon, and a base.',
    );
    expect(gearPrompt({ 'a base': 'clockwork_base' })).toBe('No estimate for this setup. Try a different weapon.');
  });
});

describe('Queso pump entries', () => {
  const { EMPTY, parseEntries } = quesoPump;
  const filled: quesoPump.Entries = {
    ...EMPTY,
    river: '95',
    plains: '72.5',
    overrides: EMPTY.overrides.with(7, '0'),
    nachore: '1000',
    pumpLevel: 7,
    useOesb: true,
    useQpc: true,
    pumpCharm: 'extreme',
  };

  test('an untouched form and a filled one load as they were saved', () => {
    expect(parseEntries(stored(EMPTY))).toEqual(EMPTY);
    // The form compares its entries with EMPTY as JSON to tell whether anything is entered, so key order counts.
    expect(JSON.stringify(parseEntries(stored(EMPTY)))).toBe(JSON.stringify(EMPTY));
    expect(parseEntries(stored(filled))).toEqual(filled);
  });

  test('a goal saved with thousands separators is read as the number', () => {
    expect(parseEntries(stored({ ...filled, nachore: '1,000' }))).toEqual(filled);
  });

  test.each([
    ['nachore', '12.5', ''],
    ['nachore', 1000, ''],
    ['river', '72,5', ''],
    ['river', '101', ''],
    ['plains', '85%', ''],
    ['quarry', '.', ''],
    ['pumpLevel', 99, 1],
    ['pumpLevel', '7', 1],
    ['useOesb', 'yes', false],
    ['pumpCharm', 'toString', 'pump'],
  ] as const)('a bad %s of %j is replaced with the default and the rest of the form is kept', (key, bad, kept) => {
    expect(parseEntries(stored({ ...filled, [key]: bad }))).toEqual({ ...filled, [key]: kept });
  });

  test('bad or missing cheese rates are blanked one at a time', () => {
    expect(parseEntries(stored({ ...filled, overrides: ['50', 'abc', '200'] }))?.overrides).toEqual([
      '50',
      ...Array<string>(8).fill(''),
    ]);
    expect(parseEntries(stored({ ...filled, overrides: 'none' }))).toEqual({ ...filled, overrides: EMPTY.overrides });
  });

  test('entries from before catch rates existed load with blank rates', () => {
    const old = { nachore: '650', pumpLevel: 6, useMagicEssence: true, useOesb: false, useQpc: false };
    expect(parseEntries(stored(old))).toEqual({ ...EMPTY, ...old });
  });

  test('something that is not a form is ignored', () => {
    for (const saved of [null, 17, 'plan', [], ['1000']]) expect(parseEntries(saved)).toBeUndefined();
  });
});

describe('Floating Islands entries', () => {
  const { EMPTY, parseEntries } = floatingIslands;
  const filled: typeof EMPTY = {
    ...EMPTY,
    powerType: 'shadow',
    highAltitude: true,
    tiles: ['ore', 'ore', 'glass', 'shrine'],
    power: '17631',
    luck: '82',
    wardenRate: '48.5',
    windAfter: true,
    shrines: 2,
    oculus: 3,
  };

  test('an untouched form and a filled one load as they were saved', () => {
    expect(parseEntries(stored(EMPTY))).toEqual(EMPTY);
    expect(JSON.stringify(parseEntries(stored(EMPTY)))).toBe(JSON.stringify(EMPTY));
    expect(parseEntries(stored(filled))).toEqual(filled);
  });

  test.each([
    ['power', '17,631'],
    ['power', '12.5'],
    ['luck', '.'],
    ['luck', '9007199254740992'],
    ['wardenRate', '101'],
    ['power', 17631],
    ['luck', '-4'],
    ['wardenRate', '48.5.1'],
  ] as const)('a bad %s of %j is left blank and the rest of the setup is kept', (key, bad) => {
    expect(parseEntries(stored({ ...filled, [key]: bad }))).toEqual({ ...filled, [key]: '' });
  });

  test('a board or a choice that the form does not offer is not loaded', () => {
    expect(parseEntries(stored({ ...filled, tiles: ['ore', 'ore'] }))).toBeUndefined();
    expect(parseEntries(stored({ ...filled, powerType: 'missing' }))).toBeUndefined();
    expect(parseEntries([])).toBeUndefined();
    expect(parseEntries(stored({ ...filled, tiles: ['ore', 'ore', 'glass', 'lava'] }))).toBeUndefined();
    expect(parseEntries(stored({ ...filled, shrines: 5 }))).toBeUndefined();
    expect(parseEntries(null)).toBeUndefined();
  });
});

describe('Furoma Rift entries', () => {
  const { EMPTY_SAVED, parseEntries } = furomaRift;
  const filled: typeof EMPTY_SAVED = {
    ...EMPTY_SAVED,
    weapon: 'multi_crystal_laser_weapon',
    base: 'clockwork_base',
    charm: 'rift_furoma_energy_trinket',
    bonusLuck: -4,
    // A number field that was cleared is saved as null.
    bonusPower: null,
    umbraFloor: 100,
    highest: 8,
    entry: 6,
    exit: 2,
    measured: '3.8',
    enerchi: 1200,
    fragments: null,
    smash: false,
  };

  test('an untouched form and a filled one load as they were saved', () => {
    expect(parseEntries(stored(EMPTY_SAVED))).toEqual(EMPTY_SAVED);
    expect(JSON.stringify(parseEntries(stored(EMPTY_SAVED)))).toBe(JSON.stringify(EMPTY_SAVED));
    expect(parseEntries(stored(filled))).toEqual(filled);
  });

  test.each(['2,5', '2.5 ', '-', '1e3', '.', '12345678', '1.1234567', 3.8])(
    'a measured rate of %j is left blank and the rest of the setup is kept',
    (measured) => {
      expect(parseEntries(stored({ ...filled, measured }))).toEqual({ ...filled, measured: '' });
    },
  );

  test('numbers are held to their fields’ ranges', () => {
    expect(
      parseEntries(
        stored({ ...filled, enerchi: -5, fragments: 5e9, bonusPower: 99_999, bonusLuck: -500, umbraFloor: 900 }),
      ),
    ).toEqual({ ...filled, enerchi: 0, fragments: 1_000_000, bonusPower: 10_000, bonusLuck: -100, umbraFloor: 200 });
  });

  test('entries from before the measured rate existed load without one', () => {
    const { measured: _measured, bonuses: _bonuses, dragonsMight: _dragonsMight, ...old } = filled;
    expect(parseEntries(stored(old))).toEqual({ ...filled, measured: '' });
  });

  test('a restored repair target starts above the highest repaired battery', () => {
    expect(parseEntries({ ...filled, target: 4 })?.target).toBe(9);
    expect(parseEntries({ ...filled, target: 10 })?.target).toBe(10);
  });

  test('a battery cycle the form could not hold is not loaded', () => {
    expect(parseEntries(stored({ ...filled, entry: 9 }))).toBeUndefined();
    expect(parseEntries(stored({ ...filled, exit: 7 }))).toBeUndefined();
    expect(parseEntries(stored({ ...filled, enerchi: 'lots' }))).toBeUndefined();
    expect(parseEntries(null)).toBeUndefined();
  });
});

describe('Bristle Woods Rift entries', () => {
  const { EMPTY_SAVED, parseEntries } = bristleWoods;
  const filled: typeof EMPTY_SAVED = {
    ...EMPTY_SAVED,
    weapon: 'multi_crystal_laser_weapon',
    base: 'clockwork_base',
    catchCharm: '',
    quartz: false,
    obelisk: 62.5,
    acolyteSand: 14,
    sand: null,
    catches: 9,
    goal: 10,
  };

  test('an untouched form and a filled one load as they were saved', () => {
    expect(parseEntries(stored(EMPTY_SAVED))).toEqual(EMPTY_SAVED);
    expect(JSON.stringify(parseEntries(stored(EMPTY_SAVED)))).toBe(JSON.stringify(EMPTY_SAVED));
    expect(parseEntries(stored(filled))).toEqual(filled);
  });

  test('numbers are held to their fields’ ranges', () => {
    expect(parseEntries(stored({ ...filled, obelisk: -50, acolyteSand: 1e9, sand: -1, catches: 2e6 }))).toEqual({
      ...filled,
      obelisk: 0,
      acolyteSand: 10_000,
      sand: 0,
      catches: 1_000_000,
    });
    expect(parseEntries(stored({ ...filled, obelisk: 150 }))?.obelisk).toBe(100);
  });

  test('a goal or chamber the form does not offer is not loaded', () => {
    expect(parseEntries(stored({ ...filled, goal: 7 }))).toBeUndefined();
    expect(parseEntries(stored({ ...filled, chamber: 'Lobby' }))).toBeUndefined();
    expect(parseEntries(null)).toBeUndefined();
  });
});

describe('Fort Rox entries', () => {
  const { EMPTY_SAVED, ORDER_LIMIT, parseEntries } = fortRox;
  const filled: typeof EMPTY_SAVED = {
    ...EMPTY_SAVED,
    shadow: 'dark_magic_mirror_weapon',
    base: 'clockwork_base',
    cheese: { ...EMPTY_SAVED.cheese, Pitch: 'moon_cheese' },
    fort: { wall: 3, ballista: 2, cannon: 0, moat: 1 },
    health: 120,
    howlite: 35,
    bloodstone: null,
    order: ['moat', 'wall', 'cannon'],
  };

  test('an untouched form and a filled one load as they were saved', () => {
    expect(parseEntries(stored(EMPTY_SAVED))).toEqual(EMPTY_SAVED);
    expect(JSON.stringify(parseEntries(stored(EMPTY_SAVED)))).toBe(JSON.stringify(EMPTY_SAVED));
    expect(parseEntries(stored(filled))).toEqual(filled);
  });

  test('wall health is held to what the wall’s level can have, and materials to their fields’ ranges', () => {
    expect(parseEntries(stored({ ...filled, health: 9999, howlite: -1, bloodstone: 5e9 }))).toEqual({
      ...filled,
      health: 200,
      howlite: 0,
      bloodstone: 1_000_000,
    });
    expect(parseEntries(stored({ ...filled, fort: { ...filled.fort, wall: 1 } }))?.health).toBe(50);
  });

  test('a fractional inventory or floor does not alter other saved settings', () => {
    expect(parseEntries(stored({ ...filled, howlite: 3.5, umbraFloor: 2.1, bonusPower: 11.5 }))).toEqual({
      ...filled,
      howlite: null,
      umbraFloor: null,
      bonusPower: 11.5,
    });
  });

  test('a long upgrade list is cut to the limit, and an empty one stays empty', () => {
    const long = Array.from({ length: ORDER_LIMIT * 4 }, (_, index) => (index % 2 ? 'wall' : 'moat'));
    expect(parseEntries(stored({ ...filled, order: long }))?.order).toEqual(long.slice(0, ORDER_LIMIT));
    expect(parseEntries(stored({ ...filled, order: [] }))?.order).toEqual([]);
  });

  test('a fort the form could not hold is not loaded', () => {
    expect(parseEntries(stored({ ...filled, fort: { ...filled.fort, wall: 9 } }))).toBeUndefined();
    expect(parseEntries(stored({ ...filled, order: ['moat', 'tower'] }))).toBeUndefined();
    expect(parseEntries(null)).toBeUndefined();
  });
});

describe('Moussu Picchu entries', () => {
  const { EMPTY_SAVED, parseEntries } = moussuPicchu;
  const filled: typeof EMPTY_SAVED = {
    ...EMPTY_SAVED,
    arcane: 'event_horizon_weapon',
    shadow: 'dark_magic_mirror_weapon',
    draconic: 'chrome_dragon_slayer_cannon_weapon',
    base: 'forecaster_base',
    bag: { ...EMPTY_SAVED.bag, gruyere: 40, scales: null },
    targetScales: 500,
    scaleBonus: true,
    fuelAt: -1,
    superBrie: false,
  };

  test('an untouched form and a filled one load as they were saved', () => {
    expect(parseEntries(stored(EMPTY_SAVED))).toEqual(EMPTY_SAVED);
    expect(JSON.stringify(parseEntries(stored(EMPTY_SAVED)))).toBe(JSON.stringify(EMPTY_SAVED));
    expect(parseEntries(stored(filled))).toEqual(filled);
  });

  test('numbers are held to their fields’ ranges', () => {
    expect(
      parseEntries(stored({ ...filled, targetScales: 1e9, bag: { ...filled.bag, gruyere: -1, dragonvine: 5e9 } })),
    ).toEqual({ ...filled, targetScales: 100_000, bag: { ...filled.bag, gruyere: 0, dragonvine: 1_000_000 } });
  });

  test('a Fire Bowl choice the form does not offer is not loaded', () => {
    expect(parseEntries(stored({ ...filled, fuelAt: 42 }))).toBeUndefined();
    expect(parseEntries(stored({ ...filled, bag: { ...filled.bag, gruyere: 'some' } }))).toBeUndefined();
    expect(parseEntries(null)).toBeUndefined();
  });
});

describe('shared setup fields', () => {
  for (const [name, parse] of [
    ['Bristle Woods', bristleWoods.parseEntries],
    ['Fort Rox', fortRox.parseEntries],
    ['Moussu Picchu', moussuPicchu.parseEntries],
    ['Furoma Rift', furomaRift.parseEntries],
    ['Floating Islands', floatingIslands.parseEntries],
    ['Queso', quesoPump.parseEntries],
  ] as const) {
    test(name + ' ignores unrelated links and never copies fields outside the form', () => {
      for (const invalid of [[], ['gear'], { unrelated: 'ignore' }]) expect(parse(invalid)).toBeUndefined();
      const setup =
        name === 'Queso'
          ? { pumpLevel: 4 }
          : name === 'Floating Islands'
            ? { power: '82' }
            : { base: 'clockwork_base' };
      expect(parse({ ...setup, unrelated: 'ignore' })).toEqual(parse(setup));
      expect(parse(setup)).toMatchObject(setup);
    });
  }

  test('partial field groups keep defaults and discard unknown inventory and level keys', () => {
    const bag = moussuPicchu.parseEntries({ bag: { gruyere: null, extra: 42 } });
    expect(bag?.bag).toEqual({ ...moussuPicchu.EMPTY_SAVED.bag, gruyere: null });
    const fort = fortRox.parseEntries({ fort: { wall: 2, extra: 42 }, cheese: { extra: 'cheese' } });
    expect(fort?.fort).toEqual({ ...fortRox.EMPTY_SAVED.fort, wall: 2 });
    expect(fort?.cheese).toEqual(fortRox.EMPTY_SAVED.cheese);
    expect(furomaRift.parseEntries({ cheese: { extra: 'cheese' }, entry: 9 })?.cheese).toEqual(
      furomaRift.EMPTY_SAVED.cheese,
    );
    expect(fortRox.parseEntries({ fort: ['wall'] })).toBeUndefined();
    expect(moussuPicchu.parseEntries({ bag: 'bad' })).toBeUndefined();
  });
});
