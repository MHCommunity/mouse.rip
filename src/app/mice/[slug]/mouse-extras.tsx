import { GameImage } from '@/components/game-image';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import type { Adventure } from '@/lib/adventures';
import { itemPath } from '@/lib/crafting';
import { itemImageUrl } from '@/lib/image-urls';
import type { RecipeUnlock } from '@/lib/mouse-extras';
import type { GuideMention } from '@/lib/guide-mentions';
import type { Resource } from '@/types';
import React from 'react';

const and = new Intl.ListFormat('en', { type: 'conjunction' });

/** The recipes a catch unlocks, each linked to the item it makes. */
export function RecipeUnlocks({ unlocks }: { unlocks: RecipeUnlock[] }) {
  return (
    <section>
      <SectionHeading id="unlocks">Catching it unlocks</SectionHeading>
      <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">
        {unlocks.map(({ result, recipes, detail }) => (
          <li key={result.type + (detail ?? '')} className="border-t border-(--line)">
            <Link
              className="flex items-center gap-3 py-3 text-sm text-(--plum) hover:underline"
              href={itemPath(result.type)}
            >
              <GameImage src={itemImageUrl(result.type)} className="size-11 shrink-0" width={40} height={40} />
              <span>
                <strong className="block text-base">{result.name}</strong>
                <span className="block text-(--muted)">
                  {recipes.length === 1 && recipes[0] === result.name ? 'Recipe' : 'Recipe: ' + and.format(recipes)}
                </span>
                {detail && <span className="block text-(--muted)">{detail}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The adventures that ask for this mouse, with the areas each one sends hunters to. */
export function MouseAdventures({ entries }: { entries: Adventure[] }) {
  return (
    <section>
      <SectionHeading id="adventure">{entries.length === 1 ? 'Adventure' : 'Adventures'}</SectionHeading>
      {entries.map(({ item, rank, places, archived, year }) => (
        <div key={item.type} className="mt-3">
          <p className="text-sm text-pretty">
            Part of the adventure{' '}
            <Link className="source-link" href={itemPath(item.type)}>
              {item.name}
            </Link>
            <span className="text-(--muted)">
              {' '}
              ({archived ? (year ? `past adventure, ${year}` : 'past adventure') : `${rank.name} and up`})
            </span>
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {places.map((place) => (
              <li key={place.id}>
                {place.slug ? (
                  <Link className="pill-link" href={'/locations/' + place.slug}>
                    {place.name}
                  </Link>
                ) : (
                  <span className="inline-block py-1 text-sm">{place.name}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** The site's guides and calculators for the place the mouse is best found. */
export function LocationGuides({ location, resources }: { location: string; resources: Resource[] }) {
  const guides = resources.some((resource) => resource.category === 'guide');
  const tools = resources.some((resource) => resource.category !== 'guide');
  return (
    <div className="mt-4 border-t border-(--line) pt-3">
      <h3 className="text-sm font-semibold text-(--muted)">
        {guides && tools ? 'Guides and tools' : guides ? 'Guides' : 'Tools'} for {location}
      </h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {resources.map((resource) => (
          <li key={resource.id}>
            <Link className="pill-link" href={resource.url}>
              {resource.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The on-site guides that link to this mouse, with the sections that do, as item pages list them. */
export function GuideMentions({ mentions }: { mentions: GuideMention[] }) {
  return (
    <section>
      <SectionHeading id="guides">Mentioned in guides</SectionHeading>
      <details open={mentions.length <= 3}>
        <summary className="mt-2 cursor-pointer text-sm">
          View {mentions.length} {mentions.length === 1 ? 'guide' : 'guides'}
        </summary>
        <ul className="mt-3 space-y-1 text-sm/6">
          {mentions.map(({ guide, sections }) => (
            <li key={guide.slug}>
              <Link href={guide.href} className="source-link">
                {guide.name}
              </Link>
              {sections.length > 0 && (
                <span className="text-(--muted)">
                  {' ('}
                  {sections.slice(0, 3).map((section, index) => (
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
      </details>
    </section>
  );
}
