import 'server-only';
import { LOCATION_ALIASES } from '@/lib/map-plan';
import { classificationName } from '@/lib/item-classifications';
import { springEggs } from '@/lib/spring-eggs';
import { SourceLink } from '@/components/source-link';
import { archiveSightings, pastSources } from '@/lib/past-sources';
import { historicalSources } from '@/lib/item-records';
import { locations, shopLink, getItemSources, partText } from '@/lib/item-sources';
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
  mouseSlug,
} from '@/lib/game-data';
import { getTitles } from '@/lib/site-data';
import { itemPath } from '@/lib/crafting';
import { itemImageUrl, mouseImageUrl, locationImageUrl, titleImageUrl, mouseGroupImageUrl } from '@/lib/image-urls';
import { formatCount, formatNumber, cleanDescription } from '@/utils';
import { isWeakTo, type PowerType } from '@/lib/power-types';
import { powerPages } from '@/lib/reference';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { Directory, type Entry } from './directory';
import { PAGE_SIZE, cheeseEntries, currencyEntries, recipeLinks, sellers, sources } from './directory-data';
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
            name: partText([part]),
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
        image: mouseImageUrl(m.type),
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
  const entries = currencyEntries();
  return (
    <Directory
      label="currencies, shops, or purchases"
      entries={entries.slice(0, PAGE_SIZE)}
      rest={{ file: 'reference-currencies.json', total: entries.length }}
    />
  );
}

export function Cheese() {
  const entries = cheeseEntries();
  return (
    <>
      <Directory
        label="cheese, mice, or locations"
        entries={entries.slice(0, PAGE_SIZE)}
        rest={{ file: 'reference-cheese.json', total: entries.length }}
      />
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
    ['CRE', 'Catch rate estimator', 'Estimates catches for your chosen location, cheese, and gear.'],
    ['FTA', 'Failure to attract', 'A hunt where no mouse visits your trap.'],
    ['FTC', 'Failure to catch', 'A mouse visits your trap and escapes.'],
    ['Minluck', 'Minimum luck', 'The luck threshold for a guaranteed catch on an encounter in the standard model.'],
    ['LGS', 'Lucky Golden Shield', 'Adds 7 luck to your setup.'],
    ['MHCT', 'MouseHunt Community Tools', 'Hunt records contributed by players.'],
    ['MHI', 'MouseHunt Improved', 'A browser extension for MouseHunt.'],
    ['LE', 'Limited edition', 'Equipment or items released for a limited time.'],
    ['SB+', 'SUPER|brie+', 'A cheese hunters also use in trades.'],
    ['BWR', 'Bristle Woods Rift', 'The rift with the Acolyte Chamber.'],
    ['FI', 'Floating Islands', 'The region with island tiles, wardens, and paragons.'],
    ['FRift', 'Furoma Rift', 'The rift where batteries power your trap.'],
    ['GWH', 'Great Winter Hunt', 'A seasonal winter event.'],
    ['MoPi', 'Moussu Picchu', 'The mountain where hunters build up wind and rain.'],
    ['VRift', 'Valour Rift', 'The rift with the Tower of Valour.'],
  ];
  const entries: Entry[] = terms.map(([name, text, detail]) => ({ name, text, detail, group: 'Hunting terms' }));
  // The alias list also feeds search, where a word such as "charm" or "funnel" is a tag on several items. A nickname
  // names one item, or two at most, so anything more widely shared is left out here.
  const uses = new Map<string, number>();
  for (const aliases of Object.values(abbreviations)) {
    for (const alias of aliases) uses.set(alias, (uses.get(alias) ?? 0) + 1);
  }
  for (const [type, all] of Object.entries(abbreviations)) {
    const aliases = all.filter((alias) => (uses.get(alias) ?? 0) <= 2);
    const item = getAllGameItems().find((i) => i.type === type);
    if (item && aliases.length > 0)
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
