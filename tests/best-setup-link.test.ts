import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import { calculate } from '@/lib/agents/calculate';
import { calculators } from '@/lib/agents/tools';
import { bestSetups, shownScore, type Goal } from '@/lib/catch-rate/best-setup';
import {
  ITEM_PARAMS,
  NO_ITEMS,
  goalFromParams,
  isEmpty,
  knownItems,
  ownedFromParams,
  ownedToStorage,
  parseOwned,
  sameItems,
  settingsFromParams,
  settingsToParams,
  type Settings,
} from '@/lib/hunt-setup/best-setup-link';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { EMPTY_SETUP, applyChanges } from '@/lib/hunt-setup/options';
import { percent } from '@/lib/catch-rate/percent';

const catalog = buildCatalog(raw as unknown as RawCatchRateData);

describe('Best setup settings as a link', () => {
  const settings = (changes: Partial<Settings> = {}): Settings => ({
    setup: {
      ...EMPTY_SETUP,
      manual: undefined,
      location: 'fort_rox',
      stage: 'Midnight',
      cheese: 'crescent_cheese',
      charm: 'power_trinket',
      goldenShield: false,
      bonusLuck: 3,
      bonuses: ['chrome'],
      extras: { ballista: 2, cannon: 1 },
    },
    goal: { kind: 'catches' },
    tryCharms: false,
    bis: false,
    ...changes,
  });

  test('every goal reads back as it was written', () => {
    const goals: Goal[] = [
      { kind: 'catches' },
      { kind: 'catchRate' },
      { kind: 'points' },
      { kind: 'gold' },
      { kind: 'mouse', mouse: 'nightmancer' },
    ];
    for (const goal of goals) {
      const params = settingsToParams(settings({ goal }));
      expect(goalFromParams(params)).toEqual(goal);
      expect(settingsFromParams(params)).toEqual(settings({ goal }));
    }
    // "Most catches" is the default, so its link names no aim.
    expect(settingsToParams(settings()).has('aim')).toBe(false);
    expect(settingsToParams(settings({ goal: { kind: 'catchRate' } })).get('aim')).toBe('catchRate');
  });

  test('the two switches read back, and are left out of a link when off', () => {
    const on = settings({ tryCharms: true, bis: true });
    expect(settingsFromParams(settingsToParams(on))).toEqual(on);
    const off = settingsToParams(settings());
    expect(off.has('try_charms')).toBe(false);
    expect(off.has('bis')).toBe(false);
  });

  test('a link leaves out the weapon and base, which are what the search finds', () => {
    const params = settingsToParams(
      settings({ setup: { ...settings().setup, weapon: 'dark_magic_mirror_weapon', base: 'clockwork_base' } }),
    );
    expect(params.has('weapon')).toBe(false);
    expect(params.has('base')).toBe(false);
    expect(settingsFromParams(params)).toEqual(settings());
  });

  test('a target wins over an aim, and an aim the tool does not know means most catches', () => {
    expect(goalFromParams(new URLSearchParams('aim=gold&target=nightmancer'))).toEqual({
      kind: 'mouse',
      mouse: 'nightmancer',
    });
    for (const aim of ['', 'catches', 'mouse', 'constructor', 'GOLD']) {
      expect(goalFromParams(new URLSearchParams({ aim }))).toEqual({ kind: 'catches' });
    }
    expect(settingsFromParams(new URLSearchParams())).toEqual({
      setup: { ...EMPTY_SETUP, manual: undefined },
      goal: { kind: 'catches' },
      bis: false,
      tryCharms: false,
    });
  });

  test('trap totals in a link are not carried over: they describe one trap, not a search', () => {
    const linked = settingsFromParams(new URLSearchParams('location=meadow&type=arcane&power=5000&luck=20'));
    expect(linked.setup.manual).toBeUndefined();
    expect(linked.setup.location).toBe('meadow');
  });
});

describe("a hunter's item list, saved and in a link", () => {
  const items = {
    weapons: ['dark_magic_mirror_weapon', 'acronym_weapon'],
    bases: ['clockwork_base'],
    charms: ['power_trinket'],
  };

  test('the saved list reads back, with whether the search was down to it', () => {
    expect(parseOwned(ownedToStorage(items, true))).toEqual({ items, mineOnly: true });
    expect(parseOwned(ownedToStorage(items, false))).toEqual({ items, mineOnly: false });
    expect(parseOwned(ownedToStorage(NO_ITEMS, false))).toEqual({ items: NO_ITEMS, mineOnly: false });
  });

  test('anything else under the key is no list, and stray entries are dropped', () => {
    for (const stored of ['', 'not json', 'null', '7', '"weapons"']) expect(parseOwned(stored)).toBeNull();
    expect(parseOwned('[]')).toEqual({ items: NO_ITEMS, mineOnly: true });
    expect(parseOwned(JSON.stringify({ weapons: ['a', 7, null, 'b'], bases: 'clockwork_base', all: 'yes' }))).toEqual({
      items: { weapons: ['a', 'b'], bases: [], charms: [] },
      mineOnly: true,
    });
  });

  test('a link carries each list by its own parameter', () => {
    const params = new URLSearchParams({
      own_weapons: items.weapons.join(','),
      own_bases: items.bases.join(','),
      own_charms: items.charms.join(','),
    });
    expect(ownedFromParams(params)).toEqual(items);
    expect(ownedFromParams(new URLSearchParams('own_weapons=a,,b,a, b , '))).toEqual({
      weapons: ['a', 'b'],
      bases: [],
      charms: [],
    });
    // The parameters with nothing in them are not a list to switch to.
    expect(ownedFromParams(new URLSearchParams('own_weapons=&own_bases='))).toBeNull();
    expect(ownedFromParams(new URLSearchParams('location=meadow'))).toBeNull();
  });

  test('lists compare by what is in them, not by order', () => {
    expect(sameItems(items, { ...items, weapons: [...items.weapons].reverse() })).toBe(true);
    expect(sameItems(items, { ...items, charms: [] })).toBe(false);
    expect(sameItems({ ...items, weapons: ['acronym_weapon', 'acronym_weapon'] }, items)).toBe(false);
    expect(sameItems(items, { ...items, weapons: [...items.weapons, 'acronym_weapon'] })).toBe(true);
    expect(isEmpty(NO_ITEMS)).toBe(true);
    expect(isEmpty(items)).toBe(false);
  });

  test('only items the game data has are counted, each once', () => {
    expect(
      knownItems(
        {
          weapons: ['dark_magic_mirror_weapon', 'next_week_weapon', 'dark_magic_mirror_weapon'],
          bases: ['clockwork_base', 'constructor'],
          // A base's id is not a charm.
          charms: ['power_trinket', 'clockwork_base'],
        },
        catalog,
      ),
    ).toEqual({ weapons: ['dark_magic_mirror_weapon'], bases: ['clockwork_base'], charms: ['power_trinket'] });
    expect(knownItems(items, catalog)).toEqual(items);
  });
});

describe("the Markdown answer's address, opened as the page", () => {
  // /best-setup.md?… ranks the weapons and bases it is given by catch rate. Take ".md" off and the page reads the
  // same lists and ranks the same way, so the two agree.
  const query = () => new URLSearchParams(calculators.get('best-setup')![0]);

  test('names the same items and the same goal', () => {
    const params = query();
    expect(ownedFromParams(params)).toEqual({
      weapons: params.get('weapons')!.split(','),
      bases: params.get('bases')!.split(','),
      charms: [],
    });
    expect(goalFromParams(params)).toEqual({ kind: 'catchRate' });
    // An aim in the link is still the one used, and a hunter's own list comes before the answer's.
    expect(goalFromParams(new URLSearchParams(query() + '&aim=gold'))).toEqual({ kind: 'gold' });
    expect(goalFromParams(new URLSearchParams(query() + '&aim=catches'))).toEqual({ kind: 'catches' });
    expect(ownedFromParams(new URLSearchParams(query() + '&own_weapons=sentinel_weapon'))?.weapons).toEqual([
      'sentinel_weapon',
    ]);
    for (const param of ['own_weapons', 'own_bases', 'own_charms', 'weapons', 'bases']) {
      expect(ITEM_PARAMS).toContain(param);
    }
  });

  test('ranks the setups in the order the answer lists them', async () => {
    const params = query();
    const lines = await calculate('best-setup', params);
    const { setup, goal } = settingsFromParams(params);
    const owned = knownItems(ownedFromParams(params)!, catalog);
    const results = bestSetups(applyChanges(catalog, setup, {}), catalog, { ...owned, charms: [] }, goal, 10);
    expect(results.length).toBeGreaterThan(1);
    expect(lines).toHaveLength(results.length);
    results.forEach((result, i) => {
      const gear = catalog.weapons.get(result.weapon)!.name + ' + ' + catalog.bases.get(result.base)!.name;
      expect(lines[i]).toContain('[' + gear + ']');
      // The page's leading figure for a row is the catch rate the answer gives.
      expect(lines[i]).toStartWith(percent(shownScore(result, goal)) + ' estimated catch rate');
    });
    // The page's own address for this search names the goal and leaves the items out.
    expect(settingsToParams({ setup, goal, tryCharms: false }).toString()).toBe(
      'location=meadow&cheese=cheddar_cheese&aim=catchRate',
    );
  });
});

test('targeted machine answers reject impossible winners and carry through a working trap', async () => {
  const hunt =
    'location=acolyte_realm&cheese=runic_cheese&target=acolyte&bases=stone_base&weapons=mouse_deathbot_weapon';
  const none = await calculate('best-setup', new URLSearchParams(hunt));
  expect(none).toEqual(['No tested setup can catch Acolyte Mouse. Try a Forgotten weapon.']);
  const [answer] = await calculate(
    'best-setup',
    new URLSearchParams(hunt + ',chrome_floating_forgotten_upgraded_weapon'),
  );
  expect(answer).toContain('Acolyte Mouse');
  expect(answer).toContain('target=acolyte');
  const params = new URL(answer.match(/\((https:.*)\)$/)![1]).searchParams;
  const details = await calculate('catch-rate-estimator', params);
  expect(details[1]).toBe(answer.split(' with [')[0]);
  expect(details[1]).toContain('8.30% attraction per hunt');
});
