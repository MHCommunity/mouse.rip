import { Breadcrumbs } from '@/components/breadcrumbs';
import { ToolJsonLd } from '@/components/json-ld';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { ogCard, pageMetadata } from '@/seo';
import { Archive } from './archive';

const title = 'MHCT Hunt Archive';
const description = 'Explore historical hunts, loot drops and attraction rates contributed to MHCT.';

export const metadata = pageMetadata({
  title,
  description,
  path: '/mhct-archive',
  image: ogCard({ title, icon: 'trending-up', accent: 'rose' }),
});

export default function HuntArchivePage() {
  return (
    <div>
      <ToolJsonLd name={title} description={description} path="/mhct-archive" />
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: title }]} />
      <PageHeader
        title={title}
        {...pageIcons['/mhct-archive']}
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
