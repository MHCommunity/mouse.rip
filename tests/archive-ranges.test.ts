import { expect, test } from 'bun:test';
import { cachedSlices, rangeBudget } from '@/lib/archive-ranges';

const block = 1024 * 1024;
const remote = { url: 'https://example.test/hunts', size: 2 * block + 9 };
const tail = Uint8Array.from([5, 6, 7, 8]).buffer;

test('read overlapping blocks once and splice the footer without another request', async () => {
  const reads: number[][] = [];
  const handle = cachedSlices((_, start, end) => {
    reads.push([start, end]);
    return new Uint8Array(end - start).fill(1 + start / block).buffer;
  })(remote, tail);
  expect(Array.from(await handle.slice(block - 1, block + 2).bytes())).toEqual([1, 2, 2]);
  expect(Array.from(await handle.slice(0, 2).bytes())).toEqual([1, 1]);
  expect(Array.from(await handle.slice(2 * block - 1, remote.size + 100).bytes())).toEqual([
    2, 3, 3, 3, 3, 3, 5, 6, 7, 8,
  ]);
  expect(Array.from(await handle.slice(remote.size - 2, remote.size).bytes())).toEqual([7, 8]);
  expect(reads).toEqual([
    [0, block],
    [block, 2 * block],
    [2 * block, 2 * block + 5],
  ]);
  expect(() => handle.slice(-1, 1)).toThrow();
  expect(() => handle.slice(1, 0)).toThrow();
});

test('eviction across files keeps recently used bytes and isolates identical offsets', async () => {
  const reads: string[] = [];
  const cached = cachedSlices((file, start, end) => {
    reads.push(file.url);
    return new Uint8Array(end - start).fill(Number(file.url)).buffer;
  });
  const handles = Array.from({ length: 17 }, (_, i) => cached({ url: String(i), size: 12 }, tail));
  for (const handle of handles.slice(0, 16)) handle.slice(0, 1);
  expect(Array.from(await handles[0].slice(0, 1).bytes())).toEqual([0]);
  handles[16].slice(0, 1);
  handles[0].slice(0, 1);
  expect(reads).toHaveLength(17);
  expect(Array.from(await handles[1].slice(0, 1).bytes())).toEqual([1]);
  expect(reads).toHaveLength(18);
});

test('each query has a fresh byte and request limit and cannot exceed the production cap', () => {
  const small = rangeBudget(8);
  small(128 * 1024);
  small(8 * block - 128 * 1024);
  expect(() => small(1)).toThrow('8 MiB');
  const normal = rangeBudget();
  normal(512 * block);
  expect(() => normal(1)).toThrow('512 MiB');
  for (const invalid of [0, -1, 1024, Infinity, NaN]) expect(() => rangeBudget(invalid)).toThrow();
  const many = rangeBudget();
  for (let i = 0; i < 1024; i++) many(1);
  expect(() => many(1)).toThrow('request limit');
});
