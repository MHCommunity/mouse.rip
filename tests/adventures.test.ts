import { test, expect } from 'bun:test';
import { adventure, adventures, titleAchievement } from '@/lib/adventures';
import { getAllGameItems, getMouseBySlug, mouseSlug } from '@/lib/game-data';
import { getLocations, getTitles } from '@/lib/site-data';
import { pastSources } from '@/lib/past-sources';
import records from '@/data/adventures.json';
import events from '@/data/generated/environments-events.json';
import { EVENT_AREAS } from '@/lib/event-locations';

const items = getAllGameItems();
const byType = new Map(items.map((item) => [item.type, item]));

test('the book resolves each adventure to its rank, published areas and target mice', () => {
  const book = adventures(items);
  // Location pages, and the event areas' pages beside them.
  const slugs = new Set([
    ...getLocations().flatMap((region) => region.locations.map((location) => location.id)),
    ...EVENT_AREAS.map((area) => area.id),
  ]);
  const eventAreas = new Map(events.map((area) => [area.id, area.name]));
  const ranks = new Set(getTitles().map((rank) => rank.id));
  expect(book).toHaveLength(items.filter((i) => i.classification === 'adventure').length);
  for (const key of Object.keys(records)) expect(byType.get(key)?.classification).toBe('adventure');
  let past = false;
  for (const { item, rank, places, mice, archived } of book) {
    expect(rank.id).toBe(item.required_title!);
    expect(ranks.has(rank.id)).toBe(true);
    if (archived) past = true;
    else expect(past).toBe(false);
    for (const place of places) {
      expect(place.name.length).toBeGreaterThan(0);
      if (place.slug) expect(slugs.has(place.slug)).toBe(true);
      // Seasonal areas can be open without having permanent location pages.
      else if (!archived) expect(eventAreas.get(place.id)).toBe(place.name);
    }
    for (const m of mice) expect(getMouseBySlug(mouseSlug(m.type))?.name).toBe(m.name);
  }
  expect(book.find((e) => e.item.type === 'catch_xmas_2016_boss_adv')).toMatchObject({ archived: true, year: '2016' });
  expect(book.find((e) => e.item.type === 'catch_xmas_2026_boss_adv')).toMatchObject({
    year: '2026',
    places: [{ id: 'winter_hunt_grove' }, { id: 'winter_hunt_workshop' }, { id: 'winter_hunt_fortress' }],
    mice: [{ type: 'winter_boss_2022', name: 'Frost King' }],
  });
});

test('real area keys override the fallback, and unknown or incomplete lists stay unresolved', () => {
  const item = byType.get('catch_chieftains_adv')!;
  const entry = adventure(item)!;
  expect(entry.places.map((p) => p.slug)).toContain('nerg-plains');
  expect(entry.mice.map((m) => m.type)).toEqual(['nerg_chieftain', 'elub_chieftain', 'derr_chieftain']);
  expect(adventure({ ...item, environment: ['meadow'] })?.places.map((p) => p.slug)).toEqual(['meadow']);
  for (const environment of [['0'], ['1', '2', '3', '4'], ['meadow', 'unknown'], []]) {
    expect(adventure({ ...item, environment })).toBeUndefined();
  }
  expect(adventure({ ...item, required_title: 'unknown' })).toBeUndefined();
});

test('title achievements require a matching objective and use the rank calculator thresholds', () => {
  const journey = byType.get('journeyman_achievement')!;
  expect(titleAchievement(journey)).toMatchObject({ rank: { id: 'journeyman' }, wisdom: 31250 });
  expect(titleAchievement(byType.get('legendary_achievement')!)?.wisdom).toBe(303188);
  expect(titleAchievement({ ...journey, description: 'Another task' })).toBeUndefined();
});

test('past event steps and documented rewards resolve to distinct catalog items', () => {
  for (const [type, entry] of pastSources) {
    for (const link of [...(entry.related ?? []), ...(entry.rewards ?? [])]) {
      expect(link).not.toBe(type);
      expect(byType.has(link)).toBe(true);
    }
    if (entry.rewards) {
      expect(byType.get(type)?.classification).toBe('convertible');
      expect(entry.source).toMatch(/^https:\/\//);
    }
  }
  expect(pastSources.get('fancy_birthday_gift_convertible')?.rewards).toContain('birthday_cake_base');
  expect(pastSources.get('birthday_gift_convertible')?.rewards).toBeUndefined();
});
