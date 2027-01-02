import { imageType } from './image-signature.js';

/**
 * How wide (or tall) each folder's pictures need to be: twice the size the site shows them at.
 * Item pictures are shown at 160px. Mouse pictures are 144px, or 256px wide for landscape ones.
 */
export const MAX_SIZE = {
  'images/items/large': 333,
  'images/mice/large': 666,
};

/**
 * Folders whose pictures are smaller WebP copies of another folder's, made here rather than fetched as they are.
 * `size` is the longest side in pixels; left out, the picture keeps its size.
 */
export const WEBP_COPIES = {
  'images/mice/portraits': { size: 480, quality: 85 },
  // The square mouse picture at 160px, for spots the 50px thumbnail is too small for (see mouseImageUrl).
  'images/mice/card': { size: 160, quality: 80 },
  // Group banners. The JPEGs stay for social cards, which can't read WebP.
  'images/mice/groups': { quality: 72 },
};

/** The WebP copy for one of the WEBP_COPIES folders. */
export async function webpCopy(bytes, folder) {
  const { size, quality } = WEBP_COPIES[folder];
  const { default: sharp } = await import('sharp');
  const image = sharp(bytes);
  if (size) image.resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true });
  return image.webp({ quality }).toBuffer();
}

/** The folder of a bucket path, like "images/items/large" for "images/items/large/sb-supply-pack.png". */
export function folderOf(key) {
  return key.slice(0, key.lastIndexOf('/'));
}

/**
 * Whether a PNG is animated. An animated PNG has an acTL chunk before its image data. sharp reads only the first
 * frame of one and reports a single page, so asking it isn't enough.
 */
export function isAnimatedPng(bytes) {
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString('latin1', offset + 4, offset + 8);
    if (type === 'acTL') return true;
    if (type === 'IDAT' || type === 'IEND') return false;
    offset += 12 + length;
  }
  return false;
}

/**
 * A smaller copy of a picture for the folder it goes in, or the original when there's nothing to gain.
 *
 * PNGs and JPEGs become palette PNGs no bigger than the folder needs. GIFs and animated PNGs are left alone, so
 * animated art keeps moving. The file name stays the same either way, so no URL changes.
 */
export async function compressImage(bytes, folder) {
  const max = MAX_SIZE[folder];
  const type = imageType(bytes);
  if (!max || (type !== 'png' && type !== 'jpeg') || (type === 'png' && isAnimatedPng(bytes))) return bytes;

  const { default: sharp } = await import('sharp');
  const smaller = await sharp(bytes)
    .resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
    .png({ palette: true, quality: 90, compressionLevel: 9, effort: 10 })
    .toBuffer();
  return smaller.length < bytes.length ? smaller : bytes;
}
