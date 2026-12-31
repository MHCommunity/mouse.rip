import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Upgrade Planner',
  description:
    'Find the next MouseHunt weapon and base to buy for your rank and gold, with what each costs, where to buy it, and how much it raises your catch rate.',
  path: '/upgrade-planner',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Upgrade planner', icon: 'trending-up', accent: 'emerald' }),
});
