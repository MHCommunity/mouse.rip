import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt crown planner',
  description: 'Use your MouseHunt catch counts to find mice close to a King’s Crown and the best spots to catch them.',
  path: '/crown-planner',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Crown planner', icon: 'trophy', accent: 'amber' }),
});
