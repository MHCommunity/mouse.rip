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

export async function itemIcon(bytes, equipment) {
  const { image, animation } =
    imageType(bytes) === 'png' && isAnimatedPng(bytes)
      ? animatedPng(bytes)
      : { image: sharp(bytes, { animated: true }) };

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
