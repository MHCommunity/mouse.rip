import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Valour Rift run simulator',
  description:
    'Simulate a Valour Rift climb from your Speed, Sync, Siphon, augmentations, power, and luck: the floor you reach, your chance at each Eclipse, and the Cores or Fragments you take home.',
  path: '/valour-rift-simulator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Valour Rift simulator', icon: 'building', accent: 'sky' }),
});
