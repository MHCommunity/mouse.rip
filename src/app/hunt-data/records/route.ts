import { getCloudflareContext } from '@opennextjs/cloudflare';

import { lookups, type Choice, type Lookup } from '@/lib/hunt-data';
import { choices, drops, periods, results } from '@/lib/mhct';

/** How long an MHCT answer is reused before asking again. */
const UPSTREAM_TTL_SECONDS = 3600;
/** How long a failed MHCT request stands before it's tried again, so an outage isn't asked about on every visit. */
const FAILURE_TTL_SECONDS = 60;
/** Marks a cached entry that records a failure rather than an answer. */
const FAILED_HEADER = 'X-Upstream-Failed';

/** Run work after the response is sent. Without a Worker context (Node, tests) the work runs anyway. */
function afterResponse(work: Promise<unknown>) {
  const settled = work.catch(() => {});
  try {
    getCloudflareContext().ctx.waitUntil(settled);
  } catch {
    // No Worker context to hold open.
  }
}

class UpstreamError extends Error {}

/** Requests to MHCT already on their way in this isolate, so visitors asking at once share one. */
const pending = new Map<string, Promise<unknown>>();

/**
 * One MHCT page, parsed, and kept in Cloudflare's cache for an hour. Only an answer that parses is kept; a failure is
 * kept for a minute. The cache is absent under Node (`next start`, tests), where Next's own fetch cache does the job.
 */
function read<T>(path: string, origin: string, parse: (body: string) => T): Promise<T> {
  // Keyed under this site, in a query no lookup uses, so the entry can't be mistaken for a records response.
  const key = new URL('/hunt-data/records?mhct=' + encodeURIComponent(path), origin);
  const inFlight = pending.get(key.href);
  if (inFlight) return inFlight as Promise<T>;
  const work = load(key, path, parse).finally(() => pending.delete(key.href));
  pending.set(key.href, work);
  return work;
}

async function load<T>(key: URL, path: string, parse: (body: string) => T): Promise<T> {
  const cache = typeof caches === 'undefined' ? undefined : (caches as unknown as { default?: Cache }).default;
  const cached = await cache?.match(key).catch(() => undefined);
  if (cached) {
    if (cached.headers.has(FAILED_HEADER)) throw new UpstreamError('MHCT unavailable');
    return parse(await cached.text());
  }
  const remember = (body: string, ttl: number, type = 'text/plain', failed = false) =>
    cache &&
    afterResponse(
      cache.put(
        key,
        new Response(body, {
          headers: {
            'Content-Type': type,
            'Cache-Control': 'public, s-maxage=' + ttl,
            ...(failed ? { [FAILED_HEADER]: '1' } : {}),
          },
        }),
      ),
    );
  try {
    const response = await fetch('https://www.mhct.win/' + path, {
      next: { revalidate: UPSTREAM_TTL_SECONDS },
      // Cloudflare Workers reject the 'error' redirect mode. A redirect comes back as a 3xx, which fails the check below.
      redirect: 'manual',
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new UpstreamError('MHCT unavailable');
    const body = await response.text();
    const value = parse(body);
    remember(body, UPSTREAM_TTL_SECONDS, response.headers.get('Content-Type') ?? 'text/plain');
    return value;
  } catch (error) {
    remember('', FAILURE_TTL_SECONDS, 'text/plain', true);
    throw error;
  }
}

/** Raw records for the Hunt Data pages, kept out of search results like /data. */
const NOINDEX = { 'X-Robots-Tag': 'noindex' };

function success(data: unknown) {
  return Response.json(data, { headers: { ...NOINDEX, 'Cache-Control': 'public, max-age=300, s-maxage=300' } });
}
function failure(error: string, status: number) {
  return Response.json({ error }, { status, headers: NOINDEX });
}
function invalid() {
  return failure('Invalid lookup', 400);
}

function timeFilters(origin: string) {
  return read('attractions.php', origin, periods);
}

/** The names and IDs MHCT has records for, which every lookup of one ID is checked against before MHCT is asked. */
function choiceList(lookup: Lookup, origin: string): Promise<Choice[]> {
  const query = new URLSearchParams({ item_id: 'all', item_type: lookup });
  return read('searchByItem.php?' + query, origin, (body) => choices.parse(JSON.parse(body)));
}

export async function GET(request: Request) {
  const { searchParams: params, origin } = new URL(request.url);
  const kind = params.get('kind');
  try {
    if (kind === 'periods') return success(await timeFilters(origin));
    if (!kind || !Object.hasOwn(lookups, kind)) return invalid();
    const lookup = kind as Lookup;
    const id = params.get('id') ?? 'all';
    if (id === 'all') return success(await choiceList(lookup, origin));
    if (!/^[1-9]\d{0,6}$/.test(id)) return invalid();
    const query = new URLSearchParams({ item_id: id, item_type: lookup });
    if (lookup === 'mouse' || lookup === 'loot') {
      const time = params.get('time') ?? 'all_time';
      if (time !== 'all_time' && !(await timeFilters(origin)).some((o) => o.value === time)) return invalid();
      query.set('timefilter', time);
      if (lookup === 'mouse') query.set('min_hunts', '100');
    }
    if (!(await choiceList(lookup, origin)).some((choice) => choice.value === id)) {
      return failure('No MHCT records for that ID', 404);
    }
    return success(
      await read('searchByItem.php?' + query, origin, (body) => {
        const raw: unknown = JSON.parse(body);
        return lookup === 'loot' ? drops.parse(raw) : results(lookup, raw);
      }),
    );
  } catch {
    return failure('Could not read MHCT records.', 502);
  }
}
