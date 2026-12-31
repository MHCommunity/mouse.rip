import 'server-only';
import { LOCATION_ALIASES } from '@/lib/map-plan';
import { classificationName } from '@/lib/item-classifications';
import { springEggs } from '@/lib/spring-eggs';
import { SourceLink } from '@/components/source-link';
import { archiveSightings, pastSources } from '@/lib/past-sources';
import { historicalSources } from '@/lib/item-records';
import { locations, shopLink, getItemSources, partText } from '@/lib/item-sources';
import { recipes } from '@/lib/item-sources';
import { getAllMiceGroups, getAllGameItems, getItemDrops, getConvertiblesContaining, mouseSlug } from '@/lib/game-data';
import { getTitles } from '@/lib/site-data';
import { itemPath } from '@/lib/crafting';
import { itemImageUrl, locationImageUrl, titleImageUrl, mouseGroupImageUrl } from '@/lib/image-urls';
import { formatCount } from '@/utils';
import { type PowerType } from '@/lib/power-types';
import { powerPages } from '@/lib/reference';
import { powerTypeMice, powerTypeMouseCount, powerTypePlaces, trapEntries } from '@/lib/reference-entries';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { Directory, type Entry } from './directory';
import { PAGE_SIZE, currencyEntries, glossaryEntries } from './directory-data';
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
      const { mouse, instruction, areas } = egg;
      return [
        {
          name: item.name,
          href: itemPath(item.type),
          image: itemImageUrl(item.type),
          group: mouse ? 'Mouse' : instruction ? 'Special requirement' : 'Location',
          text: instruction,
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
        We list locations where hunters found the egg at least five times in one season. We name a mouse only when every
        catch in the <SourceLink source="mhct" /> records points to it. Requirements can change each spring.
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
  const entries = trapEntries(power);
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
  return (
    <div className={styles.grid}>
      {powerPages.map((power) => {
        const count = powerTypeMouseCount(power.slug);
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
  const entries = powerTypeMice(type);
  const places = powerTypePlaces(type);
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
      // Without their trade links, which were most of the page: 751 links for these 24 currencies. Opening an
      // entry loads the full list, and the item page has the same trades for a visitor without JavaScript.
      entries={entries.slice(0, PAGE_SIZE).map((entry) => ({
        ...entry,
        links: undefined,
        linksAt: entry.href
          ? { href: entry.href + '#uses', name: `See the trades on the ${entry.name} page` }
          : undefined,
      }))}
      rest={{ file: 'reference-currencies.json', total: entries.length }}
    />
  );
}

export function Glossary() {
  const entries = glossaryEntries();
  return <Directory label="terms and abbreviations" noun="terms" by="categories" entries={entries} hideGroups />;
}
