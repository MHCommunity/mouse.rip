import { type Adventure, type titleAchievement } from '@/lib/adventures';
import { itemImageUrl, locationMapImageUrl, mouseImageUrl, titleImageUrl } from '@/lib/image-urls';
import { itemPath } from '@/lib/crafting';
import { mouseSlug } from '@/lib/game-data';
import { formatNumber } from '@/utils';
import { GameImage } from './game-image';
import { Link } from './site-link';
import { SectionHeading } from './section-heading';

function adventureArt({ item, places, mice }: Adventure) {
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
export function AdventureBook({ entries }: { entries: Adventure[] }) {
  const current = entries.filter((e) => !e.archived);
  const past = entries.filter((e) => e.archived);
  const groups = Object.values(Object.groupBy(current, (e) => e.rank.id)).filter((g) => g !== undefined);
  return (
    <>
      <nav className="mt-5 mb-6 flex flex-wrap gap-2" aria-label="Adventures by rank">
        {groups.map(([{ rank }]) => (
          <a className="pill-link" key={rank.id} href={'#' + rank.id}>
            {rank.name}
          </a>
        ))}
        {past.length > 0 && (
          <a href="#past-adventures" className="pill-link">
            Past adventures
          </a>
        )}
      </nav>
      {groups.map((group) => {
        const { rank } = group[0];
        return (
          <section
            key={rank.id}
            className="grid items-start border-t border-(--line) py-1 lg:grid-cols-[minmax(0,26%)_1fr] lg:gap-5"
          >
            <SectionHeading id={rank.id} className="pt-4 text-balance">
              <Link
                href={'/titles#' + rank.id}
                className="inline-flex max-w-full items-center gap-2 text-xl hover:underline"
              >
                <GameImage src={titleImageUrl(rank.id)} width={32} height={32} className="size-8 shrink-0" />
                <span className="wrap-anywhere">{rank.name.replace('/', '/\u200b')}</span>
              </Link>
            </SectionHeading>
            <AdventureLinks entries={group} />
          </section>
        );
      })}
      {past.length > 0 && (
        <section className="mt-10 space-y-4">
          <SectionHeading id="past-adventures">Past adventures</SectionHeading>
          <AdventureLinks entries={past} />
        </section>
      )}
    </>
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
