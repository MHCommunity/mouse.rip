import { ogCard, pageMetadata } from '@/seo';

export const metadata = pageMetadata({
  title: 'MouseHunt minluck search',
  description:
    'Look up MouseHunt minlucks by mouse or group. Compare luck thresholds by power type and check special catch requirements.',
  path: '/minlucks',
  image: ogCard({ title: 'Minlucks', icon: 'sparkles', accent: 'green' }),
});
