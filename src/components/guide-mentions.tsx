import React from 'react';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import type { GuideMention } from '@/lib/guide-mentions';

function GuideList({ mentions }: { mentions: GuideMention[] }) {
  return (
    <ul className="mt-2 space-y-1 text-sm/6">
      {mentions.map(({ guide, sections }) => (
        <li key={guide.slug}>
          <Link href={guide.href} className="source-link">
            {guide.name}
          </Link>
          {sections.length > 0 && (
            <span className="text-(--muted)">
              {' ('}
              {sections.map((section, index) => (
                <React.Fragment key={section.id}>
                  {index > 0 && ', '}
                  <a href={`${guide.href}#${section.id}`} className="link-quiet">
                    {section.title}
                  </a>
                </React.Fragment>
              ))}
              {')'}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function GuideMentions({ mentions, className }: { mentions: GuideMention[]; className?: string }) {
  if (!mentions.length) return null;
  const preview = mentions.length > 4 ? 3 : mentions.length;
  return (
    <section className={className}>
      <SectionHeading id="guides">Mentioned in guides</SectionHeading>
      <GuideList mentions={mentions.slice(0, preview)} />
      {mentions.length > preview && (
        <details className="mt-2 text-sm/6">
          <summary className="cursor-pointer text-(--plum)">{mentions.length - preview} more guides</summary>
          <GuideList mentions={mentions.slice(preview)} />
        </details>
      )}
    </section>
  );
}
