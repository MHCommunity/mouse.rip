import { ogCard, pageMetadata } from '@/seo';

export const metadata = pageMetadata({
  title: 'MouseHunt Minluck Search',
  description:
    'Look up MouseHunt minlucks by mouse or group. Compare the luck each power type needs to guarantee a catch if you attract the mouse.',
  path: '/minlucks',
  image: ogCard({ title: 'Minlucks', icon: 'sparkles', accent: 'green' }),
});
