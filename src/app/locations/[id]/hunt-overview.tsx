import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { PowerTypeName } from '@/components/power-type';
import { POWER_TYPES, bestPowerTypes } from '@/lib/power-types';
import { itemImageUrl } from '@/lib/image-urls';
import { itemPath } from '@/lib/crafting';
import { listings, partText } from '@/lib/item-sources';
import type { Mouse } from '@/types';

export function HuntOverview({ id, mice }: { id: string; mice: Mouse[] }) {
  const top = mice.map((mouse) => bestPowerTypes(mouse.effectivenesses));
  const matches = POWER_TYPES.map((type) => ({ type, count: top.filter((set) => set.includes(type)).length }))
    .filter((row) => row.count)
    .sort((a, b) => b.count - a.count);
  const stock = listings.filter((item) => item.location === id);
  const groups = [
    { name: 'Weapons and bases', items: stock.filter((item) => ['weapon', 'base'].includes(item.category)) },
    { name: 'Bait and charms', items: stock.filter((item) => ['bait', 'trinket'].includes(item.category)) },
    {
      name: 'Other items',
      items: stock.filter((item) => !['weapon', 'base', 'bait', 'trinket'].includes(item.category)),
    },
  ].filter((group) => group.items.length);
  if (!matches.length && !stock.length) return null;
  return (
    <section
      className="mt-6 space-y-3 rounded-2xl border border-(--line) bg-(--panel) p-4 text-sm sm:p-5"
      aria-label="Hunting overview"
    >
      {matches.length > 0 && (
        <div>
          <h2 className="mb-1.5 text-base font-bold">Most effective power types</h2>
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
            A mouse counts for each of its top power types. Bait and stage affect which mice you attract.
          </p>
        </div>
      )}
      {stock.length > 0 && (
        <details id="shop" className="border-t border-(--line) pt-2">
          <summary className="cursor-pointer py-1 font-semibold text-(--plum)">Shop prices ({stock.length})</summary>
          {groups.map((group) => (
            <div key={group.name} className="mt-4">
              <h3 className="font-bold">{group.name}</h3>
              <ul className="mt-2 grid gap-3 md:grid-cols-2">
                {group.items.map((item) => (
                  <li
                    key={item.type}
                    id={'shop-' + item.type}
                    className="flex scroll-mt-20 items-center gap-2 rounded-md p-1 target:bg-(--blush) target:ring-1 target:ring-(--plum)"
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
          <p className="mt-3 text-xs text-(--muted)">Stock and prices can change during events.</p>
        </details>
      )}
    </section>
  );
}
