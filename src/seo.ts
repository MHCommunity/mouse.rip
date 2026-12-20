import { markdownPath } from './lib/agents/http';
import type { Metadata } from 'next';

import { signOgCard, type OgCardAccent, type OgCardIcon } from '@/lib/og-signature';

const SITE_NAME = 'mouse.rip';
const OG_IMAGE = {
  url: '/og',
  width: 1200,
  height: 630,
  alt: 'mouse.rip: MouseHunt guides, tools, and resources',
};

type PageMetadataOptions = {
  /** Bare page title; the root template appends " | mouse.rip" for the <title>. */
  title: string;
  description: string;
  /** Absolute path for canonical + og:url, e.g. `/guides`. Resolved against metadataBase. */
  path: string;
  /** Open Graph type. Use `article` for guides/long-form content. */
  type?: 'website' | 'article';
  /** Override the social card image URL (e.g. a per-entity `/og/card?...`). */
  image?: string;
};

let warnedUnsigned = false;

/**
 * Build a signed social-card URL for the shared `/og/card` route, which only renders cards the site signed.
 * Without OG_CARD_SECRET there's nothing to sign with, so the page gets the site-wide card instead.
 */
export function ogCard(params: {
  title: string;
  subtitle?: string;
  /** Square art, shown to the right of the text. */
  image?: string;
  /** A location's header art or a mouse group's banner from the game, shown across the top. */
  banner?: string;
  /** A tool icon, shown on a tinted tile to the right of the text. */
  icon?: OgCardIcon;
  accent?: OgCardAccent;
}): string {
  const signature = signOgCard(params);
  if (!signature) {
    if (!warnedUnsigned) {
      warnedUnsigned = true;
      console.warn('OG_CARD_SECRET is not set: pages with a social card of their own will use the site-wide one.');
    }
    return OG_IMAGE.url;
  }
  const search = new URLSearchParams();
  search.set('title', params.title);
  if (params.subtitle) search.set('subtitle', params.subtitle);
  if (params.image) search.set('image', params.image);
  if (params.banner) search.set('banner', params.banner);
  if (params.icon) search.set('icon', params.icon);
  if (params.accent) search.set('accent', params.accent);
  search.set('sig', signature);
  return `/og/card?${search.toString()}`;
}

/**
 * A complete metadata object for a page, with its Open Graph and Twitter cards in full.
 *
 * Title, description, a self-referencing canonical URL, and fully-populated Open
 * Graph + Twitter cards. Next.js replaces (does not deep-merge) the `openGraph`/`twitter`
 * objects from the root layout, so they must be defined in full here.
 */
export function pageMetadata({ title, description, path, type = 'website', image }: PageMetadataOptions): Metadata {
  const ogTitle = `${title} | ${SITE_NAME}`;
  const images = image ? [{ url: image, width: 1200, height: 630, alt: ogTitle }] : [OG_IMAGE];

  return {
    title,
    description,
    alternates: {
      canonical: path,
      types: { 'text/markdown': markdownPath(path) },
    },
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: 'en_US',
      title: ogTitle,
      description,
      url: path,
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description,
      images: [images[0].url],
    },
  };
}

/**
 * pageMetadata for a page kept out of search results that has no Markdown version, such as the style guide. Its share
 * card still names the page itself rather than the home page.
 */
export function unindexedPageMetadata(options: PageMetadataOptions): Metadata {
  const metadata = pageMetadata(options);
  return { ...metadata, robots: { index: false }, alternates: { canonical: options.path } };
}

/**
 * The missing-page screen's metadata. It answers at any address, so its share card names no URL rather than the home
 * page's, and its title and description say the page wasn't found.
 */
export function notFoundMetadata(): Metadata {
  const title = 'Page not found';
  const ogTitle = `${title} | ${SITE_NAME}`;
  const description = 'There’s no page at this address. Search mouse.rip for a mouse, item, or tool.';
  return {
    title,
    description,
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: 'en_US',
      title: ogTitle,
      description,
      images: [OG_IMAGE],
    },
    twitter: { card: 'summary_large_image', title: ogTitle, description, images: [OG_IMAGE.url] },
  };
}
