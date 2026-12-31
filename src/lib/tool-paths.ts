import { huntToolList } from './hunt-tools';

/**
 * The site's own tools, and the reference pages listed with them on /tools. Each page has one home: these open
 * with a Tools breadcrumb and the Tools tab, and /guides leaves them out. The header, the reference pages, /guides
 * and the sitemap all read this list, so a new tool only needs adding here.
 */
export const TOOL_PATHS = [
  '/catch-rate-estimator',
  '/best-setup',
  '/upgrade-planner',
  '/cheese-cost-calculator',
  '/profit-per-hunt',
  '/crown-planner',
  '/trap-special-effects',
  '/reference/trap-progression',
  '/reference/crafting',
  '/reference/currencies',
  '/titles',
  '/map-planner',
  '/item-farming-planner',
  ...huntToolList.map((tool) => '/' + tool.slug),
  '/rank-up-calculator',
  '/minlucks',
  '/relic-hunter',
  '/golem-planner',
  '/valour-rift-floors',
  '/valour-rift-simulator',
  '/essence-calculator',
  '/queso-pump-calculator',
  '/moussu-picchu-calculator',
  '/floating-islands-calculator',
  '/bristle-woods-sand-calculator',
  '/fort-rox-calculator',
  '/furoma-rift-calculator',
  '/fiery-warpath-calculator',
  '/sunken-city-calculator',
  '/bountiful-beanstalk-calculator',
];
