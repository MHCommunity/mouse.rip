import type { ArtworkGalleryData } from '@/lib/game-data';
import { GameImage } from '@/components/game-image';
import { SectionHeading } from '@/components/section-heading';

export function ArtworkGallery({ name, gallery }: { name: string; gallery: ArtworkGalleryData }) {
  return (
    <section aria-labelledby="artwork" className="mt-10">
      <SectionHeading id="artwork">{gallery.title}</SectionHeading>
      <div className={gallery.item ? 'mt-4' : 'mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4'}>
        {gallery.pictures.map(({ src, label, note, source }) => (
          <figure key={src} className={gallery.item ? 'flex max-w-prose items-start gap-4' : 'max-w-44 text-center'}>
            <a href={src} className="block shrink-0">
              <GameImage
                src={src}
                alt={name + ' (' + label + ')'}
                width={gallery.item ? 80 : 160}
                height={gallery.item ? 80 : 240}
                loading="lazy"
                className={
                  gallery.item
                    ? 'size-20 object-contain'
                    : 'aspect-2/3 h-auto w-full border border-(--line) bg-white object-contain p-1'
                }
              />
            </a>
            <figcaption className={gallery.item ? 'text-sm' : 'mt-2 text-sm'}>
              <span className="font-medium">{label}</span>
              {note && <p className="mt-1">{note}</p>}
              {source && (
                <a href={source} className="mt-1 block source-link">
                  {gallery.item
                    ? 'MouseHunt on Facebook'
                    : source.includes('mhwiki.hitgrab.com')
                      ? 'MouseHunt Wiki'
                      : 'MouseHunt Guide'}
                </a>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
