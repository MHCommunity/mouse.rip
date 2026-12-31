import { GameImage } from '@/components/game-image';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import { PowerTypeName } from '@/components/power-type';
import { POWER_TYPES, isWeakTo } from '@/lib/power-types';
import { itemImageUrl } from '@/lib/image-urls';
import { compareCheeseOrder } from '@/lib/cheese-order';
import { itemPath } from '@/lib/crafting';
import { listings, partText } from '@/lib/item-sources';
import type { Mouse } from '@/types';

function shopStock(id: string) {
  return listings.filter((item) => item.location === id);
}

/** How many items this location's shop sells, for the jump links. */
export function shopCount(id: string) {
  return shopStock(id).length;
}

export function HuntOverview({ mice, advice }: { mice: Mouse[]; advice?: string }) {
  const matches = POWER_TYPES.map((type) => ({
    type,
    count: mice.filter((mouse) => isWeakTo(mouse.effectivenesses, type)).length,
  }))
    .filter((row) => row.count)
    .sort((a, b) => b.count - a.count);
  if (!matches.length && !advice) return null;
  const counts = (
    <>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {matches.map(({ type, count }) => (
          <Link
            key={type}
            className="inline-flex items-center gap-1.5 font-semibold text-(--plum) hover:underline"
            href={`/reference/power-types/${type}`}
          >
            <PowerTypeName type={type} />
            <span className="text-xs text-(--muted)">{count}</span>
          </Link>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-(--muted)">
        Ties count for each top type unless all types tie. Bait and stage affect attraction.
      </p>
    </>
  );
  return (
    <section
      className="mt-6 rounded-2xl border border-(--line) bg-(--panel) p-4 text-sm sm:p-5"
      aria-labelledby="power-types-heading"
    >
      {advice ? (
        <>
          <h2 id="power-types-heading" className="sr-only">
            What to hunt
          </h2>
          <p className="max-w-prose leading-6">{advice}</p>
          {!!matches.length && (
            <details className="mt-2 open:space-y-2">
              <summary className="cursor-pointer font-semibold text-(--plum)">Power types by mouse count</summary>
              {counts}
            </details>
          )}
        </>
      ) : (
        <>
          <h2 id="power-types-heading" className="mb-1.5 text-base font-semibold">
            Most effective power types
          </h2>
          {counts}
        </>
      )}
    </section>
  );
}

/** What the location's shop sells. Item pages link straight to a row here. */
export function LocationShop({ id }: { id: string }) {
  const stock = shopStock(id);
  const groups = [
    { name: 'Weapons and bases', items: stock.filter((item) => ['weapon', 'base'].includes(item.category)) },
    {
      name: 'Bait and charms',
      items: stock
        .filter((item) => ['bait', 'trinket'].includes(item.category))
        .sort((a, b) => compareCheeseOrder(a.name, b.name)),
    },
    {
      name: 'Other items',
      items: stock.filter((item) => !['weapon', 'base', 'bait', 'trinket'].includes(item.category)),
    },
  ].filter((group) => group.items.length);
  if (!stock.length) return null;
  return (
    <section id="shop" className="mt-10 scroll-mt-4" aria-labelledby="shop-heading">
      <SectionHeading id="shop-heading">Shop</SectionHeading>
      <p className="mt-1 text-sm text-(--muted)">Stock and prices can change during events.</p>
      {groups.map((group) => (
        <div key={group.name} className="mt-4">
          <h3 className="font-semibold">{group.name}</h3>
          <ul className="mt-2 grid gap-3 md:grid-cols-2">
            {group.items.map((item) => (
              <li
                key={item.type}
                id={'shop-' + item.type}
                className="flex scroll-mt-4 items-center gap-2 rounded-md p-1 target:bg-(--blush) target:ring-1 target:ring-(--plum)"
              >
                <GameImage src={itemImageUrl(item.type)} width={36} height={36} />
                <div>
                  <Link className="font-semibold text-(--plum) hover:underline" href={itemPath(item.type)}>
                    {item.name}
                  </Link>
                  <p className="text-xs text-(--muted)">{item.price}</p>
                  {item.requirements.length > 0 && <small>Requires {partText(item.requirements)}</small>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
