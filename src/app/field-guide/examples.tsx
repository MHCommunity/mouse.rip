import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ArrowRightIcon } from '@heroicons/react/20/solid';
import { MouseData } from '@/app/mice/[slug]/mouse-data';
import { MarketPrice } from '@/app/items/[slug]/market-price';
import { LocationLoot } from '@/app/locations/[id]/location-loot';
import { TimersProvider } from '@/components/timers';
import { GameImage } from '@/components/game-image';
import controls from '@/components/field-guide/controls.module.css';
import { Link } from '@/components/site-link';
import {
  getAllMice,
  getMouseBySlug,
  getMouseAttraction,
  getMouseMaps,
  getMouseDrops,
  getMouseRanks,
  getGameItemBySlug,
  getConvertiblesContaining,
  getConvertibleContents,
  getItemDrops,
  getLocationLoot,
  getMiceForRegionName,
  mouseSlug,
  groupSlugForName,
} from '@/lib/game-data';
import { getTitles, getLocation, getLocations } from '@/lib/site-data';
import { WISDOM_BY_TITLE } from '@/lib/titles';
import { descriptionToParagraphs } from '@/lib/power-types';
import { MIN_SAMPLE, bestAttractionRow } from '@/lib/attraction';
import { mouseImageUrl, itemImageUrl, titleImageUrl } from '@/lib/image-urls';
import { formatNumber } from '@/utils';
import { BaitComparison, Containers, Seasons, TitlePlanner } from './controls';
import { Atlas } from './atlas';
import { LuckCheck } from './luck-check';
import { Leaderboard } from './leaderboard';
import styles from './preview.module.css';

export function gardenBaits(attraction: ReturnType<typeof getMouseAttraction>) {
  const garden = attraction.filter(
    (row) => row.location === 'Living Garden' && row.stage && !row.charm && (row.total_hunts ?? 0) >= MIN_SAMPLE,
  );
  return Array.from(new Set(garden.map((row) => row.stage!))).map((stage) => ({
    stage,
    baits: garden
      .filter((row) => row.stage === stage)
      .map((row) => ({ cheese: row.cheese, rate: row.rate, hunts: row.total_hunts! })),
  }));
}

export function Bark() {
  const mouse = getMouseBySlug('bark');
  if (!mouse) notFound();
  const ranks = getMouseRanks(mouse.id);
  const group = groupSlugForName(mouse.group);
  const attraction = getMouseAttraction(mouse.id);
  const stages = gardenBaits(attraction);
  return (
    <>
      <div className={styles.split}>
        <div>
          <div className={styles.identity}>
            <GameImage
              src={mouseImageUrl(mouse.type, 'large')}
              width={204}
              height={239}
              loading="eager"
              className={styles.art}
            />
            <div>
              <h1>{mouse.name}</h1>
              {group && <Link href={`/groups/${group}`}>{mouse.group}</Link>}
              <p className={styles.power}>
                <Image src="/images/power-types/hydro.png" width={28} height={28} alt="" />
                Most effective with Hydro
              </p>
              <p className={styles.power}>
                <Image src="/images/stats/luck.png" width={28} height={28} alt="" />
                {mouse.minlucks?.hydro} luck for a guaranteed catch
              </p>
            </div>
          </div>
          <dl className={styles.rewards}>
            {(['gold', 'points', 'wisdom'] as const).map((key) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>
                  <Link href={`/mice/rankings?by=${key}&mouse=bark`}>{formatNumber(mouse[key])}</Link>
                  {ranks && (
                    <small>
                      #{formatNumber(ranks[key])} of {formatNumber(ranks.total)}
                    </small>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <div className={styles.story}>
            {descriptionToParagraphs(mouse.description).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
        <section className={styles.card}>
          <Image
            className={styles.banner}
            src="/images/locations/map/living-garden.jpg"
            alt=""
            width={750}
            height={275}
          />
          <div className={styles.pad}>
            <h2>
              <Link href="/locations/living-garden">
                Living Garden <ArrowRightIcon width={20} />
              </Link>
            </h2>
            <BaitComparison stages={stages} />
          </div>
        </section>
      </div>
      <MouseData
        mouseType={mouse.type}
        attraction={attraction}
        drops={getMouseDrops(mouse.id)}
        maps={getMouseMaps(mouse.id)}
      />
    </>
  );
}

export function Brie() {
  const item = getGameItemBySlug('super-brie-cheese');
  if (!item) notFound();
  const sources = getConvertiblesContaining(item.id).map((source) => {
    const row = source.id && getConvertibleContents(source.id).find((reward) => reward.id === item.id);
    return { ...source, ...(row && { min: row.min, max: row.max, chance: Number(row.chance) }) };
  });
  return (
    <>
      <div className={styles.shop}>
        <div className={styles.product}>
          <GameImage src={itemImageUrl(item.type, 'large')} width={172} height={172} loading="eager" />
          <h1>{item.name}</h1>
          <Link href="/items/type/bait">Cheese</Link>
          <p>You can trade, gift or smash this cheese.</p>
          <a className={controls.cta} href="#containers">
            Find it in {sources.length} containers <ArrowRightIcon width={17} />
          </a>
        </div>
        <MarketPrice itemId={item.id} />
      </div>
      <div className={styles.sources}>
        <Containers sources={sources} />
        <section>
          <h2>Who drops it?</h2>
          {getItemDrops(item.id).map((row) => (
            <div key={row.mouse_slug} className={styles.drop}>
              <GameImage src={mouseImageUrl(row.mouse_slug, 'square')} width={76} height={76} />
              <div>
                <Link href={`/mice/${row.mouse_slug}`}>{row.mouse_name}</Link>
                <p>{row.locations.join(', ')}</p>
                <p>
                  {row.min === row.max ? row.min : `${row.min}–${row.max}`} pieces on {row.drop_likelihood}% of catches
                </p>
                <small>{formatNumber(row.catches)} recorded catches</small>
              </div>
            </div>
          ))}
          <p className={styles.note}>
            Drop and container data from <a href="https://mhct.win/">MHCT</a>. Event rewards may be seasonal.
          </p>
        </section>
      </div>
    </>
  );
}

export function Garden() {
  const garden = getLocation('seasonal-garden');
  if (!garden?.name) notFound();
  const mice = getMiceForRegionName(garden.name).map((mouse) => ({
    name: mouse.name,
    slug: mouseSlug(mouse.type),
    minlucks: mouse.minlucks,
    rates: getMouseAttraction(mouse.id)
      .filter((row) => row.location === garden.name && !row.charm)
      .map(({ stage, cheese, rate }) => ({ stage, cheese, rate })),
  }));
  return (
    <TimersProvider>
      <div className={styles.garden}>
        <div>
          <h1>{garden.name}</h1>
          <p>
            <Link href="/regions/rodentia">Rodentia</Link> for {getTitles().find((t) => t.id === garden.title)?.name}{' '}
            and above
          </p>
          <p>
            Each season brings a different set of mice. Collect key shards here to enter{' '}
            <Link href="/locations/zugzwangs-tower">Zugzwang’s Tower</Link>.
          </p>
          <Link className={controls.cta} href={`/best-setup?location=${garden.environmentId}`}>
            Find your best setup <ArrowRightIcon width={17} />
          </Link>
        </div>
        <Image
          src="/images/locations/map/seasonal-garden.jpg"
          alt="Seasonal Garden on the travel map"
          width={750}
          height={275}
          loading="eager"
        />
      </div>
      <Seasons mice={mice} />
      <LocationLoot rows={getLocationLoot(garden.name)} />
    </TimersProvider>
  );
}

export function Rank() {
  const titles = getTitles()
    .filter((t) => WISDOM_BY_TITLE[t.id] !== undefined)
    .map((t) => ({
      name: t.name,
      id: t.id,
      image: titleImageUrl(t.id),
      wisdom: WISDOM_BY_TITLE[t.id],
    }));
  return (
    <>
      <h1>Rank-up calculator</h1>
      <TitlePlanner titles={titles} />
    </>
  );
}

export function Gnawnia() {
  const region = getLocations().find((entry) => entry.id === 'gnawnia');
  if (!region) notFound();
  const titles = getTitles();
  const places = region.locations.map(({ id, name }) => {
    const location = getLocation(id);
    const title = titles.find((t) => t.id === location?.title);
    const mice = getMiceForRegionName(name).map((mouse) => ({
      slug: mouseSlug(mouse.type),
      name: mouse.name,
      best: bestAttractionRow(getMouseAttraction(mouse.id).filter((row) => row.location === name)),
    }));
    return { id, name, title, mice };
  });
  return <Atlas places={places} />;
}

export function Rankings() {
  const mice = getAllMice().map(({ type, name, points, gold, wisdom, group, subgroup }) => ({
    slug: mouseSlug(type),
    name,
    points,
    gold,
    wisdom,
    group,
    subgroup: subgroup ?? '',
  }));
  return <Leaderboard mice={mice} />;
}

export function Minlucks() {
  const locations = getLocations().flatMap((region) =>
    region.locations.flatMap(({ id, name }) => {
      const residents = getMiceForRegionName(name);
      return residents.length ? [{ id, name, ids: residents.map((m) => m.id) }] : [];
    }),
  );
  const mice = getAllMice().map(({ id, name, type, minlucks }) => ({ id, name, type, minlucks }));
  return <LuckCheck locations={locations} mice={mice} />;
}
