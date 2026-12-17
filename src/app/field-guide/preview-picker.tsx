'use client';

import { useRouter } from 'next/navigation';

export function PreviewPicker({ current, pages }: { current: string; pages: { slug: string; name: string }[] }) {
  const router = useRouter();
  return (
    <select aria-label="Design preview" value={current} onChange={(e) => router.push(`/field-guide/${e.target.value}`)}>
      {pages.map(({ slug, name }) => (
        <option value={slug} key={slug}>
          {name}
        </option>
      ))}
    </select>
  );
}
