import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt profit per hunt',
  description:
    'Rank MouseHunt locations, stages, and cheeses by gold per hunt for your trap: mouse gold plus Markethunt loot value, minus the cheese you use.',
  path: '/profit-per-hunt',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Profit per hunt', icon: 'trending-up', accent: 'emerald' }),
});
