import { spawnSync } from 'node:child_process';
for (const args of [['--check', 'dist/app.js'], ['--check', 'server.mjs'], ['test.mjs']]) {
  const result = spawnSync(process.execPath, args, { cwd: new URL('.', import.meta.url), stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
