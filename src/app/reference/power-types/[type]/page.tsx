import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { powerIcon } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { powerPages } from '@/lib/reference';
import { pageMetadata } from '@/seo';
import { PowerDetails } from '../../catalog';
import styles from '../../reference.module.css';
import { MasteryMice } from './mastery';

export const dynamicParams = false;
export function generateStaticParams() {
  return powerPages.map((page) => ({ type: page.slug }));
}
type Props = { params: Promise<{ type: string }> };
async function resolve(params: Props['params']) {
  const { type } = await params;
  return powerPages.find((entry) => entry.slug === type) ?? notFound();
}
export async function generateMetadata({ params }: Props) {
  const page = await resolve(params);
  return pageMetadata({ title: 'MouseHunt ' + page.name, description: page.description, path: page.href });
}
export default async function Power({ params }: Props) {
  const page = await resolve(params);
  return (
    <>
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          { name: 'Guides', href: '/guides' },
          { name: 'Power types', href: '/reference/power-types' },
          { name: page.name },
        ]}
      />
      <PageHeader title={page.name} {...powerIcon} />
      <div className={styles.body}>
        <PowerDetails type={page.slug} />
        <MasteryMice type={page.slug} />
      </div>
    </>
  );
}
