import { Textarea } from '@/components/ui/input';
import { useMemo, useState } from 'react';
import { ScrollRegion } from '@/components/wide-table';
import { GameImage } from '@/components/game-image';
import { readSetup, useNotes } from '@/lib/field-notes';
import { itemImageUrl } from '@/lib/image-urls';
import type { Catalog } from '@/lib/catch-rate/data';
import type { OwnedItems } from '@/lib/catch-rate/camp';
import type { Setup } from '@/lib/catch-rate/engine';
import { parseGearList } from '@/lib/catch-rate/gear-list';
import { formatCount } from '@/utils';
import actions from '@/components/field-guide/actions.module.css';

export function AddGear({
  catalog,
  items,
  recent,
  onAdd,
}: {
  catalog: Catalog;
  items: OwnedItems;
  recent?: Setup;
  onAdd: (items: OwnedItems) => void;
}) {
  const { setups } = useNotes();
  const [text, setText] = useState('');
  const [includeSaved, setIncludeSaved] = useState(false);
  const saved = useMemo(() => {
    const gear = setups.map(readSetup);
    if (recent) gear.push(recent);
    return [...new Set(gear.flatMap(({ weapon, base, charm }) => [weapon, base, charm]).filter(Boolean))];
  }, [setups, recent]);
  const names = includeSaved ? [text, ...saved].join('\n') : text;
  const preview = useMemo(() => (names.trim() ? parseGearList(names, catalog, items) : null), [names, catalog, items]);

  return (
    <details className="min-w-0 text-sm">
      <summary className="cursor-pointer font-semibold text-(--plum)">
        Paste a gear list{saved.length > 0 && ' or use saved gear'}
      </summary>
      <div className="mt-2 space-y-2">
        <p>Separate gear names or abbreviations with commas or line breaks.</p>
        {saved.length > 0 && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={includeSaved} onChange={(event) => setIncludeSaved(event.target.checked)} />
            Include gear from the estimator
          </label>
        )}
        <Textarea
          aria-label="Gear list"
          rows={3}
          maxLength={50000}
          value={text}
          placeholder={'Dark Magic Mirrors Trap\nClockwork Base\nUltimate Ancient Charm'}
          onChange={(event) => setText(event.target.value)}
        />
        {preview && (
          <>
            <p role="status" className="wrap-anywhere text-(--muted)">
              {preview.added.length ? formatCount(preview.added.length, 'new item') + '.' : 'No new items.'}
              {preview.unknown.length > 0 &&
                ' Skipped ' +
                  preview.unknown.slice(0, 3).join(', ') +
                  (preview.unknown.length > 3 ? ', and ' + (preview.unknown.length - 3) + ' more.' : '.')}
              {preview.ambiguous.length > 0 &&
                ' ' +
                  preview.ambiguous.join(', ') +
                  (preview.ambiguous.length === 1 ? ' matches' : ' match') +
                  ' more than one item, so use the full name.'}
            </p>
            {preview.added.length > 0 && (
              <>
                <ScrollRegion label="Gear to add" className="max-h-40 overflow-auto focus-visible:outline-ring">
                  <ul className="space-y-1">
                    {preview.added.map(({ type, name }) => (
                      <li key={type} className="flex items-center gap-2">
                        <GameImage src={itemImageUrl(type)} width={24} height={24} />
                        {name}
                      </li>
                    ))}
                  </ul>
                </ScrollRegion>
                <button
                  type="button"
                  className={actions.action + ' scroll-mb-24'}
                  onClick={(event) => {
                    onAdd(preview.items);
                    setText('');
                    setIncludeSaved(false);
                    const details = event.currentTarget.closest('details')!;
                    details.open = false;
                    details.querySelector('summary')?.focus();
                  }}
                >
                  Add to my items
                </button>
              </>
            )}
          </>
        )}
      </div>
    </details>
  );
}
