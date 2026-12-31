import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import { CODEXES } from '@/lib/catch-rate/bonuses';
import { buildCatalog, POWER_TYPE_ORDER, type RawCatchRateData } from '@/lib/catch-rate/data';
import {
  attractionRate,
  catchRate,
  estimate,
  findPopulation,
  setupForTarget,
  matchShownTotals,
  minluck,
  mouseCatch,
  saltedPower,
  trapStats,
  type Setup,
} from '@/lib/catch-rate/engine';
import { percent, sharedEstimate } from '@/lib/hunt-setup/share';
import miceJson from '@/data/generated/mice.json';
import {
  EMPTY_SETUP,
  applyChanges,
  bestSetupLinkFor,
  estimatorLinkFor,
  cheesesFor,
  cheeseChoices,
  cheeseType,
  overlayOnSaved,
  resolveStage,
  setupFromParams,
  setupToParams,
  stagesFor,
} from '@/lib/hunt-setup/options';

const catalog = buildCatalog(raw as unknown as RawCatchRateData);

test('the engine reads cached unversioned catalogs and rejects unknown layouts before decoding rows', () => {
  const { formatVersion, ...legacy } = raw as unknown as RawCatchRateData;
  expect(formatVersion).toBe(1);
  expect(buildCatalog(legacy).populations).toEqual(catalog.populations);
  expect(() => buildCatalog({ ...legacy, formatVersion: 2, populations: [[]] })).toThrow(
    'Unsupported catch rate catalog format',
  );
});

/** A plain setup to change one thing at a time. */
const setup = (changes: Partial<Setup> = {}): Setup => ({
  location: 'meadow',
  stage: '-',
  cheese: 'cheddar_cheese',
  charm: '',
  weapon: 'floating_law_upgraded_weapon',
  base: 'rainbow_diamond_refractor_base',
  goldenShield: false,
  riftstalker: false,
  bonusPower: 0,
  bonusLuck: 0,
  extras: {},
  ...changes,
});
const trap = (changes: Partial<Setup> = {}) => {
  const stats = trapStats(setup(changes), catalog);
  if (!stats) throw new Error('no trap');
  return stats;
};
const against = (mouse: string, changes: Partial<Setup> = {}) =>
  mouseCatch(setup(changes), catalog, trap(changes), mouse);

test('a Technic Knight sees the opposing side penalty and the matching side bonus', () => {
  const hunt = {
    location: 'zugzwang_tower',
    stage: 'Technic Knights',
    cheese: 'super_brie_cheese',
    charm: 'super_rainbow_spore_trinket',
    goldenShield: true,
    base: 'clockwork_base',
  };
  for (const [weapon, effectiveLuck] of [
    ['blackstone_pass_weapon', 58],
    ['obvious_ambush_weapon', 73],
  ] as const) {
    const result = estimate(setup({ ...hunt, weapon }), catalog)!;
    expect(result.trap.luck).toBe(67);
    const knight = result.mice.find((m) => m.type === 'tech_knight')!;
    expect(knight.effectiveLuck).toBe(effectiveLuck);
    expect(knight.minluck).toBe(66);
    expect(knight.catchRate === 1).toBe(effectiveLuck >= knight.minluck!);
  }
});

describe('the catch formula', () => {
  test('power alone: equal trap and mouse power catches half the time', () => {
    expect(catchRate(1, 10_000, 0, 10_000)).toBe(0.5);
  });

  test('luck adds 2·L², with effectiveness capped at 140% for luck', () => {
    // E 2, luck 10: ⌊1.4 × 10⌋ = 14, so 2 × 14² = 392 on top of 2 × 1000.
    expect(catchRate(2, 1000, 10, 3000)).toBeCloseTo((2000 + 392) / (2000 + 3000), 10);
  });

  test('never more than certain, and nothing with no effectiveness', () => {
    expect(catchRate(1, 1, 1000, 10)).toBe(1);
    expect(catchRate(0, 50_000, 100, 10)).toBe(0);
  });
});

describe('minluck', () => {
  test('the least luck that guarantees a catch with no power', () => {
    // √(1900 / 2) = 30.8, so 31 luck: 2 × 31² = 1922 ≥ 1900.
    expect(minluck(1, 1900)).toBe(31);
    expect(catchRate(1, 0, 31, 1900)).toBe(1);
    expect(catchRate(1, 0, 30, 1900)).toBeLessThan(1);
  });

  test('stronger power types need less luck, up to the 140% cap', () => {
    expect(minluck(1.5, 1900)).toBe(minluck(1.4, 1900));
    expect(minluck(1.4, 1900)).toBeLessThan(minluck(1, 1900) ?? 0);
  });

  test('is never one more than needed', () => {
    // 84 / 1.4 is a hair over 60 in floating point, which used to round up to 61.
    expect(minluck(2, 14_000)).toBe(60);
    expect(catchRate(2, 0, 60, 14_000)).toBe(1);
    expect(catchRate(2, 0, 59, 14_000)).toBeLessThan(1);
  });

  test("a mouse the power type can't catch has no minluck", () => {
    expect(minluck(0, 1900)).toBeUndefined();
  });

  test('matches the minluck the site lists for nearly every mouse and power type', () => {
    let compared = 0;
    const differ: string[] = [];
    for (const mouse of miceJson as { type: string; minlucks?: Record<string, number> }[]) {
      const data = catalog.mice.get(mouse.type);
      if (!data || !mouse.minlucks) continue;
      for (const type of POWER_TYPE_ORDER) {
        const listed = mouse.minlucks[type];
        const eff = (data.effectiveness[type] ?? 0) / 100;
        if (!listed || eff <= 0) continue;
        compared++;
        if (minluck(eff, data.power) !== listed) differ.push(`${mouse.type}/${type}`);
      }
    }
    expect(compared).toBeGreaterThan(4000);
    // The update script works the listed minlucks out with this same function.
    expect(differ).toEqual([]);
  });
});

describe('trap totals', () => {
  test('a real setup matches the game: S.T.I.N.G.E.R., Rainbow Diamond Refractor, Ultimate Ancient Charm', () => {
    // The game showed 20,741 power, 83 luck, 73% attraction and Uber Fresh, with a 45% aura bonus and 6 aura luck.
    const stats = trap({ charm: 'ultimate_ancient_trinket', goldenShield: true, bonusPower: 45, bonusLuck: 6 });
    expect(stats.power).toBe(20_741);
    expect(stats.luck).toBe(83);
    expect(stats.attraction).toBe(73);
    expect(stats.freshness).toBe(6);
    expect(stats.powerType).toBe('law');
  });

  test('no trap until there is a weapon and a base', () => {
    expect(trapStats(setup({ weapon: '' }), catalog)).toBeUndefined();
    expect(trapStats(setup({ base: 'nope' }), catalog)).toBeUndefined();
  });

  test('the Golden Shield adds 7 luck', () => {
    expect(trap({ goldenShield: true }).luck - trap().luck).toBe(7);
  });

  test('the saved Lucky Codex bonus adds one luck for 2027 and ignores the expired 2026 codex', () => {
    const lucky = CODEXES.filter((book) => book.icon.endsWith('_lucky_codex_stat_item'));
    expect(lucky.map(({ id, icon }) => [id, icon])).toEqual([['lucky', '2027_lucky_codex_stat_item']]);
    expect(trap({ bonuses: ['lucky'] }).luck).toBe(trap().luck + 1);
  });

  test('two Rift pieces add 20% power bonus, three add 5 luck, and the Riftstalker Codex doubles both', () => {
    const rift = { weapon: 'rift_glacier_gatler_weapon', base: 'rift_base' };
    const two = trap(rift);
    const three = trap({ ...rift, charm: 'rift_furoma_energy_trinket' });
    const codex = trap({ ...rift, charm: 'rift_furoma_energy_trinket', riftstalker: true });
    const charmLuck = catalog.charms.get('rift_furoma_energy_trinket')?.luck ?? 0;
    const itemBonus = (catalog.weapons.get(rift.weapon)?.bonus ?? 0) + (catalog.bases.get(rift.base)?.bonus ?? 0);
    expect(two.powerBonus - itemBonus).toBe(20);
    // One piece on its own does nothing.
    const one = trap({ weapon: rift.weapon });
    expect(one.powerBonus).toBe(
      (catalog.weapons.get(rift.weapon)?.bonus ?? 0) +
        (catalog.bases.get('rainbow_diamond_refractor_base')?.bonus ?? 0),
    );
    expect(three.luck - two.luck - charmLuck).toBe(5);
    expect(codex.luck - three.luck).toBe(5);
    expect(codex.powerBonus - three.powerBonus).toBe(20);
  });

  test("power-type charms change the trap's type, except on the Golem Guardian and Isle Idol", () => {
    expect(trap({ charm: 'shadow_trinket' }).powerType).toBe('shadow');
    expect(trap({ charm: 'nanny_trinket' }).powerType).toBe('parental');
    expect(trap({ weapon: 'isle_idol_weapon', charm: 'shadow_trinket' }).powerType).toBe(
      catalog.weapons.get('isle_idol_weapon')?.powerType ?? 'missing',
    );
  });

  test('Empowered Brie and SUPER|brie+ add 20% power bonus', () => {
    expect(trap({ cheese: 'toxic_super_brie_cheese' }).powerBonus - trap().powerBonus).toBe(20);
    expect(trap({ cheese: 'super_brie_cheese', empowered: true }).powerBonus - trap().powerBonus).toBe(20);
    expect(trap({ cheese: 'cheddar_cheese', empowered: true }).powerBonus).toBe(trap().powerBonus);
  });

  test("the Golem Guardian grows from 2,500 power to its skin's full stats as it charges", () => {
    const empty = trap({ weapon: 'snow_golem_trap_weapon', extras: { golemType: 'hydro', golemCharge: 0 } });
    const full = trap({ weapon: 'snow_golem_trap_weapon', extras: { golemType: 'hydro', golemCharge: 100 } });
    expect(full.powerType).toBe('hydro');
    expect(full.power).toBeGreaterThan(empty.power);
    expect(trap({ weapon: 'snow_golem_trap_weapon', extras: { golemType: 'tactical' } }).powerType).toBe('tactical');
  });

  test('the Prestige Base grows with the highest Umbra floor', () => {
    const low = trap({ base: 'valour_rift_prestige_base', extras: { umbraFloor: 8 } });
    const high = trap({ base: 'valour_rift_prestige_base', extras: { umbraFloor: 80 } });
    expect(high.power).toBeGreaterThan(low.power);
    expect(high.luck - low.luck).toBe(2 * (Math.floor(80 / 8) - Math.floor(8 / 8)));
  });

  test('Printing Press Bases are full strength only in Folklore Forest', () => {
    const base = { base: 'folklore_printing_press_base' };
    expect(trap({ ...base, location: 'foreword_farm' }).luck - trap({ ...base, location: 'meadow' }).luck).toBe(47);
  });

  test('a charged Denture Base beats a toothless one', () => {
    const charged = trap({ base: 'denture_base' });
    const toothless = trap({ base: 'denture_base', extras: { dentureToothless: true } });
    expect(charged.power).toBeGreaterThan(toothless.power);
  });

  test('the Champion Charm gets more luck with a better Tournament Base', () => {
    const on = (base: string) => trap({ charm: 'champion_trinket', base }).luck - trap({ base }).luck;
    expect(on('champions_gold_base') - on('competitors_bronze_base')).toBe(2);
  });

  test("the Zugzwang's Tower amplifier scales power fully but luck only downwards", () => {
    const zt = { location: 'zugzwang_tower', stage: 'Technic Pawn Pincher' };
    const full = trap({ ...zt, extras: { amplifier: 100 } });
    expect(trap({ ...zt, extras: { amplifier: 175 } }).power).toBe(
      Math.ceil((full.power * 175) / 100) || full.power * 1.75,
    );
    expect(trap({ ...zt, extras: { amplifier: 175 } }).luck).toBe(full.luck);
    expect(trap({ ...zt, extras: { amplifier: 50 } }).luck).toBe(Math.floor(full.luck / 2));
    // Anywhere else the amplifier does nothing.
    expect(trap({ extras: { amplifier: 50 } })).toEqual(trap());
  });

  test('the Furoma Rift battery adds power and luck', () => {
    const furoma = { location: 'rift_furoma', stage: 'Pagoda' };
    expect(trap({ ...furoma, extras: { battery: 10 } }).luck - trap(furoma).luck).toBe(100);
    expect(trap({ extras: { battery: 10 } })).toEqual(trap());
  });

  test('pouring the Living Garden adds 5 luck and a pour bonus', () => {
    const poured = trap({ location: 'desert_oasis', stage: 'Poured' });
    const dry = trap({ location: 'desert_oasis', stage: 'Not Poured' });
    expect(poured.luck - dry.luck).toBe(5);
    expect(poured.power).toBeGreaterThan(dry.power);
  });
});

describe('special cases against particular mice', () => {
  test('sure catches', () => {
    expect(against('meadow_mouse_that_does_not_exist').catchRate).toBe(0);
    expect(against('bounty_hunter', { charm: 'sheriff_badge_trinket' })).toEqual({ catchRate: 1, minluck: 0 });
    expect(against('white', { charm: 'ultimate_trinket' }).catchRate).toBe(1);
  });

  test("Zurreal can only be caught with Zurreal's Folly", () => {
    expect(against('library_boss').catchRate).toBe(0);
  });

  test("a sure catch beats the power type, but not a mouse that can't be caught at all", () => {
    // Dragons are immune to Law, but the Ultimate Charm catches them anyway.
    expect(against('dragon').catchRate).toBe(0);
    expect(against('dragon', { charm: 'ultimate_trinket' }).catchRate).toBe(1);
    expect(against('library_boss', { charm: 'ultimate_trinket' }).catchRate).toBe(0);
  });

  test('sand and guards block even sure catches, only in the corresponding encounter', () => {
    for (const [type, location, stage, extras] of [
      ['rift_acolyte', 'rift_bristle_woods', 'Acolyte', { acolyteSand: true }],
      ['desert_boss', 'desert_warpath', 'Wave 4', { warpathGuards: true }],
      ['desert_artillery_commander', 'desert_warpath', 'Portal', { warpathGuards: true }],
    ] as const) {
      const gear = { location, stage, charm: 'ultimate_trinket' };
      expect(against(type, { ...gear, extras })).toEqual({ catchRate: 0, minluck: undefined });
      expect(against(type, gear)).toEqual({ catchRate: 1, minluck: 0 });
      expect(against('white', { ...gear, extras }).catchRate).toBe(1);
    }
  });

  test('the Anniversary traps add a 10% chance to catch', () => {
    const plain = against('big_bad_burroughs', { weapon: 'acronym_weapon' });
    const anniversary = against('big_bad_burroughs', { weapon: 'anniversary_acronym_weapon' });
    expect(plain.catchRate).toBeGreaterThan(0);
    expect(plain.catchRate).toBeLessThan(1);
    expect(anniversary.catchRate).toBeGreaterThan(plain.catchRate);
  });

  test('Dragonbane charms add power bonus only against dragons', () => {
    const draconic = { weapon: 'queso_canyon_draconic_weapon' };
    const ultimate = { ...draconic, charm: 'ultimate_dragonbane_trinket' };
    expect(against('dragon', draconic).catchRate).toBeGreaterThan(0);
    expect(against('dragon', ultimate).catchRate).toBeGreaterThan(against('dragon', draconic).catchRate);
    // Not against anything else: a mouse that isn't a dragon gets the plain formula with the trap's own stats.
    const burroughs = catalog.mice.get('big_bad_burroughs');
    const withCharm = trap(ultimate);
    const eff = (burroughs?.effectiveness.draconic ?? 0) / 100;
    expect(against('big_bad_burroughs', ultimate).catchRate).toBe(
      catchRate(eff, withCharm.power, withCharm.luck, burroughs?.power ?? 0),
    );
  });

  test('King Grub loses power with salt in the Sand Crypts', () => {
    expect(saltedPower('king_grub', 1_000_000, 0)).toBe(1_000_000);
    expect(saltedPower('king_grub', 1_000_000, 6)).toBe(1_000_000 - 6 * 50_000);
    expect(saltedPower('king_scarab', 1_000_000, 35)).toBe(1_000_000 - 30 * 25_000 - 5 * 12_500);
    const crypts = { location: 'sand_crypts', stage: '-', cheese: 'graveblossom_cheese' };
    expect(against('king_grub', { ...crypts, extras: { salt: 30 } }).catchRate).toBeGreaterThanOrEqual(
      against('king_grub', crypts).catchRate,
    );
  });

  test('Fort Rox weremice are twice as strong without the Ballista, and a sure catch half the time from level 2', () => {
    const fort = { location: 'fort_rox', stage: 'Midnight', weapon: 'acronym_weapon' };
    const none = against('werehauler', { ...fort, extras: { ballista: 0 } });
    const one = against('werehauler', { ...fort, extras: { ballista: 1 } });
    const two = against('werehauler', { ...fort, extras: { ballista: 2 } });
    expect(one.catchRate).toBeGreaterThan(none.catchRate);
    expect(two.catchRate).toBeCloseTo(one.catchRate + (1 - one.catchRate) * 0.5, 10);
  });
});

describe('populations and attraction', () => {
  test("cheese attraction rises with the trap's attraction bonus", () => {
    expect(attractionRate('cheddar_cheese', 0)).toBe(0.7);
    expect(attractionRate('cheddar_cheese', 100)).toBe(1);
    expect(attractionRate('gouda_cheese', 50)).toBeCloseTo(0.95, 10);
    expect(attractionRate('super_brie_cheese', 0)).toBe(1);
  });

  test("a charm's own population is used when there is one", () => {
    const plain = findPopulation(setup({ location: 'meadow', cheese: 'cheddar_cheese' }), catalog);
    expect(plain?.charm).toBe('-');
    const special = catalog.populations.find((population) => population.charm !== '-');
    if (!special) throw new Error('no charm population');
    const found = findPopulation(
      setup({ location: special.location, stage: special.stage, cheese: special.cheese, charm: special.charm }),
      catalog,
    );
    expect(found).toBe(special);
  });

  test("each population's attraction rates add up to 100%", () => {
    const off = catalog.populations.filter((population) => {
      const total = population.mice.reduce((sum, mouse) => sum + mouse.rate, 0);
      return Math.abs(total - 100) > 1.5;
    });
    expect(off.length / catalog.populations.length).toBeLessThan(0.02);
  });

  test('an estimate for the Meadow', () => {
    const result = estimate(setup(), catalog);
    expect(result).toBeDefined();
    if (!result) return;
    expect(result.attractionRate).toBeGreaterThan(0.7);
    expect(result.overall.attraction).toBeCloseTo(result.attractionRate * 100, 0);
    expect(result.overall.catches).toBeLessThanOrEqual(result.overall.attraction);
    for (const mouse of result.mice) {
      expect(mouse.catchRate).toBeGreaterThanOrEqual(0);
      expect(mouse.catchRate).toBeLessThanOrEqual(1);
      expect(mouse.catches).toBeCloseTo(mouse.attraction * mouse.catchRate, 10);
    }
  });

  test("what a hunt earns adds up each mouse's catches and rewards", () => {
    const result = estimate(setup(), catalog);
    if (!result) throw new Error('no estimate');
    const byType = new Map(miceJson.map((mouse) => [mouse.type, mouse]));
    const expected = result.mice.reduce(
      (sum, mouse) => sum + (mouse.catches / 100) * byType.get(mouse.type)!.points,
      0,
    );
    expect(expected).toBeGreaterThan(0);
    expect(result.perHunt.points).toBeCloseTo(expected, 6);
    expect(result.perHunt.gold).toBeGreaterThan(0);
    expect(result.perHunt.wisdom).toBeGreaterThan(0);
  });

  test('no estimate without a population', () => {
    expect(estimate(setup({ cheese: 'no_such_cheese' }), catalog)).toBeUndefined();
  });
});

describe('matching the camp', () => {
  test('works out the aura bonuses from the power and luck the game shows', () => {
    const camp = setup({ charm: 'ultimate_ancient_trinket', goldenShield: true });
    expect(matchShownTotals(camp, catalog, { power: 20_741, luck: 83 })).toEqual({
      bonusPower: 45,
      bonusLuck: 6,
      exact: true,
    });
  });

  test('a setup that already matches needs nothing extra', () => {
    const camp = setup({ charm: 'ultimate_ancient_trinket' });
    const stats = trap({ charm: 'ultimate_ancient_trinket' });
    expect(matchShownTotals(camp, catalog, { power: stats.power, luck: stats.luck })).toEqual({
      bonusPower: 0,
      bonusLuck: 0,
      exact: true,
    });
  });

  test('prefers a whole bonus, and says when nothing reproduces the power shown', () => {
    const camp = setup({ charm: 'ultimate_ancient_trinket' });
    for (const bonusPower of [5, 25, 30, 55]) {
      const stats = trapStats({ ...camp, bonusPower }, catalog)!;
      expect(matchShownTotals(camp, catalog, { power: stats.power, luck: stats.luck })).toMatchObject({
        bonusPower,
        exact: true,
      });
    }
    expect(matchShownTotals(camp, catalog, { power: 7, luck: 0 })?.exact).toBe(false);
  });

  test('an exact match reproduces luck after the Tower amplifier and rounding', () => {
    for (const amplifier of [25, 50, 75, 99, 125]) {
      const camp = setup({ location: 'zugzwang_tower', extras: { amplifier } });
      const shown = trapStats({ ...camp, bonusPower: 12.5, bonusLuck: 10 }, catalog)!;
      const match = matchShownTotals(camp, catalog, shown)!;
      expect(match.exact).toBe(true);
      const actual = trapStats({ ...camp, ...match }, catalog)!;
      expect(actual.luck).toBe(shown.luck);
      expect(actual.power).toBe(shown.power);
    }
  });

  test('a depleted amplifier never calls for bonuses that have no effect', () => {
    const camp = setup({ location: 'zugzwang_tower', extras: { amplifier: 0 } });
    expect(matchShownTotals(camp, catalog, { power: 20500, luck: 60 })).toEqual({
      bonusPower: 0,
      bonusLuck: 0,
      exact: false,
    });
  });

  test('an impossible match stays inside the bonus fields and survives a shared link', () => {
    const camp = setup({});
    const power = trapStats(camp, catalog)!.power;
    const luckOnly = matchShownTotals(camp, catalog, { power, luck: 9999 });
    expect(luckOnly).toEqual({ bonusPower: 0, bonusLuck: 1000, exact: false });
    const match = matchShownTotals(camp, catalog, { power: 99_999_999, luck: 9999 })!;
    expect(match.exact).toBe(false);
    const linked = setupFromParams(setupToParams({ ...camp, ...match }));
    expect(linked.bonusPower).toBe(match.bonusPower);
    expect(linked.bonusLuck).toBe(match.bonusLuck);
    expect(matchShownTotals(camp, catalog, { power: Infinity, luck: 0 })).toBeUndefined();
  });

  test('nothing to match without a trap', () => {
    expect(matchShownTotals(setup({ weapon: '' }), catalog, { power: 1000, luck: 10 })).toBeUndefined();
  });
});

describe('estimator options and links', () => {
  test('a setup survives the trip through a link', () => {
    const full = setup({
      location: 'fort_rox',
      stage: 'Midnight',
      cheese: 'crescent_cheese',
      charm: 'nightlight_trinket',
      goldenShield: false,
      empowered: false,
      riftstalker: true,
      bonusPower: 12.5,
      bonusLuck: 3,
      extras: { ballista: 2, cannon: 1, dragonsMight: true, golemType: 'hydro' },
    });
    expect(setupFromParams(setupToParams(full))).toEqual(full);
  });

  test('links leave out defaults, and an empty link is the empty setup', () => {
    expect(setupToParams(EMPTY_SETUP).toString()).toBe('');
    expect(setupFromParams(new URLSearchParams())).toEqual(EMPTY_SETUP);
  });

  test('a link that names only a place keeps the saved trap, shield and bonuses', () => {
    const saved =
      'location=meadow&cheese=cheddar_cheese&weapon=acronym_weapon&base=rift_base&charm=luck_trinket&gs=0&bonus_luck=5';
    const here = setupFromParams(overlayOnSaved(saved, new URLSearchParams('location=meadow')));
    expect(here).toMatchObject({ location: 'meadow', cheese: 'cheddar_cheese', weapon: 'acronym_weapon' });

    // Somewhere else: the trap comes along, the old location's stage and cheese don't.
    const moved = setupFromParams(overlayOnSaved(`${saved}&stage=Night`, new URLSearchParams('location=harbour')));
    expect(moved).toMatchObject({
      location: 'harbour',
      stage: '-',
      cheese: '',
      weapon: 'acronym_weapon',
      base: 'rift_base',
      charm: 'luck_trinket',
      goldenShield: false,
      bonusLuck: 5,
    });

    // What the link does say wins, and nothing saved is just the link.
    const named = setupFromParams(overlayOnSaved(saved, new URLSearchParams('location=harbour&cheese=brie_cheese')));
    expect(named.cheese).toBe('brie_cheese');
    expect(setupFromParams(overlayOnSaved('', new URLSearchParams('location=harbour')))).toEqual({
      ...EMPTY_SETUP,
      location: 'harbour',
    });
  });

  test("a mouse page links to a Best Setup search that can find the mouse, keeping the hunter's settings", () => {
    const href = bestSetupLinkFor(catalog, 'glazed', {
      location: 'Ice Fortress',
      stage: null,
      cheese: 'Glazed Pecan Pecorino Cheese',
    });
    expect(href).toStartWith('/best-setup?location=winter_hunt_fortress&cheese=');
    expect(href).toEndWith('&target=glazed&keep=1');

    // The link's place, cheese and target go over what was saved; the shield and bonus stay.
    const merged = overlayOnSaved(
      'location=meadow&cheese=cheddar_cheese&gs=0&bonus_luck=5',
      new URLSearchParams(href!.split('?')[1]),
    );
    expect(merged.get('location')).toBe('winter_hunt_fortress');
    expect(merged.get('target')).toBe('glazed');
    expect(merged.get('gs')).toBe('0');
    expect(merged.get('bonus_luck')).toBe('5');
  });

  test('only a mouse link resets the stage at the same location', () => {
    const saved = 'location=winter_hunt_fortress&stage=Boss&cheese=gouda_cheese&gs=0';
    const here = new URLSearchParams('location=winter_hunt_fortress');
    expect(overlayOnSaved(saved, here).get('stage')).toBe('Boss');
    const hunt = new URLSearchParams('location=winter_hunt_fortress&cheese=glazed_pecan_pecorino_cheese&target=glazed');
    const merged = setupFromParams(overlayOnSaved(saved, hunt));
    expect(merged).toMatchObject({ stage: '-', goldenShield: false });
    expect(setupForTarget(merged, catalog, 'glazed')).toBe(merged);
  });

  test('a link naming plain cheese does not inherit an empowered variant', () => {
    const saved = 'location=meadow&cheese=brie_cheese&empowered=1';
    const link = new URLSearchParams('location=meadow&cheese=super_brie_cheese');
    expect(overlayOnSaved(saved, link).has('empowered')).toBe(false);
    link.set('empowered', '1');
    expect(overlayOnSaved(saved, link).get('empowered')).toBe('1');
  });

  test('a saved charm gives way only if removing it restores the requested mouse', () => {
    const hunt = setup({
      location: 'forbidden_grove',
      stage: 'Open',
      cheese: 'magical_radioactive_blue_cheese',
      charm: 'chamber_cleaver_trinket',
    });
    expect(setupForTarget(hunt, catalog, 'black_widow')).toEqual({ ...hunt, charm: '' });
    expect(setupForTarget(hunt, catalog, 'glazed')).toBeUndefined();
    const compatible = { ...hunt, charm: 'ultimate_ancient_trinket' };
    expect(setupForTarget(compatible, catalog, 'black_widow')).toBe(compatible);
  });

  test.each([
    ['chipper', 'Treacherous Tunnels (Magnet)', 'magnet_base'],
    ['wolfskie', 'The Mad Depths (Hearthstone)', 'hearthstone_base'],
    ['iceblock', 'The Mad Depths (Ultimate Iceberg)', 'ultimate_iceberg_base'],
  ])('the estimator link for %s reproduces the base-specific sample', (mouse, stage, base) => {
    const spot = { location: 'Iceberg', stage, cheese: 'SUPER|brie+' };
    const link = estimatorLinkFor(catalog, mouse, spot)!;
    expect(link.label).toContain(catalog.bases.get(base)!.name);
    const params = new URLSearchParams(link.href.split('?')[1]);
    expect(params.get('keep')).toBe('1');
    const hunt = setupFromParams(overlayOnSaved('weapon=acronym_weapon&base=rift_base&gs=0', params));
    expect(hunt).toMatchObject({ weapon: 'acronym_weapon', base, goldenShield: false });
    expect(resolveStage(catalog, hunt.location, hunt.stage, hunt.base)).toBe(stage);
    expect(setupForTarget(hunt, catalog, mouse)).toBe(hunt);
    expect(bestSetupLinkFor(catalog, mouse, spot)).toBeUndefined();
  });

  test('a mouse that only comes with a charm gets a link that arms it', () => {
    const scholar = [...catalog.charms.values()].find((charm) => charm.name === 'Scholar Charm')!;
    const zurreal = [...catalog.mice.values()].find((mouse) => mouse.name === 'Zurreal the Eternal')!;
    const withCharm = catalog.populations.find(
      (population) => population.charm === scholar.type && population.mice.some((entry) => entry.type === zurreal.type),
    )!;
    const href = bestSetupLinkFor(catalog, zurreal.type, {
      location: catalog.locationName.get(withCharm.location)!,
      stage: withCharm.stage === '-' ? null : withCharm.stage,
      cheese: catalog.cheeseName.get(withCharm.cheese)!,
      charm: 'Scholar Charm',
    });
    expect(href).toContain(`charm=${scholar.type}`);
  });

  test("no link when the catch rate data doesn't have the mouse there", () => {
    const spot = { location: 'Meadow', stage: null, cheese: 'Cheddar Cheese' };
    expect(bestSetupLinkFor(catalog, 'glazed', spot)).toBeUndefined();
    expect(bestSetupLinkFor(catalog, 'glazed', { ...spot, location: 'Nowhere' })).toBeUndefined();
    expect(bestSetupLinkFor(catalog, 'glazed', { ...spot, charm: 'No Such Charm' })).toBeUndefined();
  });

  test('a location opens on the cheese most hunted there, not the first in the alphabet', () => {
    const pick = (location: string) => applyChanges(catalog, { ...EMPTY_SETUP }, { location });
    for (const location of ['mountain', 'meadow', 'fort_rox', 'pollution_outbreak']) {
      const setup = pick(location);
      const here = catalog.populations.filter(
        (population) =>
          population.location === location && population.stage === setup.stage && population.charm === '-',
      );
      const most = Math.max(...here.map((population) => population.sample));
      expect(here.find((population) => population.cheese === setup.cheese)?.sample, location).toBe(most);
    }
    expect(pick('mountain').cheese).not.toBe('abominable_asiago_cheese');
  });

  test('junk in a link falls back to defaults', () => {
    const parsed = setupFromParams(new URLSearchParams('bonus_power=abc&ballista=&gs=maybe&amp=12x'));
    expect(parsed.bonusPower).toBe(0);
    expect(parsed.extras.ballista).toBeUndefined();
    expect(parsed.extras.amplifier).toBeUndefined();
    expect(parsed.goldenShield).toBe(true);
  });

  test('Iceberg shows each stage once, and the base picks the version', () => {
    const stages = stagesFor(catalog, 'iceberg');
    expect(stages).toContain('Bombing Run');
    expect(stages.some((stage) => stage.includes('(Magnet)'))).toBe(false);
    expect(resolveStage(catalog, 'iceberg', 'Bombing Run', 'magnet_base')).toBe('Bombing Run (Magnet)');
    expect(resolveStage(catalog, 'iceberg', 'Bombing Run', 'rift_base')).toBe('Bombing Run');
    // A base with no version of this stage keeps the plain one.
    expect(resolveStage(catalog, 'iceberg', 'Brutal Bulwark', 'magnet_base')).toBe('Brutal Bulwark');
  });

  test('every location has cheeses for each of its stages', () => {
    for (const location of catalog.locations) {
      for (const stage of stagesFor(catalog, location.id)) {
        expect(cheesesFor(catalog, location.id, stage).length, `${location.id} ${stage}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('catch rate inputs and previews', () => {
  test('auras stack once and a codex page follows the equipped power type', () => {
    const config = setupFromParams(
      new URLSearchParams('bonuses=chrome,slayer,chrome,lightning,lucky,magic,sugar,invalid'),
    );
    expect(config.bonuses).toEqual(['chrome', 'slayer', 'lightning', 'lucky', 'magic']);
    const bonuses = config.bonuses;
    const boosted = trap({ bonuses });
    expect(boosted.luck).toBe(trap().luck + 11);
    expect(boosted.powerBonus).toBe(trap().powerBonus + 25);
    const weapon = 'dark_magic_mirror_weapon';
    expect(trap({ bonuses, weapon }).powerBonus).toBe(trap({ weapon }).powerBonus + 30);
    expect(setupFromParams(setupToParams(config))).toEqual(config);
    expect(trap({ bonuses: ['maze'] }).luck).toBe(trap().luck);
    expect(trap({ location: 'labyrinth', bonuses: ['maze'] }).luck).toBe(trap().luck + 5);
  });
  test('Motif-Index volumes follow the candidate power type and stack with Valour pages', () => {
    const bonuses = ['motif-law-power', 'motif-law-luck', 'motif-shadow-luck', 'magic'];
    expect(trap({ bonuses }).powerBonus).toBe(trap().powerBonus + 20);
    expect(trap({ bonuses }).luck).toBe(trap().luck + 5);
    const weapon = 'dark_magic_mirror_weapon';
    expect(trap({ bonuses, weapon }).powerBonus).toBe(trap({ weapon }).powerBonus + 5);
    expect(trap({ bonuses, weapon }).luck).toBe(trap({ weapon }).luck + 5);
  });

  test('manual power and luck already include the shield, equipment bonuses and cheese', () => {
    const manual = { power: 13200, luck: 55, powerType: 'shadow', attraction: 15 };
    const totals = setup({
      ...EMPTY_SETUP,
      manual,
      location: 'fort_rox',
      stage: 'Midnight',
      cheese: 'crescent_cheese',
    });
    const gear = setup({ ...totals, manual: undefined, weapon: 'dark_magic_mirror_weapon', base: 'clockwork_base' });
    expect(estimate(totals, catalog)?.overall).toEqual(estimate(gear, catalog)?.overall);
    expect(
      trap({ ...totals, bonusPower: 45, bonusLuck: 10, bonuses: ['slayer'], cheese: 'toxic_super_brie_cheese' }),
    ).toMatchObject(manual);
    expect(setupFromParams(setupToParams(totals))).toEqual(totals);
    expect(trapStats({ ...totals, manual: { powerType: 'shadow' } }, catalog)).toBeUndefined();
  });
  test('common cheeses lead the picker in progression order, including inferred and sampled variants', () => {
    const common = [
      'Cheddar Cheese',
      'Marble Cheese',
      'Swiss Cheese',
      'Brie Cheese',
      'Gouda Cheese',
      'SUPER|brie+',
      'Empowered SUPER|brie+',
    ];
    const names = (location: string) => cheeseChoices(catalog, location, '-').map((choice) => choice.name);
    expect(names('meadow').slice(0, common.length)).toEqual(common);
    expect(names('zugzwang_library').slice(0, 4)).toEqual(common.slice(3));
    expect(
      cheesesFor(catalog, 'meadow', '-')
        .map((c) => c.name)
        .slice(0, 6),
    ).toEqual(common.slice(0, 6));
  });

  test('both kinds of SUPER|brie+ appear once and the empowered version survives changes of sample', () => {
    const id = 'toxic_super_brie_cheese';
    for (const location of ['meadow', 'zugzwang_library']) {
      const choices = cheeseChoices(catalog, location, '-');
      expect(choices.filter((c) => c.value === id)).toHaveLength(1);
      expect(choices.filter((c) => c.value === 'super_brie_cheese')).toHaveLength(1);
    }
    const imported = applyChanges(catalog, setup({ cheese: id }), {});
    expect(imported.cheese).toBe('super_brie_cheese');
    expect(cheeseType(imported)).toBe(id);
    expect(trap(imported).powerBonus).toBe(trap().powerBonus + 20);
    const moved = applyChanges(catalog, imported, { location: 'zugzwang_library' });
    expect(moved.cheese).toBe(id);
    expect(cheeseType(applyChanges(catalog, moved, { location: 'meadow' }))).toBe(id);
  });
  test('a preview uses the same calculation as a shared setup and ignores unrelated text', () => {
    const plain = setupToParams(setup({ bonuses: ['slayer', 'lightning'] }));
    const shared = sharedEstimate(catalog, plain)!;
    plain.set('rate', 'Made up');
    plain.set('title', 'Made up');
    expect(sharedEstimate(catalog, plain)).toEqual(shared);
    expect(sharedEstimate(catalog, new URLSearchParams('location=meadow&type=bogus&power=1&luck=5'))).toBeUndefined();
    expect(sharedEstimate(catalog, new URLSearchParams('location=meadow'))).toBeUndefined();
  });
});

describe('percent', () => {
  test('a rate short of 100 never reads as 100%', () => {
    expect(percent(99.95)).toBe('99.9%');
    expect(percent(99.999, 2)).toBe('99.99%');
    expect(percent(100)).toBe('100%');
    // A sum that should be 100 but stops short in floating point.
    expect(percent(99.99999999999)).toBe('100%');
    expect(percent(70.04)).toBe('70.0%');
    expect(percent(70.06)).toBe('70.1%');
  });
});
