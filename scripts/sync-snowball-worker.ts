// Run bun scripts/sync-snowball-worker.ts with snowball-tracking checked out alongside mouse.rip
// when the replay solvers change. Don't require a second checkout for regular builds or run remote JS.
import { $ } from 'bun';

const source = '../snowball-tracking';
const revision = (await $`git -C ${source} rev-parse --short=12 HEAD`.text()).trim();
const build = await Bun.build({
  entrypoints: [`${source}/src/browser/solver-worker.js`],
  minify: true,
  target: 'browser',
});
if (!build.success) throw new AggregateError(build.logs, 'Failed to build Snowball solver worker');
await Bun.write(
  'src/data/generated/snowball-solver.worker.js',
  `// Generated from snowball-tracking ${revision} by bun scripts/sync-snowball-worker.ts.\n` +
    (await build.outputs[0].text()),
);
