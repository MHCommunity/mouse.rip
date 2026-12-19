import { expect, test } from 'bun:test';

import { parse } from '@/lib/field-notes';

const recent = (...hrefs: string[]) =>
  parse(JSON.stringify({ recent: hrefs.map((href) => ({ name: 'Page', href })), setups: [] })).recent.map(
    (page) => page.href,
  );

test('recent pages keep site paths, including the ones with underscores', () => {
  const paths = [
    '/mice/glazed',
    '/groups/rift_walkers',
    '/items/type/crafting_item',
    '/locations/cerulean_skyport',
    '/reference/power-types/draconic',
  ];
  expect(recent(...paths)).toEqual(paths);
});

test('recent pages drop anything that is not a path on this site', () => {
  expect(
    recent(
      '//evil.example',
      '//evil.example/mice/glazed',
      'https://evil.example/mice/glazed',
      'javascript:alert(1)',
      '/\\evil.example',
      '/mice/glazed?next=//evil.example',
      'mice/glazed',
      '/',
      '',
    ),
  ).toEqual([]);
});

test('stored notes that are not the expected shape read as empty', () => {
  expect(parse('')).toEqual({ recent: [], setups: [] });
  expect(parse('not json')).toEqual({ recent: [], setups: [] });
  expect(parse(JSON.stringify({ recent: 'soon', setups: [{ name: 'Mine' }] }))).toEqual({ recent: [], setups: [] });
});
