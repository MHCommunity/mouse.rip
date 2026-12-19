import { ToolCard } from '@/components/tool-card';
import { MouseGrid, RelatedMouseCard } from '@/components/mouse-grid';
import { toolArt } from '@/components/field-guide/tools';
import { GameImage } from '@/components/game-image';
import { MouseRewards } from '@/components/field-guide/mouse-rewards';
import { TrapStats } from '@/components/trap-stat';
import { buildCatalog } from '@/lib/catch-rate/data';
import { trapStats } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import { getCatchRateData, getMouseBySlug, getMouseRanks } from '@/lib/game-data';
import { itemImageUrl } from '@/lib/image-urls';
import styles from './game.module.css';

function sampleMice(slugs: string[]) {
  return slugs.flatMap((slug) => getMouseBySlug(slug) ?? []).sort((a, b) => a.name.localeCompare(b.name));
}

// Keep descriptions, images and the rest of each full mouse record on the server.
export function comparisonMice() {
  return sampleMice([
    'abominable-snow',
    'acolyte',
    'alchemist',
    'bark',
    'cluttergrin-the-commodore-of-curiosities',
    'dragon',
    'glazed',
  ]).map(({ id, type, name, group, subgroup, minlucks, effectivenesses }) => ({
    id,
    type,
    name,
    group,
    subgroup,
    minlucks,
    effectivenesses,
  }));
}

export function CardSamples() {
  const winter = sampleMice(['candy-cane', 'elf', 'glazed', 'nutcracker']);
  return (
    <div className={styles.cards}>
      <h3>Tool or destination</h3>
      <div className={styles.tools}>
        <ToolCard
          href="/map-planner"
          title="Map planner"
          description="Find mice you can hunt together."
          image={toolArt['map-planner']}
          headingLevel={4}
        />
        <ToolCard
          href="/best-setup"
          title="Best setup"
          description="Compare your traps for a hunt."
          image={toolArt['best-setup']}
          headingLevel={4}
        />
      </div>
      <h3>Group directory</h3>
      <MouseGrid mice={winter.slice(0, 2)} />
      <h3>More from the Great Winter Hunt</h3>
      <ul className={styles.related}>
        {winter.map((mouse) => (
          <li key={mouse.id}>
            <RelatedMouseCard mouse={mouse} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StatSamples() {
  const catalog = buildCatalog(getCatchRateData());
  const weapon = catalog.weapons.get('oasis_water_node_weapon');
  const base = catalog.bases.get('wooden_base_with_target');
  const trap =
    weapon && base && trapStats({ ...EMPTY_SETUP, weapon: weapon.type, base: base.type, goldenShield: false }, catalog);
  const mouse = getMouseBySlug('alchemist');
  const ranks = mouse && getMouseRanks(mouse.id);
  return (
    <div className={styles.cards}>
      <h3>Rewards per catch</h3>
      {mouse && ranks ? <MouseRewards mouse={mouse} ranks={ranks} /> : <p>No reward data available.</p>}
      <h3>Trap totals</h3>
      {trap && weapon && base ? (
        <div className={styles.panel}>
          <div className={styles.identity}>
            <GameImage width={52} height={52} src={itemImageUrl(weapon.type)} />
            <div>
              <strong>{weapon.name}</strong>
              <small>{base.name} · No charm or shield bonus</small>
            </div>
          </div>
          <TrapStats trap={trap} />
        </div>
      ) : (
        <p>No trap data available.</p>
      )}
    </div>
  );
}
