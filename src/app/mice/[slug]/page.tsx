import { PowerTypeName } from '@/components/power-type';
import { notFound } from 'next/navigation';
import React from 'react';

import { SectionLinks } from '@/components/field-guide/section-links';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { ExternalRefs } from '@/components/external-refs';
import { Profile } from '@/components/field-guide/profile';
import { Link } from '@/components/site-link';

import {
  getAllMice,
  getCatchRateData,
  getMiceForGroup,
  getMiceGroupBySlug,
  getMouseAttraction,
  getMouseBySlug,
  getMouseDrops,
  getMouseMaps,
  getMouseRanks,
  groupSlugForName,
  mouseSlug,
  prepareGameData,
} from '@/lib/game-data';
import { MOUSE_PAGE_DATA } from '@/lib/game-data-files';
import {
  POWER_TYPES,
  POWER_TYPE_CHIP,
  bestPowerTypes,
  descriptionToParagraphs,
  powerTypeLabel,
} from '@/lib/power-types';
import { JsonLd } from '@/components/json-ld';
import { buildCatalog, type Catalog } from '@/lib/catch-rate/data';
import { bestSetupLinkFor } from '@/lib/catch-rate/options';
import { mouseJsonLd, mouseSeo } from '@/lib/entity-seo';
import { ogCard, pageMetadata } from '@/seo';
import { mouseImageUrl } from '@/lib/image-urls';
import { MIN_SAMPLE, bestAttractionRow, formatAttractionRate } from '@/lib/attraction';
import { formatCount } from '@/utils';

import { eggsByMouse } from '@/lib/spring-eggs';
import { MouseData } from './mouse-data';
import { SectionHeading } from '@/components/section-heading';
import { CheeseCell, LocationCell } from '@/components/mhct-cells';

export const dynamic = 'force-static';

export function generateStaticParams() {
  return getAllMice()
    .filter((mouse) => mouse.group === 'Indigenous Mice' || ['acolyte', 'glazed'].includes(mouse.type))
    .map((mouse) => ({ slug: mouseSlug(mouse.type) }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await prepareGameData(['mice.json']);
  const mouse = getMouseBySlug(slug);
  if (!mouse) return { title: 'Not Found' };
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

// The catch rate tools' data, to link each mouse to a Best Setup search that can find it. Built once per build
// worker, and only on the server: this page is prerendered, so none of it reaches the browser.
let catalog: Catalog | undefined;
function catchRateCatalog(): Catalog {
  catalog ??= buildCatalog(getCatchRateData());
  return catalog;
}

const accentLink =
  'font-medium text-pink-700 underline decoration-pink-700/30 underline-offset-2 hover:text-pink-900 hover:decoration-current dark:text-pink-300 dark:decoration-pink-300/40 dark:hover:text-pink-200';

export default async function MousePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await prepareGameData(['mice.json']);
  const mouse = getMouseBySlug(slug);
  if (!mouse) notFound();
  await prepareGameData(MOUSE_PAGE_DATA);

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

  // Group ties so identical power types share their effectiveness and minluck.
  const eff = (mouse.effectivenesses ?? {}) as Record<string, number | undefined>;
  const minlucks = (mouse.minlucks ?? {}) as Record<string, number | undefined>;
  const typeRowMap = new Map<string, { types: string[]; effectiveness: number; minluck: number }>();
  for (const type of POWER_TYPES) {
    const effectiveness = eff[type] ?? 0;
    const minluck = minlucks[type] ?? 0;
    if (effectiveness <= 0) continue;
    const key = `${effectiveness}:${minluck}`;
    const row = typeRowMap.get(key) ?? { types: [], effectiveness, minluck };
    row.types.push(type);
    typeRowMap.set(key, row);
  }
  const typeRows = [...typeRowMap.values()].sort((a, b) => b.effectiveness - a.effectiveness);

  const attraction = getMouseAttraction(mouse.id);
  const drops = getMouseDrops(mouse.id);
  const maps = getMouseMaps(mouse.id);
  const bestSpot = bestAttractionRow(attraction);
  const bestSetupHref = bestSpot ? bestSetupLinkFor(catchRateCatalog(), mouse.type, bestSpot) : undefined;
  // The same place in the estimator, which keeps the hunter's own trap since the link names none.
  const catchRateHref = (() => {
    if (!bestSetupHref) return undefined;
    const params = new URLSearchParams(bestSetupHref.split('?')[1]);
    params.delete('target');
    params.delete('keep');
    return `/catch-rate-estimator?${params.toString()}`;
  })();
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
        <dl className="mt-5 grid max-w-2xl grid-cols-3 divide-x divide-dashed divide-(--line) border-t border-(--line) pt-4">
          {(
            [
              ['points', 'Points', mouse.points_formatted ?? mouse.points.toLocaleString()],
              ['gold', 'Gold', mouse.gold_formatted ?? mouse.gold.toLocaleString()],
              ['wisdom', 'Wisdom', mouse.wisdom.toLocaleString()],
            ] as const
          ).map(([key, label, value]) => (
            <div key={key} className="min-w-0 px-1 first:pl-0 last:pr-0 sm:px-4">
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
        </dl>
      </Profile>
      <SectionLinks
        sections={[
          Boolean(typeRows.length || whereCard) && ['how-to-catch-heading', 'How to catch it'],
          attraction.length !== 1 && ['attraction', 'Where to find it'],
          ['drops', 'Drops'],
          eggsByMouse.has(mouse.type) && ['spring-hunt', 'Spring Egg Hunt'],
          maps.length > 0 && ['maps', 'Maps'],
          paragraphs.length > 0 && ['lore', 'From the game'],
        ]}
      />

      {(typeRows.length > 0 || whereCard) && (
        <section aria-labelledby="how-to-catch-heading" className="mt-10">
          <SectionHeading id="how-to-catch-heading">How to catch it</SectionHeading>
          {/* Where to hunt and the power types sit side by side once there's room, and stack on a phone. */}
          <div className={`mt-3 grid gap-4 ${whereCard && typeRows.length > 0 ? 'lg:grid-cols-2' : ''}`}>
            {whereCard && (
              <div className="rounded-2xl border border-(--line) bg-(--panel) p-4 sm:px-5">
                {bestSpot ? (
                  <>
                    <h3 className="text-sm font-semibold text-zinc-600 dark:text-zinc-400">Best place to find it</h3>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                      <p className="text-base text-zinc-900 dark:text-zinc-100">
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
                      <p className="rounded-full bg-pink-50 px-3 py-1 text-lg font-semibold text-pink-800 tabular-nums ring-1 ring-pink-100 dark:bg-pink-950/50 dark:text-pink-200 dark:ring-pink-900/60">
                        {formatAttractionRate(bestSpot.rate)} <span className="text-sm font-medium">attraction</span>
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                      {bestSpot.total_hunts
                        ? 'Attraction rate from ' + formatCount(bestSpot.total_hunts, 'hunt')
                        : 'Attraction rate without a recorded hunt count'}
                      {/* bestAttractionRow falls back to a charm or a small sample when that's all there is. */}
                      {!bestSpot.charm && (bestSpot.total_hunts ?? MIN_SAMPLE) >= MIN_SAMPLE
                        ? `, leaving out charms and samples under ${formatCount(MIN_SAMPLE, 'hunt')}`
                        : ''}
                      .{' '}
                      <Link className={accentLink} href="/reference/data">
                        Data sources
                      </Link>
                    </p>
                    {catchRateHref && (
                      <p className="mt-3 text-sm">
                        <Link href={catchRateHref} className={`${accentLink} inline-block py-0.5`}>
                          Your catch rate there
                        </Link>
                      </p>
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
              <ul
                id="effective-power-types"
                aria-label="Effective power types"
                className="flex flex-col justify-center gap-4 rounded-2xl border border-(--line) bg-(--panel) p-4 sm:px-5"
              >
                {typeRows.map(({ types, effectiveness, minluck }) => (
                  <li key={types.join('-')}>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-semibold">
                      {types.map((type) =>
                        best.length > 3 && best.includes(type) ? (
                          <Link
                            key={type}
                            href={`/mice?weakto=${type}`}
                            title={`All mice weak to ${powerTypeLabel(type)}`}
                            className="link-dotted"
                          >
                            <PowerTypeName type={type} size={26} />
                          </Link>
                        ) : (
                          <PowerTypeName key={type} type={type} size={26} />
                        ),
                      )}
                    </div>
                    <p className="mt-1.5 flex flex-wrap gap-x-4 text-sm text-(--muted)">
                      <span>
                        <strong className="text-(--ink)">{effectiveness}%</strong> effectiveness
                      </span>
                      {minluck > 0 && (
                        <span>
                          Minluck <strong className="text-(--ink)">{minluck}</strong>
                        </span>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <MouseData subgroup={mouse.subgroup} mouseType={mouse.type} attraction={attraction} drops={drops} maps={maps} />

      {paragraphs.length > 0 && (
        <section className="mt-10">
          <SectionHeading id="lore">From the game</SectionHeading>
          <div className="mt-3 max-w-prose space-y-3 text-base/7 text-pretty text-zinc-700 dark:text-zinc-300">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </section>
      )}

      {relatedMice.length > 0 && (
        <section className="mt-10">
          <SectionHeading>More from {mouse.group}</SectionHeading>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {relatedMice.map((other) => {
              const otherSlug = mouseSlug(other.type);
              return (
                <li key={other.id}>
                  <Link href={`/mice/${otherSlug}`} className="group mouse-card">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mouseImageUrl(otherSlug)}
                      alt=""
                      loading="lazy"
                      className="size-14 shrink-0 rounded-lg bg-white object-contain p-1"
                    />
                    <span className="text-sm/5 font-medium text-zinc-800 group-hover:text-pink-700 dark:text-zinc-200 dark:group-hover:text-pink-300">
                      {other.name}
                    </span>
                  </Link>
                </li>
              );
            })}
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
