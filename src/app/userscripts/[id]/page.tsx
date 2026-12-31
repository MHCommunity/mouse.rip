import { buttonVariants } from '@/components/ui/button';
import { notFound } from 'next/navigation';

import { ArrowUpRightIcon, SwatchIcon } from '@heroicons/react/20/solid';
import { Badge } from '@/components/badge';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { Link } from '@/components/site-link';
import { getResourcesByCategory } from '@/lib/site-data';
import { pageMetadata, notFoundMetadata } from '@/seo';
import { userscriptTagName, userscriptTagPages } from '@/lib/userscript-tags';

const scripts = getResourcesByCategory('userscript').filter((item) => item.category === 'userscript');
const tagPages = new Set(userscriptTagPages(scripts).map(({ tag }) => tag));

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = scripts.find((script) => script.id === id);

  if (!item) {
    return notFoundMetadata();
  }

  return pageMetadata({
    title: `${item.name} userscript for MouseHunt`,
    description: item.description,
    path: `/userscripts/${id}`,
  });
}

export function generateStaticParams() {
  return scripts.map(({ id }) => ({ id }));
}

export default async function UserscriptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = scripts.find((script) => script.id === id);
  if (!item) notFound();

  const source = item.source === 'GreasyFork' ? 'Greasy Fork' : item.source;
  const tags = [...new Set(item.tags)].filter((tag) => tagPages.has(tag));
  return (
    <div className="max-w-3xl">
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Userscripts', href: '/userscripts' }, { name: item.name }]}
      />

      <PageHeader icon={SwatchIcon} title={item.name} description={item.description} />
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <Link
              key={tag}
              href={`/userscripts/tags/${encodeURIComponent(tag)}`}
              className="group relative inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="touch-target" aria-hidden="true" />
              <Badge color="zinc">{userscriptTagName(tag)}</Badge>
            </Link>
          ))}
        </div>
      )}

      {item.mhImproved && (
        <p className="mt-6 text-sm/6 text-zinc-600 dark:text-zinc-400">
          <PageLink href="/mousehunt-improved">MouseHunt Improved</PageLink> includes this feature.
        </p>
      )}

      <div className="mt-6 space-y-3 text-sm/6 wrap-anywhere text-(--muted)">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ className: 'max-w-full' })}
        >
          {source ? `Install on ${source}` : 'Install script'}
          <ArrowUpRightIcon aria-hidden="true" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <p>You’ll need a userscript manager. Reload MouseHunt after installing the script.</p>
        <details id="how-to-heading">
          <summary className="cursor-pointer font-semibold text-(--plum)">Userscript managers by browser</summary>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            <li>
              <PageLink href="https://www.tampermonkey.net/">Tampermonkey</PageLink> for Chrome, Edge, or Firefox. In
              Chrome and Edge, turn on Allow User Scripts in the extension’s details.
            </li>
            <li>
              <PageLink href="https://violentmonkey.github.io/">Violentmonkey</PageLink> for Firefox, including{' '}
              <PageLink href="https://play.google.com/store/apps/details?id=org.mozilla.firefox">
                Firefox for Android
              </PageLink>
              .
            </li>
            <li>
              <PageLink href="https://itunes.apple.com/us/app/userscripts/id1463298887">Userscripts</PageLink> for iOS.
            </li>
          </ul>
        </details>
      </div>
    </div>
  );
}
