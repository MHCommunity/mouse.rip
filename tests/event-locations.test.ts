import { expect, test } from 'bun:test';
import events from '@/data/generated/environments-events.json';
import { isEventLocation, isOpenNow, preferOpen } from '@/lib/event-locations';
import { getItemSources } from '@/lib/item-sources';
import { cheeseHunts } from '@/lib/cheese-hunts';
import { getAllMice, getMouseAttraction } from '@/lib/game-data';

// Which events run changes with each data update, so the tests pick them from the data.
const closed = events.filter((event) => event.status !== 'active').map((event) => event.name);
const running = events.filter((event) => event.status === 'active').map((event) => event.name);

test('event areas are the ones without a location page', () => {
  for (const name of ["Ronza's Traveling Shoppe", 'Ice Fortress', 'Gloomy Greenwood', 'Event Area'])
    expect(isEventLocation(name)).toBe(true);
  // MHCT's names for twisted stages share a year-round page.
  for (const name of ['Meadow', 'Twisted Garden', 'Cursed City', 'Sand Crypts'])
    expect(isEventLocation(name)).toBe(false);
});

test('an event area is open only while its event runs', () => {
  for (const name of closed) expect(isOpenNow(name)).toBe(false);
  for (const name of running) expect(isOpenNow(name)).toBe(true);
  expect(isOpenNow('Event Area')).toBe(false);
  expect(isOpenNow('Meadow')).toBe(true);
});

test('closed event rows go only when somewhere else is open', () => {
  expect(preferOpen(['Meadow', 'Event Area'], (name) => name)).toEqual(['Meadow']);
  expect(preferOpen(['Event Area'], (name) => name)).toEqual(['Event Area']);
  for (const name of running) expect(preferOpen(['Meadow', name], (row) => row)).toEqual(['Meadow', name]);
});

test('cheese sold year-round leaves out closed event shops', () => {
  const shops = getItemSources('brie_cheese').shops.map((row) => row.shop);
  expect(shops.length).toBeGreaterThan(0);
  expect(shops.filter((shop) => !isOpenNow(shop))).toEqual([]);
  expect(cheeseHunts('brie_cheese').filter((hunt) => !isOpenNow(hunt.name))).toEqual([]);
});

test('Glazy keeps Ice Fortress, the only place it lives', () => {
  const glazy = getAllMice().find((mouse) => mouse.type === 'glazed')!;
  expect(getMouseAttraction(glazy.id).map((row) => row.location)).toContain('Ice Fortress');
});
