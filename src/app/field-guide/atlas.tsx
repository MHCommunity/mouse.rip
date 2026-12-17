'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ArrowRightIcon } from '@heroicons/react/20/solid';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { SourceLink } from '@/components/source-link';
import { formatAttractionRate } from '@/lib/attraction';
import { mouseImageUrl, titleImageUrl } from '@/lib/image-urls';
import type { AttractionRow, Title } from '@/types';
import { formatNumber } from '@/utils';
import shared from './preview.module.css';
import styles from './atlas.module.css';

type Resident = { slug: string; name: string; best?: AttractionRow };
type Place = { id: string; name: string; title?: Title; mice: Resident[] };

function Attraction({ row }: { row?: AttractionRow }) {
  if (!row) return <small>No attraction data</small>;
  return (
    <>
      <small>
        {row.cheese}
        {row.charm && ` with ${row.charm}`}
        {row.stage && ` (${row.stage})`}
      </small>
      <span className={styles.rate}>
        <strong>{formatAttractionRate(row.rate)}</strong>
        <small>{row.total_hunts ? `${formatNumber(row.total_hunts)} hunts` : 'MH-Tools'}</small>
      </span>
    </>
  );
}

export function Atlas({ places }: { places: Place[] }) {
  const [placeId, setPlaceId] = useState('town-of-gnawnia');
  const [mouseId, setMouseId] = useState('');
  const [expanded, setExpanded] = useState(false);
  const place = places.find((p) => p.id === placeId) ?? places[0];
  const mice = new Map(places.flatMap((p) => p.mice.map((m) => [m.slug, m.name] as const)));
  const mouse = mice.get(mouseId);
  const rows = places
    .flatMap((p) =>
      p.mice.flatMap((m) => {
        if (mouse ? m.slug !== mouseId : p.id !== place.id) return [];
        return [
          {
            name: mouse ? p.name : m.name,
            href: mouse ? `/locations/${p.id}` : `/mice/${m.slug}`,
            best: m.best,
            slug: m.slug,
          },
        ];
      }),
    )
    .sort((a, b) => (b.best?.rate ?? -1) - (a.best?.rate ?? -1) || a.name.localeCompare(b.name));

  return (
    <>
      <div className={styles.heading}>
        <h1>Gnawnia</h1>
        <label>
          Find a mouse
          <select
            value={mouseId}
            onChange={(e) => {
              setMouseId(e.target.value);
              setExpanded(false);
            }}
          >
            <option value="">All {mice.size} mice</option>
            {[...mice]
              .sort((a, b) => a[1].localeCompare(b[1]))
              .map(([slug, name]) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className={styles.spread}>
        <div className={styles.chart}>
          <div className={styles.map} role="group" aria-label="Gnawnia locations">
            {/* Game travel map, cropped at (1350, 1070) from the same source as scripts/crop-location-maps.js. */}
            <Image src="/images/field-guide/gnawnia-map.webp" width={1260} height={1020} alt="" loading="eager" />
            {places.map((p) => {
              const match = mouse && p.mice.some((m) => m.slug === mouseId);
              return (
                <button
                  key={p.id}
                  data-place={p.id}
                  aria-pressed={!mouse && place.id === p.id}
                  data-match={match || undefined}
                  onClick={() => {
                    setPlaceId(p.id);
                    setMouseId('');
                    setExpanded(false);
                  }}
                >
                  {p.name}
                  {match && <span className="sr-only"> lists {mouse}</span>}
                </button>
              );
            })}
          </div>
          <p>
            {mouse
              ? `${mouse} is listed in ${rows.length} of ${places.length} locations. Select a place to see all its mice.`
              : 'Select a place on the map, or pick a mouse to compare locations.'}
          </p>
        </div>
        <section aria-label="Hunting records">
          <div className={styles.caption} aria-live="polite">
            {mouse && <GameImage src={mouseImageUrl(mouseId, 'square')} width={68} height={68} />}
            <div>
              <h2>
                <Link href={mouse ? `/mice/${mouseId}` : `/locations/${place.id}`}>
                  {mouse ?? place.name} <ArrowRightIcon width={20} />
                </Link>
              </h2>
              {!mouse && place.title && (
                <p>
                  <Image src={titleImageUrl(place.title.id)} alt="" width={22} height={22} />
                  {place.title.name} and above
                </p>
              )}
            </div>
          </div>
          <div className={styles.key}>
            <span>{mouse ? 'Location' : 'Mouse'} and bait</span>
            <span>Attraction</span>
          </div>
          <ol>
            {rows.slice(0, expanded ? undefined : 6).map((r) => (
              <li key={r.href} className={styles.entry}>
                {!mouse && <GameImage src={mouseImageUrl(r.slug, 'square')} width={50} height={50} />}
                <Link href={r.href}>{r.name}</Link>
                <Attraction row={r.best} />
              </li>
            ))}
          </ol>
          {rows.length > 6 && (
            <button className={shared.more} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show fewer' : `Show all ${rows.length} mice`}
            </button>
          )}
          <p className={shared.note}>
            Each row shows the highest attraction rate we found, preferring setups without charms and samples of at
            least 100 hunts. <SourceLink source="mhct" /> reports hunt counts. <SourceLink source="mh-tools" /> doesn’t.
          </p>
        </section>
      </div>
    </>
  );
}
