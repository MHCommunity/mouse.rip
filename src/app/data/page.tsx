import { Breadcrumbs } from '@/components/breadcrumbs';
import { ToolJsonLd } from '@/components/json-ld';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { ogCard, pageMetadata } from '@/seo';
import { Archive } from './archive';

const title = 'Hunt archive';
const description = 'Check monthly hunt counts and download historical loot data contributed to MHCT.';

export const metadata = pageMetadata({
  title,
  description,
  path: '/data',
  image: ogCard({ title, icon: 'trending-up', accent: 'rose' }),
});

export default function HuntArchivePage() {
  return (
    <div>
      <ToolJsonLd name={title} description={description} path="/data" />
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: title }]} />
      <PageHeader
        title={title}
        {...pageIcons['/data']}
        description={
          <>
            This archive includes hunts contributed to{' '}
            <PageLink href="https://mhct.win/">MouseHunt Community Tools</PageLink>. Gaps in submissions and changes to
            the game can affect observed drop rates.
          </>
        }
      />
      <Archive />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <PageLink href="/loot-drops">Loot drops</PageLink>
        <PageLink href="/mouse-attraction">Mouse attraction</PageLink>
        <PageLink href="https://backups.mhct.win/nightly/">MHCT archive</PageLink>
      </footer>
    </div>
  );
}
