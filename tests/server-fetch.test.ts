import { afterEach, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

import { GET } from '@/app/hunt-data/records/route';

const ROOT = path.join(import.meta.dir, '..');

describe('server code runs on Cloudflare Workers', () => {
  test("no server fetch asks for redirect: 'error', which Workers refuse", () => {
    // workerd throws "Invalid redirect value, must be one of "follow" or "manual"" before the request is sent, so
    // the fetch fails on every call in production while it works under Node. Use 'manual' and check for a 3xx.
    const offenders: string[] = [];
    for (const dir of ['src/app', 'src/lib']) {
      const files = fs.readdirSync(path.join(ROOT, dir), { recursive: true, encoding: 'utf8' }) as string[];
      for (const file of files) {
        if (!/\.(?:ts|tsx)$/.test(file)) continue;
        const source = fs.readFileSync(path.join(ROOT, dir, file), 'utf8');
        // A client component's fetch runs in the browser, where 'error' is allowed.
        if (/^\s*['"]use client['"]/.test(source)) continue;
        if (/redirect\s*:\s*['"`]error['"`]/.test(source)) offenders.push(path.join(dir, file));
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe('the MHCT records route', () => {
  const realFetch = globalThis.fetch;
  const globals = globalThis as { caches?: unknown };
  afterEach(() => {
    globalThis.fetch = realFetch;
    delete globals.caches;
  });

  /** Stands in for MHCT, and keeps what each request asked for. */
  function upstream(respond: (url: string) => Response) {
    const calls: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      calls.push({ url, init: init ?? {} });
      return Promise.resolve(respond(url));
    }) as typeof fetch;
    return calls;
  }
  const mice = () => Response.json([{ id: 12, value: 'Glazy' }]);
  const records = (query: string) => GET(new Request('http://localhost/hunt-data/records?' + query));

  test('asks MHCT without following redirects, and answers with the choices', async () => {
    const calls = upstream(mice);
    const response = await records('kind=mouse');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ value: '12', name: 'Glazy' }]);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://www.mhct.win/searchByItem.php?item_id=all&item_type=mouse');
    expect(calls[0].init.redirect).toBe('manual');
  });

  test('a redirect from MHCT is a failed read, not an answer', async () => {
    for (const status of [301, 302, 307]) {
      upstream(() => new Response(null, { status, headers: { Location: 'https://example.com/' } }));
      expect((await records('kind=mouse')).status).toBe(502);
    }
    upstream(() => new Response('down', { status: 503 }));
    expect((await records('kind=mouse')).status).toBe(502);
  });

  test('without the Workers cache (Node) every request reads MHCT', async () => {
    const calls = upstream(mice);
    await records('kind=mouse');
    await records('kind=mouse');
    expect(calls).toHaveLength(2);
  });

  test('with the Workers cache an MHCT answer is read once and kept for an hour', async () => {
    const stored = new Map<string, Response>();
    globals.caches = {
      default: {
        match: (key: URL) => Promise.resolve(stored.get(String(key))?.clone()),
        put: (key: URL, response: Response) => {
          stored.set(String(key), response);
          return Promise.resolve();
        },
      },
    };
    const calls = upstream(mice);
    const first = await records('kind=mouse');
    const second = await records('kind=mouse');
    expect(calls).toHaveLength(1);
    expect(await second.json()).toEqual(await first.json());
    // A different lookup is a different MHCT page.
    await records('kind=loot');
    expect(calls).toHaveLength(2);

    expect([...stored.keys()]).toEqual([
      'http://localhost/hunt-data/records?mhct=searchByItem.php%3Fitem_id%3Dall%26item_type%3Dmouse',
      'http://localhost/hunt-data/records?mhct=searchByItem.php%3Fitem_id%3Dall%26item_type%3Dloot',
    ]);
    const kept = [...stored.values()][0];
    expect(kept.headers.get('Cache-Control')).toBe('public, s-maxage=3600');
    expect(kept.headers.get('Content-Type')).toContain('application/json');
  });

  test('a failed read is kept for a minute as a failure, not as an answer', async () => {
    const stored = new Map<string, Response>();
    globals.caches = {
      default: {
        match: (key: URL) => Promise.resolve(stored.get(String(key))?.clone()),
        put: (key: URL, response: Response) => Promise.resolve(void stored.set(String(key), response)),
      },
    };
    const calls = upstream(() => new Response(null, { status: 302, headers: { Location: 'https://example.com/' } }));
    expect((await records('kind=mouse')).status).toBe(502);
    expect(stored.size).toBe(1);
    const kept = [...stored.values()][0];
    expect(kept.headers.get('Cache-Control')).toBe('public, s-maxage=60');
    // While it stands, MHCT isn't asked again.
    expect((await records('kind=mouse')).status).toBe(502);
    expect(calls).toHaveLength(1);
    // The key the cache uses is not a lookup, so it can't be asked for from outside.
    expect((await records('mhct=searchByItem.php')).status).toBe(400);
  });
});
