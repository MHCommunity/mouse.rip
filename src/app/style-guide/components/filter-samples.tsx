import { getToolDirectory } from '@/app/tools/directory-data';
import { UserscriptTagBar } from '@/components/userscript-tag-bar';
import { Link } from '@/components/site-link';
import { getAllGameItems, getAllMice } from '@/lib/game-data';
import { getResourcesByCategory } from '@/lib/site-data';
import { itemSubgroup } from '@/lib/item-classifications';
import { POWER_TYPES, isWeakTo, minluckFor } from '@/lib/power-types';
import { FilterComparison, ItemSample, PowerSample, ToolSample } from './filter-controls';
import styles from './filter-samples.module.css';

// Pass counts to the examples. Opening the guide should never download either search index.
function inventory(tradableOnly: boolean) {
  const counts: Record<string, number> = {};
  const groups: Record<string, Record<string, number>> = {};
  for (const item of getAllGameItems()) {
    if (tradableOnly && !item.is_tradable) continue;
    const type = item.classification || 'other';
    counts[type] = (counts[type] ?? 0) + 1;
    const sub = itemSubgroup(item);
    if (sub) {
      const row = (groups[type] ??= {});
      row[sub] = (row[sub] ?? 0) + 1;
    }
  }
  return { counts, groups };
}

export function FilterSamples() {
  const { items, groups } = getToolDirectory();
  const mice = getAllMice();
  const weak = Object.fromEntries(
    POWER_TYPES.map((power) => [power, mice.filter((m) => isWeakTo(m.effectivenesses, power)).length]),
  );
  const minlucks = Object.fromEntries(
    POWER_TYPES.map((power) => [power, mice.filter((m) => minluckFor(m.minlucks, power) !== null).length]),
  );
  return (
    <FilterComparison>
      <div className={styles.samples}>
        <div>
          <h3>
            <Link href="/tools">Tools</Link>
          </h3>
          <p>Choose one category. “All tools” keeps the search and removes the category.</p>
          <ToolSample groups={groups} tools={items.map(({ name, group }) => ({ name, group }))} />
        </div>
        <div>
          <h3>
            <Link href="/userscripts">Userscripts</Link>
          </h3>
          <p>Each tag opens its own page. A script can appear under more than one tag.</p>
          <UserscriptTagBar scripts={getResourcesByCategory('userscript')} current="ui" />
        </div>
        <div>
          <h3>
            <Link href="/items">Items</Link>
          </h3>
          <p>Choose a type, then a group. Changing type clears the group and keeps “Tradable only”.</p>
          <ItemSample all={inventory(false)} tradable={inventory(true)} />
        </div>
        <div>
          <h3>
            <Link href="/mice">Mice</Link>
          </h3>
          <p>Select a weakness. Press the same power type again to see all mice.</p>
          <PowerSample counts={weak} total={mice.length} />
        </div>
        <div>
          <h3>
            <Link href="/minlucks">Minlucks</Link>
          </h3>
          <p>Choose a power type to compare luck thresholds, or show all types.</p>
          <PowerSample counts={minlucks} total={mice.length} minlucks />
        </div>
      </div>
    </FilterComparison>
  );
}
