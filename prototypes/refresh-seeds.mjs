// Regenerates every prototype's copy of the admin sandbox seed. Run after changing the admin seed
// (rvl-gobcb-admin-portal/src/app/sandbox/seed), which needs its npm install:   node refresh-seeds.mjs
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
for (const [folder, script] of [
  ['rvl-gobcb-user-portal', 'sandbox-tools/export-seed.mjs'],
  ['rvl-gobcb-checker-app', 'tools/export-seed.mjs'],
  ['rvl-gobcb-user-app', 'tools/export-seed.mjs'],
]) {
  console.log(`${folder}:`);
  execFileSync(process.execPath, [script], { cwd: join(here, folder), stdio: 'inherit' });
}
