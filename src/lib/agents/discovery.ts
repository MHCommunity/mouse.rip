import { createHash } from 'node:crypto';
import { getGuideBody } from '@/app/guides/[slug]/guide-content';
import { formatMonth, sourceName } from '../guide-credits';
import { getOnSiteGuides } from '../site-data';
import { listFormat } from './markdown';
import { TOOL_PATHS } from '../tool-paths';
import { markdownPath, origin } from './http';
import type { Page } from './documents';

export const skillPath = '/.well-known/agent-skills/mousehunt/SKILL.md';
const description =
  'Find MouseHunt strategies, look up mice and items, interpret hunt samples, and calculate catch rates.';
const skill = `---
name: mousehunt
description: ${description}
---
# MouseHunt on mouse.rip

Use [site search](https://mouse.rip/.well-known/search?q=valour+rift) for guides, tools, and resources. Set format=json for structured results. Start with [the index](https://mouse.rip/llms.txt) or [the sitemap](https://mouse.rip/sitemap.xml). Append .md to a page path, send Accept: text/markdown, or use ?format=markdown. The home document is /index.md. Cite the HTML URL in the frontmatter.

## Connect to the game API

If your client supports remote MCP, use Streamable HTTP at https://api.mouse.rip/mcp without credentials. Follow the [connection guide](https://api.mouse.rip/docs/mcp). Its tools take names as hunters write them, such as SB or BWR.

- Where to hunt a mouse: where_to_catch. Add period, such as "GWH 2025" or "3 months", for one event or a recent window. mouse_loot takes period too.
- What to use: best_setup with the weapons, bases, and charms the hunter owns, or catch_rate with a weapon, base, charm, location, and cheese. Gear counts location and per-mouse effects that the game's totals leave out.
- How to get an item: item_sources. Set include_drop_rates for the best places to farm it.
- Crafting and calculators: calculate, for crafting with batch rounding and leftovers, essences, the Queso pump, Valour Rift floors, rank-ups, the Furoma Rift battery, and Floating Islands runs.
- Strategy, mechanics, and terms: guides, which searches the mouse.rip guides and glossary.
- Maps and prices: plan_map with every mouse left on the map, and market_price, market_history, or market_rank.

## Calculate and compare

See [runnable examples](https://mouse.rip/agents.md) for inputs, units, and assumptions. In browsers with WebMCP use search_site, get_page_markdown, get_mouse, get_item, find_item_sources, get_minimum_luck, calculate_catch_rate, and compare_setups. Supply public identifiers and explicit stats.

## Look up a record

Use [game search](https://api.mouse.rip/search?q=sb) for names or abbreviations such as SB. Check the resource kind before choosing a match. API types use underscores. Mouse and item page slugs replace those underscores with hyphens. Use numeric game IDs for sources and uses. Consult the [API reference](https://api.mouse.rip/docs) for field units and required parameters.

- Where can I get Magic Essence? Read [sources](https://api.mouse.rip/items/211/sources) and [uses](https://api.mouse.rip/items/211/uses). Check event dates, retirement, and requirements. A historical sighting does not establish current availability. Treat missing records as unknown.
- Where should I hunt Acolyte? Compare [recorded setups](https://mouse.rip/mice/acolyte.md) by cheese, stage, charm, and sample size. Treat small or inferred samples as estimates.
- What should I buy next? Ask for rank, budget, and owned gear. Read [trap progression](https://mouse.rip/guides/trap-progression.md), compare setups, and check [market prices](https://api.mouse.rip/markethunt/prices) with trade dates. Guides reflect their authors' strategies and publication dates.
- Can I guarantee a catch? Check minimum luck for the chosen power type. For example, [calculate against Acolyte](https://api.mouse.rip/catch-rate?mouse=acolyte&power=1000&luck=10&power_type=forgotten) using total equipped stats. This REST endpoint gives catch_rate as a fraction from 0 to 1. The MCP tools give catch_pct as a percentage.

Attraction is the chance of encountering a mouse. Catch rate measures how often you catch a mouse once you attract it. Drop chance measures how often a catch yields the item. Average quantity per catch can exceed one. The estimator reports catch rate per encounter. Multiply that rate by encounters per 100 hunts to get catches per 100 hunts. The reported catches per 100 hunts already include attraction.

The snapshot_date field marks the catalog revision. Individual hunt samples may be older. Check [API versions](https://api.mouse.rip/versions) for changes and use current API results when freshness matters. Never request account credentials or assume access to a hunter's inventory.
`;

export function guides(): Page[] {
  return getOnSiteGuides().map(
    ({ name, url, authors, originalAuthors, sourceUrl, published, updated, description }) => {
      const body = getGuideBody(url.slice('/guides/'.length));
      if (!body) throw new Error('Missing guide ' + url);
      return {
        path: url,
        title: name,
        meta: { authors, original_authors: originalAuthors, source: sourceUrl, published, updated, description },
        body: [
          description,
          body
            .replace(/^<div aria-hidden="true".*$/gm, '')
            // Adjacent seed icons have separate labels in the same table cell.
            .replace(/<\/div>[ \t]*<div\b[^>]*>/gi, ' + ')
            .replace(/<img\b[^>]*alt=""[^>]*>|<\/?(?:div|span)\b[^>]*>/g, '')
            .replace(/<br\s*\/?>/gi, ', ')
            .trim(),
          // The guide page's footer.
          [
            authors?.length && 'By ' + listFormat.format(authors) + '.',
            originalAuthors?.length && 'Originally by ' + listFormat.format(originalAuthors) + '.',
            sourceUrl && 'First published on [' + sourceName(sourceUrl) + '](' + sourceUrl + ').',
            updated && 'Updated ' + formatMonth(updated) + '.',
          ]
            .filter(Boolean)
            .join(' '),
        ]
          .filter(Boolean)
          .join('\n\n'),
      };
    },
  );
}

const sections = [
  'guides',
  'mice',
  'items',
  'locations',
  'regions',
  'groups',
  'events',
  'tools',
  'reference',
  'userscripts',
];
export function indexes(files: Map<string, string>, pages: Page[]) {
  const link = (p: Page) => '- [' + p.title + '](' + origin + markdownPath(p.path) + ')';
  const list = (rows: Page[]) => rows.map(link).join('\n');
  const root = [
    '# mouse.rip',
    '',
    '> MouseHunt guides, tools, and community game data. Use .md or Accept: text/markdown for public pages.',
    '',
    '## Start here',
    '',
    ...[
      '/guides/trap-progression',
      '/guides/rank-progression',
      '/catch-rate-estimator',
      '/best-setup',
      '/minlucks',
      '/agents',
      '/about',
    ].flatMap((path) => pages.filter((p) => p.path === path).map(link)),
    '',
    '## Browse',
    '',
  ];
  for (const section of sections) {
    const rows = pages.filter((p) =>
      section === 'tools' ? TOOL_PATHS.includes(p.path) : p.path.startsWith('/' + section + '/'),
    );
    if (!rows.length) continue;
    if (section === 'items')
      rows.sort((a, b) => Number(b.path.startsWith('/items/type/')) - Number(a.path.startsWith('/items/type/')));
    const path = '/' + section + '/llms.txt';
    const title = section[0].toUpperCase() + section.slice(1);
    root.push('- [' + title + '](' + origin + path + ')');
    files.set(path, '# ' + title + '\n\n' + list(rows) + '\n');
    if (section === 'guides') {
      files.set('/guides/llms-full.txt', rows.map((p) => files.get(markdownPath(p.path))).join('\n---\n\n'));
      root.push('- [All hosted guides in full](https://mouse.rip/guides/llms-full.txt)');
    }
  }
  for (const page of pages.filter((p) => p.path.startsWith('/items/type/'))) {
    const path = page.path + '/llms.txt';
    files.set(
      path,
      '# ' +
        page.title +
        '\n\n' +
        list(pages.filter((p) => p.meta?.classification === page.path.split('/').at(-1))) +
        '\n',
    );
    files.set(
      '/items/llms.txt',
      files.get('/items/llms.txt')!.replace(link(page), link(page) + ' ([Index](' + origin + path + '))'),
    );
  }
  root.push(
    '',
    '## Data and instructions',
    '',
    '- [Site search](https://mouse.rip/.well-known/search?q=valour+rift): replace q with your query.',
    '- [Remote MCP server](https://api.mouse.rip/docs/mcp): Streamable HTTP at https://api.mouse.rip/mcp, no sign-in. Covers game data, catch rates, best setups, the calculators, and the guides.',
    '- [MouseHunt agent skill](' + origin + skillPath + ')',
    '- [Game API](https://api.mouse.rip/docs) and [OpenAPI](https://api.mouse.rip/openapi)',
    '- [Sitemap](https://mouse.rip/sitemap.xml)',
    '',
    'Hunt samples come from [MHCT](https://mhct.win/). Some game data comes from [MH-Tools](https://tsitu.github.io/MH-Tools/). Check [Markethunt](https://markethunt.win/) for price history.',
    '',
  );
  files.set('/llms.txt', root.join('\n'));
  const json = (path: string, data: unknown) => files.set('/.well-known/' + path, JSON.stringify(data, null, 2) + '\n');
  files.set(skillPath, skill);
  json('agent-skills/index.json', {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [
      {
        name: 'mousehunt',
        type: 'skill-md',
        description,
        url: origin + skillPath,
        digest: 'sha256:' + createHash('sha256').update(skill).digest('hex'),
      },
    ],
  });
  json('search/openapi.json', {
    openapi: '3.1.0',
    info: { title: 'MouseHunt site search', version: '1.0.0' },
    servers: [{ url: origin }],
    paths: {
      '/.well-known/search': {
        get: {
          operationId: 'searchSite',
          summary: 'Search guides, tools, and game records',
          parameters: [
            { name: 'q', in: 'query', required: true, schema: { type: 'string', minLength: 1, maxLength: 100 } },
            { name: 'format', in: 'query', schema: { type: 'string', enum: ['markdown', 'json'] } },
          ],
          responses: {
            200: {
              description: 'Up to ten ranked matches',
              content: {
                'text/markdown': { schema: { type: 'string' } },
                'application/json': {
                  schema: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: { type: 'string' },
                        kind: { type: 'string' },
                        url: { type: 'string' },
                        markdown: { type: 'string' },
                        description: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
            400: { description: 'Missing or invalid query or format' },
          },
        },
      },
    },
  });
  json('api-catalog', {
    linkset: [
      {
        anchor: origin + '/.well-known/search',
        'service-desc': [{ href: origin + '/.well-known/search/openapi.json', type: 'application/json' }],
        'service-doc': [{ href: origin + skillPath, type: 'text/markdown' }],
      },
      {
        anchor: 'https://api.mouse.rip/mcp',
        'service-doc': [{ href: 'https://api.mouse.rip/docs/mcp', type: 'text/html' }],
      },
      {
        anchor: 'https://api.mouse.rip/',
        'service-desc': [{ href: 'https://api.mouse.rip/openapi', type: 'application/json' }],
        'service-doc': [{ href: 'https://api.mouse.rip/docs', type: 'text/html' }],
      },
    ],
  });
  // The AI Catalog names the media type `mediaType` and Agentic Resource Discovery names it `type`. Send both.
  const entry = (displayName: string, type: string, query: string, source: { url: string } | { data: object }) => ({
    identifier: 'urn:air:mouse.rip:' + displayName.toLowerCase().replaceAll(' ', '-'),
    displayName,
    description: query,
    mediaType: type,
    type,
    ...source,
    representativeQueries: [query],
  });
  json('ai-catalog.json', {
    specVersion: '1.0',
    host: { displayName: 'mouse.rip', identifier: 'mouse.rip' },
    entries: [
      entry('Site index', 'text/plain', 'Where are the MouseHunt guides?', { url: origin + '/llms.txt' }),
      entry('Game API', 'application/linkset+json', 'Which mice drop this item?', {
        url: origin + '/.well-known/api-catalog',
      }),
      entry('MouseHunt skill', 'application/json', 'How do I calculate a catch rate?', {
        url: origin + '/.well-known/agent-skills/index.json',
      }),
      // The API publishes no server card of its own, so this entry carries one.
      entry('MouseHunt MCP server', 'application/mcp-server-card+json', 'Where should I hunt this mouse?', {
        data: {
          name: 'mousehunt',
          title: 'MouseHunt game data',
          description:
            "Read-only MouseHunt data: mice, items, locations, hunt records, and Marketplace prices, with catch rates and best setups from owned gear, and mouse.rip's calculators and guides.",
          endpoint: 'https://api.mouse.rip/mcp',
          transport: 'http',
          authentication: 'none',
        },
      }),
    ],
  });
}
