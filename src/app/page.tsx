import Image from 'next/image';
import { fieldTools, guideBook } from '@/components/field-guide/tools';
import { ArrowRightIcon, ArrowUpRightIcon } from '@heroicons/react/20/solid';

import { Link } from '@/components/site-link';
import { ItemList } from '@/components/item-list';
import { SearchBar, SearchExamples } from '@/components/search/search-button';
import { getAllGameItems, getAllMice, getMouseAttraction, getMouseBySlug } from '@/lib/game-data';
import { guideReferences, interactiveReferences } from '@/lib/reference';
import { getLocations, getPopularResources, getResourcesByCategory } from '@/lib/site-data';
import { bestAttractionRow, MIN_SAMPLE } from '@/lib/attraction';
import { pageMetadata } from '@/seo';
import { formatNumber } from '@/utils';

import { TimersStrip, RelicTracker } from './_home/timers';
import { Spotlight } from './_home/spotlight';
import styles from './_home/home.module.css';

export const metadata = pageMetadata({
  title: 'MouseHunt Guides, Tools, and a Full Mouse & Item Database',
  description:
    'Look up a mouse’s minluck, compare bait and check location timers. Find MouseHunt guides, calculators and item prices.',
  path: '/',
});

function spotlightMice() {
  const locations = getLocations().flatMap((region) => region.locations);
  // Keep the full attraction tables on the server. Only compare baits under the same conditions.
  return ['bark', 'white', 'ninja', 'dwarf', 'pirate', 'zombie', 'brown', 'icewing', 'frostwing-commander'].flatMap(
    (slug) => {
      const mouse = getMouseBySlug(slug);
      if (!mouse) return [];
      const rows = getMouseAttraction(mouse.id);
      const best = bestAttractionRow(rows);
      if (!best) return [];
      const baits = rows
        .filter(
          (row) =>
            row.location === best.location &&
            row.stage === best.stage &&
            !row.charm &&
            (row.total_hunts ?? 0) >= MIN_SAMPLE,
        )
        .slice(0, 3)
        .map((row) => ({ cheese: row.cheese, rate: row.rate, hunts: row.total_hunts! }));
      if (baits.length < 2) return [];
      return [
        {
          slug,
          name: mouse.name,
          gold: mouse.gold,
          points: mouse.points,
          location: best.location,
          locationId: locations.find((l) => l.name === best.location)?.id,
          stage: best.stage,
          baits,
        },
      ];
    },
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
        <div className={styles.wrap}>
          <div className={styles.intro}>
            <h1>MouseHunt Field Guide</h1>
            <p>
              {formatNumber(getAllMice().length)} mice, {formatNumber(getAllGameItems().length)} items and{' '}
              {getLocations().reduce((sum, region) => sum + region.locations.length, 0)} locations
            </p>
            <SearchBar className={styles.search} />
            <SearchExamples examples={['Glazy', 'CRE', 'minluck']} label="Try" className={styles.examples} />
          </div>
        </div>
      </section>
      <div className={styles.wrap}>
        <TimersStrip />
        <div className={styles.columns}>
          <section aria-labelledby="tools-heading">
            <div className={styles.sectionHead}>
              <h2 id="tools-heading">Hunter’s toolkit</h2>
              <Link href="/tools">
                All tools <ArrowRightIcon width={16} />
              </Link>
            </div>
            <ul className={styles.tools}>
              {fieldTools.map(({ href, art, name, detail }) => (
                <li key={href}>
                  <Link href={href}>
                    <Image src={art} width={64} height={64} alt="" />
                    <strong>{name}</strong>
                    <span>{detail}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <RelicTracker />
          </section>
          <Spotlight mice={spotlightMice()} />
        </div>
        <a href="https://guide.mouse.rip/" target="_blank" rel="noopener noreferrer" className={styles.beginner}>
          <Image src={guideBook} width={54} height={54} alt="" />
          <span>New to MouseHunt?</span> Start with the Essentials guide <ArrowUpRightIcon width={18} />
        </a>
        <div className={styles.columns}>
          {popular.length > 0 && (
            <section aria-labelledby="favorites-heading">
              <h2 id="favorites-heading">Community favorites</h2>
              <ItemList items={popular} headingLevel={3} compact />
            </section>
          )}
          <nav aria-labelledby="browse-heading">
            <h2 id="browse-heading">Browse the guide</h2>
            <ul className={styles.directory}>
              {directory.map(([path, label, count]) => (
                <li key={path}>
                  <Link href={`/${path}`}>
                    {label}
                    <span>{formatNumber(count)}</span>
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
