import type { LocalFile } from './archive-folder';

type Remote = Exclude<LocalFile['data'], File>;
const MiB = 1024 * 1024;
export const downloadError = 'Couldn’t download archive data. Check your connection and run the query again.';

export const transferLimits = [512, 128, 32, 8];

export function rangeBudget(limit = transferLimits[0]) {
  if (!transferLimits.includes(limit)) throw new Error('Invalid Parquet transfer limit.');
  let remaining = limit * MiB;
  let requests = 1024;
  return (bytes: number) => {
    if (bytes > remaining)
      throw new Error('Query transfer limit reached (' + limit + ' MiB). Try fewer years or download the files.');
    if (!requests) throw new Error('Query request limit reached. Try fewer years or download the files.');
    remaining -= bytes;
    requests--;
  };
}

// DuckDB's blocking FileReader backend calls size and slice synchronously. Keep network access
// private to these handles, so a SQL expression can never choose a URL, headers or request body.
export async function rangeReader(files: LocalFile[], transferMiB?: number, received?: (bytes: number) => void) {
  const Request = XMLHttpRequest;
  const tails = new Map<Remote, ArrayBuffer>();
  const queue = files.map((f) => f.data).filter((data): data is Remote => 'url' in data);
  const reserve = rangeBudget(transferMiB);
  function check(file: Remote, start: number, end: number) {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start || end > file.size)
      throw new Error('Invalid file range.');
    reserve(end - start);
    return 'bytes=' + start + '-' + (end - 1);
  }
  function validate(
    file: Remote,
    status: number,
    header: string | null,
    bytes: ArrayBuffer,
    start: number,
    end: number,
  ) {
    if (
      status !== 206 ||
      header !== 'bytes ' + start + '-' + (end - 1) + '/' + file.size ||
      bytes.byteLength !== end - start
    )
      throw new Error('Incomplete Parquet range. Try again or use a local snapshot.');
    received?.(bytes.byteLength);
    return bytes;
  }
  // A dropped connection can interrupt any of hundreds of reads. Charge the retry to the same budget.
  async function footer(file: Remote) {
    const start = Math.max(0, file.size - 128 * 1024);
    for (let attempt = 0; attempt < 2; attempt++) {
      const range = check(file, start, file.size);
      try {
        const res = await fetch(file.url, {
          headers: { Range: range },
          redirect: 'manual',
          credentials: 'omit',
        });
        if (res.status !== 206) throw new Error('Parquet range unavailable. Try again or use a local snapshot.');
        return validate(file, res.status, res.headers.get('Content-Range'), await res.arrayBuffer(), start, file.size);
      } catch (error) {
        if (!(error instanceof TypeError)) throw error;
      }
    }
    throw new Error(downloadError);
  }
  await Promise.all(
    Array.from({ length: Math.min(6, queue.length) }, async () => {
      for (let file = queue.pop(); file; file = queue.pop()) tails.set(file, await footer(file));
    }),
  );
  const cached = cachedSlices((file, start, end) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const xhr = new Request();
      xhr.open('GET', file.url, false);
      xhr.responseType = 'arraybuffer';
      xhr.setRequestHeader('Range', check(file, start, end));
      try {
        xhr.send(null);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'NetworkError')) throw error;
        continue;
      }
      // Firefox can also report a reset with status zero and an empty response URL.
      if (xhr.status === 0) continue;
      if (xhr.responseURL !== file.url) throw new Error('Unexpected Parquet origin.');
      return validate(file, xhr.status, xhr.getResponseHeader('Content-Range'), xhr.response, start, end);
    }
    throw new Error(downloadError);
  });
  return (file: LocalFile['data']) => ('url' in file ? cached(file, tails.get(file)!) : file);
}

// DuckDB alternates between column chunks and revisits the same row groups. Align reads to
// reusable blocks and bound the whole query's cache, even when many partitions are open.
export function cachedSlices(read: (file: Remote, start: number, end: number) => ArrayBuffer) {
  const blocks = new Map<string, Blob>();
  return (file: Remote, footer: ArrayBuffer) => {
    const tail = new Blob([footer]);
    const boundary = file.size - tail.size;
    return {
      size: file.size,
      slice(start: number, stop: number) {
        const end = Math.min(stop, file.size);
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start)
          throw new Error('Invalid file range.');
        if (start >= boundary) return tail.slice(start - boundary, end - boundary);
        const pieces: Blob[] = [];
        for (let offset = Math.floor(start / MiB) * MiB; offset < Math.min(end, boundary); offset += MiB) {
          const key = file.url + '#' + offset;
          let block = blocks.get(key);
          if (block) blocks.delete(key);
          else {
            block = new Blob([read(file, offset, Math.min(offset + MiB, boundary))]);
            if (blocks.size >= 16) blocks.delete(blocks.keys().next().value!);
          }
          blocks.set(key, block);
          pieces.push(block.slice(Math.max(0, start - offset), end - offset));
        }
        if (end > boundary) pieces.push(tail.slice(0, end - boundary));
        return new Blob(pieces);
      },
    };
  };
}
