import { PowerTypeSet } from '@/components/power-type';
import { Link } from '@/components/site-link';
import { GameImage } from '@/components/game-image';
import { ColorScaleBadge } from '@/components/color-scale-badge';
import { mouseImageUrl } from '@/lib/image-urls';
import { encounterRequirement } from '@/lib/encounter';
import { minlucksByValue, minluckFor } from '@/lib/power-types';
import type { SlimMouse } from '@/types';
import { formatNumber } from '@/utils';

/** The width of the power column, shared with the header above the list so the two line up. */
export const POWER_COLUMN = 'w-16 shrink-0 text-right sm:w-20';

/** A mouse's row in the minlucks list: its name and group, its power, and its minlucks. */
export function MinluckPowerRow({ mouse, power }: { mouse: SlimMouse & { power?: number }; power: string | null }) {
  const requirement = encounterRequirement(mouse.type);
  const value = power && minluckFor(mouse.minlucks, power);
  const rows = power ? (value ? [{ value, types: [power] }] : []) : minlucksByValue(mouse.minlucks);

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-zinc-100 py-2.5 [contain-intrinsic-size:auto_72px] [content-visibility:auto] last:border-b-0 dark:border-zinc-800">
      <GameImage
        src={mouseImageUrl(mouse.type)}
        width={48}
        height={48}
        className="size-12 shrink-0 @max-[15rem]/luck:hidden"
      />
      <div className="min-w-0 flex-1">
        <Link
          href={`/mice/${mouse.type.replaceAll('_', '-')}`}
          className="font-medium text-zinc-900 hover:text-pink-700 dark:text-zinc-100 dark:hover:text-pink-300"
        >
          {mouse.name}
        </Link>
        {(mouse.group || mouse.subgroup) && (
          <div className="mt-0.5 text-sm text-pretty text-zinc-600 dark:text-zinc-400">
            {mouse.group}
            {mouse.subgroup && ` (${mouse.subgroup})`}
          </div>
        )}
      </div>
      <div
        className={`${POWER_COLUMN} text-sm text-zinc-700 tabular-nums @max-[31rem]/luck:w-full @max-[31rem]/luck:text-left dark:text-zinc-300`}
      >
        <span className="sr-only @max-[31rem]/luck:not-sr-only">Power </span>
        {mouse.power ? formatNumber(mouse.power) : <span className="text-zinc-600 dark:text-zinc-400">Unknown</span>}
      </div>
      <dl className="flex max-w-[50%] min-w-0 flex-col items-end gap-1 @max-[31rem]/luck:w-full @max-[31rem]/luck:max-w-full">
        {rows.length === 0 ? (
          <dd className="text-sm text-zinc-600 dark:text-zinc-400">No data</dd>
        ) : (
          rows.map((row) => (
            <div
              key={row.value}
              className="flex items-center gap-2 @max-[31rem]/luck:w-full @max-[31rem]/luck:justify-between"
            >
              <dt className="text-right text-sm text-pretty text-zinc-700 @max-[31rem]/luck:min-w-0 @max-[31rem]/luck:text-left dark:text-zinc-300">
                <PowerTypeSet types={row.types} />
              </dt>
              <dd className="shrink-0">
                <ColorScaleBadge value={row.value} />
              </dd>
            </div>
          ))
        )}
      </dl>
      {requirement && <p className="basis-full text-sm text-(--ink) sm:pl-15">{requirement}</p>}
    </li>
  );
}
