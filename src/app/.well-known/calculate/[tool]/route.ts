import snapshot from '@/data/generated/snapshot.json';
import { calculators } from '@/lib/agents/tools';
import { calculate, InvalidInput } from '@/lib/agents/calculate';
import { documentResponse, origin } from '@/lib/agents/http';
import { pageTitle } from '@/lib/search';

export async function GET(request: Request, { params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const spec = calculators.get(tool);
  if (!spec) return documentResponse(request, 'Unknown calculator.', '/error.md', undefined, 404);
  const q = new URL(request.url).searchParams;
  q.delete('format');
  // Deleting keys while iterating the live query would skip adjacent campaign parameters.
  for (const key of new Set(q.keys())) if (key.startsWith('utm_')) q.delete(key);
  const path = '/' + tool;
  const example = origin + path + '.md?' + spec[0];
  try {
    if (q.toString().length > 2048) throw new InvalidInput();
    const lines = await calculate(tool, q);
    const interactive = ['rank-up-calculator', 'valour-rift-floors'].includes(tool) ? '?' + q.toString() : '';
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
