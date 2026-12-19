/**
 * Each redirect in src/lib/redirects.ts leads straight to a page that exists, and nothing the site lists or finds
 * in search is an address that redirects.
 */
import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

import sitemap from '@/app/sitemap';
import { redirects } from '@/lib/redirects';
import { getStaticSearchRecords } from '@/lib/search';

const ROOT = path.join(import.meta.dir, '..');
const pathOf = (href: string) => new URL(href, 'https://mouse.rip').pathname.replace(/\/$/, '') || '/';
const pageFile = (pathname: string) => path.join(ROOT, 'src/app', pathname, 'page.tsx');

const listed = new Set(sitemap().map(({ url }) => pathOf(url)));
const sources = new Set(redirects.map(({ source }) => source));

/** A page in the sitemap, a page with no [param] in its path, or a file in public. */
function exists(pathname: string): boolean {
  if (listed.has(pathname) || fs.existsSync(pageFile(pathname))) return true;
  return Boolean(path.extname(pathname)) && fs.existsSync(path.join(ROOT, 'public', pathname));
}

/** Whether a page only sends its visitors somewhere else. */
function redirectsAway(pathname: string): boolean {
  const file = pageFile(pathname);
  return fs.existsSync(file) && /\b(?:redirect|permanentRedirect)\(/.test(fs.readFileSync(file, 'utf8'));
}

describe('redirects', () => {
  test('each address redirects once', () => {
    expect(sources.size).toBe(redirects.length);
  });

  test('no redirect leads to another redirect', () => {
    const chained = redirects.filter(({ destination }) => {
      const target = pathOf(destination);
      return sources.has(target) || redirectsAway(target);
    });
    expect(chained.map(({ source }) => source)).toEqual([]);
  });

  test('every redirect leads to a page or file that exists', () => {
    expect(redirects.filter(({ destination }) => !exists(pathOf(destination))).map(({ source }) => source)).toEqual([]);
  });

  test('no redirect takes over a page that exists', () => {
    expect([...sources].filter((source) => listed.has(source) || fs.existsSync(pageFile(source)))).toEqual([]);
  });

  test('the sitemap lists no address that redirects', () => {
    expect([...listed].filter((page) => sources.has(page) || redirectsAway(page))).toEqual([]);
  });

  test('search finds no address that redirects', () => {
    const internal = getStaticSearchRecords().filter((record) => !record.external);
    expect(internal.length).toBeGreaterThan(0);
    expect(
      internal.filter(({ href }) => sources.has(pathOf(href)) || redirectsAway(pathOf(href))).map(({ href }) => href),
    ).toEqual([]);
  });

  test('the check catches a chain, a missing page, and a page that redirects', () => {
    expect(sources.has('/cre')).toBe(true);
    expect(exists('/catch-rate-estimator')).toBe(true);
    expect(exists('/images/logo-72.png')).toBe(true);
    expect(exists('/reference/cheese')).toBe(false);
    expect(exists('/nowhere')).toBe(false);
    expect(redirectsAway('/hunt-data')).toBe(true);
    expect(redirectsAway('/tools')).toBe(false);
  });
});
