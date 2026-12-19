import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Valour Rift Floor Order',
  description:
    'Find your next Eclipse floor and see when each floor type repeats in the Valour Rift’s eight-floor cycle.',
  path: '/valour-rift-floors',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Valour Rift floors', icon: 'building', accent: 'sky' }),
});
