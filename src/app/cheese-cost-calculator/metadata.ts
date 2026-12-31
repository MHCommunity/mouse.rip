import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt cheese cost calculator',
  description:
    'See what a piece of MouseHunt cheese costs in gold and SUPER|brie+, through every shop, recipe, and potion, at today’s Markethunt prices.',
  path: '/cheese-cost-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Cheese cost calculator', icon: 'scale', accent: 'amber' }),
});
