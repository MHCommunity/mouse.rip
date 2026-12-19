import { notFound } from 'next/navigation';

import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { SwatchIcon } from '@heroicons/react/20/solid';
import { PageHeader } from '@/components/page-header';
import { ItemList } from '@/components/item-list';
import { pageMetadata } from '@/seo';

import { getResourcesByCategory } from '@/lib/site-data';
import { Resource } from '@/types';
import { UserscriptTagBar } from '@/components/userscript-tag-bar';
import { userscriptTagDescription, userscriptTagName, userscriptTagPages } from '@/lib/userscript-tags';

function getUserscriptsByTag(tag: string): Resource[] {
  return getResourcesByCategory('userscript').filter((item) => item.tags?.includes(tag));
}

export function generateStaticParams() {
  // Next encodes params when it builds the paths, so pass the tags as-is.
  return userscriptTagPages(getResourcesByCategory('userscript')).map(({ tag }) => ({ tag }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ tag: string }> }) {
  const { tag } = await params;
  const decoded = decodeURIComponent(tag);

  return pageMetadata({
    title: `MouseHunt ${userscriptTagName(decoded)} userscripts`,
    description:
      userscriptTagDescription(decoded) ?? `MouseHunt userscripts for ${userscriptTagName(decoded).toLowerCase()}.`,
    path: `/userscripts/tags/${tag}`,
  });
}

export default async function UserscriptTagPage({ params }: { params: Promise<{ tag: string }> }) {
  const { tag } = await params;
  const decoded = decodeURIComponent(tag);
  const items = getUserscriptsByTag(decoded);

  // Only tags on two or more scripts have a page (see userscriptTagPages).
  if (items.length < 2) {
    notFound();
  }

  return (
    <>
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          { name: 'Userscripts', href: '/userscripts' },
          { name: userscriptTagName(decoded) },
        ]}
      />

      <PageHeader
        icon={SwatchIcon}
        iconColor="purple"
        title={`${userscriptTagName(decoded)} userscripts`}
        description={userscriptTagDescription(decoded)}
        count={items.length}
        countLabel={items.length === 1 ? 'userscript' : 'userscripts'}
      />

      <UserscriptTagBar scripts={getResourcesByCategory('userscript')} current={decoded} />
      <ItemList items={items} showCategory={false} showtags />
    </>
  );
}
