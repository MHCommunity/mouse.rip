import { ArrowUpRightIcon } from '@heroicons/react/16/solid';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { itemImageUrl, titleImageUrl } from '@/lib/image-urls';
import { itemSlug } from '@/lib/game-data';
import { rankHref, type Rank } from '@/lib/location-access';

const linkClass = 'inline-flex items-center gap-1.5 font-semibold text-(--plum) hover:underline';

/** The rank a location needs and the map pieces that open its travel route, beside each other near the top. */
export function GettingHere({
  rank,
  items,
  guide,
  guideId,
}: {
  rank?: Rank;
  items: { type: string; name: string }[];
  guide?: string;
  guideId?: string;
}) {
  if (!rank && !items.length && !guide) return null;
  return (
    <section
      className="mt-6 rounded-2xl border border-(--line) bg-(--panel) p-4 text-sm sm:p-5"
      aria-labelledby="getting-here-heading"
    >
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="getting-here-heading" className="text-base font-semibold">
          Getting here
        </h2>
        {guide && (
          <a id={guideId} href={guide} target="_blank" rel="noopener noreferrer" className="source-link">
            <span className="sr-only">MouseHunt </span>Essentials{' '}
            <span className="whitespace-nowrap">
              Guide <ArrowUpRightIcon className="inline size-3.5" aria-hidden="true" />
            </span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
      </div>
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
