import { useMemo, useState, type ComponentProps } from 'react';
import { ItemPicker, type PickerOption } from '@/components/item-picker';
import type { ArchiveMapping } from '@/lib/archive-trend';
import { loadItemIndex, loadMouseIndex, type IndexedItem } from '@/lib/client-index';
import { eventsForItem } from '@/lib/event-records';
import { itemImageUrl, locationImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { itemAbbreviations } from '@/lib/item-abbreviations';
import { classificationLabel, itemSubgroup, subgroupLabel, OTHER_SUBGROUP } from '@/lib/item-classifications';
import { mousePlaces, mouseRegions } from '@/lib/mice-filters-places';
import { POWER_TYPES, powerTypeLabel } from '@/lib/power-types';
import { useClientIndex } from '@/lib/use-client-index';

export type ArchiveOption = PickerOption & { mapping?: ArchiveMapping };

const regions = new Map(mouseRegions().map((region) => [region.slug, region.name]));
const places = new Map(mousePlaces().map((place) => [place.id, place]));

function itemGroup(item: IndexedItem, kind: ArchiveMapping['kind']) {
  if (kind === 'traps') {
    const power = POWER_TYPES.find((type) => item.tags?.includes(type));
    if (power) return powerTypeLabel(power);
  }
  if (kind !== 'loot') {
    const event = eventsForItem(item)[0];
    if (event) return event.name;
    if (item.tags?.some((tag) => tag === 'rift' || tag.startsWith('rift_'))) return 'Rift';
    const area = item.tags?.find((tag) => places.has(tag));
    if (area) return places.get(area)!.name;
    return 'General';
  }
  const subgroup = itemSubgroup(item);
  return subgroup && subgroup !== OTHER_SUBGROUP
    ? subgroupLabel(item.classification, subgroup)
    : classificationLabel(item.classification);
}

type Props = Omit<ComponentProps<typeof ItemPicker>, 'options' | 'onUse'> & { options: ArchiveOption[] };

export function ArchivePicker({ options, ...props }: Props) {
  const [used, setUsed] = useState(false);
  const kind = options.find((o) => o.mapping)?.mapping?.kind;
  const enabled = used || options.some((o) => o.mapping && o.value === props.value);
  const mice = useClientIndex(loadMouseIndex, enabled && kind === 'mice');
  const items = useClientIndex(
    loadItemIndex,
    enabled && !!kind && kind !== 'mice' && kind !== 'locations' && kind !== 'stages',
  );
  const byMouse = useMemo(() => new Map(mice.data?.map((m) => [m.id, m])), [mice.data]);
  const byItem = useMemo(() => new Map(items.data?.map((i) => [i.id, i])), [items.data]);

  const choices = useMemo(() => {
    // A current catalog can add artwork and search terms, never replace the snapshot's names or keys.
    return options.map((option): PickerOption => {
      if (!option.mapping) return option;
      const { kind, gameId, slug } = option.mapping;
      if (kind === 'locations') {
        const place = places.get(slug);
        if (!place) return option;
        return {
          ...option,
          group: regions.get(place.region) ?? 'Event areas',
          image: place.region ? locationImageUrl(place.slug) : '/images/locations/events/' + place.id + '.jpg',
          aliases: [option.value, place.name],
        };
      }
      if (kind === 'mice') {
        const mouse = byMouse.get(gameId);
        if (mouse?.type !== slug) return option;
        return {
          ...option,
          image: mouseImageUrl(slug),
          group: mouse.group,
          aliases: [option.value, mouse.name, mouse.abbreviated_name ?? option.name],
        };
      }
      const item = byItem.get(gameId);
      if (item?.type !== slug) return option;
      return {
        ...option,
        image: itemImageUrl(slug),
        group: itemGroup(item, kind),
        aliases: [option.value, item.name, ...itemAbbreviations(item.type, item.name).terms],
      };
    });
  }, [options, byMouse, byItem]);
  return (
    <ItemPicker
      {...props}
      options={choices}
      maxOptions={100}
      onUse={() => {
        setUsed(true);
        if (items.failed) items.retry();
        if (mice.failed) mice.retry();
      }}
    />
  );
}
