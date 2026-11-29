import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Bristle Woods Rift Sand Calculator',
  description:
    'Plan the Time Sand for an Acolyte Chamber run in Bristle Woods Rift: the hunts to charge the Obelisk, drain the Absolute Acolyte, and catch him with your trap, for one run or up to a box tier.',
  path: '/bristle-woods-sand-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Bristle Woods Rift sand calculator',
    eyebrow: 'MouseHunt tool',
    image: itemImageUrl('rift_hourglass_sand_stat_item', 'large'),
    accent: 'violet',
  }),
});
