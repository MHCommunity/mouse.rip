import locationMapPositions from '@/data/location-map-positions.json';

const IMAGE_ORIGIN = 'https://i.mouse.rip';

function assetSlug(value: string): string {
  return value.replaceAll('_', '-');
}

/**
 * Large item pictures are made small enough for the page when they're uploaded (scripts/compress-image.js), so every
 * item's art comes from the CDN. The social card route relies on that: it only fetches art from the CDN.
 */
export function itemImageUrl(typeOrSlug: string, size: 'large' | 'thumbnail' | 'trap' = 'thumbnail'): string {
  return `${IMAGE_ORIGIN}/images/items/${size}/${assetSlug(typeOrSlug)}.png`;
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
