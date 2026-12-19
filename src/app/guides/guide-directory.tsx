'use client';

import { useState, type ReactNode } from 'react';
import { DirectoryFilters } from '@/components/field-guide/directory-filters';
import { SectionHeading } from '@/components/section-heading';

const sections = [
  { value: 'hunters', label: 'Guides from hunters', id: 'guides-heading' },
  { value: 'reference', label: 'Game reference', id: 'reference-heading' },
] as const;

export function GuideDirectory(props: { hunters: ReactNode; reference: ReactNode }) {
  const [category, setCategory] = useState<string | null>(null);
  return (
    <>
      <DirectoryFilters
        label="Filter guides"
        value={category}
        onChange={setCategory}
        options={[{ value: null, label: 'All guides' }, ...sections]}
      />
      {sections.map(({ value, label, id }) =>
        category === null || category === value ? (
          <section key={value} aria-labelledby={id} className="mt-8">
            <SectionHeading id={id}>{label}</SectionHeading>
            {props[value]}
          </section>
        ) : null,
      )}
    </>
  );
}
