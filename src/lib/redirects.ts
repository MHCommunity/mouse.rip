export const redirects = [
  // Preserve shared archive links until /data has its own landing page.
  { source: '/data', destination: '/mhct-archive', permanent: false },
  // A short link hunters pass around. It used to live in a Cloudflare Pages _redirects file, which Workers
  // doesn't read.
  { source: '/cre', destination: '/catch-rate-estimator', permanent: true },
  { source: '/favicon.svg', destination: '/images/logo-72.png', permanent: true },
  // The style guide moved out of the retired /field-guide section.
  { source: '/field-guide/style-guide', destination: '/style-guide', permanent: true },
  // The reference topics have no index of their own: most are listed under Game reference on /guides, and the
  // ones that work as calculators on /tools.
  { source: '/reference', destination: '/guides#reference-heading', permanent: true },
  { source: '/reference/cheese', destination: '/items/type/bait', permanent: true },
  { source: '/relic-hunter-history', destination: '/relic-hunter', permanent: true },
  // What hunters call the crown tools on other sites.
  { source: '/crowns', destination: '/crown-planner', permanent: true },
  { source: '/crown-solver', destination: '/crown-planner', permanent: true },
  { source: '/golem-planner', destination: '/events/great-winter-hunt', permanent: true },
  { source: '/event-countdown', destination: '/events', permanent: true },
  { source: '/reference/events', destination: '/events', permanent: true },
  { source: '/mhct-stats', destination: '/tools', permanent: true },
  { source: '/reference/data', destination: '/tools', permanent: true },
  // Prices are on each item's page now.
  { source: '/marketplace', destination: '/items?tradable=1', permanent: true },
  // The groups overview is on the combined /mice page; each group keeps its own /groups/<slug> page.
  { source: '/groups', destination: '/mice', permanent: true },
  // The old site's mouse search, which still gets search traffic.
  { source: '/find-mouse', destination: '/mice', permanent: true },
  // The one location id with an underscore, which the game uses. Hunters type it with a hyphen like the others.
  { source: '/locations/cerulean-skyport', destination: '/locations/cerulean_skyport', permanent: true },
  // Retired userscripts that a listed one replaces.
  {
    source: '/userscripts/minluck-and-catch-rate-estimate',
    destination: '/userscripts/minluck-and-cre-tool',
    permanent: true,
  },
  {
    source: '/userscripts/449489-mousehunt-better-gifts-gift-buttons',
    destination: '/userscripts/gifting-buttons',
    permanent: true,
  },
  {
    source: '/userscripts/floting-islands-priority-calculator',
    destination: '/userscripts/floating-islands-priority-calculator',
    permanent: true,
  },
  // Old guide slugs kept as permanent redirects so existing links and bookmarks keep working.
  { source: '/guides/ranks-beyond-mhbasics', destination: '/guides/rank-progression', permanent: true },
  { source: '/guides/shellnut-checklist', destination: '/guides/progression-checklist', permanent: true },
  { source: '/guides/trap-progression-guide', destination: '/guides/trap-progression', permanent: true },
  { source: '/guides/labyrinth-guide', destination: '/guides/labyrinth-and-zokor', permanent: true },
  { source: '/guides/valour-rift-guide', destination: '/guides/valour-rift', permanent: true },
  {
    source: '/guides/valour-rift-additional-info',
    destination: '/guides/valour-rift-upgrades-and-simulators',
    permanent: true,
  },
  {
    source: '/guides/valour-rift-strategy-guides',
    destination: '/guides/valour-rift-prestige-push',
    permanent: true,
  },
];
