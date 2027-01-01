export const archiveId = 'deadbeefdeadbeef-11111111-1111-4111-8111-111111111111';

export function archiveFixture() {
  const root = 'https://data.mouse.rip/mhct/snapshots/' + archiveId + '/';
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
