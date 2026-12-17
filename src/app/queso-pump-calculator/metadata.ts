import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Queso Pump Calculator',
  description:
    "Compare cheeses from Bland to Flamin' Queso. Estimate the hunts and Bland Queso you need to mine Nachore for your next Queso River pump upgrade.",
  path: '/queso-pump-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Queso pump calculator', icon: 'fire', accent: 'orange' }),
});
