import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { itemArtwork } from '../src/lib/image-urls.ts';
import { WEBP_COPIES, compressImage, folderOf, webpCopy } from './compress-image.js';
import { imageType } from './image-signature.js';
import { animatedIconKey, itemIcons } from './item-icon.js';

// Puts the images the site serves into the i.mouse.rip R2 bucket, from the data `update:data` already saved.
// Only images the bucket doesn't have yet are downloaded, and they're uploaded together at the end. Large item and
// mouse pictures are made smaller first (see compress-image.js).
//
// Needs rclone with a remote for the bucket. IMAGES_REMOTE names it (default "imouserip:i-mouse-rip").
// Pass --dry-run to list what's missing without downloading or uploading anything.
// --local-icons builds just the item icons in public/ without contacting the bucket through rclone.

const root = path.join(import.meta.dir, '..');
const REMOTE = process.env.IMAGES_REMOTE ?? 'imouserip:i-mouse-rip';
const DRY_RUN = process.argv.includes('--dry-run');
const LOCAL_ICONS = process.argv.includes('--local-icons');
const ICON_DIR = 'images/items/icons/';
const MIRROR = process.env.IMAGES_DIR;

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
      console.error(`Skipping ${url}: expected an HTTPS URL from a game art host.`);
      continue;
    }
    if (MIRROR && LOCAL_ICONS) {
      const { hostname, pathname } = new URL(url);
      if (hostname !== 'i.mouse.rip') continue;
      const file = path.join(MIRROR, pathname);
      if (!fs.existsSync(file)) continue;
      const bytes = await fs.promises.readFile(file);
      if (imageType(bytes)) return bytes;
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
function wantedImages({ portraits, mice, items, groups, environments, regions }) {
  const wanted = new Map();
  const want = (urls, key) => {
    const list = [urls].flat().filter(Boolean);
    if (key && list.length > 0 && !wanted.has(key)) wanted.set(key, list);
  };

  for (const versions of Object.values(portraits)) {
    for (const stem of Object.values(versions)) {
      want(`https://www.mousehuntgame.com/images/mice/large/${stem}.jpg`, imagePath(stem, 'mice', 'portraits', 'webp'));
    }
  }

  for (const mouse of mice) {
    for (const size of ['large', 'square', 'thumbnail']) {
      want(mouse.images?.[size], imagePath(mouse.type, 'mice', size, 'png'));
    }
    // A 160px copy of the square picture. The bucket's own copy comes first; a new mouse's isn't there yet.
    const square = imagePath(mouse.type, 'mice', 'square', 'png');
    want(
      [square && `https://i.mouse.rip/${square}`, mouse.images?.square],
      imagePath(mouse.type, 'mice', 'card', 'webp'),
    );
  }

  for (const item of items) {
    const images = item.images ?? {};
    const large = [images.upscaled, images.transparent_large, images.best, images.large, images.thumbnail];
    want(large, imagePath(item.type, 'items', 'large', 'png'));
    want(
      [images.transparent, images.thumbnail, images.best, images.large],
      imagePath(item.type, 'items', 'thumbnail', 'png'),
    );
    // The site also uses this cutout for equipment without upscaled art.
    want(images.trap, imagePath(item.type, 'items', 'trap', 'png'));

    // Prefer the mapped upscales. For game-hosted art, reuse the copy on our image
    // host, falling back to the API sources when a new item has no copy yet.
    const { folder, slug: artSlug } = itemArtwork(item.type);
    if (artSlug !== slug(item.type)) continue; // Shares another item's icon.
    const source = imagePath(item.type, 'items', folder, 'png');
    const urls = folder === 'trap' ? [images.trap] : large;
    const mapped = images.upscaled?.startsWith('https://i.mouse.rip/') ? images.upscaled : null;
    want([mapped, `https://i.mouse.rip/${source}`, ...urls], imagePath(item.type, 'items', 'icons', folder, 'webp'));
  }

  for (const group of groups) {
    const banner = imagePath(group.id, 'mice', 'groups', 'jpg');
    want(group.banner, banner);
    // The pages show a WebP copy; the JPEG stays for social cards.
    if (group.banner)
      want([banner && `https://i.mouse.rip/${banner}`, group.banner], imagePath(group.id, 'mice', 'groups', 'webp'));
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

const [portraits, mice, items, groups, environments, regions] = await Promise.all([
  readJson('src/data/generated/mice-image-variants.json'),
  readJson('src/data/generated/mice.json'),
  readJson('src/data/generated/game-items.json'),
  readJson('src/data/generated/mice-groups.json'),
  readJson('src/data/generated/environments.json'),
  readJson('src/data/locations.json'),
]);

const wanted = wantedImages({ portraits, mice, items, groups, environments, regions });

/** Moving versions of icons saved in this run, by bucket path. */
const animatedIcons = new Set();
const ANIMATED_ICON_DIR = animatedIconKey(ICON_DIR);
const ANIMATED_ICONS_FILE = 'src/data/generated/item-animated-icons.json';

/**
 * Tells the site which icons have a moving version to swap in: "large/cerulean-chrome-ingot-stat-item" and so on.
 * Taken from what's in the bucket, so the list is right however the files got there.
 */
async function writeAnimatedIconList(keys) {
  const list = [...keys]
    .filter((key) => key.startsWith(ANIMATED_ICON_DIR) && key.endsWith('.webp'))
    .map((key) => key.slice(ANIMATED_ICON_DIR.length, -'.webp'.length))
    .toSorted();
  await fs.promises.writeFile(path.join(root, ANIMATED_ICONS_FILE), JSON.stringify(list) + '\n');
}

async function saveImages(entries, directory) {
  let saved = 0;
  const queue = [...entries];
  await Promise.all(
    Array.from({ length: DOWNLOADS_AT_ONCE }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const [key, urls] = next;
        const downloaded = await download(urls);
        if (!downloaded) {
          console.error(`No source found for ${key}`);
          continue;
        }
        const folder = folderOf(key);
        const icons = key.startsWith(ICON_DIR) ? await itemIcons(downloaded, folder === ICON_DIR + 'trap') : null;
        if (icons?.animated) {
          // Too big to be the icon itself: saved beside it, for the site to swap in once the still one is showing.
          const moving = path.join(directory, animatedIconKey(key));
          await fs.promises.mkdir(path.dirname(moving), { recursive: true });
          await fs.promises.writeFile(moving, icons.animated);
          animatedIcons.add(animatedIconKey(key));
        }
        const data = icons
          ? icons.icon
          : key.endsWith('.webp') && folder in WEBP_COPIES
            ? await webpCopy(downloaded, folder)
            : await compressImage(downloaded, folder);
        const file = path.join(directory, key);
        await fs.promises.mkdir(path.dirname(file), { recursive: true });
        await fs.promises.writeFile(file, data);
        saved++;
      }
    }),
  );

  return saved;
}

async function updateBucket() {
  const existing = bucketImages();
  const missing = [...wanted].filter(([key]) => !existing.has(key));
  console.log(`${wanted.size} images used, ${existing.size} in the bucket, ${missing.length} missing.`);
  if (DRY_RUN || !missing.length) {
    for (const [key] of missing) console.log(`  ${key}`);
    if (!DRY_RUN) await writeAnimatedIconList(existing);
    return;
  }
  // Downloads are saved in the bucket's layout, then uploaded in one go.
  const staging = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mouse-rip-images-'));
  const saved = await saveImages(missing, staging);
  if (saved > 0) {
    console.log(`Uploading ${saved} images...`);
    try {
      rclone('copy', staging, REMOTE, '--ignore-existing');
    } catch (error) {
      console.error(`${error.message} The downloads are still in ${staging}.`);
      process.exit(1);
    }
  }
  await fs.promises.rm(staging, { recursive: true, force: true });
  console.log(`Uploaded ${saved} of ${missing.length} missing images.`);
  await writeAnimatedIconList([...existing, ...animatedIcons]);
  // Keep successful uploads for the next run, but don't publish a catalog with missing artwork.
  if (saved !== missing.length) process.exitCode = 1;
}

if (LOCAL_ICONS) {
  const icons = [...wanted].filter(([key]) => key.startsWith(ICON_DIR));
  if (DRY_RUN) {
    for (const [key] of icons) console.log(`  ${key}`);
  } else {
    const saved = await saveImages(icons, path.join(root, 'public'));
    console.log(`Generated ${saved} of ${icons.length} icons in public/${ICON_DIR}`);
    if (saved !== icons.length) process.exitCode = 1;
  }
} else {
  await updateBucket();
}
