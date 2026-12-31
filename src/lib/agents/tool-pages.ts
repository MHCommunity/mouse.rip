import { getStaticSearchRecords, pageTitle } from '../search';
import { TOOL_PATHS } from '../tool-paths';
import { huntTools } from '../hunt-tools';
import { getEnvironments, getRelicHunterHints, getTrapEffects } from '../site-data';
import { cleanDescription } from '@/utils';
import { calculators } from './tools';
import { origin } from './http';
import { list } from './markdown';
import { FLOOR_ORDER } from '@/app/valour-rift-floors/calc';
import type { Page } from './documents';

function lookupDetails(slug: string, kind?: string) {
  if (kind) {
    const lookup = kind === 'scavenger' ? 'loot' : kind;
    const timed = lookup === 'mouse' || lookup === 'loot';
    return (
      '[Look up names and MHCT IDs](https://api.mouse.rip/mhct/ids/' +
      lookup +
      '). Find a matching name, then read `https://api.mouse.rip/mhct/records/' +
      lookup +
      '/` followed by the exact `mhct_id` from that list' +
      (timed
        ? ', adding `-` and a [time filter](https://api.mouse.rip/mhct/filters) `id` for a shorter period.'
        : '.') +
      (lookup === 'loot'
        ? ' `drop_pct` is the percentage of catches that dropped the item. `total_drops` counts individual items, so it can exceed `total_catches`.'
        : '') +
      (kind === 'scavenger' ? ' Repeat for each item and compare locations, stages, and cheeses.' : '')
    );
  }
  if (slug === 'trap-special-effects')
    return getTrapEffects()
      .filter(({ effects }) => effects.length > 0)
      .map(
        ({ location, effects }) =>
          '## ' + location + '\n\n' + list(effects.map(({ name, effect }) => name + ': ' + cleanDescription(effect))),
      )
      .join('\n\n');
  if (slug === 'valour-rift-floors')
    return (
      '## Floor cycle\n\nThe tower repeats these eight floor types in order. Every eighth floor is an Eclipse.\n\n' +
      list(
        FLOOR_ORDER.map((floor) => floor.name + ': floors ' + floor.floors.join(', ') + ', and every 8 floors after'),
      )
    );
  if (slug === 'relic-hunter') {
    const names = new Map(getEnvironments().map((e) => [e.id, e.name]));
    return (
      '[Check the last sighting](https://api.mouse.rip/relic-hunter) and its last_seen timestamp. These hints identify possible locations.\n\n' +
      list(
        Object.entries(getRelicHunterHints()).map(
          ([id, hints]) => (names.get(id) ?? id.replaceAll('_', ' ')) + ': ' + hints.join(' '),
        ),
      )
    );
  }
}

export function toolPages(): Page[] {
  const pages: Page[] = [];
  const links: string[] = [];
  const records = getStaticSearchRecords();
  for (const path of TOOL_PATHS) {
    const record = records.find((r) => r.href === path);
    if (!record) throw new Error('Missing tool description ' + path);
    links.push('[' + record.title + '](' + path + '): ' + record.subtitle);
    if (path.startsWith('/reference/') || path === '/titles') continue;
    const slug = path.slice(1);
    const spec = calculators.get(slug);
    const [kind, hunt] = Object.entries(huntTools).find(([, r]) => r.slug === slug) ?? [];
    const body = [
      hunt?.metaDescription ?? record.subtitle,
      lookupDetails(slug, kind),
      spec && spec[1],
      spec && '[Run example](' + origin + path + '.md?' + spec[0] + ')',
      '[Open ' + record.title + '](' + origin + path + ')',
      '[Search the game catalog](https://api.mouse.rip/search?q=acolyte) for item and mouse types. See [API operations](https://api.mouse.rip/docs) for programmatic lookups.',
    ]
      .filter(Boolean)
      .join('\n\n');
    pages.push({ path, title: record.title, body });
  }
  pages.push({ path: '/tools', title: 'MouseHunt tools', body: list(links) });
  pages.push({
    path: '/agents',
    title: 'Data and agents',
    body:
      'Use [site search](/.well-known/search?q=valour+rift) or [the index](/llms.txt) to find public pages. Append .md, send Accept: text/markdown, or use ?format=markdown. [Agent instructions](/.well-known/agent-skills/mousehunt/SKILL.md) explain how to use the [game API](https://api.mouse.rip/docs). For [remote MCP](https://api.mouse.rip/docs/mcp), connect to https://api.mouse.rip/mcp over Streamable HTTP. No sign-in is required. In Claude Code, run `claude mcp add --transport http mousehunt https://api.mouse.rip/mcp`. The server answers where to hunt a mouse, how to get an item, and what it sells for. It also ranks the gear a hunter owns for a location or mouse, works out catch rates from a weapon, base, and charm, runs the mouse.rip calculators, and searches the guides.\n\n## Calculations\n\n' +
      list(
        [...calculators].map(
          ([key, [query, help]]) => '[' + (pageTitle('/' + key) ?? key) + '](/' + key + '.md?' + query + '): ' + help,
        ),
      ),
  });
  return pages;
}
