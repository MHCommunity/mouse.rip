import { getStaticSearchRecords, pageTitle } from '../search';
import { TOOL_PATHS } from '../tool-paths';
import { huntTools } from '../hunt-tools';
import { getEnvironments, getRelicHunterHints, getTrapEffects } from '../site-data';
import { cleanDescription } from '@/utils';
import { calculators } from './tools';
import { origin } from './http';
import { list } from './markdown';
import type { Page } from './documents';
import { crownPlannerMarkdown } from '../crown-planner-markdown';
import { mouseFilterLinksMarkdown } from '../mice-filters-markdown';
import { valourRiftFloorsMarkdown, valourRiftSimulatorMarkdown } from '../valour-rift-markdown';
import { fieryWarpathMarkdown } from '../warpath-sunken-markdown';

/** Tools whose Markdown is written by the feature itself. */
const TOOL_MARKDOWN: Record<string, () => string> = {
  'crown-planner': crownPlannerMarkdown,
  'fiery-warpath-calculator': fieryWarpathMarkdown,
  minlucks: () => mouseFilterLinksMarkdown('/minlucks'),
  'valour-rift-floors': valourRiftFloorsMarkdown,
  'valour-rift-simulator': () => valourRiftSimulatorMarkdown(),
};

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
      (kind === 'loot'
        ? ' In the browser, select an item to compare all-time yield per hunt with a trap. Rare bundles make these averages unsuitable for estimating time to a target.'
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
  if (Object.hasOwn(TOOL_MARKDOWN, slug)) return TOOL_MARKDOWN[slug]();
  if (slug === 'mhct-archive')
    return (
      'Hunters contribute records to [MHCT](https://mhct.win/). Gaps in the chart mean missing records or no matching catches. Isolated points mark partial months. The player estimate assumes equal MHCT participation in both weeks.\n\n' +
      'Drop rate is the share of catches with the item. Item rankings count all catches for mouse and location pairs with a drop. Filtered loot excludes event mice and locations, known event items, unmapped items, items capped at one, and items with at least half their drops from event mice or locations.\n\n' +
      'The likely mouse drop ranking also excludes Dragon Nest materials. Each pair needs at least 10% of the item’s filtered drops, drops in five or more months, and multiple bases and charm choices. Stage combinations with drops must cover at least 90% of catches. Bonus loot can still count.\n\n' +
      'Monthly trends combine setups unless filtered by cheese and exact stage tags. An empty set means untagged catches. Choose All mice to compare charms. Use any for all charms, none for no charm, unknown for missing data, or a positive MHCT charm ID. For All mice, mhct_mouse_id is blank in CSV and null in JSON.\n\n' +
      'Mouse loot includes retired locations. Equipment comparisons can overlap. Excluding Gift of the Day keeps seasonal and unknown bases. Event totals include all setups, regular loot, and both boundary days in UTC.\n\n' +
      'All-time looter counts drops on catches only, even for rates per hunt. Attraction rate divides encounters by attracted hunts. Catch rate divides catches by encounters. Both setup tools combine charms and separate stage combinations.\n\n' +
      'Links preserve filters until the snapshot expires. Copy query link includes SQL edits. Review shared SQL before running it.\n\n' +
      'DuckDB runs one SELECT or WITH query locally. Year filters cover hunts, loot, and stages. Limits are 512 MiB of remote Parquet data per query and 1,000 result rows. CSV leaves missing counts blank. JSON uses null and stores other SQL values as text. Parquet preserves types.\n\n' +
      'Data source offers [28 fictional hunts](/mhct-archive#view=sql&sample=1&v=2) or a matching local folder with manifest.json and parquet/. Local files stay in your browser.\n\n' +
      'The [snapshot manifest](https://api.mouse.rip/history/manifest) lists UTC coverage, MHCT IDs, and compressed JSON files. Match downloads by snapshot ID.'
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
    if (!record?.description) throw new Error('Missing tool description ' + path);
    links.push('[' + record.title + '](' + path + '): ' + record.description);
    if (path.startsWith('/reference/') || path === '/titles') continue;
    const slug = path.slice(1);
    const spec = calculators.get(slug);
    const [kind, hunt] = Object.entries(huntTools).find(([, r]) => r.slug === slug) ?? [];
    // In a tool's own document, a link to the tool means the page to use, not this document again.
    const details = lookupDetails(slug, kind)
      ?.replaceAll('](' + path + ')', '](' + origin + path + ')')
      .replaceAll('](' + path + '?', '](' + origin + path + '?');
    // A feature's own Markdown may already explain its address and link an example.
    const explained = details?.includes('[Run example]');
    const body = [
      hunt?.metaDescription ?? record.description,
      details,
      spec && !explained && spec[1],
      spec && !explained && '[Run example](' + origin + path + '.md?' + spec[0] + ')',
      !details?.includes('](' + origin + path + ')') && '[Open ' + record.title + '](' + origin + path + ')',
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
      'Use [site search](/.well-known/search?q=valour+rift) or [the index](/llms.txt) to find public pages. Append .md, send Accept: text/markdown, or use ?format=markdown. [Agent instructions](/.well-known/agent-skills/mousehunt/SKILL.md) explain how to use the [game API](https://api.mouse.rip/docs). For [remote MCP](https://api.mouse.rip/docs/mcp), connect to https://api.mouse.rip/mcp over Streamable HTTP. No sign-in is required. In Claude Code, run `claude mcp add --transport http mousehunt https://api.mouse.rip/mcp`.\n\n## Calculations\n\n' +
      list(
        [...calculators].map(
          ([key, [query, help]]) => '[' + (pageTitle('/' + key) ?? key) + '](/' + key + '.md?' + query + '): ' + help,
        ),
      ),
  });
  return pages;
}
