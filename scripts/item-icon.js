import UPNG from '@pdf-lib/upng';
import sharp from 'sharp';

import { isAnimatedPng } from './compress-image.js';
import { imageType } from './image-signature.js';

// Sharp only sees the first frame in animated PNGs. Decode the composed frames as
// a vertical strip, which is the same layout sharp uses for animated GIFs.
function animatedPng(bytes) {
  const png = UPNG.decode(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const frames = UPNG.toRGBA8(png);
  const image = sharp(Buffer.concat(frames.map((frame) => Buffer.from(frame))), {
    animated: true,
    raw: { width: png.width, height: png.height * frames.length, pageHeight: png.height, channels: 4 },
  });
  return {
    image,
    animation: { loop: png.tabs.acTL.num_plays, delay: png.frames.map((frame) => frame.delay) },
  };
}

/** An animated icon bigger than this is served as a still picture first: one with 60 frames came to 349 KB at 96px. */
export const MAX_ANIMATED_BYTES = 150_000;

/** Where the moving version of a still icon goes: "images/items/icons/large/x.webp" to ".../icons-animated/large/x.webp". */
export const animatedIconKey = (key) => key.replace('/items/icons/', '/items/icons-animated/');

/**
 * An item's icon as WebP. Animated art keeps moving unless that makes the file too big for an icon. Then `icon` is
 * its first frame and `animated` is the moving version, which the site loads afterwards and swaps in (see
 * src/components/game-image.tsx).
 */
export async function itemIcons(bytes, equipment) {
  const moving = await render(bytes, equipment, true);
  if (moving.length <= MAX_ANIMATED_BYTES) return { icon: moving };
  return { icon: await render(bytes, equipment, false), animated: moving };
}

/** Just the icon the site shows first. */
export async function itemIcon(bytes, equipment) {
  return (await itemIcons(bytes, equipment)).icon;
}

async function render(bytes, equipment, animated) {
  // Left to itself, sharp reads only the first frame of an animated PNG.
  const { image, animation } =
    animated && imageType(bytes) === 'png' && isAnimatedPng(bytes)
      ? animatedPng(bytes)
      : { image: sharp(bytes, { animated }) };

  if (equipment) {
    // The trap sprites include room for the base or weapon. Keep white details and
    // the glow around the sprite, then center it in its own transparent square.
    const background = '#00000000';
    image.trim({ background, threshold: 1 }).resize(192, 192, { fit: 'contain', background });
  } else {
    image.resize(96, 96, { fit: 'inside', withoutEnlargement: true });
  }

  return image.webp({ quality: 90, smartSubsample: true, ...animation }).toBuffer();
}
