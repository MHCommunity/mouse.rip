import { lookups, type Lookup } from '@/lib/hunt-data';
import { choices, deadline, drops, periods, results, tracker } from '@/lib/mhct';

async function read(path: string) {
  const response = await fetch('https://www.mhct.win/' + path, {
    next: { revalidate: path === 'countdown.php' ? 300 : 3600 },
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('MHCT unavailable');
  return response;
}

function success(data: unknown) {
  return Response.json(data, { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=300' } });
}
function invalid() {
  return Response.json({ error: 'Invalid lookup' }, { status: 400 });
}

async function timeFilters() {
  return periods(await (await read('attractions.php')).text());
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const kind = params.get('kind');
  try {
    if (kind === 'periods') return success(await timeFilters());
    if (kind === 'event') return success(deadline(await (await read('countdown.php')).text()));
    if (kind === 'history' || kind === 'stats') {
      const html = await (await read(kind === 'history' ? 'rh-tracker.php' : 'tracker.php')).text();
      return success(tracker(html, kind));
    }
    if (!kind || !Object.hasOwn(lookups, kind)) return invalid();
    const lookup = kind as Lookup;
    const id = params.get('id') ?? 'all';
    if (id !== 'all' && !/^[1-9]\d{0,6}$/.test(id)) return invalid();
    const query = new URLSearchParams({ item_id: id, item_type: lookup });
    if (id !== 'all' && (lookup === 'mouse' || lookup === 'loot')) {
      const time = params.get('time') ?? 'all_time';
      if (time !== 'all_time' && !(await timeFilters()).some((o) => o.value === time)) return invalid();
      query.set('timefilter', time);
      if (lookup === 'mouse') query.set('min_hunts', '100');
    }
    const raw: unknown = await (await read('searchByItem.php?' + query)).json();
    if (id === 'all') return success(choices.parse(raw));
    return success(lookup === 'loot' ? drops.parse(raw) : results(lookup, raw));
  } catch {
    return Response.json({ error: 'Could not read MHCT records.' }, { status: 502 });
  }
}
