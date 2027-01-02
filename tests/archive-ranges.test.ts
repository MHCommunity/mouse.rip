import { afterEach, expect, test } from 'bun:test';
import { cachedSlices, downloadError, rangeBudget, rangeReader } from '@/lib/archive-ranges';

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

const { fetch: realFetch, XMLHttpRequest: realRequest } = globalThis;
afterEach(() => {
  Object.assign(globalThis, { fetch: realFetch, XMLHttpRequest: realRequest });
});

// Each outcome is one read after the footer: a dropped connection as Chromium or Firefox reports it, or a full reply.
async function reader(outcomes: ('throws' | 'status 0' | 'ok')[], size: number, limit = 8, footerDrops = 0) {
  const ranges: string[] = [];
  const received: number[] = [];
  const reply = (range: string) => {
    const [start, end] = range.slice(6).split('-').map(Number);
    return { body: new ArrayBuffer(end + 1 - start), header: `bytes ${start}-${end}/${size}` };
  };
  class Request {
    status = 0;
    responseURL = '';
    response: ArrayBuffer | null = null;
    range = '';
    header = '';
    open() {}
    setRequestHeader(_: string, range: string) {
      this.range = range;
    }
    getResponseHeader() {
      return this.header;
    }
    send() {
      ranges.push(this.range);
      const outcome = outcomes.shift();
      if (outcome === 'throws') throw new DOMException('Dropped', 'NetworkError');
      if (outcome !== 'ok') return;
      const { body, header } = reply(this.range);
      Object.assign(this, { status: 206, responseURL: remote.url, response: body, header });
    }
  }
  Object.assign(globalThis, {
    XMLHttpRequest: Request,
    fetch: async (_: string, init: { headers: { Range: string } }) => {
      if (footerDrops-- > 0) throw new TypeError('Failed to fetch');
      const { body, header } = reply(init.headers.Range);
      return new Response(body, { status: 206, headers: { 'Content-Range': header } });
    },
  });
  const data = { url: remote.url, size };
  const handle = await rangeReader([{ table: 'hunts', year: 2027, rows: 1, data }], limit, (n) => received.push(n));
  const file = handle(data) as { slice: (start: number, end: number) => Blob };
  return { file, ranges, received };
}

const footer = 128 * 1024;
for (const drop of ['throws', 'status 0'] as const) {
  test(`retry a dropped read once when the browser reports it as ${drop}`, async () => {
    const { file, ranges, received } = await reader([drop, 'ok'], 2 * block);
    expect(file.slice(0, 4).size).toBe(4);
    expect(ranges).toEqual(['bytes=0-1048575', 'bytes=0-1048575']);
    expect(received).toEqual([footer, block]);
  });

  test(`stop after two dropped reads reported as ${drop}`, async () => {
    const { file, ranges } = await reader([drop, drop, 'ok'], 2 * block);
    expect(() => file.slice(0, 4)).toThrow(downloadError);
    expect(ranges).toHaveLength(2);
  });
}

test('retry a dropped footer once', async () => {
  expect((await reader([], 2 * block, 8, 1)).received).toEqual([footer]);
  await expect(reader([], 2 * block, 8, 2)).rejects.toThrow(downloadError);
});

test('charge a retry to the download limit', async () => {
  // The footer and seven blocks leave less than one block of the 8 MiB.
  const ok = Array<'ok'>(7).fill('ok');
  const clean = await reader([...ok], 10 * block);
  expect(clean.file.slice(0, 7 * block).size).toBe(7 * block);
  const dropped = await reader(['throws', ...ok], 10 * block);
  expect(() => dropped.file.slice(0, 7 * block)).toThrow('8 MiB');
  expect(dropped.ranges).toHaveLength(7);
});
