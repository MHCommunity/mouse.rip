import React from 'react';
import { Link } from '@/components/site-link';
import { SectionHeading } from '@/components/section-heading';
import { getItemSources, shopLink } from '@/lib/item-sources';
import { itemPath, type Part, type Recipe } from '@/lib/crafting';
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

function RecipeLink({ recipe }: { recipe: Recipe }) {
  return (
    <Link className="source-link" href={'/reference/crafting?item=' + recipe.type}>
      {recipe.name}
    </Link>
  );
}

function SourceList<T>({ title, rows, render }: { title: string; rows: T[]; render: (row: T) => React.ReactNode }) {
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
      <h3 className="font-bold">{title}</h3>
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
  return (
    <SourceList
      title="Potion conversions"
      rows={rows}
      render={(row) => (
        <>
          <span className="text-(--muted)">{row.title?.name ?? row.title_required} and up</span>
          <span>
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

export function Obtain({ sources }: { sources: Sources }) {
  return (
    <>
      <SourceList
        title="Crafting recipes"
        rows={sources.recipes}
        render={(recipe) => (
          <>
            <span>
              <RecipeLink recipe={recipe} />
            </span>
            <span>
              <Parts parts={recipe.ingredients} />
            </span>
          </>
        )}
      />
      <PotionRows rows={sources.madeWithPotion} />
      <SourceList
        title="Hunter’s Hammer"
        rows={sources.smashedFrom}
        render={(item) => (
          <>
            <span>
              Smash{' '}
              <Link className="source-link" href={itemPath(item.type) + '#uses'}>
                {item.name}
              </Link>
            </span>
            <span>Gives {formatNumber(item.quantity)} and consumes the original item.</span>
          </>
        )}
      />
      <SourceList
        title="Recorded shop prices"
        rows={sources.shops}
        render={(row) => {
          const href = shopLink(row.shop);
          return (
            <>
              <span>
                {href ? (
                  // Native fragment navigation opens the enclosing shop disclosure.
                  <a className="source-link" href={href + '#shop-' + row.type}>
                    {row.shop}
                  </a>
                ) : (
                  row.shop
                )}
              </span>
              <span>
                {row.gold_cost > 0 && formatNumber(row.gold_cost) + ' gold'}
                {row.gold_cost > 0 && row.item_costs.length > 0 && ' + '}
                <Parts parts={row.item_costs} />
                {!row.gold_cost && !row.item_costs.length && 'No listed cost'}
                {row.requirements.length > 0 && (
                  <span className="block text-(--muted)">
                    Requires <Parts parts={row.requirements} />
                  </span>
                )}
              </span>
            </>
          );
        }}
      />
      {sources.shops.length > 0 && (
        <p className="mt-2 text-sm text-(--muted)">Stock and prices can change during events.</p>
      )}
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
            These paid offers include past and seasonal listings. Check the in-game store for availability.
          </p>
        </>
      )}
    </>
  );
}

export function ItemUses({ sources, type }: { sources: Sources; type: string }) {
  if (
    !sources.trades.length &&
    !sources.ingredientFor.length &&
    !sources.potionUses.length &&
    !sources.parts.length &&
    !sources.discards
  )
    return null;
  return (
    <section>
      <SectionHeading id="uses">
        {sources.parts.length || sources.discards ? 'Uses' : 'What you can make or buy'}
      </SectionHeading>
      {sources.discards && (
        <p className="mt-3 text-sm">The Hunter’s Hammer discards this item without giving you any parts.</p>
      )}
      {sources.parts.length > 0 && (
        <div className="mt-4 rounded-(--radius-panel) border border-(--line) bg-(--panel) p-4 text-sm/6">
          <h3 className="font-bold">Hunter’s Hammer</h3>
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
