import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Essence Calculator',
  description: 'See how many MouseHunt essences you can craft up to Icuri and how many of each tier you’ll have left.',
  path: '/essence-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Essence calculator', icon: 'beaker', accent: 'violet' }),
});
