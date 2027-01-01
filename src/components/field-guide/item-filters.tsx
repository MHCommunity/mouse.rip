import {
  classificationName,
  classificationLabel,
  subgroupLabel,
  subgroupsPresent,
  SUBGROUPS,
} from '@/lib/item-classifications';
import { DirectoryFilters } from './directory-filters';

export function ItemFilters({
  order,
  counts,
  active,
  onType,
  subCounts,
  sub,
  onSub,
}: {
  order: string[];
  counts: Record<string, number>;
  active: string | null;
  onType: (value: string | null) => void;
  subCounts?: Record<string, number>;
  sub: string | null;
  onSub: (value: string | null) => void;
}) {
  const types = order.filter((key) => key === active || counts[key] > 0);
  // Keep a selected filter removable, and a lone type selectable if it opens subgroups.
  const [first] = types;
  if (!active && types.length < 2 && (!first || counts[first] === 1 || !SUBGROUPS[first])) return null;
  const groups =
    active && subCounts ? subgroupsPresent(active, [...Object.keys(subCounts), ...(sub ? [sub] : [])]) : [];
  return (
    <>
      <DirectoryFilters
        label="Item type"
        value={active}
        onChange={(key) => onType(key === active ? null : key)}
        options={[
          { value: null, label: 'All' },
          ...types.map((key) => ({ value: key, label: classificationName(key), count: counts[key] ?? 0 })),
        ]}
      />
      {active && subCounts && (sub || groups.length > 1) && (
        <DirectoryFilters
          label={classificationName(active) + ' groups'}
          value={sub}
          onChange={onSub}
          options={[
            {
              value: null,
              label: 'All ' + classificationLabel(active).toLowerCase(),
              count: Object.values(subCounts).reduce((a, b) => a + b, 0),
            },
            ...groups.map((key) => ({
              value: key,
              label: subgroupLabel(active, key),
              count: subCounts[key] ?? 0,
            })),
          ]}
        />
      )}
    </>
  );
}
