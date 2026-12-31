import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Golem Planner',
  description:
    'See what a Snow Golem brings back from each location at each level, the parts and Reinforced Ice Shards it costs, and how many golems a Great Winter Hunt reward takes.',
  path: '/golem-planner',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Golem planner',
    image: itemImageUrl('golem_part_head_stat_item', 'large'),
    accent: 'sky',
  }),
});
