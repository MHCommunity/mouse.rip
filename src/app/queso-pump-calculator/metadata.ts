import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Queso Pump Calculator',
  description:
    "Find which Queso cheese collects the Nachore you need for the Queso River pump in the fewest hunts. Compares Bland through Flamin' Queso by total hunts and Bland Queso needed.",
  path: '/queso-pump-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Queso pump calculator', eyebrow: 'MouseHunt tool', icon: 'fire', accent: 'orange' }),
});
