import { expect, test } from './fixtures';

test("a card link the site didn't sign gets the site-wide card, not its own words", async ({ request }) => {
  for (const link of ['/og/card?title=Anything+at+all', '/og/card?title=Common&sig=0123456789abcdef0123456789abcdef']) {
    const response = await request.get(link, { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers().location).toBe('/og');
  }
});

test("a page's own card link renders", async ({ page, request }) => {
  // A tool's card draws an icon, not a picture, so rendering it asks nothing of the image host.
  await page.goto('/catch-rate-estimator');
  const card = await page.locator('meta[property="og:image"]').getAttribute('content');
  test.skip(!card?.includes('/og/card'), 'Built without OG_CARD_SECRET, so pages use the site-wide card.');
  const { pathname, search } = new URL(card!);
  const response = await request.get(pathname + search, { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toBe('image/png');
});

test('a shared setup has its own signed card and ignores an invented catch rate', async ({ page, request }) => {
  await page.goto(
    '/catch-rate-estimator/s?location=fort_rox&stage=Midnight&cheese=crescent_cheese&weapon=dark_magic_mirror_weapon&base=clockwork_base&rate=999',
  );
  const rate = await page.locator('#results dd').first().innerText();
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    new RegExp(rate + ' catch rate in Fort Rox'),
  );
  const image = new URL((await page.locator('meta[property="og:image"]').getAttribute('content'))!);
  test.skip(image.pathname === '/og', 'No production signing key.');
  expect(image.pathname).toBe('/og/catch-rate');
  const payload = image.searchParams.get('data')!;
  expect(JSON.parse(payload)).toMatchObject({ rate, location: 'Fort Rox', stage: 'Midnight' });
  const res = await request.get(image.pathname + image.search);
  expect(res.headers()['content-type']).toBe('image/png');
  const png = await res.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  image.searchParams.set('data', payload.replace(rate, '999%'));
  expect((await request.get(image.pathname + image.search, { maxRedirects: 0 })).status()).toBe(302);
});
