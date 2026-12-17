import { GameImage } from './game-image';
import { PowerTypeName } from './power-type';
import type { Trap } from '@/lib/catch-rate/engine';
import { formatNumber } from '@/utils';

export type Stat = 'power' | 'luck' | 'power_bonus' | 'attraction_bonus' | 'cheese_effect';

export function StatIcon({ stat }: { stat: Stat }) {
  return (
    <GameImage
      src={'/images/stats/' + stat + '.png'}
      width={18}
      height={18}
      className="inline-block shrink-0 align-middle"
    />
  );
}

export function TrapStats({ trap }: { trap: Trap }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums">
      <span className="inline-flex items-center gap-1">
        <PowerTypeName type={trap.powerType} /> <StatIcon stat="power" /> {formatNumber(trap.power)} power
      </span>
      <span className="inline-flex items-center gap-1">
        <StatIcon stat="luck" /> {formatNumber(trap.luck)} luck
      </span>
      <span className="inline-flex items-center gap-1">
        <StatIcon stat="attraction_bonus" /> {trap.attraction}% attraction bonus
      </span>
    </span>
  );
}
