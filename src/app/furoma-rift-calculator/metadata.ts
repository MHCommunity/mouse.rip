import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Furoma Rift Calculator',
  description:
    'Estimate hunts, cheese, and Battery Fragments at each battery level in the Furoma Rift Pagoda. Check how much Enerchi you need to recharge.',
  path: '/furoma-rift-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Furoma Rift calculator',
    image: itemImageUrl('rift_battery_piece_crafting_item', 'large'),
    accent: 'emerald',
  }),
});
