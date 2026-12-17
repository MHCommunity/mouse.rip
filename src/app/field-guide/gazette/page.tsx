import { UnifrakturCook } from 'next/font/google';
import { GameImage } from '@/components/game-image';
import { SearchBar } from '@/components/search/search-button';
import { Link } from '@/components/site-link';
import { MIN_SAMPLE } from '@/lib/attraction';
import { getMouseAttraction, getMouseBySlug } from '@/lib/game-data';
import { mouseImageUrl } from '@/lib/image-urls';
import { getLocations } from '@/lib/site-data';
import { CrimeDesk, Forecast, IssueDate, Wire } from './newsroom';
import styles from './paper.module.css';

const blackletter = UnifrakturCook({ weight: '700', subsets: ['latin'] });

export const metadata = {
  title: 'The Gnawnia Gazette',
  robots: { index: false },
  alternates: { canonical: '/field-guide/gazette' },
};

const stories = [
  {
    slug: 'master-burglar',
    headline: 'Crown jewels go missing',
    lead: 'A single pink gem is missing from the King’s crown. The rest of the crown is also missing.',
  },
  {
    slug: 'pirate',
    headline: 'Pirate demands cheddar',
    lead: 'The Harbour has received a ransom note. Its author specifies white cheddar, a detail the dockmaster finds suspiciously useful.',
  },
  {
    slug: 'ninja',
    headline: 'No witnesses on Mountain',
    lead: 'Three hunters swear they saw absolutely nothing. All three are positive it was the same mouse.',
  },
  {
    slug: 'bark',
    headline: 'Tree flees Living Garden',
    lead: 'A gardener saw a length of bark sprint across the path. Our botanist has ruled out wind.',
  },
];

function reports() {
  const places = getLocations().flatMap((region) => region.locations);
  return stories.flatMap((story) => {
    const mouse = getMouseBySlug(story.slug);
    if (!mouse) return [];
    const rows = getMouseAttraction(mouse.id).filter(
      (row) => !row.charm && row.rate > 0 && (row.total_hunts ?? 0) >= MIN_SAMPLE,
    );
    const first = rows[0];
    if (!first) return [];
    const baits = rows
      .filter((row) => row.location === first.location && row.stage === first.stage)
      .slice(0, 2)
      .map(({ cheese, rate, total_hunts }) => ({ cheese, rate, sample: total_hunts! }));
    const place = places.find((l) => l.name === first.location);
    if (!place || baits.length < 2) return [];
    return [
      {
        ...story,
        name: mouse.name,
        gold: mouse.gold,
        place: place.name,
        locationId: place.id,
        stage: first.stage,
        baits,
      },
    ];
  });
}

const ads = [
  [
    '/minlucks',
    'Luck wanted',
    'Find the exact amount needed for a guaranteed catch once attracted.',
    'Look up minlucks',
  ],
  [
    '/best-setup',
    'Traps fitted',
    'Bring a base, a weapon and a little patience. We’ll compare your options.',
    'Find a setup',
  ],
  [
    '/map-planner',
    'Lost at sea?',
    'Many mice, one map. Plot a course through your outstanding targets.',
    'Plan a route',
  ],
  [
    '/rank-up-calculator',
    'Titles earned',
    'From Recruit to Fabled. Enquire within for the wisdom still required.',
    'Check your rank',
  ],
];

export default function Gazette() {
  return (
    <main id="main-content" tabIndex={-1} className={styles.press}>
      <div className={styles.paper}>
        <header>
          <div className={styles.date}>
            <Link href="/">mouse.rip</Link>
            <IssueDate />
            <Link href="/field-guide/experiments" target="_top">
              All editions
            </Link>
          </div>
          <div className={styles.name}>
            <GameImage src={mouseImageUrl('knight', 'large')} width={70} height={105} />
            <h1 className={blackletter.className}>The Gnawnia Gazette</h1>
            <GameImage src={mouseImageUrl('knight', 'large')} width={70} height={105} />
          </div>
          <nav aria-label="Gazette sections">
            <Link href="/mice">Mice</Link>
            <Link href="/items">Items</Link>
            <Link href="/mice/rankings">Rankings</Link>
            <Link href="/tools">Tools</Link>
            <Link href="/guides">Guides</Link>
            <SearchBar className={styles.search} />
          </nav>
        </header>
        <div className={styles.stories}>
          <CrimeDesk reports={reports()} />
          <aside>
            <Forecast />
            <Wire />
          </aside>
        </div>
        <section className={styles.ads}>
          <h2 className={blackletter.className}>Classifieds</h2>
          <ul>
            {ads.map(([href, headline, description, action]) => (
              <li key={href}>
                <Link href={href}>
                  <h3>{headline}</h3>
                  <p>{description}</p>
                  <span>{action} →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <footer>
          Printed for MouseHunt players by <Link href="/">mouse.rip</Link>. No cheese accepted in lieu of payment.
        </footer>
      </div>
    </main>
  );
}
