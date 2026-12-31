import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Crown Planner',
  description:
    'Paste your MouseHunt catch counts to see which mice are closest to a King’s Crown and where your trap catches the most mice that still need catches.',
  path: '/crown-planner',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Crown planner', icon: 'trophy', accent: 'amber' }),
});
