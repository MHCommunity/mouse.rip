import { describe, expect, test } from 'bun:test';
import UPNG from '@pdf-lib/upng';
import sharp from 'sharp';

import { compressImage, folderOf, isAnimatedPng } from '../scripts/compress-image.js';
import { imageType } from '../scripts/image-signature.js';
import { itemIcon } from '../scripts/item-icon.js';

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

describe('itemIcon', () => {
  test('fits the original inside 96px without stretching small artwork', async () => {
    for (const width of [320, 80]) {
      const bytes = await sharp({ create: { width, height: width / 2, channels: 4, background: '#ffffff88' } })
        .png()
        .toBuffer();
      const icon = await itemIcon(bytes, false);
      const size = Math.min(width, 96);
      expect(await sharp(icon).metadata()).toMatchObject({
        format: 'webp',
        width: size,
        height: size / 2,
        hasAlpha: true,
      });
    }
  });

  test('centers white equipment on transparent padding', async () => {
    const sprite = await sharp({ create: { width: 80, height: 40, channels: 4, background: 'white' } })
      .extend({ top: 180, bottom: 20, left: 10, right: 150, background: '#00000000' })
      .png()
      .toBuffer();
    const icon = await itemIcon(sprite, true);
    const { data, info } = await sharp(icon).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(info).toMatchObject({ width: 192, height: 192 });
    const alpha = (x: number, y: number) => data[(192 * y + x) * 4 + 3];
    expect(alpha(96, 10)).toBe(0);
    expect(alpha(96, 180)).toBe(0);
    expect(alpha(10, 96)).toBe(255);
    expect(alpha(180, 96)).toBe(255);
  });

  test('keeps animated PNG frames and their durations', async () => {
    const frame = (value: number) => new Uint8Array(120 * 120 * 4).fill(value).buffer;
    const bytes = Buffer.from(UPNG.encode([frame(0), frame(255)], 120, 120, 0, [80, 120]));
    const icon = await itemIcon(bytes, false);
    expect(await sharp(icon).metadata()).toMatchObject({
      format: 'webp',
      width: 96,
      height: 96,
      pages: 2,
      delay: [80, 120],
    });
  });
});

test('isAnimatedPng is false for a still PNG', async () => {
  expect(isAnimatedPng(await picture(10, 'png'))).toBe(false);
});

test('folderOf gives the folder of a bucket path', () => {
  expect(folderOf('images/items/large/sb-supply-pack.png')).toBe('images/items/large');
});
