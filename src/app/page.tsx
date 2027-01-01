import { PageIcon } from '@/components/page-header';
import { pageIcons } from '@/components/page-icons';
import { fieldTools } from '@/components/field-guide/tools';
import { ArrowRightIcon, ArrowUpRightIcon } from '@heroicons/react/20/solid';

import { Link } from '@/components/site-link';
import { SearchBar, SearchExamples } from '@/components/search/search-button';
import { pageMetadata } from '@/seo';

import { TimersStrip, RelicTracker } from './_home/timers';
import styles from './_home/home.module.css';

export const metadata = pageMetadata({
  title: 'MouseHunt guides, tools, and resources',
  description:
    'Look up a mouse’s minluck, compare bait, and check location timers. Find MouseHunt guides, calculators, and item prices.',
  path: '/',
});

export default function Home() {
  return (
    <>
      <section className={styles.hero}>
        {/* Decorative, and the largest thing on screen. Phones get a smaller file: the map is a faded strip there, so
            the sizes below ask for less than the screen's full width. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={styles.map}
          alt=""
          fetchPriority="high"
          decoding="async"
          width={1260}
          height={1020}
          src="/images/field-guide/gnawnia-map.webp"
          srcSet="/images/field-guide/gnawnia-map-640.webp 640w, /images/field-guide/gnawnia-map-960.webp 960w, /images/field-guide/gnawnia-map.webp 1260w"
          sizes="(max-width: 42rem) 60vw, 55vw"
        />
        <div className={styles.wrap}>
          <div className={styles.intro}>
            <h1>MouseHunt guides and tools</h1>
            <SearchBar className={styles.search} />
            <SearchExamples examples={['Glazy', 'CRE', 'minluck']} className={styles.examples} />
          </div>
        </div>
      </section>
      <div className={styles.wrap}>
        <section className={styles.shortcuts} aria-labelledby="tools-heading">
          <div className={styles.sectionHead}>
            <h2 id="tools-heading">Tools</h2>
            <Link href="/tools">
              All tools <ArrowRightIcon width={16} />
            </Link>
          </div>
          <ul className={styles.tools}>
            {fieldTools.map(({ href, name }) => (
              <li key={href}>
                <Link href={href}>
                  <PageIcon {...pageIcons[href]} className={styles.cardIcon} />
                  <strong>{name}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <TimersStrip />
        <RelicTracker />
        <a href="https://guide.mouse.rip/" target="_blank" rel="noopener noreferrer" className={styles.beginner}>
          <PageIcon {...pageIcons['/guides']} className={styles.cardIcon} />
          <strong>New to MouseHunt?</strong> Essentials guide <ArrowUpRightIcon width={18} />
        </a>
      </div>
    </>
  );
}
