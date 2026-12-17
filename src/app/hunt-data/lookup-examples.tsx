import React from 'react';
import { GameImage } from '@/components/game-image';
import { itemImageUrl, locationImageUrl, mouseImageUrl } from '@/lib/image-urls';
import type { Choice, Lookup } from '@/lib/hunt-data';

const scrap = ['Scrap Metal', itemImageUrl('scrap-metal-craft-item', 'large')];
const bark = ['Bark', mouseImageUrl('bark', 'square')];
const relic = ['Ancient Relic', itemImageUrl('ancient-relic-collectible', 'large')];
const suggestions: Record<Lookup, string[][]> = {
  mouse: [bark, ['Zombie', mouseImageUrl('zombie', 'square')], ['Glazy', mouseImageUrl('glazed', 'square')]],
  loot: [scrap, relic, ['Radioactive Sludge', itemImageUrl('radioactive-sludge-craft-item', 'large')]],
  map: [
    ['Fort Rox Map', locationImageUrl('fort-rox')],
    ['Living Garden Map', locationImageUrl('living-garden')],
    ['Moussu Picchu Map', locationImageUrl('moussu-picchu')],
  ],
  mousemaps: [bark, scrap, ['Black Widow', mouseImageUrl('black-widow', 'square')]],
  convertible: [
    ['Unstable Curd', itemImageUrl('unstable-curd-convertible', 'large')],
    ['Arduous Treasure Chest', itemImageUrl('arduous-treasure-chest-convertible', 'large')],
    ['Fort Rox Treasure Chest', itemImageUrl('fort-rox-treasure-chest-convertible', 'large')],
  ],
  itemconvertibles: [['SUPER|brie+', itemImageUrl('super-brie-cheese', 'large')], scrap, relic],
};
export function LookupExamples({
  kind,
  options,
  choose,
}: {
  kind: Lookup;
  options: Choice[];
  choose: (id: string) => void;
}) {
  const examples = suggestions[kind].flatMap(([name, image]) => {
    const option = options.find((entry) => entry.name === name);
    return option ? [{ ...option, image }] : [];
  });
  if (!examples.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <span className="text-sm text-(--muted)">Try</span>
      {examples.map((o) => (
        <button
          key={o.value}
          type="button"
          className="flex items-center gap-2 font-semibold text-(--plum) underline-offset-4 hover:underline"
          onClick={() => choose(o.value)}
        >
          <GameImage src={o.image} width={36} height={36} className="size-9 rounded-md object-contain" />
          {o.name}
        </button>
      ))}
    </div>
  );
}
