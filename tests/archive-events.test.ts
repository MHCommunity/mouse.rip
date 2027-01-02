import { expect, test } from 'bun:test';
import { archiveEvents, eventLoot } from '@/lib/archive-events';
import { eventHash, readArchiveLink } from '@/lib/archive-link';
import { readArchive } from '@/lib/hunt-archive';
import { archiveFixture } from './fixtures/hunt-archive';

const archive = readArchive(archiveFixture());
const winter = archiveEvents(archive).find((e) => e.id === 'great_winter_hunt')!;

test('event rates include boundary dates and use catches across months', () => {
  const coverage = { ...archive.coverage, first_hunt: '2019-12-01T00:00:00.000Z', missing_days: [] };
  const [season] = eventLoot({ ...archive, coverage }, winter, 9, [
    ['2019-12-09', 1, [[9, 1, 1]]],
    ['2019-12-10', 3, [[9, 1, 4]]],
    ['2019-12-31', 1, []],
    ['2020-01-08', 6, [[9, 2, 3]]],
    ['2020-01-09', 5, [[9, 5, 6]]],
  ]);
  expect(season).toMatchObject({
    observed_days: 30,
    calendar_days: 30,
    catches: 10,
    drop_hunts: 3,
    total_quantity: 7,
    drop_likelihood: 30,
  });
  expect(season.months.map((m) => m.catches)).toEqual([4, 6]);
});

test('keep a missing event month distinct from zero catches or zero drops', () => {
  const [season] = eventLoot(archive, winter, 9, [['2019-12-30', 10, [[8, 1, 2]]]]);
  expect(season).toMatchObject({ observed_days: 2, catches: 10, drop_likelihood: 0 });
  expect(season.months[1]).toMatchObject({ observed_days: 0, catches: null, drop_hunts: null, drop_likelihood: null });
  expect(eventLoot(archive, winter, 9, [])[0]).toMatchObject({ catches: 0, drop_likelihood: null });
});

test('reject impossible, missing, repeated and unsorted daily counts', () => {
  for (const data of [
    [['2020-01-01', 2, []]],
    [
      ['2019-12-31', 2, []],
      ['2019-12-30', 2, []],
    ],
    [['2019-12-30', 1, [[9, 2, 2]]]],
    [['2019-12-30', 2, [[9, 2, 1]]]],
    [
      [
        '2019-12-30',
        2,
        [
          [9, 1, 1],
          [9, 1, 1],
        ],
      ],
    ],
  ])
    expect(() => eventLoot(archive, winter, 9, data)).toThrow();
});

test('pin the exact event dates, source IDs and snapshot and limit each download', () => {
  const query = { event: winter.id, dates: winter.dates, location: 5003, item: 2092 };
  const hash = eventHash(archive, query);
  expect(readArchiveLink(hash)).toEqual({ snapshot: archive.snapshot_id, event: query });
  expect(readArchiveLink(hash + '&mouse=1')).toBe('invalidTrend');
  expect(archive.daily_loot).toBeUndefined();
  const part = { ...archive.ids, location: 5003, url: archive.ids.url.replace('ids.json', 'daily-loot/5003.json') };
  const parse = (...daily_loot: (typeof part)[]) => readArchive({ ...archive, daily_loot });
  expect(parse(part).daily_loot?.[0].location).toBe(5003);
  expect(() => parse(part, part)).toThrow();
  expect(() => parse({ ...part, location: 53 })).toThrow();
  expect(() => parse({ ...part, bytes: 2097153 })).toThrow();
});
