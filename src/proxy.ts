import { NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { readFile } from 'node:fs/promises';
import { assetRoot, discovery, documentResponse, matchDocument } from './lib/agents/http';

let files: Set<string> | undefined;

// Only the manifest and an exact match from it ever reach the asset binding.
async function readAsset(file: string) {
  if (globalThis.navigator?.userAgent !== 'Cloudflare-Workers')
    return readFile(process.cwd() + '/build/agents' + file, 'utf8');
  const assets = getCloudflareContext().env.ASSETS;
  if (!assets) throw new Error('Missing Workers ASSETS binding');
  const response = await assets.fetch('http://assets.local/' + assetRoot + file);
  if (!response.ok) throw new Error('Missing agent asset ' + file);
  return response.text();
}

export async function proxy(request: Request) {
  files ??= new Set<string>(JSON.parse(await readAsset('/manifest.json')));
  const route = matchDocument(request, files);
  if (!route) {
    const response = NextResponse.next();
    response.headers.set('Link', discovery);
    return response;
  }
  if (route.redirect) return NextResponse.redirect(route.redirect, 308);
  if (route.missing) return documentResponse(request, '# Page not found\n', '/404.md', undefined, 404);
  if (route.file)
    return documentResponse(request, await readAsset(route.file), new URL(request.url).pathname, route.canonical);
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
