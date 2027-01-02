export const archiveId = 'deadbeefdeadbeef-11111111-1111-4111-8111-111111111111';

export function archiveFixture() {
  const root = 'https://mhct-history.mouse.rip/mhct/snapshots/' + archiveId + '/';
  const file = { bytes: 1234, sha256: 'a'.repeat(64) };
  return {
    schema_version: 1,
    method_version: 1,
    snapshot_id: archiveId,
    review_required: false,
    coverage: {
      first_hunt: '2019-12-30T16:03:00.000Z',
      last_hunt: '2020-03-31T09:20:00.000Z',
      months: [
        { month: '2019-12', hunts: 20, catches: 17, observed_days: 2, partial: true },
        { month: '2020-01', hunts: 0, catches: 0, observed_days: 0, partial: true },
        { month: '2020-02', hunts: 1000, catches: 0, observed_days: 29, partial: false },
        { month: '2020-03', hunts: 6200, catches: 5100, observed_days: 31, partial: false },
      ],
      missing_days: Array.from({ length: 31 }, (_, i) => '2020-01-' + String(i + 1).padStart(2, '0')),
    },
    counts: { hunts: 7220, catches: 5117, orphan_loot_rows: 0, orphan_stage_rows: 0 },
    ids: { ...file, url: root + 'ids.json', fields: ['id', 'name', 'game_id', 'slug'] },
    bulk: {
      columns: ['month', 'location_id', 'mouse_id', 'loot_id', 'catches', 'drop_hunts'],
      files: ['mouse-loot', 'item-droppers', 'item-drop-rates'].map((dataset) => ({
        dataset,
        parts: Array.from({ length: 16 }, (_, i) => ({
          ...file,
          part: i + 1,
          rows: 50,
          url: root + dataset + '/part-' + String(i + 1).padStart(2, '0') + '.json.gz',
        })),
      })),
    },
  };
}

export const trendSelection = { mouse: 377, location: 53, item: 2092 };
export function trendFixture() {
  return {
    meta: { snapshot_id: archiveId, count: 4, ...trendSelection },
    data: archiveFixture().coverage.months.map(({ month, observed_days, partial }, i) => ({
      month,
      observed_days,
      coverage: observed_days ? (partial ? 'partial' : 'complete') : 'missing',
      catches: [10, null, 0, 200][i],
      drop_hunts: [0, null, 0, 21][i],
      total_quantity: [0, null, 0, 42][i],
    })),
  };
}

export function overviewFixture() {
  const archive = archiveFixture();
  archive.coverage.first_hunt = '2020-01-01T12:00:00.000Z';
  archive.coverage.last_hunt = '2021-12-31T10:00:00.000Z';
  archive.coverage.missing_days = [];
  archive.coverage.months = Array.from({ length: 24 }, (_, i) => ({
    month: new Date(Date.UTC(2020, i, 1)).toISOString().slice(0, 7),
    hunts: 1000,
    catches: i < 12 ? 600 : 800,
    observed_days: new Date(Date.UTC(2020, i + 1, 0)).getUTCDate(),
    partial: false,
  }));
  archive.counts.hunts = 24000;
  archive.counts.catches = 16800;
  const stats = {
    years: [
      { year: 2020, days: 366, hunts: 12000, catches: 7200, encounters: 9000, luck: null },
      { year: 2021, days: 365, hunts: 12000, catches: 9600, encounters: 10000, luck: 43.5 },
    ],
    weeks: [
      { monday: '2020-03-02', hunts: 240, contributors: 100 },
      { monday: '2021-03-01', hunts: 230, contributors: null },
      { monday: '2021-12-06', hunts: 200, contributors: 20 },
      { monday: '2021-12-13', hunts: 150, contributors: 50 },
    ],
    comparisons: [{ from_year: 2020, to_year: 2021, pairs: 5, encounters: 5000, before: 75, after: 77.5 }],
    busiest_day: { day: '2020-03-02', hunts: 150 },
    last_failed_attraction: null,
    likely_mouse_drops: [
      {
        id: 7,
        name: 'Mouse loot',
        mouse_name: 'Glazy Mouse',
        location_name: 'Town',
        mouse_id: 4,
        location_id: 3,
        count: 5,
        catches: 20000,
        covered: 18000,
        months: 5,
      },
    ],
    regular_drop_rate: [{ id: 9, name: 'Repeat drop', count: 2, catches: 10000, sources: 2 }],
    lowest_drop_rate: [{ id: 6, name: 'Scarce item', count: 1, catches: 16000, sources: 1 }],
    rarest_loot: [
      { id: 3, name: 'Rare drop', count: 1 },
      { id: 5, name: null, count: 2 },
    ],
    fewest_catches: [{ id: 7, name: 'Rare mouse', count: 12, catches: 3 }],
    lowest_catch_rate: [],
    common_loot: [],
    most_encountered: [],
    busiest_locations: [],
  };
  return { archive, stats };
}
