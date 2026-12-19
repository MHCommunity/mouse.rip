import { test, expect } from 'bun:test';
import { calculate, InvalidInput } from '@/lib/agents/calculate';
import { isOpenNow } from '@/lib/event-locations';
import { buildCatalog } from '@/lib/catch-rate/data';
import { estimate } from '@/lib/catch-rate/engine';
import { setupFromParams } from '@/lib/catch-rate/options';
import { percent } from '@/lib/catch-rate/share';
import { getCatchRateData } from '@/lib/game-data';
import { calculators } from '@/lib/agents/tools';
const expected: Record<string, string[]> = {
  'catch-rate-estimator': ['Meadow', 'Cheddar Cheese', 'Open this setup'],
  'best-setup': [
    'Arcane Capturing Rod Of Never Yielding Mystery + Rift Base',
    'Mouse Hot Tub + Rift Base',
    'catches per 100 hunts',
  ],
  minlucks: ['Forgotten · 68 luck'],
  'map-planner': ['Acolyte Mouse', 'Glazy Mouse'],
  'rank-up-calculator': ['500 wisdom remaining', '20 hunts'],
  'valour-rift-floors': ['Next Eclipse at floor 24', '17 · Puppetry'],
  'essence-calculator': ['13 Essence Prisms required', 'Dol · 1'],
  'queso-pump-calculator': ['Medium Queso · 338 hunts · 1723 Bland Queso'],
  'moussu-picchu-calculator': [
    '60 Arcanevines and 60 Shadowvines without Magic Essence',
    '36 Arcanevines and 36 Shadowvines with Magic Essence',
  ],
  'furoma-rift-calculator': ['770 Enerchi from empty', '90 fragments'],
  'bristle-woods-sand-calculator': ['53.75 expected hunts'],
  'fort-rox-calculator': ['Howlite Wall', '24 howlite', '5 bloodstone'],
  'floating-islands-calculator': ['Hunts to treasure · 43', 'glass · 87.60'],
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
  ]) {
    await expect(calculate(tool, new URLSearchParams(q))).rejects.toThrow(InvalidInput);
  }
});

test('a fractional wisdom average rounds the number of hunts up', async () => {
  const result = await calculate('rank-up-calculator', new URLSearchParams('wisdom=4500&perhunt=25.5'));
  const needed = Number(result[0].match(/(\d+) wisdom remaining/)![1]);
  expect(result[1]).toBe(Math.ceil(needed / 25.5) + ' hunts');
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
