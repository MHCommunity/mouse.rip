import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Floating Islands Calculator',
  description:
    'Simulate a Floating Islands run: hunts to the warden, and the Sky Glass, Sky Ore, and curds your board brings in if you retreat at the treasure, after the warden, or not at all.',
  path: '/floating-islands-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Floating Islands calculator', eyebrow: 'MouseHunt tool', icon: 'sparkles', accent: 'sky' }),
});
