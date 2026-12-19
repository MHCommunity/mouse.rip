import { redirects } from '../redirects';

export const contentSignal = 'search=yes, ai-input=yes, ai-train=no';
export const origin = 'https://mouse.rip';
export const markdownPath = (path: string) => (path === '/' ? '/index.md' : path + '.md');
export const assetRoot = 'cdn-cgi/_agent_data';
export const catalogPath = '/.well-known/ai-catalog.json';
export const discovery =
  '</llms.txt>; rel="describedby"; type="text/plain", </.well-known/api-catalog>; rel="api-catalog", <' +
  catalogPath +
  '>; rel="ai-catalog"; type="application/ai-catalog+json"';
/** The `format` value the proxy gives a calculation asked for through a page address and not a `.md` one. */
export const pageFormat = 'page';
// "Copy setup link" gives out this address: the estimator with a setup in the query.
const sharedSetup = /^\/catch-rate-estimator\/s(?=\.md$|$)/;

/** A wildcard alone must never turn a browser navigation into Markdown. */
export function prefersMarkdown(accept: string) {
  const weights = new Map<string, number>();
  for (const range of accept.toLowerCase().split(',')) {
    const [type, ...params] = range.split(';').map((s) => s.trim());
    const q =
      params
        .find((p) => /^q\s*=/.test(p))
        ?.split('=')[1]
        ?.trim() ?? '1';
    const weight = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?|\.\d{1,3})$/.test(q) ? Number(q) : 0;
    weights.set(type, Math.max(weights.get(type) ?? 0, weight));
  }
  const markdown = weights.get('text/markdown') ?? 0;
  return markdown > 0 && markdown >= (weights.get('text/html') ?? weights.get('text/*') ?? weights.get('*/*') ?? 0);
}

export async function documentResponse(
  request: Request,
  body: string,
  path: string,
  canonical?: string,
  status = 200,
  dynamic = false,
) {
  const json = path.endsWith('.json') || path === '/.well-known/api-catalog';
  const type =
    path === '/.well-known/api-catalog'
      ? 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"'
      : path === catalogPath
        ? 'application/ai-catalog+json'
        : json
          ? 'application/json'
          : path.endsWith('.txt')
            ? 'text/plain'
            : 'text/markdown';
  const headers = new Headers({
    'Content-Type': type + '; charset=utf-8',
    'Cache-Control': dynamic || status !== 200 ? 'no-store' : 'public, max-age=0, must-revalidate',
    'Access-Control-Allow-Origin': '*',
    'Content-Signal': contentSignal,
    'X-Content-Type-Options': 'nosniff',
    Link: canonical ? discovery + ', <' + origin + canonical + '>; rel="canonical"' : discovery,
    Vary: 'Accept',
  });
  // Search engines index the page a document describes, and never a search or calculation result. An address with
  // format=markdown only ever serves the document. The page's own address is left alone, so a crawler that asks
  // for Markdown in Accept can't take the page out of an index.
  const chosen = new URL(request.url).searchParams.get('format') === 'markdown';
  if (dynamic || chosen || path.endsWith('.md')) headers.set('X-Robots-Tag', 'noindex');
  if (type === 'text/markdown')
    headers.set('X-Markdown-Tokens', String(Math.ceil(new TextEncoder().encode(body).length / 4)));

  if (!dynamic && status === 200) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
    const etag = '"' + Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('') + '"';
    headers.set('ETag', etag);
    if (
      request.headers
        .get('if-none-match')
        ?.split(',')
        .some((v) => ['*', etag].includes(v.trim().replace(/^W\//, '')))
    )
      return new Response(null, { status: 304, headers });
  }
  return new Response(request.method === 'HEAD' ? null : body, { status, headers });
}

export function isDocumentRequest(request: Request, url: URL) {
  return (
    ['GET', 'HEAD'].includes(request.method) &&
    !request.headers.has('rsc') &&
    !request.headers.has('next-router-prefetch') &&
    !url.searchParams.has('_rsc')
  );
}

export function matchDocument(request: Request, files: Set<string>, url = new URL(request.url)) {
  if (!isDocumentRequest(request, url)) return;
  const path = url.pathname.replace(sharedSetup, '/catch-rate-estimator');
  if (files.has(path) && (!path.endsWith('.md') || path.startsWith('/.well-known/'))) return { file: path };
  const direct = path.endsWith('.md');
  const canonical = direct ? (path === '/index.md' ? '/' : path.slice(0, -3)) : path;
  const file = markdownPath(canonical);
  if (direct && !files.has(path)) {
    const redirect = redirects.find((r) => r.source === canonical);
    if (redirect) {
      const target = new URL(redirect.destination, origin);
      if (files.has(markdownPath(target.pathname))) {
        url.pathname = markdownPath(target.pathname);
        target.searchParams.forEach((v, k) => url.searchParams.set(k, v));
        return { redirect: url };
      }
    }
    return { missing: true };
  }
  if (path === '/index' || !files.has(file)) return;
  if (direct || url.searchParams.get('format') === 'markdown' || prefersMarkdown(request.headers.get('accept') ?? ''))
    return { file, canonical };
  // A shared setup's Markdown is its result, so the link keeps the setup.
  return { alternate: path === url.pathname ? file : file + url.search };
}

// Stable buckets keep the Worker asset count low without shifting every document when an item is added.
export function bucketFor(path: string) {
  if (!/^\/(items|mice)\/[^/]+\.md$/.test(path)) return path;
  let hash = 0;
  for (const char of path) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0;
  return '/pages-' + (hash & 511) + '.json';
}
