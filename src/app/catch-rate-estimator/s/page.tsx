import { buildCatalog, type Catalog } from '@/lib/catch-rate/data';
import { sharedEstimate } from '@/lib/hunt-setup/share';
import { getCatchRateData, prepareGameData } from '@/lib/game-data';
import { signOgCard } from '@/lib/og-signature';
import { pageMetadata } from '@/seo';

import { ESTIMATOR_SHARE_PATH } from '@/lib/hunt-setup/options';

import { EstimatorPage, defaults, tool } from '../estimator-page';

let catalog: Catalog | undefined;

/**
 * The estimator at the address "Copy setup link" gives out. It is the same page, rendered per request so the link
 * shows the setup's catch rate in its title and social card. Search engines are pointed at the main page.
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const search = await searchParams;
  if (!search.location || (!search.type && !(search.weapon && search.base))) return defaults;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value !== undefined) params.set(key, Array.isArray(value) ? value[0] : value);
  }
  await prepareGameData(['catch-rate.json']);
  catalog ??= buildCatalog(getCatchRateData());
  const shared = sharedEstimate(catalog, params);
  if (!shared) return defaults;
  const { card, query } = shared;
  if (params.has('target') && !card.target) return defaults;
  const title = card.target
    ? `${card.rate} chance per hunt for ${card.target}`
    : card.rate + ' catch rate in ' + card.location;
  const description = [card.stage, ...card.items.map((item) => item.name)].filter(Boolean).join(', ');
  const data = JSON.stringify(card);
  const sig = signOgCard({ title: data }, 'catch-rate');
  const image = sig ? '/og/catch-rate?' + new URLSearchParams({ data, sig }) : undefined;
  const metadata = pageMetadata({ title, description, path: tool.path, image });
  return {
    ...metadata,
    // The Markdown for a shared setup is its result, where the estimator's own is a description of the tool.
    alternates: { ...metadata.alternates, types: { 'text/markdown': tool.path + '.md?' + query } },
    openGraph: { ...metadata.openGraph, url: ESTIMATOR_SHARE_PATH + '?' + query },
  };
}

export default function SharedEstimatorPage() {
  return <EstimatorPage />;
}
