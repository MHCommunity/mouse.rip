import { describe, expect, test } from 'bun:test';

import { gearEffects } from '@/lib/gear-effects';
import { itemEnvironments } from '@/lib/item-relations';
import { getAllGameItems, getItemsForEnvironment } from '@/lib/game-data';
import type { GameItem, TrapEffectLocation } from '@/types';

const item = (type: string, name = type) => ({ id: 1, type, name });

const table: TrapEffectLocation[] = [
  {
    region: 'Rodentia',
    location: 'Iceberg',
    location_type: 'iceberg',
    effects: [
      { name: 'Steam Auger Bot', effect: 'Chance to double progress (20%). Huge luck bonus.', items: [item('auger')] },
      { name: 'Deep Freeze', effect: 'More luck, power', items: [item('deep_freeze_base')] },
    ],
  },
  {
    region: 'Everywhere',
    location: 'Everywhere Traps',
    location_type: null,
    effects: [{ name: 'Auger', effect: 'Drops snowballs', items: [item('auger')] }],
  },
  {
    region: 'Everywhere',
    location: 'Equipment Needed',
    location_type: null,
    effects: [{ name: 'Auger', effect: 'Requires a codex', items: [item('auger')] }],
  },
  {
    region: 'Events',
    location: 'Great Winter Hunt',
    location_type: null,
    effects: [{ name: 'Auger', effect: 'Big stats boost at the event area', items: [item('auger')] }],
  },
];

describe('gearEffects', () => {
  test("lists an item's effects by location, linked to the location page", () => {
    expect(gearEffects('auger', table)).toEqual([
      { location: 'Iceberg', locationId: 'iceberg', effects: ['Chance to double progress (20%). Huge luck bonus.'] },
      { location: 'Everywhere', locationId: null, effects: ['Drops snowballs', 'Requires a codex'] },
      { location: 'Great Winter Hunt', locationId: null, effects: ['Big stats boost at the event area'] },
    ]);
  });

  test('is empty for an item the sheet never names', () => {
    expect(gearEffects('nothing', table)).toEqual([]);
  });

  test('the Moonbeam Barrier catch requires bait that can attract the Ram', () => {
    expect(gearEffects('battering_ram_buster_weapon')[0].effects.join(' ')).toContain(
      'Crescent and Moon Cheese keep the Battering Ram away.',
    );
  });

  test('the real sheet has the Steam AugerBot 3000 at the Iceberg', () => {
    expect(gearEffects('winter_hunt_iceberg_weapon')).toContainEqual({
      location: 'Iceberg',
      locationId: 'iceberg',
      effects: ['Chance to double progress (20%). Huge luck bonus.'],
    });
  });
});

describe('itemEnvironments', () => {
  const byType = new Map(getAllGameItems().map((entry) => [entry.type, entry]));

  test('reads location tags when the environment field is empty', () => {
    const auger = byType.get('winter_hunt_iceberg_weapon') as GameItem;
    expect(auger.environment ?? []).toEqual([]);
    expect(itemEnvironments(auger).map((location) => location.id)).toContain('iceberg');
  });

  test('lists a location once when the field and a tag both name it', () => {
    const fake = { ...(byType.get('winter_hunt_iceberg_weapon') as GameItem), environment: ['iceberg'] };
    expect(itemEnvironments(fake).filter((location) => location.id === 'iceberg')).toHaveLength(1);
  });

  test('every item a location page lists names that location on its own page', () => {
    const items = getItemsForEnvironment('iceberg');
    expect(items.length).toBeGreaterThan(0);
    for (const entry of items) expect(itemEnvironments(entry).map((location) => location.id)).toContain('iceberg');
  });
});
