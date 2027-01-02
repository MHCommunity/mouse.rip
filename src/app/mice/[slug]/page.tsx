import { GuideMentions } from '@/components/guide-mentions';
import { RelatedMouseCard } from '@/components/mouse-grid';
import { PowerTypeName } from '@/components/power-type';
import { notFound } from 'next/navigation';
import React from 'react';

import { ArtworkGallery } from '@/components/artwork-gallery';
import { SectionLinks } from '@/components/field-guide/section-links';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { ExternalRefs } from '@/components/external-refs';
import { Profile } from '@/components/field-guide/profile';
import { Link } from '@/components/site-link';
import { PartOfEvent } from '@/app/events/part-of-event';

import {
  getAllMice,
  getCatchRateData,
  getGameItemBySlug,
  artworkGallery,
  itemSlug,
  getMiceForGroup,
  getMiceGroupBySlug,
  getMouseAttraction,
  getMouseBySlug,
  getMouseDrops,
  getMouseMaps,
  getMouseRanks,
  groupSlugForName,
  mousePortraits,
  mouseSlug,
  mayHaveSlug,
  prepareGameData,
} from '@/lib/game-data';
import { MOUSE_PAGE_DATA } from '@/lib/game-data-files';
import {
  POWER_TYPES,
  POWER_TYPE_CHIP,
  bestPowerTypes,
  effectivePowerRows,
  descriptionToParagraphs,
  powerTypeLabel,
  powerTypeSetLabel,
} from '@/lib/power-types';
import { JsonLd } from '@/components/json-ld';
import { buildCatalog, type Catalog } from '@/lib/catch-rate/data';
import { bestSetupLinkFor, estimatorLinkFor } from '@/lib/hunt-setup/options';
import { adventure } from '@/lib/adventures';
import { adventureTypesFor, onSiteGuidesFor, powerRank, recipeUnlocksFor } from '@/lib/mouse-extras';
import { isRetiredMap } from '@/lib/mouse-maps';
import { mouseJsonLd, mouseSeo } from '@/lib/entity-seo';
import { ogCard, pageMetadata, notFoundMetadata } from '@/seo';
import { mouseImageUrl } from '@/lib/image-urls';
import { encounterRequirement } from '@/lib/encounter';
import { isOpenNow } from '@/lib/event-locations';
import { ScrollRegion } from '@/components/wide-table';
import { attractionNote, bestAttractionRow, formatAttractionRate } from '@/lib/attraction';

import { eggsByMouse } from '@/lib/spring-eggs';
import { MouseData } from './mouse-data';
import { MouseUpstreamFacts } from '@/components/upstream-facts';
import { EventPortraits, LocationGuides, MouseAdventures, RecipeUnlocks } from './mouse-extras';
import { guideMentions } from '@/lib/guide-mentions';
import { SectionHeading } from '@/components/section-heading';
import { ColorScaleBadge } from '@/components/color-scale-badge';
import { CheeseCell, LocationCell } from '@/components/mhct-cells';

export const dynamic = 'force-static';

export function generateStaticParams() {
  return getAllMice()
    .filter((mouse) => mouse.group === 'Indigenous Mice' || ['acolyte', 'glazed'].includes(mouse.type))
    .map((mouse) => ({ slug: mouseSlug(mouse.type) }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await mayHaveSlug('mice', slug))) return notFoundMetadata();
  await prepareGameData(['mice.json']);
  const mouse = getMouseBySlug(slug);
  if (!mouse) return notFoundMetadata();
  await prepareGameData(['mice-attraction.json']);

  const { title, description } = mouseSeo(mouse, getMouseAttraction(mouse.id));
  return pageMetadata({
    title,
    description,
    path: `/mice/${slug}`,
    image: ogCard({
      title: mouse.name,
      subtitle: `${mouse.points_formatted ?? mouse.points.toLocaleString()} points, ${mouse.gold_formatted ?? mouse.gold.toLocaleString()} gold`,
      // The square portrait: the thumbnail is a 50px GIF, which the card can't draw.
      image: mouseImageUrl(slug, 'square'),
      accent: 'emerald',
    }),
  });
}

// The catch rate tools' data, to reproduce the listed hunt in the estimator. Built once per build
// worker, and only on the server: this page is prerendered, so none of it reaches the browser.
let catalog: Catalog | undefined;
function catchRateCatalog(): Catalog {
  catalog ??= buildCatalog(getCatchRateData());
  return catalog;
}

/** A stat in the row under the portrait: two columns on phones, so each figure keeps room for its rank. */
const statCell = 'min-w-0 pr-2 sm:px-4 sm:first:pl-0 sm:last:pr-0';

const accentLink =
  'font-medium text-pink-700 underline decoration-pink-700/30 underline-offset-2 hover:text-pink-900 hover:decoration-current dark:text-pink-300 dark:decoration-pink-300/40 dark:hover:text-pink-200';

function EffectivePowerTypes({ types, best }: { types: string[]; best: string[] }) {
  const compact = types.length >= POWER_TYPES.length - 2;
  return (
    <>
      {compact && (
        <p className="mb-1">{types.length === POWER_TYPES.length ? 'All power types' : powerTypeSetLabel(types)}</p>
      )}
      <div
        className={
          compact
            ? 'flex flex-wrap gap-1'
            : 'flex flex-wrap items-center gap-x-2 gap-y-1 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))]'
        }
      >
        {types.map((type) => {
          const name = <PowerTypeName type={type} size={24} iconOnly={compact} />;
          return best.length > 3 && best.includes(type) ? (
            <Link
              key={type}
              href={`/mice?weakto=${type}`}
              title={`All mice weak to ${powerTypeLabel(type)}`}
              className="w-fit link-dotted"
            >
              {name}
            </Link>
          ) : (
            <React.Fragment key={type}>{name}</React.Fragment>
          );
        })}
      </div>
    </>
  );
}

export default async function MousePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await mayHaveSlug('mice', slug))) notFound();
  await prepareGameData(['mice.json']);
  const mouse = getMouseBySlug(slug);
  if (!mouse) notFound();
  await prepareGameData(MOUSE_PAGE_DATA);

  const portraits = mousePortraits(mouse.id);
  const gallery = artworkGallery('mice', mouse.id);
  const paragraphs = descriptionToParagraphs(mouse.description);
  const image = mouse.images ? mouseImageUrl(slug, 'large') : undefined;
  const groupSlug = groupSlugForName(mouse.group);
  const best = bestPowerTypes(mouse.effectivenesses as Record<string, number | undefined>);
  const ranks = getMouseRanks(mouse.id);

  // Other mice in the same group (same subgroup first, when it's big enough to fill the strip).
  const group = groupSlug ? getMiceGroupBySlug(groupSlug) : undefined;
  const groupMice = group ? getMiceForGroup(group).filter((other) => other.id !== mouse.id) : [];
  const subgroupMice = mouse.subgroup ? groupMice.filter((other) => other.subgroup === mouse.subgroup) : [];
  const relatedMice = (subgroupMice.length >= 4 ? subgroupMice : groupMice).slice(0, 8);

  const typeRows = effectivePowerRows(mouse.effectivenesses, mouse.minlucks);

  const attraction = getMouseAttraction(mouse.id);
  const drops = getMouseDrops(mouse.id);
  const maps = getMouseMaps(mouse.id);
  const bestSpot = bestAttractionRow(attraction);
  const note = bestSpot && attractionNote(bestSpot.total_hunts, bestSpot.inferredFromCharm);
  const requirement = encounterRequirement(mouse.type);
  const rateCatalog = catchRateCatalog();
  const catchRateLink = bestSpot ? estimatorLinkFor(rateCatalog, mouse.type, bestSpot) : undefined;
  const bestSetupHref = bestSpot ? bestSetupLinkFor(rateCatalog, mouse.type, bestSpot) : undefined;
  const power = powerRank(rateCatalog.mice.values(), mouse.type);
  const mentions = guideMentions('mice', slug);
  // A guide that links to this mouse is listed under "Mentioned in guides", with its sections, instead.
  const bestSpotGuides = (bestSpot ? onSiteGuidesFor(bestSpot.location).resources : []).filter(
    (resource) => !mentions.some(({ guide }) => guide.href === resource.url),
  );
  const unlocks = recipeUnlocksFor(mouse.type);
  // Only the few mice an adventure names load the item catalog, which the adventure's name and areas come from.
  const adventureTypes = adventureTypesFor(mouse.type);
  if (adventureTypes.length) await prepareGameData(['game-items.json']);
  const mouseAdventures = adventureTypes
    .map((type) => getGameItemBySlug(itemSlug(type)))
    .map((item) => item && adventure(item))
    .filter((entry) => entry !== undefined);
  // Without data the attraction section below says so; the card only shows for the Relic Hunter, who has a page.
  const whereCard = Boolean(bestSpot) || mouse.type === 'relic_hunter';

  return (
    <div>
      <JsonLd data={mouseJsonLd(mouse, attraction, slug)} />

      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Mice', href: '/mice' }, { name: mouse.name }]} />

      <Profile
        name={mouse.name}
        image={image}
        landscape={Boolean(mouse.images?.is_landscape)}
        summary={
          <>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {groupSlug ? (
                <Link href={`/groups/${groupSlug}`} className={accentLink}>
                  {mouse.group}
                </Link>
              ) : (
                mouse.group
              )}
              {mouse.subgroup ? ` (${mouse.subgroup})` : ''}
            </p>
            <PartOfEvent mouse={mouse} />
            {best.length > 3 ? (
              <Link href="#effective-power-types" className={`${accentLink} mt-2 inline-block text-sm`}>
                {best.length === POWER_TYPES.length ? 'All power types' : `${best.length} power types`} are equally
                effective
              </Link>
            ) : (
              best.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">Weak to</span>
                  {best.map((type) => (
                    <Link
                      key={type}
                      href={`/mice?weakto=${type}`}
                      title={`All mice weak to ${powerTypeLabel(type)}`}
                      className={`inline-flex items-center rounded-md px-2 py-1 text-sm font-medium transition hover:ring-2 hover:ring-pink-400 ${POWER_TYPE_CHIP[type] ?? ''}`}
                    >
                      <PowerTypeName type={type} size={20} />
                    </Link>
                  ))}
                </div>
              )
            )}
          </>
        }
      >
        <dl className="mt-5 grid max-w-2xl grid-cols-2 gap-y-3 border-t border-(--line) pt-4 sm:grid-cols-4">
          {(
            [
              ['points', 'Points', mouse.points_formatted ?? mouse.points.toLocaleString()],
              ['gold', 'Gold', mouse.gold_formatted ?? mouse.gold.toLocaleString()],
              ['wisdom', 'Wisdom', mouse.wisdom.toLocaleString()],
            ] as const
          ).map(([key, label, value]) => (
            <div key={key} className={statCell}>
              <dt className="text-xs text-zinc-600 dark:text-zinc-400">{label}</dt>
              <dd className="mt-0.5">
                <Link
                  href={`/mice/rankings?by=${key}&mouse=${slug}`}
                  className="text-sm font-semibold text-zinc-900 tabular-nums underline decoration-zinc-300 underline-offset-2 hover:text-pink-700 hover:decoration-pink-400 sm:text-lg dark:text-white dark:decoration-zinc-600 dark:hover:text-pink-300"
                >
                  {value}
                </Link>
                {ranks && (
                  <span className="block text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                    #{ranks[key].toLocaleString('en-US')} of {ranks.total.toLocaleString('en-US')}
                  </span>
                )}
              </dd>
            </div>
          ))}
          {power && (
            <div className={statCell}>
              <dt className="text-xs text-zinc-600 dark:text-zinc-400">Power</dt>
              <dd className="mt-0.5">
                <Link
                  href={`/mice/rankings?by=power&mouse=${slug}`}
                  className="text-sm font-semibold text-zinc-900 tabular-nums underline decoration-zinc-300 underline-offset-2 hover:text-pink-700 hover:decoration-pink-400 sm:text-lg dark:text-white dark:decoration-zinc-600 dark:hover:text-pink-300"
                >
                  {power.power.toLocaleString('en-US')}
                </Link>
                <span className="block text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                  #{power.rank.toLocaleString('en-US')} of {power.total.toLocaleString('en-US')}
                </span>
              </dd>
            </div>
          )}
        </dl>
      </Profile>
      <SectionLinks
        sections={[
          Boolean(typeRows.length || whereCard) && ['how-to-catch-heading', 'How to catch it'],
          attraction.length !== 1 && ['attraction', 'Where to find it'],
          ['drops', 'What it drops'],
          eggsByMouse.has(mouse.type) && ['spring-hunt', 'Spring Egg Hunt'],
          maps.length > 0 && [
            'maps',
            maps.every((row) => isRetiredMap(row.map)) ? 'Found on past maps' : 'Found on maps',
          ],
          unlocks.length > 0 && ['unlocks', 'Catching it unlocks'],
          mouseAdventures.length > 0 && ['adventure', mouseAdventures.length === 1 ? 'Adventure' : 'Adventures'],
          portraits.length > 0 && ['event-portraits', 'Event portraits'],
          gallery && ['artwork', gallery.title],
        ]}
      />

      {(typeRows.length > 0 || whereCard) && (
        <section aria-labelledby="how-to-catch-heading" className="mt-10">
          <SectionHeading id="how-to-catch-heading">How to catch it</SectionHeading>
          {requirement && <p className="mt-2 font-medium">{requirement}</p>}
          <div
            className={`mt-3 grid items-start gap-x-10 gap-y-4 rounded-2xl border border-(--line) bg-(--panel) p-4 sm:px-5 ${whereCard && typeRows.length ? 'md:grid-cols-2' : 'max-w-xl'}`}
          >
            {whereCard && (
              <div className={typeRows.length ? 'border-(--line) max-md:border-b max-md:pb-4' : undefined}>
                {bestSpot ? (
                  <>
                    {!isOpenNow(bestSpot.location) && (
                      <p className="text-sm font-semibold text-(--caution)">Event area closed at the last update</p>
                    )}
                    <p className="mt-2 text-base text-pretty">
                      <LocationCell location={bestSpot.location} stage={bestSpot.stage} />
                      <span className="text-zinc-600 dark:text-zinc-400"> with </span>
                      <CheeseCell cheese={bestSpot.cheese} />
                      {bestSpot.charm && (
                        <>
                          <span className="text-zinc-600 dark:text-zinc-400"> and </span>
                          {bestSpot.charm}
                        </>
                      )}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm sm:gap-x-5">
                      <p className="rounded-full bg-(--blush) px-3 py-1 text-lg/6 font-semibold text-(--plum) tabular-nums">
                        {formatAttractionRate(bestSpot.rate)}{' '}
                        <span className="text-sm font-medium">of attractions</span>
                      </p>
                      {note && <span className="text-(--muted)">{note}</span>}
                      {catchRateLink && (
                        <Link href={catchRateLink.href} className={`${accentLink} py-0.5`}>
                          {catchRateLink.label}
                        </Link>
                      )}
                      {bestSetupHref && (
                        <Link href={bestSetupHref} className={`${accentLink} py-0.5`}>
                          Best setup for this mouse
                        </Link>
                      )}
                    </div>
                    {bestSpotGuides.length > 0 && (
                      <LocationGuides location={bestSpot.location} resources={bestSpotGuides} />
                    )}
                  </>
                ) : (
                  // Only the Relic Hunter gets this card without data: she moves every day.
                  <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                    She moves to a new location every day.{' '}
                    <Link href="/relic-hunter" className={accentLink}>
                      See where she is today
                    </Link>
                    .
                  </p>
                )}
              </div>
            )}

            {typeRows.length > 0 && (
              <ScrollRegion label="Power types and minlucks" className="min-w-0 overflow-auto">
                <table
                  id="effective-power-types"
                  aria-label="Effective power types"
                  className="w-full text-right text-sm lg:text-base"
                >
                  <thead className="text-xs text-(--muted) sm:text-sm">
                    <tr>
                      <th scope="col" className="text-left font-semibold">
                        Power type
                      </th>
                      <th scope="col" className="w-px px-2 font-semibold sm:px-4 lg:px-10">
                        Effectiveness
                      </th>
                      <th scope="col" className="w-px font-semibold lg:w-20">
                        Minluck
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-(--line)">
                    {typeRows.map(({ types, effectiveness, minluck }) => (
                      <tr key={types.join('-')} className="align-top">
                        <th scope="row" className="py-2 text-left font-medium">
                          <EffectivePowerTypes types={types} best={best} />
                        </th>
                        <td className="px-2 py-2 text-base font-semibold sm:px-4 lg:px-10">{effectiveness}%</td>
                        <td className="py-1.5 text-base font-semibold">
                          {minluck > 0 ? <ColorScaleBadge value={minluck} /> : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollRegion>
            )}
          </div>
        </section>
      )}

      {paragraphs.length > 0 && (
        <details id="lore" className="mt-6">
          <summary className="cursor-pointer font-semibold">Description</summary>
          <div className="mt-3 max-w-prose space-y-3 text-base/7 text-pretty text-zinc-700 dark:text-zinc-300">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </details>
      )}

      <MouseData
        subgroup={mouse.subgroup}
        mouseType={mouse.type}
        attraction={attraction}
        drops={drops}
        maps={maps}
        catchRateLink={(row) => estimatorLinkFor(rateCatalog, mouse.type, row)}
        mapPlannerHref={bestSpot ? `/map-planner?mice=${mouse.type}` : undefined}
      />
      <MouseUpstreamFacts id={mouse.id} type={mouse.type} maps={maps} />

      {(unlocks.length > 0 || mouseAdventures.length > 0 || mentions.length > 0) && (
        <div className="mt-10 space-y-10">
          {unlocks.length > 0 && <RecipeUnlocks unlocks={unlocks} />}
          {mouseAdventures.length > 0 && <MouseAdventures entries={mouseAdventures} />}
          <GuideMentions mentions={mentions} />
        </div>
      )}

      {portraits.length > 0 && <EventPortraits name={mouse.name} portraits={portraits} />}
      {gallery && <ArtworkGallery name={mouse.name} gallery={gallery} />}

      {relatedMice.length > 0 && (
        <section className="mt-10">
          <SectionHeading>More from {mouse.group}</SectionHeading>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {relatedMice.map((other) => (
              <li key={other.id}>
                <RelatedMouseCard mouse={other} />
              </li>
            ))}
          </ul>
          {group && groupMice.length > relatedMice.length && (
            <p className="mt-3 text-sm">
              <Link href={`/groups/${group.id}`} className={accentLink}>
                See all {group.mouse_ids.length} {mouse.group}
              </Link>
            </p>
          )}
        </section>
      )}

      <ExternalRefs name={mouse.name} kind="mice" id={mouse.id} type={mouse.type} />
    </div>
  );
}
