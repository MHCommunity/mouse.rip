import { test, expect } from 'bun:test';
import { calculate, InvalidInput } from '@/lib/agents/calculate';
import { calculators } from '@/lib/agents/tools';
for (const [tool, [query]] of calculators) {
  if (tool === 'map-planner') continue; // Uses a generated asset exercised by check:agents.
  test('published example for ' + tool, async () => {
    const result = await calculate(tool, new URLSearchParams(query));
    expect(result.length).toBeGreaterThan(0);
    expect(result.join(' ')).not.toMatch(/NaN|Infinity|undefined/);
  });
}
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
