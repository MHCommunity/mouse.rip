import { searchRecords, type SearchRecord } from '../src/lib/search';
import { readFileSync } from 'node:fs';

const base = process.argv[2];
if (!base) throw new Error('Pass a preview or deployment URL.');
const query = 'valour rift';
const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
console.log('### Agent endpoint timings (ms)\n');
console.log('| Request | First observed | Median of five repeats |');
console.log('| --- | ---: | ---: |');
for (const path of ['/agents', '/mice/acolyte.md', '/.well-known/search?q=valour+rift&format=json']) {
  const times = [];
  for (let i = 0; i < 6; i++) {
    const start = performance.now();
    const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(path + ' returned ' + response.status);
    await response.arrayBuffer();
    times.push(performance.now() - start);
  }
  console.log('| ' + path + ' | ' + times[0].toFixed(1) + ' | ' + median(times.slice(1)).toFixed(1) + ' |');
}

// Isolate the ranking cost from HTTP. The first run also parses and normalizes the index.
const json = readFileSync('build/agents/search-records.json', 'utf8');
let records: SearchRecord[] | undefined;
const cpu = Array.from({ length: 6 }, () => {
  const start = process.cpuUsage();
  records ??= JSON.parse(json) as SearchRecord[];
  searchRecords(records, query, 10);
  const { user, system } = process.cpuUsage(start);
  return (user + system) / 1000;
});
console.log('| Search CPU (local Bun process) | ' + cpu[0].toFixed(1) + ' | ' + median(cpu.slice(1)).toFixed(1) + ' |');
console.log('\nHTTP times include network latency. Check Workers Logs for production CPU and index loads.\n');
