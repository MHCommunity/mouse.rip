import React from 'react';

type Section = [id: string, label: string];

/** Keep navigation in reading order and skip sections with no records. */
export function SectionLinks({ sections }: { sections: (Section | false | null | undefined)[] }) {
  const links = sections.filter((entry): entry is Section => Boolean(entry));
  if (links.length < 2) return null;
  return (
    <nav
      aria-label="On this page"
      className="mt-4 flex flex-wrap gap-x-5 border-b border-(--line) pb-2 text-sm font-semibold text-(--plum)"
    >
      {links.map(([id, label]) => (
        <a
          key={id}
          href={'#' + id}
          className="inline-flex min-h-10 items-center underline decoration-current/35 underline-offset-4 hover:decoration-current"
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
