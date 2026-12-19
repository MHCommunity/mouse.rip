import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import type { NextConfig } from 'next';

/** The folder the daily Update Data run rewrites. Everything else counts as code. */
const GENERATED_DATA_DIR = 'src/data/generated/';
const LOCAL_ITEM_ICONS = process.env.LOCAL_ITEM_ICONS === '1' ? '1' : '0';

/**
 * A build ID that changes only when the code does.
 *
 * Next.js writes the build ID into every prerendered page, so a new random ID each build changes every page, and a
 * deploy uploads all of them again. Hashing the code, but not the generated data, keeps the ID the same across
 * data-only updates, so those deploys upload only the pages whose data changed. Any code change still gives a new ID,
 * which is how a browser running the previous deploy notices it needs a full reload.
 *
 * Returns null, which tells Next.js to make up its own ID, when git isn't there to list the files.
 */
function codeBuildId(): string | null {
  let files: string[];
  try {
    files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      encoding: 'utf8',
    }).split('\0');
  } catch {
    return null;
  }

  const hash = createHash('sha256');
  for (const file of files.filter((f) => f && !f.startsWith(GENERATED_DATA_DIR)).toSorted()) {
    // A file deleted from the working tree but not yet from git's index.
    if (!existsSync(file)) continue;
    hash.update(`${file}\0`).update(readFileSync(file)).update('\0');
  }
  // These are written into the client code at build time.
  hash.update(`LOCAL_ITEM_ICONS=${LOCAL_ITEM_ICONS}\0`);
  for (const [key, value] of Object.entries(process.env).toSorted(([a], [b]) => a.localeCompare(b))) {
    if (key.startsWith('NEXT_PUBLIC_')) hash.update(`${key}=${value}\0`);
  }
  return hash.digest('hex').slice(0, 20);
}

const BUILD_ID = codeBuildId();

/**
 * What the pages load today, written down as a policy.
 *
 * Sent as Report-Only for now: the browser logs anything that would break it without blocking, so it can be
 * checked on the live site (Cloudflare can add scripts of its own) before it's enforced. 'unsafe-inline' stays
 * because prerendered pages carry inline bootstrap scripts, which rules out per-request nonces.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://i.mouse.rip",
  "font-src 'self'",
  "connect-src 'self' https://api.mouse.rip https://api.markethunt.win",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ');

const nextConfig: NextConfig = {
  // Nobody needs to be told which framework this is.
  poweredByHeader: false,
  generateBuildId: () => BUILD_ID,
  env: {
    LOCAL_ITEM_ICONS,
    // The sprite's version (see src/components/icon.tsx). Without git, a version per build: pages change every
    // build then anyway, as Next.js makes up its own build ID.
    ICONS_VERSION: (BUILD_ID ?? Date.now().toString(36)).slice(0, 8),
  },
  async redirects() {
    return [
      // A short link hunters pass around. It used to live in a Cloudflare Pages _redirects file, which Workers
      // doesn't read.
      { source: '/cre', destination: '/catch-rate-estimator', permanent: true },
      { source: '/favicon.svg', destination: '/images/logo-72.png', permanent: true },
      // The style guide moved out of the retired /field-guide section.
      { source: '/field-guide/style-guide', destination: '/style-guide', permanent: true },
      { source: '/reference/cheese', destination: '/items/type/bait', permanent: true },
      { source: '/relic-hunter-history', destination: '/relic-hunter', permanent: true },
      { source: '/event-countdown', destination: '/guides', permanent: true },
      { source: '/reference/events', destination: '/guides', permanent: true },
      { source: '/mhct-stats', destination: '/tools', permanent: true },
      { source: '/reference/data', destination: '/tools', permanent: true },
      // Prices are on each item's page now.
      { source: '/marketplace', destination: '/items?tradable=1', permanent: true },
      // The groups overview is on the combined /mice page; each group keeps its own /groups/<slug> page.
      { source: '/groups', destination: '/mice', permanent: true },
      // The old site's mouse search, which still gets search traffic.
      { source: '/find-mouse', destination: '/mice', permanent: true },
      // Retired userscripts that a listed one replaces.
      {
        source: '/userscripts/minluck-and-catch-rate-estimate',
        destination: '/userscripts/minluck-and-cre-tool',
        permanent: true,
      },
      {
        source: '/userscripts/449489-mousehunt-better-gifts-gift-buttons',
        destination: '/userscripts/gifting-buttons',
        permanent: true,
      },
      {
        source: '/userscripts/floting-islands-priority-calculator',
        destination: '/userscripts/floating-islands-priority-calculator',
        permanent: true,
      },
      // Old guide slugs kept as permanent redirects so existing links and bookmarks keep working.
      { source: '/guides/ranks-beyond-mhbasics', destination: '/guides/rank-progression', permanent: true },
      { source: '/guides/shellnut-checklist', destination: '/guides/progression-checklist', permanent: true },
      { source: '/guides/trap-progression-guide', destination: '/guides/trap-progression', permanent: true },
      { source: '/guides/labyrinth-guide', destination: '/guides/labyrinth-and-zokor', permanent: true },
      { source: '/guides/valour-rift-guide', destination: '/guides/valour-rift', permanent: true },
      {
        source: '/guides/valour-rift-additional-info',
        destination: '/guides/valour-rift-upgrades-and-simulators',
        permanent: true,
      },
      {
        source: '/guides/valour-rift-strategy-guides',
        destination: '/guides/valour-rift-prestige-push',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        // src/app/data's files keep their URLs between data updates, so browsers may only keep them a while. Data
        // changes at most daily, so an hour, then one more day while a fresh copy loads in the background.
        source: '/data/:file',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' },
          // Raw JSON for the site's own pages, not something to show in search results.
          { key: 'X-Robots-Tag', value: 'noindex' },
        ],
      },
      {
        // Its address changes whenever the code does (see src/components/icon.tsx), so a deploy reaches browsers at
        // once. Not immutable: the route serves the current sprite whatever the address says, so a page from the
        // previous deploy can still fetch the new one under its old address. A day's cache lets that copy correct
        // itself.
        source: '/icons.svg',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'Link', value: '</llms.txt>; rel="describedby"; type="text/plain"' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          // The site already redirects http to https; this tells browsers to skip the http request next time.
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          // The site uses none of these, so nothing embedded in it can ask for them either.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
          // `next dev` needs eval for hot reloading, which would fill the console with reports.
          ...(process.env.NODE_ENV === 'production'
            ? [{ key: 'Content-Security-Policy-Report-Only', value: CONTENT_SECURITY_POLICY }]
            : []),
        ],
      },
    ];
  },
  images: {
    // Images come straight from the i.mouse.rip CDN at their final size.
    // Optimizing them would route every image through the worker.
    unoptimized: true,
    remotePatterns: [new URL('https://i.mouse.rip/**')],
  },
};

export default nextConfig;

// added by create cloudflare to enable calling `getCloudflareContext()` in `next dev`
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';
initOpenNextCloudflareForDev();
