import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { name, version } from '../src/lib/catch-rate/package.json';

const cwd = mkdtempSync(join(tmpdir(), 'catch-rate-'));
const archive = `${name}-${version}.tgz`;
try {
  execFileSync('npm', ['pack', './src/lib/catch-rate', '--pack-destination', cwd], { stdio: 'inherit' });

  // Install with no network access so the test can't fall back to a published copy or fetch dependencies.
  writeFileSync(join(cwd, 'package.json'), '{"private":true,"type":"module"}');
  copyFileSync('tests/fixtures/catch-rate-consumer.mts', join(cwd, 'consumer.mts'));
  copyFileSync('src/data/generated/catch-rate.json', join(cwd, 'catch-rate.json'));
  const run = (command: string, ...args: string[]) => execFileSync(command, args, { cwd, stdio: 'inherit' });
  run('npm', 'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', './' + archive);
  run(
    resolve('node_modules/.bin/tsc'),
    '--strict',
    '--module',
    'NodeNext',
    '--target',
    'ES2022',
    '--resolveJsonModule',
    'consumer.mts',
  );
  run('node', 'consumer.mjs');
  run('bun', 'consumer.mjs');

  mkdirSync('build/catch-rate', { recursive: true });
  copyFileSync(join(cwd, archive), join('build/catch-rate', archive));
  console.log(`Verified build/catch-rate/${archive} with TypeScript, Node and Bun.`);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
