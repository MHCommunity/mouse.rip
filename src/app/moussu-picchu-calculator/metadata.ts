import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Moussu Picchu Calculator',
  description:
    'Plan a Dragon Scale run in Moussu Picchu: the hunts, Glowing Gruyere, potions, vines, and Dragonvine Cheese it takes to balance wind and rain and reach Storm max with your traps.',
  path: '/moussu-picchu-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Moussu Picchu calculator',
    eyebrow: 'MouseHunt tool',
    image: itemImageUrl('dragonvine_cheese', 'large'),
    accent: 'sky',
  }),
});
