import { guideReferences as reference } from '@/lib/reference';
import { SectionLinks } from '@/components/field-guide/section-links';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { CollectionJsonLd } from '@/components/json-ld';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { ItemList } from '@/components/item-list';
import { SectionHeading } from '@/components/section-heading';
import { ToolCard } from '@/components/tool-card';

import React from 'react';

import { getResourcesByCategory } from '@/lib/site-data';
import { pageMetadata } from '@/seo';

export const metadata = pageMetadata({
  title: 'MouseHunt Guides',
  description:
    'Look up trap progression, power types, crafting recipes, and ranks, or follow MouseHunt guides written by other hunters.',
  path: '/guides',
});

export default async function Guides() {
  const items = await getResourcesByCategory('guide');

  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Guides' }]} />
      <CollectionJsonLd
        name="MouseHunt guides"
        path="/guides"
        entries={[
          ...reference.map(({ name, href }) => ({ name, path: href })),
          ...items.filter((item) => item.url.startsWith('/')).map((item) => ({ name: item.name, path: item.url })),
        ]}
      />
      <PageHeader title="MouseHunt guides" {...pageIcons['/guides']} />
      <SectionLinks
        sections={[
          ['guides-heading', 'Guides from hunters (' + items.length + ')'],
          ['reference-heading', 'Game reference (' + reference.length + ')'],
        ]}
      />
      <div id="guides-heading" className="mt-10">
        <SectionHeading>Guides from hunters</SectionHeading>
        <ItemList items={items} showCategory={false} compact />
      </div>
      <section aria-labelledby="reference-heading" className="mt-10">
        <SectionHeading id="reference-heading">Game reference</SectionHeading>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {reference.map(({ href, name, description, image }) => (
            <li key={href}>
              <ToolCard href={href} title={name} description={description} image={image} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
