import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { catalogPath, contentSignal, markdownPath, origin } from '../src/lib/agents/http';
import { calculators } from '../src/lib/agents/tools';

const base = process.argv[2];
// Next's own server replaces the proxy's Vary on pages, so only the Worker can be held to it there.
const nextServer = process.argv.includes('--next-server');
const varies = (headers: Headers, name: string) =>
  (headers.get('vary') ?? '')
    .toLowerCase()
    .split(',')
    .some((field) => field.trim() === name);
const read = (path: string) => readFileSync('build/agents' + path, 'utf8');
const files = new Set<string>(JSON.parse(read('/manifest.json')));
const errors: string[] = [];
for (const path of files) {
  const body = read(path);
  assert(body.length && !/self\.__next_f|<script\b|\[object Object\]|\bundefined\b|\bNaN\b/.test(body), path);
  assert(Buffer.byteLength(body) <= 1024 * 1024, 'Split oversized document ' + path);
  if (path.endsWith('.json') || path.endsWith('api-catalog')) JSON.parse(body);
  if (path.endsWith('.md') && !path.startsWith('/.well-known/')) {
    const canonical = path === '/index.md' ? '/' : path.slice(0, -3);
    assert(body.includes('url: "' + origin + canonical + '"'), path);
  }
  for (const [, href] of body.matchAll(/\]\(https:\/\/mouse\.rip(\/[^)\s]*)\)/g)) {
    const { pathname } = new URL(href, origin);
    if (
      files.has(pathname) ||
      files.has(markdownPath(pathname)) ||
      pathname === '/sitemap.xml' ||
      pathname === '/hunt-data/records' ||
      pathname === '/.well-known/search' ||
      existsSync('public' + pathname)
    )
      continue;
    errors.push(path + ' links to ' + href);
  }
}
assert.deepEqual(errors.slice(0, 15), []);
console.log('Validated ' + files.size + ' public documents and their internal links.');

async function probe(path: string, status = 200, headers: Record<string, string> = {}, method = 'GET') {
  const response = await fetch(new URL(path, base), {
    headers,
    method,
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  assert.equal(response.status, status, path + ' returned ' + response.status + ' ' + text.slice(0, 120));
  return { headers: response.headers, text };
}
if (base) {
  for (const path of [
    '/',
    '/guides/trap-progression',
    '/mice/acolyte',
    '/items/magic-essence-craft-item',
    '/locations/meadow',
    '/agents',
  ]) {
    const file = markdownPath(path);
    const direct = await probe(file);
    assert(direct.text === read(file), file);
    assert.match(direct.headers.get('content-type') ?? '', /^text\/markdown/);
    assert.equal(Number(direct.headers.get('x-markdown-tokens')), Math.ceil(Buffer.byteLength(direct.text) / 4));
    const etag = direct.headers.get('etag');
    assert(etag);
    await probe(file, 304, { 'If-None-Match': etag });
    assert.equal((await probe(file, 200, {}, 'HEAD')).text, '');
    for (const accept of ['text/html', 'text/markdown', '*/*', 'text/markdown;q=0', 'text/html;q=0.3,text/markdown']) {
      const result = await probe(path, 200, { Accept: accept });
      // Accept-Encoding is a different field, so match whole names.
      if (accept.endsWith('markdown')) {
        assert(varies(result.headers, 'accept'), path + ' Markdown must vary on Accept');
        assert(result.text === direct.text, path);
      } else {
        assert(nextServer || varies(result.headers, 'accept'), path + ' HTML must vary on Accept');
        assert(varies(result.headers, 'rsc'), path + ' HTML must vary on RSC');
        assert(result.headers.get('link')?.includes('<' + file + '>'), path + ' HTTP alternate');
        assert(result.text.includes('type="text/markdown" href="' + origin + file + '"'), path + ' HTML alternate');
      }
    }
    assert((await probe(path + '?format=markdown')).text === direct.text, path);
  }
  for (const path of files)
    if (path.endsWith('.txt') || path.startsWith('/.well-known/'))
      assert.equal((await probe(path)).text, read(path), path);
  for (const suffix of ['?_rsc', '?format=markdown&_rsc']) {
    const flight = await probe('/agents' + suffix, 200, { RSC: '1', Accept: 'text/markdown' });
    assert.match(flight.headers.get('content-type') ?? '', /^text\/x-component/, 'Flight request ' + suffix);
  }
  await probe('/style-guide.md', 404);
  await probe('/mice/unknown-mouse.md', 404);
  assert(
    (await probe('/guides/trap-progression-guide.md', 308)).headers
      .get('location')
      ?.endsWith('/guides/trap-progression.md'),
  );
  await probe('/.well-known/search', 400);
  assert.match((await probe('/.well-known/search?q=sb')).text, /super-brie-cheese.md/);
  const timers = JSON.parse((await probe('/.well-known/search?q=timers&format=json')).text);
  assert.equal(timers[0].url, origin + '/#timers-heading');
  assert.equal(timers[0].markdown, undefined);
  assert.match((await probe('/.well-known/search?q=timers')).text, /Location timers.*#timers-heading/);
  const rank = JSON.parse((await probe('/.well-known/search?q=knight+rank&format=json')).text).find(
    (r: { url: string }) => r.url === origin + '/titles#knight',
  );
  assert.equal(rank?.markdown, origin + '/titles.md', 'A rank links to the titles document');
  const results = JSON.parse((await probe('/.well-known/search?q=valour+rift&format=json')).text);
  assert(results.some((r: { kind: string }) => r.kind === 'guide'));
  for (const [key, [query]] of calculators) {
    const result = await probe('/' + key + '.md?' + query);
    assert(result.text.includes('Repeat calculation') && !/NaN|Infinity|undefined/.test(result.text), key);
    assert.match(result.headers.get('cache-control') ?? '', /no-store/);
    assert.equal((await probe('/' + key + '?' + query, 200, { accept: 'text/markdown' })).text, result.text);
  }
  await probe('/minlucks.md?mouse=missing', 400);
  // A page address with state the calculation doesn't take is the page's document, and its .md address an error.
  for (const [path, query] of [
    ['/catch-rate-estimator', '?location=meadow&cheese=cheddar_cheese'],
    ['/minlucks', '?power=draconic&fbclid=sample'],
  ]) {
    assert.equal((await probe(path + query, 200, { accept: 'text/markdown' })).text, read(path + '.md'), path + query);
    await probe(path + '.md' + query, 400);
  }
  const chosen = await probe('/mice/acolyte?format=markdown');
  assert.equal(chosen.headers.get('x-robots-tag'), 'noindex');
  assert.equal((await probe('/mice/acolyte', 200, { accept: 'text/markdown' })).headers.get('x-robots-tag'), null);
  await probe(
    '/catch-rate-estimator.md?location=meadow&cheese=cheddar_cheese&weapon=acronym_weapon&base=rift_base&bonus_luck=900000',
    400,
  );
  const map = await probe('/map-planner.md?mice=white,grey,brown,acolyte');
  assert.match(map.text, /snapshot from \d{4}-\d{2}-\d{2}/);
  for (const name of ['White', 'Grey', 'Brown', 'Acolyte']) assert(map.text.includes(name + ' Mouse'), name);
  assert.equal(
    (await probe('/minlucks.md?utm_source=test&utm_medium=sample&mouse=acolyte')).text,
    (await probe('/minlucks.md?mouse=acolyte')).text,
  );
  const shared = '?location=meadow&cheese=cheddar_cheese&type=physical&power=1000&luck=10';
  const setup = await probe('/catch-rate-estimator/s' + shared, 200, { Accept: 'text/markdown' });
  assert(setup.text === (await probe('/catch-rate-estimator.md' + shared)).text, 'shared setup');
  const setupPage = await probe('/catch-rate-estimator/s' + shared, 200, { Accept: 'text/html' });
  assert(setupPage.headers.get('link')?.includes('</catch-rate-estimator.md' + shared + '>'), 'shared setup alternate');
  assert.equal((await probe('/.well-known/search?q=sb&format=json')).headers.get('x-robots-tag'), 'noindex');
  // These two routes fetch from other sites, which the Worker does under its own rules. Next's server can't show a
  // fault there, and the browser tests answer the first route themselves.
  if (!nextServer) {
    const records = await fetch(new URL('/hunt-data/records?kind=periods', base), {
      signal: AbortSignal.timeout(20000),
    });
    if (records.ok) {
      assert(Array.isArray(await records.json()), 'Hunt record periods must be a list');
    } else {
      const upstream = await fetch('https://www.mhct.win/attractions.php', { signal: AbortSignal.timeout(20000) }).then(
        (response) => response.ok,
        () => false,
      );
      assert(!upstream, '/hunt-data/records returned ' + records.status + ' while MHCT answers');
      console.warn('MHCT is not answering, so the hunt records route was not checked.');
    }
    // A card the Worker can't verify redirects to the site-wide one: the build and the Worker hold different keys.
    const card = (await probe('/mice/acolyte')).text.match(/property="og:image" content="([^"]+)"/)?.[1];
    assert(card, 'Mouse page social card');
    const { pathname, search } = new URL(card.replaceAll('&amp;', '&'));
    const image = await probe(pathname + search);
    assert.match(image.headers.get('content-type') ?? '', /^image\/png/, 'Social card ' + pathname);
  }
  const robots = (await probe('/robots.txt')).text;
  assert(
    robots.includes('Agentmap: ' + origin + catalogPath) &&
      robots.includes(contentSignal) &&
      robots.includes('User-agent: GPTBot') &&
      robots.includes('Disallow: /') &&
      !robots.includes('ai-train=yes'),
  );
  console.log(
    'Verified HTTP representations, discovery, search, robots rules, and ' +
      calculators.size +
      ' calculations at ' +
      base,
  );
}
