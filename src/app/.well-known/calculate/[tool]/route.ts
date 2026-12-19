import snapshot from '@/data/generated/snapshot.json';
import { calculators } from '@/lib/agents/tools';
import { calculate, InvalidInput } from '@/lib/agents/calculate';
import { readAsset } from '@/lib/agents/assets';
import { documentResponse, origin, pageFormat } from '@/lib/agents/http';
import { pageTitle } from '@/lib/search';

export async function GET(request: Request, { params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const spec = calculators.get(tool);
  if (!spec) return documentResponse(request, 'Unknown calculator.', '/error.md', undefined, 404);
  const { pathname, searchParams: q } = new URL(request.url);
  // Next's server shows the address the visitor asked for, and the Worker the one the proxy rewrote it to.
  const page = q.get('format') === pageFormat || !/\.md$|^\/\.well-known\//.test(pathname);
  q.delete('format');
  // Deleting keys while iterating the live query would skip adjacent campaign parameters.
  for (const key of new Set(q.keys())) if (key.startsWith('utm_')) q.delete(key);
  const path = '/' + tool;
  const example = origin + path + '.md?' + spec[0];
  try {
    if (q.toString().length > 2048) throw new InvalidInput();
    const lines = await calculate(tool, q);
    // These pages read the same inputs from their address, so the link opens the calculation it sits under.
    const interactive = ['best-setup', 'rank-up-calculator', 'valour-rift-floors'].includes(tool)
      ? '?' + q.toString()
      : '';
    return documentResponse(
      request,
      [
        '# ' + (pageTitle(path) ?? tool),
        '',
        ...lines.map((line) => '- ' + line),
        '',
        spec[1],
        ...(['catch-rate-estimator', 'best-setup', 'minlucks', 'map-planner'].includes(tool)
          ? [
              '',
              '[Game data](https://api.mouse.rip/docs) snapshot from ' + snapshot.date + '. Hunt samples may be older.',
            ]
          : []),
        '',
        '[Calculator](' +
          origin +
          path +
          interactive +
          ') · [Repeat calculation](' +
          origin +
          path +
          '.md?' +
          q.toString() +
          ')',
        '',
      ].join('\n'),
      path + '.md',
      path,
      200,
      true,
    );
  } catch (error) {
    if (!(error instanceof InvalidInput)) throw error;
    // A page address that isn't a calculation, such as a location and cheese with no trap, gets the page's document.
    if (page) return documentResponse(request, await readAsset(path + '.md'), path, path);
    return documentResponse(
      request,
      'Invalid or incomplete setup. ' + spec[1] + '\n\n[Example](' + example + ')\n',
      path + '.md',
      path,
      400,
      true,
    );
  }
}
