import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Sunken City calculator',
  description:
    'Estimate how deep a Sunken City dive goes on your Oxygen Canisters, the hunts it takes, and the treasure it brings up with your trap and charms.',
  path: '/sunken-city-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Sunken City calculator',
    image: itemImageUrl('oxygen_stat_item', 'large'),
    accent: 'sky',
  }),
});
