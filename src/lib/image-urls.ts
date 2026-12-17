import locationMapPositions from '@/data/location-map-positions.json';
import trapArtSlugs from '@/data/generated/item-trap-art.json';

const IMAGE_ORIGIN = 'https://i.mouse.rip';

function assetSlug(value: string): string {
  return value.replaceAll('_', '-');
}

const trapArt = new Set(trapArtSlugs);

const ICON_ORIGIN = process.env.LOCAL_ITEM_ICONS === '1' ? '' : IMAGE_ORIGIN;

/** The image generator and the site need to agree on the original for each icon. */
export function itemArtwork(typeOrSlug: string) {
  const item = assetSlug(typeOrSlug);
  // The Golem Guardian sprite is empty. The game draws a skin over it. Hydro is the catalog default.
  const slug = item === 'snow-golem-trap-weapon' ? 'snow-golem-trap-hydro-skin' : item;
  return { slug, folder: trapArt.has(slug) ? 'trap' : 'large' };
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

export function mouseImageUrl(typeOrSlug: string, size: 'large' | 'square' | 'thumbnail' = 'thumbnail'): string {
  return `${IMAGE_ORIGIN}/images/mice/${size}/${assetSlug(typeOrSlug)}.png`;
}

export function mouseGroupImageUrl(groupId: string): string {
  return `${IMAGE_ORIGIN}/images/mice/groups/${assetSlug(groupId)}.jpg`;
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
