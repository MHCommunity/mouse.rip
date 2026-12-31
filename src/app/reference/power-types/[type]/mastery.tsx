import { Link } from '@/components/site-link';
import { getAllMice, mouseSlug } from '@/lib/game-data';
import { powerTypeLabel } from '@/lib/power-types';
import { powerTypeMastery } from '@/lib/upstream-data';
import { formatCount } from '@/utils';

/** The mice whose catches count toward this power type's mastery on King's Crowns, from api.mouse.rip. */
export function MasteryMice({ type }: { type: string }) {
  const ids = new Set(powerTypeMastery[type] ?? []);
  const mice = getAllMice()
    .filter((mouse) => ids.has(mouse.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!mice.length) return null;
  return (
    <section id="mastery">
      <h2>King’s Crowns mastery</h2>
      <p className="my-3">
        {formatCount(mice.length, 'mouse', 'mice')} count toward {powerTypeLabel(type)} mastery on King’s Crowns.
      </p>
      <details>
        <summary className="cursor-pointer source-link">Show the {formatCount(mice.length, 'mouse', 'mice')}</summary>
        <ul className="mt-3 flex flex-wrap gap-2">
          {mice.map((mouse) => (
            <li key={mouse.id}>
              <Link className="pill-link" href={`/mice/${mouseSlug(mouse.type)}`}>
                {mouse.name}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
