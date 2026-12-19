import { ChevronRightIcon } from '@heroicons/react/16/solid';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { mouseSlug, type MouseRanks } from '@/lib/game-data';
import { mouseImageUrl } from '@/lib/image-urls';
import type { Mouse } from '@/types';
import { formatNumber } from '@/utils';
import styles from './mouse-rewards.module.css';

export function MouseRewards({ mouse, ranks }: { mouse: Mouse; ranks: MouseRanks }) {
  const slug = mouseSlug(mouse.type);
  return (
    <div className={styles.card}>
      <div className={styles.identity}>
        <GameImage src={mouseImageUrl(mouse.type, 'card')} width={108} height={108} />
        <div>
          <Link href={'/mice/' + slug} className={styles.name}>
            {mouse.name}
          </Link>
          <p>{mouse.group}</p>
        </div>
      </div>
      <table aria-label={mouse.name + ' rewards and overall ranks'}>
        <thead>
          <tr>
            <th scope="col">Reward</th>
            <th scope="col">Per catch</th>
            <th scope="col">Rank of {formatNumber(ranks.total)}</th>
          </tr>
        </thead>
        <tbody>
          {(['points', 'gold', 'wisdom'] as const).map((key) => {
            const label = key[0].toUpperCase() + key.slice(1);
            return (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td>{formatNumber(mouse[key])}</td>
                <td>
                  <Link className={styles.rank} href={`/mice/rankings?by=${key}&mouse=${slug}`}>
                    <span className="sr-only">{label} rank </span>#{formatNumber(ranks[key])}
                    <ChevronRightIcon width={14} aria-hidden="true" />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
