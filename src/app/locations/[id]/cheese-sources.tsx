import 'server-only';

import React from 'react';

import { GameImage } from '@/components/game-image';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import { itemPath, type Part } from '@/lib/crafting';
import { cheeseWays, type CheeseWays } from '@/lib/cheese-sources';
import { itemImageUrl } from '@/lib/image-urls';
import { formatNumber } from '@/utils';

function Parts({ parts }: { parts: Part[] }) {
  return parts.map((part, index) => (
    <React.Fragment key={part.type}>
      {index > 0 && ', '}
      {part.name === 'Gold' ? (
        <>{formatNumber(part.quantity)} gold</>
      ) : (
        <>
          {formatNumber(part.quantity)} ×{' '}
          <Link className="source-link" href={itemPath(part.type)}>
            {part.name}
          </Link>
        </>
      )}
    </React.Fragment>
  ));
}

/** "A", "A and B", or "A, B, and C". */
function Joined({ parts }: { parts: React.ReactElement[] }) {
  return parts.map((part, index) => (
    <React.Fragment key={index}>
      {index > 0 && (parts.length > 2 ? ', ' : ' ')}
      {index > 0 && index === parts.length - 1 && 'and '}
      {part}
    </React.Fragment>
  ));
}

function Way({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-3 gap-y-0.5 sm:grid-cols-[4.5rem_1fr]">
      <dt className="font-medium text-zinc-950 dark:text-white">{label}</dt>
      <dd className="text-zinc-700 dark:text-zinc-300">{children}</dd>
    </div>
  );
}

function CheeseCard({ ways }: { ways: CheeseWays }) {
  const { cheese, here, shops, otherShops, recipes, potions } = ways;
  return (
    <li className="rounded-(--radius-panel) border border-(--line) bg-(--panel) p-4 text-sm/6">
      <h3 className="flex items-center gap-2 font-semibold">
        <GameImage src={itemImageUrl(cheese.type)} width={28} height={28} className="size-7 shrink-0 rounded" />
        <Link href={itemPath(cheese.type)} className="row-link">
          {cheese.name}
        </Link>
      </h3>
      <dl className="mt-2 space-y-2">
        {here && (
          <Way label="Buy here">
            {/* Native fragment navigation, so the browser scrolls to the listing in the shop below. */}
            <a className="source-link" href={'#shop-' + cheese.type}>
              {here.price}
            </a>
            {here.requirement}
          </Way>
        )}
        {!here && shops.length > 0 && (
          <Way label="Buy">
            {shops[0].price} at{' '}
            <Joined
              parts={[
                ...shops.map((row) =>
                  row.href ? (
                    <a key={row.shop} className="source-link" href={row.href + '#shop-' + cheese.type}>
                      {row.shop}
                    </a>
                  ) : (
                    <React.Fragment key={row.shop}>{row.shop}</React.Fragment>
                  ),
                ),
                ...(otherShops > 0
                  ? [<React.Fragment key="more">{formatNumber(otherShops)} more shops</React.Fragment>]
                  : []),
              ]}
            />
            {shops[0].requirement}
          </Way>
        )}
        {recipes.map((recipe) => (
          <Way key={recipe.type} label="Craft">
            <Link className="source-link" href={'/reference/crafting?item=' + recipe.type}>
              {recipe.name}
            </Link>
            {recipe.quantity > 1 && <> (makes {formatNumber(recipe.quantity)})</>}: <Parts parts={recipe.ingredients} />
          </Way>
        ))}
        {potions.map((row, index) => (
          <Way key={index} label="Potion">
            <Link className="source-link" href={itemPath(row.potion.type)}>
              {row.potion.name}
            </Link>{' '}
            + <Parts parts={[row.input]} />
            {row.gold_cost > 0 && <> + {formatNumber(row.gold_cost)} gold</>} → {formatNumber(row.output.quantity)} ×{' '}
            {cheese.name}
            {row.title && <span className="text-(--muted)"> ({row.title.name} and up)</span>}
          </Way>
        ))}
        {!here && shops.length === 0 && recipes.length === 0 && potions.length === 0 && (
          <Way label="Get it">
            <Link className="source-link" href={itemPath(cheese.type)}>
              See where {cheese.name} comes from
            </Link>
          </Way>
        )}
      </dl>
    </li>
  );
}

/** How to buy or make each cheese the location's mice list recommends. */
export function CheeseSources({ cheeses, shopId }: { cheeses: (string | null)[]; shopId: string }) {
  const rows = cheeseWays(cheeses, shopId);
  if (!rows.length) return null;
  return (
    <section id="cheese-sources" className="mt-10 scroll-mt-4" aria-labelledby="cheese-sources-heading">
      <SectionHeading id="cheese-sources-heading">How to get the cheese</SectionHeading>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {rows.map((ways) => (
          <CheeseCard key={ways.cheese.type} ways={ways} />
        ))}
      </ul>
    </section>
  );
}
