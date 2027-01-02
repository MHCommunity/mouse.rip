// Regenerate the tiny synthetic fixture with a local DuckDB CLI. Normal builds use the checked-in bytes.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { archiveViews } from '../src/lib/archive-views';

const labels = {
  mice: { 1: 'Glazy Mouse', 2: 'Sample Mouse' },
  locations: { 1: 'Sample Meadow', 2: 'Sample Harbour', 3: 'Sample Workshop' },
  cheese: { 1: 'Sample Cheese' },
  charms: { 1: 'Sample Charm' },
  traps: { 1: 'Sample Trap', 4141: 'Gift of the Dragons' },
  bases: { 1: 'Sample Base' },
  loot: { 1: 'Sample Crumb', 2: 'Sample Token', 4132: 'Gift of the Dragons' },
  stages: { 1: 'Day', 2: 'Rain' },
};
const tables = ['hunts', 'hunt_loot', 'hunt_stage', ...Object.keys(labels)];
const views = ['hunt_details', 'loot_details', 'hunt_stages', 'loot_per_hunt_item'];
const sql = `
CREATE TABLE hunts(hunt_id UINTEGER,hunt_date DATE,location_id USMALLINT,mouse_id USMALLINT,cheese_id UINTEGER,
 charm_id UINTEGER,trap_id UINTEGER,base_id UINTEGER,caught BOOLEAN,attracted BOOLEAN,shield BOOLEAN,
 total_power INTEGER,total_luck INTEGER,attraction_bonus INTEGER,is_lucky_catch BOOLEAN);
INSERT INTO hunts SELECT i,DATE '2024-01-01'+((i-1)//3)::INT,if(i<=6,1,2),if(i=6,NULL,if(i in (4,5,10,11),2,1)),1,
 if(i%3=0,1,NULL),1,1,i not in (3,5,6,12),i!=6,false,100+i,3,0,false FROM range(1,13) t(i);
-- One of each quantity, a second 15 split across two rows, a catch without loot, and a miss.
INSERT INTO hunts SELECT i,DATE '2026-12-15',3,2,1,NULL,4141,1,i!=28,true,false,100+i,3,0,false
 FROM range(13,29) t(i);
CREATE TABLE hunt_loot(hunt_id UINTEGER,hunt_date DATE,loot_id UINTEGER,amount UINTEGER,lucky BOOLEAN);
INSERT INTO hunt_loot SELECT hunt_id,hunt_date,item,n,false FROM hunts JOIN (VALUES (1,1,2),(1,1,3),(3,1,1),(4,2,2),(7,2,1),(8,1,1),(10,2,4)) t(hunt_id,item,n) USING(hunt_id);
INSERT INTO hunt_loot SELECT hunt_id,hunt_date,4132,hunt_id-3,false FROM hunts WHERE hunt_id BETWEEN 13 AND 23;
INSERT INTO hunt_loot SELECT hunt_id,hunt_date,4132,n,false FROM hunts
 JOIN (VALUES (24,50),(25,100),(26,7),(26,8)) t(hunt_id,n) USING(hunt_id);
CREATE TABLE hunt_stage(hunt_id UINTEGER,hunt_date DATE,stage_id USMALLINT);
INSERT INTO hunt_stage SELECT hunt_id,hunt_date,tag FROM hunts JOIN (VALUES (1,1),(1,2),(2,1),(4,2),(9,2)) t(hunt_id,tag) USING(hunt_id);
${Object.entries(labels)
  .map(([table, names]) => {
    const rows = Object.entries(names).map(([id, name]) => `(${id},'${name}')`);
    const source = table === 'loot' ? 'hunt_loot' : table === 'stages' ? 'hunt_stage' : 'hunts';
    const column = (table === 'mice' ? 'mouse' : table.replace(/s$/, '')) + '_id';
    return `CREATE TABLE ${table} AS SELECT v.id::UINTEGER AS id,v.name,NULL::UINTEGER game_id,NULL::VARCHAR slug,count(f.hunt_id) observations,min(f.hunt_date) first_seen,max(f.hunt_date) last_seen
 FROM (VALUES ${rows.join(',')}) v(id,name) LEFT JOIN ${source} f ON v.id=f.${column} GROUP BY ALL ORDER BY 1;`;
  })
  .join('\n')}
${tables.map((name) => `COPY ${name} TO '${name}.parquet' (FORMAT PARQUET,COMPRESSION ZSTD);`).join('\n')}
${archiveViews}
SELECT table_name, column_name,data_type FROM information_schema.columns ORDER BY table_name,ordinal_position;`;
const cwd = mkdtempSync(join(tmpdir(), 'archive-sample-'));
try {
  const columns: { table_name: string; column_name: string; data_type: string }[] = JSON.parse(
    execFileSync(process.env.DUCKDB_BIN || 'duckdb', ['-bail', '-json', '-c', sql], { cwd, encoding: 'utf8' }),
  );
  const files = Object.fromEntries(
    tables.map((name) => [name, readFileSync(join(cwd, name + '.parquet')).toString('base64')]),
  );
  const schema = [...views, ...tables].map((name) => ({
    name,
    view: views.includes(name),
    columns: columns.filter((c) => c.table_name === name).map((c) => [c.column_name, c.data_type]),
  }));
  if (schema.some((t) => !t.columns.length)) throw new Error('Missing sample schema');
  writeFileSync('src/data/archive-sample.json', JSON.stringify(files, null, 2) + '\n');
  writeFileSync('src/data/archive-schema.json', JSON.stringify(schema, null, 2) + '\n');
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
