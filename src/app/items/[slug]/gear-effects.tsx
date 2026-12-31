import { HEADLINE_PANEL } from '@/components/panel';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import type { GearEffect } from '@/lib/gear-effects';

/** What the item does in each location, laid out like a location page's "Trap effects" table. */
export function GearEffects({ effects }: { effects: GearEffect[] }) {
  return (
    <section className="mt-8">
      <SectionHeading id="trap-effects">Trap effects</SectionHeading>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        <Link href="/trap-special-effects" className="link-quiet">
          Compare effects across locations
        </Link>
      </p>
      <div className={`mt-4 overflow-hidden ${HEADLINE_PANEL}`}>
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                Location
              </th>
              <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                Effect
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {effects.map((row) => (
              <tr key={row.location} className="align-top">
                <td className="px-3 py-2 sm:px-4 sm:whitespace-nowrap">
                  {/* Native fragment navigation, so the browser scrolls to the location's effects table. */}
                  {row.locationId ? (
                    <a href={`/locations/${row.locationId}#local-effects`} className="row-link">
                      {row.location}
                    </a>
                  ) : (
                    <span className="text-zinc-900 dark:text-white">{row.location}</span>
                  )}
                </td>
                <td className="px-3 py-2 text-zinc-600 sm:px-4 dark:text-zinc-300">
                  {row.effects.map((effect) => (
                    <p key={effect}>{effect}</p>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
