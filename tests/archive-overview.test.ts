import { expect, test } from 'bun:test';
import { archiveStats } from '@/lib/archive-overview';
import { readArchive } from '@/lib/hunt-archive';
import { overviewFixture } from './fixtures/hunt-archive';

test('annual rates use encounters, weekly activity weights contributors and omits unknown weeks', () => {
  const { archive, stats } = overviewFixture();
  const result = archiveStats(stats, readArchive(archive));
  expect(result.encounters).toBe(19000);
  expect(result.annual[0]).toMatchObject({ rate: 80, luck: null });
  expect(result.annual[1]).toMatchObject({ rate: 96, contributors: 35, hunts: 5, weeks: 2 });
  expect(result.comparisons).toHaveLength(1);
  archive.coverage.first_hunt = '2020-01-02T00:00:00.000Z';
  const shorter = archiveStats(stats, readArchive(archive));
  expect(shorter.annual).toHaveLength(1);
  expect(shorter.comparisons).toHaveLength(0);
});

test('reject stale snapshot links, inconsistent totals, duplicate and incomplete weeks', () => {
  const { archive, stats } = overviewFixture();
  expect(() =>
    readArchive({
      ...archive,
      overview: { ...archive.ids, url: archive.ids.url.replace('ids', 'overview').replace(archive.snapshot_id, 'old') },
    }),
  ).toThrow('Wrong overview origin');
  const manifest = readArchive(archive);
  for (const years of [
    stats.years.slice(1),
    stats.years.toReversed().fill(stats.years[0]),
    [{ ...stats.years[0], hunts: 13000 }, stats.years[1]],
  ]) {
    expect(() => archiveStats({ ...stats, years }, manifest)).toThrow();
  }
  const first = stats.weeks[0];
  for (const weeks of [
    [first, first],
    [{ ...first, monday: '2021-12-27' }],
    [{ ...first, monday: '2020-03-03' }],
    [{ ...first, contributors: 241 }],
  ]) {
    expect(() => archiveStats({ ...stats, weeks }, manifest)).toThrow();
  }
});

test('allow older overviews and reject impossible item drop denominators', () => {
  const { archive, stats } = overviewFixture();
  const manifest = readArchive(archive);
  expect(archiveStats({ ...stats, lowest_drop_rate: undefined }, manifest).lowest_drop_rate).toBeUndefined();
  expect(archiveStats({ ...stats, regular_drop_rate: undefined }, manifest).regular_drop_rate).toBeUndefined();
  const row = stats.lowest_drop_rate[0];
  for (const invalid of [
    { ...row, sources: 2 },
    { ...row, count: 16001 },
    { ...row, catches: 0 },
  ]) {
    expect(() => archiveStats({ ...stats, lowest_drop_rate: [invalid] }, manifest)).toThrow();
    expect(() => archiveStats({ ...stats, regular_drop_rate: [invalid] }, manifest)).toThrow();
  }
});

test('accept older rankings and check the stage coverage of mouse drops', () => {
  const { archive, stats } = overviewFixture();
  const manifest = readArchive(archive);
  expect(archiveStats({ ...stats, likely_mouse_drops: undefined }, manifest).likely_mouse_drops).toBeUndefined();
  for (const fields of [{ months: 4 }, { months: 6 }, { covered: 17999 }, { covered: 20001 }]) {
    expect(() =>
      archiveStats({ ...stats, likely_mouse_drops: [{ ...stats.likely_mouse_drops[0], ...fields }] }, manifest),
    ).toThrow();
  }
});
