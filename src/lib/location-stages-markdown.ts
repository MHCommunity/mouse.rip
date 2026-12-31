import { formatCount, formatNumber } from '@/utils';
import { encounterRequirement } from './encounter';
import { attractionEvidence, formatAttractionRate } from './attraction';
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
    'Each mouse appears once, in stage order. [Full minluck table](/minlucks)',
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
                  ' of attractions with ' +
                  link(best.cheese, cheeseSlug(best.cheese) && '/items/' + cheeseSlug(best.cheese)),
              best?.charm,
              best?.stage && best.stage !== group.name && best.stage,
              best && attractionEvidence(best),
              minluck
                ? 'minluck ' + formatNumber(minluck.value) + ' (' + powerTypeSetLabel(minluck.types) + ')'
                : 'minluck unknown',
              encounterRequirement(mouse.type),
            ]
              .filter(Boolean)
              .join(', '),
          ),
        ),
      ),
    ),
  );
}
