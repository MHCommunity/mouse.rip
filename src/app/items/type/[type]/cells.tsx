import clsx from 'clsx';

import { CHEESE_EFFECTS, type ShopCell } from '@/lib/item-table';
import { formatNumber } from '@/utils';

/** An empty stat, which a screen reader reads as "none". */
export function None({ label = 'None' }: { label?: string }) {
  return (
    <span className="text-zinc-400 dark:text-zinc-500">
      <span aria-hidden="true">–</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function CheeseEffect({ freshness }: { freshness: number }) {
  if (!freshness) return <None />;
  return (
    <span
      className={clsx(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
        freshness > 0
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
          : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
      )}
    >
      {CHEESE_EFFECTS[freshness]}
    </span>
  );
}

export function Price({ text, shop }: { text: string; shop: ShopCell | null }) {
  if (!shop) return <None />;
  return (
    <>
      <span className="font-medium text-zinc-900 dark:text-white">{text}</span>
      <span className="cell-sub">
        {shop.href ? (
          // Native fragment navigation, so the browser scrolls to the shop on the location page.
          <a className="link-quiet" href={shop.href}>
            {shop.name}
          </a>
        ) : (
          shop.name
        )}
        {shop.others > 0 && ` and ${formatNumber(shop.others)} more`}
      </span>
    </>
  );
}
