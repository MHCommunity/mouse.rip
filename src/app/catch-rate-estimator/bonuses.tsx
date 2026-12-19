import { CheckIcon } from '@heroicons/react/16/solid';
import { GameImage } from '@/components/game-image';
import { powerTypeLabel } from '@/lib/power-types';
import { AURAS, CODEXES, type Bonus } from '@/lib/catch-rate/bonuses';
import type { Setup } from '@/lib/catch-rate/engine';
import { itemImageUrl } from '@/lib/image-urls';
import styles from './setup.module.css';

const shield: Bonus = { id: 'shield', name: 'LGS', icon: 'lgs.png', luck: 7 };
const dragon: Bonus = { id: 'dragon', name: 'Dragon’s Might', icon: 'dragons_might_aura.png', power: 25 };
const riftstalker: Bonus = { id: 'riftstalker', name: 'Riftstalker Codex', icon: 'rift_luck_codex_stat_item' };

export function Bonuses({
  setup,
  onChange,
  powerTypes,
  compact = false,
}: {
  setup: Setup;
  onChange: (setup: Setup) => void;
  powerTypes?: readonly string[];
  compact?: boolean;
}) {
  const selected = setup.bonuses ?? [];
  const active = (id: string) => {
    if (id === 'shield') return setup.goldenShield;
    if (id === 'riftstalker') return setup.riftstalker;
    if (id === 'dragon') return !!setup.extras.dragonsMight;
    return selected.includes(id);
  };
  function toggle(id: string) {
    const checked = !active(id);
    if (id === 'shield') onChange({ ...setup, goldenShield: checked });
    else if (id === 'riftstalker') onChange({ ...setup, riftstalker: checked });
    else if (id === 'dragon') onChange({ ...setup, extras: { ...setup.extras, dragonsMight: checked } });
    else onChange({ ...setup, bonuses: checked ? [...selected, id] : selected.filter((key) => key !== id) });
  }
  function option({ id, name, icon, type, power, luck }: Bonus) {
    const image = icon.includes('.') ? '/images/auras/' + icon : itemImageUrl(icon);
    const shortName = name.replace(/^Folklore Motif-Index: /, '');
    const label = id === 'shield' ? 'Lucky Golden Shield (LGS)' : shortName;
    return (
      <label key={id} className={styles.bonus}>
        <input
          type="checkbox"
          aria-label={label}
          checked={active(id)}
          onChange={() => toggle(id)}
          aria-describedby={'bonus-' + id}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
        <CheckIcon className={styles.check} width={15} aria-hidden />
        <GameImage src={image} width={30} height={30} />
        <span>{shortName}</span>
        <span id={'bonus-' + id} className={styles.effect}>
          {shortName !== name ? name : type && powerTypeLabel(type)}
          {power && <span>+{power}% power</span>}
          {luck && <span>+{luck} luck</span>}
          {id === 'riftstalker' && '2× Rift set bonus'}
          {id === 'dragon' && <span>+300% vs dragons</span>}
        </span>
      </label>
    );
  }
  const auras = [...AURAS, dragon].filter((b) => !b.locations || b.locations.includes(setup.location) || active(b.id));
  const visible = CODEXES.filter((book) => !book.type || !powerTypes || powerTypes.includes(book.type));
  const books = visible.filter((b) => !b.type);
  // The Riftstalker Codex only doubles the Rift set bonus, so it's offered only where a Rift trap can be used.
  const rift = !powerTypes || powerTypes.includes('rift') || setup.riftstalker;
  const allBooks = (!rift || setup.riftstalker) && visible.every((book) => active(book.id));
  const toggleBooks = () => {
    const other = selected.filter((id) => !visible.some((book) => book.id === id));
    onChange({
      ...setup,
      riftstalker: rift && !allBooks,
      bonuses: allBooks ? other : [...other, ...visible.map((book) => book.id)],
    });
  };
  const pages = visible.filter((b) => b.type);
  const choices = (
    <div className="space-y-3">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Auras</legend>
        <div className={styles.bonuses}>{(compact ? auras : [shield, ...auras]).map(option)}</div>
      </fieldset>
      <fieldset>
        <legend className="sr-only">Codexes</legend>
        <div className="mb-2 flex items-center justify-between gap-2 text-sm font-semibold">
          <span aria-hidden="true">Codexes</span>
          <button
            type="button"
            className="min-h-6 text-xs text-(--plum) underline underline-offset-2"
            aria-label={allBooks ? 'Clear all codexes and pages' : 'Select all codexes and pages'}
            onClick={toggleBooks}
          >
            {allBooks ? 'Clear all' : 'Select all'}
          </button>
        </div>
        <div className={styles.codexes}>
          {!compact && rift && option(riftstalker)}
          {books.map(option)}
          {pages.map(option)}
        </div>
      </fieldset>
    </div>
  );
  if (!compact) return choices;
  const extraCount = [...auras, ...visible].filter((bonus) => active(bonus.id)).length;
  return (
    <div className="space-y-3">
      <div className={styles.bonuses}>
        {option(shield)}
        {rift && option(riftstalker)}
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-(--plum)">
          More auras and codexes{extraCount > 0 && ' (' + extraCount + ')'}
        </summary>
        <div className="mt-3">{choices}</div>
      </details>
    </div>
  );
}
