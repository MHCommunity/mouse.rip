import { itemCdnImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Fort Rox Calculator',
  description:
    'See how far a Fort Rox night gets before the wall falls, the Howlite and Bloodstone it brings home, and how many nights it takes to buy your next Wall, Ballista, Cannon, and Moat upgrades.',
  path: '/fort-rox-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Fort Rox calculator',
    eyebrow: 'MouseHunt tool',
    image: itemCdnImageUrl('howlite_stat_item', 'large'),
    accent: 'violet',
  }),
});
