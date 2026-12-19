import { buttonVariants } from '@/components/ui/button';
import Image from 'next/image';
import { ArrowDownTrayIcon, ArrowRightIcon } from '@heroicons/react/20/solid';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { SearchExamples } from '@/components/search/search-button';
import { getMouseBySlug, getMouseAttraction } from '@/lib/game-data';
import { mouseImageUrl } from '@/lib/image-urls';
import { POWER_TYPES, powerTypeLabel } from '@/lib/power-types';
import { gardenBaits } from './garden-baits';
import { BaitComparison } from './bait-comparison';
import styles from './guide.module.css';
import { readTokens } from './tokens';
import { Palette } from './palette';

export const metadata = {
  title: 'Style guide',
  robots: { index: false },
  alternates: { canonical: '/style-guide' },
};

const contents = [
  ['brand', 'Brand & artwork'],
  ['palette', 'Color'],
  ['type', 'Typography'],
  ['layout', 'Layout & motion'],
  ['components', 'Components'],
  ['words', 'Writing & data'],
  ['data-order', 'Data order'],
  ['examples', 'Page examples'],
];

export default function StyleGuide() {
  const { legacy, wild, sizes, overrides } = readTokens();
  const bark = getMouseBySlug('bark');
  const stages = bark ? gardenBaits(getMouseAttraction(bark.id)) : [];
  const sample = stages[0]?.baits[0];
  return (
    <div className={styles.guide}>
      <header className={styles.masthead}>
        <h1>Style guide</h1>
        <div>
          <Link href="/style-guide/components">
            Component guide <ArrowRightIcon width={17} />
          </Link>
          <a href="/images/logo.png" download="mouse-rip-star.png">
            Star PNG <ArrowDownTrayIcon width={16} />
          </a>
          <a
            href={`data:text/css;charset=utf-8,${encodeURIComponent(wild.css)}`}
            download="mouse-rip-tokens.css"
            className={buttonVariants()}
          >
            Download tokens <ArrowDownTrayIcon width={17} />
          </a>
        </div>
      </header>
      <div className={styles.book}>
        <nav aria-label="Style guide sections">
          {contents.map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {label}
            </a>
          ))}
        </nav>
        <article>
          <section id="brand">
            <h2>Brand &amp; artwork</h2>
            <div className={styles.rule}>
              <Image src="/images/logo.png" width={62} height={62} alt="Faceted gold star" />
              <p>
                <strong>Keep mouse.rip lowercase.</strong> Use weight 900 and place the gold star on the left. Leave at
                least half a star of space around the pair. The star can stand alone in a browser tab.
              </p>
            </div>
            <div className={styles.rule}>
              <GameImage src={mouseImageUrl('bark', 'square')} width={70} height={70} alt="Bark Mouse" />
              <p>
                <strong>Use the game’s own mice.</strong> Pick a square portrait for a list and the full illustration
                for a profile. Keep the whole mouse in view. Never generate or redraw a mouse to fill a gap.
              </p>
            </div>
            <div className={styles.rule}>
              <Image
                src="/images/locations/map/seasonal-garden.jpg"
                width={70}
                height={60}
                alt="Seasonal Garden on the travel map"
              />
              <p>
                Use the Gnawnia travel map beside the homepage title and the game’s location icons beside the timers.
                Keep the map clear of text and controls. Use the same page icons on the homepage, in search and in the
                tools directory.
              </p>
            </div>
          </section>
          <Palette legacy={legacy} wild={wild} />
          <section id="type">
            <h2>Typography</h2>
            <p>
              Use the system font for headings and body text. Use <code>--weight-heading</code> for titles and headings
              and tabular figures for comparisons. Use the system monospace font for code.
            </p>
            <div className={styles.headings}>
              <div>
                Current · System sans<strong>Living Garden</strong>
              </div>
              <div>
                Proposed · Georgia<strong>Living Garden</strong>
              </div>
            </div>
            <dl className={styles.type}>
              {[
                ['--size-title', 'Living Garden', 'Page title'],
                ['--size-heading', 'Where to find it', 'Section heading'],
                ['--size-body', 'Choose a cheese to compare attraction rates.', 'Body text'],
                [
                  '--size-note',
                  sample ? `${sample.cheese}, ${sample.hunts.toLocaleString('en-US')} hunts` : 'No attraction data',
                  'Source note',
                ],
              ].map(([name, line, role]) => (
                <div key={name}>
                  <dt>
                    {role}
                    <code>{name}</code>
                  </dt>
                  <dd style={{ fontSize: `var(${name})` }}>{line}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section id="layout">
            <h2>Layout &amp; motion</h2>
            <p>
              Put related facts on the same line. A dashed rule can separate rows. Give a panel a border and a
              three-pixel lower edge only when it groups a complete task.
            </p>
            <ul className={styles.scale}>
              {Object.entries(sizes)
                .filter(([key]) => key.startsWith('--space-'))
                .map(([key, value]) => (
                  <li key={key}>
                    <code>{key}</code>
                    <span style={{ width: value }} />
                    {value}
                  </li>
                ))}
            </ul>
            <p>
              Use the tighter steps inside controls, 1rem between rows and 2–3rem between sections. On a phone, stack
              the controls above the results. Keep each step’s numbers together and repeat the units beside the values.
            </p>
            <p>
              Keep hover movement small. Honor reduced motion and give keyboard focus a visible outline. Never make
              someone hover to read a time or a rate.
            </p>
            <details>
              <summary>Type, layout and motion tokens</summary>
              <dl className={styles.values}>
                {Object.entries(sizes)
                  .filter(([key]) => !key.startsWith('--space-'))
                  .map(([key, value]) => (
                    <div key={key}>
                      <dt>{key}</dt>
                      <dd>
                        {value}
                        {overrides[key] && (
                          <small>
                            {key === '--speed' ? 'Reduced motion' : 'Up to 42rem'} ({overrides[key]})
                          </small>
                        )}
                      </dd>
                    </div>
                  ))}
              </dl>
            </details>
          </section>
          <section id="components">
            <h2>Components</h2>
            <p>
              Try the <Link href="/style-guide/components">component guide</Link> for working examples, import paths and
              the proposed Wild Rose controls.
            </p>
            <div className={styles.demo}>
              <div>
                <h3>Directory headers</h3>
                <p>
                  Use PageHeader for the title and icon. Put SearchField across the row below it. Label the search,
                  announce the match count and give hunters a way to clear filters.
                </p>
                <Link href="/items">Browse items</Link>
              </div>
              <div>
                <h3>Choosing a control</h3>
                <p>
                  Use ChoiceGroup when the options fit side by side. For about six choices or fewer, or a sequence of
                  levels, use a native select. Use ItemPicker to search a longer list by name.
                </p>
                <Link href="/fort-rox-calculator">Try traps, cheese and fort levels</Link>
              </div>
            </div>
            <div className={styles.demo}>
              <div>
                <h3>Calculator results</h3>
                <p>
                  Put the two numbers a hunter needs first. Include the unit with each label. Keep the setup visible
                  while the estimate changes. Once a result exists, put its main figure and unit on the phone link and
                  announce that figure in one short sentence.
                </p>
                <code>CalculatorWorkspace / Metrics / CatchRateBadge</code>
              </div>
              <div>
                <p>
                  Use green for catch rates of 80% and above, amber from 40% to under 80%, and red below 40%. Always
                  show the number.
                </p>
                <p>
                  <a href="#palette">Try the pump and catch rates in both themes</a>
                </p>
              </div>
            </div>
            <div className={styles.demo}>
              <div>
                <h3>Choice group and odds</h3>
                <p>
                  Keep all the options visible when there are only a few. Change the Living Garden stage and the number
                  of hunts stays put.
                </p>
                <p>
                  Show the percentage beside each bar. Keep the measured sample separate from the number of hunts the
                  visitor wants to try.
                </p>
                <code>ChoiceGroup / BaitOdds</code>
              </div>
              <div className={styles.odds}>
                <h3>Bark Mouse</h3>
                <BaitComparison stages={stages} />
              </div>
            </div>
            <div className={styles.demo}>
              <div>
                <h3>Search</h3>
                <p>
                  Start with a real lookup. Give an exact mouse match its minluck and best bait. Escape should keep the
                  query.
                </p>
                <code>SearchExamples / SearchDialog</code>
              </div>
              <SearchExamples examples={['Glazy', 'CRE', 'minluck']} label="Try" className={styles.search} />
            </div>
            <div className={styles.demo}>
              <div>
                <h3>Actions</h3>
                <p>
                  Say what happens next. Use a text link for a second destination. Keep the gold button for the main
                  one.
                </p>
                <code>buttonVariants / Link</code>
              </div>
              <div className={styles.buttons}>
                <Link className={buttonVariants()} href="/minlucks">
                  Check your luck <ArrowRightIcon width={16} />
                </Link>
                <Link href="/mice/bark">View Bark Mouse</Link>
              </div>
            </div>
          </section>
          <section id="words">
            <h2>Writing &amp; data</h2>
            <p>
              Write like a hunter answering a friend. Keep the game’s spelling, including SUPER|brie+. Skip
              introductions, status dots and little labels above headings.
            </p>
            <dl className={styles.copy}>
              <div>
                <dt>Give a specific next step</dt>
                <dd>“Try 55 luck” tells a hunter what the button will change.</dd>
              </div>
              <div>
                <dt>Name the event</dt>
                <dd>“Chance to attract at least once” leaves room for a miss after the mouse arrives.</dd>
              </div>
              <div>
                <dt>Keep the evidence close</dt>
                <dd>
                  Include bait, stage, charm, sample and source when available. Label projections and show their
                  assumptions.
                </dd>
              </div>
              <div>
                <dt>Handle gaps honestly</dt>
                <dd>“No attraction data” leaves the rate unknown. A displayed 0% would make a different claim.</dd>
              </div>
              <div>
                <dt>Give a way back</dt>
                <dd>“No matching containers. Try a shorter name.” Keep the query editable.</dd>
              </div>
            </dl>
          </section>
          <section id="data-order">
            <h2>Data order</h2>
            <p>
              Keep the same fields in the same places when a hunter switches mice, locations or setups. Let the question
              determine which row comes first.
            </p>
            <dl className={styles.copy}>
              <div>
                <dt>
                  <Link href="/style-guide/components#cards">Cards and lists</Link>
                </dt>
                <dd>
                  Lead with the portrait and name. Add group, then subgroup, once. Put the comparison value at the
                  right. Browse by name A–Z, keep search in relevance order and follow the game’s order for regions and
                  stages.
                </dd>
              </div>
              <div>
                <dt>
                  <Link href="/style-guide/components#filters">Filters and subtabs</Link>
                </dt>
                <dd>
                  Use the same tab style for every directory. Put “All” first when available. Keep counts and icons
                  beside their labels. Keep search and independent filters when switching categories. Reset the subgroup
                  when its parent changes. Use links for pages, pressed buttons for filters and tabs for separate
                  panels.
                </dd>
              </div>
              <div>
                <dt>
                  <Link href="/style-guide/components#power-types">Power types</Link>
                </dt>
                <dd>
                  Use {POWER_TYPES.map(powerTypeLabel).join(', ')} in filters and ties. Show the icon with its name. Use
                  “Any” for all nine and “All but …” when one or two are missing.
                </dd>
              </div>
              <div>
                <dt>Mouse profiles</dt>
                <dd>
                  Read across from power type to effectiveness to minluck. Highest effectiveness first. Group only
                  identical pairs. Alchemist Mouse shows Hydro at 175% and 23 luck, then Physical and Tactical together
                  at 100% and 32 luck.
                </dd>
              </div>
              <div>
                <dt>
                  <Link href="/style-guide/components#minlucks">Minlucks</Link>
                </dt>
                <dd>
                  Group types by equal positive luck, lowest first. A location can show just the lowest group. With one
                  type selected, sort mice by luck, then name. A missing or zero entry in the mouse directory means no
                  listed threshold.
                </dd>
              </div>
              <div>
                <dt>
                  <Link href="/style-guide/components#stats">Rewards and traps</Link>
                </dt>
                <dd>
                  Show points, gold, wisdom. Rank the selected reward from high to low, then by name. Keep tied ranks
                  when filtering. For a trap, show type, power, luck, then attraction bonus.
                </dd>
              </div>
              <div>
                <dt>
                  <Link href="/style-guide/components#tables">Rates and evidence</Link>
                </dt>
                <dd>
                  Give location, stage, cheese and charm before the rate. Label the sample in hunts or catches. Sort by
                  the underlying value before rounding. Put unknowns last and keep measured zeroes visible.
                </dd>
              </div>
              <div>
                <dt>Alignment</dt>
                <dd>
                  Left-align names and right-align numbers with tabular digits. Keep units with values. On a phone, wrap
                  the name or move the whole comparison below it. Keep the same reading order.
                </dd>
              </div>
            </dl>
          </section>
          <section id="examples">
            <h2>Page examples</h2>
            <div className={styles.index}>
              {[
                { name: 'Home', href: '/', detail: 'Search, check timers and compare bait.' },
                { name: 'Bark Mouse', href: '/mice/bark', detail: 'Compare hunting locations and bait.' },
                { name: 'SUPER|brie+', href: '/items/super-brie-cheese', detail: 'Find sources and market prices.' },
                {
                  name: 'Seasonal Garden',
                  href: '/locations/seasonal-garden',
                  detail: 'Check the current season and its mice.',
                },
                {
                  name: 'Rank-up calculator',
                  href: '/rank-up-calculator',
                  detail: 'Estimate hunts to the next title.',
                },
                { name: 'Gnawnia', href: '/regions/gnawnia', detail: 'Browse hunting locations by region.' },
                { name: 'Mouse rankings', href: '/mice/rankings', detail: 'Rank mice by points, gold or wisdom.' },
                { name: 'Minlucks', href: '/minlucks', detail: 'Look up a mouse by name or group.' },
              ].map(({ name, href, detail }) => (
                <Link key={href} href={href}>
                  {name}
                  <span>{detail}</span>
                  <ArrowRightIcon width={18} />
                </Link>
              ))}
            </div>
          </section>
        </article>
      </div>
    </div>
  );
}
