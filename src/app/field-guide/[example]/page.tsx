import { notFound } from 'next/navigation';
import { ArrowUpRightIcon } from '@heroicons/react/20/solid';
import { Navigation } from '@/app/_home/navigation';
import home from '@/app/_home/home.module.css';
import { fieldFont } from '@/components/field-guide/font';
import theme from '@/components/field-guide/theme.module.css';
import { Footer } from '@/components/footer';
import { Link } from '@/components/site-link';
import { Bark, Brie, Garden, Rank, Gnawnia, Rankings, Minlucks } from '../examples';
import { previews } from '../previews';
import styles from '../preview.module.css';
import { PreviewPicker } from '../preview-picker';

const pages = {
  bark: Bark,
  'super-brie': Brie,
  'seasonal-garden': Garden,
  'rank-up': Rank,
  gnawnia: Gnawnia,
  rankings: Rankings,
  minlucks: Minlucks,
};
const examples = [...previews, { slug: 'style-guide', name: 'Style guide' }];

export const dynamicParams = false;

export function generateStaticParams() {
  return previews.map(({ slug }) => ({ example: slug }));
}

type Props = { params: Promise<{ example: string }> };

async function exampleFor({ params }: Props) {
  const { example } = await params;
  return previews.find((e) => e.slug === example) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const { path, name } = await exampleFor(props);
  return { title: `${name} preview`, robots: { index: false }, alternates: { canonical: path } };
}

export default async function Preview(props: Props) {
  const { slug, section, path } = await exampleFor(props);
  const Page = pages[slug];
  return (
    <div className={`${theme.theme} ${fieldFont.variable} ${home.home}`}>
      <Navigation section={section} />
      <main className={`${home.wrap} ${styles.preview}`} id="main-content" tabIndex={-1}>
        <nav className={styles.examples} aria-label="Design previews">
          <PreviewPicker current={slug} pages={examples.map(({ slug, name }) => ({ slug, name }))} />
          {examples.map((e) => (
            <Link key={e.slug} href={`/field-guide/${e.slug}`} aria-current={e.slug === slug ? 'page' : undefined}>
              {e.name}
            </Link>
          ))}
          <Link href={path}>
            Original page <ArrowUpRightIcon width={15} />
          </Link>
        </nav>
        <Page />
      </main>
      <div className={home.wrap}>
        <Footer />
      </div>
    </div>
  );
}
