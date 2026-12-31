import { PageIcon } from '@/components/page-header';
import { pageIcons } from '@/components/page-icons';
import { fieldTools } from '@/components/field-guide/tools';
import { ArrowRightIcon, ArrowUpRightIcon } from '@heroicons/react/20/solid';

import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { ItemList } from '@/components/item-list';
import { SearchBar, SearchExamples } from '@/components/search/search-button';
import { getAllGameItems, getAllMice, itemSlug } from '@/lib/game-data';
import { guideReferences, interactiveReferences } from '@/lib/reference';
import { getLocations, getPopularResources, getResourcesByCategory } from '@/lib/site-data';
import { itemImageUrl } from '@/lib/image-urls';
import { CLASSIFICATION_ORDER, classificationName } from '@/lib/item-classifications';
import { pageMetadata } from '@/seo';
import { formatNumber } from '@/utils';

import { EventStrip } from './_home/event-strip';
import { ImprovedBanner } from './_home/improved-banner';
import { TimersStrip, RelicTracker } from './_home/timers';
import styles from './_home/home.module.css';

export const metadata = pageMetadata({
  title: 'MouseHunt guides, tools, and resources',
  description:
    'Look up a mouse’s minluck, compare bait, and check location timers. Find MouseHunt guides, calculators, and item prices.',
  path: '/',
});

function NewItems() {
  // The catalog has no release dates. Use the highest game IDs, skipping adventures and other non-inventory records.
  const items = getAllGameItems()
    .filter((item) => CLASSIFICATION_ORDER.includes(item.classification) && (!item.status || item.status === 'active'))
    .sort((a, b) => b.id - a.id)
    .slice(0, 5);

  return (
    <section aria-labelledby="new-items-heading">
      <div className={styles.sectionHead}>
        <h2 id="new-items-heading">New items</h2>
        <Link href="/items">
          All items <ArrowRightIcon width={16} />
        </Link>
      </div>
      <ul className={styles.directory}>
        {items.map((item) => (
          <li key={item.id}>
            <Link href={`/items/${itemSlug(item.type)}`}>
              <GameImage className={styles.itemIcon} src={itemImageUrl(item.type)} width={52} height={52} />
              <div>
                <strong>{item.name}</strong>
                <p>
                  {item.skin_weapon_name ? `For ${item.skin_weapon_name}` : classificationName(item.classification)}
                </p>
              </div>
              <ArrowRightIcon width={16} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Home() {
  const popular = getPopularResources();
  const directory = [
    ['mice', 'Mice', getAllMice().length],
    ['items', 'Items', getAllGameItems().length],
    ['locations', 'Locations', getLocations().reduce((sum, region) => sum + region.locations.length, 0)],
    ['tools', 'Tools', getResourcesByCategory('tool').length + interactiveReferences.length],
    ['guides', 'Guides', getResourcesByCategory('guide').length + guideReferences.length],
    ['extensions', 'Extensions', getResourcesByCategory('extension').length],
    ['userscripts', 'Userscripts', getResourcesByCategory('userscript').length],
    ['spreadsheets', 'Spreadsheets', getResourcesByCategory('spreadsheet').length],
  ] as const;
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
            <h1>MouseHunt guides, tools, and resources</h1>
            <p>
              {formatNumber(getAllMice().length)} mice, {formatNumber(getAllGameItems().length)} items, and{' '}
              {getLocations().reduce((sum, region) => sum + region.locations.length, 0)} locations
            </p>
            <SearchBar className={styles.search} />
            <SearchExamples examples={['Glazy', 'CRE', 'minluck']} label="Try" className={styles.examples} />
          </div>
        </div>
      </section>
      <ImprovedBanner />
      <div className={styles.wrap}>
        <EventStrip />
        <TimersStrip />
        <div className={styles.columns}>
          <section aria-labelledby="tools-heading">
            <div className={styles.sectionHead}>
              <h2 id="tools-heading">Tools</h2>
              <Link href="/tools">
                All tools <ArrowRightIcon width={16} />
              </Link>
            </div>
            <ul className={styles.tools}>
              {fieldTools.map(({ href, name, detail }) => (
                <li key={href}>
                  <Link href={href}>
                    <PageIcon {...pageIcons[href]} className={styles.toolIcon} />
                    <strong>{name}</strong>
                    <span>{detail}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <RelicTracker />
          </section>
          <NewItems />
        </div>
        <a href="https://guide.mouse.rip/" target="_blank" rel="noopener noreferrer" className={styles.beginner}>
          <PageIcon {...pageIcons['/guides']} />
          <strong>New to MouseHunt?</strong> Start with the Essentials guide <ArrowUpRightIcon width={18} />
        </a>
        <div className={styles.columns}>
          {popular.length > 0 && (
            <section aria-labelledby="favorites-heading">
              <h2 id="favorites-heading">Community favorites</h2>
              <ItemList items={popular} headingLevel={3} showCategory={false} compact />
            </section>
          )}
          <nav aria-labelledby="browse-heading">
            <h2 id="browse-heading">Browse by category</h2>
            <ul className={styles.directory}>
              {directory.map(([path, label, count]) => (
                <li key={path}>
                  <Link href={`/${path}`}>
                    <PageIcon {...pageIcons[`/${path}`]} small />
                    {label}
                    <span className={styles.count}>{formatNumber(count)}</span>
                    <ArrowRightIcon width={16} />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </>
  );
}
