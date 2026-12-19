import { afterEach, describe, expect, mock, test } from 'bun:test';

import type { EstimateCard } from '@/lib/catch-rate/share';
import { signOgCard } from '@/lib/og-signature';

// These tests read the card's headers. The real ImageResponse loads the image libraries to draw the picture, which
// the browser tests cover, so a plain response stands in for it here.
mock.module('next/og', () => ({
  ImageResponse: class extends Response {
    constructor(_card: unknown, init?: ResponseInit) {
      super('the picture', { headers: init?.headers });
    }
  },
}));
const { GET } = await import('@/app/og/catch-rate/route');

/** A 1×1 PNG, for a portrait that loads. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const WEEK = 'public, max-age=86400, s-maxage=604800';
const FIVE_MINUTES = 'public, max-age=300, s-maxage=300';

const card: EstimateCard = {
  location: 'Meadow',
  stage: '',
  rate: '94.9%',
  items: [
    { name: 'Dark Magic Mirrors Trap', type: 'dark_magic_mirror_weapon' },
    { name: 'Clockwork Base', type: 'clockwork_base' },
    { name: 'Cheddar Cheese', type: 'cheddar_cheese' },
  ],
};

describe('the shared setup card', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  /** Stands in for the image host: `respond` answers each portrait by its address. */
  function portraits(respond: (url: string) => Response | Promise<Response>) {
    const calls: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      calls.push({ url, init: init ?? {} });
      return Promise.resolve(respond(url));
    }) as typeof fetch;
    return calls;
  }
  async function draw() {
    const data = JSON.stringify(card);
    const sig = signOgCard({ title: data }, 'catch-rate')!;
    return GET(new Request('http://localhost/og/catch-rate?' + new URLSearchParams({ data, sig })));
  }

  test('is kept for a week when every portrait loaded', async () => {
    const calls = portraits(() => new Response(PNG));
    const response = await draw();
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(WEEK);
    expect(calls).toHaveLength(card.items.length);
    for (const call of calls) expect(call.init.redirect).toBe('manual');
  });

  test('is kept for five minutes when a portrait is missing, so the next request can draw it whole', async () => {
    portraits((url) => (url.includes('clockwork') ? new Response('gone', { status: 404 }) : new Response(PNG)));
    const response = await draw();
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(FIVE_MINUTES);
  });

  test('counts a redirect, a failed request, and a file that is not a picture as missing', async () => {
    const failures: (() => Response | Promise<Response>)[] = [
      () => new Response(null, { status: 302, headers: { Location: 'https://example.com/' } }),
      () => Promise.reject(new Error('timed out')),
      () => new Response('<html>not a picture</html>'),
    ];
    for (const fail of failures) {
      portraits((url) => (url.includes('clockwork') ? fail() : new Response(PNG)));
      expect((await draw()).headers.get('Cache-Control')).toBe(FIVE_MINUTES);
    }
  });

  test('is not drawn for a link the site did not sign', async () => {
    const calls = portraits(() => new Response(PNG));
    const data = JSON.stringify(card);
    const response = await GET(
      new Request('http://localhost/og/catch-rate?' + new URLSearchParams({ data, sig: '0'.repeat(32) })),
    );
    expect(response.status).toBe(302);
    expect(calls).toHaveLength(0);
  });
});
