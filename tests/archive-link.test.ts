import { expect, test } from 'bun:test';
import { locationsHash, readArchiveLink, restoreTrend, trendHash, archiveDraftHash } from '@/lib/archive-link';
import { readSqlHash, sqlLimit } from '@/lib/archive-sql';
import { readArchive } from '@/lib/hunt-archive';
import { archiveFixture, archiveId, trendSelection } from './fixtures/hunt-archive';

const archive = readArchive(archiveFixture());
const pin = '#snapshot=' + archiveId;
const selection = { query: trendSelection, period: { start: 0, end: 1 }, compare: { start: 2, end: 3 } };
const hash = trendHash(archive, selection);

test('snapshot-only links and page anchors still work', () => {
  expect(readArchiveLink('')).toEqual({ snapshot: undefined });
  expect(readArchiveLink('#coverage')).toEqual({ snapshot: undefined });
  expect(readArchiveLink(pin)).toEqual({ snapshot: archiveId });
  expect(readArchiveLink(pin + '&snapshot=' + archiveId)).toBe('invalid');
});

test('share exact MHCT IDs and inclusive month ranges independently of array offsets', () => {
  expect(hash).toBe(
    pin +
      '&view=drops&v=1&method=1&mouse=377&location=53&item=2092&from=2019-12&through=2020-01&compareFrom=2020-02&compareThrough=2020-03',
  );
  for (const value of [selection, { ...selection, query: { ...trendSelection, mouse: 0 }, compare: undefined }]) {
    const link = readArchiveLink(trendHash(archive, value));
    if (typeof link === 'string' || !link.trend) throw new Error('Expected a trend link');
    expect(link.snapshot).toBe(archiveId);
    expect(restoreTrend(archive, link.trend)).toEqual(value);
  }
});

test('reject incomplete or ambiguous links, unsupported versions and unexpected SQL', () => {
  for (const bad of [
    hash.slice(pin.length + 1),
    hash + '&mouse=377',
    hash + '&sql=select+1',
    hash + '&%76=1',
    hash.replace('377', '-1'),
    hash.replace('377', '1e3'),
    hash.replace('377', '9007199254740992'),
    hash.replace('2020-01', '2019-11'),
    hash.replace('2020-02', '2020-04'),
    hash.replace('2019-12', '2019-13'),
    hash.replace('&compareFrom=2020-02', ''),
    hash.replace('&compareThrough=2020-03', ''),
    hash.replace('&v=1', ''),
  ])
    expect(readArchiveLink(bad)).toBe('invalidTrend');
  for (const bad of [
    hash.replace('method=1', 'method=2'),
    hash.replace('v=1', 'v=2'),
    hash.replace('view=drops', 'view=sql'),
  ])
    expect(readArchiveLink(bad)).toBe('incompatible');
});

test('never clamp either shared period to the snapshot calendar', () => {
  for (const bad of [hash.replace('2019-12', '2019-11'), hash.replace('2020-03', '2020-04')]) {
    const link = readArchiveLink(bad);
    if (typeof link === 'string' || !link.trend) throw new Error('Expected valid date syntax');
    expect(restoreTrend(archive, link.trend)).toBeNull();
  }
});

test('links keep untagged and concurrent setups distinct and require complete pairs', () => {
  const setup = { cheese: 1424, stages: [], charm: 'any' as const };
  const value = {
    ...selection,
    query: { ...trendSelection, setup },
    compareSetup: { ...setup, cheese: 2080, stages: [49, 59] },
  };
  const shared = trendHash(archive, value);
  const link = readArchiveLink(shared);
  if (typeof link === 'string' || !link.trend) throw new Error('Expected setup link');
  expect(restoreTrend(archive, link.trend)).toEqual(value);
  for (const bad of [
    shared.replace('&stages=-', ''),
    shared.replace('&compareCheese=2080', ''),
    shared.replace('49%2C59', '59%2C49'),
    shared.replace('49%2C59', '49%2C49'),
    shared.replace('&compareFrom=2020-02&compareThrough=2020-03', ''),
    shared.replace('&cheese=1424&stages=-', ''),
  ])
    expect(readArchiveLink(bad)).toBe('invalidTrend');
});

test('all-mice links must specify both charm choices without altering mouse-only links', () => {
  for (const charm of ['any', null, 0, 1553] as const) {
    const setup = { cheese: 1424, stages: [49], charm };
    const value = {
      ...selection,
      query: { ...trendSelection, mouse: 'all' as const, setup },
      compareSetup: { ...setup, charm: null },
    };
    const shared = trendHash(archive, value);
    const link = readArchiveLink(shared);
    if (typeof link === 'string' || !link.trend) throw new Error('Expected a linked charm comparison');
    expect(restoreTrend(archive, link.trend)).toEqual(value);
    for (const bad of [
      shared.replace('mouse=all', 'mouse=377'),
      shared.replace('&compareCharm=unknown', ''),
      shared.replace(/&charm=[^&]+/, ''),
      shared.replace('compareCharm=unknown', 'compareCharm=0'),
    ])
      expect(readArchiveLink(bad)).toBe('invalidTrend');
  }
  expect(readArchiveLink(hash.replace('mouse=377', 'mouse=all'))).toBe('invalidTrend');
});

test('links can show the comparison chart only when both periods are specified', () => {
  const value = { ...selection, chart: 'compare' as const };
  const link = readArchiveLink(trendHash(archive, value));
  if (typeof link === 'string' || !link.trend) throw new Error('Expected a linked comparison chart');
  expect(restoreTrend(archive, link.trend)).toEqual(value);
  expect(readArchiveLink(hash + '&chart=bad')).toBe('invalidTrend');
  expect(readArchiveLink(hash.split('&compareFrom')[0] + '&chart=compare')).toBe('invalidTrend');
});

test('mouse loot links pin optional source filters and a one-based page', () => {
  const places = { mouse: 160, location: 5003, item: 0, page: 2 };
  expect(readArchiveLink(locationsHash(archive, places))).toEqual({ snapshot: archiveId, places });
  const url = locationsHash(archive, { mouse: 160, page: 1 });
  expect(readArchiveLink(url)).toEqual({ snapshot: archiveId, places: { mouse: 160 } });
  for (const suffix of ['&page=0', '&page=1.5', '&item=-1', '&mouse=160', '&charm=any', '&from=2021-01']) {
    expect(readArchiveLink(url + suffix)).toBe('invalidTrend');
  }
  expect(readArchiveLink(url.replace('mouse=160', 'mouse=all'))).toBe('invalidTrend');
  expect(readArchiveLink(url.replace('method=1', 'method=2'))).toBe('incompatible');
});

test('a trend query pins both periods and keeps edited SQL out of the sample editor', () => {
  const trend = {
    ...selection,
    chart: 'compare' as const,
    query: { ...trendSelection, mouse: 'all' as const, setup: { cheese: 1424, stages: [49, 59], charm: 0 } },
    compareSetup: { cheese: 2080, stages: [], charm: null },
  };
  for (const sql of [undefined, '', "SELECT '雪 + # & = <script>'\nFROM hunts"]) {
    const shared = archiveDraftHash(archive, { trend, side: 'comparison', sql });
    expect(readSqlHash(shared)).toBeUndefined();
    const link = readArchiveLink(shared);
    if (typeof link === 'string' || !link.trend) throw new Error('Expected a linked trend query');
    expect(link.snapshot).toBe(archiveId);
    expect(link.draft).toEqual({ side: 'comparison', sql });
    expect(restoreTrend(archive, link.trend)).toEqual(trend);
  }
});

test('trend SQL links reject incomplete pins, mixed sources and ambiguous edits', () => {
  const shared = archiveDraftHash(archive, { trend: selection, side: 'comparison' });
  for (const bad of [
    shared.replace(pin + '&', '#'),
    shared.replace('&side=comparison', ''),
    shared.replace('side=comparison', 'side=other'),
    shared.replace(/&compareFrom=[^&]+&compareThrough=[^&]+/, ''),
    shared + '&sample=1',
    shared + '&sql=a&sql=b',
    shared + '&sql=' + 'x'.repeat(sqlLimit + 1),
    hash + '&side=selected',
  ])
    expect(readArchiveLink(bad)).toBe('invalidTrend');
  expect(readArchiveLink(shared.replace('method=1', 'method=2'))).toBe('incompatible');
});

test('location query links keep filters and page without borrowing trend or sample options', () => {
  const places = { mouse: 377, location: 53, item: 2092, page: 2 };
  const sql = 'SELECT 1';
  const hash = archiveDraftHash(archive, { places, sql });
  expect(readSqlHash(hash)).toBeUndefined();
  expect(readArchiveLink(hash)).toEqual({ snapshot: archiveId, places, draft: { sql } });
  for (const bad of [
    hash + '&sample=1',
    hash + '&side=selected',
    hash.replace('page=2', 'page=0'),
    hash.replace('locations-sql', 'locations'),
    hash + '&sql=x',
    hash.replace('sql=SELECT+1', 'sql=' + 'x'.repeat(sqlLimit + 1)),
  ])
    expect(readArchiveLink(bad)).toBe('invalidTrend');
});
