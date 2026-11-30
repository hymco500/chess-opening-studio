import {ensureEngine} from './scripts/install-engine.mjs';
await ensureEngine();
import { spawnSync } from 'node:child_process';
for (const args of [['--check', 'dist/audio.js'], ['test-audio.mjs'], ['--check', 'dist/app.js'], ['--check', 'dist/layout.js'], ['--check', 'server.mjs'], ['--check', 'dist/install.js'], ['--check', 'dist/sw.js'], ['test.mjs'], ['test-board.mjs'], ['test-pwa.mjs'], ['--check', 'dist/engine.js'], ['--check', 'dist/teaching.js'], ['test-teaching.mjs'], ['test-worker.mjs']]) {
  const result = spawnSync(process.execPath, args, { cwd: new URL('.', import.meta.url), stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
