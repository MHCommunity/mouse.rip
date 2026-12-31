import { normalizeSearchText } from './normalize-search-text';

/** Best setup compares rewards in one hunting spot. It can't rank locations by net profit. */
export function goldComparison(query: string) {
  if (
    !['gold farming', 'farm gold', 'gold farm', 'gold per hunt', 'gph', 'where to farm gold'].includes(
      normalizeSearchText(query),
    )
  )
    return;
  return {
    href: '/best-setup?aim=gold',
    description: 'Compare gold from catches at one location, before bait and charm costs.',
  };
}
