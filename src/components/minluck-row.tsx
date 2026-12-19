import { PowerTypeSet } from '@/components/power-type';
import { Link } from '@/components/site-link';
import { GameImage } from '@/components/game-image';
import { ColorScaleBadge } from '@/components/color-scale-badge';
import { mouseImageUrl } from '@/lib/image-urls';
import { minlucksByValue, minluckFor } from '@/lib/power-types';
import type { SlimMouse } from '@/types';

export function MinluckRow({ mouse, power }: { mouse: SlimMouse; power: string | null }) {
  const value = power && minluckFor(mouse.minlucks, power);
  const rows = power ? (value ? [{ value, types: [power] }] : []) : minlucksByValue(mouse.minlucks);

  return (
    <li className="flex items-center gap-3 border-b border-zinc-100 py-2.5 [contain-intrinsic-size:auto_72px] [content-visibility:auto] last:border-b-0 dark:border-zinc-800">
      <GameImage src={mouseImageUrl(mouse.type)} width={48} height={48} className="size-12 shrink-0" />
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
      <dl className="flex max-w-[60%] min-w-0 flex-col items-end gap-1">
        {rows.length === 0 ? (
          <dd className="text-sm text-zinc-600 dark:text-zinc-400">No data</dd>
        ) : (
          rows.map((row) => (
            <div key={row.value} className="flex items-center gap-2">
              <dt className="text-right text-sm text-pretty text-zinc-700 dark:text-zinc-300">
                <PowerTypeSet types={row.types} />
              </dt>
              <dd>
                <ColorScaleBadge value={row.value} />
              </dd>
            </div>
          ))
        )}
      </dl>
    </li>
  );
}
