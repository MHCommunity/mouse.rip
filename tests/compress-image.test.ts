import { describe, expect, test } from 'bun:test';
import sharp from 'sharp';

import { compressImage, folderOf, isAnimatedPng } from '../scripts/compress-image.js';
import { imageType } from '../scripts/image-signature.js';

/** A noisy picture, so compression has something to work on. */
async function picture(size: number, format: 'png' | 'jpeg' | 'gif') {
  const pixels = Buffer.alloc(size * size * 3);
  for (let i = 0; i < pixels.length; i++) pixels[i] = (i * 7919) % 251;
  return sharp(pixels, { raw: { width: size, height: size, channels: 3 } })
    [format]()
    .toBuffer();
}

/** A PNG with an acTL chunk added before its image data, as an animated PNG has. */
function withAnimationChunk(png: Buffer) {
  const chunk = Buffer.alloc(20);
  chunk.writeUInt32BE(8, 0);
  chunk.write('acTL', 4, 'latin1');
  // The IHDR chunk is 25 bytes after the 8-byte signature, so this goes right after it.
  return Buffer.concat([png.subarray(0, 33), chunk, png.subarray(33)]);
}

describe('compressImage', () => {
  test('makes a large item picture a smaller PNG no wider than 333px', async () => {
    const original = await picture(1000, 'png');
    const out = await compressImage(original, 'images/items/large');
    expect(imageType(out)).toBe('png');
    expect(out.length).toBeLessThan(original.length);
    expect((await sharp(out).metadata()).width).toBe(333);
  });

  test('turns a mouse JPEG into a PNG without making it bigger than 666px', async () => {
    const original = await picture(333, 'jpeg');
    const out = await compressImage(original, 'images/mice/large');
    expect((await sharp(out).metadata()).width).toBe(333);
    expect(out.length).toBeLessThanOrEqual(original.length);
  });

  test('leaves GIFs and animated PNGs alone, since they may be animated', async () => {
    const gif = await picture(500, 'gif');
    expect(await compressImage(gif, 'images/items/large')).toBe(gif);

    const animated = withAnimationChunk(await picture(500, 'png'));
    expect(isAnimatedPng(animated)).toBe(true);
    expect(await compressImage(animated, 'images/items/large')).toBe(animated);
  });

  test('leaves folders the site shows small alone', async () => {
    const png = await picture(500, 'png');
    expect(await compressImage(png, 'images/items/thumbnail')).toBe(png);
    expect(await compressImage(png, 'images/items/trap')).toBe(png);
  });
});

test('isAnimatedPng is false for a still PNG', async () => {
  expect(isAnimatedPng(await picture(10, 'png'))).toBe(false);
});

test('folderOf gives the folder of a bucket path', () => {
  expect(folderOf('images/items/large/sb-supply-pack.png')).toBe('images/items/large');
});
