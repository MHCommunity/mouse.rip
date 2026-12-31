// Lists the items whose page has no way to get them, by the item page's own rules. Read-only.
// Bait is listed too: its page shows "No verified source for this cheese" instead of the "How to get it" note.
import { adventure, titleAchievement } from '../src/lib/adventures';
import { getAllGameItems, getConvertiblesContaining, getItemDrops } from '../src/lib/game-data';
import { itemDetails } from '../src/lib/item-details';
import { historicalSources, pastMapSource } from '../src/lib/item-records';
import { getItemSources } from '../src/lib/item-sources';
import { archiveSightings, pastSources } from '../src/lib/past-sources';
import { researchEnvelopes, researchQuests } from '../src/lib/research-assignments';
import { springEggs } from '../src/lib/spring-eggs';
import type { GameItem } from '../src/types';

export function itemsWithoutSource(): GameItem[] {
  return getAllGameItems().filter((item) => {
    const { mapRelations } = itemDetails(item);
    const sources = getItemSources(item.type);
    const obtainHint =
      item.obtain_hint || historicalSources[item.type] || (!mapRelations.length ? pastMapSource(item) : undefined);
    const canObtain = Boolean(
      pastSources.has(item.type) ||
      archiveSightings.has(item.type) ||
      obtainHint ||
      item.type === 'library_point_collectible' ||
      researchQuests.has(item.type) ||
      researchEnvelopes.get(item.type)?.points !== undefined ||
      getItemDrops(item.id).length ||
      getConvertiblesContaining(item.id).length ||
      sources.shops.length ||
      sources.recipes.length ||
      sources.store.length ||
      sources.madeWithPotion.length ||
      sources.smashedFrom.length,
    );
    if (item.classification === 'bait') return !canObtain;
    return (
      !canObtain && !mapRelations.length && !adventure(item) && !titleAchievement(item) && !springEggs.has(item.type)
    );
  });
}

if (import.meta.main) {
  const groups = Object.groupBy(itemsWithoutSource(), (item) => item.classification);
  const order = Object.entries(groups).sort(([, a], [, b]) => b!.length - a!.length);
  const json = process.argv.includes('--json');
  if (json) {
    const out = Object.fromEntries(
      order.map(([name, items]) => [
        name,
        items!.map((i) => ({ type: i.type, name: i.name, id: i.id, tradable: Boolean(i.is_tradable) })),
      ]),
    );
    console.log(JSON.stringify(out, null, 2));
  } else {
    for (const [name, items] of order) {
      console.log(`\n## ${name} (${items!.length})`);
      for (const item of items!) console.log(`- ${item.name} (${item.type})`);
    }
    console.log('\nTotal: ' + order.reduce((n, [, items]) => n + items!.length, 0));
  }
}
