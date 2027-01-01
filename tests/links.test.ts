/**
 * Every on-site link the site makes leads to a page that exists: the resource lists, the guides, search,
 * the sitemap, and the links written into the pages themselves.
 */
import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

import { references, powerPages } from '@/lib/reference';
import { POWER_TYPES } from '@/lib/power-types';
import { pageIconFor, pageIcons } from '@/components/page-icons';
import { fieldTools, guideBook, toolArt } from '@/components/field-guide/tools';
import { markdownPath } from '@/lib/agents/http';
import { indexes } from '@/lib/agents/discovery';
import manifest from '@/app/manifest';
import sitemap from '@/app/sitemap';
import miceGroups from '@/data/generated/mice-groups.json';
import itemIndex from '@/data/generated/game-items-search.json';
import titles from '@/data/generated/titles.json';
import events from '@/data/generated/environments-events.json';
import locationMapPositions from '@/data/location-map-positions.json';
import { getAllMice, getGameItemBySlug, getMiceGroupBySlug, getMouseBySlug } from '@/lib/game-data';
import { itemImageUrl, locationMapImageUrl, titleImageUrl } from '@/lib/image-urls';
import { getStaticSearchRecords } from '@/lib/search';
import { getEventBySlug } from '@/lib/event-records';
import { getEventArea } from '@/lib/event-locations';
import {
  getGuide,
  getLocation,
  getLocationForEnvironment,
  getRelicHunterHints,
  getLocations,
  getResources,
  getResourcesByCategory,
} from '@/lib/site-data';
import { isInternalPath } from '@/utils';

const agentFiles = new Map<string, string>();
const publicPages = sitemap().map(({ url }) => ({ path: new URL(url).pathname, title: url, body: '' }));
for (const page of publicPages) agentFiles.set(markdownPath(page.path), '');
indexes(agentFiles, publicPages);
const ROOT = path.join(import.meta.dir, '..');
const APP = path.join(ROOT, 'src/app');

/** Pages with no [param] in their path, as URL paths. */
const pageFiles = (fs.readdirSync(APP, { recursive: true, encoding: 'utf8' }) as string[]).filter(
  (file) => /(^|\/)page\.tsx$/.test(file) && !file.includes('['),
);
const urlPath = (file: string) => `/${path.dirname(file)}`.replace(/\/\.$/, '') || '/';
const staticPages = new Set(pageFiles.map(urlPath));
/** Pages that only send visitors somewhere else, which a sitemap leaves out. */
const redirects = new Set(
  pageFiles
    .filter((file) => /\b(?:redirect|permanentRedirect)\(/.test(fs.readFileSync(path.join(APP, file), 'utf8')))
    .map(urlPath),
);

const classifications = new Set((itemIndex as { classification: string }[]).map((item) => item.classification));
const regions = new Set(getLocations().map((region) => region.id));
const userscripts = getResourcesByCategory('userscript');
const userscriptTags = new Set(userscripts.flatMap((script) => script.tags ?? []));

/** Whether a link on the site leads somewhere: a page, a generated page that has its data, or a public file. */
function resolves(href: string): boolean {
  const url = new URL(href, 'https://mouse.rip');
  const pathname = decodeURIComponent(url.pathname).replace(/\/$/, '') || '/';
  if (agentFiles.has(pathname)) return true;
  if (pathname === '/.well-known/search')
    return fs.existsSync(path.join(APP, pathname, 'route.ts')) && !!url.searchParams.get('q');
  if (staticPages.has(pathname)) return true;
  if (pathname.startsWith('/reference/')) return [...references, ...powerPages].some((page) => page.href === pathname);
  if (fs.existsSync(path.join(ROOT, 'public', pathname)) && path.extname(pathname)) return true;

  const [, section, slug, extra] = pathname.split('/');
  if (extra && !(section === 'items' && slug === 'type') && !(section === 'userscripts' && slug === 'tags')) {
    return false;
  }
  switch (section) {
    case 'mice':
      return Boolean(getMouseBySlug(slug));
    case 'items':
      return slug === 'type' ? classifications.has(extra) : Boolean(getGameItemBySlug(slug));
    case 'locations':
      return Boolean(getLocation(slug) ?? getEventArea(slug));
    case 'events':
      return Boolean(getEventBySlug(slug));
    case 'regions':
      return regions.has(slug);
    case 'groups':
      return Boolean(getMiceGroupBySlug(slug));
    case 'guides':
      return Boolean(getGuide(slug)) && fs.existsSync(path.join(ROOT, 'src/content/guides', `${slug}.md`));
    case 'userscripts':
      return slug === 'tags' ? userscriptTags.has(extra) : userscripts.some((script) => String(script.id) === slug);
    default:
      return false;
  }
}

const broken = (hrefs: Iterable<string>) => [...new Set(hrefs)].filter((href) => !resolves(href));

describe('the link checker', () => {
  test('knows a good link from a bad one', () => {
    expect(resolves('/reference/power-types/law')).toBe(true);
    expect(resolves('/reference/power-types/unknown')).toBe(false);
    expect(resolves('/reference/crafting')).toBe(true);
    expect(resolves('/items/type/bait')).toBe(true);
    expect(resolves('/mice/glazed')).toBe(true);
    expect(resolves('/mice/glazed.md')).toBe(true);
    expect(resolves('/mice/missing.md')).toBe(false);
    expect(resolves('/.well-known/search?q=glazed')).toBe(true);
    expect(resolves('/.well-known/search')).toBe(false);
    expect(resolves('/mice/rankings?by=gold&mouse=glazed')).toBe(true);
    expect(resolves('/items/type/stat')).toBe(true);
    expect(resolves('/locations/meadow')).toBe(true);
    expect(resolves('/images/stats/luck.png')).toBe(true);
    expect(resolves('/mice/not-a-mouse')).toBe(false);
    expect(resolves('/style-guide')).toBe(true);
    expect(resolves('/style-guide/components')).toBe(true);
    expect(resolves('/field-guide/bark')).toBe(false);
    expect(resolves('/nowhere')).toBe(false);
    expect(resolves('/items/type/nothing')).toBe(false);
  });
});

describe('links that leave the site', () => {
  const external = getResources().filter((resource) => !resource.url.startsWith('/'));

  test('are all https', () => {
    expect(external.filter((resource) => !resource.url.startsWith('https://')).map((resource) => resource.id)).toEqual(
      [],
    );
  });

  // An install button runs someone else's code in a hunter's game session, so where each one points is pinned
  // down here: a changed link has to change this test too, where a reviewer will see it.
  test('every userscript installs from its own Greasy Fork page', () => {
    const scripts = getResources().filter((resource) => resource.category === 'userscript');
    expect(scripts.length).toBeGreaterThan(0);
    const odd = scripts.filter(
      (script) =>
        !/^https:\/\/greasyfork\.org\/en\/scripts\/\d+-[a-z0-9-]+$/.test(script.url) || script.source !== 'GreasyFork',
    );
    expect(odd.map((script) => script.id)).toEqual([]);
  });

  test("extensions install from the browser stores or the project's own repository", () => {
    const allowed = [
      /^https:\/\/chrome\.google\.com\/webstore\/detail\/[a-z0-9-]+\/[a-p]{32}$/,
      /^https:\/\/addons\.mozilla\.org\/en-US\/firefox\/addon\/[a-z0-9-]+\/$/,
      /^https:\/\/github\.com\/(MHCommunity|m-h-c-t)\/[A-Za-z0-9-]+$/,
    ];
    const extensions = getResources().filter((resource) => resource.category === 'extension');
    expect(extensions.length).toBeGreaterThan(0);
    const urls = extensions.flatMap((extension) => [
      extension.url,
      ...(extension.install ?? []).map((link) => link.url),
    ]);
    expect(urls.filter((url) => !allowed.some((pattern) => pattern.test(url)))).toEqual([]);
  });

  test('a link is only called internal when it stays on the site', () => {
    expect(isInternalPath('/mice/glazed')).toBe(true);
    expect(isInternalPath('//example.com/mice')).toBe(false);
    expect(isInternalPath('https://example.com')).toBe(false);
  });
});

describe('fetched data is safe to build pages from', () => {
  // Ids become page addresses and image file names, so they must be plain. The weekly update runs these tests
  // before it commits, which is the only review that data gets.
  test('mouse and item ids are letters, digits and underscores', () => {
    const plain = /^[A-Za-z0-9_]+$/;
    expect(
      getAllMice()
        .filter((mouse) => !plain.test(mouse.type))
        .map((mouse) => mouse.type),
    ).toEqual([]);
    expect((itemIndex as { type: string }[]).filter((item) => !plain.test(item.type)).map((item) => item.type)).toEqual(
      [],
    );
  });

  // The trap effects come from a spreadsheet anyone in the community may be able to edit.
  test('trap effects carry no links', () => {
    const text = fs.readFileSync(path.join(ROOT, 'src/data/generated/trap-effects.json'), 'utf8');
    expect(text.match(/https?:\/\/\S+|www\.\S+|\b[a-z0-9-]+\.(?:com|net|org|io|rip|gg|ly|co)\b/gi) ?? []).toEqual([]);
  });
});

describe('art kept in this repo', () => {
  const exists = (url: string) => fs.existsSync(path.join(ROOT, 'public', url));

  test('the field guide has local art for its shortcuts, map and timers', () => {
    const art = [
      ...Object.values(toolArt).filter((url) => url.startsWith('/')),
      guideBook,
      '/images/field-guide/gnawnia-map.webp',
      ...['forbidden-grove', 'balacks-cove', 'seasonal-garden', 'toxic-spill'].map(
        (slug) => `/images/locations/${slug}.png`,
      ),
    ];
    expect(art.filter((url) => !exists(url))).toEqual([]);
  });

  test('every riddle points to its location page and artwork, including renamed environments', () => {
    for (const id of Object.keys(getRelicHunterHints())) {
      const destination = getLocationForEnvironment(id);
      expect(destination).toBeDefined();
      expect(getLocation(destination!.id)?.environmentId).toBe(id);
      expect(exists('/images/locations/' + destination!.id.replaceAll('_', '-') + '.png')).toBe(true);
    }
  });

  test('every power type has its game icon', () => {
    for (const type of [...POWER_TYPES, 'parental']) expect(exists(`/images/power-types/${type}.png`)).toBe(true);
  });

  test('every title has its icon', () => {
    const missing = (titles as { id: string }[]).map((title) => titleImageUrl(title.id)).filter((url) => !exists(url));
    expect(missing).toEqual([]);
  });

  test('each event location has a picker icon', () => {
    const missing = events.filter(
      ({ id }) => !fs.existsSync(path.join(ROOT, 'public/images/locations/events', id + '.jpg')),
    );
    expect(missing.map(({ id }) => id)).toEqual([]);
  });

  test('every travel map position is a location with its crop', () => {
    const ids = new Set(
      getLocations().flatMap((region) => region.locations.map((location: { id: string }) => location.id)),
    );
    const positioned = Object.keys(locationMapPositions);
    expect(positioned.filter((id) => !ids.has(id))).toEqual([]);
    expect(positioned.map((id) => locationMapImageUrl(id)).filter((url) => !url || !exists(url))).toEqual([]);
  });

  test('small icons use the same art as full-size item pages and social cards', () => {
    expect(itemImageUrl('sb_supply_pack', 'large')).toBe('https://i.mouse.rip/images/items/large/sb-supply-pack.png');
    expect(itemImageUrl('sb_supply_pack')).toBe('https://i.mouse.rip/images/items/icons/large/sb-supply-pack.webp');
    for (const type of ['acronym_weapon', 'denture_base', 'jet_black_acronym_skin', 'temporal_turbine']) {
      const slug = type.replaceAll('_', '-');
      expect(itemImageUrl(type, 'large')).toBe('https://i.mouse.rip/images/items/trap/' + slug + '.png');
      expect(itemImageUrl(slug)).toBe('https://i.mouse.rip/images/items/icons/trap/' + slug + '.webp');
      expect(itemImageUrl(type, 'portrait')).toBe(itemImageUrl(slug));
    }
    expect(itemImageUrl('wooden_base')).toEndWith('/images/items/icons/large/wooden-base.webp');
    expect(itemImageUrl('wooden_base', 'portrait')).toBe(itemImageUrl('wooden_base', 'large'));
    expect(itemImageUrl('clock_winter_past_skin')).toEndWith('/images/items/icons/large/clock-winter-past-skin.webp');
    expect(itemImageUrl('snow_golem_trap_weapon')).toBe(itemImageUrl('snow_golem_trap_hydro_skin'));
    expect(itemImageUrl('snow_golem_trap_weapon', 'trap')).toEndWith('/images/items/trap/snow-golem-trap-weapon.png');
  });
});

describe('links', () => {
  test('resources and userscripts that point at the site', () => {
    expect(broken(getResources().flatMap((resource) => (resource.url.startsWith('/') ? [resource.url] : [])))).toEqual(
      [],
    );
  });

  test('links and images in the guides', () => {
    const hrefs: string[] = [];
    for (const file of fs.readdirSync(path.join(ROOT, 'src/content/guides'))) {
      const text = fs.readFileSync(path.join(ROOT, 'src/content/guides', file), 'utf8');
      for (const match of text.matchAll(/\]\((\/[^)\s]*)\)|(?:href|src)="(\/[^"]*)"/g))
        hrefs.push(match[1] ?? match[2]);
    }
    expect(hrefs.length).toBeGreaterThan(0);
    expect(broken(hrefs)).toEqual([]);
  });

  test('search results', () => {
    const records = getStaticSearchRecords().filter((record) => !record.external);
    expect(broken(records.map((record) => record.href))).toEqual([]);
  });

  test('search and the tools directory have icons for every internal destination', () => {
    const pages = getStaticSearchRecords().filter((record) => record.kind === 'page');
    const tools = getResourcesByCategory('tool').filter((item) => isInternalPath(item.url));
    expect(pages.filter(({ href }) => !pageIconFor(href))).toEqual([]);
    expect(tools.filter(({ url }) => !pageIconFor(url))).toEqual([]);
    for (const { href } of fieldTools) expect(pageIconFor(href)).toBe(pageIcons[href]);
    expect(pageIconFor('/catch-rate-estimator?location=meadow')).toBe(pageIcons['/catch-rate-estimator']);
    expect(pageIconFor('/#timers-heading')).toBe(pageIcons['/#timers-heading']);
    expect(pageIconFor('/reference/crafting')).toBe(pageIcons['/tools']);
    expect(pageIconFor('/reference/mechanics')).toBe(pageIcons['/guides']);
  });

  test('homepage tools each have a distinct icon', () => {
    const icons = fieldTools.map(({ href }) => pageIcons[href]);
    expect(new Set(icons.map(({ icon }) => icon)).size).toBe(fieldTools.length);
  });

  test('installed app shortcuts open searchable destinations and have local icons', () => {
    const { id, shortcuts = [] } = manifest();
    expect(id).toBe('/');
    expect(shortcuts.map(({ name }) => name)).toEqual(['Catch rate', 'Minlucks', 'Timers']);
    const destinations = new Set(getStaticSearchRecords().map(({ href }) => href));
    for (const { url, icons = [] } of shortcuts) {
      expect(destinations.has(url)).toBe(true);
      expect(icons.length).toBeGreaterThan(0);
      expect(broken(icons.map(({ src }) => src))).toEqual([]);
    }
  });

  test('every page in the sitemap', () => {
    const entries = sitemap();
    expect(entries.length).toBeGreaterThan(5000);
    expect(broken(entries.map((entry) => entry.url))).toEqual([]);
    for (const entry of entries) expect(entry.url.startsWith('https://mouse.rip')).toBe(true);
  });

  test('the sitemap lists public pages and omits direct-link pages', () => {
    const listed = new Set(sitemap().map((entry) => new URL(entry.url).pathname.replace(/\/$/, '') || '/'));
    expect([...staticPages].filter((page) => !listed.has(page) && !redirects.has(page)).sort()).toEqual([
      // The estimator's share path: the same page as /catch-rate-estimator, which is the one listed.
      '/catch-rate-estimator/s',
      '/snowball-solver/data',
      '/style-guide',
      '/style-guide/components',
    ]);
    expect([...listed].filter((page) => page.startsWith('/field-guide/'))).toEqual([]);
  });

  test('links written into the pages and components', () => {
    const hrefs: string[] = [];
    const files = (fs.readdirSync(path.join(ROOT, 'src'), { recursive: true, encoding: 'utf8' }) as string[]).filter(
      (file) => /\.tsx?$/.test(file),
    );
    for (const file of files) {
      const text = fs.readFileSync(path.join(ROOT, 'src', file), 'utf8');
      // Plain string links only: href="/x", href={'/x'}, href: '/x'.
      for (const match of text.matchAll(/href(?:=|:\s*|=\{)\s*["'](\/[^"'`${}]*)["']/g)) hrefs.push(match[1]);
    }
    expect(hrefs.length).toBeGreaterThan(20);
    expect(broken(hrefs)).toEqual([]);
  });
});

describe('data that links to other data', () => {
  test('every mouse in a group exists', () => {
    const ids = new Set(getAllMice().map((mouse) => mouse.id));
    const missing = (miceGroups as { id: string; mouse_ids: number[] }[]).flatMap((group) =>
      group.mouse_ids.filter((id) => !ids.has(id)).map((id) => `${group.id}: ${id}`),
    );
    expect(missing).toEqual([]);
  });

  test('location ids are unique and every location has its game environment', () => {
    const all = getLocations().flatMap((region) => region.locations);
    expect(new Set(all.map((location) => location.id)).size).toBe(all.length);
    expect(all.filter((location) => !getLocation(location.id)?.environmentId).map((location) => location.name)).toEqual(
      [],
    );
  });
});
