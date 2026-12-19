import { RememberPage } from './field-guide/remember-page';
import React from 'react';

import { Icon } from '@/components/icon';
import { Link } from '@/components/site-link';
import { scriptJson } from '@/components/json-ld';

const SITE_URL = 'https://mouse.rip';

export type Crumb = {
  name: string;
  /** Omit on the final (current) crumb. */
  href?: string;
};

/**
 * Visible breadcrumb trail plus matching BreadcrumbList JSON-LD. The last item
 * is treated as the current page (rendered as text with aria-current).
 */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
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
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-zinc-500 dark:text-zinc-400">
          {items.map((crumb, index) => {
            const isLast = index === items.length - 1;
            return (
              <li
                key={`${crumb.name}-${index}`}
                className={
                  isLast && items.length > 2
                    ? 'flex items-center gap-x-1.5 max-sm:sr-only'
                    : 'flex items-center gap-x-1.5'
                }
              >
                {index > 0 && (
                  <Icon name="chevron-right" className="size-4 shrink-0 text-zinc-300 dark:text-zinc-600" />
                )}
                {crumb.href && !isLast ? (
                  <Link
                    href={crumb.href}
                    className="inline-block rounded py-0.5 transition-colors hover:text-zinc-800 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:hover:text-zinc-200"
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
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(jsonLd) }} />
      </nav>
      <RememberPage name={items.at(-1)?.name ?? ''} />
    </div>
  );
}
