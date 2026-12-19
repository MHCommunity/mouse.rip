import { Link } from '@/components/site-link';
import styles from './reference.module.css';

export function Mechanics() {
  return (
    <>
      <section className={styles.paper}>
        <h2>What happens on a hunt?</h2>
        <p>
          Suppose you attract a mouse on 90% of hunts and catch 80% of the mice that turn up. Over 100 hunts, expect
          about 90 visits, 72 catches, and 18 escapes. The remaining 10 hunts have no visitor.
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
            Cheese, location, stage, and sometimes a charm determine the mix of mice. The estimator applies your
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
          <Link href="/items/type/bait">Look up a cheese</Link>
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
            E is the effectiveness, P is trap power, L is trap luck, and M is the mouse’s power. ⌊ ⌋ means round down.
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
