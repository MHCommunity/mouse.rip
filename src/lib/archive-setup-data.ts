import type { LookupRow } from './archive-lookup';

export type SetupData = { loot: boolean; csv: string };
export function setupColumns(loot: boolean) {
  return [
    ['location_id', 'UINTEGER'],
    ['cheese_id', 'UINTEGER'],
    ['stage_ids', 'VARCHAR'],
    ['hunts', 'BIGINT'],
    ...(loot
      ? [
          ['catches', 'BIGINT'],
          ['drop_hunts', 'BIGINT'],
          ['total_quantity', 'BIGINT'],
          ['first_seen', 'DATE'],
          ['last_seen', 'DATE'],
        ]
      : [
          ['attracted_hunts', 'BIGINT'],
          ['encounters', 'BIGINT'],
          ['catches', 'BIGINT'],
        ]),
  ];
}

// Only validated source IDs, counts and ISO dates cross into DuckDB. Keep names
// out of the CSV and pass the rows as data, separate from the editable query.
export function setupData(loot: boolean, rows: LookupRow[]): SetupData {
  const csv = rows
    .map((r) =>
      [
        r.location,
        r.cheese,
        r.stages.join('|') || '-',
        r.hunts,
        r.denominator,
        r.numerator,
        r.secondary,
        ...(loot ? [r.first, r.last] : []),
      ].join(','),
    )
    .join('\n');
  return { loot, csv };
}
