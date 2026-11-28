import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { serializeLeanPage } from './serialize.mjs';
import { checkProjectionCoverage } from './coverage.mjs';

/** Measures all list limits on one immutable captured tree. */
export async function measureCapture(captured, directory) {
  const variants = {};
  for (const limit of [Infinity, 5, 10]) {
    const variant = serializeLeanPage(captured.tree, { listLimit: limit });
    const name = limit === Infinity ? 'all' : `first${limit}`;
    const projectionCoverage = checkProjectionCoverage(captured.tree, variant);
    if (limit === Infinity && !projectionCoverage.exactUnlimited) throw new Error('Projection coverage failed');
    if (projectionCoverage.missingControlsOutsideLists) throw new Error('A surrounding control was omitted');
    await writeFile(path.join(directory, `${name}.txt`), variant.text);
    const { text, handles, controlHandles, textFragments, ...numbers } = variant;
    variants[name] = { ...numbers, emittedHandles: handles.length, emittedControls: controlHandles.length, coverage: projectionCoverage };
  }
  return variants;
}
