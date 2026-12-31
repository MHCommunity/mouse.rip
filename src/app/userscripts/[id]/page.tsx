import { HEADLINE_PANEL } from '@/components/panel';
import { buttonVariants } from '@/components/ui/button';
import { notFound } from 'next/navigation';

import { getResourcesByCategory } from '@/lib/site-data';

import React from 'react';

import { ArrowRightIcon, SwatchIcon } from '@heroicons/react/20/solid';
import { Badge } from '@/components/badge';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { Link } from '@/components/site-link';
import { pageMetadata, notFoundMetadata } from '@/seo';
import { userscriptTagName, userscriptTagPages } from '@/lib/userscript-tags';

/** Only userscripts get a page here; other resources share the same id space. */
function getUserscript(id: string) {
  return getResourcesByCategory('userscript').find((item) => item.category === 'userscript' && item.id === id);
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const item = getUserscript(resolvedParams.id);

  if (!item) {
    return notFoundMetadata();
  }

  return pageMetadata({
    title: `${item.name} userscript for MouseHunt`,
    description: item.description,
    path: `/userscripts/${resolvedParams.id}`,
  });
}

export function generateStaticParams() {
  const paths: { id: string }[] = getResourcesByCategory('userscript').map((item) => ({
    id: item.id,
  }));

  return paths;
}

export default async function UserscriptPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;

  if (!resolvedParams || !resolvedParams.id) {
    notFound();
  }

  const item = getUserscript(resolvedParams.id);

  if (!item) {
    notFound();
  }

  const installLabel = item.source ? `Install via ${item.source}` : 'Install script';
  const tagPages = new Set(userscriptTagPages(getResourcesByCategory('userscript')).map(({ tag }) => tag));

  return (
    <div className="max-w-3xl">
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Userscripts', href: '/userscripts' }, { name: item.name }]}
      />

      <div className="mt-6">
        <PageHeader icon={SwatchIcon} title={item.name} description={item.description} />
      </div>

      {/* Tags */}
      {item.tags && item.tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[...new Set(item.tags)].map((tag) =>
            tagPages.has(tag) ? (
              <Link
                key={tag}
                href={`/userscripts/tags/${encodeURIComponent(tag)}`}
                className="group relative inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {/* At least 44×44px to tap on a touch screen. */}
                <span className="touch-target" aria-hidden="true" />
                <Badge color="zinc">{userscriptTagName(tag)}</Badge>
              </Link>
            ) : (
              <Badge key={tag} color="zinc">
                {userscriptTagName(tag)}
              </Badge>
            ),
          )}
        </div>
      )}

      {item.mhImproved && (
        <p className="mt-6 text-sm/6 text-zinc-600 dark:text-zinc-400">
          <PageLink href="/mousehunt-improved">MouseHunt Improved</PageLink> already includes this feature.
        </p>
      )}

      <div className="mt-6">
        {/* The install page is another site, so a plain outbound link (the shared Button's link mode breaks prerendering). */}
        <a href={item.url || '#'} target="_blank" rel="noopener noreferrer" className={buttonVariants()}>
          {installLabel}
          <ArrowRightIcon className="size-4" aria-hidden="true" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>

      <section
        aria-labelledby="how-to-heading"
        className={`mt-10 p-5 text-sm/6 text-zinc-700 sm:p-6 dark:text-zinc-300 ${HEADLINE_PANEL}`}
      >
        <h2 id="how-to-heading" className="text-lg font-semibold text-zinc-950 dark:text-white">
          How to install this script
        </h2>
        <ol className="mt-3 list-inside list-decimal space-y-2">
          <li>
            Install a userscript manager for your browser.
            <ul className="mt-1 ml-5 list-inside list-disc space-y-1">
              <li>
                Chrome or Edge: <PageLink href="https://www.tampermonkey.net/">Tampermonkey</PageLink>. Then open its
                Details page in your browser's extension settings and turn on Allow User Scripts.
              </li>
              <li>
                Firefox: <PageLink href="https://violentmonkey.github.io/">Violentmonkey</PageLink> or Tampermonkey.
              </li>
              <li>
                Android:{' '}
                <PageLink href="https://play.google.com/store/apps/details?id=org.mozilla.firefox">Firefox</PageLink>{' '}
                with Violentmonkey.
              </li>
              <li>
                iOS: <PageLink href="https://itunes.apple.com/us/app/userscripts/id1463298887">Userscripts</PageLink>.
              </li>
            </ul>
          </li>
          <li>
            Select <strong className="font-semibold text-zinc-950 dark:text-white">{installLabel}</strong> above.
          </li>
          <li>Reload MouseHunt.</li>
        </ol>
      </section>
    </div>
  );
}
