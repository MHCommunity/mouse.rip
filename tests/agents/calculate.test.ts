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
    ['valour-rift-floors', 'floor=1e20'],
    ['fort-rox-calculator', 'order=wall,wall,wall,wall'],
    ['catch-rate-estimator', 'location=meadow&cheese=invalid&type=physical&luck=10&power=1000'],
  ]) {
    await expect(calculate(tool, new URLSearchParams(q))).rejects.toThrow(InvalidInput);
  }
});
