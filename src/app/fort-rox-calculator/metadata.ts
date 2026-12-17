import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Fort Rox Calculator',
  description: 'Estimate wall damage, Howlite and Bloodstone drops, and nights to upgrade Fort Rox.',
  path: '/fort-rox-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Fort Rox calculator',
    image: itemImageUrl('howlite_stat_item', 'large'),
    accent: 'violet',
  }),
});
