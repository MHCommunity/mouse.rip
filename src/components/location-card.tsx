import { GameImage } from '@/components/game-image';
import { ToolCard } from '@/components/tool-card';
import { titleImageUrl } from '@/lib/image-urls';
import type { Rank } from '@/lib/location-access';

export function LocationCard({
  href,
  name,
  image,
  rank,
  description,
  headingLevel,
}: {
  href: string;
  name: string;
  image: string;
  rank?: Rank;
  description?: string;
  headingLevel?: 2 | 3;
}) {
  const requirement = rank && `${rank.name} or higher`;
  return (
    <ToolCard
      href={href}
      title={name}
      headingLevel={headingLevel}
      imageLabel={requirement}
      icon={
        <span aria-hidden="true" className="relative size-13 shrink-0">
          <GameImage src={image} width={52} height={52} className="size-full rounded-md object-contain" />
          {rank && (
            <GameImage
              src={titleImageUrl(rank.id)}
              title={requirement}
              width={24}
              height={24}
              className="absolute -right-1.5 -bottom-1.5 size-6 rounded-full bg-(--panel) ring-2 ring-(--panel)"
            />
          )}
        </span>
      }
      description={description}
    />
  );
}
