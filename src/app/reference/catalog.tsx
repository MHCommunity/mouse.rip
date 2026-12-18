import 'server-only';
import { LOCATION_ALIASES } from '@/lib/map-plan';
import { classificationName } from '@/lib/item-classifications';
import { springEggs } from '@/lib/spring-eggs';
import { SourceLink } from '@/components/source-link';
import { baitNotes } from '@/lib/bait-notes';
import { cheeseHunts } from '@/lib/cheese-hunts';
import { archiveSightings, pastSources } from '@/lib/past-sources';
import { historicalSources } from '@/lib/item-records';
import { locations, shopLink, getItemSources, partText, listings } from '@/lib/item-sources';
import { recipes } from '@/lib/item-sources';
import abbreviations from '@/data/generated/item-abbreviations.json';
import {
  getMiceForRegionName,
  getAllMice,
  getAllMiceGroups,
  getAllGameItems,
  getItemDrops,
  getConvertiblesContaining,
  getCatchRateData,
  itemSlugForId,
  mouseSlug,
} from '@/lib/game-data';
import { getTitles } from '@/lib/site-data';
import { type Part, itemPath } from '@/lib/crafting';
import { itemImageUrl, mouseImageUrl, locationImageUrl, titleImageUrl, mouseGroupImageUrl } from '@/lib/image-urls';
import { formatCount, formatNumber, cleanDescription } from '@/utils';
import { isWeakTo, type PowerType } from '@/lib/power-types';
import { powerPages } from '@/lib/reference';
import { isEventLocation } from '@/lib/event-locations';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { Directory, type Entry } from './directory';
import styles from './reference.module.css';

export function Hammer() {
  const entries = getAllGameItems()
    .flatMap((item) => {
      const { parts, discards } = getItemSources(item.type);
      if (!parts.length && !discards) return [];
      return [
        {
          name: item.name,
          href: itemPath(item.type) + '#uses',
          group: classificationName(item.classification),
          image: itemImageUrl(item.type),
          text: discards ? 'Smashing discards this item. You get no parts.' : undefined,
          links: parts.map((part) => ({
            name: formatNumber(part.quantity) + ' × ' + part.name,
            href: itemPath(part.type) + '#obtain',
          })),
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <Directory entries={entries} label="items or parts" by="categories" inlineLinks />
      <p>
        <Link href="/reference/crafting">Check what you can craft with the parts</Link>
      </p>
    </>
  );
}

export function SpringEggs() {
  const entries: Entry[] = getAllGameItems()
    .flatMap((item) => {
      const egg = springEggs.get(item.type);
      if (!egg) return [];
      const { mouse, instruction, areas, year } = egg;
      return [
        {
          name: item.name,
          href: itemPath(item.type),
          image: itemImageUrl(item.type),
          group: mouse ? 'Mouse' : instruction ? 'Special requirement' : 'Location',
          text: instruction,
          detail: year ? 'Recorded in ' + year : undefined,
          links: [
            ...(mouse ? [{ name: mouse.name, href: '/mice/' + mouseSlug(mouse.type) }] : []),
            ...areas.map((name) => ({ name, href: shopLink(LOCATION_ALIASES[name] ?? name) })),
          ],
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <Directory entries={entries} label="eggs" by="sources" inlineLinks />
      <p>
        Each location had at least five catches with that egg in the year shown. We name a mouse only when every catch
        in the <SourceLink source="mhct" /> records points to it. Requirements can change each spring.
      </p>
    </>
  );
}

// Ship one short acquisition hint per ingredient. Prices, rates and alternative
// routes stay on the linked item page.
export function craftingRecipes() {
  const items = new Map(getAllGameItems().map((i) => [i.type, i]));
  function source(type: string) {
    const item = items.get(type);
    if (!item) return;
    const { shops, store, smashedFrom, recipes: made, madeWithPotion } = getItemSources(type);
    if (shops.length) return 'Shop in ' + shops[0].shop;
    if (getItemDrops(item.id).length) return 'Hunting drops';
    if (smashedFrom.length) return 'Smash ' + smashedFrom[0].name;
    if (madeWithPotion.length) return 'Use ' + madeWithPotion[0].potion.name;
    if (made.length) return 'Crafting recipe';
    if (getConvertiblesContaining(item.id).length) return 'Chests and packs';
    if (store.length) return 'MouseHunt Store';
    if (item.obtain_hint || historicalSources[type] || pastSources.has(type) || archiveSightings.has(type))
      return 'How to get it';
  }
  return recipes.map((recipe) => ({
    ...recipe,
    ingredients: recipe.ingredients.map((part) => ({ ...part, source: source(part.type) })),
  }));
}

function sellers(type: string) {
  const { shops, store } = getItemSources(type);
  return [
    ...shops.map((row) => ({
      name: row.shop + ' — ' + row.price + row.requirement,
      href: shopLink(row.shop),
    })),
    ...store.map((row) => ({ name: 'MouseHunt Store listing (paid) — ' + row.name, href: itemPath(type) + '#obtain' })),
  ];
}
function recipeLinks(type: string) {
  const { recipes, madeWithPotion, smashedFrom } = getItemSources(type);
  const potionLinks = [
    ...new Map(
      madeWithPotion.map(({ potion }) => [
        potion.type,
        { name: 'Use ' + potion.name, href: itemPath(potion.type) + '#uses' },
      ]),
    ).values(),
  ];
  return [
    ...potionLinks,
    ...smashedFrom.map((row) => ({
      name: 'Smash ' + row.name + ' for ' + formatNumber(row.quantity),
      href: itemPath(row.type) + '#uses',
    })),
    ...recipes.map((recipe) => ({
      name: 'Craft ' + recipe.quantity + ' with ' + partText(recipe.ingredients),
      href: '/reference/crafting?item=' + recipe.type,
    })),
  ];
}
function sources(id: number) {
  const drops = getItemDrops(id)
    .slice(0, 4)
    .map((item) => ({
      name: item.mouse_name + ' in ' + item.locations.slice(0, 2).join(' or '),
      href: '/mice/' + item.mouse_slug,
    }));
  const contents = getConvertiblesContaining(id)
    .slice(0, 3)
    .map((item) => ({
      name: 'Open ' + item.name,
      href: item.id && itemSlugForId(item.id) ? '/items/' + itemSlugForId(item.id) : undefined,
    }));
  return [...drops, ...contents];
}
/** One line on the usual way to get an item: "Sold in 42 shops for 600 gold", "Crafted from …", "Dropped by 3 mice". */
function obtainSummary(type: string, id?: number): string | undefined {
  const { shops, recipes, madeWithPotion, smashedFrom, store } = getItemSources(type);
  // getItemSources keeps event shops only when no year-round shop sells it. Even then, a recipe or a drop is
  // the better answer, so an event shop is the last resort.
  const eventOnly = shops.length > 0 && shops.every((row) => isEventLocation(row.shop));
  if (shops.length && !eventOnly) {
    const prices = new Map<string, number>();
    for (const row of shops) prices.set(row.price, (prices.get(row.price) ?? 0) + 1);
    const [common] = [...prices.entries()].sort((a, b) => b[1] - a[1]);
    if (shops.length === 1) return 'Sold in ' + shops[0].shop + ' for ' + shops[0].price;
    return (
      'Sold in ' +
      formatCount(shops.length, 'shop') +
      (prices.size === 1 ? ' for ' + common[0] : ', most for ' + common[0])
    );
  }
  if (recipes.length) return 'Crafted from ' + partText(recipes[0].ingredients);
  const drops = id === undefined ? [] : getItemDrops(id);
  if (drops.length) return 'Dropped by ' + formatCount(drops.length, 'mouse', 'mice');
  const chests = id === undefined ? [] : getConvertiblesContaining(id);
  if (chests.length)
    return chests.length === 1
      ? 'Found in ' + chests[0].name
      : 'Found in ' + formatCount(chests.length, 'chest or pack', 'chests and packs');
  if (madeWithPotion.length) return 'Made with ' + madeWithPotion[0].potion.name;
  if (smashedFrom.length) return 'Smash ' + smashedFrom[0].name;
  if (store.length) return 'MouseHunt Store (paid)';
  if (eventOnly) return 'Sold in ' + shops[0].shop + ' during its event';
}

export function Traps({ power }: { power?: string }) {
  const titles = getTitles();
  const byTitle = new Map(titles.map((title) => [title.id, title]));
  const entries: Entry[] = getAllGameItems()
    .flatMap((item) => {
      const stats = item.has_stats;
      if (!stats || !['weapon', 'base'].includes(item.classification) || (power && stats.power_type !== power))
        return [];
      const title = byTitle.get(stats.min_title ?? '');
      const shops = sellers(item.type);
      const craft = recipeLinks(item.type);
      const powerBonus =
        stats.power_bonus && stats.power_bonus_formatted ? '+' + stats.power_bonus_formatted : undefined;
      const text = stats.min_points ? 'Requires ' + formatNumber(stats.min_points) + ' points' : undefined;
      const detail =
        shops[0]?.name ??
        craft[0]?.name ??
        (item.is_limited_edition
          ? 'Limited edition'
          : item.obtain_hint
            ? cleanDescription(item.obtain_hint)
            : historicalSources[item.type]);
      const links = [
        { name: 'Try in the estimator', href: '/catch-rate-estimator?' + item.classification + '=' + item.type },
        ...shops,
        ...craft,
        ...sources(item.id),
      ];
      return [
        {
          name: item.name,
          href: itemPath(item.type),
          image: itemImageUrl(item.type),
          type: stats.power_type || 'base',
          group: title?.name ?? 'Rank unlisted',
          limited: !!item.is_limited_edition,
          stats: { power: stats.power ?? 0, luck: stats.luck ?? 0, powerBonus },
          search: [stats.power_formatted, 'power', stats.luck ?? 0, 'luck', powerBonus].join(' '),
          text,
          detail,
          more: 'Sources and catch rates',
          links,
          rank: title?.order ?? 100,
        },
      ];
    })
    .sort((a, b) => a.rank - b.rank || a.stats.power - b.stats.power);
  return (
    <Directory
      entries={entries}
      label={power ? 'traps' : 'weapons and bases'}
      noun={power ? 'traps' : 'weapons and bases'}
      by="ranks"
      ranks={titles.map(({ name, order }) => ({ name, order }))}
      groupImages={Object.fromEntries(titles.map(({ id, name }) => [name, titleImageUrl(id)]))}
      types={!power}
    />
  );
}

export function PowerIndex() {
  const mice = getAllMice();
  return (
    <div className={styles.grid}>
      {powerPages.map((power) => {
        const count = mice.filter((m) => isWeakTo(m.effectivenesses, power.slug)).length;
        return (
          <Link className={styles.tile} href={power.href} key={power.slug}>
            <GameImage src={power.image} width={52} height={52} />
            <span>
              <strong>{power.name}</strong>
              <small>Top match for {formatCount(count, 'mouse', 'mice')}</small>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
export function PowerDetails({ type }: { type: PowerType }) {
  const mice = getAllMice().filter((mouse) => isWeakTo(mouse.effectivenesses, type));
  const entries = mice
    .map((m) => {
      const min = m.minlucks?.[type];
      return {
        name: m.name,
        href: '/mice/' + mouseSlug(m.type),
        image: mouseImageUrl(m.type, 'square'),
        text: formatNumber(m.effectivenesses?.[type] ?? 0) + '% effectiveness' + (min ? ', ' + min + ' minluck' : ''),
        group: m.group,
        pct: m.effectivenesses?.[type] ?? 0,
      };
    })
    .sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name));
  const matching = new Set(mice.map((mouse) => mouse.id));
  const places = getCatchRateData()
    .locations.map((location) => {
      const count = getMiceForRegionName(location.name).filter((m) => matching.has(m.id)).length;
      return { ...location, count, href: shopLink(location.name) };
    })
    .filter((place) => place.count && place.href)
    .sort((a, b) => b.count - a.count);
  return (
    <>
      <section>
        <h2>Where to hunt</h2>
        <p className="my-3">
          Locations with the most mice that share this top power type. A tie counts for each matching type.
        </p>
        <div className={styles.grid}>
          {places.slice(0, 6).map((place) => (
            <Link href={place.href!} className={styles.tile} key={place.id}>
              <GameImage width={42} height={42} src={locationImageUrl(locations.get(place.name)!)} />
              <span>
                <strong>{place.name}</strong>
                <small>{formatCount(place.count, 'matching mouse', 'matching mice')}</small>
              </span>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3">Mice by effectiveness</h2>
        <Directory
          label="mice"
          entries={entries}
          by="groups"
          groupImages={Object.fromEntries(getAllMiceGroups().map(({ id, name }) => [name, mouseGroupImageUrl(id)]))}
        />
      </section>
      <section>
        <h2 className="mb-3">Weapons by rank</h2>
        <Traps power={type} />
      </section>
    </>
  );
}

export function Currencies() {
  const costs = new Map<string, Part>();
  for (const listing of listings) for (const part of listing.item_costs) costs.set(part.type, part);
  const entries = [...costs.values()]
    .map((part) => {
      const trades = listings.filter((item) => item.item_costs.some((cost) => cost.type === part.type));
      const shops = [...new Set(trades.map((row) => row.shop))];
      const item = getAllGameItems().find((i) => i.type === part.type);
      const earn = [...(item ? sources(item.id) : []), ...recipeLinks(part.type), ...sellers(part.type)];
      return {
        name: part.name,
        href: item ? itemPath(part.type) : undefined,
        image: item ? itemImageUrl(part.type) : undefined,
        text:
          (item && obtainSummary(part.type, item.id)) ??
          (item?.obtain_hint ? cleanDescription(item.obtain_hint) : earn.length ? earn[0].name : 'No recorded source.'),
        detail:
          'Spend in ' +
          shops.slice(0, 2).join(' or ') +
          (shops.length > 2 ? ' and ' + formatCount(shops.length - 2, 'more location') : ''),
        more: 'Sources and trades (' + trades.length + ')',
        sections: [
          { title: 'Where to get it', links: earn },
          {
            title: 'What it buys',
            links: trades.map((row) => ({
              name: row.shop + ' — ' + row.name + ' for ' + row.price + row.requirement,
              href: itemSlugForId(row.id) ? itemPath(row.type) : undefined,
            })),
          },
        ],
        count: trades.length,
      };
    })
    .sort((a, b) => b.count - a.count);
  return <Directory label="currencies, shops or purchases" entries={entries} />;
}

export function Cheese() {
  const entries = getAllGameItems()
    .filter((item) => item.classification === 'bait')
    .map((item) => {
      const hunts = cheeseHunts(item.type).map(({ name, href, mice }) => ({
        name: name + ' — ' + mice.join(', '),
        href,
      }));
      const obtain = [...recipeLinks(item.type), ...sellers(item.type), ...sources(item.id)];
      return {
        name: item.name,
        href: itemPath(item.type),
        image: itemImageUrl(item.type),
        text:
          obtainSummary(item.type, item.id) ??
          (item.obtain_hint ? cleanDescription(item.obtain_hint) : historicalSources[item.type]) ??
          'No shop, recipe or drop recorded.',
        detail: hunts.length
          ? 'Hunted in ' + formatCount(hunts.length, 'location')
          : (baitNotes[item.type] ?? 'No attraction sample.'),
        more: 'Sources and mice',
        sections: [
          { title: 'Where to get it', links: obtain },
          { title: 'Where to hunt with it', links: hunts },
        ],
        count: hunts.length,
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return (
    <>
      <Directory label="cheese, mice or locations" entries={entries} />
      <p className="text-sm text-(--muted)">
        Mouse lists combine all stages and charms. Open a location to check a specific setup.
      </p>
    </>
  );
}
export function Glossary() {
  const terms = [
    [
      'AR',
      'Attraction rate',
      'How often a hunt attracts a mouse. In a mouse list it means how often that particular mouse visits.',
    ],
    ['CR', 'Catch rate', 'The share of encounters that end in a catch.'],
    ['CRE', 'Catch rate estimator', 'Estimates catches for your chosen location, cheese and gear.'],
    ['FTA', 'Failure to attract', 'A hunt where no mouse visits your trap.'],
    ['FTC', 'Failure to catch', 'A mouse visits your trap and escapes.'],
    ['Minluck', 'Minimum luck', 'The luck threshold for a guaranteed catch on an encounter in the standard model.'],
    ['GS', 'Golden Shield', 'Adds seven luck to your setup.'],
    ['MHCT', 'MouseHunt Community Tools', 'Hunt records contributed by players.'],
    ['MHI', 'MouseHunt Improved', 'A browser extension for MouseHunt.'],
    ['LE', 'Limited edition', 'Equipment or items released for a limited time.'],
    ['SB+', 'SUPER|brie+', 'A cheese hunters also use in trades.'],
    ['BWR', 'Bristle Woods Rift', 'The rift with the Acolyte Chamber.'],
    ['FI', 'Floating Islands', 'The region with island tiles, wardens and paragons.'],
    ['FRift', 'Furoma Rift', 'The rift where batteries power your trap.'],
    ['GWH', 'Great Winter Hunt', 'A seasonal winter event.'],
    ['MoPi', 'Moussu Picchu', 'The mountain where hunters build up wind and rain.'],
    ['VRift', 'Valour Rift', 'The rift with the Tower of Valour.'],
  ];
  const entries: Entry[] = terms.map(([name, text, detail]) => ({ name, text, detail, group: 'Hunting terms' }));
  for (const [type, aliases] of Object.entries(abbreviations)) {
    const item = getAllGameItems().find((i) => i.type === type);
    if (item)
      entries.push({
        name: aliases.join(', '),
        text: item.name,
        href: itemPath(type),
        image: itemImageUrl(type),
        group: 'Item nicknames',
      });
  }
  entries.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  return <Directory label="terms and abbreviations" noun="terms" by="categories" entries={entries} hideGroups />;
}
