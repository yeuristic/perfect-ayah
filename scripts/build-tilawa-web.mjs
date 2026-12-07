import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const entryFile = resolve(rootDir, 'src/services/tilawa/tilawaRuntimeEntry.ts');
const outFile = resolve(rootDir, 'public/tilawa/tilawa-runtime.mjs');

mkdirSync(dirname(outFile), { recursive: true });

await build({
  entryPoints: [entryFile],
  outfile: outFile,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  splitting: false,
  minify: true,
  sourcemap: false,
  logLevel: 'info',
});
