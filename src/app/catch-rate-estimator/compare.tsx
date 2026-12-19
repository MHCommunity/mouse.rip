import { SetupLibrary } from '@/components/field-guide/saved-setups';
import type { Catalog } from '@/lib/catch-rate/data';
import { CopyLink } from './copy-link';
import { TrapStats } from '@/components/trap-stat';
import { setupToParams } from '@/lib/catch-rate/options';
import type { Setup, Estimate } from '@/lib/catch-rate/engine';
import { GameImage } from '@/components/game-image';
import { itemImageUrl } from '@/lib/image-urls';
import { percent } from '@/lib/catch-rate/share';
import styles from '@/components/field-guide/actions.module.css';

export function Change({ amount }: { amount: number }) {
  // One decimal, like the rates beside it.
  const value = Number(amount.toFixed(1));
  return (
    <span className={styles.change} data-loss={value < 0} data-flat={value === 0}>
      {value > 0 ? '+' : ''}
      {value.toFixed(1)} pp
    </span>
  );
}

function Gear({ catalog, setup, result, label }: { catalog: Catalog; setup: Setup; result: Estimate; label: string }) {
  return (
    <div>
      <b>{label}</b>
      <strong>{percent(result.overall.catchRate * 100)}</strong>
      <TrapStats trap={result.trap} />
      {[catalog.weapons.get(setup.weapon), catalog.bases.get(setup.base), catalog.charms.get(setup.charm)].map(
        (item) =>
          item && (
            <span className="flex items-center gap-1.5" key={item.type}>
              <GameImage src={itemImageUrl(item.type)} width={24} height={24} />
              {item.name}
            </span>
          ),
      )}
    </div>
  );
}

export function Compare({
  catalog,
  setup,
  result,
  pinned,
  onPin,
  onChange,
}: {
  catalog: Catalog;
  setup: Setup;
  result: Estimate;
  pinned?: { setup: Setup; result: Estimate };
  onPin: (setup?: Setup) => void;
  onChange: (setup: Setup) => void;
}) {
  const query = setupToParams(setup).toString();
  const samePin = pinned && setupToParams(pinned.setup).toString() === query;
  const missing = pinned?.result.mice.filter((m) => !result.mice.some((row) => row.type === m.type));
  return (
    <div className="space-y-2">
      <SetupLibrary setup={setup} location={catalog.locationName.get(setup.location) ?? ''} onPick={onChange}>
        <CopyLink key={query} query={query} />
        <button type="button" onClick={() => onPin(pinned ? undefined : setup)}>
          {pinned ? 'Stop comparing' : 'Pin for comparison'}
        </button>
      </SetupLibrary>
      {samePin && <p className="text-sm text-(--muted)">Pinned. Change the gear to compare.</p>}
      {pinned && !samePin && (
        <div className={styles.box}>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <b>Catch rate</b>
            <span>
              <Change amount={(result.overall.catchRate - pinned.result.overall.catchRate) * 100} /> vs. pinned
            </span>
          </div>
          <div className={styles.pair}>
            <Gear catalog={catalog} label="Pinned" {...pinned} />
            <Gear catalog={catalog} label="Current" setup={setup} result={result} />
          </div>
          {missing && missing.length > 0 && (
            <p>The pinned sample also includes {missing.map((m) => m.name).join(', ')}.</p>
          )}
          <div className={styles.actions}>
            <button type="button" onClick={() => onChange(pinned.setup)}>
              Restore pinned setup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
