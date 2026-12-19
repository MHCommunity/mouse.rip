import React from 'react';
import { Link } from '@/components/site-link';
import { GameImage } from '@/components/game-image';
import locations from '@/data/locations.json';
import { LOCATION_ALIASES } from '@/lib/event-locations';
import { locationImageUrl } from '@/lib/image-urls';

const ids = new Map(
  locations.flatMap((region) => region.locations.map((location) => [location.name, location.id] as const)),
);

export function Place({ name, stage, linked = false }: { name: string; stage: string; linked?: boolean }) {
  // MHCT logs Twisted Garden, Cursed City, and Sand Crypts under their own names; each is part of a location here.
  const id = ids.get(LOCATION_ALIASES[name] ?? name);
  return (
    <span className="flex min-w-0 items-center gap-3">
      {id && (
        <GameImage
          key={id}
          src={locationImageUrl(id)}
          width={44}
          height={44}
          className="size-11 shrink-0 rounded-lg object-cover"
        />
      )}
      <span>
        <strong className="block font-semibold">
          {linked && id ? (
            <Link href={'/locations/' + id} className="row-link">
              {name}
            </Link>
          ) : (
            name
          )}
        </strong>
        {stage && stage !== '-' && <span className="block text-sm text-(--muted)">{stage}</span>}
      </span>
    </span>
  );
}
