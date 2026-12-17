import { Link } from '@/components/site-link';
import { SectionHeading } from '@/components/section-heading';
import { SourceLink } from '@/components/source-link';
import { GameImage } from '@/components/game-image';
import { mouseImageUrl } from '@/lib/image-urls';
import { mouseSlug } from '@/lib/game-data';
import { pastBaitHunts } from '@/lib/past-sources';
import { formatNumber } from '@/utils';

export function HuntHistory({ type }: { type: string }) {
  const sample = pastBaitHunts.get(type);
  if (!sample) return null;
  return (
    <section className="mt-8">
      <SectionHeading id="past-hunts">Past hunts</SectionHeading>
      <p className="mt-3 max-w-prose text-sm/6 text-(--ink)">
        <b>
          {sample.area}, {sample.year}.
        </b>{' '}
        Hunters attracted mice on {formatNumber(sample.attracted)} of {formatNumber(sample.hunts)} hunts without a
        charm. These were the three most common mice in that sample.
      </p>
      <ul className="mt-3 max-w-lg divide-y divide-(--line)">
        {sample.mice.map((mouse) => (
          <li key={mouse.type} className="flex items-center justify-between gap-3 py-2 text-sm">
            <Link
              className="flex min-w-0 items-center gap-2 font-bold text-(--plum) hover:underline"
              href={'/mice/' + mouseSlug(mouse.type)}
            >
              <GameImage src={mouseImageUrl(mouse.type)} width={36} height={36} className="shrink-0" />
              {mouse.name}
            </Link>
            <b className="tabular-nums">{formatNumber(mouse.seen)}</b>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-(--muted)">
        From <SourceLink source="mhct" />. Event rules and mouse populations can change.
      </p>
    </section>
  );
}
