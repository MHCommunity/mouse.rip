import { getCloudflareContext } from '@opennextjs/cloudflare';
import { ImageResponse } from 'next/og';
import type { EstimateCard } from '@/lib/hunt-setup/share';
import { itemImageUrl } from '@/lib/image-urls';
import { verifyOgCard } from '@/lib/og-signature';
import { STAR } from '../star';

// One slow or missing portrait should never cost the entire preview.
async function portrait(url: string) {
  try {
    // Cloudflare Workers reject the 'error' redirect mode. A redirect comes back as a 3xx, which fails the check below.
    const response = await fetch(url, { signal: AbortSignal.timeout(2400), redirect: 'manual' });
    if (!response.ok) return;
    // Some .png files on the image host are actually JPEGs.
    const bytes = Buffer.from(await response.arrayBuffer());
    const format = bytes[0] === 0xff ? 'jpeg' : bytes[0] === 0x89 ? 'png' : undefined;
    if (format) return 'data:image/' + format + ';base64,' + bytes.toString('base64');
  } catch {
    // The text still identifies every item.
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = url.searchParams.get('data');
  const sig = url.searchParams.get('sig');
  if (!data || !sig || !verifyOgCard({ title: data }, sig, 'catch-rate')) {
    return new Response(null, { status: 302, headers: { Location: '/og' } });
  }
  const cache = typeof caches === 'undefined' ? undefined : (caches as unknown as { default?: Cache }).default;
  const key = new URL('/og/catch-rate?sig=' + sig, url.origin);
  const cached = await cache?.match(key);
  if (cached) return cached;
  const card: EstimateCard = JSON.parse(data);
  const images = await Promise.all(card.items.map((item) => portrait(itemImageUrl(item.type, 'large'))));
  // A card missing a portrait is kept for five minutes, so the next request can draw it whole.
  const cacheControl = images.every(Boolean)
    ? 'public, max-age=86400, s-maxage=604800'
    : 'public, max-age=300, s-maxage=300';
  const response = new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: 1200,
        height: 630,
        background: '#faf5ea',
        color: '#342835',
        padding: '46px 58px',
        borderTop: '12px solid #a6773e',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 13, fontSize: 34, fontWeight: 700 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={STAR} width={46} height={46} alt="" />
        mouse.rip
        <span style={{ marginLeft: 'auto', fontSize: 27, color: '#685958', fontWeight: 400 }}>
          MouseHunt catch rate estimator
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', flex: 1, gap: 52 }}>
        <div style={{ display: 'flex', flexDirection: 'column', width: 480 }}>
          <div style={{ fontSize: card.location.length > 20 ? 42 : 54, fontWeight: 700, lineHeight: 1.08 }}>
            {card.location}
          </div>
          {card.target && <div style={{ fontSize: 30, marginTop: 6 }}>{card.target} per hunt</div>}
          {card.stage && <div style={{ color: '#685958', fontSize: 32, marginTop: 6 }}>{card.stage}</div>}
          <div
            style={{
              color: '#773865',
              fontSize: card.target ? 125 : 168,
              letterSpacing: '-7px',
              fontWeight: 700,
              lineHeight: 1,
              marginTop: 20,
              marginLeft: -6,
            }}
          >
            {card.rate}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', width: 552 }}>
          {card.items.map(({ name, type }, i) => (
            <div
              key={type}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                borderTop: i ? '2px solid #dac9b0' : '0px solid transparent',
                padding: '15px 0',
              }}
            >
              {images[i] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={images[i]} width={74} height={74} style={{ objectFit: 'contain' }} alt="" />
              )}
              <div style={{ fontSize: name.length > 32 ? 25 : 29, lineHeight: 1.12, flex: 1 }}>{name}</div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    { width: 1200, height: 630, headers: { 'Cache-Control': cacheControl } },
  );
  if (cache) getCloudflareContext().ctx.waitUntil(cache.put(key, response.clone()));
  return response;
}
