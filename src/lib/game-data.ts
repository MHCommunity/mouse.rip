import 'server-only';
import { packIndex } from './item-records';
import archivedArtwork from '@/data/archived-artwork.json';
import portraitData from '@/data/generated/mice-image-variants.json';
import { EVENTS, eventPath } from './event-records';
import { archivedArtworkUrl, mouseImageUrl, mousePortraitUrl } from './image-urls';
import { preferOpen } from './event-locations';

import fs from 'node:fs';
import path from 'node:path';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { cache } from 'react';

import type {
  AttractionRow,
  ConvertibleRow,
  FoundInConvertible,
  GameItem,
  ItemDropper,
  LocationLootRow,
  MapRelation,
  MiceGroup,
  MiceRegion,
  Mouse,
  MouseDrop,
  MouseMapRow,
  SetupLoot,
} from '@/types';
import type { PlannerData } from './map-plan';
import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { attractionRows } from '@/lib/attraction';
import { currentMapRows } from '@/lib/mouse-maps';
import { SLUG_INDEX, WORKER_GAME_DATA_PATH, typeSlug, type EntityDataFile } from '@/lib/game-data-files';

// Read from disk during builds and local Next.js runs. On-demand pages load
// the same build's files through the Worker's static assets binding.
const DATA_DIR = path.join(process.cwd(), 'src/data/generated');
const workerData = new Map<string, unknown>();

const loadWorkerData = cache(async (file: EntityDataFile) => {
  if (workerData.has(file)) return;

  const assets = getCloudflareContext().env.ASSETS;
  if (!assets) throw new Error('The Worker ASSETS binding is required to load game data');
  const response = await assets.fetch(`http://assets.local/${WORKER_GAME_DATA_PATH}/${file}`);
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Could not load game data ${file} (${response.status})`);
  }
  const data: unknown = await response.json();
  if (!workerData.has(file)) workerData.set(file, data);
});

export async function prepareGameData(files: readonly EntityDataFile[]): Promise<void> {
  if (globalThis.navigator?.userAgent !== 'Cloudflare-Workers') return;
  await Promise.all(files.map(loadWorkerData));
}

const slugIndexes = new Map<keyof typeof SLUG_INDEX, Promise<Set<string> | undefined>>();

/**
 * Whether a slug can name an item or mouse page, checked against the small slug index on the Worker before the full
 * catalog is parsed. Builds and local runs read the catalog from disk, so there it's always true; so is a Worker
 * whose index won't load, which then falls back to looking the slug up in the catalog.
 */
export async function mayHaveSlug(kind: keyof typeof SLUG_INDEX, slug: string): Promise<boolean> {
  if (globalThis.navigator?.userAgent !== 'Cloudflare-Workers') return true;
  let index = slugIndexes.get(kind);
  if (!index) {
    index = (async () => {
      try {
        const assets = getCloudflareContext().env.ASSETS;
        const response = await assets?.fetch(`http://assets.local/${WORKER_GAME_DATA_PATH}/${SLUG_INDEX[kind]}`);
        if (!response?.ok) {
          await response?.body?.cancel();
          return undefined;
        }
        return new Set<string>(await response.json());
      } catch {
        return undefined;
      }
    })();
    slugIndexes.set(kind, index);
  }
  const slugs = await index;
  if (!slugs) slugIndexes.delete(kind);
  return slugs ? slugs.has(slug) : true;
}

function readJson<T>(file: string): T {
  if (workerData.has(file)) return workerData.get(file) as T;
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf-8')) as T;
}

/** Work something out the first time it's asked for, then reuse it. */
function lazy<T>(load: () => T): () => T {
  let value: { current: T } | null = null;
  return () => (value ??= { current: load() }).current;
}

export function mouseSlug(type: string): string {
  return typeSlug(type);
}

export function itemSlug(type: string): string {
  return typeSlug(type);
}

const getMice = lazy(() => readJson<Mouse[]>('mice.json'));
const getMiceById = lazy(() => new Map(getMice().map((mouse) => [mouse.id, mouse])));
const getMiceBySlug = lazy(() => new Map(getMice().map((mouse) => [mouseSlug(mouse.type), mouse])));

export function getAllMice(): Mouse[] {
  return getMice();
}

export function getMouseBySlug(slug: string): Mouse | undefined {
  return getMiceBySlug().get(slug);
}

const portraits: Record<number, Record<string, string>> = portraitData;

export function mousePortraits(id: number) {
  return Object.entries(portraits[id] ?? {}).map(([key, stem]) => {
    const event = EVENTS.find((entry) => entry.environmentEvent === key || entry.id === key);
    return {
      label: key === 'standard' ? 'Standard' : (event?.name ?? key.replaceAll('_', ' ')),
      href: event && eventPath(event),
      src: mousePortraitUrl(stem),
    };
  });
}

type Artwork = { label: string; source?: string; note?: string };
type Archive = Record<number, (Artwork & { file: string })[]>;
const archive: { mice: Archive; items: Archive } = archivedArtwork;

export type ArtworkGalleryData = {
  title: string;
  item: boolean;
  pictures: (Artwork & { src: string })[];
};

export function artworkGallery(kind: 'mice' | 'items', id: number): ArtworkGalleryData | undefined {
  const rows = archive[kind][id];
  if (!rows) return;

  const pictures = rows.map(({ file, ...details }) => ({ ...details, src: archivedArtworkUrl(file) }));
  // Stuck Snowball grows as the hunter catches it. All three sizes are still in use.
  if (kind === 'mice' && id === 682) {
    pictures.unshift({ label: '1–30 catches', src: mouseImageUrl('stuck_snowball', 'large') });
    return { title: 'Size by catch count', item: false, pictures };
  }
  return { title: 'Artwork archive', item: kind === 'items', pictures };
}

function miceForIds(ids: number[]): Mouse[] {
  const byId = getMiceById();
  return ids.map((id) => byId.get(id)).filter((mouse): mouse is Mouse => Boolean(mouse));
}

const getGroups = lazy(() =>
  readJson<MiceGroup[]>('mice-groups.json').sort((a, b) => a.display_order - b.display_order),
);
const getGroupsBySlug = lazy(() => new Map(getGroups().map((group) => [group.id, group])));
const getGroupSlugsByName = lazy(() => new Map(getGroups().map((group) => [group.name, group.id])));

export function getAllMiceGroups(): MiceGroup[] {
  return getGroups();
}

export function getMiceGroupBySlug(slug: string): MiceGroup | undefined {
  return getGroupsBySlug().get(slug);
}

export function groupSlugForName(name: string): string | undefined {
  return getGroupSlugsByName().get(name);
}

/** The mice in a group, in the group's listed order. */
export function getMiceForGroup(group: MiceGroup): Mouse[] {
  return miceForIds(group.mouse_ids);
}

const getRegionsByName = lazy(
  () => new Map(readJson<MiceRegion[]>('mice-regions.json').map((region) => [region.name.toLowerCase(), region])),
);

/** The mice in a hunting region, looked up by the region's display name. */
export function getMiceForRegionName(name: string): Mouse[] {
  const region = getRegionsByName().get(name.toLowerCase());
  return region ? miceForIds(region.mouse_ids) : [];
}

export interface MouseRanks {
  points: number;
  gold: number;
  wisdom: number;
  total: number;
}

const getRanks = lazy(() => {
  const mice = getMice();
  const ranks = new Map<number, MouseRanks>(
    mice.map((mouse) => [mouse.id, { points: 0, gold: 0, wisdom: 0, total: mice.length }]),
  );
  for (const key of ['points', 'gold', 'wisdom'] as const) {
    const sorted = [...mice].sort((a, b) => b[key] - a[key]);
    let rank = 0;
    let previous: number | null = null;
    sorted.forEach((mouse, index) => {
      if (mouse[key] !== previous) {
        rank = index + 1;
        previous = mouse[key];
      }
      ranks.get(mouse.id)![key] = rank;
    });
  }
  return ranks;
});

/** A mouse's 1-based rank among all mice by points, gold, and wisdom (ties share a rank). */
export function getMouseRanks(mouseId: number): MouseRanks | undefined {
  return getRanks().get(mouseId);
}

const getItems = lazy(() => readJson<GameItem[]>('game-items.json'));
const getItemsBySlug = lazy(() => new Map(getItems().map((item) => [itemSlug(item.type), item])));
const getItemSlugsById = lazy(() => new Map(getItems().map((item) => [item.id, itemSlug(item.type)])));

export function getAllGameItems(): GameItem[] {
  return getItems();
}

export function getGameItemBySlug(slug: string): GameItem | undefined {
  return getItemsBySlug().get(slug);
}

/** Resolve a MouseHunt item id to its item-page slug, if we have that item. */
export function itemSlugForId(id: number): string | undefined {
  return getItemSlugsById().get(id);
}

const getMapRelations = lazy(() => readJson<MapRelation[]>('map-relations.json'));

/**
 * Scroll-case → map → treasure-chest relations touching a given item, whether
 * that item is the scroll case or one of the chests.
 */
export function getMapRelationsForItem(itemId: number): MapRelation[] {
  return getMapRelations().filter(
    (relation) => relation.scrollCase.id === itemId || relation.chests.some((chest) => chest.id === itemId),
  );
}

const getFoundIn = lazy(() => readJson<Record<string, Omit<FoundInConvertible, 'slug'>[]>>('item-found-in.json'));

const getPacks = lazy(() => packIndex(getItems(), getFoundIn()));
export function getPackRewards(id: number) {
  const { fixed, recorded } = getPacks();
  return (fixed.get(id) ?? recorded.get(id) ?? []).map((reward) => ({ ...reward, slug: itemSlugForId(reward.id) }));
}

/** The convertibles (chests, gift baskets…) that an item can come out of. */
export function getConvertiblesContaining(itemId: number): FoundInConvertible[] {
  const { fixed, sources } = getPacks();
  // Put guaranteed sources before the long list of possible rewards.
  return [...(sources.get(itemId) ?? []), ...(getFoundIn()[String(itemId)] ?? [])]
    .sort((a, b) => Number(fixed.has(b.id ?? -1)) - Number(fixed.has(a.id ?? -1)))
    .map((source) => ({
      id: source.id,
      name: source.name,
      slug: source.id ? itemSlugForId(source.id) : undefined,
    }));
}

const getContents = lazy(() => readJson<Record<string, ConvertibleRow[]>>('convertible-contents.json'));

/** What a convertible opens into, best odds first, with reward pages linked. */
export function getConvertibleContents(itemId: number): ConvertibleRow[] {
  return (getContents()[String(itemId)] ?? []).map((row) => ({
    ...row,
    slug: itemSlugForId(row.id),
  }));
}

const getDrops = lazy(() => readJson<Record<string, ItemDropper[]>>('item-drops.json'));

function withOpenLocations<T extends { locations: string[] }>(row: T) {
  return { ...row, pooled: row.locations.length > 1, locations: preferOpen(row.locations, (name) => name) };
}

/** The mice that drop an item, leaving out closed event areas when it drops anywhere else. */
export function getItemDrops(itemId: number): ItemDropper[] {
  const rows = preferOpen(getDrops()[String(itemId)] ?? [], (row) => row.locations);
  return rows.map(withOpenLocations);
}

const getSetupLootFile = lazy(() =>
  readJson<Record<string, { data_through: string; setups: SetupLoot[] }>>('setup-loot.json'),
);

/** Loot per catch for each stage, cheese and charm at a location (by its ID), for the calculators that need it. */
export function getSetupLoot(location: string): SetupLoot[] {
  return getSetupLootFile()[location]?.setups ?? [];
}

const getLoot = lazy(() => readJson<Record<string, LocationLootRow[]>>('location-loot.json'));

/**
 * Everything MHCT has seen drop at a location, best rate first, each with the
 * mouse most likely to drop it there.
 */
export function getLocationLoot(locationName: string): LocationLootRow[] {
  return getLoot()[locationName.toLowerCase()] ?? [];
}

/**
 * Items the game associates with an environment. The `environment` field is
 * only set on a handful of items (mostly map pieces); the location tags on
 * cheese, potions, and gear carry the rest.
 */
export function getItemsForEnvironment(environmentId: string): GameItem[] {
  return getItems().filter(
    (item) => (item.environment ?? []).includes(environmentId) || (item.tags ?? []).includes(environmentId),
  );
}

const getAttraction = lazy(() => readJson<Record<string, AttractionRow[]>>('mice-attraction.json'));

/**
 * A general lookup prefers open areas. On a specific area's page, scope the records
 * first so the archive keeps its own hunts even when the mouse lives elsewhere too.
 */
export function getMouseAttraction(mouseId: number, location?: string): AttractionRow[] {
  const rows = getAttraction()[String(mouseId)] ?? [];
  return attractionRows(location ? rows.filter((row) => row.location === location) : rows);
}

const getMouseMapRows = lazy(() => readJson<Record<string, MouseMapRow[]>>('mouse-maps.json'));

/** The treasure maps a mouse can turn up on now (from MHCT), or the latest retired ones if it's on no current map. */
export function getMouseMaps(mouseId: number): MouseMapRow[] {
  return currentMapRows(getMouseMapRows()[String(mouseId)] ?? []);
}

const getMouseDropRows = lazy(() => readJson<Record<string, MouseDrop[]>>('mouse-drops.json'));

/** What a mouse drops, each with its open locations when it has any. */
export function getMouseDrops(mouseId: number): MouseDrop[] {
  return (getMouseDropRows()[String(mouseId)] ?? []).map(withOpenLocations);
}

export const getMapPlannerData = lazy(() => readJson<PlannerData>('map-planner.json'));

const getCatchRate = lazy(() => readJson<RawCatchRateData>('catch-rate.json'));

/** The catch rate estimator's populations and stats. Pages slice what they need from it at build time. */
export function getCatchRateData(): RawCatchRateData {
  return getCatchRate();
}

const getEstimatorItems = lazy(() => {
  const { weapons, bases, charms } = getCatchRate();
  return {
    weapon: new Set(weapons.map(([type]) => type)),
    base: new Set(bases.map(([type]) => type)),
    charm: new Set(charms.map(([type]) => type)),
  };
});

/** The catch rate estimator's link parameter for an item it can arm (weapon, base, or charm), if it can. */
export function estimatorParamFor(itemType: string): 'weapon' | 'base' | 'charm' | undefined {
  const items = getEstimatorItems();
  if (items.weapon.has(itemType)) return 'weapon';
  if (items.base.has(itemType)) return 'base';
  if (items.charm.has(itemType)) return 'charm';
  return undefined;
}
