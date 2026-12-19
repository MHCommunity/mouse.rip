import { expect, test } from 'bun:test';
import { bestStrategy, calculateStrategies } from '@/app/queso-pump-calculator/calc';
const plan = { nachore: 1000, pumpLevel: 6, useOesb: false, useQpc: false, useMagicEssence: true };
const perfect = { river: 100, plains: [100, 100, 100, 100], quarry: [100, 100, 100, 100, 100] };
test('old Queso plans still assume a catch every hunt', () => {
  const old = calculateStrategies(plan);
  expect(calculateStrategies({ ...plan, rates: perfect })).toEqual(old);
  expect(bestStrategy(old)).toMatchObject({ hunts: 307, blandQueso: 5681 });
});
test('Quarry and Plains misses feed back into crafting, leaf and pump requirements', () => {
  const choices = calculateStrategies({
    ...plan,
    rates: { river: 95, plains: [85, 85, 85, 85], quarry: [75, 75, 75, 75, 75] },
  });
  expect(bestStrategy(choices)).toMatchObject({
    mining: 39,
    farming: 161,
    pumping: 287,
    hunts: 487,
    blandQueso: 8142,
    magicEssence: 81,
    essenceSavedHunts: 806,
  });
  expect(calculateStrategies({ ...plan, rates: { ...perfect, river: 62.5 } })[3].pumping).toBe(304);
});
test('zero rates rule out only strategies that depend on that stage and cheese', () => {
  const tiers = (rates: typeof perfect) => calculateStrategies({ ...plan, rates }).map((s) => s.tier);
  expect(tiers({ ...perfect, plains: [0, 100, 100, 100] })).toEqual([0]);
  expect(tiers({ ...perfect, quarry: [100, 0, 100, 100, 100] })).toEqual([0, 2, 3, 4]);
  expect(tiers({ ...perfect, river: 0 })).toEqual([]);
});
test('Super and Extreme pump charms add two and four pumps to each catch', () => {
  const pumping = (pumpCharm?: 'pump' | 'super' | 'extreme') =>
    calculateStrategies({ ...plan, useQpc: pumpCharm !== undefined, pumpCharm })[0].pumping;
  const none = pumping();
  // Level 6 pumps 30 a catch, so each charm divides the pumping hunts by 2, 3 and 5.
  expect(pumping('pump')).toBe(Math.ceil(none / 2));
  expect(pumping('super')).toBe(Math.ceil(none / 3));
  expect(pumping('extreme')).toBe(Math.ceil(none / 5));
});
