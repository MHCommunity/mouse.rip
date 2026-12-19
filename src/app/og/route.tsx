import { ImageResponse } from 'next/og';

import { STAR } from './star';

// The site-wide 1200×630 social card, served at /og and referenced explicitly
// by every page's metadata (see src/seo.ts). Prerendered at build time.
export const dynamic = 'force-static';

export function GET() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '88px 96px',
        background: '#fcf6e9',
        fontFamily: 'sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '28px' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={STAR} width={136} height={136} alt="" />
        <div style={{ fontSize: '160px', fontWeight: 800, letterSpacing: '-0.04em', color: '#783e70', lineHeight: 1 }}>
          mouse.rip
        </div>
      </div>

      <div style={{ marginTop: '36px', fontSize: '46px', fontWeight: 600, color: '#392b38' }}>
        MouseHunt guides, tools, and resources
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
