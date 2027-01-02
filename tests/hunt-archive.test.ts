import { expect, test } from 'bun:test';
import { archiveSnapshot, exportMonths, readArchive } from '@/lib/hunt-archive';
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
      a.ids.url = a.ids.url.replace('mhct-history.mouse.rip', 'mhct-history.mouse.rip.invalid');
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

test('monthly downloads pin the snapshot and preserve gaps, actual zeros, and partial coverage', () => {
  const archive = readArchive(archiveFixture());
  const months = archive.coverage.months.slice(0, 3);
  const csv = exportMonths(archive, months, 'csv');
  expect(csv.split('\r\n')).toEqual([
    'snapshot_id,method_version,month,coverage,observed_days,hunts,catches',
    archiveId + ',1,2019-12,partial,2,20,17',
    archiveId + ',1,2020-01,missing,0,,',
    archiveId + ',1,2020-02,complete,29,1000,0',
    '',
  ]);
  const json = JSON.parse(exportMonths(archive, months, 'json'));
  expect(json).toHaveLength(3);
  expect(json[1]).toMatchObject({ snapshot_id: archiveId, hunts: null, catches: null, coverage: 'missing' });
  expect(json[2]).toMatchObject({ hunts: 1000, catches: 0, coverage: 'complete' });
});
