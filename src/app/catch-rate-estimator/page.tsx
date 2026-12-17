import { buildCatalog, type Catalog } from '@/lib/catch-rate/data';
import { getCatchRateData, prepareGameData } from '@/lib/game-data';
import { sharedEstimate } from '@/lib/catch-rate/share';
import { signOgCard } from '@/lib/og-signature';
import React, { Suspense } from 'react';

import { toolArt } from '@/components/field-guide/tools';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { ToolJsonLd } from '@/components/json-ld';
import { ogCard, pageMetadata } from '@/seo';
import { CatchRateEstimator, CatchRateEstimatorFromUrl } from './estimator';

const tool = {
  title: 'MouseHunt Catch Rate Estimator (CRE)',
  description:
    'Calculate MouseHunt catch rates, attraction and minluck by location, stage and cheese. Choose your gear or enter trap stats, compare setups and share the results.',
  path: '/catch-rate-estimator',
};

const defaults = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Catch rate estimator', icon: 'scale', accent: 'pink' }),
});

let catalog: Catalog | undefined;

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
  const title = card.rate + ' catch rate in ' + card.location + ' | MouseHunt CRE';
  const description = [card.stage, ...card.items.map((item) => item.name)].filter(Boolean).join(' · ');
  const data = JSON.stringify(card);
  const sig = signOgCard({ title: data }, 'catch-rate');
  const image = sig ? '/og/catch-rate?' + new URLSearchParams({ data, sig }) : undefined;
  const metadata = pageMetadata({ title, description, path: tool.path, image });
  return { ...metadata, openGraph: { ...metadata.openGraph, url: tool.path + '?' + query } };
}

export default function CatchRateEstimatorPage() {
  return (
    <div>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Catch rate estimator' }]}
      />
      <PageHeader
        title="Catch rate estimator"
        description="Choose your gear or enter trap stats to see catch rates and minluck."
        image={toolArt['catch-rates']}
      />
      {/* The estimator reads a shared link with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<CatchRateEstimator syncUrl={false} />}>
        <CatchRateEstimatorFromUrl />
      </Suspense>
      <p className="mt-8 text-sm text-(--muted)">
        Based on <PageLink href="https://tsitu.github.io/MH-Tools/cre.html">tsitu’s catch rate estimator</PageLink> with
        attraction rates from <PageLink href="https://www.mhct.win/">MHCT</PageLink>.
      </p>
    </div>
  );
}
