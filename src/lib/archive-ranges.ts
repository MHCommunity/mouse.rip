import type { LocalFile } from './archive-folder';

type Remote = Exclude<LocalFile['data'], File>;
const MiB = 1024 * 1024;

// DuckDB's blocking FileReader backend calls size and slice synchronously. Keep network access
// private to these handles, so a SQL expression can never choose a URL, headers or request body.
export async function rangeReader(files: LocalFile[]) {
  const Request = XMLHttpRequest;
  const tails = new Map<Remote, ArrayBuffer>();
  const queue = files.map((f) => f.data).filter((data): data is Remote => 'url' in data);
  let remaining = 512 * MiB;
  let requests = 1024;
  function check(file: Remote, start: number, end: number) {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start || end > file.size)
      throw new Error('Invalid file range.');
    remaining -= end - start;
    if (remaining < 0 || --requests < 0)
      throw new Error('Query transfer limit reached. Select fewer years or download the files.');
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
    return bytes;
  }
  // Validate the Parquet footers in parallel before handing control to the synchronous engine.
  await Promise.all(
    Array.from({ length: Math.min(6, queue.length) }, async () => {
      for (let file = queue.pop(); file; file = queue.pop()) {
        const start = Math.max(0, file.size - 128 * 1024);
        const res = await fetch(file.url, {
          headers: { Range: check(file, start, file.size) },
          redirect: 'manual',
          credentials: 'omit',
        });
        if (res.status !== 206) throw new Error('Parquet range unavailable. Try again or use a local snapshot.');
        tails.set(
          file,
          validate(file, res.status, res.headers.get('Content-Range'), await res.arrayBuffer(), start, file.size),
        );
      }
    }),
  );
  return (file: LocalFile['data']) => {
    if (!('url' in file)) return file;
    const tail = tails.get(file)!;
    let offset = 0;
    let cache = new ArrayBuffer(0);
    return {
      size: file.size,
      slice(start: number, stop: number) {
        const end = Math.min(stop, file.size);
        if (start >= file.size - tail.byteLength)
          return new Blob([tail]).slice(start - file.size + tail.byteLength, end - file.size + tail.byteLength);
        if (start < offset || end > offset + cache.byteLength) {
          const until = Math.min(file.size, Math.max(end, start + MiB));
          const xhr = new Request();
          xhr.open('GET', file.url, false);
          xhr.responseType = 'arraybuffer';
          xhr.setRequestHeader('Range', check(file, start, until));
          xhr.send(null);
          if (xhr.responseURL !== file.url) throw new Error('Unexpected Parquet origin.');
          cache = validate(file, xhr.status, xhr.getResponseHeader('Content-Range'), xhr.response, start, until);
          offset = start;
        }
        return new Blob([cache.slice(start - offset, end - offset)]);
      },
    };
  };
}
