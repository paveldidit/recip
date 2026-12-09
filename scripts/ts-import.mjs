// Minimal TS loader for scripts: strips types with esbuild and imports the result.
import { build } from 'esbuild';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function tsImport(rel) {
  const entry = fileURLToPath(new URL(rel, import.meta.url));
  const res = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', write: false });
  const dir = mkdtempSync(join(tmpdir(), 'recip-'));
  const file = join(dir, 'mod.mjs');
  writeFileSync(file, res.outputFiles[0].text);
  return import(pathToFileURL(file).href);
}
