import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Moussu Picchu Calculator',
  description:
    'Plan a Dragon Scale run in Moussu Picchu. Estimate how many hunts and supplies you need to balance wind and rain and reach Storm max.',
  path: '/moussu-picchu-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Moussu Picchu calculator',
    image: itemImageUrl('dragonvine_cheese', 'large'),
    accent: 'sky',
  }),
});
