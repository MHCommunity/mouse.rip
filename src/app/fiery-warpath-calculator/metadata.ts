import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Fiery Warpath calculator',
  description:
    'Estimate the hunts and cheese for each Fiery Warpath wave and the Warmonger from your trap, the Warpath charms you arm, and the streaks they build.',
  path: '/fiery-warpath-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Fiery Warpath calculator',
    image: itemImageUrl('super_flame_march_warrior_trinket', 'large'),
    accent: 'amber',
  }),
});
