import { describe, expect, test } from 'bun:test';
import records from '@/data/past-sources.json';
import {
  PAST_SOURCE_EVENTS,
  pastSourceEvent,
  pastSourceLabel,
  pastSources,
  pastSourcesForEvent,
  type PastSource,
} from '@/lib/past-sources';

const all = records as PastSource[];

describe('past sources', () => {
  test('every event id is one of the known events and every year is a MouseHunt year', () => {
    for (const record of all) {
      if (record.event !== undefined) expect(PAST_SOURCE_EVENTS).toContain(record.event);
      if (record.year !== undefined) {
        expect(Number.isInteger(record.year)).toBe(true);
        expect(record.year).toBeGreaterThanOrEqual(2008);
        expect(record.year).toBeLessThanOrEqual(2028);
      }
    }
  });

  test('hints are plain sentences in house style', () => {
    for (const { hint } of all) {
      expect(hint).toMatch(/^[A-Z0-9]/);
      expect(hint).toMatch(/[.!]$/);
      expect(hint).not.toContain('·');
      expect(hint).not.toContain('—');
    }
  });

  test('records that share an event, year, hint, and source are grouped into one', () => {
    const keys = all.map((r) => [r.event, r.year, r.hint, r.source].join('|'));
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('event lookups group records by event and sort them by year', () => {
    const halloween = pastSourcesForEvent('halloween');
    expect(halloween.length).toBeGreaterThan(0);
    expect(halloween.every((r) => r.event === 'halloween')).toBe(true);
    const years = halloween.map((r) => r.year ?? Infinity);
    expect(years).toEqual(years.toSorted((a, b) => a - b));
    expect(pastSourceEvent('candy_crusher_weapon')).toEqual({ event: 'halloween', year: 2015 });
    expect(pastSourceEvent('new_years_2025_base')).toEqual({ event: 'new_year', year: 2025 });
    expect(pastSources.get('christmas_cactus_weapon')).toBe(pastSources.get('harrowing_holiday_harp_weapon'));
  });

  test('source links name where they go', () => {
    expect(pastSourceLabel('https://mhwiki.hitgrab.com/wiki/index.php/Candy_Crusher_Trap')).toBe('MHWiki');
    expect(pastSourceLabel('https://www.mousehuntgame.com/newspost.php?news_post_id=251')).toBe('Game announcement');
    expect(pastSourceLabel('https://dbgames.info/mousehunt/shops/Zokor_General_Store')).toBe('Shop listing');
    expect(pastSourceLabel('https://www.mousehuntguide.com/mh-tribal.php')).toBe('Hunter’s guide');
  });
});
