import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Floating Islands Calculator',
  description:
    'Estimate hunts to catch the warden or Paragon in the Floating Islands. Compare Sky Glass, Sky Ore, and curd drops depending on when you retreat.',
  path: '/floating-islands-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Floating Islands calculator', icon: 'sparkles', accent: 'sky' }),
});
