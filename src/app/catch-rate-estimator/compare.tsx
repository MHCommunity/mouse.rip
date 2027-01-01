import type { Catalog } from '@/lib/catch-rate/data';
import { CopyLink } from './copy-link';
import { TrapStats } from '@/components/trap-stat';
import { estimateParams, catchesPer100 } from '@/lib/hunt-setup/objective';
import { Link } from '@/components/site-link';
import { useClientIndex } from '@/lib/use-client-index';
import { loadGearCosts } from '@/lib/economy-client';
import { itemPath } from '@/lib/crafting';
import type { Setup, Estimate } from '@/lib/catch-rate/engine';
import { GameImage } from '@/components/game-image';
import { itemImageUrl } from '@/lib/image-urls';
import { percent } from '@/lib/hunt-setup/share';
import styles from '@/components/field-guide/actions.module.css';

const list = new Intl.ListFormat('en', { type: 'conjunction' });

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

function Gear({
  catalog,
  setup,
  result,
  label,
  target,
}: {
  target: string;
  catalog: Catalog;
  setup: Setup;
  result: Estimate;
  label: string;
}) {
  const row = result.mice.find((mouse) => mouse.type === target);
  const luck = row?.effectiveLuck ?? result.trap.luck;
  return (
    <div>
      <b>{label}</b>
      {target && !row ? (
        <span>Target absent from sample</span>
      ) : (
        <>
          <strong>{catchesPer100((row ?? result.overall).catches)}</strong>
          <span>{percent((row ?? result.overall).attraction, 2)} attraction per hunt</span>
          <span>{percent((row ?? result.overall).catchRate * 100)} catch if attracted</span>
          {row && row.minluck !== undefined && (
            <span>
              Minluck {row.minluck} ({luck >= row.minluck ? 'met' : `${row.minluck - luck} short`})
              {row.effectiveLuck !== undefined && `, ${luck} luck against this mouse`}
            </span>
          )}
        </>
      )}
      <TrapStats trap={result.trap} />
      {[catalog.weapons.get(setup.weapon), catalog.bases.get(setup.base), catalog.charms.get(setup.charm)].map(
        (item) =>
          item && (
            <span className="flex items-center gap-1.5" key={item.type}>
              <GameImage src={itemImageUrl(item.type)} width={24} height={24} />
              <Link href={itemPath(item.type)} className="source-link">
                {item.name}
              </Link>
            </span>
          ),
      )}
    </div>
  );
}

function UpgradeCosts({ catalog, setup, previous }: { catalog: Catalog; setup: Setup; previous: Setup }) {
  const changed = (['weapon', 'base'] as const).filter((key) => setup[key] && setup[key] !== previous[key]);
  const { data } = useClientIndex(loadGearCosts, changed.length > 0);
  if (!data) return null;
  return changed.map((key) => {
    const item = (key === 'weapon' ? catalog.weapons : catalog.bases).get(setup[key]);
    const cost = data[setup[key]];
    if (!item || !cost) return null;
    const consumed = cost.consumed?.find((type) => type === previous.weapon || type === previous.base);
    const smash = cost.smash?.find((row) => row.gear === previous.weapon || row.gear === previous.base);
    const old = smash && (catalog.weapons.get(smash.gear) ?? catalog.bases.get(smash.gear));
    return (
      <p key={key}>
        <b className="block">{item.name}</b> {cost.detail}.
        {consumed && <strong> This uses up the pinned {consumed === previous.weapon ? 'weapon' : 'base'}.</strong>}
        {old && smash && (
          <strong>
            {' '}
            Smashing {old.name} for {smash.part} destroys the pinned item.
          </strong>
        )}
      </p>
    );
  });
}

export function Compare({
  catalog,
  setup,
  result,
  pinned,
  target,
  onPin,
  onChange,
}: {
  catalog: Catalog;
  setup: Setup;
  result: Estimate;
  target: string;
  pinned?: { setup: Setup; result: Estimate };
  onPin: (setup?: Setup) => void;
  onChange: (setup: Setup) => void;
}) {
  const query = estimateParams(setup, target).toString();
  const samePin = pinned && estimateParams(pinned.setup, target).toString() === query;
  const current = target ? result.mice.find((row) => row.type === target) : result.overall;
  const previous = target ? pinned?.result.mice.find((row) => row.type === target) : pinned?.result.overall;
  const delta = current && previous ? current.catches - previous.catches : undefined;
  const both = pinned && !samePin ? estimateParams(setup, target, pinned.setup).toString() : undefined;
  const missing = !target && pinned?.result.mice.filter((m) => !result.mice.some((row) => row.type === m.type));
  return (
    <div className="space-y-2">
      <div className={styles.actions}>
        <CopyLink key={query} query={query} />
        {both && <CopyLink key={both} query={both} label="Share both setups" />}
        <button type="button" onClick={() => onPin(pinned ? undefined : setup)}>
          {pinned ? 'Stop comparing' : 'Pin for comparison'}
        </button>
      </div>
      {samePin && <p className="text-sm text-(--muted)">Pinned. Change the gear to compare.</p>}
      {pinned && !samePin && (
        <div className={styles.box}>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <b>{target ? catalog.mice.get(target)?.name : 'All mice'} (catches per 100 hunts)</b>
            {delta !== undefined && (
              <span className={styles.change} data-loss={delta < 0} data-flat={delta === 0}>
                {delta > 0 ? '+' : ''}
                {delta.toFixed(target ? 2 : 1)} vs. pinned
              </span>
            )}
          </div>
          <div className={styles.pair}>
            <Gear target={target} catalog={catalog} label="Pinned" {...pinned} />
            <Gear target={target} catalog={catalog} label="Current" setup={setup} result={result} />
          </div>
          <UpgradeCosts catalog={catalog} setup={setup} previous={pinned.setup} />
          {missing && missing.length > 0 && (
            <p>The pinned sample also includes {list.format(missing.map((m) => m.name))}.</p>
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
