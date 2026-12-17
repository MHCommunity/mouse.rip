import { expect, test } from 'bun:test';
import { getAllGameItems, getAllMice, getConvertiblesContaining, getPackRewards } from '@/lib/game-data';
import { getItemSources } from '@/lib/item-sources';
import { packListings, openingEffects, pastMapSource } from '@/lib/item-records';
import { libraryResearch, researchEnvelopes, researchQuests } from '@/lib/research-assignments';
import { springEggs, eggsByMouse } from '@/lib/spring-eggs';
import { baitNotes } from '@/lib/bait-notes';

const items = new Map(getAllGameItems().map((item) => [item.type, item]));
const mice = new Map(getAllMice().map((mouse) => [mouse.type, mouse]));

test('every real Hammer result links both ways with the listed quantity', () => {
  for (const item of items.values()) {
    if (!item.is_smashable) continue;
    const { parts, discards } = getItemSources(item.type);
    const results = Object.entries(item.parts ?? {});
    expect(results.length).toBeGreaterThan(0);
    if (item.parts?.nothing_stat_item) {
      expect(discards).toBe(true);
      expect(parts).toEqual([]);
      continue;
    }
    expect(parts.length).toBe(results.length);
    for (const [type, quantity] of results) {
      expect(parts).toContainEqual({ type, name: items.get(type)!.name, quantity });
      expect(getItemSources(type).smashedFrom).toContainEqual({ type: item.type, name: item.name, quantity });
    }
  }
  expect(getItemSources('nothing_stat_item').smashedFrom).toEqual([]);
  expect(getItemSources('steam_laser_mk_ii_parts_crafting_item').smashedFrom.map((part) => part.type)).toEqual([
    'broken_steam_laser_mk_ii_weapon',
  ]);
});

test('each listed reward resolves to the same game item, quantity and source', () => {
  for (const [type, listing] of Object.entries(packListings)) {
    const pack = items.get(type)!;
    expect(pack.classification).toBe('convertible');
    const rewards = getPackRewards(pack.id);
    expect(rewards.length).toBe(Object.keys(listing.items).length);
    for (const [part, quantity] of Object.entries(listing.items)) {
      const item = items.get(part)!;
      expect(quantity).toBeGreaterThan(0);
      expect(rewards.find((r) => r.id === item.id)?.quantity).toBe(quantity);
      expect(getConvertiblesContaining(item.id).filter((row) => row.id === pack.id)).toHaveLength(1);
    }
    if (listing.months) expect(pack.description).toMatch(new RegExp(listing.months + ' months?', 'i'));
  }
  expect(packListings.library_supply_kit_convertible.months).toBe(1);
  expect(packListings.gilded_treasure_chest_convertible.items).not.toHaveProperty('slayer_scroll_case_convertible');
});

test('assignment envelopes and quests stay distinct even with identical names', () => {
  for (const envelope of researchEnvelopes.values()) {
    const item = items.get(envelope.type)!;
    expect(item.name).toBe(envelope.name);
    expect(item.classification).toBe('convertible');
    for (const quest of envelope.assignments) {
      expect(items.get(quest.type)?.name).toBe(quest.name);
      expect(items.get(quest.type)?.classification).toBe('quest');
      expect(researchQuests.get(quest.type)).toBe(envelope);
    }
  }
  expect(libraryResearch.map((entry) => entry.points)).toEqual([0, 20, 50, 130, 150, 900, 1500, 1900]);
  expect(researchQuests.get('library_m400_research_quest_item')?.type).toBe('library_m400_assignment_convertible');
});

test('event sightings link to real mice without assigning area-wide eggs to one mouse', () => {
  for (const egg of springEggs.values()) {
    const item = items.get(egg.type)!;
    expect(item.classification).toBe('convertible');
    if (egg.year) expect(egg.areas.length).toBeGreaterThan(0);
    if (egg.mouse) {
      expect(egg.name).toBe(item.name);
      expect(mice.get(egg.mouse.type)?.name).toBe(egg.mouse.name);
      expect(eggsByMouse.get(egg.mouse.type)).toBe(egg);
    } else expect(Boolean(egg.instruction || egg.areas.length)).toBe(true);
  }
  expect(springEggs.get('gnawnia_egg_convertible')?.mouse).toBeUndefined();
  expect(eggsByMouse.get('burglar')?.type).toBe('burglar_egg_convertible');
  expect(springEggs.get('century_egg_convertible')?.instruction).toContain('100 silver crowns');
  for (const type of Object.keys(baitNotes)) expect(items.get(type)?.classification).toBe('bait');
});

test('retired chest sources require evidence and keep their season or event year', () => {
  expect(pastMapSource(items.get('rare_easy_treasure_chest_convertible')!)).toContain('Season 1.');
  expect(pastMapSource(items.get('nice_2021_list_chest_convertible')!)).toContain('Nice list in 2021.');
  expect(pastMapSource({ name: 'Easy Treasure Chest (Season 1)', description: 'A mystery.' })).toBeUndefined();
  expect(
    pastMapSource({ name: 'Map token', description: 'You and your friends have completed a treasure map.' }),
  ).toBeUndefined();
  for (const type of Object.keys(openingEffects)) expect(items.get(type)?.classification).toBe('convertible');
  expect(getPackRewards(items.get('two_fort_rox_tower_mana_convertible')!.id)[0].quantity).toBe(2);
  expect(getPackRewards(items.get('2018_charm_pack_convertible')!.id)[0].quantity).toBe(10);
});
