import locationMapPositions from '@/data/location-map-positions.json';
import trapArtExceptions from '@/data/generated/item-trap-art.json';
import { trapArtChecker } from '@/lib/trap-art';

const IMAGE_ORIGIN = 'https://i.mouse.rip';

function assetSlug(value: string): string {
  return value.replaceAll('_', '-');
}

const isTrapArt = trapArtChecker(trapArtExceptions);

const ICON_ORIGIN = process.env.LOCAL_ITEM_ICONS === '1' ? '' : IMAGE_ORIGIN;

/** The image generator and the site need to agree on the original for each icon. */
export function itemArtwork(typeOrSlug: string) {
  const item = assetSlug(typeOrSlug);
  // The Golem Guardian sprite is empty. The game draws a skin over it. Hydro is the catalog default.
  const slug = item === 'snow-golem-trap-weapon' ? 'snow-golem-trap-hydro-skin' : item;
  return { slug, folder: isTrapArt(slug) ? 'trap' : 'large' };
}

export function itemImageUrl(
  typeOrSlug: string,
  size: 'large' | 'thumbnail' | 'trap' | 'portrait' = 'thumbnail',
): string {
  if (size === 'trap') return `${IMAGE_ORIGIN}/images/items/trap/${assetSlug(typeOrSlug)}.png`;
  const { slug, folder } = itemArtwork(typeOrSlug);
  // Equipment portraits share the centered cutout. Social cards and trap setups use the original.
  if (size === 'thumbnail' || (size === 'portrait' && folder === 'trap')) {
    return `${ICON_ORIGIN}/images/items/icons/${folder}/${slug}.webp`;
  }
  return `${IMAGE_ORIGIN}/images/items/${folder}/${slug}.png`;
}

/**
 * A mouse's picture. `card` is the square picture at 160px, as WebP: for a spot bigger than the 50px thumbnail fills
 * sharply, where the 700px square would be a couple of hundred kilobytes for a small box.
 */
export function mouseImageUrl(
  typeOrSlug: string,
  size: 'large' | 'square' | 'card' | 'thumbnail' = 'thumbnail',
): string {
  return `${IMAGE_ORIGIN}/images/mice/${size}/${assetSlug(typeOrSlug)}.${size === 'card' ? 'webp' : 'png'}`;
}

export function archivedArtworkUrl(file: string): string {
  return '/images/archive/' + file;
}

export function mousePortraitUrl(stem: string): string {
  return `${IMAGE_ORIGIN}/images/mice/portraits/${assetSlug(stem)}.webp`;
}

/**
 * A mouse group's banner. Pages show the WebP copy, which is about a third of the size. Social cards and structured
 * data take the JPEG: the card renderer can't read WebP, and not every crawler can.
 */
export function mouseGroupImageUrl(groupId: string, format: 'webp' | 'jpg' = 'webp'): string {
  return `${IMAGE_ORIGIN}/images/mice/groups/${assetSlug(groupId)}.${format}`;
}

export function locationImageUrl(locationId: string): string {
  return `${IMAGE_ORIGIN}/images/locations/${assetSlug(locationId)}.png`;
}

/**
 * A location's picture cut from the game's travel map, or undefined if it has none. The crops are in this repo
 * (public/images/locations/map), made by scripts/crop-location-maps.js from the positions in
 * src/data/location-map-positions.json; tests/links.test.ts checks each one is a location and has its crop.
 */
export function locationMapImageUrl(locationId: string): string | undefined {
  return Object.hasOwn(locationMapPositions, locationId)
    ? `/images/locations/map/${assetSlug(locationId)}.jpg`
    : undefined;
}

export function locationHeaderImageUrl(locationId: string): string {
  return `${IMAGE_ORIGIN}/images/locations/headers/${assetSlug(locationId)}.jpg`;
}

/**
 * Title icons are in this repo (public/images/titles) at 80px: the game's are 350px and about 100 KB each, for a
 * badge shown at 40px. A new title needs its icon added there; tests/links.test.ts checks none is missing.
 */
export function titleImageUrl(titleId: string): string {
  return `/images/titles/${assetSlug(titleId)}.png`;
}
