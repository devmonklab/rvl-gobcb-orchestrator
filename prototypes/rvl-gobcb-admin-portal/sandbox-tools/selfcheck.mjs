// GOBCB sandbox — self-check runner.
// SANDBOX-ONLY tool. Bundles the sandbox with esbuild and runs every sandbox-tools/check-*.ts:
//
//   node sandbox-tools/selfcheck.mjs            # all check files
//   node sandbox-tools/selfcheck.mjs tickets    # only check-tickets*.ts
//
// Each check file default-exports an async function built on ./harness (api / ok / boot / reset).
import { createRequire } from 'node:module';
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const filter = process.argv[2];
const checks = readdirSync(here)
  .filter(file => /^check-.*\.ts$/.test(file))
  .filter(file => !filter || file.includes(filter))
  .sort();

if (!checks.length) {
  console.log('No check files match.');
  process.exit(0);
}

const outDir = mkdtempSync(join(tmpdir(), 'gobcb-sandbox-'));
const outFile = join(outDir, 'selfcheck.cjs');
const entry = join(outDir, 'entry.ts');
writeFileSync(
  entry,
  checks.map((file, i) => `import __check${i} from ${JSON.stringify(join(here, file))};`).join('\n') +
    `\nexport default [${checks.map((_, i) => `__check${i}`).join(', ')}];\n`,
);

await build({
  entryPoints: [entry],
  outfile: outFile,
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  logLevel: 'error',
});

const checksToRun = createRequire(import.meta.url)(outFile).default;
for (const [i, file] of checks.entries()) {
  console.log(`\n== ${file}`);
  try {
    await checksToRun[i]();
  } catch (error) {
    console.error(`  CRASH in ${file}:`, error);
    process.exitCode = 1;
  }
}
console.log(`\nSelf-check finished (${resolve(here, '..')}).`);
