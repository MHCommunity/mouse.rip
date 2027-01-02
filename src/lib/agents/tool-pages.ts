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
      'Hunters submit records to [MHCT](https://mhct.win/). Gaps in submissions and game changes affect historical rates. Overview shows monthly hunts and catches, with separate points for partial months. Where annual data is available, compare catch rates, luck, and weekly contributions. The player estimate assumes the same share of active players contributed in both weeks. CSV leaves missing counts blank and JSON uses null.\n\n' +
      'Under Archive records, compare loot and mice by count or rate. Item rates pool catches across mouse and location pairs that recorded a drop. Filtered loot excludes event mice and locations, known event items, unmapped items, items capped at one, and items with at least half their drops from event mice or locations.\n\n' +
      'Likely mouse drops ranks each mouse and location separately and excludes Dragon Nest materials. The pair must account for at least 10% of the item’s filtered drops, with drops in at least five months across multiple bases and charm choices. Stage combinations with a drop must cover at least 90% of the pair’s catches. These filters cannot confirm what triggered a drop.\n\n' +
      'In Explore, choose a mouse, location, and item. Monthly drop rate counts catches with the item out of all catches of that mouse at that location. The chart covers the whole snapshot. Gaps mean no records or no catches. Arrows mark points outside the focused scale. Choose Show full range to see them all. Compare two periods or two setups and download each period as CSV or JSON.\n\n' +
      'By default, monthly rates combine all setups. Filter by cheese and exact stage combination. An empty set means no stage tags. For one mouse, rates combine all charms. Choose All mice to compare charms across catches with a recorded mouse. Use any for all charms, none for no charm, unknown for missing data, or a positive MHCT charm ID. For All mice, mhct_mouse_id is blank in CSV and null in JSON.\n\n' +
      'Mouse loot by location includes retired locations. Filter by location or item. Monthly trend opens the full history for a row. CSV, JSON, and the SQL editor include matching rows across all pages.\n\n' +
      'Use Compare equipment to compare two trap and base combinations for the same mouse, location, and UTC months. Results include encounters, catches, and drops of an optional item. Catch rate includes misses. Drop rate counts catches with the item out of all catches. Excluding Gift of the Day keeps the seasonal version and unknown bases. Setups may overlap, and other hunting choices can affect rates.\n\n' +
      'Historical event loot compares an item at one location across seasons with daily totals. It counts all mice and setups from the first through the last UTC day of each event. Regular loot and overlapping events can contribute. Expand a season for monthly counts and gaps.\n\n' +
      'All-time looter lists setups that recorded a drop. Compare drops per catch or per recorded hunt. Only successful catches count toward drops. Attraction by cheese divides encounters by attracted hunts and catches by encounters. Both tools combine charms and keep stage combinations separate. Per-hunt and attraction rates require encounter counts. The SQL editor includes all setups for the selected item or mouse. Change the target in Explore.\n\n' +
      'Choose Open in SQL editor to edit a query without changing the chart. Back to Explore restores the selection. The page URL preserves the snapshot and filters. Copy query link includes SQL edits. Links expire when the snapshot is removed. Review shared SQL before running it.\n\n' +
      'SQL runs in your browser with DuckDB. Choose an example or enter one SELECT or WITH query. Year filters apply to hunts, loot, and stages. Each query reads up to 512 MiB of Parquet data on demand. Lower the limit to save bandwidth. Download up to 1,000 result rows as CSV, JSON, or Parquet.\n\n' +
      'Under Data source, try [28 fictional hunts](/mhct-archive#view=sql&sample=1&v=2) or choose Open snapshot folder for a matching local export. Select the folder containing manifest.json and the parquet directory. Local files stay on your device.\n\n' +
      'The [snapshot manifest](https://api.mouse.rip/history/manifest) lists UTC coverage, the MHCT ID index, and compressed JSON files. Match downloads by snapshot ID. Loot totals include positive quantities from successful catches with a recorded mouse.'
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
