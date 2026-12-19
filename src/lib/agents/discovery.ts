import { createHash } from 'node:crypto';
import { getGuideBody } from '@/app/guides/[slug]/guide-content';
import { getOnSiteGuides } from '../site-data';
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

If your client supports remote MCP, use Streamable HTTP at https://api.mouse.rip/mcp without credentials. Follow the [connection guide](https://api.mouse.rip/docs/mcp). Use where_to_catch for hunt recommendations, item_sources for acquisition, plan_map for clues, and market_history for past prices. Use site search for strategy guides.

## Calculate and compare

See [runnable examples](https://mouse.rip/agents.md) for inputs, units, and assumptions. In browsers with WebMCP use search_site, get_page_markdown, get_mouse, get_item, find_item_sources, get_minimum_luck, calculate_catch_rate, and compare_setups. Supply public identifiers and explicit stats.

## Look up a record

Use [game search](https://api.mouse.rip/search?q=sb) for names or abbreviations such as SB. Check the resource kind before choosing a match. API types use underscores. Mouse and item page slugs replace those underscores with hyphens. Use numeric game IDs for sources and uses. Consult the [API reference](https://api.mouse.rip/docs) for field units and required parameters.

- Where can I get Magic Essence? Read [sources](https://api.mouse.rip/items/211/sources) and [uses](https://api.mouse.rip/items/211/uses). Check event dates, retirement, and requirements. A historical sighting does not establish current availability. Treat missing records as unknown.
- Where should I hunt Acolyte? Compare [recorded setups](https://mouse.rip/mice/acolyte.md) by cheese, stage, charm, and sample size. Treat small or inferred samples as estimates.
- What should I buy next? Ask for rank, budget, and owned gear. Read [trap progression](https://mouse.rip/guides/trap-progression.md), compare setups, and check [market prices](https://api.mouse.rip/markethunt/prices) with trade dates. Guides reflect their authors' strategies and publication dates.
- Can I guarantee a catch? Check minimum luck for the chosen power type. For example, [calculate against Acolyte](https://api.mouse.rip/catch-rate?mouse=acolyte&power=1000&luck=10&power_type=forgotten) using total equipped stats. The API catch_rate is a fraction.

Attraction is the chance of encountering a mouse. Catch rate measures how often you catch a mouse once you attract it. Drop chance measures how often a catch yields the item. Average quantity per catch can exceed one. The estimator reports catch rate per encounter. Multiply that fraction by encounters per 100 hunts to get catches per 100 hunts. The reported catches per 100 hunts already include attraction.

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
        body: body
          .replace(/^<div aria-hidden="true".*$/gm, '')
          // Adjacent seed icons have separate labels in the same table cell.
          .replace(/<\/div>[ \t]*<div\b[^>]*>/gi, ' + ')
          .replace(/<img\b[^>]*alt=""[^>]*>|<\/?(?:div|span)\b[^>]*>/g, '')
          .replace(/<br\s*\/?>/gi, ' · '),
      };
    },
  );
}

const sections = ['guides', 'mice', 'items', 'locations', 'regions', 'groups', 'tools', 'reference', 'userscripts'];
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
    '- [Site search](https://mouse.rip/.well-known/search?q=valour+rift) · replace q with your query.',
    '- [Remote MCP server](https://api.mouse.rip/docs/mcp) · Streamable HTTP at https://api.mouse.rip/mcp',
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
          description: 'Read-only lookups of mice, items, locations, hunt records, and Marketplace prices.',
          endpoint: 'https://api.mouse.rip/mcp',
          transport: 'http',
          authentication: 'none',
        },
      }),
    ],
  });
}
