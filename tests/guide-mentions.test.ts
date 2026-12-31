import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  GUIDE_BODIES,
  guideMentions,
  guideSectionIds,
  indexGuideMentions,
  parseGuideLinks,
} from '@/lib/guide-mentions';
import { getOnSiteGuides } from '@/lib/site-data';

const GUIDES_DIR = join(process.cwd(), 'src/content/guides');

const body = `Intro links to [Glazy](/mice/glazed).

## Fort Rox basics

Bring [Gouda](/items/gouda-cheese) and visit [Fort Rox](/locations/fort-rox#shop).

\`\`\`
## Not a heading
[ignored](/items/ignored)
\`\`\`

### The [Meadow](/locations/meadow) *loop*

[Gouda](/items/gouda-cheese?x=1) again, and an [outside link](https://example.com/items/x).
`;

describe('parseGuideLinks', () => {
  test('finds item, mouse, and location links with the section they sit under', () => {
    const links = parseGuideLinks(body);
    expect(links).toContainEqual({ kind: 'mice', slug: 'glazed' });
    expect(links).toContainEqual({
      kind: 'items',
      slug: 'gouda-cheese',
      section: { id: 'fort-rox-basics', title: 'Fort Rox basics' },
    });
    expect(links).toContainEqual({
      kind: 'locations',
      slug: 'fort-rox',
      section: { id: 'fort-rox-basics', title: 'Fort Rox basics' },
    });
    // A link in a heading belongs to the section it starts.
    expect(links).toContainEqual({
      kind: 'locations',
      slug: 'meadow',
      section: { id: 'the-meadow-loop', title: 'The Meadow loop' },
    });
    expect(links).toContainEqual({
      kind: 'items',
      slug: 'gouda-cheese',
      section: { id: 'the-meadow-loop', title: 'The Meadow loop' },
    });
    expect(links.some((link) => link.slug === 'ignored' || link.slug === 'x')).toBe(false);
    expect(links).toHaveLength(5);
  });

  test('section ids match the rendered headings', () => {
    expect([...guideSectionIds(body)]).toEqual(['fort-rox-basics', 'the-meadow-loop']);
  });
});

describe('indexGuideMentions', () => {
  test('lists each guide once per page, with every section that mentions it', () => {
    const index = indexGuideMentions([
      { slug: 'fort-rox', name: 'Fort Rox guide', href: '/guides/fort-rox', body },
      { slug: 'other', name: 'Other Guide', href: '/guides/other', body: '[Gouda](/items/gouda-cheese)' },
    ]);
    expect(index.get('items/gouda-cheese')).toEqual([
      {
        guide: { slug: 'fort-rox', name: 'Fort Rox guide', href: '/guides/fort-rox' },
        sections: [
          { id: 'fort-rox-basics', title: 'Fort Rox basics' },
          { id: 'the-meadow-loop', title: 'The Meadow loop' },
        ],
      },
      { guide: { slug: 'other', name: 'Other Guide', href: '/guides/other' }, sections: [] },
    ]);
    expect(index.get('mice/glazed')?.[0].sections).toEqual([]);
  });
});

describe('the on-site guides', () => {
  test('every guide file is bundled, and matches the file on disk', () => {
    const files = readdirSync(GUIDES_DIR).filter((file) => file.endsWith('.md'));
    expect(Object.keys(GUIDE_BODIES).sort()).toEqual(files.map((file) => file.replace(/\.md$/, '')).sort());
    for (const file of files) {
      expect(GUIDE_BODIES[file.replace(/\.md$/, '')]).toBe(readFileSync(join(GUIDES_DIR, file), 'utf8'));
    }
  });

  test('every on-site guide has a body', () => {
    for (const { url } of getOnSiteGuides()) expect(GUIDE_BODIES[url.slice('/guides/'.length)]).toBeString();
  });

  test('the trap progression guide mentions the RhinoBot under Physical', () => {
    expect(guideMentions('items', 'rhinobot-weapon')).toContainEqual({
      guide: { slug: 'trap-progression', name: 'Trap and base progression guide', href: '/guides/trap-progression' },
      sections: expect.arrayContaining([{ id: 'physical', title: 'Physical' }]),
    });
  });

  test('mouse and location pages can look up their mentions too', () => {
    expect(guideMentions('locations', 'fort-rox').some(({ guide }) => guide.slug === 'fort-rox')).toBe(true);
    expect(guideMentions('mice', 'not-a-mouse')).toEqual([]);
  });
});
