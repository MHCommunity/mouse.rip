import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Essence Calculator',
  description: 'Calculate your final essence counts after crafting higher-tier essences in MouseHunt.',
  path: '/essence-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Essence calculator', eyebrow: 'MouseHunt tool', icon: 'beaker', accent: 'violet' }),
});
