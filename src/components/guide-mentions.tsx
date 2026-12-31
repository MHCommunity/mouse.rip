import { ListPreview } from '@/components/list-preview';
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
  return (
    <section className={className}>
      <SectionHeading id="guides">Mentioned in guides</SectionHeading>
      <ListPreview
        rows={mentions}
        limit={3}
        label="Mentioned in guides"
        render={(rows) => <GuideList mentions={rows} />}
      />
    </section>
  );
}
