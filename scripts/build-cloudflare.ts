import { assetRoot } from '../src/lib/agents/http';
import { copyFileSync, mkdirSync, cpSync } from 'node:fs';
import { join } from 'node:path';

import { ITEM_PAGE_DATA, MOUSE_PAGE_DATA, WORKER_GAME_DATA_PATH } from '../src/lib/game-data-files';

const build = Bun.spawnSync(['opennextjs-cloudflare', 'build', ...process.argv.slice(2)], {
  stdin: 'inherit',
  stdout: 'inherit',
  stderr: 'inherit',
});
if (build.exitCode !== 0) process.exit(build.exitCode);

const assetDir = join('.open-next/assets', WORKER_GAME_DATA_PATH);
mkdirSync(assetDir, { recursive: true });

for (const file of [...ITEM_PAGE_DATA, ...MOUSE_PAGE_DATA]) {
  copyFileSync(join('src/data/generated', file), join(assetDir, file));
}
cpSync('build/agents', join('.open-next/assets', assetRoot), { recursive: true });
