import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { measureCapture } from './measure.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const runName = process.argv[2];
if (!runName || !/^[\w-]+$/u.test(runName)) throw new Error('Supply an existing safe run name');
const run = path.resolve(root, 'test-runs', 'page-input-measure', runName);
const summary = [];
for (const entry of await readdir(run, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const directory = path.join(run, entry.name);
  const captured = JSON.parse(await readFile(path.join(directory, 'capture.json'), 'utf8'));
  const variants = await measureCapture(captured, directory);
  const record = { ...captured.metadata, variants };
  summary.push(record);
  await writeFile(path.join(directory, 'metrics.json'), JSON.stringify(record, null, 2));
  console.log(JSON.stringify({ page: entry.name, characters: Object.fromEntries(Object.entries(variants).map(([name, value]) => [name, value.characters])), estimatedTokens: Object.fromEntries(Object.entries(variants).map(([name, value]) => [name, value.estimatedTokens])), lists: variants.first10.lists.map(({ captured, shown }) => ({ captured, shown })), unlimitedCoverageExact: variants.all.coverage.exactUnlimited, missingOutsideControls: variants.first10.coverage.missingControlsOutsideLists }));
}
await writeFile(path.join(run, 'summary.json'), JSON.stringify(summary, null, 2));
