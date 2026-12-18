import { expect, test } from 'bun:test';
import { isEventLocation, preferYearRound } from '@/lib/event-locations';
import { getItemSources } from '@/lib/item-sources';
import { cheeseHunts } from '@/lib/cheese-hunts';
import { getAllMice, getMouseAttraction } from '@/lib/game-data';

test('event areas are the ones without a location page', () => {
  for (const name of ["Ronza's Traveling Shoppe", 'Ice Fortress', 'Gloomy Greenwood', 'Event Area'])
    expect(isEventLocation(name)).toBe(true);
  // MHCT's names for twisted stages share a year-round page.
  for (const name of ['Meadow', 'Twisted Garden', 'Cursed City', 'Sand Crypts'])
    expect(isEventLocation(name)).toBe(false);
});

test('event rows go only when somewhere else works all year', () => {
  const rows = ['Meadow', 'Ice Fortress'];
  expect(preferYearRound(rows, (name) => name)).toEqual(['Meadow']);
  expect(preferYearRound(['Ice Fortress'], (name) => name)).toEqual(['Ice Fortress']);
});

test('cheese sold year-round leaves out Ronza', () => {
  const shops = getItemSources('brie_cheese').shops.map((row) => row.shop);
  expect(shops.length).toBeGreaterThan(0);
  expect(shops).not.toContain("Ronza's Traveling Shoppe");
  expect(cheeseHunts('brie_cheese').some((hunt) => isEventLocation(hunt.name))).toBe(false);
});

test('Glazy keeps Ice Fortress, the only place it lives', () => {
  const glazy = getAllMice().find((mouse) => mouse.type === 'glazed')!;
  expect(getMouseAttraction(glazy.id).map((row) => row.location)).toContain('Ice Fortress');
});
