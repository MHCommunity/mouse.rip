import { list, table } from '@/lib/agents/markdown';
import { CROWNS } from '@/lib/crown-planner';
import { formatNumber } from '@/utils';

/** The Markdown version of /crown-planner. The planner itself runs in the browser on the hunter's own counts. */
export function crownPlannerMarkdown(): string {
  return [
    'Paste your MouseHunt catch counts and your trap to find the mice closest to a King’s Crown and the spots that catch the most mice you still need. Your counts stay in your browser.',
    '## King’s Crowns',
    table(
      ['Crown', 'Catches of one mouse'],
      CROWNS.map((crown) => [crown.name, formatNumber(crown.catches)]),
    ),
    'Thresholds from MHWiki’s [King’s Crowns](https://mhwiki.hitgrab.com/wiki/index.php/King%27s_Crowns) page.',
    '## Catch counts it reads',
    list([
      'MouseHunt Improved’s King’s Crowns export: a count line, then the mouse’s name, under each crown heading.',
      'tsitu’s Crown Solver list: the mouse’s name, then its count, on alternating lines, or the JSON its bookmarklet sends.',
      'The game’s hunting stats JSON (`hunting_stats` with `name` and `num_catches`).',
      'One mouse a line, such as `Glazy Mouse<TAB>96` or `Glazy Mouse, 96`.',
    ]),
    '## How spots are ranked',
    list([
      'Pick a target crown. Every mouse short of it still needs catches. Mice missing from your list can count as 0 catches.',
      'At every location, stage, and cheese with attraction data, each weapon on your list is estimated with your base, charm, and bonuses, the same way as the [catch rate estimator](/catch-rate-estimator).',
      'Samples of at least 100 attractions rank first. Each spot uses the weapon with the most expected catches per hunt across your remaining mice (visit chance per hunt times catch chance per visit).',
      'The other sort divides each mouse’s catches by the catches it has left to its next crown, so mice nearly at a crown count for more.',
      'Each mouse’s best spot gives the hunts its next crown should take.',
      'Spots are grouped by location. Event areas that were closed at the last data update are left out unless you include them.',
    ]),
    '[Open Crown planner](/crown-planner)',
  ].join('\n\n');
}
