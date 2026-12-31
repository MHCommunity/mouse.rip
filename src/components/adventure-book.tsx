import { type Adventure, type titleAchievement } from '@/lib/adventures';
import { itemImageUrl, locationMapImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { itemPath } from '@/lib/crafting';
import { mouseSlug } from '@/lib/game-data';
import { formatNumber } from '@/utils';
import { GameImage } from './game-image';
import { Link } from './site-link';
import { SectionHeading } from './section-heading';

export function adventureArt({ item, places, mice }: Adventure) {
  if (mice.length) return mouseImageUrl(mice[0].type);
  const map = places.map((p) => p.slug && locationMapImageUrl(p.slug)).findLast(Boolean);
  return map ?? itemImageUrl(item.type);
}

export function AdventureLinks({ entries, showRank = false }: { entries: Adventure[]; showRank?: boolean }) {
  return (
    <ul className="grid gap-x-6 sm:grid-cols-2">
      {entries.map((entry) => {
        const { item, rank, places, year, archived } = entry;
        return (
          <li key={item.type} className={showRank || archived ? 'border-t border-(--line)' : undefined}>
            <Link
              className="flex items-center gap-3 py-3 text-sm text-(--plum) hover:underline"
              href={itemPath(item.type)}
            >
              <GameImage
                src={adventureArt(entry)}
                className="size-11 shrink-0 rounded-lg object-cover"
                width={40}
                height={40}
              />
              <span>
                <strong className="block text-base">{item.name}</strong>
                <span className="text-(--muted)">
                  {archived
                    ? year
                      ? rank.name + ' (' + year + ')'
                      : rank.name
                    : showRank
                      ? rank.name
                      : places.map((p) => p.name).join(', ')}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
export function AdventureDetails({ entry }: { entry: Adventure }) {
  const { places, mice } = entry;
  return (
    <section className="mt-8">
      <SectionHeading id="adventure">Hunting locations</SectionHeading>
      <ul className="mt-3 flex flex-wrap gap-2">
        {places.map((p) => (
          <li key={p.id}>
            {p.slug ? (
              <Link className="pill-link" href={'/locations/' + p.slug}>
                {p.name}
              </Link>
            ) : (
              <span className="inline-block py-1 text-sm">{p.name}</span>
            )}
          </li>
        ))}
      </ul>
      {!!mice.length && (
        <div className="mt-6">
          <h3 className="font-semibold text-(--ink)">{mice.length === 1 ? 'Mouse to catch' : 'Mice to catch'}</h3>
          <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
            {mice.map((m) => (
              <li key={m.type}>
                <Link
                  className="inline-flex items-center gap-2 font-semibold text-(--plum) hover:underline"
                  href={'/mice/' + mouseSlug(m.type)}
                >
                  <GameImage
                    src={mouseImageUrl(m.type)}
                    width={36}
                    height={36}
                    className="size-9 shrink-0 rounded-md"
                  />
                  {m.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function RankRequirement({ rank, wisdom }: NonNullable<ReturnType<typeof titleAchievement>>) {
  return (
    <section className="mt-8">
      <SectionHeading id="rank">How to earn this title</SectionHeading>
      <p className="mt-3">
        {rank.name} requires <strong>{formatNumber(wisdom)} total wisdom</strong>.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link className="pill-link" href={'/rank-up-calculator?target=' + rank.id}>
          Calculate hunts to {rank.name}
        </Link>
        <Link className="pill-link" href={'/titles#' + rank.id}>
          See what {rank.name} unlocks
        </Link>
      </div>
    </section>
  );
}
