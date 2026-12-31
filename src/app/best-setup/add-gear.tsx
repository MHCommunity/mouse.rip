import { Textarea } from '@/components/ui/input';
import React, { useMemo, useState } from 'react';
import { ScrollRegion } from '@/components/wide-table';
import { GameImage } from '@/components/game-image';
import { readSetup, useNotes } from '@/lib/field-notes';
import { itemImageUrl } from '@/lib/image-urls';
import type { Catalog } from '@/lib/catch-rate/data';
import type { OwnedItems } from '@/lib/hunt-setup/camp';
import type { Setup } from '@/lib/catch-rate/engine';
import { MAX_GEAR_TEXT, readGearText, readInventory } from '@/lib/gear-import';
import { InventoryFile } from '@/components/field-guide/inventory-file';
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
  // An opened export file, kept out of the text box: it can run to hundreds of kilobytes.
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [includeSaved, setIncludeSaved] = useState(false);
  const saved = useMemo(() => {
    const gear = setups.map(readSetup);
    if (recent) gear.push(recent);
    return [...new Set(gear.flatMap(({ weapon, base, charm }) => [weapon, base, charm]).filter(Boolean))];
  }, [setups, recent]);
  const preview = useMemo(() => {
    if (file) return readInventory(file.text, catalog, items);
    if (text.trim() || includeSaved) return readGearText(text, catalog, items, includeSaved ? saved : []);
  }, [file, text, catalog, items, includeSaved, saved]);
  const replacement =
    preview?.removed && preview.complete && (preview.complete.weapons.length || preview.complete.bases.length)
      ? preview.complete
      : null;
  const finish = (next: OwnedItems) => (event: React.MouseEvent<HTMLButtonElement>) => {
    onAdd(next);
    setText('');
    setFile(null);
    setIncludeSaved(false);
    const details = event.currentTarget.closest('details')!;
    details.open = false;
    details.querySelector('summary')?.focus();
  };

  return (
    <details className="min-w-0 text-sm">
      <summary className="cursor-pointer font-semibold text-(--plum)">Import gear</summary>
      <div className="mt-2 space-y-2">
        {!file && !preview?.complete && saved.length > 0 && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={includeSaved} onChange={(event) => setIncludeSaved(event.target.checked)} />
            Include gear from the estimator
          </label>
        )}
        {file ? (
          <p className="flex flex-wrap items-center gap-2">
            <span className="wrap-anywhere">{file.name}</span>
            <button type="button" className="font-semibold text-(--plum)" onClick={() => setFile(null)}>
              Clear file
            </button>
          </p>
        ) : (
          <>
            <p>Paste a gear list, a Best setup link, or an inventory export.</p>
            <Textarea
              aria-label="Gear list"
              rows={3}
              maxLength={MAX_GEAR_TEXT}
              value={text}
              placeholder={'DMM, Clockwork Base\nUltimate Ancient Charm'}
              onChange={(event) => setText(event.target.value)}
            />
            {!text && <p>MouseHunt Improved → Kingdom → Export Data → Inventory (JSON or CSV).</p>}
            <InventoryFile onText={(fileText, name) => setFile({ name, text: fileText })} />
          </>
        )}
        {file && !preview && <p role="alert">Choose an Inventory export from MouseHunt Improved.</p>}
        {preview && (
          <>
            <p role="status" className="wrap-anywhere text-(--muted)">
              {preview.source === 'inventory' && 'Inventory export. '}
              {preview.source === 'link' && 'Gear from a link. '}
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
            )}
            <div className={actions.actions}>
              {preview.added.length > 0 && (
                <button type="button" className="scroll-mb-24" onClick={finish(preview.items)}>
                  Add to my items
                </button>
              )}
              {replacement && (
                <button type="button" className="scroll-mb-24" onClick={finish(replacement)}>
                  Replace my items (remove {formatCount(preview.removed!, 'item')})
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </details>
  );
}
