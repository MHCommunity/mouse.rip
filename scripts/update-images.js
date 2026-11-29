import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { compressImage, folderOf } from './compress-image.js';
import { imageType } from './image-signature.js';

// Puts the images the site serves into the i.mouse.rip R2 bucket, from the data `update:data` already saved.
// Only images the bucket doesn't have yet are downloaded, and they're uploaded together at the end. Large item and
// mouse pictures are made smaller first (see compress-image.js).
//
// Needs rclone with a remote for the bucket. IMAGES_REMOTE names it (default "imouserip:i-mouse-rip").
// Pass --dry-run to list what's missing without downloading or uploading anything.

const root = path.join(import.meta.dir, '..');
const REMOTE = process.env.IMAGES_REMOTE ?? 'imouserip:i-mouse-rip';
const DRY_RUN = process.argv.includes('--dry-run');

async function readJson(file) {
  return JSON.parse(await fs.promises.readFile(path.join(root, file), 'utf8'));
}

const FETCH_TIMEOUT_MS = 30_000;
const DOWNLOADS_AT_ONCE = 8;

/** Where the game's art lives. The URLs come out of fetched data, so anything else in them isn't followed. */
const IMAGE_HOSTS = new Set(['www.mousehuntgame.com', 'i.mouse.rip']);

function isImageUrl(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && IMAGE_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

function rclone(...args) {
  // The bucket's key can't create buckets, so rclone mustn't try to.
  const result = Bun.spawnSync(['rclone', ...args, '--s3-no-check-bucket'], { stdout: 'pipe', stderr: 'inherit' });
  if (!result.success) {
    throw new Error(`rclone ${args[0]} failed. Is rclone installed, with a remote for ${REMOTE}?`);
  }
  return result.stdout.toString();
}

/** Every image path already in the bucket, like "images/mice/large/glazy.png". */
function bucketImages() {
  return new Set(
    rclone('lsf', '--recursive', '--files-only', `${REMOTE}/images`)
      .split('\n')
      .filter(Boolean)
      .map((file) => `images/${file}`),
  );
}

/** The first of `urls` that downloads as an image, or null. */
async function download(urls) {
  for (const url of [urls].flat().filter(Boolean)) {
    if (!isImageUrl(url)) {
      console.error(`Skipping ${url}: not an https URL on a host the game's art comes from.`);
      continue;
    }
    let data;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!response.ok) {
        console.error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
        continue;
      }
      data = Buffer.from(await response.arrayBuffer());
    } catch (error) {
      console.error(`Failed to fetch ${url}: ${error.message}`);
      continue;
    }
    if (!imageType(data)) {
      console.error(`Skipping ${url}: the response isn't an image.`);
      continue;
    }
    return data;
  }
  return null;
}

function slug(value) {
  return String(value).replaceAll('_', '-');
}

/**
 * The bucket path for an image named after an API id, or null when the id would
 * not make a safe file name.
 */
function imagePath(id, ...segments) {
  const name = slug(id);
  // Some ids have capitals (bristle_woods_rift_theme_scrap_III_crafting_item), and the site asks for them as-is.
  if (!/^[A-Za-z0-9-]+$/.test(name)) {
    console.warn(`Skipping image with unexpected id: ${id}`);
    return null;
  }
  const extension = segments.pop();
  return path.posix.join('images', ...segments, `${name}.${extension}`);
}

/**
 * Every image the site uses: where it goes in the bucket, and the URLs to try for it, best first.
 * Title icons aren't here: the site keeps its own in public/images/titles.
 */
function wantedImages({ mice, items, groups, environments, regions }) {
  const wanted = new Map();
  const want = (urls, key) => {
    const list = [urls].flat().filter(Boolean);
    if (key && list.length > 0 && !wanted.has(key)) wanted.set(key, list);
  };

  for (const mouse of mice) {
    for (const size of ['large', 'square', 'thumbnail']) {
      want(mouse.images?.[size], imagePath(mouse.type, 'mice', size, 'png'));
    }
  }

  for (const item of items) {
    const images = item.images ?? {};
    want([images.upscaled, images.best, images.large, images.thumbnail], imagePath(item.type, 'items', 'large', 'png'));
    want([images.thumbnail, images.best, images.large], imagePath(item.type, 'items', 'thumbnail', 'png'));
    // How weapons, bases and skins are drawn in a trap setup. Nothing shows them yet; kept so they're there when it does.
    want(images.trap, imagePath(item.type, 'items', 'trap', 'png'));
  }

  for (const group of groups) {
    want(group.banner, imagePath(group.id, 'mice', 'groups', 'jpg'));
  }

  for (const environment of environments) {
    want(environment.image, imagePath(environment.id, 'locations', 'png'));
    want(environment.headerImage, imagePath(environment.id, 'locations', 'headers', 'jpg'));
  }

  // Public location slugs sometimes differ from MouseHunt's environment IDs.
  // Those get a copy under the public slug too, so pages and live API responses can both use predictable URLs.
  const environmentByName = new Map(environments.map((environment) => [environment.name, environment]));
  for (const region of regions) {
    for (const location of region.locations) {
      const environment = environmentByName.get(location.name);
      if (!environment || slug(environment.id) === slug(location.id)) continue;
      want(environment.image, imagePath(location.id, 'locations', 'png'));
      want(environment.headerImage, imagePath(location.id, 'locations', 'headers', 'jpg'));
    }
  }

  return wanted;
}

const [mice, items, groups, environments, regions] = await Promise.all([
  readJson('src/data/generated/mice.json'),
  readJson('src/data/generated/game-items.json'),
  readJson('src/data/generated/mice-groups.json'),
  readJson('src/data/generated/environments.json'),
  readJson('src/data/locations.json'),
]);

const wanted = wantedImages({ mice, items, groups, environments, regions });
const existing = bucketImages();
const missing = [...wanted].filter(([key]) => !existing.has(key));

console.log(`${wanted.size} images used, ${existing.size} in the bucket, ${missing.length} missing.`);

if (DRY_RUN) {
  for (const [key] of missing) console.log(`  ${key}`);
} else if (missing.length > 0) {
  // Downloads are saved in the bucket's layout, then uploaded in one go.
  const staging = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mouse-rip-images-'));
  let saved = 0;
  const queue = [...missing];
  await Promise.all(
    Array.from({ length: DOWNLOADS_AT_ONCE }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const [key, urls] = next;
        const downloaded = await download(urls);
        const data = downloaded && (await compressImage(downloaded, folderOf(key)));
        if (!data) continue;
        const file = path.join(staging, key);
        await fs.promises.mkdir(path.dirname(file), { recursive: true });
        await fs.promises.writeFile(file, data);
        saved++;
      }
    }),
  );

  if (saved > 0) {
    console.log(`Uploading ${saved} images...`);
    try {
      rclone('copy', staging, REMOTE);
    } catch (error) {
      console.error(`${error.message} The downloads are still in ${staging}.`);
      process.exit(1);
    }
  }
  await fs.promises.rm(staging, { recursive: true, force: true });
  console.log(`Uploaded ${saved} of ${missing.length} missing images.`);
}
