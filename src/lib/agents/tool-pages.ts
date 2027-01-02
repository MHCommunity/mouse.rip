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
      'The [MHCT archive](https://mhct.win/) contains contributed hunts. Gaps in submissions and changes to the game can affect historical rates. Overview plots contributed hunts and successful catches for every month in the snapshot. Partial months appear as separate points. When a snapshot includes annual trends, compare catches per encounter, luck and weekly contributions. The peak player estimate assumes the same share of players contributed in both weeks. Archive records show both counts and rates for loot and mice. Likely mouse drops ranks each mouse and location separately. A drop must recur in at least five months with multiple bases and charm choices. The pair must account for at least 10% of filtered drops for the item. Stage sets with a drop must cover at least 90% of its catches. This estimate excludes key Dragon Nest materials and cannot prove what triggered a drop. Open a row to see its mouse, location and item. Both item rankings pool catch counts across pairs with drops. The filtered rankings exclude event mice and areas, known event items, items capped at one, unmapped loot and items with at least half their drops from event mice or areas. Download the months shown in the table as CSV or JSON. Missing months have blank counts in CSV and null counts in JSON.\n\n' +
      'In Explore, select a mouse, location and loot item to compare monthly drop rates across periods. The rate counts catches with a positive drop divided by all catches of that mouse at that location, including catches with no drops. By default, all setups are pooled. Filter by cheese and the exact set of stage tags to compare two setups. An empty set selects untagged catches. Selecting one mouse pools all charms. Choose All mice to compare charm choices on successful catches with a recorded mouse. Each setup needs a cheese and exact stage set. Use any for all charms, none for explicitly no charm, unknown for a missing value, or a positive MHCT charm ID. All-mice exports leave mhct_mouse_id blank in CSV and null in JSON. The line chart covers every month in the snapshot. Hover, tap, or use the arrow keys for counts. Gaps indicate missing observations or no catches. Arrows mark rates beyond the focused scale. Choose Show full range to include every point on the same scale. Under Monthly drops, switch between the selected and comparison periods. Copy the page URL to restore the selected IDs, both periods and the displayed chart on the same snapshot. Links expire when the snapshot is removed. A month without catches has no rate. Download each period as CSV or JSON. Choose Open in SQL editor on either period to edit or download its DuckDB query. Edits leave the chart unchanged. Copy query link includes the current query and both periods on the same snapshot. Run the query against the published snapshot or choose a matching local export.\n\n' +
      'Choose Mouse loot by location to see all recorded drops for a mouse, including retired locations. Filter by location or item. Each Monthly trend link opens the whole timeline for that row. The page URL saves the snapshot, filters and page. CSV and JSON include all matching rows across pages. Open in SQL editor includes all matching rows on the same snapshot. Back to Explore restores the filters and page.\n\n' +
      'Compare equipment shows encounters, catches and optional item drops for two trap and base selections on the same mouse, location and UTC months. Catch rate includes misses. Drop rate counts catches with the item out of all catches. The Gift of the Day exclusion keeps the seasonal version and unknown bases. Setups can overlap and differences may reflect other hunting choices. Open in SQL editor includes both setups and their shared encounters. Copy query link saves the snapshot, dates, both setups, optional item and SQL edits. Back to Explore restores the comparison.\n\n' +
      'The SQL tab runs DuckDB in your browser. Published snapshots load selected Parquet ranges on demand. Each query can read up to 512 MiB of Parquet data. Choose a lower limit to save bandwidth. SQL stays in the browser. You can also try [28 fictional hunts](/mhct-archive#view=sql&sample=1&v=2) or choose Open snapshot folder to use a local MHCT hunt export. Select the folder containing manifest.json and the parquet directory. Use the year controls to limit hunts, loot, and stages together. The Gift of the Dragons examples show the distribution and summary statistics for catches with recorded gifts. Choose an example or write one SELECT or WITH query. The schema lists tables and views. Review a shared query and click Run query to execute it. Download up to 1,000 rows as CSV, JSON or Parquet. Files stay on your device. Sample query links use fictional data.\n\n' +
      'Historical event loot compares the same MHCT location and item across seasons when daily totals are available. It counts all mice and all setups on the scheduled UTC dates, including both boundary days. Regular loot and overlapping events can contribute. Expand a season to see monthly counts and gaps. Open in SQL editor includes the season and monthly rows in the downloads. Shared queries pin the snapshot, location, item and exact event dates.\n\n' +
      'All-time looter shows every recorded setup with a positive drop of an item across the supplied archive. Compare catches with drops or switch to all recorded hunts. Only drops on successful catches count in either view. Attraction by cheese counts encounters out of attracted hunts and catches out of those encounters. Both tools pool charms and keep exact stage sets separate. Per-hunt and attraction rates need a snapshot with encounter counts. Open in SQL editor uses the setup counts for the selected mouse or item across all pages. Edit the location and cheese filters in SQL or change the target in Explore. The DuckDB download rebuilds the counts from hunts.\n\n' +
      'Read the [snapshot manifest](https://api.mouse.rip/history/manifest) for UTC coverage, the MHCT ID index, and links to compressed JSON. Use the snapshot ID to keep downloads together. Loot totals include positive quantities from successful catches with a recorded mouse.'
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
