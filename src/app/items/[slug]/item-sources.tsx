import React from 'react';
import { Link } from '@/components/site-link';
import { SectionHeading } from '@/components/section-heading';
import { getItemSources, shopLink } from '@/lib/item-sources';
import { isEventLocation, isOpenNow } from '@/lib/event-locations';
import { itemPath, type Part, type Recipe } from '@/lib/crafting';
import type { UnlockPart } from '@/lib/recipe-unlocks';
import { formatNumber } from '@/utils';

type Sources = ReturnType<typeof getItemSources>;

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

/** "Unlocks after you catch Keeper's Assistant Mouse.", with the mouse or item linked. */
export function UnlockSentence({ parts }: { parts: UnlockPart[] }) {
  return parts.map((part, index) =>
    typeof part === 'string' ? (
      <React.Fragment key={index}>{part}</React.Fragment>
    ) : (
      <Link key={index} className="source-link" href={part.href}>
        {part.text}
      </Link>
    ),
  );
}

function RecipeLink({ recipe }: { recipe: Pick<Recipe, 'type' | 'name'> }) {
  return (
    <Link className="source-link" href={'/reference/crafting?item=' + recipe.type}>
      {recipe.name}
    </Link>
  );
}

function SourceList<T>({
  title,
  hint,
  rows,
  render,
}: {
  title: string;
  hint?: React.ReactNode;
  rows: T[];
  render: (row: T) => React.ReactNode;
}) {
  if (!rows.length) return null;
  const list = (entries: T[]) => (
    <ul className="divide-y divide-(--line)">
      {entries.map((row, i) => (
        <li key={i} className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(10rem,1fr)_2fr]">
          {render(row)}
        </li>
      ))}
    </ul>
  );
  return (
    <div className="mt-4 rounded-(--radius-panel) border border-(--line) bg-(--panel) px-4 pt-3 text-sm/6">
      <h3 className="font-semibold">{title}</h3>
      {hint && <p className="text-(--muted)">{hint}</p>}
      {list(rows.slice(0, 3))}
      {rows.length > 3 && (
        <details className="border-t border-(--line)">
          <summary className="cursor-pointer py-3 font-semibold text-(--plum)">
            Show {formatNumber(rows.length - 3)} more
          </summary>
          {list(rows.slice(3))}
        </details>
      )}
    </div>
  );
}

function PotionRows({ rows, type }: { rows: Sources['potionUses']; type?: string }) {
  const rank = (row: Sources['potionUses'][number]) => (row.title?.name ?? row.title_required) + ' and up';
  const sharedRank = rows.length > 1 && rows.every((row) => row.title_required === rows[0].title_required);
  return (
    <SourceList
      title="Potion conversions"
      hint={sharedRank && rank(rows[0])}
      rows={rows}
      render={(row) => (
        <>
          {!sharedRank && <span className="text-(--muted)">{rank(row)}</span>}
          <span className={sharedRank ? 'sm:col-span-full' : undefined}>
            {row.potion.type !== type && (
              <>
                <Link className="source-link" href={itemPath(row.potion.type)}>
                  {row.potion.name}
                </Link>{' '}
                +{' '}
              </>
            )}
            {row.input.type === type ? (
              <>
                {formatNumber(row.input.quantity)} × {row.input.name}
              </>
            ) : (
              <Parts parts={[row.input]} />
            )}
            {row.gold_cost > 0 && <> + {formatNumber(row.gold_cost)} gold</>} →{' '}
            {type ? (
              <Parts parts={[row.output]} />
            ) : (
              <>
                {formatNumber(row.output.quantity)} × {row.output.name}
              </>
            )}
          </span>
        </>
      )}
    />
  );
}

type ShopRow = Sources['shops'][number];

/** Shops that sell an item at the same price and terms, so Gouda's 42 identical listings read as one row. */
function shopGroups(rows: ShopRow[]) {
  const groups = new Map<string, ShopRow[]>();
  for (const row of rows) {
    const key = JSON.stringify([row.gold_cost, row.item_costs, row.requirements]);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length || a[0].gold_cost - b[0].gold_cost);
}

function ShopName({ row }: { row: ShopRow }) {
  const href = shopLink(row.shop);
  // A closed event shop is only listed when no open shop sells the item.
  if (isEventLocation(row.shop))
    return (
      <>
        {row.shop} ({isOpenNow(row.shop) ? 'event, open now' : 'event only'})
      </>
    );
  // Native fragment navigation, so the browser scrolls to the listing on the location page.
  return href ? (
    <a className="source-link" href={href + '#shop-' + row.type}>
      {row.shop}
    </a>
  ) : (
    <>{row.shop}</>
  );
}

function ShopPrice({ row }: { row: ShopRow }) {
  return (
    <>
      {row.gold_cost > 0 && formatNumber(row.gold_cost) + ' gold'}
      {row.gold_cost > 0 && row.item_costs.length > 0 && ' + '}
      <Parts parts={row.item_costs} />
      {!row.gold_cost && !row.item_costs.length && 'No listed cost'}
      {row.requirements.length > 0 && (
        <span className="block text-(--muted)">
          Requires <Parts parts={row.requirements} />
        </span>
      )}
    </>
  );
}

export function Obtain({
  sources,
  unlocks,
}: {
  sources: Sources;
  /** Each recipe's unlock sentence, by recipe type, for the recipes that have one. */
  unlocks: Record<string, UnlockPart[]>;
}) {
  const first = sources.recipes[0];
  const sharedUnlock =
    sources.recipes.length > 1 &&
    unlocks[first.type] &&
    sources.recipes.every((recipe) => JSON.stringify(unlocks[recipe.type]) === JSON.stringify(unlocks[first.type]));
  return (
    <>
      <SourceList
        title="Recorded shop prices"
        rows={shopGroups(sources.shops)}
        render={(shops) => (
          <>
            <div>
              {(shops.length > 3 ? shops.slice(0, 1) : shops).map((row, i) => (
                <React.Fragment key={row.shop}>
                  {i > 0 && ', '}
                  <ShopName row={row} />
                </React.Fragment>
              ))}
            </div>
            <span>
              <ShopPrice row={shops[0]} />
            </span>
            {shops.length > 3 && (
              <details className="sm:col-span-full">
                <summary className="cursor-pointer font-semibold text-(--plum)">
                  {formatNumber(shops.length - 1)} more shops
                </summary>
                <ul className="mt-1 grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                  {shops
                    .slice(1)
                    .sort((a, b) => a.shop.localeCompare(b.shop))
                    .map((row) => (
                      <li key={row.shop}>
                        <ShopName row={row} />
                      </li>
                    ))}
                </ul>
              </details>
            )}
          </>
        )}
      />
      <SourceList
        title="Crafting recipes"
        hint={sharedUnlock && <UnlockSentence parts={unlocks[first.type]} />}
        rows={sources.recipes}
        render={(recipe) => (
          <>
            <span>
              <RecipeLink recipe={recipe} />
            </span>
            <span>
              <Parts parts={recipe.ingredients} />
              {!sharedUnlock && unlocks[recipe.type] && (
                <span className="block text-(--muted)">
                  <UnlockSentence parts={unlocks[recipe.type]} />
                </span>
              )}
            </span>
          </>
        )}
      />
      <PotionRows rows={sources.madeWithPotion} />
      {sources.store.length > 0 && (
        <>
          <SourceList
            title="MouseHunt Store"
            rows={sources.store}
            render={(pack) => (
              <>
                <span>{pack.name}</span>
                <span>{formatNumber(pack.quantity)} per purchase</span>
              </>
            )}
          />
          <p className="mt-2 text-sm text-(--muted)">
            Paid offers include past and seasonal listings. Check availability in-game.
          </p>
        </>
      )}
    </>
  );
}

export function ItemUses({
  sources,
  type,
  unlocks = [],
}: {
  sources: Sources;
  type: string;
  /** Recipes a catch with this item armed helps unlock. */
  unlocks?: { type: string; name: string; unlock: UnlockPart[] }[];
}) {
  if (
    !unlocks.length &&
    !sources.trades.length &&
    !sources.ingredientFor.length &&
    !sources.potionUses.length &&
    !sources.parts.length &&
    !sources.discards
  )
    return null;
  return (
    <section>
      <SectionHeading id="uses">Uses</SectionHeading>
      {sources.discards && <p className="mt-3 text-sm">The Hunter’s Hammer destroys this item and gives no parts.</p>}
      {sources.parts.length > 0 && (
        <div className="mt-4 rounded-(--radius-panel) border border-(--line) bg-(--panel) p-4 text-sm/6">
          <h3 className="font-semibold">Hunter’s Hammer</h3>
          <p>
            Smashing this item consumes it. You get <Parts parts={sources.parts} />.
          </p>
          <Link href="/reference/hunters-hammer" className="source-link">
            Look up other parts
          </Link>
        </div>
      )}
      <PotionRows rows={sources.potionUses} type={type} />
      <SourceList
        title="Recipes"
        rows={sources.ingredientFor}
        render={(recipe) => {
          const part = recipe.ingredients.find((ingredient) => ingredient.type === type)!;
          return (
            <>
              <span>
                <RecipeLink recipe={recipe} />
              </span>
              <span>
                Uses {formatNumber(part.quantity)} {part.name}
              </span>
            </>
          );
        }}
      />
      <SourceList
        title="Unlocks a recipe"
        rows={unlocks}
        render={(recipe) => (
          <>
            <span>
              <RecipeLink recipe={recipe} />
            </span>
            <span>
              <UnlockSentence parts={recipe.unlock} />
            </span>
          </>
        )}
      />
      <SourceList
        title="Shop trades"
        rows={sources.trades}
        render={(row) => (
          <>
            <span>
              <Link href={itemPath(row.type)} className="source-link">
                {row.name}
              </Link>{' '}
              at {row.shop}
            </span>
            <span>
              {row.price}
              {row.requirement}
            </span>
          </>
        )}
      />
    </section>
  );
}

export function Salvage({ sources, itemName }: { sources: Sources; itemName: string }) {
  return (
    <SourceList
      title="Hunter’s Hammer"
      hint="Smashing consumes the original item."
      rows={sources.smashedFrom}
      render={(item) => (
        <>
          <span>
            Smash{' '}
            <Link className="source-link" href={itemPath(item.type) + '#uses'}>
              {item.name}
            </Link>
          </span>
          <span>
            {formatNumber(item.quantity)} × {itemName}
          </span>
        </>
      )}
    />
  );
}
