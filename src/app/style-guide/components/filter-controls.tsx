'use client';

import { useState, type ReactNode } from 'react';
import { FilterStylePicker, filterClass, type FilterStyle } from './filter-style';
import { ScrollFilters } from '@/components/field-guide/filter-row';
import { ToolCategories } from '@/components/field-guide/directory-filters';
import { ItemFilters } from '@/components/field-guide/item-filters';
import { PowerFilter } from '@/components/field-guide/power-filter';
import { Link } from '@/components/site-link';
import { orderClassifications } from '@/lib/item-classifications';
import { powerTypeLabel } from '@/lib/power-types';
import { formatCount } from '@/utils';
import styles from './filter-samples.module.css';

export function FilterComparison({ children }: { children: ReactNode }) {
  const [style, setStyle] = useState<FilterStyle>('square');
  return (
    <>
      <FilterStylePicker value={style} onChange={setStyle} />
      <ScrollFilters value={style === 'scroll'}>
        <div className={filterClass(style)}>{children}</div>
      </ScrollFilters>
    </>
  );
}

export function ToolSample({ groups, tools }: { groups: string[]; tools: { name: string; group: string }[] }) {
  const [category, setCategory] = useState<string | null>(null);
  const matches = category ? tools.filter((tool) => tool.group === category) : tools;
  return (
    <>
      <ToolCategories groups={groups} value={category} onChange={setCategory} />
      <p role="status">
        {formatCount(matches.length, 'tool')} ·{' '}
        {matches
          .slice(0, 3)
          .map((tool) => tool.name)
          .join(', ')}
        {matches.length > 3 ? '…' : ''}
      </p>
    </>
  );
}

type Inventory = { counts: Record<string, number>; groups: Record<string, Record<string, number>> };
export function ItemSample({ all, tradable }: { all: Inventory; tradable: Inventory }) {
  const [only, setOnly] = useState(false);
  const [type, setType] = useState<string | null>('stat');
  const [sub, setSub] = useState<string | null>(null);
  const { counts, groups } = only ? tradable : all;
  const params = new URLSearchParams();
  if (type) params.set('type', type);
  if (sub) params.set('sub', sub);
  if (only) params.set('tradable', '1');
  const total = type
    ? ((sub ? groups[type]?.[sub] : counts[type]) ?? 0)
    : Object.values(counts).reduce((sum, n) => sum + n, 0);
  return (
    <>
      <label className={styles.toggle}>
        <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> Tradable only
      </label>
      <ItemFilters
        order={orderClassifications(Object.keys(all.counts))}
        active={type}
        counts={counts}
        onType={(value) => {
          setType(value);
          setSub(null);
        }}
        sub={sub}
        onSub={setSub}
        subCounts={type && all.groups[type] ? (groups[type] ?? {}) : undefined}
      />
      <p role="status">
        <Link href={params.size ? '/items?' + params : '/items'}>View {formatCount(total, 'item')} →</Link>
      </p>
    </>
  );
}

export function PowerSample({
  counts,
  total,
  minlucks = false,
}: {
  counts: Record<string, number>;
  total: number;
  minlucks?: boolean;
}) {
  const [power, setPower] = useState<string | null>(minlucks ? 'draconic' : 'hydro');
  const path = minlucks ? '/minlucks' : '/mice';
  const param = minlucks ? 'power' : 'weakto';
  return (
    <>
      <PowerFilter
        value={power}
        onChange={setPower}
        label={minlucks ? 'Show minlucks for one power type' : 'Weak to'}
        allLabel={minlucks ? 'All types' : undefined}
      />
      <p role="status">
        <Link href={power ? `${path}?${param}=${power}` : path}>
          View {formatCount(power ? counts[power] : total, 'mouse', 'mice')}
          {power && (minlucks ? ` with ${powerTypeLabel(power)} minluck` : ` weak to ${powerTypeLabel(power)}`)} →
        </Link>
      </p>
    </>
  );
}
