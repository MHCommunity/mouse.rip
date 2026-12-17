import Image from 'next/image';
import { fieldFont } from '@/components/field-guide/font';
import { fieldTools } from '@/components/field-guide/tools';
import { Wordmark } from '@/components/field-guide/wordmark';
import { SearchBar } from '@/components/search/search-button';
import { Link } from '@/components/site-link';
import { Observatory } from './observatory';
import styles from './sky.module.css';

export const metadata = {
  title: 'Gnawnia Observatory',
  robots: { index: false },
  alternates: { canonical: '/' },
};

export default function NightSky() {
  return (
    <div className={`${fieldFont.variable} ${styles.sky}`}>
      <header className={styles.top}>
        <Link href="/">
          <Wordmark />
        </Link>
        <nav aria-label="Browse">
          <Link href="/mice">Mice</Link>
          <Link href="/items">Items</Link>
          <Link href="/field-guide/gnawnia">Atlas</Link>
          <Link href="/guides">Guides</Link>
          <Link href="/tools">Tools</Link>
        </nav>
        <SearchBar className={styles.search} />
      </header>
      <main id="main-content" tabIndex={-1}>
        <Observatory />
        <section className={styles.tools}>
          <h2>Hunting instruments</h2>
          <ul>
            {fieldTools.map(({ name, art, href }) => (
              <li key={href}>
                <Link href={href}>
                  <Image src={art} alt="" width={54} height={54} />
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className={styles.foot}>
        <Link target="_top" href="/field-guide/experiments">
          ← Home experiments
        </Link>
        <Link href="/relic-hunter">Find the Relic Hunter →</Link>
      </footer>
    </div>
  );
}
