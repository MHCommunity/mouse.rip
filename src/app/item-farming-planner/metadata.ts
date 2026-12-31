import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt item farming planner',
  description:
    'Find where to farm a MouseHunt item with your trap. Rank locations, stages, cheeses, and charms by expected drops per hunt, with the hunts and cheese a goal takes.',
  path: '/item-farming-planner',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Item farming planner',
    image: itemImageUrl('ancient_relic_collectible', 'large'),
    accent: 'amber',
  }),
});
