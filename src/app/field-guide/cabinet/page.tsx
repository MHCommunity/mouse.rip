import { fieldFont } from '@/components/field-guide/font';
import { Wordmark } from '@/components/field-guide/wordmark';
import { SearchBar } from '@/components/search/search-button';
import { Link } from '@/components/site-link';
import { getAllMice, getGameItemBySlug, getMouseAttraction, mouseSlug } from '@/lib/game-data';
import { getLocations } from '@/lib/site-data';
import { MIN_SAMPLE } from '@/lib/attraction';
import { Cabinet, type Study } from './cabinet';
import styles from './cabinet.module.css';

export const metadata = {
  title: 'The Cheese Cabinet',
  robots: { index: false },
  alternates: { canonical: '/' },
};

const shelf = [
  ['gouda', 'Gouda'],
  ['super-brie', 'SUPER|brie+'],
  ['swiss', 'Swiss'],
  ['glowing-gruyere', 'Glowing Gruyere'],
  ['sky-pirate', 'Sky Pirate Swiss'],
  ['fiery-fontina', 'Fiery Fontina'],
  ['runic', 'Runic'],
  ['extra-rich-sky', 'Cloud Cheesecake'],
  ['undead-emmental', 'Undead Emmental'],
];

function stockCabinet() {
  const cheeses = shelf.flatMap(([id, label]) => {
    const slug = id + '-cheese';
    const item = getGameItemBySlug(slug);
    return item ? [{ label, slug, name: item.name, samples: new Map<string, Study>() }] : [];
  });
  const byName = new Map(cheeses.map((cheese) => [cheese.name, cheese]));
  const locations = new Map(getLocations().flatMap((region) => region.locations.map((l) => [l.name, l.id] as const)));
  for (const mouse of getAllMice()) {
    for (const row of getMouseAttraction(mouse.id)) {
      const cheese = byName.get(row.cheese);
      if (!cheese || row.charm || !row.total_hunts || row.total_hunts < MIN_SAMPLE || !row.rate) continue;
      // Only compare mice observed under the same conditions and in the same sample.
      const key = JSON.stringify([row.location, row.stage, row.total_hunts]);
      const sample: Study = cheese.samples.get(key) ?? {
        location: row.location,
        locationId: locations.get(row.location),
        stage: row.stage,
        hunts: row.total_hunts,
        mice: [],
      };
      sample.mice.push({ name: mouse.name, slug: mouseSlug(mouse.type), rate: row.rate });
      cheese.samples.set(key, sample);
    }
  }
  return cheeses.flatMap(({ samples, ...cheese }) => {
    const studies = [...samples.values()]
      .filter((s) => s.mice.length >= 3)
      .sort((a, b) => b.hunts - a.hunts)
      .slice(0, 6);
    for (const study of studies) study.mice.sort((a, b) => b.rate - a.rate);
    return studies.length ? [{ ...cheese, studies }] : [];
  });
}

export default function CheeseCabinet() {
  return (
    <div className={styles.room + ' ' + fieldFont.variable}>
      <header className={styles.header}>
        <div>
          <Link href="/">
            <Wordmark />
          </Link>
          <nav aria-label="Main">
            <Link href="/mice">Mice</Link>
            <Link href="/items">Items</Link>
            <Link href="/field-guide/gnawnia">Atlas</Link>
            <Link href="/tools">Tools</Link>
            <Link href="/guides">Guides</Link>
          </nav>
          <SearchBar className={styles.search} />
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className={styles.main}>
        <h1>The Cheese Cabinet</h1>
        <p>Pick a cheese to see who comes sniffing.</p>
        <Cabinet cheeses={stockCabinet()} />
        <nav aria-label="Hunting tools" className={styles.drawers}>
          <Link href="/minlucks">Minlucks</Link>
          <Link href="/catch-rate-estimator">Catch rates</Link>
          <Link href="/best-setup">Best setup</Link>
          <Link href="/map-planner">Map planner</Link>
        </nav>
      </main>
      <footer className={styles.footer}>
        <Link target="_top" href="/field-guide/experiments">
          ← All homepage experiments
        </Link>
        <Link href="/field-guide/style-guide">Style guide</Link>
      </footer>
    </div>
  );
}
