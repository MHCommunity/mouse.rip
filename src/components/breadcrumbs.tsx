import { RememberPage } from './field-guide/remember-page';
import React from 'react';

import { menuPaths } from '@/lib/navigation-sections';
import { Icon } from '@/components/icon';
import { Link } from '@/components/site-link';
import { scriptJson } from '@/components/json-ld';

const SITE_URL = 'https://mouse.rip';

export type Crumb = {
  name: string;
  /** Omit on the final (current) crumb. */
  href?: string;
};

/** The current page is read by screen readers but doesn't repeat the heading visually. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const redundant =
    items[0]?.href === '/' && (items.length === 2 || (items.length === 3 && menuPaths.has(items[1].href ?? '')));
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      ...(crumb.href ? { item: `${SITE_URL}${crumb.href}` } : {}),
    })),
  };

  return (
    <>
      {!redundant && (
        <nav aria-label="Breadcrumb" className="mb-3 sm:mb-4">
          <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-zinc-500 dark:text-zinc-400">
            {items.map((crumb, index) => {
              const isLast = index === items.length - 1;
              return (
                <li key={`${crumb.name}-${index}`} className={isLast ? 'sr-only' : 'flex items-center gap-x-1.5'}>
                  {index > 0 && !isLast && (
                    <Icon name="chevron-right" className="size-4 shrink-0 text-zinc-300 dark:text-zinc-600" />
                  )}
                  {crumb.href && !isLast ? (
                    <Link
                      href={crumb.href}
                      className="inline-block rounded py-0.5 transition-colors hover:text-zinc-800 dark:hover:text-zinc-200"
                    >
                      {crumb.name}
                    </Link>
                  ) : (
                    <span
                      aria-current={isLast ? 'page' : undefined}
                      className="font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      {crumb.name}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(jsonLd) }} />
      <RememberPage name={items.at(-1)?.name ?? ''} />
    </>
  );
}
