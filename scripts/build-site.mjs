import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Keep generation, shared resource chrome sync, WebP/metadata pass, sitemap sync and checks together.
// PYTHON can select an installed interpreter with Pillow without changing PATH.
for (const [command, args] of [
  [process.execPath, ['scripts/build-catalog.mjs']],
  [process.execPath, ['scripts/sync-resource-chrome.mjs']],
  [process.env.PYTHON || 'python3', ['scripts/seo-assets.py']],
  [process.execPath, ['scripts/build-sitemap.mjs']],
  [process.execPath, ['scripts/check-catalog.mjs']],
  [process.execPath, ['scripts/check-seo.mjs']],
  [process.execPath, ['scripts/check-analytics.mjs']]
]) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
