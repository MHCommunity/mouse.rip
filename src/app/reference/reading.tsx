import { Link } from '@/components/site-link';
import { GameImage } from '@/components/game-image';
import { getAllGameItems, getAllMice, getCatchRateData, mouseSlug } from '@/lib/game-data';
import { itemImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { itemPath } from '@/lib/crafting';
import { formatNumber } from '@/utils';
import styles from './reference.module.css';

export function Mechanics() {
  return (
    <>
      <section className={styles.paper}>
        <h2>What happens on a hunt?</h2>
        <p>
          Suppose you attract a mouse on 90% of hunts and catch 80% of the mice that turn up. Over 100 hunts, expect
          about 90 visits, 72 catches and 18 escapes. The remaining 10 hunts have no visitor.
        </p>
        <p>
          <Link href="/catch-rate-estimator">Try a setup</Link> and pin it. Change one piece of gear to see which mice
          account for the difference.
        </p>
      </section>
      <div className={styles.split}>
        <section className={styles.paper}>
          <h2>Cheese and attraction</h2>
          <p>
            Cheese, location, stage and sometimes a charm determine the mix of mice. The estimator applies your
            attraction bonus to the chance of an empty hunt.
          </p>
          <p>
            With Gouda, a 20% attraction bonus turns two of those 10 empty hunts into visits on average. Your attraction
            rate rises from 90% to 92%.
          </p>
          <h3>Freshness</h3>
          <p>
            Freshness affects the chance that bait goes stale when you fail to attract a mouse. The estimator leaves
            cheese loss out of the catch calculation.
          </p>
          <Link href="/reference/cheese">Look up a cheese</Link>
        </section>
        <section className={styles.paper}>
          <h2>Power and luck</h2>
          <p>
            Effective power is trap power multiplied by the mouse’s effectiveness for that{' '}
            <Link href="/reference/power-types">power type</Link>. A 120% match turns 5,000 power into 6,000.
          </p>
          <p>The standard formula, capped at 100%:</p>
          <p className="overflow-x-auto rounded-md bg-(--wash) px-3 py-2 font-mono text-sm whitespace-nowrap">
            Catch rate = (E × P + 2 × ⌊min(E, 1.4) × L⌋²) ÷ (E × P + M)
          </p>
          <p>
            E is the effectiveness, P is trap power, L is trap luck and M is the mouse’s power. ⌊ ⌋ means round down.
          </p>
          <p>
            For example, a trap with 5,000 power and 20 luck at 100% effectiveness, against a mouse with 3,000 power:
            (5,000 + 2 × 20²) ÷ (5,000 + 3,000) = 5,800 ÷ 8,000 = 72.5%.
          </p>
          <h3>Minluck</h3>
          <p>
            Under the standard rules, once the luck part of the formula, 2 × ⌊min(E, 1.4) × L⌋², reaches the mouse’s
            power, you catch it every time it visits. Special encounters can change the rules.
          </p>
          <Link href="/minlucks">Check minluck by mouse</Link>
        </section>
      </div>
    </>
  );
}
const methods = [
  [
    'Catch rate estimator',
    'catch-rate-estimator',
    'The overall rate counts catches per encounter. The estimate per 100 hunts includes empty hunts. Gear effects, location bonuses and encounter rules can change the standard formula.',
  ],
  [
    'Best setup',
    'best-setup',
    'The calculator compares your setups against the same mix of mice. A trap with a higher catch rate can still catch fewer mice if it attracts fewer.',
  ],
  [
    'Fort Rox',
    'fort-rox-calculator',
    'Estimates each stage with your wall, upgrades, cheese and traps. Loot per catch comes from recorded drops. A bad streak can end a night early.',
  ],
  [
    'Furoma Rift',
    'furoma-rift-calculator',
    'Uses battery levels and catch rates to estimate a cycle. Enerchi and repair materials are averages across hunts.',
  ],
  [
    'Bristle Woods Rift',
    'bristle-woods-sand-calculator',
    'Uses the current chamber, sand and obelisk charge to estimate the hunts left. Actual drops and misses change that estimate.',
  ],
  [
    'Moussu Picchu',
    'moussu-picchu-calculator',
    'Combines phase catch rates with loot averages and the supplies you enter. Recalculate after a run if your stock differs.',
  ],
  [
    'Floating Islands',
    'floating-islands-calculator',
    'Loot estimates depend on your board. Enter a Warden or Paragon catch rate to override the estimate from your trap stats.',
  ],
  [
    'Queso pump',
    'queso-pump-calculator',
    'Hunt totals include pumping Bland Queso, gathering leaves and mining Nachore. Magic Essence doubles the cheese you craft per batch.',
  ],
  [
    'Essence calculator',
    'essence-calculator',
    'Three essences make one of the next tier. The calculator crafts as far as it can, up to Icuri, and shows what’s left at each tier.',
  ],
  [
    'Rank-up calculator',
    'rank-up-calculator',
    'The calculator subtracts your current wisdom from the amount needed for your target rank. Hunt estimates assume you earn the same wisdom per hunt.',
  ],
  [
    'Valour Rift floors',
    'valour-rift-floors',
    'Repeats the eight-floor sequence from the floor you enter. It does not estimate how many hunts it takes to climb.',
  ],
];
export function Methods() {
  const raw = getCatchRateData();
  const tracked = raw.populations.filter((row) => row[4] === 0 && row[5] > 0);
  return (
    <>
      <section className={styles.paper}>
        <h2>Where the numbers come from</h2>
        <p>
          Game records, shops and recipes come through <a href="https://api.mouse.rip/">api.mouse.rip</a>. The site
          checks for updates weekly. New items and price changes can take time to appear.
        </p>
        <p>
          <a href="https://www.mhct.win/">MHCT</a> records hunts that players submit. The estimator uses{' '}
          {formatNumber(tracked.length)} sets of MHCT attraction rates with hunt counts. The other{' '}
          {formatNumber(raw.populations.length - tracked.length)} sets come from{' '}
          <a href="https://tsitu.github.io/MH-Tools/cre.html">MH-Tools</a>. Some lack hunt counts. Special cases come
          from <a href="https://github.com/MHCommunity/mousehunt-improved">MouseHunt Improved</a>.
        </p>
        <p>
          Check the stage, bait and charm before comparing rates. Ten hunts without a drop tell you less than 10,000. A
          missing record means we have no sample. Drop chance is the share of catches that yielded the item. The average
          per catch also accounts for how many you got.
        </p>
        <Link href="/reference/mechanics">How catch rates work</Link>
      </section>
      <h2>Calculator assumptions</h2>
      <div className={styles.grid}>
        {methods.map(([name, slug, text]) => (
          <section key={slug} className={styles.paper}>
            <h3>
              <Link href={'/' + slug}>{name}</Link>
            </h3>
            <p>{text}</p>
          </section>
        ))}
      </div>
    </>
  );
}
// Checked against archived news posts: the 2010 Halloween card (post 33), Year of the Rat (427) and the 2024 Spring
// Egg Hunt (828). Not yet checked in game: news posts 884, 988 and 1000, and the day-level dates in the 2025 and 2026
// cards (March 3–24, March 17, January 6, January 13). See TODO.md, item 147.
const events = [
  [
    '18th Birthday',
    'March 3–24, 2026',
    'The factory stopped dropping repair parts on March 17. Hunters had another week to spend their tokens.',
    'factory_technician',
    'birthday_chocolate_pistachio_cake_base',
    1000,
  ],
  [
    'Great Winter Hunt',
    'December 2025 – January 2026',
    'The Frost King retreated on January 6. Hunters could still send out Snow Golems until January 13.',
    'winter_boss_2022',
    'compressed_cinnamon_coal_stat_item',
    988,
  ],
  [
    'Halloween',
    'October 2024',
    'Hunters returned to Gloomy Greenwood. The Cursed Skull Trio journal theme was one of the new collectibles.',
    'tricky_witch',
    'halloween_2024_journal_theme_collectible',
    884,
  ],
  [
    'Spring Egg Hunt',
    'March 2024',
    'Eggstra Fondue took over the role of Eggstra Charms. Event mice visited on bonus hunts.',
    'spring_mouse_2',
    'fondue_fuel_stat_item',
    828,
  ],
  [
    'Year of the Rat',
    'January 2020',
    'Hunters lit candles to raise the Rat Lunar Lantern and multiply loot. The event ended on January 28.',
    'costumed_rat',
    'lny_2020_lantern_stat_item',
    427,
  ],
  [
    'Halloween Trick AND Treat',
    'October 2010',
    'Hunters collected a seed from the Gourdborg to build a limited edition trap.',
    'gordborg',
    'pumpkin_pummeler_weapon',
    33,
  ],
] as const;
export function Events() {
  return (
    <>
      <p>
        Selected events from the <a href="https://www.mousehuntgame.com/news.php">game announcements</a> and the{' '}
        <a href="https://mousehunt.fandom.com/wiki/Timeline">community timeline</a>. Dates include shop time where
        listed. <Link href="/event-countdown">Check the current event</Link>.
      </p>
      <div className={styles.grid}>
        {events.map(([name, date, note, mouse, item, id]) => {
          const reward = getAllGameItems().find((i) => i.type === item);
          const visitor = getAllMice().find((m) => m.type === mouse);
          return (
            <section className={styles.paper} key={date}>
              <h2>{name}</h2>
              <a href={'https://www.mousehuntgame.com/newspost.php?news_post_id=' + id}>{date}</a>
              <p>{note}</p>
              {name === 'Spring Egg Hunt' && <Link href="/reference/spring-egg-hunt">Find an egg</Link>}
              {visitor && (
                <Link className="flex items-center gap-2" href={'/mice/' + mouseSlug(mouse)}>
                  <GameImage src={mouseImageUrl(mouse)} width={42} height={42} />
                  {visitor.name}
                </Link>
              )}
              {reward && (
                <Link className="flex items-center gap-2" href={itemPath(item)}>
                  <GameImage src={itemImageUrl(item, 'large')} width={42} height={42} />
                  {reward.name}
                </Link>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
