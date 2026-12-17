import Image from 'next/image';
import { POWER_TYPES, powerTypeLabel, powerTypeSetLabel } from '@/lib/power-types';

export function PowerTypeName({ type, size = 18 }: { type: string; size?: number }) {
  const hasIcon = POWER_TYPES.some((power) => power === type) || type === 'parental';
  return (
    <span className="inline-flex items-center gap-1 align-middle">
      {hasIcon && <Image src={`/images/power-types/${type}.png`} width={size} height={size} alt="" unoptimized />}
      {powerTypeLabel(type)}
    </span>
  );
}

/** Keep "Any" and the longer shared minluck labels compact in lists. */
export function PowerTypeSet({ types }: { types: readonly string[] }) {
  if (types.length > 3) return <>{powerTypeSetLabel(types)}</>;
  return (
    <>
      {types.map((type, index) => (
        <span key={type}>
          {index > 0 && ', '}
          <PowerTypeName type={type} size={16} />
        </span>
      ))}
    </>
  );
}
