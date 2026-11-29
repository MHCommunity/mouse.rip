import React from 'react';

const SITE = 'https://mouse.rip';
const WEBSITE = { '@type': 'WebSite', name: 'mouse.rip', url: SITE };

/** JSON for an inline <script>: escapes `<` so a value can't close the tag. */
export function scriptJson(data: unknown): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

/** Emits a schema.org JSON-LD block. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(data) }} />;
}

/** Google reads the first page of a long list anyway; the links themselves are all in the markup. */
const MAX_LIST_ENTRIES = 100;

/**
 * A page that's mostly a list of other pages (a location's mice, a region's locations), as a CollectionPage whose
 * main entity is that list.
 */
export function CollectionJsonLd({
  name,
  description,
  path,
  image,
  entries,
}: {
  name: string;
  description?: string;
  path: string;
  image?: string;
  entries: { name: string; path: string; image?: string }[];
}) {
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name,
        ...(description ? { description } : {}),
        url: `${SITE}${path}`,
        ...(image ? { image } : {}),
        isPartOf: WEBSITE,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: entries.length,
          itemListElement: entries.slice(0, MAX_LIST_ENTRIES).map((entry, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: entry.name,
            url: `${SITE}${entry.path}`,
            ...(entry.image ? { image: entry.image } : {}),
          })),
        },
      }}
    />
  );
}

/** A calculator or planner, as a free web app that runs in the browser. */
export function ToolJsonLd({ name, description, path }: { name: string; description: string; path: string }) {
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name,
        description,
        url: `${SITE}${path}`,
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
        about: { '@type': 'VideoGame', name: 'MouseHunt' },
        isPartOf: WEBSITE,
      }}
    />
  );
}
