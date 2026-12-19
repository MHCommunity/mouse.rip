import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { Link } from '@/components/site-link';
import { TOOL_PATHS } from '@/lib/tool-paths';
import { references } from '@/lib/reference';
import { pageMetadata } from '@/seo';
import { Cheese, Currencies, Hammer, SpringEggs, Glossary, PowerIndex, craftingRecipes, Traps } from '../catalog';
import { Crafting, CraftingFromUrl } from '../crafting';
import { Mechanics, Methods, Events } from '../reading';
import styles from '../reference.module.css';

export const dynamicParams = false;
export function generateStaticParams() {
  return references.map((entry) => ({ topic: entry.slug }));
}
type Props = { params: Promise<{ topic: string }> };
async function resolve(params: Props['params']) {
  const { topic } = await params;
  return references.find((entry) => entry.slug === topic) ?? notFound();
}
export async function generateMetadata({ params }: Props) {
  const page = await resolve(params);
  return pageMetadata({
    title: page.name.startsWith('MouseHunt') ? page.name : 'MouseHunt ' + page.name,
    description: page.description,
    path: page.href,
  });
}
export default async function Reference({ params }: Props) {
  const page = await resolve(params);
  const isTool = TOOL_PATHS.includes(page.href);
  const section = isTool ? { name: 'Tools', href: '/tools' } : { name: 'Guides', href: '/guides' };
  const recipes = page.slug === 'crafting' ? craftingRecipes() : [];
  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, section, { name: page.name }]} />
      <PageHeader
        title={page.name}
        description={page.description}
        {...(isTool ? pageIcons['/tools'] : pageIcons['/guides'])}
      />
      <div className={styles.body}>
        {page.slug === 'power-types' && (
          <>
            <PowerIndex />
            <p>
              If several power types tie for best against a mouse, we count it under each one.{' '}
              <Link href="/reference/mechanics">How power affects a catch</Link>
            </p>
          </>
        )}
        {page.slug === 'trap-progression' && <Traps />}
        {page.slug === 'cheese' && <Cheese />}
        {page.slug === 'mechanics' && <Mechanics />}
        {page.slug === 'currencies' && <Currencies />}
        {page.slug === 'crafting' && (
          <Suspense fallback={<Crafting recipes={recipes} />}>
            <CraftingFromUrl recipes={recipes} />
          </Suspense>
        )}
        {page.slug === 'crafting' && (
          <p>
            Looking for parts? <Link href="/reference/hunters-hammer">Check what the Hunter’s Hammer gives you</Link>.
          </p>
        )}
        {page.slug === 'hunters-hammer' && <Hammer />}
        {page.slug === 'glossary' && <Glossary />}
        {page.slug === 'spring-egg-hunt' && <SpringEggs />}
        {page.slug === 'events' && <Events />}
        {page.slug === 'data' && <Methods />}
        <div className="flex flex-wrap gap-5 border-t border-(--line) pt-4 text-sm">
          {page.slug === 'trap-progression' && <Link href="/best-setup">Compare setups</Link>}
          <Link href={section.href}>All {section.name.toLowerCase()}</Link>
          {page.slug !== 'data' && <Link href="/reference/data">Data and methods</Link>}
        </div>
      </div>
    </>
  );
}
