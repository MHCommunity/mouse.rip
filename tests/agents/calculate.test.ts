import { test, expect } from 'bun:test';
import { calculate, InvalidInput } from '@/lib/agents/calculate';
import { isOpenNow } from '@/lib/event-locations';
import { buildCatalog } from '@/lib/catch-rate/data';
import { estimate } from '@/lib/catch-rate/engine';
import { setupFromParams } from '@/lib/catch-rate/options';
import { percent } from '@/lib/catch-rate/share';
import { getCatchRateData } from '@/lib/game-data';
import { calculators } from '@/lib/agents/tools';
import { formatCount } from '@/utils';
const expected: Record<string, string[]> = {
  'catch-rate-estimator': ['Meadow', 'Cheddar Cheese', 'Open this setup'],
  'best-setup': [
    'Arcane Capturing Rod Of Never Yielding Mystery + Rift Base',
    'Mouse Hot Tub + Rift Base',
    'catches per 100 hunts',
  ],
  minlucks: ['Forgotten: 68 luck'],
  'map-planner': ['Acolyte Mouse', 'Glazy Mouse'],
  'rank-up-calculator': ['500 wisdom remaining', '20 hunts'],
  'valour-rift-floors': ['Next Eclipse at floor 24', 'Floor 17: Puppetry'],
  'essence-calculator': ['13 Essence Prisms required', 'Dol: 1'],
  'queso-pump-calculator': ['Medium Queso: 338 hunts, 1,723 Bland Queso'],
  'moussu-picchu-calculator': [
    '60 Arcanevines and 60 Shadowvines without Magic Essence',
    '36 Arcanevines and 36 Shadowvines with Magic Essence',
  ],
  'furoma-rift-calculator': ['770 Enerchi from empty', '90 fragments'],
  'bristle-woods-sand-calculator': ['53.75 expected hunts'],
  'fort-rox-calculator': ['Howlite Wall', '24 Howlite', '5 Bloodstone', '105,000 gold'],
  'floating-islands-calculator': ['Hunts to treasure: 43', 'Sky Glass: 87.60', "Corsair's Curd: 0.00"],
  'valour-rift-simulator': ['over 2,000 runs', 'Cores of the Eclipse', 'Ends past Eclipse'],
  'fiery-warpath-calculator': ['hunts to clear wave 1', 'pieces of cheese'],
  'sunken-city-calculator': ['metres deep', '190 hunts before the oxygen runs out'],
  'bountiful-beanstalk-calculator': ['hunts a run', 'Golden Goose Eggs net a run'],
  'item-farming-planner': ['20 × [Ancient Relic]', 'a hunt', 'Open this plan'],
  'cheese-cost-calculator': [
    'gold for 10 Runic Cheese at shop prices',
    '[Gouda Cheese](https://mouse.rip/items/gouda-cheese)',
  ],
};
for (const [tool, [query]] of calculators) {
  test('published example for ' + tool, async () => {
    const result = await calculate(tool, new URLSearchParams(query));
    for (const answer of expected[tool]) expect(result.join(' ')).toContain(answer);
    expect(result.join(' ')).not.toMatch(/NaN|Infinity|undefined/);
  });
}
test('encounter rates and catches per hunt agree with the individual mouse estimates', async () => {
  const query = new URLSearchParams(calculators.get('catch-rate-estimator')![0]);
  const { mice } = estimate(setupFromParams(query), buildCatalog(getCatchRateData()))!;
  const visits = mice.reduce((total, mouse) => total + mouse.attraction, 0);
  const catches = mice.reduce((total, mouse) => total + mouse.attraction * mouse.catchRate, 0);
  expect(visits).toBeGreaterThan(0);
  expect(visits).toBeLessThan(100);
  const result = (await calculate('catch-rate-estimator', query)).join(' ');
  expect(result).toContain(percent((100 * catches) / visits) + ' estimated catch rate per encounter');
  expect(result).toContain(percent(visits) + ' attraction');
  expect(result).toContain(catches.toFixed(1) + ' catches per 100 hunts');
});

test('reject impossible or unbounded setups', async () => {
  for (const [tool, q] of [
    ['minlucks', 'mouse=no-such-mouse'],
    ['rank-up-calculator', 'wisdom=-5'],
    ['rank-up-calculator', 'wisdom=5&perhunt=0'],
    ['rank-up-calculator', 'wisdom=5&pehrunt=10'],
    ['minlucks', 'mouse=acolyte&mouse=glazed'],
    ['catch-rate-estimator', 'location=meadow&cheese=cheddar_cheese&weapon=unknown&base=rift_base'],
    ['valour-rift-floors', 'floor=1e20'],
    ['fort-rox-calculator', 'order=wall,wall,wall,wall'],
    ['catch-rate-estimator', 'location=meadow&cheese=invalid&type=physical&luck=10&power=1000'],
    ['rank-up-calculator', 'wisdom=4500&weapon=no_such_weapon&base=wooden_base'],
    ['rank-up-calculator', 'wisdom=4500&weapon=tacky_glue_trap_weapon'],
    ['valour-rift-simulator', 'speed=11&sync=7&siphon=5&ultimate=all'],
    ['valour-rift-simulator', 'speed=10&sync=7&siphon=5&ultimate=none'],
    ['fiery-warpath-calculator', 'wave=4&catch=80'],
    ['sunken-city-calculator', 'canisters=5&catch=80'],
    ['sunken-city-calculator', 'canisters=200&catch=80&charm=power_trinket'],
    [
      'bountiful-beanstalk-calculator',
      'area=attic&room=egg&quality=ultimate&cheese=royal_beanster_cheese&catch=45&boss=30&cc=1&feather=quill',
    ],
    ['cheese-cost-calculator', 'cheese=no_such_cheese&quantity=10&title=baron_baroness'],
    ['item-farming-planner', 'item=no-such-item&quantity=20&type=arcane&power=20000&luck=40'],
    ['item-farming-planner', 'item=ancient-relic-collectible&quantity=20&weapon=no_such_weapon&base=wooden_base'],
    ['cheese-cost-calculator', 'cheese=runic_cheese&quantity=1.5&title=baron_baroness'],
  ]) {
    await expect(calculate(tool, new URLSearchParams(q))).rejects.toThrow(InvalidInput);
  }
});

test('large results use thousands separators and singular counts', async () => {
  const fortRox = (
    await calculate('fort-rox-calculator', new URLSearchParams(calculators.get('fort-rox-calculator')![0]))
  ).join(' ');
  expect(fortRox).not.toMatch(/\d{4,} gold/);
  const one = await calculate('rank-up-calculator', new URLSearchParams('wisdom=1999&perhunt=10'));
  expect(one).toEqual(['Novice → Recruit: 1 wisdom remaining', '1 hunt']);
  const big = await calculate('rank-up-calculator', new URLSearchParams('wisdom=0&target=fabled'));
  expect(big[0]).toBe('Novice → Fabled: 3,897,476,106 wisdom remaining');
});

test('a fractional wisdom average rounds the number of hunts up', async () => {
  const result = await calculate('rank-up-calculator', new URLSearchParams('wisdom=4500&perhunt=25.5'));
  const needed = Number(result[0].match(/([\d,]+) wisdom remaining/)![1].replaceAll(',', ''));
  expect(result[1]).toBe(formatCount(Math.ceil(needed / 25.5), 'hunt'));
});

test('a trap lists the best places to earn wisdom', async () => {
  const rows = await calculate(
    'rank-up-calculator',
    new URLSearchParams('wisdom=4500&weapon=tacky_glue_trap_weapon&base=wooden_base'),
  );
  expect(rows[0]).toBe('Recruit → Apprentice: 500 wisdom remaining');
  expect(rows.slice(1).length).toBeGreaterThan(0);
  for (const row of rows.slice(1)) expect(row).toMatch(/wisdom per hunt/);
  expect(rows.join(' ')).not.toContain('](/');
});

test('the wisdom ranking takes stages with only one mouse only with bosses=1', async () => {
  const trap = 'wisdom=0&weapon=500_pound_spiked_crusher_weapon&base=wooden_base_with_target';
  const rows = await calculate('rank-up-calculator', new URLSearchParams(trap));
  expect(rows.join(' ')).not.toContain('Ice Fortress (Boss)');
  const bosses = await calculate('rank-up-calculator', new URLSearchParams(trap + '&bosses=1'));
  expect(bosses[1]).toStartWith('Ice Fortress (Boss)');
  await expect(calculate('rank-up-calculator', new URLSearchParams(trap + '&bosses=0'))).rejects.toThrow(InvalidInput);
  await expect(calculate('rank-up-calculator', new URLSearchParams('wisdom=0&bosses=1'))).rejects.toThrow(InvalidInput);
});

test('a whole map of 40 mice plans in one calculation', async () => {
  const mice = Array.from({ length: 40 }, (_, i) => ['white', 'grey', 'brown', 'acolyte', 'glazed'][i % 5]).join(',');
  expect((await calculate('map-planner', new URLSearchParams('mice=' + mice))).join(' ')).toContain('Glazy Mouse');
  await expect(calculate('map-planner', new URLSearchParams('mice=' + mice + ',white'))).rejects.toThrow(InvalidInput);
});

test('ranked alternatives never crowd out a clue and unavailable areas are flagged', async () => {
  const rows = await calculate('map-planner', new URLSearchParams('mice=white,grey,brown,acolyte'));
  expect(rows.length).toBeLessThanOrEqual(10);
  for (const mouse of ['White', 'Grey', 'Brown', 'Acolyte']) expect(rows.join(' ')).toContain(mouse + ' Mouse');
  const birthday = await calculate('map-planner', new URLSearchParams('mice=birthday'));
  expect(birthday.join(' ')).toContain('SUPER|brie+ Factory');
  expect(birthday.join(' ').includes('closed at last update')).toBe(!isOpenNow('SUPER|brie+ Factory'));
});
test('reject setup values the interactive parser would silently change', async () => {
  const gear = 'location=meadow&cheese=cheddar_cheese&weapon=acronym_weapon&base=rift_base&';
  for (const bad of [
    'bonus_luck=900000',
    'bonus_power=-101',
    'battery=11',
    'ballista=4',
    'codex=maybe',
    'golem_type=missing',
    'empowered=1',
  ]) {
    await expect(calculate('catch-rate-estimator', new URLSearchParams(gear + bad))).rejects.toThrow(InvalidInput);
  }
  expect((await calculate('catch-rate-estimator', new URLSearchParams(gear + 'bonus_luck=5'))).join(' ')).toContain(
    'bonus_luck=5',
  );
});

test('totals refuse the flags they already include', async () => {
  const run = (q: string) => calculate('catch-rate-estimator', new URLSearchParams(q));
  const totals = 'location=meadow&cheese=cheddar_cheese&type=physical&power=1000&luck=10';
  await expect(run(totals + '&gs=0')).rejects.toThrow(InvalidInput);
  await expect(run(totals + '&codex=1')).rejects.toThrow(InvalidInput);
  expect(await run(totals + '&gs=1&codex=0')).toEqual(await run(totals));
});

test('a parameter at its default gives the same answer as leaving it out', async () => {
  const run = async (q: string) => (await calculate('catch-rate-estimator', new URLSearchParams(q))).join('\n');
  const equipped = 'location=meadow&cheese=cheddar_cheese&weapon=acronym_weapon&base=rift_base';
  const defaults = '&bonus_power=0&bonus_luck=0&codex=0&empowered=0&toothless=0&guards=0&dragons_might=0&gs=1';
  expect(await run(equipped + defaults)).toBe(await run(equipped));
  await expect(run(equipped + '&toothless=2')).rejects.toThrow(InvalidInput);
  await expect(run(equipped + '&shield=0')).rejects.toThrow(InvalidInput);
});

test('a mouse can be named by type, page slug, or name', async () => {
  const minlucks = (mouse: string) => calculate('minlucks', new URLSearchParams({ mouse }));
  const acolyte = await minlucks('acolyte');
  for (const name of ['Acolyte', 'Acolyte Mouse', ' acolyte mouse ']) expect(await minlucks(name)).toEqual(acolyte);
  expect((await minlucks('Glazy'))[0]).toBe('Glazy Mouse');
  const plan = (mice: string) => calculate('map-planner', new URLSearchParams({ mice }));
  expect(await plan('Acolyte Mouse,Glazy,glazed')).toEqual(await plan('acolyte,glazed'));
  await expect(plan('acolyte,No Such Mouse')).rejects.toThrow(InvalidInput);
});
