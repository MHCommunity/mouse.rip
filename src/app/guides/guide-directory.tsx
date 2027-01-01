'use client';

import { useState, type ReactNode } from 'react';
import { DirectoryFilters } from '@/components/field-guide/directory-filters';
import { SectionHeading } from '@/components/section-heading';

const sections = [
  { value: 'hunters', label: 'Player guides', id: 'guides-heading' },
  { value: 'reference', label: 'Reference', id: 'reference-heading' },
] as const;

export function GuideDirectory(props: { hunters: ReactNode; reference: ReactNode }) {
  const [category, setCategory] = useState<string | null>(null);
  return (
    <>
      <DirectoryFilters
        label="Filter guides"
        value={category}
        onChange={setCategory}
        options={[{ value: null, label: 'All' }, ...sections]}
      />
      {sections.map(({ value, label, id }) =>
        category === null || category === value ? (
          <section key={value} aria-labelledby={id} className={category ? undefined : 'mt-8'}>
            <SectionHeading id={id} className={category ? 'sr-only' : undefined}>
              {label}
            </SectionHeading>
            {props[value]}
          </section>
        ) : null,
      )}
    </>
  );
}
