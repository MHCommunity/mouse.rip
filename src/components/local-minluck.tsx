import { ColorScaleBadge } from './color-scale-badge';
import { PowerTypeSet } from './power-type';
import type { LocationMouse } from '@/lib/location-details';

/** Location and event rows move the minluck below the mouse on narrow cards. */
export function LocalMinluck({ minluck }: Pick<LocationMouse, 'minluck'>) {
  if (!minluck) return <span className="text-sm text-(--muted)">Minluck unknown</span>;
  return (
    <div className="flex shrink-0 flex-col items-end gap-0.5 @max-[17rem]/location:w-full @max-[17rem]/location:flex-row @max-[17rem]/location:flex-wrap @max-[17rem]/location:items-center @max-[17rem]/location:gap-x-2">
      <span className="sr-only @max-[17rem]/location:not-sr-only @max-[17rem]/location:text-xs">Minluck</span>
      <ColorScaleBadge value={minluck.value} />
      <span className="max-w-32 text-right text-xs text-zinc-600 sm:max-w-48 @max-[17rem]/location:max-w-full @max-[17rem]/location:text-left dark:text-zinc-400">
        <PowerTypeSet types={minluck.types} />
      </span>
    </div>
  );
}
