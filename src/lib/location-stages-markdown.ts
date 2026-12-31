import { formatCount, formatNumber } from '@/utils';
import { formatAttractionRate } from './attraction';
import { join, link, list, mouseLink } from './agents/markdown';
import { cheeseSlug } from './location-details';
import { getLocationMiceByStage } from './location-stage-mice';
import { powerTypeSetLabel } from './power-types';

/**
 * The "found here" section of a staged location's Markdown page, grouped by stage in game order as the HTML page
 * is. Undefined for a location without stage records, which keeps the cheese grouping.
 */
export function locationStageMiceMarkdown(locationName: string, total: number): string | undefined {
  const groups = getLocationMiceByStage(locationName);
  if (!groups || total === 0) return;
  return join(
    '## ' + formatCount(total, 'mouse', 'mice') + ' found here',
    'Grouped by the stage that attracts each mouse best here without a charm, in game order. [Full minluck table](/minlucks)',
    ...groups.map((group) =>
      join(
        '### ' + group.name + ' (' + formatCount(group.entries.length, 'mouse', 'mice') + ')',
        group.note,
        list(
          group.entries.map(({ mouse, best, minluck }) =>
            [
              mouseLink(mouse),
              best &&
                formatAttractionRate(best.rate) +
                  ' attraction with ' +
                  link(best.cheese, cheeseSlug(best.cheese) && '/items/' + cheeseSlug(best.cheese)),
              best?.stage && best.stage !== group.name && best.stage,
              best?.total_hunts && formatCount(best.total_hunts, 'hunt'),
              minluck
                ? 'minluck ' + formatNumber(minluck.value) + ' (' + powerTypeSetLabel(minluck.types) + ')'
                : 'minluck unknown',
            ]
              .filter(Boolean)
              .join(', '),
          ),
        ),
      ),
    ),
  );
}
