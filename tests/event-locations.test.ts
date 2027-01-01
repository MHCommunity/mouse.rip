import observations from '@/data/generated/mice-attraction.json';
import { expect, test } from 'bun:test';
import events from '@/data/generated/environments-events.json';
import { isEventLocation, isOpenNow, isOpenWith, preferOpen } from '@/lib/event-locations';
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
  expect(isOpenNow('Event Area')).toBe(running.length > 0);
  expect(isOpenNow('Meadow')).toBe(true);
});

test("MHCT's catch-all Event Area is open while any event area is", () => {
  expect(isOpenWith('Event Area', new Set())).toBe(false);
  expect(isOpenWith('Event Area', new Set(['Ice Fortress']))).toBe(true);
  expect(isOpenWith('Event Area', new Set(['Gloomy Greenwood']))).toBe(true);
  // A named event area still needs its own event.
  expect(isOpenWith('Gloomy Greenwood', new Set(['Ice Fortress']))).toBe(false);
  expect(isOpenWith('Meadow', new Set())).toBe(true);
});

test('closed event rows go only when somewhere else is open', () => {
  if (closed.length) {
    expect(preferOpen(['Meadow', closed[0]], (name) => name)).toEqual(['Meadow']);
    expect(preferOpen([closed[0]], (name) => name)).toEqual([closed[0]]);
  }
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

test('a closed event area keeps its own observations without displacing open recommendations', () => {
  for (const [id, rows] of Object.entries(observations)) {
    const archived = rows.find((row) => closed.includes(row.location));
    if (!archived || !rows.some((row) => isOpenNow(row.location))) continue;
    expect(getMouseAttraction(Number(id)).some((row) => row.location === archived.location)).toBe(false);
    const local = getMouseAttraction(Number(id), archived.location);
    expect(local.length).toBeGreaterThan(0);
    expect(local.every((row) => row.location === archived.location)).toBe(true);
  }
});
