import { expect, test } from 'bun:test';
import { examples, selectQuery, sqlHash, readSqlHash, sqlLimit, previewText } from '@/lib/archive-sql';
import sample from '@/data/archive-sample.json';
import schema from '@/data/archive-schema.json';

test('sample schema matches the bundled Parquet tables and four explorer views', () => {
  expect(schema.filter((t) => !t.view).map((t) => t.name)).toEqual(Object.keys(sample));
  expect(schema.filter((t) => t.view).map((t) => t.name)).toEqual([
    'hunt_details',
    'loot_details',
    'hunt_stages',
    'loot_per_hunt_item',
  ]);
  for (const file of Object.values(sample)) {
    const bytes = Buffer.from(file, 'base64');
    expect(bytes.subarray(0, 4).toString()).toBe('PAR1');
    expect(bytes.subarray(-4).toString()).toBe('PAR1');
  }
});
test('allow one bounded SELECT or WITH statement', () => {
  for (const example of examples) expect(selectQuery(example.sql)).not.toContain(';');
  expect(selectQuery(' with t as (select 1) select * from t; ')).toStartWith('with');
  for (const query of [
    '',
    'delete from hunts',
    'SELECT 1; select 2',
    'COPY hunts TO x',
    'INSTALL parquet',
    'select 1\0',
    'select ' + 'a'.repeat(sqlLimit),
  ])
    expect(() => selectQuery(query)).toThrow();
});
test('share SQL in a versioned sample fragment, reject conflicting datasets and preserve arbitrary text', () => {
  const sql = "SELECT '<script> #&=+🐭' AS label;\n";
  const hash = sqlHash(sql);
  expect(readSqlHash(hash)).toEqual({ sample: sql, olderSample: false });
  expect(readSqlHash(sqlHash())).toEqual({ sample: '', olderSample: false });
  expect(readSqlHash(hash.replace('v=2', 'v=1'))).toEqual({ sample: sql, olderSample: true });
  expect(readSqlHash(hash.replace('v=2', 'v=3'))).toBeNull();
  expect(readSqlHash(hash + '&sql=X')).toBeNull();
  expect(readSqlHash(hash + '&snapshot=bad')).toBeNull();
  expect(readSqlHash(hash.replace('sample=1', 'sample=2'))).toBeNull();
  expect(readSqlHash('#view=drops')).toBeUndefined();
});
test('quote CSV values and column names, escape spreadsheet formulas and preserve nulls and exact numbers in JSON', () => {
  const data = {
    columns: ['=formula', 'name', 'quantity'],
    rows: [
      [null, 'a"b', '9007199254740993'],
      ['-4', ' +cmd', '0'],
    ],
  };
  expect(previewText(data, 'csv')).toBe(
    `"'=formula","name","quantity"\r\n,"a""b","9007199254740993"\r\n"-4","' +cmd","0"\r\n`,
  );
  expect(JSON.parse(previewText(data, 'json'))[0]).toEqual({
    '=formula': null,
    name: 'a"b',
    quantity: '9007199254740993',
  });
});
