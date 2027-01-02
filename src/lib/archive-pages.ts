import { z } from './archive-zod';

const count = z.int().nonnegative();
const pageSize = 1000;
const page = z.object({
  meta: z.object({
    snapshot_id: z.string(),
    offset: count,
    count,
    total: count,
    limit: z.literal(pageSize),
    has_more: z.boolean(),
    next_offset: count.nullable(),
  }),
  data: z.array(z.unknown()).max(pageSize),
});

export async function requestArchive(url: URL, signal: AbortSignal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
  if (!response.ok) throw new Error('Archive request failed');
  return response.json();
}

export async function* archivePages(url: URL, snapshot: string, signal: AbortSignal) {
  url.searchParams.set('snapshot', snapshot);
  let offset = 0;
  let total: number | undefined;
  for (;;) {
    url.searchParams.set('offset', String(offset));
    url.searchParams.set('limit', String(pageSize));
    const { data, meta } = page.parse(await requestArchive(url, signal));
    total ??= meta.total;
    const next = offset + data.length;
    if (
      meta.snapshot_id !== snapshot ||
      meta.total !== total ||
      meta.offset !== offset ||
      meta.count !== data.length ||
      data.length !== Math.min(pageSize, total - offset) ||
      meta.has_more !== next < total ||
      meta.next_offset !== (next < total ? next : null)
    ) {
      throw new Error('Incomplete archive page');
    }
    yield data;
    if (!meta.has_more) break;
    offset = next;
  }
}
