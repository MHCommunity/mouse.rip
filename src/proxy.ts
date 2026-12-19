import { calculators } from './lib/agents/tools';
import { readAsset } from './lib/agents/assets';
import { NextResponse } from 'next/server';
import { discovery, documentResponse, isDocumentRequest, matchDocument, pageFormat } from './lib/agents/http';

let files: Set<string> | undefined;

/** The public document paths. Undefined when they can't be read, and read again on the next request. */
async function documents() {
  if (files) return files;
  try {
    files = new Set<string>(JSON.parse(await readAsset('/manifest.json')));
    console.info({ message: 'Agent index loaded', index: 'manifest', entries: files.size });
  } catch (error) {
    console.error({ message: 'Agent index unavailable', index: 'manifest', error: String(error) });
  }
  return files;
}

export async function proxy(request: Request) {
  const url = new URL(request.url);
  // Dynamic search supplies its own discovery headers and needs only the search index.
  if (!isDocumentRequest(request, url) || url.pathname === '/.well-known/search') return NextResponse.next();
  const paths = await documents();
  // Without the index nothing can be matched to a document. The pages themselves don't need it, so serve them.
  const route = paths && matchDocument(request, paths, url);
  if (!route) {
    const response = NextResponse.next();
    response.headers.set('Link', discovery);
    return response;
  }
  if (route.redirect) return NextResponse.redirect(route.redirect, 308);
  if (route.missing) return documentResponse(request, '# Page not found\n', '/404.md', undefined, 404);
  const tool = route.canonical?.slice(1);
  if (tool && calculators.has(tool)) {
    if ([...url.searchParams.keys()].some((key) => key !== 'format' && !key.startsWith('utm_'))) {
      // A page address can carry state the calculation doesn't take, such as a location with no trap. The route
      // answers those with the page's document. Only an address ending in .md asks for a calculation outright.
      url.searchParams.set('format', url.pathname.endsWith('.md') ? 'markdown' : pageFormat);
      url.pathname = '/.well-known/calculate/' + tool;
      return NextResponse.rewrite(url);
    }
  }
  if (route.file) return documentResponse(request, await readAsset(route.file), url.pathname, route.canonical);
  const response = NextResponse.next();
  response.headers.set('Link', discovery + ', <' + route.alternate + '>; rel="alternate"; type="text/markdown"');
  // OpenNext replaces the framework Vary field with the proxy value. Keep all navigation variants.
  response.headers.set(
    'Vary',
    'Accept, RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch',
  );
  return response;
}

export const config = { matcher: ['/((?!_next/|images/|data/|og/|cdn-cgi/|favicon).*)'] };
