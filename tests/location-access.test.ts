import { describe, expect, test } from 'bun:test';

import guideAnchors from '@/data/guide-anchors.json';
import locations from '@/data/locations.json';
import {
  LOCATION_COUNT,
  essentialsGuideLink,
  essentialsGuideResource,
  locationRank,
  rankHref,
  rankUnlocks,
  travelItems,
} from '@/lib/location-access';
import { getAllGameItems } from '@/lib/game-data';
import { getTitles } from '@/lib/site-data';

const siteIds = locations.flatMap((region) => region.locations.map((location) => location.id));

describe('locationRank', () => {
  test('names the rank as the Titles page does', () => {
    expect(locationRank('meadow')).toEqual({ id: 'novice', name: 'Novice' });
    expect(locationRank('fort-rox')).toEqual({ id: 'baron_baroness', name: 'Baron/Baroness' });
    expect(locationRank('mountain')?.name).toBe('Journeyman/Journeywoman');
    expect(locationRank('cerulean_skyport')?.id).toBe('archduke_archduchess');
  });

  test('matches a location whose game id differs from its route', () => {
    expect(locationRank('muridae-market')?.id).toBe('baron_baroness');
    expect(locationRank('zokor')?.id).toBe('duke_dutchess');
  });

  test('opens the Toxic Spill at Hero, its first contamination level', () => {
    expect(locationRank('toxic-spill')?.id).toBe('hero');
  });

  test('every location has a rank that is on the Titles page', () => {
    const ranks = new Set(getTitles().map((title) => title.id));
    expect(siteIds.filter((id) => !ranks.has(locationRank(id)?.id ?? ''))).toEqual([]);
  });

  test('is undefined for a location the site does not have', () => {
    expect(locationRank('nowhere')).toBeUndefined();
  });

  test('links to the rank on the Titles page', () => {
    expect(rankHref('lord_lady')).toBe('/titles#lord_lady');
  });
});

describe('rankUnlocks', () => {
  const unlocks = rankUnlocks();
  const byRank = new Map(unlocks.map((entry) => [entry.rank.id, entry]));

  test('lists every rank in order', () => {
    expect(unlocks.map((entry) => entry.rank.id)).toEqual(getTitles().map((title) => title.id));
  });

  test('every location opens at exactly one rank', () => {
    const opened = unlocks.flatMap((entry) => entry.locations.map((location) => location.id));
    expect(opened.toSorted()).toEqual(siteIds.toSorted());
  });

  test('counts the locations open so far', () => {
    expect(byRank.get('novice')?.open).toBe(1);
    expect(byRank.get('apprentice')?.locations.map((location) => location.id)).toEqual([
      'windmill',
      'kings-arms',
      'tournament-hall',
    ]);
    expect(byRank.get('hero')?.locations.map((location) => location.id)).toContain('toxic-spill');
    expect(byRank.get('viceroy')?.open).toBe(LOCATION_COUNT);
    expect(byRank.get('fabled')?.open).toBe(LOCATION_COUNT);
  });

  test('keeps the game article for each location', () => {
    expect(byRank.get('novice')?.locations[0]).toEqual({ id: 'meadow', name: 'Meadow', article: 'the Meadow' });
  });

  test('adds a crafting perk only when the rank adds a slot', () => {
    expect(byRank.get('initiate')?.perks).toContain('Combine 2 items while crafting');
    expect(byRank.get('duke_dutchess')?.perks).toContain('Combine 12 items while crafting');
    expect(byRank.get('grand_duke')?.perks.some((perk) => perk.startsWith('Combine'))).toBe(false);
    expect(byRank.get('fabled')?.perks).toEqual(['Combine 15 items while crafting']);
  });
});

describe('travelItems', () => {
  const items = getAllGameItems();
  const names = (environment: string) => travelItems(environment, items).map((item) => item.name);

  test('finds the map piece for a location', () => {
    expect(names('fort_rox')).toEqual(['Fort Rox Battle Summons']);
    expect(names('cerulean_skyport')).toEqual(['Cerulean Armillary Sphere']);
    expect(names('rift_valour')).toEqual(['Valour Rift Map Piece']);
  });

  test('includes a map piece shared by several locations', () => {
    expect(names('meadow')).toEqual(['Gnawnia Map Piece']);
    expect(names('ancient_city')).toEqual(['Labyrinth Key']);
  });

  test('is empty where no item opens the route', () => {
    expect(names('desert_city')).toEqual([]);
  });

  test('only returns map pieces', () => {
    const sample = [
      { classification: 'map_piece', environment: ['meadow'] },
      { classification: 'bait', environment: ['meadow'] },
      { classification: 'map_piece' },
    ];
    expect(travelItems('meadow', sample)).toEqual([sample[0]]);
  });
});

describe('essentialsGuideLink', () => {
  test('links to the section in the rank chapter', () => {
    expect(essentialsGuideLink('meadow')?.url).toBe('https://guide.mouse.rip/guide/novice#meadow');
    expect(essentialsGuideLink('fort-rox')?.url).toBe('https://guide.mouse.rip/guide/baron-baroness#fort-rox');
    expect(essentialsGuideLink('muridae-market')?.url).toBe(
      'https://guide.mouse.rip/guide/baron-baroness#muridae-market',
    );
  });

  test('joins a gendered title in the chapter slug', () => {
    expect(essentialsGuideLink('mountain')?.url).toBe('https://guide.mouse.rip/guide/journeyman-journeywoman#mountain');
    expect(essentialsGuideLink('iceberg')?.url).toBe('https://guide.mouse.rip/guide/lord-lady#iceberg');
  });

  test('uses the hand map for a location in another chapter or under another heading', () => {
    expect(essentialsGuideLink('calm-clearing')?.url).toBe('https://guide.mouse.rip/guide/master#calm-clearing');
    expect(essentialsGuideLink('catacombs')?.chapter.id).toBe('hero');
    expect(essentialsGuideLink('ss-huntington-iv')?.url).toBe(
      'https://guide.mouse.rip/guide/legendary#s-s-huntington-iv',
    );
    expect(essentialsGuideLink('lost-city')?.url).toBe('https://guide.mouse.rip/guide/baron-baroness#living-garden');
  });

  test('every location in the hand map is a location on the site', () => {
    expect(Object.keys(guideAnchors).filter((id) => !siteIds.includes(id))).toEqual([]);
  });

  test('is undefined for a location the guide does not cover', () => {
    expect(essentialsGuideLink('kings-arms')).toBeUndefined();
    expect(essentialsGuideLink('valour-rift')).toBeUndefined();
    expect(essentialsGuideLink('cerulean_skyport')).toBeUndefined();
  });

  test('describes the section as a guide entry', () => {
    expect(essentialsGuideResource('fort-rox')).toMatchObject({
      name: 'MouseHunt Essentials Guide',
      description: 'Read about Fort Rox in the Baron/Baroness chapter.',
      url: 'https://guide.mouse.rip/guide/baron-baroness#fort-rox',
      source: 'guide.mouse.rip',
      category: 'guide',
    });
    expect(essentialsGuideResource('meadow')?.description).toBe('Read about the Meadow in the Novice chapter.');
    expect(essentialsGuideResource('valour-rift')).toBeUndefined();
  });
});
