import { classificationName, classificationLabel, subgroupLabel, subgroupsPresent } from '@/lib/item-classifications';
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
      {active && subCounts && (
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
            ...subgroupsPresent(active, [...Object.keys(subCounts), ...(sub ? [sub] : [])]).map((key) => ({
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
