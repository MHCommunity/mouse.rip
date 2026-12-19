import { getCloudflareContext } from '@opennextjs/cloudflare';

import { lookups, type Lookup } from '@/lib/hunt-data';
import { choices, drops, periods, results } from '@/lib/mhct';

/** How long an MHCT answer is reused before asking again. */
const UPSTREAM_TTL_SECONDS = 3600;

/** Run work after the response is sent. Without a Worker context (Node, tests) the work runs anyway. */
function afterResponse(work: Promise<unknown>) {
  const settled = work.catch(() => {});
  try {
    getCloudflareContext().ctx.waitUntil(settled);
  } catch {
    // No Worker context to hold open.
  }
}

/**
 * One MHCT page, kept in Cloudflare's cache for an hour. The cache is absent under Node (`next start`, tests),
 * where Next's own fetch cache does the same job.
 */
async function read(path: string, origin: string) {
  const cache = typeof caches === 'undefined' ? undefined : (caches as unknown as { default?: Cache }).default;
  // Keyed under this site, in a query no lookup uses, so the entry can't be mistaken for a records response.
  const key = new URL('/hunt-data/records?mhct=' + encodeURIComponent(path), origin);
  const cached = await cache?.match(key).catch(() => undefined);
  if (cached) return cached;
  const response = await fetch('https://www.mhct.win/' + path, {
    next: { revalidate: UPSTREAM_TTL_SECONDS },
    // Cloudflare Workers reject the 'error' redirect mode. A redirect comes back as a 3xx, which fails the check below.
    redirect: 'manual',
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('MHCT unavailable');
  if (!cache) return response;
  const body = await response.arrayBuffer();
  const headers = {
    'Content-Type': response.headers.get('Content-Type') ?? 'text/plain',
    'Cache-Control': 'public, s-maxage=' + UPSTREAM_TTL_SECONDS,
  };
  afterResponse(cache.put(key, new Response(body, { headers })));
  return new Response(body, { headers });
}

function success(data: unknown) {
  return Response.json(data, { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=300' } });
}
function invalid() {
  return Response.json({ error: 'Invalid lookup' }, { status: 400 });
}

async function timeFilters(origin: string) {
  return periods(await (await read('attractions.php', origin)).text());
}

export async function GET(request: Request) {
  const { searchParams: params, origin } = new URL(request.url);
  const kind = params.get('kind');
  try {
    if (kind === 'periods') return success(await timeFilters(origin));
    if (!kind || !Object.hasOwn(lookups, kind)) return invalid();
    const lookup = kind as Lookup;
    const id = params.get('id') ?? 'all';
    if (id !== 'all' && !/^[1-9]\d{0,6}$/.test(id)) return invalid();
    const query = new URLSearchParams({ item_id: id, item_type: lookup });
    if (id !== 'all' && (lookup === 'mouse' || lookup === 'loot')) {
      const time = params.get('time') ?? 'all_time';
      if (time !== 'all_time' && !(await timeFilters(origin)).some((o) => o.value === time)) return invalid();
      query.set('timefilter', time);
      if (lookup === 'mouse') query.set('min_hunts', '100');
    }
    const raw: unknown = await (await read('searchByItem.php?' + query, origin)).json();
    if (id === 'all') return success(choices.parse(raw));
    return success(lookup === 'loot' ? drops.parse(raw) : results(lookup, raw));
  } catch {
    return Response.json({ error: 'Could not read MHCT records.' }, { status: 502 });
  }
}
