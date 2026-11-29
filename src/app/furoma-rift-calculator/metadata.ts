import { itemCdnImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Furoma Rift Calculator',
  description:
    'Plan a Furoma Rift Pagoda cycle: the hunts and cheese each battery level takes with your trap, the Battery Fragments and Enerchi it brings in, and the Enerchi you still need to charge the battery again.',
  path: '/furoma-rift-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Furoma Rift calculator',
    eyebrow: 'MouseHunt tool',
    image: itemCdnImageUrl('rift_battery_piece_crafting_item', 'large'),
    accent: 'emerald',
  }),
});
