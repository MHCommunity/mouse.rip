import { HEADLINE_PANEL } from '@/components/panel';
import { buttonVariants } from '@/components/ui/button';
import { ArrowUpRightIcon } from '@heroicons/react/20/solid';
import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { Link } from '@/components/site-link';
import { getResourcesByCategory } from '@/lib/site-data';
import { pageMetadata } from '@/seo';

export const metadata = pageMetadata({
  title: 'MouseHunt Browser Extensions',
  description: 'Browser extensions that add in-game improvements to MouseHunt and log your hunts for community tools.',
  path: '/extensions',
});

function OutLink({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <ArrowUpRightIcon className="size-4" aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export default async function Extensions() {
  const items = getResourcesByCategory('extension');

  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Extensions' }]} />
      <PageHeader title="MouseHunt browser extensions" {...pageIcons['/extensions']} />
      <ul className="space-y-4">
        {items.map((item) => (
          <li key={item.id} id={item.id} className={`p-5 ${HEADLINE_PANEL}`}>
            <h2 className="text-base font-semibold text-zinc-950 dark:text-white">{item.name}</h2>
            <p className="mt-1 max-w-prose text-sm/6 text-zinc-600 dark:text-zinc-400">{item.description}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {item.install?.map(({ browser, url }, index) => (
                <OutLink
                  key={browser}
                  href={url}
                  className={buttonVariants({ variant: index === 0 ? 'default' : 'outline' })}
                >
                  Add to {browser}
                </OutLink>
              ))}
              <OutLink
                href={item.url}
                className={buttonVariants({ variant: item.install?.length ? 'outline' : 'default' })}
              >
                {item.install?.length ? `Source on ${item.source ?? 'GitHub'}` : `Get it on ${item.source ?? 'GitHub'}`}
              </OutLink>
              {item.id === 'mousehunt-improved' && (
                <Link href="/mousehunt-improved" className={buttonVariants({ variant: 'link' })}>
                  See what it adds
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
