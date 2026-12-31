import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { itemImageUrl, titleImageUrl } from '@/lib/image-urls';
import { itemSlug } from '@/lib/game-data';
import { rankHref, type Rank } from '@/lib/location-access';

const linkClass = 'inline-flex items-center gap-1.5 font-semibold text-(--plum) hover:underline';

/** The rank a location needs and the map pieces that open its travel route, beside each other near the top. */
export function GettingHere({ rank, items }: { rank?: Rank; items: { type: string; name: string }[] }) {
  if (!rank && !items.length) return null;
  return (
    <section
      className="mt-6 rounded-2xl border border-(--line) bg-(--panel) p-4 text-sm sm:p-5"
      aria-labelledby="getting-here-heading"
    >
      <h2 id="getting-here-heading" className="mb-1.5 text-base font-semibold">
        Getting here
      </h2>
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        {rank && (
          <div>
            <dt className="text-xs text-(--muted)">Rank</dt>
            <dd className="mt-1">
              <Link href={rankHref(rank.id)} className={linkClass}>
                <GameImage
                  src={titleImageUrl(rank.id)}
                  width={20}
                  height={20}
                  className="size-5 shrink-0 @max-[15rem]/location:hidden"
                />
                <span>{rank.name} or higher</span>
              </Link>
            </dd>
          </div>
        )}
        {items.length > 0 && (
          <div>
            <dt className="text-xs text-(--muted)">{items.length === 1 ? 'Travel item' : 'Travel items'}</dt>
            <dd className="mt-1">
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {items.map((item) => (
                  <li key={item.type}>
                    <Link href={`/items/${itemSlug(item.type)}`} className={linkClass}>
                      <GameImage
                        src={itemImageUrl(item.type)}
                        width={20}
                        height={20}
                        className="size-5 shrink-0 rounded-sm"
                      />
                      {item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}
