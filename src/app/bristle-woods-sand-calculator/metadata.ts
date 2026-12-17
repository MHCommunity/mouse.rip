import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Bristle Woods Rift Sand Calculator',
  description:
    'Estimate the hunts and Time Sand needed to charge the Obelisk, drain the Absolute Acolyte, and catch him in the Bristle Woods Rift Acolyte Chamber.',
  path: '/bristle-woods-sand-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Bristle Woods Rift sand calculator',
    image: itemImageUrl('rift_hourglass_sand_stat_item', 'large'),
    accent: 'violet',
  }),
});
