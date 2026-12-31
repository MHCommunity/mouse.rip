import { readAsset } from '@/lib/agents/assets';
import { documentResponse, markdownPath, origin } from '@/lib/agents/http';
import { searchRecords, type SearchRecord } from '@/lib/search';

let records: SearchRecord[] | undefined;
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = params.get('q')?.trim();
  const format = params.get('format') ?? 'markdown';
  const json = format === 'json';
  const respond = (body: string, status = 200) =>
    documentResponse(request, body, json ? '/results.json' : '/results.md', undefined, status, true);
  if (!q || q.length > 100 || !['markdown', 'json'].includes(format)) {
    const error = 'Set q to 1–100 characters. Use format=markdown (the default) or format=json.';
    return respond(json ? JSON.stringify({ error }) : error, 400);
  }
  if (!records) {
    records = JSON.parse(await readAsset('/search-records.json')) as SearchRecord[];
    console.info({ message: 'Agent index loaded', index: 'search', entries: records.length });
  }
  const results = searchRecords(records, q, 10).map(({ title, kind, href, external, subtitle }) => {
    // A rank at /titles#knight is in that page's document. The home page's /#timers-heading is live timers, which
    // only the interactive page has.
    const [path, fragment] = href.split('#');
    return {
      title,
      kind,
      url: new URL(href, origin).href,
      markdown:
        external || path.includes('?') || (fragment !== undefined && path === '/')
          ? undefined
          : origin + markdownPath(path),
      description: subtitle,
    };
  });
  if (json) return respond(JSON.stringify(results));
  return respond(
    '# Search results\n\n' +
      (results
        .map(
          (r) =>
            '- [' +
            r.title +
            '](' +
            (r.markdown ?? r.url) +
            ') (' +
            r.kind +
            ')' +
            (r.description ? ': ' + r.description : ''),
        )
        .join('\n') || 'No matching pages.') +
      '\n',
  );
}
