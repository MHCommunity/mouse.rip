export const sqlLimit = 16000;
export const previewLimit = 1000;
const dragonDrops = `FROM hunts h
JOIN loot_per_hunt_item l USING (hunt_id, hunt_date)
WHERE h.caught
  -- Gift of the Dragons Trap and its recorded gift drops
  AND h.trap_id = 4141 AND l.loot_id = 4132`;

// Over all years, the recent examples download most of the 512 MiB limit and take about a minute or more.
export const examples: { name: string; sql: string; recent?: boolean }[] = [
  {
    name: 'Catches by mouse',
    recent: true,
    sql: `SELECT mouse_name, encounters, catches
FROM (
  SELECT mouse_id, count(*) AS encounters, countif(caught) AS catches
  FROM hunts
  WHERE attracted AND mouse_id IS NOT NULL
  GROUP BY mouse_id
) totals
LEFT JOIN (SELECT id AS mouse_id, name AS mouse_name FROM mice)
  USING (mouse_id)
ORDER BY encounters DESC, mouse_name, mouse_id;`,
  },
  {
    name: 'Drops per successful catch',
    sql: `SELECT loc.name AS location_name, count(*) AS catches,
       count(l.quantity) AS drop_hunts,
       coalesce(sum(l.quantity), 0) AS crumbs,
       round(100.0 * count(l.quantity) / count(*), 2) AS drop_pct
FROM hunts h
LEFT JOIN locations loc ON loc.id = h.location_id
LEFT JOIN loot_per_hunt_item l
  ON h.hunt_id = l.hunt_id AND l.loot_id = 1
WHERE h.caught AND h.mouse_id IS NOT NULL
GROUP BY loc.name
ORDER BY loc.name;`,
  },
  {
    name: 'Gift of the Dragons distribution',
    sql: `SELECT l.quantity AS gifts, count(*) AS drops,
       round(100.0 * count(*) / sum(count(*)) OVER (), 4) AS probability_pct,
       round(sum(count(*)) OVER () / count(*), 2) AS one_in
${dragonDrops}
GROUP BY l.quantity
ORDER BY gifts;`,
  },
  {
    name: 'Gift of the Dragons summary',
    sql: `SELECT count(*) AS total_drops, sum(l.quantity) AS total_gifts,
       round(avg(l.quantity), 4) AS mean,
       median(l.quantity) AS median, mode(l.quantity) AS mode,
       min(l.quantity) AS minimum, max(l.quantity) AS maximum,
       round(stddev_pop(l.quantity), 4) AS std_dev,
       quantile_disc(l.quantity, 0.25) AS p25,
       quantile_disc(l.quantity, 0.75) AS p75,
       quantile_disc(l.quantity, 0.90) AS p90,
       quantile_disc(l.quantity, 0.99) AS p99
${dragonDrops};`,
  },
  {
    name: 'Glazy Mouse by day',
    recent: true,
    sql: `SELECT hunt_date, count(*) AS encounters,
       countif(caught) AS catches
FROM hunts
WHERE mouse_id IN (SELECT id FROM mice WHERE name IN ('Glazy Mouse', 'Glazy'))
GROUP BY hunt_date
ORDER BY hunt_date;`,
  },
  {
    name: 'Loot on the latest 1,000 missed catches',
    recent: true,
    sql: `WITH misses AS (
  SELECT hunt_id, hunt_date, mouse_id
  FROM hunts
  WHERE attracted AND NOT caught
  ORDER BY hunt_date DESC, hunt_id
  LIMIT 1000
)
SELECT hunt_date, misses.hunt_id, m.name AS mouse_name, l.name AS item_name, f.amount
FROM misses LEFT JOIN hunt_loot f USING (hunt_id, hunt_date)
LEFT JOIN mice m ON m.id = misses.mouse_id
LEFT JOIN loot l ON l.id = f.loot_id
ORDER BY hunt_date DESC, hunt_id, f.loot_id;`,
  },
  {
    name: 'Stage tags for the latest 1,000 hunts',
    recent: true,
    sql: `WITH recent AS (
  SELECT hunt_id, hunt_date, mouse_id
  FROM hunts
  ORDER BY hunt_date DESC, hunt_id
  LIMIT 1000
)
SELECT hunt_id, hunt_date, m.name AS mouse_name,
       coalesce(list(DISTINCT s.name ORDER BY s.name)
         FILTER (WHERE f.stage_id IS NOT NULL), []) AS stage_names
FROM recent LEFT JOIN hunt_stage f USING (hunt_id, hunt_date)
LEFT JOIN mice m ON m.id = recent.mouse_id
LEFT JOIN stages s ON s.id = f.stage_id
GROUP BY hunt_id, hunt_date, m.name
ORDER BY hunt_date DESC, hunt_id;`,
  },
];

// Sample Crumb only exists in the fictional dataset.
export const archiveExamples = examples.map((example) =>
  example.name === 'Drops per successful catch'
    ? {
        name: 'Gift of the Dragons per successful catch',
        sql: `SELECT loc.name AS location_name, count(*) AS catches,
       count(l.quantity) AS drop_hunts,
       coalesce(sum(l.quantity), 0) AS gifts,
       round(100.0 * count(l.quantity) / count(*), 2) AS drop_pct
FROM hunts h
LEFT JOIN locations loc ON loc.id = h.location_id
LEFT JOIN loot_per_hunt_item l
  ON h.hunt_id = l.hunt_id AND h.hunt_date = l.hunt_date AND l.loot_id = 4132
WHERE h.caught AND h.trap_id = 4141
GROUP BY loc.name
ORDER BY loc.name;`,
      }
    : example,
);

export type Preview = {
  columns: string[];
  rows: (string | null)[][];
  truncated: boolean;
  parquet: Uint8Array<ArrayBuffer>;
};
export type SqlReply = { result: Preview } | { error: string };
export type SqlProgress = {
  stage: 'engine' | 'files' | 'query';
  opened: number;
  files: number;
  /** Parquet bytes received so far. */
  bytes: number;
};
export type SqlMessage = SqlReply | { progress: SqlProgress };

// Keep the statement inside a derived table. DuckDB's external access settings and the worker's
// network restrictions apply independently of these input checks.
export function selectQuery(text: string) {
  const query = text.trim().replace(/;$/, '');
  if (text.length > sqlLimit || !/^\s*(select|with)\b/i.test(query) || /[;\0]/.test(query)) {
    throw new Error('Use one SELECT or WITH query. Semicolons go only at the end.');
  }
  return query;
}
const sampleVersion = '2';
export function sqlHash(sql?: string) {
  const params = new URLSearchParams({ view: 'sql', sample: '1', v: sampleVersion });
  if (sql !== undefined) params.set('sql', sql);
  return '#' + params.toString();
}
export function readSqlHash(hash: string) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (params.get('view') !== 'sql') return undefined;
  const version = params.get('v');
  if (params.get('sample') !== '1' || (version !== sampleVersion && version !== '1')) return null;
  const sample = params.get('sql') ?? '';
  if (params.size !== (params.has('sql') ? 4 : 3) || sample.length > sqlLimit) return null;
  return { sample, olderSample: version !== sampleVersion };
}

export function previewText({ columns, rows }: Pick<Preview, 'columns' | 'rows'>, format: 'csv' | 'json') {
  if (format === 'json')
    return (
      JSON.stringify(
        rows.map((row) => Object.fromEntries(columns.map((key, i) => [key, row[i]]))),
        null,
        2,
      ) + '\n'
    );
  function escape(value: string | null) {
    if (value === null) return '';
    const safe = /^\s*[=+@-]/.test(value) && !/^[-+]?\d+(\.\d+)?$/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  return [columns, ...rows].map((row) => row.map(escape).join(',')).join('\r\n') + '\r\n';
}
