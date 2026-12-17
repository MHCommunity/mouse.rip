import { pastMapSource } from '../src/lib/item-records';
import { pastSources } from '../src/lib/past-sources';
import { springEggs } from '../src/lib/spring-eggs';

const eventTags = new Set([
  'great_winter_hunt',
  'mousehunt_birthday',
  'lunar_new_year',
  'halloween',
  'halloween_event_location',
  'new_year',
  'valentines',
  'spring_hunt',
]);
const eventShops = new Set([
  'winter_hunt_grove',
  'winter_hunt_workshop',
  'winter_hunt_fortress',
  'winter_hunt_sky_raid',
  'super_brie_factory',
  'halloween_event_location',
]);

// An item's release and its source are separate. A limited edition can also be seasonal.
// Only classify permanent stock from the regular location catalog, never from a missing event tag.
export function availabilityIndex(items, shops, locations, maps) {
  const regular = new Set(locations.map((l) => l.name));
  const goods = new Set();
  const seasonalGoods = new Set();
  for (const shop of shops) {
    const set = eventShops.has(shop.id)
      ? seasonalGoods
      : regular.has(shop.name) && shop.id !== 'ronzas_traveling_shoppe'
        ? goods
        : null;
    for (const item of shop.items) set?.add(item.type);
  }
  const currentChests = new Set(maps.flatMap((m) => m.chests.map((c) => c.type)));
  const results = { permanent: [], seasonal: [], limited: [], retired: [] };
  for (const item of items) {
    const { id, type, tags } = item;
    const seasonal =
      (seasonalGoods.has(type) && !goods.has(type)) ||
      tags?.some((t) => eventTags.has(t)) ||
      springEggs.has(type) ||
      pastSources.get(type)?.seasonal;
    // Known closed editions as of the December 2026 catalog. A missing
    // current map by itself never retires a chest.
    const year = Number(item.name.match(/^(20\d\d) /)?.[1]);
    const season = Number(item.name.match(/\(Season (\d+)\)$/)?.[1]);
    const oldMap = !currentChests.has(type) && (year < 2026 || season <= 9) && pastMapSource(item);
    const vintage = tags?.includes('vintage') && item.description?.includes('vintage crafting item');
    if (item.is_limited_edition) results.limited.push(id);
    if (seasonal) results.seasonal.push(id);
    if ((oldMap || vintage) && !goods.has(type) && !seasonalGoods.has(type)) results.retired.push(id);
    else if (goods.has(type) && !seasonal && !item.is_limited_edition && !tags?.includes('vintage'))
      results.permanent.push(id);
  }
  return results;
}
