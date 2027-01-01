import { expect, test } from 'bun:test';
import { archiveSnapshot, readArchive } from '@/lib/hunt-archive';
import { archiveFixture, archiveId } from './fixtures/hunt-archive';

test('a snapshot link never silently falls back to latest', () => {
  expect(archiveSnapshot('')).toBeUndefined();
  expect(archiveSnapshot('#snapshot=' + archiveId)).toBe(archiveId);
  expect(archiveSnapshot('#snapshot=')).toBeNull();
  expect(archiveSnapshot('#snapshot=other')).toBeNull();
  expect(archiveSnapshot('#snapshot=' + archiveId + '&snapshot=' + archiveId)).toBeNull();
  expect(() => readArchive(archiveFixture(), archiveId.replace('dead', 'aaaa'))).toThrow();
});

test('an empty month and a month with no catches are distinct', () => {
  const { coverage } = readArchive(archiveFixture(), archiveId);
  expect(coverage.months.slice(1, 3).map((row) => [row.observed_days, row.hunts, row.catches])).toEqual([
    [0, 0, 0],
    [29, 1000, 0],
  ]);
});

test('incomplete or mixed releases cannot supply archive numbers or download links', () => {
  const changes: ((archive: ReturnType<typeof archiveFixture>) => void)[] = [
    (a) => {
      a.review_required = true;
    },
    (a) => {
      a.method_version++;
    },
    (a) => {
      a.coverage.months.splice(1, 1);
    },
    (a) => {
      a.coverage.months[1].partial = false;
    },
    (a) => {
      a.coverage.months[0].observed_days = 0;
    },
    (a) => {
      a.counts.catches++;
    },
    (a) => {
      a.bulk.files[0].parts.pop();
    },
    (a) => {
      a.bulk.files[1] = a.bulk.files[0];
    },
    (a) => {
      a.bulk.files[0].parts[0].url = a.bulk.files[1].parts[0].url;
    },
    (a) => {
      a.ids.url = a.ids.url.replace('data.mouse.rip', 'data.mouse.rip.invalid');
    },
    (a) => {
      a.snapshot_id = archiveId.replace('dead', 'aaaa');
    },
  ];
  for (const change of changes) {
    const archive = archiveFixture();
    change(archive);
    expect(() => readArchive(archive)).toThrow();
  }
});
