/**
 * Markdown for the agent documents of the mouse lists, to sit beside what src/lib/agents/catalog.ts already writes:
 * the rankings page's power ranking, and the filters the /mice and /minlucks addresses take.
 */

import { section, mouseLink } from '@/lib/agents/markdown';
import { getAllMice } from '@/lib/game-data';
import { formatNumber } from '@/utils';

/** The "Highest power" section for /mice/rankings, in the format of its points, gold, and wisdom sections. */
export function highestPowerMarkdown(limit = 20): string {
  return section(
    'Highest power',
    getAllMice()
      .filter((mouse) => (mouse.effectivenesses?.power ?? 0) > 0)
      .toSorted(
        (a, b) => (b.effectivenesses?.power ?? 0) - (a.effectivenesses?.power ?? 0) || a.name.localeCompare(b.name),
      )
      .slice(0, limit)
      .map((mouse) => mouseLink(mouse) + ': ' + formatNumber(mouse.effectivenesses?.power ?? 0)),
  );
}

/** How to link to a filtered list of mice, for the /mice and /minlucks documents. */
export function mouseFilterLinksMarkdown(path: '/mice' | '/minlucks'): string {
  const rows = [
    '`location`: a location page slug, such as `meadow`, or an event area, such as `winter-hunt-grove` for Cinnamon Hill',
    '`region`: a region slug, such as `gnawnia` or `riftopia`',
    '`group`: a group name, such as `Event Mice`, and `subgroup`: one of its subgroups, such as `Great Winter Hunt`',
  ];
  if (path === '/mice') {
    rows.push(
      '`event`: `only` for event mice, `none` for no event mice, or one event, such as `Halloween`',
      '`sort`: `points`, `gold`, `wisdom`, or `power`, highest first',
      '`weakto`: a power type the mouse is weak to, such as `arcane`',
    );
  } else {
    rows.push('`power`: a power type to show minlucks for, such as `arcane`');
  }
  rows.push(path === '/mice' ? '`q`: words in the name' : '`q`: words in the name, group, or subgroup');
  return section('Filter by address', rows);
}
