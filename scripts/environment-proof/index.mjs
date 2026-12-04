// The measured proof of the web as a Core environment, on recorded real pages:
//
//   node scripts/environment-proof/index.mjs [--core dist|source] [--pages <directory>] [--out <directory>]
//
// Each page's recorded DOM tree becomes the environment view its client would
// send, Core names and renders it, and everything the recording holds is found in
// what the model would read, or listed. The view is then put into a whole request
// as Core packs and projects it, beside instructions and a person's words made of
// the page's own hidden values. Exits 1 when a text, an authored word or a control
// is missing, an id is shared or changes, or a request says anything less or
// other than what went into it. Reads only; `--out` also
// writes each page's rendered text there, to be read.

import { access, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { readCapture } from "./capture-tree.mjs";
import { requestWhole } from "./check/request.mjs";
import { loadCore } from "./load-core.mjs";
import { provePage } from "./prove-page.mjs";
import { missingFrom, proofReport } from "./report.mjs";

const RECORDED = fileURLToPath(new URL("../../../../recorded-evidence/t1102-phase1b/phase1b-reviewed-2026-11-28/", import.meta.url));
const RENDERINGS = ["all", "first5"];

const { values } = parseArgs({ options: { core: { type: "string", default: "dist" }, pages: { type: "string", default: RECORDED }, out: { type: "string" } } });
if (!["dist", "source"].includes(values.core)) throw new Error(`--core is dist or source, not ${values.core}`);

const core = await loadCore(values.core);
const pages = [];
for (const page of await recordedPages(values.pages)) {
  const directory = path.join(values.pages, page);
  const capture = await readCapture(directory);
  const recorded = Object.fromEntries(await Promise.all(RENDERINGS.map(async (name) => [name, await readFile(path.join(directory, `${name}.txt`), "utf8")])));
  pages.push({ page, capture, proof: await provePage(core, capture, recorded) });
}
if (pages.length === 0) throw new Error(`No recorded page (a directory with a capture.json) in ${values.pages}`);
if (values.out !== undefined) await writeTexts(values.out);

console.log(`Core: ${values.core}\n\n${proofReport(pages)}`);
const broken = pages.filter(({ proof }) => missingFrom(proof).length > 0 || proof.identity.shared > 0 || proof.identity.changedAgain > 0 || proof.identity.changedInAnotherRun > 0 || !requestWhole(proof.request));
if (broken.length > 0) {
  console.error(`\nNot proven: ${broken.map(({ page }) => page).join(", ")}`);
  process.exitCode = 1;
}

async function recordedPages(directory) {
  const names = (await readdir(directory, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  const held = await Promise.all(names.map(async (name) => [name, await exists(path.join(directory, name, "capture.json"))]));
  return held.filter(([, has]) => has).map(([name]) => name).sort();
}

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

async function writeTexts(directory) {
  await mkdir(directory, { recursive: true });
  for (const { page, proof } of pages) {
    await writeFile(path.join(directory, `${page}.whole.txt`), proof.texts.whole);
    await writeFile(path.join(directory, `${page}.first.txt`), proof.texts.first);
  }
}
