export const sqlLimit = 16000;
export const previewLimit = 1000;
export const examples = [
  {
    name: 'Catches by mouse',
    sql: `SELECT mouse_name, count(*) AS encounters,
       countif(caught) AS catches
FROM hunt_details
WHERE attracted AND mouse_id IS NOT NULL
GROUP BY mouse_name
ORDER BY encounters DESC, mouse_name;`,
  },
  {
    name: 'Drops per successful catch',
    sql: `SELECT h.location_name, count(*) AS catches,
       count(l.quantity) AS drop_hunts,
       coalesce(sum(l.quantity), 0) AS crumbs,
       round(100.0 * count(l.quantity) / count(*), 2) AS drop_pct
FROM hunt_details h
LEFT JOIN loot_per_hunt_item l
  ON h.hunt_id = l.hunt_id AND l.loot_id = 1
WHERE h.caught AND h.mouse_id IS NOT NULL
GROUP BY h.location_name
ORDER BY h.location_name;`,
  },
  {
    name: 'Glazy Mouse by day',
    sql: `SELECT hunt_date, count(*) AS encounters,
       countif(caught) AS catches
FROM hunt_details
WHERE mouse_name = 'Glazy Mouse'
GROUP BY hunt_date
ORDER BY hunt_date;`,
  },
  {
    name: 'Loot on missed catches',
    sql: `SELECT hunt_date, mouse_name, item_name, amount
FROM loot_details
WHERE attracted AND NOT caught
ORDER BY hunt_date, hunt_id;`,
  },
  {
    name: 'Stage tags per hunt',
    sql: `SELECT h.hunt_id, h.mouse_name, s.stage_names
FROM hunt_details h
JOIN hunt_stages s USING (hunt_id, hunt_date)
ORDER BY h.hunt_id;`,
  },
];

export type Preview = {
  columns: string[];
  rows: (string | null)[][];
  truncated: boolean;
  parquet: Uint8Array<ArrayBuffer>;
};
export type SqlReply = { result: Preview } | { error: string };

// Keep the statement inside a derived table. DuckDB's external access settings and the worker's
// network restrictions apply independently of these input checks.
export function selectQuery(text: string) {
  const query = text.trim().replace(/;$/, '');
  if (text.length > sqlLimit || !/^\s*(select|with)\b/i.test(query) || /[;\0]/.test(query)) {
    throw new Error('Use one SELECT or WITH query. Only a final semicolon is supported.');
  }
  return query;
}
export function sqlHash(sql: string) {
  return '#' + new URLSearchParams({ view: 'sql', sample: '1', v: '1', sql }).toString();
}
export function readSqlHash(hash: string) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (params.get('view') !== 'sql') return undefined;
  if (params.size === 3 && params.get('v') === '1' && params.get('sample') === '1') return '';
  const sql = params.get('sql');
  if (
    params.size !== 4 ||
    params.get('sample') !== '1' ||
    params.get('v') !== '1' ||
    sql === null ||
    sql.length > sqlLimit
  )
    return null;
  return sql;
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
