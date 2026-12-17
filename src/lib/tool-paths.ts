import { huntToolList } from './hunt-tools';

/**
 * The site's own tools. They live at the top level, but in the sidebar they belong to Tools.
 * The sidebar and the sitemap both read this list, so a new tool only needs adding here.
 */
export const TOOL_PATHS = [
  '/catch-rate-estimator',
  '/best-setup',
  '/trap-special-effects',
  '/reference/trap-progression',
  '/map-planner',
  ...huntToolList.map((tool) => '/' + tool.slug),
  '/rank-up-calculator',
  '/minlucks',
  '/relic-hunter',
  '/valour-rift-floors',
  '/essence-calculator',
  '/queso-pump-calculator',
  '/moussu-picchu-calculator',
  '/floating-islands-calculator',
  '/bristle-woods-sand-calculator',
  '/fort-rox-calculator',
  '/furoma-rift-calculator',
];
