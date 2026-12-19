'use client';

import { useState } from 'react';
import { GameImage } from '@/components/game-image';
import { WeaknessLinks } from '@/components/field-guide/power-filter';
import { PowerTypeSet } from '@/components/power-type';
import { MinluckLegend } from '@/components/color-scale-badge';
import { MinluckRow } from '@/components/minluck-row';
import { Link } from '@/components/site-link';
import { NativeSelect } from '@/components/ui/native-select';
import { mouseImageUrl } from '@/lib/image-urls';
import { POWER_TYPES, effectivePowerRows, miceForPower, powerTypeLabel } from '@/lib/power-types';
import type { SlimMouse, Mouse } from '@/types';
import { formatCount } from '@/utils';
import styles from './game.module.css';

type ProfileMouse = SlimMouse & Pick<Mouse, 'effectivenesses'>;

export function PowerExamples({ mice }: { mice: ProfileMouse[] }) {
  const [type, setType] = useState('alchemist');
  const mouse = mice.find((m) => m.type === type) ?? mice[0];
  const rows = effectivePowerRows(mouse?.effectivenesses, mouse?.minlucks);
  return (
    <>
      <div className="mb-6">
        <WeaknessLinks />
      </div>
      <div className={styles.sampleField}>
        <label htmlFor="profile-mouse" className="text-sm font-medium">
          Compare power types for
        </label>
        <NativeSelect id="profile-mouse" value={mouse?.type} onChange={(e) => setType(e.target.value)}>
          {mice.map((m) => (
            <option key={m.id} value={m.type}>
              {m.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      {mouse && (
        <div className={styles.panel}>
          <div className={styles.identity}>
            <GameImage src={mouseImageUrl(mouse.type, 'card')} width={48} height={48} />
            <div>
              <Link href={`/mice/${mouse.type.replaceAll('_', '-')}`}>{mouse.name}</Link>
              <small>{mouse.group}</small>
            </div>
          </div>
          {rows.length ? (
            <table className={styles.comparison} aria-label={`Effective power types for ${mouse.name}`}>
              <thead>
                <tr>
                  <th scope="col">Power type</th>
                  <th scope="col">Effectiveness</th>
                  <th scope="col">Minluck</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.types.join('-')}>
                    <th scope="row">
                      <PowerTypeSet types={row.types} />
                    </th>
                    <td>{row.effectiveness}%</td>
                    <td>
                      {row.minluck > 0 ? (
                        row.minluck
                      ) : (
                        <>
                          <span aria-hidden="true">—</span>
                          <span className="sr-only">Unknown</span>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>No effectiveness data.</p>
          )}
        </div>
      )}
    </>
  );
}

export function MinluckExamples({ mice }: { mice: SlimMouse[] }) {
  const [power, setPower] = useState('');
  const visible = miceForPower(mice, power);
  return (
    <div className={styles.luck}>
      <div className={styles.sampleField}>
        <label htmlFor="luck-power" className="text-sm font-medium">
          Minluck by power type
        </label>
        <NativeSelect id="luck-power" value={power} onChange={(e) => setPower(e.target.value)}>
          <option value="">All types</option>
          {POWER_TYPES.map((type) => (
            <option key={type} value={type}>
              {powerTypeLabel(type)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <MinluckLegend />
      <div role="status" className={styles.count}>
        {visible.length
          ? `${formatCount(visible.length, 'mouse', 'mice')} · ${power ? 'Lowest minluck first' : 'By mouse name'}`
          : 'No sample mice have a listed minluck for this type. Try All types.'}
      </div>
      <ul className={styles.lookup}>
        {visible.map((mouse) => (
          <MinluckRow key={mouse.id} mouse={mouse} power={power || null} />
        ))}
      </ul>
    </div>
  );
}
