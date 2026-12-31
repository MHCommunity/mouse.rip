import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

export const tool = {
  title: 'MouseHunt Bountiful Beanstalk Calculator',
  description:
    'Plan Bountiful Beanstalk zones and Castle in the Clouds runs. Estimate beans, harps, Golden Goose Eggs, and Fabled Fertilizer per hunt and per run, the hunts to wake the giant, and the runs to a Tall Vine.',
  path: '/bountiful-beanstalk-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({
    title: 'Bountiful Beanstalk calculator',
    image: itemImageUrl('golden_goose_egg_stat_item', 'large'),
    accent: 'emerald',
  }),
});
